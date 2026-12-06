-- Card numbers identify a wallet, never authorize redemption by themselves.
alter table tourism_entities.reward_offers
  add column if not exists provider_entity_id uuid references tourism_entities.entity_profiles(id);
alter table tourism_entities.reward_offers drop constraint if exists reward_offers_kind_check;
alter table tourism_entities.reward_offers add constraint reward_offers_kind_check
  check (kind in ('loyalty', 'discount', 'promo_code'));
alter table tourism_entities.wallet_redemptions
  add column if not exists approved_by uuid references auth.users(id),
  add column if not exists approved_at timestamptz;
alter table tourism_entities.wallet_prize_claims
  add column if not exists approved_by uuid references auth.users(id);
create table if not exists tourism_entities.wallet_card_registry (
  user_id uuid primary key references auth.users(id) on delete cascade,
  card_number text not null unique check (card_number ~ '^ISLE-[0-9]{16}$')
);
create table if not exists tourism_entities.wallet_approval_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists wallet_approval_sessions_user_idx
  on tourism_entities.wallet_approval_sessions(user_id, created_at desc);
alter table tourism_entities.wallet_card_registry enable row level security;
alter table tourism_entities.wallet_approval_sessions enable row level security;
revoke all on tourism_entities.wallet_card_registry, tourism_entities.wallet_approval_sessions from anon, authenticated;
grant all on tourism_entities.wallet_card_registry, tourism_entities.wallet_approval_sessions to service_role;
notify pgrst, 'reload schema';
