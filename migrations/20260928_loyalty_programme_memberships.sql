create table if not exists tourism_entities.loyalty_programme_members (
  programme_id uuid not null references tourism_entities.loyalty_programmes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (programme_id, user_id)
);

create index if not exists loyalty_programme_members_user_idx
  on tourism_entities.loyalty_programme_members(user_id, joined_at desc);

alter table tourism_entities.loyalty_programme_members enable row level security;
revoke all on tourism_entities.loyalty_programme_members from anon, authenticated;
grant all on tourism_entities.loyalty_programme_members to service_role;

notify pgrst, 'reload schema';
