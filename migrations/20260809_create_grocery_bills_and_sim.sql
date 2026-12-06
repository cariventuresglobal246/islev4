begin;

create table if not exists bills.grocery_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_name text not null default 'Grocery',
  provider text,
  amount numeric(12,2) not null check (amount >= 0),
  due_date date,
  household_size integer not null default 1 check (household_size > 0),
  reminder_enabled boolean not null default false,
  ocr_to_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.grocery_sim (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_id uuid not null references bills.grocery_bills(id) on delete cascade,
  item_name text not null,
  category text,
  quantity numeric(12,3) not null default 1 check (quantity > 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  item_total numeric(12,2) generated always as (quantity * unit_price) stored,
  tax_treatment text not null default 'verify' check (tax_treatment in ('verify','potentially_deductible','potentially_refundable','neither')),
  tax_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists grocery_bills_user_created_idx on bills.grocery_bills(user_id, created_at desc);
create index if not exists grocery_sim_user_bill_idx on bills.grocery_sim(user_id, bill_id);

alter table bills.grocery_bills enable row level security;
alter table bills.grocery_sim enable row level security;
grant select, insert, update, delete on bills.grocery_bills, bills.grocery_sim to authenticated;
grant all privileges on bills.grocery_bills, bills.grocery_sim to service_role;

drop policy if exists "Users manage own grocery bills" on bills.grocery_bills;
create policy "Users manage own grocery bills" on bills.grocery_bills for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own grocery items" on bills.grocery_sim;
create policy "Users manage own grocery items" on bills.grocery_sim for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

commit;

