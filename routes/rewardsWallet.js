import express from 'express';
import { createClient } from '@supabase/supabase-js';
import { getRewardsCardNumber } from '../lib/rewardsCardNumber.js';
import { registerRewardApprovalRoutes, registerWalletCard } from '../lib/rewardApprovals.js';

const router = express.Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const adminClient = () => createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// This router authenticates independently; privileged queries never trust a
// user ID supplied by the browser or an upstream route.
router.use(async (req, res, next) => {
  const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Please sign in to view your wallet.' });
  try {
    const verifier = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await verifier.auth.getUser(token);
    if (error || !data?.user?.id) return res.status(401).json({ error: 'Your sign-in has expired. Please sign in again.' });
    req.walletUser = data.user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Unable to verify your sign-in.' });
  }
});

router.get('/recipients', async (req,res)=>{
  const term=String(req.query.q||'').trim();
  if(!/^[\p{L}\p{N} ._'@-]{3,60}$/u.test(term))return res.status(400).json({error:'Enter at least three letters of a member name or username.'});
  try{
    const admin=adminClient();
    const {data,error}=await admin.schema('public').from('profiles').select('id,display_name,username')
      .or(`display_name.ilike.%${term}%,username.ilike.%${term}%`).limit(20);
    if(error)throw error;
    const candidates=(data||[]).filter(person=>person.id!==req.walletUser.id);
    if(!candidates.length)return res.json({users:[]});
    const ids=candidates.map(person=>person.id);
    const [businesses,approvers]=await Promise.all([
      admin.schema('tourism_entities').from('entity_profiles').select('auth_user_id').in('auth_user_id',ids),
      admin.schema('tourism_entities').from('entity_approvers').select('auth_user_id').in('auth_user_id',ids),
    ]);
    if(businesses.error)throw businesses.error;
    if(approvers.error)throw approvers.error;
    const blocked=new Set([...(businesses.data||[]),...(approvers.data||[])].map(row=>row.auth_user_id));
    return res.set('Cache-Control','no-store').json({users:candidates.filter(person=>!blocked.has(person.id)).slice(0,8)
      .map(person=>({id:person.id,name:person.display_name||person.username||'ISLE member',username:person.username||null}))});
  }catch(error){
    console.error('[rewards wallet] recipient search failed:',error?.message||error);
    return res.status(500).json({error:'Unable to search for a member right now.'});
  }
});

router.post('/vouchers/:voucherId/transfer',async(req,res)=>{
  const voucherId=String(req.params.voucherId||''),recipientId=String(req.body?.recipient_user_id||'');
  if(!UUID.test(voucherId)||!UUID.test(recipientId)||recipientId===req.walletUser.id)return res.status(400).json({error:'Choose another registered member.'});
  try{
    const admin=adminClient();
    const {data:recipient,error:profileError}=await admin.schema('public').from('profiles').select('id').eq('id',recipientId).maybeSingle();
    if(profileError)throw profileError;
    if(!recipient)return res.status(404).json({error:'That member account could not be found.'});
    const [business,approver]=await Promise.all([
      admin.schema('tourism_entities').from('entity_profiles').select('id').eq('auth_user_id',recipientId).maybeSingle(),
      admin.schema('tourism_entities').from('entity_approvers').select('id').eq('auth_user_id',recipientId).maybeSingle(),
    ]);
    if(business.error)throw business.error;
    if(approver.error)throw approver.error;
    if(business.data||approver.data)return res.status(400).json({error:'Vouchers can only be transferred to a traveler account.'});
    const {data:voucher,error}=await admin.schema('tourism_entities').from('wallet_redemptions')
      .update({holder_user_id:recipientId}).eq('id',voucherId).eq('status','issued')
      .or(`holder_user_id.eq.${req.walletUser.id},and(holder_user_id.is.null,user_id.eq.${req.walletUser.id})`)
      .select('id').maybeSingle();
    if(error){
      if(error.code==='23505')return res.status(409).json({error:'This member already has that one-time voucher.'});
      throw error;
    }
    if(!voucher)return res.status(409).json({error:'This voucher is no longer available to transfer.'});
    return res.json({transferred:true});
  }catch(error){
    console.error('[rewards wallet] voucher transfer failed:',error?.message||error);
    return res.status(500).json({error:'Unable to transfer this voucher right now.'});
  }
});

const missingSchema = (error) => ['42P01', 'PGRST202', 'PGRST205'].includes(error?.code)
  || /could not find.*(?:reward_offers|wallet_redemptions|wallet_prize_claims|redeem_reward_offer)/i.test(error?.message || '');

const checked = ({ data, error }) => {
  if (error) throw error;
  return data || [];
};

const sumPoints = async (admin, schema, userId) => {
  let total = 0;
  for (let offset = 0; offset < 50_000; offset += 1_000) {
    const rows = checked(await admin.schema(schema).from('points_ledger')
      .select('points_awarded').eq('user_id', userId).range(offset, offset + 999));
    total += rows.reduce((sum, row) => sum + Math.max(0, Number(row.points_awarded) || 0), 0);
    if (rows.length < 1_000) return total;
  }
  throw new Error('Wallet ledger exceeds the supported display size.');
};

const parseEndDate = (value) => {
  if (!value) return null;
  const raw = String(value).trim();
  const dayFirst = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const date = dayFirst
    ? new Date(Date.UTC(Number(dayFirst[3]), Number(dayFirst[2]) - 1, Number(dayFirst[1]) + 1))
    : new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
};

const challengeClosed = (challenge) => {
  if (/^closed$/i.test(String(challenge?.status || ''))) return true;
  const end = parseEndDate(challenge?.end_date || challenge?.ends_at);
  return Boolean(end && end <= new Date());
};

const cardMembership = async (admin, userId) => {
  const fallback = { tier: 'standard', next_tier: null, next_tier_points: null, operator: null };
  const { data, error } = await admin.schema('tourism_entities').from('wallet_memberships')
    .select('tier,next_tier,next_tier_points,operator_entity_id').eq('user_id', userId).maybeSingle();
  if (error) {
    if (['42P01', 'PGRST205'].includes(error.code)) return fallback;
    throw error;
  }
  if (!data) return fallback;
  let operator = null;
  if (data.operator_entity_id) {
    const result = await admin.schema('tourism_entities').from('entity_profiles')
      .select('id,company_name,logo_url').eq('id', data.operator_entity_id).maybeSingle();
    if (result.error) throw result.error;
    if (result.data) operator = { id: result.data.id, name: result.data.company_name, logo_url: result.data.logo_url };
  }
  return { tier: data.tier, next_tier: data.next_tier, next_tier_points: data.next_tier_points, operator };
};

const wonPrizes = async (admin, userId, claims = []) => {
  const wins = checked(await admin.schema('tourism_entities').from('v_challenge_leaderboard')
    .select('challenge_id').eq('user_id', userId).eq('rank', 1).limit(500));
  const ids = [...new Set(wins.map((win) => win.challenge_id).filter(Boolean))];
  if (!ids.length) return [];
  const challenges = checked(await admin.schema('tourism_entities').from('entity_challenges')
    .select('id,title,prize,status,end_date,prize_collection_instructions').in('id', ids));
  const claimMap = new Map(claims.map((claim) => [String(claim.challenge_id), claim]));
  return challenges.filter((challenge) => String(challenge.prize || '').trim()).map((challenge) => ({
    challenge_id: challenge.id,
    challenge_title: challenge.title,
    prize: challenge.prize,
    end_date: challenge.end_date,
    eligible: challengeClosed(challenge),
    claim: claimMap.get(String(challenge.id)) || null,
    collection_instructions: challengeClosed(challenge) ? challenge.prize_collection_instructions || null : null,
  }));
};

router.get('/', async (req, res) => {
  try {
    const admin = adminClient();
    const userId = req.walletUser.id;
    await registerWalletCard(userId);
    const [entityEarned, groupEarned, offersResult, redemptionsResult, spendingResult, claimsResult, programmesResult, purchasePointsResult, programmeMembershipsResult] = await Promise.all([
      sumPoints(admin, 'tourism_entities', userId),
      sumPoints(admin, 'tourism_features', userId),
      admin.schema('tourism_entities').from('reward_offers').select('*')
        .eq('active', true).eq('distribution','wallet').order('points_cost', { ascending: true }),
      admin.schema('tourism_entities').from('wallet_redemptions').select('*')
        .or(`holder_user_id.eq.${userId},and(holder_user_id.is.null,user_id.eq.${userId})`).order('created_at', { ascending: false }),
      admin.schema('tourism_entities').from('wallet_redemptions').select('*')
        .eq('user_id',userId).order('created_at',{ascending:false}),
      admin.schema('tourism_entities').from('wallet_prize_claims').select('*')
        .eq('user_id', userId).order('requested_at', { ascending: false }),
      admin.schema('tourism_entities').from('loyalty_programmes')
        .select('id,name,description,provider_entity_id,currency,points_per_unit,point_value,purchase_tasks,earning_rules')
        .eq('active',true).order('name'),
      admin.schema('tourism_entities').from('loyalty_purchases')
        .select('programme_id,purchase_task_id,points_awarded').eq('user_id',userId),
      admin.schema('tourism_entities').from('loyalty_programme_members')
        .select('programme_id').eq('user_id',userId),
    ]);
    const schemaReady = ![offersResult, redemptionsResult, claimsResult].some(({ error }) => missingSchema(error));
    for (const result of [offersResult, redemptionsResult, spendingResult, claimsResult]) {
      if (result.error && !missingSchema(result.error)) throw result.error;
    }
    const rawRedemptions = schemaReady ? redemptionsResult.data || [] : [];
    const spendingRedemptions=schemaReady?spendingResult.data||[]:[];
    const redeemedOfferIds=[...new Set([...rawRedemptions,...spendingRedemptions].map(item=>item.offer_id).filter(Boolean))];
    const redeemedOffers=redeemedOfferIds.length ? checked(await admin.schema('tourism_entities').from('reward_offers')
      .select('id,benefit_label,redemption_instructions,ends_at,partner_name,kind,promo_code,loyalty_programme_id,loyalty_task_id').in('id',redeemedOfferIds)) : [];
    const detailsById=new Map(redeemedOffers.map(item=>[item.id,item]));
    const redemptions=rawRedemptions.map(item=>({...item,received_from_another_member:item.user_id!==userId,offer:detailsById.get(item.offer_id)||null}));
    const claims = schemaReady ? claimsResult.data || [] : [];
    const now = new Date();
    const activeOffers = schemaReady ? (offersResult.data || []).filter((offer) =>
      (!offer.starts_at || new Date(offer.starts_at) <= now)
      && (!offer.ends_at || new Date(offer.ends_at) > now)) : [];
    const taskEarned=new Map();
    for(const purchase of checked(purchasePointsResult)){
      if(!purchase.purchase_task_id)continue;
      const key=`${purchase.programme_id}:${purchase.purchase_task_id}`;
      taskEarned.set(key,(taskEarned.get(key)||0)+Number(purchase.points_awarded||0));
    }
    const taskSpent=new Map();
    for(const redemption of spendingRedemptions){
      if(!['issued','used'].includes(redemption.status))continue;
      const offer=detailsById.get(redemption.offer_id);
      if(!offer?.loyalty_task_id)continue;
      const key=`${offer.loyalty_programme_id}:${offer.loyalty_task_id}`;
      taskSpent.set(key,(taskSpent.get(key)||0)+Number(redemption.points_cost||0));
    }
    const taskBalance=(programmeId,taskId)=>Math.max(0,(taskEarned.get(`${programmeId}:${taskId}`)||0)-(taskSpent.get(`${programmeId}:${taskId}`)||0));
    const joinedProgrammeIds = programmeMembershipsResult.error && missingSchema(programmeMembershipsResult.error)
      ? new Set() : new Set(checked(programmeMembershipsResult).map(row => row.programme_id));
    const programmes=checked(programmesResult).map(programme=>({...programme,joined:joinedProgrammeIds.has(programme.id),purchase_tasks:(programme.purchase_tasks||[]).map(task=>({...task,available_points:taskBalance(programme.id,task.id)}))}));
    const offers=activeOffers.map(offer=>({...offer,task_available_points:offer.loyalty_task_id?taskBalance(offer.loyalty_programme_id,offer.loyalty_task_id):null}));
    const earned = entityEarned + groupEarned;
    const spent = spendingRedemptions.filter((item) => item.status === 'issued' || item.status === 'used')
      .reduce((sum, item) => sum + Number(item.points_cost || 0), 0);
    const { data: profile } = await admin.schema('public').from('profiles')
      .select('display_name,username').eq('id', userId).maybeSingle();
    return res.json({
      walletReady: schemaReady,
      cardNumber: getRewardsCardNumber(userId),
      cardholder: profile?.display_name || profile?.username || req.walletUser.email?.split('@')[0] || 'ISLE traveler',
      earned,
      spent,
      balance: Math.max(0, earned - spent),
      membership: await cardMembership(admin, userId),
      loyaltyProgrammes: programmes,
      offers,
      redemptions,
      prizes: await wonPrizes(admin, userId, claims),
    });
  } catch (error) {
    console.error('[rewards wallet] load failed:', error?.message || error);
    return res.status(500).json({ error: 'Unable to load your rewards wallet right now.' });
  }
});

router.post('/offers/:offerId/redeem', async (req, res) => {
  const offerId = String(req.params.offerId || '');
  const idempotencyKey = String(req.body?.idempotencyKey || '');
  if (!UUID.test(offerId) || !UUID.test(idempotencyKey)) return res.status(400).json({ error: 'Invalid reward request.' });
  try {
    const { data, error } = await adminClient().schema('tourism_entities').rpc('redeem_reward_offer', {
      p_user_id: req.walletUser.id,
      p_offer_id: offerId,
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      if (missingSchema(error)) return res.status(503).json({ error: 'Reward redemptions are not configured yet.' });
      if (/INSUFFICIENT_TASK_POINTS/.test(error.message)) return res.status(409).json({ error: 'You do not have enough points earned through this task for the reward.' });
      if (/INSUFFICIENT_POINTS/.test(error.message)) return res.status(409).json({ error: 'You do not have enough points for this reward.' });
      if (/OFFER_SOLD_OUT/.test(error.message)) return res.status(409).json({ error: 'This reward is sold out.' });
      if (/OFFER_UNAVAILABLE/.test(error.message)) return res.status(409).json({ error: 'This reward is no longer available.' });
      throw error;
    }
    return res.json({ redemption: data?.[0] || null });
  } catch (error) {
    console.error('[rewards wallet] redemption failed:', error?.message || error);
    return res.status(500).json({ error: 'Unable to redeem this reward right now.' });
  }
});

router.post('/promo-code/lookup', async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,29}$/.test(code)) {
    return res.status(400).json({ error: 'Enter a valid promo code.' });
  }
  try {
    const { data: offer, error } = await adminClient().schema('tourism_entities').from('reward_offers')
      .select('id,title,description,partner_name,benefit_label,points_cost,redemption_instructions,starts_at,ends_at,kind,promo_code,loyalty_programme_id,loyalty_task_id,country')
      .eq('kind', 'promo_code').eq('distribution', 'wallet').eq('active', true).eq('promo_code', code).maybeSingle();
    if (error) throw error;
    const now = Date.now();
    if (!offer || (offer.starts_at && new Date(offer.starts_at).getTime() > now)
      || (offer.ends_at && new Date(offer.ends_at).getTime() <= now)) {
      return res.status(404).json({ error: 'That promo code was not found or is no longer active.' });
    }
    return res.set('Cache-Control', 'no-store').json({ offer });
  } catch (error) {
    console.error('[rewards wallet] promo lookup failed:', error?.message || error);
    return res.status(500).json({ error: 'Unable to look up that promo code right now.' });
  }
});

