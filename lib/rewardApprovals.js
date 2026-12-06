import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { getRewardsCardNumber } from './rewardsCardNumber.js';
import { approvalIdentifier, hashApprovalCode, UUID_PATTERN } from './rewardApprovalModel.js';
import { resolveOperatorActor } from './operatorAccess.js';

let pool;
function db() {
  const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || process.env.SUPABASE_DB_CONNECTION_STRING;
  if (!connectionString) throw new Error('Reward approval database is not configured.');
  pool ||= new pg.Pool({ connectionString, ssl: { rejectUnauthorized: false }, max: 4 });
  return pool;
}
const fail = (status, message) => Object.assign(new Error(message), { status });
async function connection() {
  try { return await db().connect(); } catch { return null; }
}

export async function registerWalletCard(userId) {
  await db().query(`insert into tourism_entities.wallet_card_registry(user_id,card_number)
    values($1,$2) on conflict(user_id) do nothing`, [userId, getRewardsCardNumber(userId)]);
}

async function operatorId(client, userId) {
  return (await resolveOperatorActor(client, userId, { permission: 'rewards' })).entityId;
}

async function sessionFor(client, identifier, lock = false) {
  const key = approvalIdentifier(identifier);
  const { rows } = await client.query(`select s.id,s.user_id from tourism_entities.wallet_approval_sessions s
    join tourism_entities.wallet_card_registry r on r.user_id=s.user_id
    where ${key.card ? 'r.card_number=$1' : 's.code_hash=$1'} and s.used_at is null and s.expires_at>now()
    order by s.created_at desc limit 1 ${lock ? 'for update of s' : ''}`, [key.card || key.hash]);
  if (!rows[0]) {
    if (key.card) {
      const registered = await client.query('select 1 from tourism_entities.wallet_card_registry where card_number=$1', [key.card]);
      if (!registered.rowCount) throw Object.assign(fail(404, 'Card number not recognized. Check the scanned number, retake a clear photo, or use the member’s backup approval code.'), { code: 'CARD_NOT_FOUND' });
    }
    throw Object.assign(fail(404, 'No active approval session. Ask the member to enable card approval in their wallet, then retry the scan or enter the new backup code.'), { code: 'APPROVAL_SESSION_REQUIRED' });
  }
  return rows[0];
}

// Only return issued entitlements owned by this operator; no member personal data.
async function claimsFor(client, userId, entityId) {
  const vouchers = await client.query(`select r.id,'voucher' as type,r.offer_title as title,o.kind,
      case when o.kind='promo_code' then 'promo'
        when o.kind='loyalty' then 'loyalty'
        else 'voucher' end as claim_type
    from tourism_entities.wallet_redemptions r join tourism_entities.reward_offers o on o.id=r.offer_id
    where coalesce(r.holder_user_id,r.user_id)=$1 and r.status='issued' and o.provider_entity_id=$2
      and (o.ends_at is null or o.ends_at>now())`, [userId, entityId]);
  const prizes = await client.query(`select p.id,'prize' as type,p.prize_title as title,'competition' as kind,'prize' as claim_type
    from tourism_entities.wallet_prize_claims p join tourism_entities.entity_challenges c on c.id=p.challenge_id
    where p.user_id=$1 and p.status='requested' and c.creator_entity_id=$2
      and (lower(c.status)='closed' or c.end_date<=now()) and nullif(trim(c.prize),'') is not null
      and exists(select 1 from tourism_entities.v_challenge_leaderboard l
        where l.challenge_id=p.challenge_id and l.user_id=p.user_id and l.rank=1)`, [userId, entityId]);
  return [...vouchers.rows, ...prizes.rows];
}

export async function lookupRewardClaims(client, operatorUserId, identifier) {
  const entityId = await operatorId(client, operatorUserId);
  const session = await sessionFor(client, identifier);
  return claimsFor(client, session.user_id, entityId);
}

