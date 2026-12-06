// Real database invariants, rollback-only. Never awards real points or vouchers.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import dotenv from 'dotenv';import pg from 'pg';
import {makePromoCode,pointsFromPurchase,purchaseAmountMinor,normalizePurchaseTasks,purchaseEarningRule} from '../lib/operatorRewardsModel.js';
dotenv.config({path:'backend/.env',quiet:true});
const c=new pg.Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});await c.connect();
try{
  await c.query('begin');
  const owner=(await c.query('select id,auth_user_id from tourism_entities.entity_profiles where auth_user_id is not null limit 1')).rows[0];
  const user=(await c.query('select a.id from public.profiles p join auth.users a on a.id=p.id where p.id not in(select auth_user_id from tourism_entities.entity_profiles where auth_user_id is not null) limit 1')).rows[0]?.id;
  assert(owner&&user,'Need existing operator and traveler identities.');
  const programme=randomUUID(),direct=randomUUID(),promo=randomUUID(),receipt=`TEST-${randomUUID().toUpperCase()}`;
  const tasks=normalizePurchaseTasks([{title:'Dining',points_per_unit:2},{title:'Activities',points_per_unit:5}]);
  await c.query(`insert into tourism_entities.loyalty_programmes(id,provider_entity_id,name,earning_rules,vip_points,exclusive_points,active,currency,points_per_unit,purchase_tasks)
    values($1,$2,'Rollback loyalty','Verified receipts only',100,500,true,'BBD',2,$3)`,[programme,owner.id,JSON.stringify(tasks)]);
  await c.query(`insert into tourism_entities.reward_offers(id,title,partner_name,kind,benefit_label,points_cost,redemption_instructions,provider_entity_id,distribution,active)
    values($1,'Rollback direct voucher','Test','discount','10% off',1,'Show once',$2,'direct',true)`,[direct,owner.id]);
  const campaign=makePromoCode('Island Creator');assert.match(campaign,/^ISLANDCREA-[0-9A-F]{8}$/);
  await c.query(`insert into tourism_entities.reward_offers(id,title,partner_name,kind,benefit_label,points_cost,redemption_instructions,provider_entity_id,creator_name,promo_code,active)
    values($1,'Rollback creator code','Test','promo_code','10% off',10,'Show campaign code',$2,'Island Creator',$3,true)`,[promo,owner.id,campaign]);
  const stored=(await c.query('select purchase_tasks,points_per_unit from tourism_entities.loyalty_programmes where id=$1',[programme])).rows[0];
  assert.equal(stored.purchase_tasks.length,2);
  const rule=purchaseEarningRule(stored,tasks[0].id);
  const amountMinor=purchaseAmountMinor('45.25');const points=pointsFromPurchase(amountMinor,rule.points_per_unit);assert.equal(points,90);
  const ledger=(await c.query(`insert into tourism_entities.points_ledger(user_id,points_awarded,reason) values($1,$2,'Rollback purchase') returning id`,[user,points])).rows[0];
  await c.query(`insert into tourism_entities.loyalty_purchases(provider_entity_id,programme_id,user_id,receipt_reference,amount_minor,currency,points_awarded,points_ledger_id,recorded_by,purchase_task_id,purchase_task_title,points_per_unit)
    values($1,$2,$3,$4,$5,'BBD',$6,$7,$8,$9,$10,$11)`,[owner.id,programme,user,receipt,amountMinor,points,ledger.id,owner.auth_user_id,rule.id,rule.title,rule.points_per_unit]);
  const audit=(await c.query('select purchase_task_title,points_per_unit from tourism_entities.loyalty_purchases where receipt_reference=$1',[receipt])).rows[0];
  assert.equal(audit.purchase_task_title,'Dining');assert.equal(audit.points_per_unit,2);
  const loyaltyOffer=randomUUID();
  await c.query(`insert into tourism_entities.reward_offers(id,title,partner_name,kind,benefit_label,points_cost,redemption_instructions,provider_entity_id,loyalty_programme_id,active)
    values($1,'Rollback free item','Test','loyalty','Free item',1,'Show reward card',$2,$3,true)`,[loyaltyOffer,owner.id,programme]);
  const redeemed=(await c.query('select * from tourism_entities.redeem_reward_offer($1,$2,$3)',[user,loyaltyOffer,randomUUID()])).rows[0];
  assert.equal(redeemed.cost,1);assert.equal(redeemed.redemption_status,'issued');assert.ok(redeemed.code);
  await c.query('savepoint duplicate_purchase');
  await assert.rejects(c.query(`insert into tourism_entities.loyalty_purchases(provider_entity_id,programme_id,user_id,receipt_reference,amount_minor,currency,points_awarded,points_ledger_id,recorded_by)
    values($1,$2,$3,$4,100,'BBD',2,$5,$6)`,[owner.id,programme,user,receipt,ledger.id,owner.auth_user_id]),e=>e.code==='23505');
  await c.query('rollback to savepoint duplicate_purchase');
  const voucherCode=`ISLE-${randomUUID().replace(/-/g,'').slice(0,16).toUpperCase()}`;
  await c.query(`insert into tourism_entities.wallet_redemptions(user_id,offer_id,offer_title,points_cost,voucher_code,idempotency_key,issued_source,issued_by)
    values($1,$2,'Rollback direct voucher',0,$3,$4,'company',$5)`,[user,direct,voucherCode,randomUUID(),owner.auth_user_id]);
  await c.query('savepoint duplicate_voucher');
  await assert.rejects(c.query(`insert into tourism_entities.wallet_redemptions(user_id,offer_id,offer_title,points_cost,voucher_code,idempotency_key,issued_source,issued_by)
    values($1,$2,'Rollback direct voucher',0,$3,$4,'company',$5)`,[user,direct,`ISLE-${randomUUID().replace(/-/g,'').slice(0,16).toUpperCase()}`,randomUUID(),owner.auth_user_id]),e=>e.code==='23505');
  await c.query('rollback to savepoint duplicate_voucher');
  await c.query('savepoint bypass_direct');
  await assert.rejects(c.query('select * from tourism_entities.redeem_reward_offer($1,$2,$3)',[user,direct,randomUUID()]),e=>/DIRECT_VOUCHER_ONLY/.test(e.message));
  await c.query('rollback to savepoint bypass_direct');
  const used=await c.query("update tourism_entities.wallet_redemptions set status='used' where voucher_code=$1 and status='issued' returning id",[voucherCode]);
  const usedAgain=await c.query("update tourism_entities.wallet_redemptions set status='used' where voucher_code=$1 and status='issued' returning id",[voucherCode]);
  assert.equal(used.rowCount,1);assert.equal(usedAgain.rowCount,0);
  const earned=(await c.query("select sum(points_awarded)::integer as amount from tourism_entities.points_ledger where id=$1",[ledger.id])).rows[0].amount;
  assert.equal(earned,90);
  console.log('Passed: multiple stored earning tasks, task-rate purchase audit, linked card reward redemption, creator code, duplicate receipt rejection, direct vouchers, wallet-RPC bypass guard and one-use redemption.');
}finally{await c.query('rollback');await c.end();console.log('All test campaign rows rolled back.');}