router.post('/programmes/:programmeId/join', async (req, res) => {
  const programmeId = String(req.params.programmeId || '');
  if (!UUID.test(programmeId)) return res.status(400).json({ error: 'Choose a valid loyalty programme.' });
  try {
    const admin = adminClient();
    const { data: programme, error: programmeError } = await admin.schema('tourism_entities')
      .from('loyalty_programmes').select('id').eq('id', programmeId).eq('active', true).maybeSingle();
    if (programmeError) throw programmeError;
    if (!programme) return res.status(404).json({ error: 'This loyalty programme is not currently available.' });
    const { error: joinError } = await admin.schema('tourism_entities').from('loyalty_programme_members')
      .insert({ programme_id: programmeId, user_id: req.walletUser.id });
    if (joinError && joinError.code !== '23505') throw joinError;
    return res.set('Cache-Control', 'no-store').json({ joined: true, alreadyJoined: joinError?.code === '23505' });
  } catch (error) {
    console.error('[rewards wallet] programme join failed:', error?.message || error);
    return res.status(500).json({ error: 'Unable to join this loyalty programme right now.' });
  }
});

router.post('/prizes/:challengeId/claim', async (req, res) => {
  const challengeId = String(req.params.challengeId || '');
  if (!UUID.test(challengeId)) return res.status(400).json({ error: 'Invalid challenge.' });
  try {
    const admin = adminClient();
    const userId = req.walletUser.id;
    const { data: winner, error: winnerError } = await admin.schema('tourism_entities')
      .from('v_challenge_leaderboard').select('rank')
      .eq('challenge_id', challengeId).eq('user_id', userId).eq('rank', 1).maybeSingle();
    if (winnerError) throw winnerError;
    if (!winner) return res.status(403).json({ error: 'Only the verified winner can claim this prize.' });
    const { data: challenge, error: challengeError } = await admin.schema('tourism_entities')
      .from('entity_challenges').select('id,prize,status,end_date')
      .eq('id', challengeId).maybeSingle();
    if (challengeError) throw challengeError;
    if (!challenge?.prize || !challengeClosed(challenge)) {
      return res.status(409).json({ error: 'This prize is not ready to claim yet.' });
    }
    const { data: existing, error: existingError } = await admin.schema('tourism_entities')
      .from('wallet_prize_claims').select('*')
      .eq('challenge_id', challengeId).eq('user_id', userId).maybeSingle();
    if (existingError) {
      if (missingSchema(existingError)) return res.status(503).json({ error: 'Prize claims are not configured yet.' });
      throw existingError;
    }
    if (existing) return res.json({ claim: existing });
    const { data: claim, error: claimError } = await admin.schema('tourism_entities')
      .from('wallet_prize_claims').insert({
        user_id: userId,
        challenge_id: challengeId,
        prize_title: String(challenge.prize),
      }).select('*').single();
    if (claimError) {
      if (claimError.code === '23505') {
        const { data: duplicate } = await admin.schema('tourism_entities')
          .from('wallet_prize_claims').select('*')
          .eq('challenge_id', challengeId).eq('user_id', userId).maybeSingle();
        if (duplicate) return res.json({ claim: duplicate });
      }
      throw claimError;
    }
    return res.json({ claim });
  } catch (error) {
    console.error('[rewards wallet] prize claim failed:', error?.message || error);
    return res.status(500).json({ error: 'Unable to claim this prize right now.' });
  }
});

registerRewardApprovalRoutes(router);
export default router;
