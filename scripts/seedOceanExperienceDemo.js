// One-time, repeatable demo seed for the Supabase database shared by isleai.net.
// Run with --dry-run to validate without keeping any records.
import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';

const dryRun = process.argv.includes('--dry-run');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

const company = 'Ocean Experience';
const email = 'ocean-experience-demo@invalid.example';
const programmeName = 'Ocean Experience Demo Loyalty';
const offerTitle = 'Ocean Experience Demo Promo Claim';
const promoCode = 'OCEAN-DEMO-2026';
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 8000 });

await db.connect();
try {
  await db.query('begin');
  await db.query("set local lock_timeout = '5s'");
  await db.query('select pg_advisory_xact_lock(hashtext($1))', ['isle:ocean-experience-demo']);

  const existing = (await db.query(`select id, company_name, business_email from tourism_entities.entity_profiles
    where lower(company_name)=lower($1) or lower(business_email)=lower($2) for update`, [company, email])).rows;
  if (existing.some((row) => row.company_name !== company || row.business_email !== email)) {
    throw new Error('Ocean Experience already belongs to another entity profile; manual review is required.');
  }
  let profileId = existing[0]?.id;
  if (!profileId) {
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 12);
    profileId = (await db.query(`insert into tourism_entities.entity_profiles
      (company_name,business_email,password_hash,entity_type,contact_name,phone,address,operating_area,activity_category)
      values ($1,$2,$3,'activities','Demo operator','0000000','Demo listing — no physical venue','Barbados','Water experiences')
      returning id`, [company, email, passwordHash])).rows[0].id;
  }

  const programmes = (await db.query(`select id,provider_entity_id from tourism_entities.loyalty_programmes
    where lower(name)=lower($1) for update`, [programmeName])).rows;
  if (programmes.some((row) => row.provider_entity_id !== profileId)) throw new Error('Demo programme name is owned by another entity.');
  let programmeId = programmes[0]?.id;
  if (!programmeId) {
    programmeId = (await db.query(`insert into tourism_entities.loyalty_programmes
      (provider_entity_id,name,description,earning_rules,vip_points,exclusive_points,active,currency,points_per_unit,point_value)
      values ($1,$2,$3,$4,100,250,true,'BBD',1,0.10) returning id`, [profileId, programmeName,
        'Demo tourism loyalty programme for testing the Ocean Experience wallet flow. No real bookings or discounts.',
        'Demo only. Joining does not award points; no purchases or visits are verified by this programme.'])).rows[0].id;
  }

  const offers = (await db.query(`select id,provider_entity_id,loyalty_programme_id,promo_code,kind from tourism_entities.reward_offers
    where lower(title)=lower($1) or upper(promo_code)=upper($2) for update`, [offerTitle, promoCode])).rows;
  if (offers.some((row) => row.provider_entity_id !== profileId || row.loyalty_programme_id !== programmeId
      || row.promo_code !== promoCode || row.kind !== 'promo_code')) throw new Error('Demo promo conflicts with an existing offer.');
  let offerId = offers[0]?.id;
  if (!offerId) {
    offerId = (await db.query(`insert into tourism_entities.reward_offers
      (provider_entity_id,loyalty_programme_id,title,description,partner_name,country,kind,benefit_label,
       points_cost,redemption_instructions,active,distribution,creator_name,promo_code,max_redemptions)
      values ($1,$2,$3,$4,$5,'Barbados','promo_code',$6,1,$7,true,'wallet',$5,$8,25)
      returning id`, [profileId, programmeId, offerTitle,
        'Demo promo for testing wallet claims. No commercial value or real tourism service is included.',
        company, 'Demo voucher only — no cash value',
        'Enter the promo code in Rewards Wallet and claim using 1 point. The issued voucher is for demonstration only; it does not provide a real booking, experience, or discount.',
        promoCode])).rows[0].id;
  }

  if (dryRun) await db.query('rollback');
  else await db.query('commit');
  console.log(JSON.stringify({ dryRun, company, profileId, programmeId, offerId, promoCode, pointsCost: 1 }));
} catch (error) {
  await db.query('rollback').catch(() => {});
  throw error;
} finally {
  await db.end();
}
