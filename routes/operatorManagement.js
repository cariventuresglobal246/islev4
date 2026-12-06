import express from 'express';
import rateLimit from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { operatorDb, resolveOperatorActor, accessError } from '../lib/operatorAccess.js';
import { UUID_PATTERN } from '../lib/rewardApprovalModel.js';
import { creatorSlug, makePromoCode, pointsFromPurchase, purchaseAmountMinor, normalizePurchaseTasks, normalizeDiscountTiers, purchaseEarningRule } from '../lib/operatorRewardsModel.js';

const router = express.Router();
const authClient = (key) => createClient(process.env.SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (error) { res.status(error.status || 503).json({ error: error.status ? error.message : 'Unable to complete this request. Please try again.' }); }
};
router.post('/approver-login', rateLimit({ windowMs: 15*60*1000, limit: 8 }), wrap(async (req, res) => {
  res.set('Cache-Control','no-store');
  const identity=String(req.body?.identity||'').trim().toLowerCase();
  const password=req.body?.password;
  if(!identity||identity.length>254||typeof password!=='string'||!password||password.length>128)throw accessError(401,'Unable to sign in. Check your name or email and password.');
  const matches=await operatorDb().query(`select auth_user_id,email from tourism_entities.entity_approvers
    where active=true and (lower(email)=$1 or lower(display_name)=$1) order by created_at desc limit 2`,[identity]);
  if(matches.rows.length!==1)throw accessError(401,'Unable to sign in. Check your name or email and password.');
  const {data,error}=await authClient(process.env.SUPABASE_ANON_KEY).auth.signInWithPassword({email:matches.rows[0].email,password});
  if(error||!data?.session||data.user?.id!==matches.rows[0].auth_user_id)throw accessError(401,'Unable to sign in. Check your name or email and password.');
  res.json({session:data.session});
}));
router.use(async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Please sign in first.' });
  try {
    const { data, error } = await authClient(process.env.SUPABASE_ANON_KEY).auth.getUser(token);
    if (error || !data?.user) return res.status(401).json({ error: 'Sign-in expired. Please sign in again.' });
    req.operatorUser = data.user; next();
  } catch { res.status(401).json({ error: 'Unable to verify sign-in.' }); }
});
const owner = (req) => resolveOperatorActor(operatorDb(), req.operatorUser.id, { ownerOnly: true });
const uuid = (id) => { if (!UUID_PATTERN.test(String(id))) throw accessError(400, 'Invalid record.'); return id; };
const text = (value, label, max = 150) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw accessError(400, `${label} is required (maximum ${max} characters).`);
  return value.trim();
};
const integer = (value, label) => { const n = Number(value); if (!Number.isSafeInteger(n) || n < 1 || n > 10000000) throw accessError(400, `${label} must be a positive whole number.`); return n; };
const bool = (value) => { if (typeof value !== 'boolean') throw accessError(400, 'Invalid status or permission.'); return value; };
router.get('/session', wrap(async (req, res) => {
  const actor = await resolveOperatorActor(operatorDb(), req.operatorUser.id, { allowPasswordChange: true });
  res.json({ ...actor, display_name: actor.display_name || req.operatorUser.user_metadata?.business_name || 'Operator' });
}));
router.post('/password', rateLimit({ windowMs: 15*60*1000, limit: 10 }), wrap(async (req, res) => {
  const actor = await resolveOperatorActor(operatorDb(), req.operatorUser.id, { allowPasswordChange: true });
  if (actor.kind !== 'approver' || !actor.requires_password_change) throw accessError(400, 'No temporary password change is pending.');
  const password = req.body?.password;
  if (typeof password !== 'string' || password.length < 12 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) throw accessError(400, 'Use 12–128 characters, including a letter and number.');
  const { error } = await authClient(process.env.SUPABASE_SERVICE_ROLE_KEY).auth.admin.updateUserById(req.operatorUser.id, { password });
  if (error) throw accessError(400, 'Password could not be changed. Choose a different password.');
  await operatorDb().query('update tourism_entities.entity_approvers set requires_password_change=false where auth_user_id=$1 and active=true', [req.operatorUser.id]);
  res.json({ changed: true });
}));
router.get('/management', wrap(async (req, res) => {
  const actor = await owner(req); const db = operatorDb();
  const [offers, programmes, approvers, vouchers, purchases] = await Promise.all([
    db.query('select * from tourism_entities.reward_offers where provider_entity_id=$1 order by created_at desc', [actor.entityId]),
    db.query('select * from tourism_entities.loyalty_programmes where provider_entity_id=$1 order by created_at desc', [actor.entityId]),
    db.query('select id,display_name,email,active,can_rewards,can_challenges,requires_password_change,temporary_expires_at from tourism_entities.entity_approvers where provider_entity_id=$1 order by created_at desc', [actor.entityId]),
    db.query(`select r.id,r.offer_title,r.voucher_code,r.status,r.created_at,r.approved_at,r.issued_source,
      coalesce(nullif(trim(p.display_name),''),p.username) as recipient_name
      from tourism_entities.wallet_redemptions r
      join tourism_entities.reward_offers o on o.id=r.offer_id left join public.profiles p on p.id=r.user_id
      where o.provider_entity_id=$1 order by r.created_at desc limit 100`, [actor.entityId]),
    db.query(`select lp.id,lp.receipt_reference,lp.amount_minor,lp.currency,lp.points_awarded,lp.created_at,lp.purchase_task_title,lp.points_per_unit,
      coalesce(nullif(trim(p.display_name),''),p.username) as recipient_name
      from tourism_entities.loyalty_purchases lp left join public.profiles p on p.id=lp.user_id
      where lp.provider_entity_id=$1 order by lp.created_at desc limit 100`, [actor.entityId])
  ]);
  res.json({ offers: offers.rows, programmes: programmes.rows, approvers: approvers.rows, vouchers: vouchers.rows, purchases: purchases.rows });
}));
const eligibleMember = `from public.profiles p join auth.users a on a.id=p.id
  where not exists(select 1 from tourism_entities.entity_profiles e where e.auth_user_id=p.id)
    and not exists(select 1 from tourism_entities.entity_approvers s where s.auth_user_id=p.id)`;
