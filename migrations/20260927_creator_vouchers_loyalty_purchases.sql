-- Creator campaigns, directly assigned one-use vouchers, and audited purchase points.
alter table tourism_entities.reward_offers
  add column if not exists creator_name text,
  add column if not exists promo_code text,
  add column if not exists loyalty_programme_id uuid references tourism_entities.loyalty_programmes(id),
  add column if not exists distribution text not null default 'wallet';
alter table tourism_entities.reward_offers drop constraint if exists reward_offers_distribution_check;
alter table tourism_entities.reward_offers add constraint reward_offers_distribution_check
  check (distribution in ('wallet','direct'));
create unique index if not exists reward_offers_promo_code_unique on tourism_entities.reward_offers(upper(promo_code)) where promo_code is not null;
alter table tourism_entities.wallet_redemptions drop constraint if exists wallet_redemptions_points_cost_check;
alter table tourism_entities.wallet_redemptions add constraint wallet_redemptions_points_cost_check check(points_cost>=0);
alter table tourism_entities.wallet_redemptions
  add column if not exists issued_source text not null default 'points',
  add column if not exists issued_by uuid references auth.users(id);
alter table tourism_entities.wallet_redemptions drop constraint if exists wallet_redemptions_issued_source_check;
alter table tourism_entities.wallet_redemptions add constraint wallet_redemptions_issued_source_check check(issued_source in ('points','company'));
create unique index if not exists wallet_redemptions_company_one_per_member on tourism_entities.wallet_redemptions(offer_id,user_id) where issued_source='company';
alter table tourism_entities.loyalty_programmes
  add column if not exists currency text not null default 'BBD',
  add column if not exists points_per_unit integer not null default 1;
alter table tourism_entities.loyalty_programmes drop constraint if exists loyalty_programmes_points_per_unit_check;
alter table tourism_entities.loyalty_programmes add constraint loyalty_programmes_points_per_unit_check check(points_per_unit between 1 and 100);
create table if not exists tourism_entities.loyalty_purchases (
  id uuid primary key default gen_random_uuid(),
  provider_entity_id uuid not null references tourism_entities.entity_profiles(id),
  programme_id uuid not null references tourism_entities.loyalty_programmes(id),
  user_id uuid not null references auth.users(id),
  receipt_reference text not null,
  amount_minor bigint not null check(amount_minor>0),
  currency text not null,
  points_awarded integer not null check(points_awarded>0),
  points_ledger_id uuid not null unique references tourism_entities.points_ledger(id),
  recorded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(provider_entity_id,receipt_reference)
);
create index if not exists loyalty_purchases_user_created_idx on tourism_entities.loyalty_purchases(user_id,created_at desc);
create index if not exists loyalty_purchases_operator_created_idx on tourism_entities.loyalty_purchases(provider_entity_id,created_at desc);
alter table tourism_entities.loyalty_purchases enable row level security;
revoke all on tourism_entities.loyalty_purchases from anon,authenticated;
grant all on tourism_entities.loyalty_purchases to service_role;
-- The pre-existing points-redemption RPC has no distribution test. Enforce it at
-- the table boundary as well as filtering direct vouchers from the wallet UI.
create or replace function tourism_entities.guard_direct_voucher_redemption() returns trigger
language plpgsql set search_path=pg_catalog,tourism_entities as $$
begin
  if new.issued_source='points' and exists (
    select 1 from tourism_entities.reward_offers o where o.id=new.offer_id and o.distribution='direct') then
    raise exception 'DIRECT_VOUCHER_ONLY' using errcode='23514';
  end if;
  if new.issued_source='company' and new.points_cost<>0 then
    raise exception 'COMPANY_VOUCHER_MUST_BE_FREE' using errcode='23514';
  end if;
  if new.issued_source='company' and not exists (
    select 1 from tourism_entities.reward_offers o where o.id=new.offer_id and o.distribution='direct') then
    raise exception 'COMPANY_VOUCHER_REQUIRES_DIRECT_OFFER' using errcode='23514';
  end if;
  return new;
end;$$;
drop trigger if exists wallet_redemptions_distribution_guard on tourism_entities.wallet_redemptions;
create trigger wallet_redemptions_distribution_guard before insert on tourism_entities.wallet_redemptions
  for each row execute function tourism_entities.guard_direct_voucher_redemption();
notify pgrst,'reload schema';
