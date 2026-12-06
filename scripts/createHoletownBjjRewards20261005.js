// One-time, auditable operator request. Run with --dry-run before committing.
import pg from 'pg';
import { randomBytes, randomUUID } from 'node:crypto';
import { makePromoCode, normalizePurchaseTasks } from '../lib/operatorRewardsModel.js';

const OWNER_ID = 'a17b4463-14b0-467c-976a-52b2094e87d6';
const OWNER_EMAIL = 'holetownbjj@gmail.com';
const WINNER_ID = 'ff270358-a1da-465e-8a12-5128251426bb';
const dryRun = process.argv.includes('--dry-run');
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required.');

const db = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 8000 });
await db.connect();

try {
  await db.query('begin');
  await db.query("set local lock_timeout = '5s'");

  const owner = (await db.query(`select e.id,e.company_name,u.email
    from tourism_entities.entity_profiles e join auth.users u on u.id=e.auth_user_id
    where e.auth_user_id=$1 for share`, [OWNER_ID])).rows[0];
  if (!owner || owner.email.toLowerCase() !== OWNER_EMAIL || owner.company_name.toLowerCase() !== 'holetownbjj') {
    throw new Error('The specified operator ID, email, and business do not match.');
  }
  const winner = (await db.query(`select u.id from auth.users u join public.profiles p on p.id=u.id
    where u.id=$1 and not exists(select 1 from tourism_entities.entity_profiles e where e.auth_user_id=u.id)
      and not exists(select 1 from tourism_entities.entity_approvers a where a.auth_user_id=u.id)`, [WINNER_ID])).rows[0];
  if (!winner) throw new Error('The proposed winner is not an eligible registered member.');

  const existing = await db.query(`
    select 'programme' as type,name as title from tourism_entities.loyalty_programmes
      where provider_entity_id=$1 and name=$2
    union all
    select 'offer',title from tourism_entities.reward_offers
      where provider_entity_id=$1 and title=any($3::text[])
    union all
    select 'challenge',title from tourism_entities.entity_challenges
      where creator_entity_id=$1 and title=$4`, [owner.id, 'Holetown BJJ Rewards',
      ['10% off a Holetown BJJ group class', 'Free Holetown BJJ group class',
        'Holetown BJJ first-class promo', 'BBD $15 off a Holetown BJJ private lesson'],
      'Holetown BJJ Beginner Spotlight']);
  if (existing.rowCount) throw new Error(`Matching records already exist: ${existing.rows.map(row => `${row.type}: ${row.title}`).join(', ')}`);

  const tasks = normalizePurchaseTasks([
    { id: randomUUID(), title: 'Group class purchase', details: 'Earn points when buying a BBD $30 group class.',
      item_value: 30, discount_tiers: [{ points: 30, discount_percent: 10 }] },
    { id: randomUUID(), title: 'Private lesson purchase', details: 'Earn points when buying a BBD $120 private lesson.',
      item_value: 120, discount_tiers: [{ points: 120, discount_percent: 100 }] },
  ]);
  const programme = (await db.query(`insert into tourism_entities.loyalty_programmes
    (provider_entity_id,name,description,earning_rules,vip_points,exclusive_points,active,
      currency,points_per_unit,point_value,purchase_tasks,discount_tiers)
    values($1,$2,$3,$4,250,1000,true,'BBD',1,0.10,$5::jsonb,'[]'::jsonb) returning id`,
    [owner.id, 'Holetown BJJ Rewards', 'Earn points on Holetown BJJ classes and private lessons.',
      'Earn 1 point per BBD $1 spent on a recorded purchase. Each task has its own one-time discount tier.',
      JSON.stringify(tasks)])).rows[0];

  const createOffer = async ({ title, description, kind, benefit, cost, instructions, taskId = null,
    distribution = 'wallet', creatorName = null, promoCode = null, maxRedemptions = null }) =>
    (await db.query(`insert into tourism_entities.reward_offers
      (provider_entity_id,title,description,partner_name,country,kind,benefit_label,points_cost,
        redemption_instructions,active,distribution,creator_name,promo_code,loyalty_programme_id,
        loyalty_task_id,max_redemptions)
      values($1,$2,$3,$4,'Barbados',$5,$6,$7,$8,true,$9,$10,$11,$12,$13,$14) returning id`,
      [owner.id, title, description, owner.company_name, kind, benefit, cost, instructions,
        distribution, creatorName, promoCode, kind === 'loyalty' ? programme.id : null,
        taskId, maxRedemptions])).rows[0];

  const groupOffer = await createOffer({
    title: '10% off a Holetown BJJ group class', kind: 'loyalty',
    description: 'Unlock with points earned from a group class purchase.',
    benefit: '10% off one group class', cost: 30, taskId: tasks[0].id, maxRedemptions: 20,
    instructions: 'Redeem in your rewards wallet; present the issued voucher to Holetown BJJ for approval before booking.',
  });
  const privateOffer = await createOffer({
    title: 'Free Holetown BJJ group class', kind: 'loyalty',
    description: 'Unlock with points earned from a private lesson purchase.',
    benefit: 'One free group class (BBD $30 value)', cost: 120, taskId: tasks[1].id, maxRedemptions: 10,
    instructions: 'Redeem in your rewards wallet; present the issued voucher to Holetown BJJ for approval. Booking is subject to availability.',
  });

  const promoCode = makePromoCode('Holetown BJJ');
  const promoOffer = await createOffer({
    title: 'Holetown BJJ first-class promo', kind: 'promo_code',
    description: 'Creator code for a first group class.', benefit: '20% off your first group class',
    cost: 10, creatorName: 'Holetown BJJ', promoCode, maxRedemptions: 25,
    instructions: 'Enter the promo code in your rewards wallet, redeem 10 points, then present the issued voucher to Holetown BJJ for approval.',
  });

  const voucherOffer = await createOffer({
    title: 'BBD $15 off a Holetown BJJ private lesson', kind: 'discount', distribution: 'direct',
    description: 'One-time voucher issued by Holetown BJJ to the named member.',
    benefit: 'BBD $15 off one private lesson', cost: 1, maxRedemptions: 1,
    instructions: 'Present this one-time voucher in your rewards wallet to Holetown BJJ for approval before booking.',
  });
  const voucherCode = `ISLE-${randomBytes(8).toString('hex').toUpperCase()}`;
  const voucher = (await db.query(`insert into tourism_entities.wallet_redemptions
    (user_id,offer_id,offer_title,points_cost,voucher_code,idempotency_key,issued_source,issued_by)
    values($1,$2,$3,0,$4,$5,'company',$6) returning id,status`,
    [WINNER_ID, voucherOffer.id, 'BBD $15 off a Holetown BJJ private lesson', voucherCode,
      randomUUID(), OWNER_ID])).rows[0];

  const challenge = (await db.query(`insert into tourism_entities.entity_challenges
    (creator_entity_id,title,status,country,details,prize,prize_collection_instructions,
      start_date,end_date,competitor_type,traveler_type,tasks)
    values($1,$2,'Closed','Barbados',$3,$4,$5,now()-interval '1 day',now(),
      'for all','for all','[]'::jsonb) returning id`,
    [owner.id, 'Holetown BJJ Beginner Spotlight',
      'The operator designated a winner administratively. No QR or GPS task completion is represented.',
      'One complimentary 30-minute private introductory lesson',
      'Open Rewards wallet, claim the competition prize, and present your reward card to Holetown BJJ for approval. Booking is subject to availability.'])).rows[0];
  // The leaderboard is derived from points_ledger. A zero-point, explicitly labelled
  // administrative award makes this member rank 1 without crediting spendable points
  // or inventing a QR/GPS pass.
  await db.query(`insert into tourism_entities.points_ledger
    (user_id,challenge_id,task_id,points_awarded,reason)
    values($1,$2,'admin-winner',0,$3)`,
    [WINNER_ID, challenge.id, 'Operator-declared winner; administrative award, no task verification']);
  const rank = (await db.query(`select rank,total_points from tourism_entities.v_challenge_leaderboard
    where challenge_id=$1 and user_id=$2`, [challenge.id, WINNER_ID])).rows[0];
  if (String(rank?.rank) !== '1' || Number(rank.total_points) !== 0) {
    throw new Error('The zero-point winner designation did not appear correctly in the leaderboard.');
  }

  if (dryRun) await db.query('rollback');
  else await db.query('commit');
  console.log(JSON.stringify({ dryRun, programmeId: programme.id,
    loyaltyTaskIds: tasks.map(task => task.id), loyaltyOfferIds: [groupOffer.id, privateOffer.id],
    promoOfferId: promoOffer.id, promoCode, voucherOfferId: voucherOffer.id,
    voucherId: voucher.id, voucherCode, challengeId: challenge.id, winnerId: WINNER_ID,
    winnerRank: Number(rank.rank), winnerPoints: Number(rank.total_points) }));
} catch (error) {
  await db.query('rollback').catch(() => {});
  throw error;
} finally {
  await db.end();
}
