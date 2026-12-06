begin;

create table if not exists bills.side_hustle_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  ideas jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.side_hustle_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references bills.side_hustle_sessions(id) on delete set null,
  idea jsonb not null,
  title text not null,
  summary text,
  status text not null default 'active' check(status in ('active','paused','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.side_hustle_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references bills.side_hustle_plans(id) on delete cascade,
  phase integer not null check(phase > 0),
  phase_title text not null,
  task_order integer not null check(task_order > 0),
  title text not null,
  description text,
  points integer not null default 10 check(points >= 0),
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists side_hustle_sessions_user_idx on bills.side_hustle_sessions(user_id,created_at desc);
create index if not exists side_hustle_plans_user_idx on bills.side_hustle_plans(user_id,status,created_at desc);
create index if not exists side_hustle_tasks_plan_idx on bills.side_hustle_tasks(plan_id,phase,task_order);
alter table bills.side_hustle_sessions enable row level security;
alter table bills.side_hustle_plans enable row level security;
alter table bills.side_hustle_tasks enable row level security;
grant select,insert,update,delete on bills.side_hustle_sessions,bills.side_hustle_plans,bills.side_hustle_tasks to authenticated;
grant all privileges on bills.side_hustle_sessions,bills.side_hustle_plans,bills.side_hustle_tasks to service_role;
drop policy if exists "Users manage own hustle sessions" on bills.side_hustle_sessions;
create policy "Users manage own hustle sessions" on bills.side_hustle_sessions for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users manage own hustle plans" on bills.side_hustle_plans;
create policy "Users manage own hustle plans" on bills.side_hustle_plans for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users manage own hustle tasks" on bills.side_hustle_tasks;
create policy "Users manage own hustle tasks" on bills.side_hustle_tasks for all using(auth.uid()=user_id) with check(auth.uid()=user_id);

commit;

