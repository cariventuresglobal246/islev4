begin;

create table if not exists bills.income_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  monthly_amount numeric(14,2) not null check (monthly_amount >= 0),
  source_type text not null default 'other',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.additional_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  monthly_amount numeric(14,2) not null check (monthly_amount >= 0),
  category text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.monthly_budgets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  spending_limit numeric(14,2) not null check (spending_limit >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists bills.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  reason text not null,
  target_amount numeric(14,2) not null check (target_amount > 0),
  saved_amount numeric(14,2) not null default 0 check (saved_amount >= 0),
  target_date date,
  status text not null default 'active' check (status in ('active','completed','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.savings_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  monthly_income numeric(14,2) not null,
  monthly_bills numeric(14,2) not null,
  additional_expenses numeric(14,2) not null,
  calculated_savings numeric(14,2) not null,
  budget_limit numeric(14,2),
  created_at timestamptz not null default now()
);

create index if not exists income_sources_user_idx on bills.income_sources(user_id,active);
create index if not exists additional_expenses_user_idx on bills.additional_expenses(user_id,active);
create index if not exists savings_goals_user_idx on bills.savings_goals(user_id,status);
create index if not exists savings_snapshots_user_idx on bills.savings_snapshots(user_id,created_at desc);

alter table bills.income_sources enable row level security;
alter table bills.additional_expenses enable row level security;
alter table bills.monthly_budgets enable row level security;
alter table bills.savings_goals enable row level security;
alter table bills.savings_snapshots enable row level security;
grant select,insert,update,delete on bills.income_sources,bills.additional_expenses,bills.monthly_budgets,bills.savings_goals,bills.savings_snapshots to authenticated;
grant all privileges on bills.income_sources,bills.additional_expenses,bills.monthly_budgets,bills.savings_goals,bills.savings_snapshots to service_role;

drop policy if exists "Users manage own income sources" on bills.income_sources;
create policy "Users manage own income sources" on bills.income_sources for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users manage own additional expenses" on bills.additional_expenses;
create policy "Users manage own additional expenses" on bills.additional_expenses for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users manage own monthly budget" on bills.monthly_budgets;
create policy "Users manage own monthly budget" on bills.monthly_budgets for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users manage own savings goals" on bills.savings_goals;
create policy "Users manage own savings goals" on bills.savings_goals for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users read own savings snapshots" on bills.savings_snapshots;
create policy "Users read own savings snapshots" on bills.savings_snapshots for select using(auth.uid()=user_id);

commit;

