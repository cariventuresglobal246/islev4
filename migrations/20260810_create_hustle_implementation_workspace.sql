begin;

create table if not exists bills.side_hustle_section_state (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references bills.side_hustle_plans(id) on delete cascade,
  section_title text not null,
  data jsonb not null default '{}'::jsonb,
  assistant_log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(plan_id, section_title)
);

create table if not exists bills.side_hustle_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references bills.side_hustle_plans(id) on delete cascade,
  file_name text not null,
  mime_type text,
  extracted_text text,
  ai_summary text,
  created_at timestamptz not null default now()
);

create index if not exists side_hustle_section_state_plan_idx on bills.side_hustle_section_state(plan_id, section_title);
create index if not exists side_hustle_documents_plan_idx on bills.side_hustle_documents(plan_id, created_at desc);
alter table bills.side_hustle_section_state enable row level security;
alter table bills.side_hustle_documents enable row level security;
grant select,insert,update,delete on bills.side_hustle_section_state,bills.side_hustle_documents to authenticated;
grant all privileges on bills.side_hustle_section_state,bills.side_hustle_documents to service_role;
drop policy if exists "Users manage own hustle section state" on bills.side_hustle_section_state;
create policy "Users manage own hustle section state" on bills.side_hustle_section_state for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users manage own hustle documents" on bills.side_hustle_documents;
create policy "Users manage own hustle documents" on bills.side_hustle_documents for all using(auth.uid()=user_id) with check(auth.uid()=user_id);

commit;

