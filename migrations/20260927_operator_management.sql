-- Operator-owned configuration and delegated staff. Passwords live only in Supabase Auth.
create table if not exists tourism_entities.entity_approvers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  provider_entity_id uuid not null references tourism_entities.entity_profiles(id),
  display_name text not null,
  email text not null,
  active boolean not null default true,
  can_rewards boolean not null default true,
  can_challenges boolean not null default true,
  requires_password_change boolean not null default true,
  temporary_expires_at timestamptz not null default now()+interval '24 hours',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists entity_approvers_provider_idx on tourism_entities.entity_approvers(provider_entity_id);
create table if not exists tourism_entities.loyalty_programmes (
  id uuid primary key default gen_random_uuid(),
  provider_entity_id uuid not null references tourism_entities.entity_profiles(id),
  name text not null,
  description text not null default '',
  earning_rules text not null,
  vip_points integer not null check(vip_points>0),
  exclusive_points integer not null check(exclusive_points>vip_points),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table tourism_entities.entity_approvers enable row level security;
alter table tourism_entities.loyalty_programmes enable row level security;
revoke all on tourism_entities.entity_approvers,tourism_entities.loyalty_programmes from anon,authenticated;
grant all on tourism_entities.entity_approvers,tourism_entities.loyalty_programmes to service_role;
alter table tourism_entities.challenge_verification_codes
  add column if not exists approver_name text,
  add column if not exists generated_by uuid references auth.users(id);
notify pgrst, 'reload schema';
