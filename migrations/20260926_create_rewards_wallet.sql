-- ISLE rewards are vouchers and prize claims, not payment cards.
create table if not exists tourism_entities.reward_offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  partner_name text not null,
  country text,
  kind text not null check (kind in ('loyalty', 'discount')),
  benefit_label text not null,
  points_cost integer not null check (points_cost > 0),
  redemption_instructions text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table if not exists tourism_entities.wallet_redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  offer_id uuid not null references tourism_entities.reward_offers(id),
  offer_title text not null,
  points_cost integer not null check (points_cost > 0),
  voucher_code text not null unique,
  idempotency_key uuid not null,
  status text not null default 'issued' check (status in ('issued', 'used', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create index if not exists wallet_redemptions_user_created_idx
  on tourism_entities.wallet_redemptions (user_id, created_at desc);
create index if not exists wallet_redemptions_offer_status_idx
  on tourism_entities.wallet_redemptions (offer_id, status);

create table if not exists tourism_entities.wallet_prize_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  challenge_id uuid not null,
  prize_title text not null,
  status text not null default 'requested' check (status in ('requested', 'fulfilled', 'cancelled')),
  requested_at timestamptz not null default now(),
  fulfilled_at timestamptz,
  unique (user_id, challenge_id)
);

create index if not exists wallet_prize_claims_user_idx
  on tourism_entities.wallet_prize_claims (user_id, requested_at desc);

alter table tourism_entities.reward_offers enable row level security;
alter table tourism_entities.wallet_redemptions enable row level security;
alter table tourism_entities.wallet_prize_claims enable row level security;
revoke all on tourism_entities.reward_offers from anon, authenticated;
revoke all on tourism_entities.wallet_redemptions from anon, authenticated;
revoke all on tourism_entities.wallet_prize_claims from anon, authenticated;

-- The API calls this as service_role after validating the Supabase user JWT.
-- The per-user advisory lock makes balance checks atomic across different offers.
create or replace function tourism_entities.redeem_reward_offer(
  p_user_id uuid,
  p_offer_id uuid,
  p_idempotency_key uuid
)
returns table (redemption_id uuid, code text, cost integer, redemption_status text)
language plpgsql
set search_path = pg_catalog, tourism_entities
as $$
declare
  v_offer tourism_entities.reward_offers%rowtype;
  v_existing tourism_entities.wallet_redemptions%rowtype;
  v_earned bigint;
  v_spent bigint;
  v_issued bigint;
  v_new tourism_entities.wallet_redemptions%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 41257));

  select wr.* into v_existing
    from tourism_entities.wallet_redemptions wr
   where wr.user_id = p_user_id and wr.idempotency_key = p_idempotency_key;
  if found then
    return query select v_existing.id, v_existing.voucher_code, v_existing.points_cost, v_existing.status;
    return;
  end if;

  select ro.* into v_offer
    from tourism_entities.reward_offers ro
   where ro.id = p_offer_id
   for update;
  if not found or not v_offer.active
     or (v_offer.starts_at is not null and v_offer.starts_at > now())
     or (v_offer.ends_at is not null and v_offer.ends_at <= now()) then
    raise exception 'OFFER_UNAVAILABLE';
  end if;

  if v_offer.max_redemptions is not null then
    select count(*) into v_issued
      from tourism_entities.wallet_redemptions wr
     where wr.offer_id = p_offer_id and wr.status in ('issued', 'used');
    if v_issued >= v_offer.max_redemptions then
      raise exception 'OFFER_SOLD_OUT';
    end if;
  end if;

  select coalesce(sum(greatest(pl.points_awarded, 0)), 0) into v_earned
    from tourism_entities.points_ledger pl
   where pl.user_id = p_user_id;
  select v_earned + coalesce(sum(greatest(pl.points_awarded, 0)), 0) into v_earned
    from tourism_features.points_ledger pl
   where pl.user_id = p_user_id;
  select coalesce(sum(wr.points_cost), 0) into v_spent
    from tourism_entities.wallet_redemptions wr
   where wr.user_id = p_user_id and wr.status in ('issued', 'used');
  if v_earned - v_spent < v_offer.points_cost then
    raise exception 'INSUFFICIENT_POINTS';
  end if;

  insert into tourism_entities.wallet_redemptions
    (user_id, offer_id, offer_title, points_cost, voucher_code, idempotency_key)
  values
    (p_user_id, p_offer_id, v_offer.title, v_offer.points_cost,
     'ISLE-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
     p_idempotency_key)
  returning * into v_new;

  return query select v_new.id, v_new.voucher_code, v_new.points_cost, v_new.status;
end;
$$;

revoke all on function tourism_entities.redeem_reward_offer(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function tourism_entities.redeem_reward_offer(uuid, uuid, uuid) to service_role;
notify pgrst, 'reload schema';
