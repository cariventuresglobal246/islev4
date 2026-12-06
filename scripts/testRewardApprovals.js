// Uses temporary rows inside one transaction; ALWAYS rolls back. Never redeems
// an existing member reward or creates a committed test user/point award.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import dotenv from 'dotenv';
import pg from 'pg';
import { getRewardsCardNumber } from '../lib/rewardsCardNumber.js';
import { hashApprovalCode } from '../lib/rewardApprovalModel.js';
import { approveRewardClaim, lookupRewardClaims } from '../lib/rewardApprovals.js';
dotenv.config({ path: 'backend/.env', quiet: true });
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query('begin');
  const ops = (await client.query('select id,auth_user_id from tourism_entities.entity_profiles where auth_user_id is not null limit 2')).rows;
  assert.equal(ops.length, 2, 'Need two existing linked operators for ownership tests.');
  const traveler = (await client.query('select id from auth.users where id<>all($1::uuid[]) limit 1', [ops.map((op) => op.auth_user_id)])).rows[0].id;
  const card = getRewardsCardNumber(traveler);
  await client.query('insert into tourism_entities.wallet_card_registry(user_id,card_number) values($1,$2) on conflict(user_id) do update set card_number=excluded.card_number', [traveler, card]);
  await client.query('update tourism_entities.wallet_approval_sessions set used_at=now() where user_id=$1', [traveler]);
  const consent = async (expired = false) => {
    await client.query('update tourism_entities.wallet_approval_sessions set used_at=now() where user_id=$1 and used_at is null', [traveler]);
    const code = randomBytes(16).toString('hex').toUpperCase();
    await client.query(`insert into tourism_entities.wallet_approval_sessions(user_id,code_hash,expires_at) values($1,$2,now()+$3::interval)`, [traveler, hashApprovalCode(code), expired ? '-1 minute' : '10 minutes']);
    return code;
  };
  const offer = randomUUID(); const voucher = randomUUID(); const prize = randomUUID(); const challenge = randomUUID();
  await client.query(`insert into tourism_entities.reward_offers(id,title,partner_name,kind,benefit_label,points_cost,redemption_instructions,provider_entity_id)
    values($1,'Rollback-only reward','Test','promo_code','Discount',10,'Test only',$2)`, [offer, ops[0].id]);
  await client.query(`insert into tourism_entities.wallet_redemptions(id,user_id,offer_id,offer_title,points_cost,voucher_code,idempotency_key)
    values($1,$2,$3,'Rollback-only reward',10,$4,$5)`, [voucher, traveler, offer, randomUUID(), randomUUID()]);
  await client.query(`insert into tourism_entities.entity_challenges(id,title,creator_entity_id,prize,status,end_date)
    values($1,'Rollback-only competition',$2,'Rollback-only prize','Live',now()+interval '1 day')`, [challenge, ops[0].id]);
  await client.query(`insert into tourism_entities.wallet_prize_claims(id,user_id,challenge_id,prize_title) values($1,$2,$3,'Rollback-only prize')`, [prize, traveler, challenge]);
  const args = (identifier, type = 'voucher') => ({ identifier, type, claimId: type === 'voucher' ? voucher : prize });
  await assert.rejects(lookupRewardClaims(client, ops[0].auth_user_id, card), /No active approval session/);
  let code = await consent();
  assert.equal((await lookupRewardClaims(client, ops[0].auth_user_id, card)).some((claim) => claim.id === voucher), true);
  assert.equal((await lookupRewardClaims(client, ops[1].auth_user_id, code)).length, 0);
  await assert.rejects(approveRewardClaim(client, ops[1].auth_user_id, args(code)), /not eligible/);
  await assert.rejects(lookupRewardClaims(client, traveler, code), /linked tourism operator/);
  await assert.rejects(approveRewardClaim(client, ops[0].auth_user_id, args(code, 'prize')), /not eligible/);
  await client.query(`insert into tourism_entities.entity_approvers(auth_user_id,provider_entity_id,display_name,email,created_by)
    values($1,$2,'Rollback-only approver','rollback@example.invalid',$3)`, [traveler,ops[0].id,ops[0].auth_user_id]);
  await assert.rejects(lookupRewardClaims(client,traveler,card),/Change your temporary/);
  await client.query('update tourism_entities.entity_approvers set requires_password_change=false where auth_user_id=$1',[traveler]);
  assert.equal((await lookupRewardClaims(client,traveler,card)).some(claim=>claim.id===voucher),true);
  await client.query('update tourism_entities.entity_approvers set can_rewards=false where auth_user_id=$1',[traveler]);
  await assert.rejects(lookupRewardClaims(client,traveler,card),/not assigned/);
  await client.query('update tourism_entities.entity_approvers set can_rewards=true,active=false where auth_user_id=$1',[traveler]);
  await assert.rejects(lookupRewardClaims(client,traveler,card),/active approver/);
  await client.query('update tourism_entities.entity_approvers set active=true where auth_user_id=$1',[traveler]);
  const extraVoucher = randomUUID();
  await client.query(`insert into tourism_entities.wallet_redemptions(id,user_id,offer_id,offer_title,points_cost,voucher_code,idempotency_key)
    values($1,$2,$3,'Rollback staff reward',10,$4,$5)`,[extraVoucher,traveler,offer,randomUUID(),randomUUID()]);
  assert.equal((await approveRewardClaim(client,traveler,{identifier:card,type:'voucher',claimId:extraVoucher})).redeemed,true);
  const delegatedAudit = (await client.query('select approved_by from tourism_entities.wallet_redemptions where id=$1',[extraVoucher])).rows[0];
  assert.equal(delegatedAudit.approved_by,traveler);
  code = await consent();
  assert.equal((await approveRewardClaim(client, ops[0].auth_user_id, args(card))).redeemed, true);
  await assert.rejects(approveRewardClaim(client, ops[0].auth_user_id, args(code)), /No active approval session/);
  code = await consent();
  await assert.rejects(approveRewardClaim(client, ops[0].auth_user_id, args(code)), /already redeemed/);
  await client.query("update tourism_entities.entity_challenges set status='Closed',end_date=now()-interval '1 day' where id=$1", [challenge]);
  await assert.rejects(approveRewardClaim(client, ops[0].auth_user_id, args(code, 'prize')), /not eligible/);
  await client.query(`insert into tourism_entities.points_ledger(user_id,challenge_id,points_awarded,reason) values($1,$2,10,'Rollback-only test')`, [traveler, challenge]);
  assert.equal((await lookupRewardClaims(client, ops[0].auth_user_id, code)).some((claim) => claim.id === prize), true);
  assert.equal((await approveRewardClaim(client, ops[0].auth_user_id, args(code, 'prize'))).redeemed, true);
  const claimed = (await client.query('select status,approved_by from tourism_entities.wallet_prize_claims where id=$1', [prize])).rows[0];
  assert.equal(claimed.status, 'fulfilled'); assert.equal(claimed.approved_by, ops[0].auth_user_id);
  code = await consent(true);
  await assert.rejects(lookupRewardClaims(client, ops[0].auth_user_id, code), /No active approval session/);
  console.log('Passed: consent required, operator scope, non-operator denial, delegated staff approval/audit, temporary-password/permission/deactivation gates, open/unverified competition denial, voucher approval, replay prevention, winner prize approval, expired codes.');
} finally { await client.query('rollback'); await client.end(); console.log('All test rows rolled back; no real rewards redeemed.'); }
