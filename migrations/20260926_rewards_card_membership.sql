-- One wallet card per traveler. Tiers are assigned by a trusted operator/admin,
-- never by the browser or by invented upgrade thresholds.
alter table tourism_entities.entity_profiles add column if not exists logo_url text;

create table if not exists tourism_entities.wallet_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  operator_entity_id uuid references tourism_entities.entity_profiles(id),
  tier text not null default 'standard' check (tier in ('standard', 'vip', 'exclusive')),
  next_tier text check (next_tier in ('vip', 'exclusive')),
  next_tier_points integer check (next_tier_points > 0),
  updated_at timestamptz not null default now(),
  check ((next_tier is null) = (next_tier_points is null)),
  check (next_tier is null or (tier = 'standard' and next_tier in ('vip', 'exclusive')) or (tier = 'vip' and next_tier = 'exclusive'))
);
alter table tourism_entities.wallet_memberships enable row level security;
revoke all on tourism_entities.wallet_memberships from anon, authenticated;
grant select, insert, update, delete on tourism_entities.wallet_memberships to service_role;
notify pgrst, 'reload schema';