// Call inside a transaction. Lock the consent session and atomically consume
// an entitlement, rechecking ownership/eligibility in the update itself.
export async function approveRewardClaim(client, operatorUserId, { claimId, type, identifier }) {
  if (!UUID_PATTERN.test(String(claimId)) || !['voucher', 'prize'].includes(type)) throw fail(400, 'Invalid claim.');
  const entityId = await operatorId(client, operatorUserId);
  const session = await sessionFor(client, identifier, true);
  const result = type === 'voucher'
    ? await client.query(`update tourism_entities.wallet_redemptions r set status='used',approved_at=now(),approved_by=$1
        where r.id=$2 and coalesce(r.holder_user_id,r.user_id)=$3 and r.status='issued'
          and exists(select 1 from tourism_entities.reward_offers o where o.id=r.offer_id
            and o.provider_entity_id=$4 and (o.ends_at is null or o.ends_at>now())) returning r.id`,
      [operatorUserId, claimId, session.user_id, entityId])
    : await client.query(`update tourism_entities.wallet_prize_claims p set status='fulfilled',fulfilled_at=now(),approved_by=$1
        where p.id=$2 and p.user_id=$3 and p.status='requested'
          and exists(select 1 from tourism_entities.entity_challenges c where c.id=p.challenge_id
            and c.creator_entity_id=$4 and (lower(c.status)='closed' or c.end_date<=now()) and nullif(trim(c.prize),'') is not null)
          and exists(select 1 from tourism_entities.v_challenge_leaderboard l
            where l.challenge_id=p.challenge_id and l.user_id=p.user_id and l.rank=1) returning p.id`,
      [operatorUserId, claimId, session.user_id, entityId]);
  if (!result.rowCount) throw fail(409, 'This claim is expired, already redeemed, or not eligible for your business.');
  await client.query('update tourism_entities.wallet_approval_sessions set used_at=now() where id=$1', [session.id]);
  return { redeemed: true, claimId };
}

export function registerRewardApprovalRoutes(router) {
  router.post('/approval-code', async (req, res) => {
    const client = await connection();
    if (!client) return res.status(503).json({ error: 'Reward approvals are temporarily unavailable.' });
    try {
      await client.query('begin');
      await client.query('select pg_advisory_xact_lock(hashtextextended($1,98721))', [req.walletUser.id]);
      await client.query(`insert into tourism_entities.wallet_card_registry(user_id,card_number)
        values($1,$2) on conflict(user_id) do nothing`, [req.walletUser.id, getRewardsCardNumber(req.walletUser.id)]);
      await client.query('update tourism_entities.wallet_approval_sessions set used_at=now() where user_id=$1 and used_at is null', [req.walletUser.id]);
      const code = randomBytes(16).toString('hex').toUpperCase();
      const result = await client.query(`insert into tourism_entities.wallet_approval_sessions(user_id,code_hash,expires_at)
        values($1,$2,now()+interval '10 minutes') returning expires_at`, [req.walletUser.id, hashApprovalCode(code)]);
      await client.query('commit');
      res.set('Cache-Control', 'no-store').json({ code: code.match(/.{4}/g).join('-'), expiresAt: result.rows[0].expires_at });
    } catch (error) {
      await client.query('rollback');
      console.error('[reward approval] session failed:', error.message);
      res.status(503).json({ error: 'Unable to generate approval code right now.' });
    } finally { client.release(); }
  });

  router.post('/approvals/lookup', async (req, res) => {
    const client = await connection();
    if (!client) return res.status(503).json({ error: 'Reward approvals are temporarily unavailable.' });
    try {
      const claims = await lookupRewardClaims(client, req.walletUser.id, req.body?.identifier);
      res.set('Cache-Control', 'no-store').json({ claims });
    } catch (error) {
      res.status(error.status || 400).json({ error: error.status || /complete ISLE/.test(error.message) ? error.message : 'Unable to verify rewards right now.', ...(error.code ? { code: error.code } : {}) });
    } finally { client.release(); }
  });

  router.post('/approvals/redeem', async (req, res) => {
    const { claimId, type, identifier } = req.body || {};
    if (!UUID_PATTERN.test(String(claimId)) || !['voucher', 'prize'].includes(type)) return res.status(400).json({ error: 'Invalid claim.' });
    const client = await connection();
    if (!client) return res.status(503).json({ error: 'Reward approvals are temporarily unavailable.' });
    try {
      await client.query('begin');
      const result = await approveRewardClaim(client, req.walletUser.id, { claimId, type, identifier });
      await client.query('commit');
      res.json(result);
    } catch (error) {
      await client.query('rollback');
      res.status(error.status || 500).json({ error: error.status ? error.message : 'Unable to redeem this claim right now.' });
    } finally { client.release(); }
  });
}
