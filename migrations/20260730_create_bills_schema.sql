begin;

create schema if not exists bills;

grant usage on schema bills to authenticated, service_role;

create table if not exists bills.water_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_name text not null default 'Water',
  provider text,
  amount numeric(12, 2) not null check (amount >= 0),
  due_date date,
  usage_amount numeric(14, 4),
  usage_unit text,
  previous_amount numeric(12, 2),
  reminder_enabled boolean not null default false,
  ocr_to_json jsonb not null default '{}'::jsonb check (jsonb_typeof(ocr_to_json) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.light_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_name text not null default 'Electricity',
  provider text,
  amount numeric(12, 2) not null check (amount >= 0),
  due_date date,
  usage_amount numeric(14, 4),
  usage_unit text default 'kWh',
  previous_amount numeric(12, 2),
  reminder_enabled boolean not null default false,
  ocr_to_json jsonb not null default '{}'::jsonb check (jsonb_typeof(ocr_to_json) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.gas_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_name text not null default 'Gas',
  provider text,
  amount numeric(12, 2) not null check (amount >= 0),
  due_date date,
  usage_amount numeric(14, 4),
  usage_unit text,
  previous_amount numeric(12, 2),
  reminder_enabled boolean not null default false,
  ocr_to_json jsonb not null default '{}'::jsonb check (jsonb_typeof(ocr_to_json) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.other_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_name text not null,
  provider text,
  amount numeric(12, 2) not null check (amount >= 0),
  due_date date,
  reminder_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists water_bills_user_due_idx on bills.water_bills (user_id, due_date);
create index if not exists light_bills_user_due_idx on bills.light_bills (user_id, due_date);
create index if not exists gas_bills_user_due_idx on bills.gas_bills (user_id, due_date);
create index if not exists other_bills_user_due_idx on bills.other_bills (user_id, due_date);

alter table bills.water_bills enable row level security;
alter table bills.light_bills enable row level security;
alter table bills.gas_bills enable row level security;
alter table bills.other_bills enable row level security;

grant select, insert, update, delete on bills.water_bills to authenticated;
grant select, insert, update, delete on bills.light_bills to authenticated;
grant select, insert, update, delete on bills.gas_bills to authenticated;
grant select, insert, update, delete on bills.other_bills to authenticated;
grant all privileges on all tables in schema bills to service_role;

drop policy if exists "Users manage own water bills" on bills.water_bills;
create policy "Users manage own water bills" on bills.water_bills
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own light bills" on bills.light_bills;
create policy "Users manage own light bills" on bills.light_bills
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own gas bills" on bills.gas_bills;
create policy "Users manage own gas bills" on bills.gas_bills
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own other bills" on bills.other_bills;
create policy "Users manage own other bills" on bills.other_bills
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

commit;