router.get('/users', rateLimit({ windowMs: 60*1000, limit: 60 }), wrap(async(req,res)=>{
  await owner(req);
  const term=String(req.query.q||'').trim();
  if(term.length<3 || term.length>60) throw accessError(400,'Search at least three characters of the member name.');
  const result=await operatorDb().query(`select p.id,coalesce(nullif(trim(p.display_name),''),p.username) as name,p.username
    ${eligibleMember} and (strpos(lower(coalesce(p.display_name,'')),lower($1))>0 or strpos(lower(p.username),lower($1))>0)
    order by p.display_name nulls last,p.username limit 8`,[term]);
  res.json({ users:result.rows });
}));
router.post('/promo-code/generate', rateLimit({ windowMs: 60*60*1000, limit: 40 }), wrap(async(req,res)=>{
  await owner(req);
  const name=text(req.body?.creator_name,'Creator name',100);
  res.json({ creator_name:name, promo_code:makePromoCode(name) });
}));
const ownedRecipient=async(client,userId)=>{
  const result=await client.query(`select p.id,coalesce(nullif(trim(p.display_name),''),p.username) as name ${eligibleMember} and p.id=$1`,[uuid(userId)]);
  if(!result.rows[0]) throw accessError(404,'Registered app user not found. Search and select a member first.');
  return result.rows[0];
};
router.post('/approvers', rateLimit({ windowMs: 60*60*1000, limit: 20 }), wrap(async (req, res) => {
  const actor = await owner(req); const b = req.body || {};
  const name = text(b.display_name, 'Name', 100); const email = text(b.email, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw accessError(400, 'Enter a valid staff email address.');
  const password=b.password;
  if(typeof password!=='string'||password.length<12||password.length>128||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password))throw accessError(400,'Use a long-term password of 12–128 characters, including a letter and number.');
  const rewards = bool(b.can_rewards); const challenges = bool(b.can_challenges);
  if (!rewards && !challenges) throw accessError(400, 'Assign at least one approval permission.');
  const admin = authClient(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true,
    app_metadata: { account_type: 'approver' }, user_metadata: { account_type: 'approver', display_name: name } });
  if (error || !data?.user) throw accessError(409, 'Unable to create this staff login. The email may already be registered; existing accounts are never overwritten.');
  try {
    const result = await operatorDb().query(`insert into tourism_entities.entity_approvers
      (auth_user_id,provider_entity_id,display_name,email,can_rewards,can_challenges,requires_password_change,created_by)
      values($1,$2,$3,$4,$5,$6,false,$7) returning id`, [data.user.id, actor.entityId, name, email, rewards, challenges, req.operatorUser.id]);
    res.status(201).json({ id: result.rows[0].id, email, display_name:name });
  } catch (insertError) {
    // Only the newly-created account is eligible for compensation, never an existing user.
    await admin.auth.admin.deleteUser(data.user.id);
    throw insertError;
  }
}));
router.patch('/approvers/:id', wrap(async (req, res) => {
  const actor = await owner(req); const b = req.body || {};
  const active = bool(b.active), rewards = bool(b.can_rewards), challenges = bool(b.can_challenges);
  if (active && !rewards && !challenges) throw accessError(400, 'Assign at least one permission.');
  const result = await operatorDb().query(`update tourism_entities.entity_approvers set active=$1,can_rewards=$2,can_challenges=$3
    where id=$4 and provider_entity_id=$5 returning id`, [active, rewards, challenges, uuid(req.params.id), actor.entityId]);
  if (!result.rowCount) throw accessError(404, 'Approver not found.'); res.json({ updated: true });
}));
router.post('/offers', wrap(async (req, res) => {
  const actor = await owner(req); const b = req.body || {};
  if (!['loyalty','discount','promo_code'].includes(b.kind)) throw accessError(400, 'Choose a reward type.');
  const ends = b.ends_at ? new Date(b.ends_at) : null;
  if (ends && (!Number.isFinite(ends.getTime()) || ends <= new Date())) throw accessError(400, 'Expiry must be in the future.');
  const distribution=b.kind==='discount'?'direct':'wallet';
  const recipientUserId=b.recipient_user_id ? uuid(b.recipient_user_id) : null;
  if(recipientUserId && distribution!=='direct') throw accessError(400,'Only one-time discount vouchers can be assigned to a customer.');
  if(recipientUserId && b.active!==true) throw accessError(400,'Publish the voucher before assigning it to a customer.');
  const creatorName=b.kind==='promo_code'?text(b.creator_name,'Creator name',100):null;
  const promoCode=b.kind==='promo_code'?text(b.promo_code,'Generate a promo code',30).toUpperCase():null;
  if(promoCode && !new RegExp(`^${creatorSlug(creatorName)}-[0-9A-F]{8}$`).test(promoCode)) throw accessError(400,'Generate a promo code from the current creator name.');
  const programmeId=b.kind==='loyalty'?uuid(b.loyalty_programme_id):null;
  const loyaltyTaskId=b.kind==='loyalty'&&b.loyalty_task_id?uuid(b.loyalty_task_id):null;
  if(programmeId){
    const owned=await operatorDb().query('select id,purchase_tasks from tourism_entities.loyalty_programmes where id=$1 and provider_entity_id=$2',[programmeId,actor.entityId]);
    if(!owned.rows[0]) throw accessError(404,'Loyalty programme not found for your business.');
    const tasks=Array.isArray(owned.rows[0].purchase_tasks)?owned.rows[0].purchase_tasks:[];
    if(tasks.length&&!loyaltyTaskId)throw accessError(400,'Choose which purchase task earns this loyalty reward.');
    if(loyaltyTaskId&&!tasks.some(task=>task.id===loyaltyTaskId))throw accessError(400,'Choose a valid purchase task from this programme.');
  }
  const cost=distribution==='direct'?1:integer(b.points_cost,'Points cost');
  let result, voucher, recipient;
  const db=operatorDb(), client=recipientUserId ? await db.connect() : db;
  try {
    if(recipientUserId){await client.query('begin');recipient=await ownedRecipient(client,recipientUserId);}
    result = await client.query(`insert into tourism_entities.reward_offers
    (provider_entity_id,title,description,partner_name,kind,benefit_label,points_cost,redemption_instructions,ends_at,active,distribution,creator_name,promo_code,loyalty_programme_id,loyalty_task_id)
    values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id`, [actor.entityId, text(b.title,'Title'),
    typeof b.description === 'string' ? b.description.slice(0,2000) : '', text(b.partner_name,'Operator name'), b.kind,
    text(b.benefit_label,'Benefit',300),cost,text(b.redemption_instructions,'Redemption instructions',2000),ends,bool(b.active),distribution,creatorName,promoCode,programmeId,loyaltyTaskId]);
    if(recipientUserId){
      const code=`ISLE-${randomBytes(8).toString('hex').toUpperCase()}`;
      const issued=await client.query(`insert into tourism_entities.wallet_redemptions
        (user_id,offer_id,offer_title,points_cost,voucher_code,idempotency_key,issued_source,issued_by)
        values($1,$2,$3,0,$4,$5,'company',$6) returning id,voucher_code`,
        [recipientUserId,result.rows[0].id,b.title.trim(),code,randomUUID(),req.operatorUser.id]);
      voucher=issued.rows[0];
      await client.query('commit');
    }
  }catch(error){
    if(recipientUserId) await client.query('rollback').catch(()=>{});
    if(error.code==='23505'&&promoCode)throw accessError(409,'Promo code already exists. Generate a new one.');
    throw error;
  }finally{if(recipientUserId)client.release();}
  res.status(201).json({ id: result.rows[0].id, ...(voucher ? {voucher,recipient_name:recipient.name} : {}) });
}));
router.post('/offers/:id/issue', rateLimit({windowMs:60*60*1000,limit:100}), wrap(async(req,res)=>{
  const actor=await owner(req); const offerId=uuid(req.params.id), userId=uuid(req.body?.user_id);
  const client=await operatorDb().connect();
  try{
    await client.query('begin');
    const offer=(await client.query(`select id,title,max_redemptions from tourism_entities.reward_offers
      where id=$1 and provider_entity_id=$2 and kind='discount' and distribution='direct' and active=true
      and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()) for update`,[offerId,actor.entityId])).rows[0];
    if(!offer) throw accessError(404,'Active direct voucher offer not found for your business.');
    const recipient=await ownedRecipient(client,userId);
    if(offer.max_redemptions!==null){const used=await client.query(`select count(*)::integer as count from tourism_entities.wallet_redemptions where offer_id=$1 and status in ('issued','used')`,[offerId]);if(used.rows[0].count>=offer.max_redemptions)throw accessError(409,'Voucher offer is fully issued.');}
    const code=`ISLE-${randomBytes(8).toString('hex').toUpperCase()}`;
    const result=await client.query(`insert into tourism_entities.wallet_redemptions
      (user_id,offer_id,offer_title,points_cost,voucher_code,idempotency_key,issued_source,issued_by)
      values($1,$2,$3,0,$4,$5,'company',$6) returning id,voucher_code`,[userId,offerId,offer.title,code,randomUUID(),req.operatorUser.id]);
    await client.query('commit');res.status(201).json({voucher:result.rows[0],recipient_name:recipient.name});
  }catch(error){await client.query('rollback');if(error.code==='23505')throw accessError(409,'This member already received this one-time voucher.');throw error;}finally{client.release();}
}));
router.patch('/offers/:id', wrap(async (req, res) => {
  const actor = await owner(req);
  const result = await operatorDb().query('update tourism_entities.reward_offers set active=$1 where id=$2 and provider_entity_id=$3 returning id', [bool(req.body?.active), uuid(req.params.id), actor.entityId]);
  if (!result.rowCount) throw accessError(404,'Offer not found.'); res.json({ updated: true });
}));
function programmeValues(b) {
  const vip = integer(b.vip_points,'VIP threshold'), exclusive = integer(b.exclusive_points,'Exclusive threshold');
  if (exclusive <= vip) throw accessError(400,'Exclusive threshold must exceed VIP.');
  const currency=text(b.currency,'Currency',3).toUpperCase();
  if(!['BBD','USD','XCD','JMD','TTD','GYD','BSD','BZD','KYD','DOP','HTG','AWG','ANG','SRD','EUR','GBP'].includes(currency))throw accessError(400,'Select a supported programme currency.');
  const rate=integer(b.points_per_unit,'Points per currency unit');
  if(rate>100)throw accessError(400,'Maximum earning rate is 100 points per currency unit.');
  const pointValue=b.point_value===undefined?1:Number(b.point_value);
  if(!Number.isFinite(pointValue)||pointValue<=0||pointValue>100||Math.round(pointValue*1e6)!==pointValue*1e6)throw accessError(400,'Cash value per point must be greater than 0 and no more than 100, with up to 6 decimal places.');
  const tasks=b.purchase_tasks===undefined ? null : JSON.stringify(normalizePurchaseTasks(b.purchase_tasks));
  const normalizedTiers=normalizeDiscountTiers(b.discount_tiers);
  const discountTiers=normalizedTiers===null?null:JSON.stringify(normalizedTiers);
  return [text(b.name,'Programme name'), typeof b.description === 'string' ? b.description.slice(0,2000) : '', text(b.earning_rules,'Earning rules',2000), vip, exclusive, bool(b.active),currency,rate,pointValue,tasks,discountTiers];
}
router.post('/programmes', wrap(async (req, res) => {
  const actor = await owner(req);
  const result = await operatorDb().query(`insert into tourism_entities.loyalty_programmes(name,description,earning_rules,vip_points,exclusive_points,active,currency,points_per_unit,point_value,purchase_tasks,discount_tiers,provider_entity_id)
    values($1,$2,$3,$4,$5,$6,$7,$8,$9,coalesce($10::jsonb,'[]'::jsonb),coalesce($11::jsonb,'[]'::jsonb),$12) returning id`, [...programmeValues(req.body || {}),actor.entityId]);
  res.status(201).json({ id: result.rows[0].id });
}));
router.patch('/programmes/:id', wrap(async (req, res) => {
  const actor = await owner(req);
  const result = await operatorDb().query(`update tourism_entities.loyalty_programmes set name=$1,description=$2,earning_rules=$3,vip_points=$4,exclusive_points=$5,active=$6,currency=$7,points_per_unit=$8,point_value=$9,purchase_tasks=coalesce($10::jsonb,purchase_tasks),discount_tiers=coalesce($11::jsonb,discount_tiers),updated_at=now()
    where id=$12 and provider_entity_id=$13 returning id`, [...programmeValues(req.body || {}),uuid(req.params.id),actor.entityId]);
  if (!result.rowCount) throw accessError(404,'Programme not found.'); res.json({ updated: true });
}));
router.post('/programmes/:id/purchases',rateLimit({windowMs:60*60*1000,limit:200}),wrap(async(req,res)=>{
  const actor=await owner(req),programmeId=uuid(req.params.id),userId=uuid(req.body?.user_id);
  const amountMinor=purchaseAmountMinor(req.body?.amount);
  const reference=text(req.body?.receipt_reference,'Receipt reference',80).toUpperCase();
  if(!/^[A-Z0-9][A-Z0-9._\/-]{2,79}$/.test(reference))throw accessError(400,'Receipt reference must be 3–80 letters, numbers, dots, slashes or dashes.');
  const client=await operatorDb().connect();
  try{
    await client.query('begin');
    const programme=(await client.query(`select id,currency,points_per_unit,purchase_tasks from tourism_entities.loyalty_programmes
      where id=$1 and provider_entity_id=$2 and active=true for share`,[programmeId,actor.entityId])).rows[0];
    if(!programme)throw accessError(404,'Active loyalty programme not found for your business.');
    const recipient=await ownedRecipient(client,userId);
    const rule=purchaseEarningRule(programme,req.body?.purchase_task_id);
    const points=pointsFromPurchase(amountMinor,rule.points_per_unit);
    await client.query('select pg_advisory_xact_lock(hashtextextended($1,41257))',[userId]);
    const ledger=await client.query(`insert into tourism_entities.points_ledger(user_id,points_awarded,reason)
      values($1,$2,$3) returning id`,[userId,points,`Loyalty purchase (${programmeId})`]);
    const result=await client.query(`insert into tourism_entities.loyalty_purchases
      (provider_entity_id,programme_id,user_id,receipt_reference,amount_minor,currency,points_awarded,points_ledger_id,recorded_by,purchase_task_id,purchase_task_title,points_per_unit)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,[actor.entityId,programmeId,userId,reference,amountMinor,programme.currency,points,ledger.rows[0].id,req.operatorUser.id,rule.id,rule.title,rule.points_per_unit]);
    await client.query('commit');res.status(201).json({id:result.rows[0].id,points_awarded:points,recipient_name:recipient.name});
  }catch(error){await client.query('rollback');if(error.code==='23505')throw accessError(409,'This purchase receipt was already recorded for your business; no extra points were awarded.');throw error;}finally{client.release();}
}));
router.get('/challenges', wrap(async (req,res) => {
  const actor = await resolveOperatorActor(operatorDb(), req.operatorUser.id, { permission:'challenges' });
  const result = await operatorDb().query('select id,title,tasks,qr_payload from tourism_entities.entity_challenges where creator_entity_id=$1 order by created_at desc', [actor.entityId]);
  res.json({ data:result.rows });
}));
router.post('/challenge-code', wrap(async (req,res) => {
  const actor = await resolveOperatorActor(operatorDb(), req.operatorUser.id, { permission:'challenges' });
  const challengeId = uuid(req.body?.challenge_id); const taskId = text(req.body?.task_id,'Task',200);
  const client = await operatorDb().connect();
  try {
    await client.query('begin');
    const challenge = await client.query('select tasks from tourism_entities.entity_challenges where id=$1 and creator_entity_id=$2 for share', [challengeId,actor.entityId]);
    const task = challenge.rows[0]?.tasks?.find((t) => String(t.id || t.title)===taskId);
    if (!task) throw accessError(404,'Challenge task not found for your business.');
    if (task.completion_mode==='single_qr' || task.requires_second_pass===false) throw accessError(400,'This task needs only its QR scan.');
    const code = String(randomInt(100000,1000000));
    await client.query(`insert into tourism_entities.challenge_verification_codes(challenge_id,task_id,code,approver_name,generated_by,expires_at)
      values($1,$2,$3,$4,$5,now()+interval '10 minutes')`, [challengeId,taskId,code,actor.display_name || req.operatorUser.email,req.operatorUser.id]);
    await client.query('commit'); res.status(201).json({ code });
  } catch (error) { await client.query('rollback'); throw error; } finally { client.release(); }
}));
export default router;
