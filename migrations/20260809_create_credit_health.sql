begin;

create table if not exists bills.credit_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  monthly_income numeric(14,2) check (monthly_income >= 0),
  total_debt numeric(14,2) check (total_debt >= 0),
  revolving_balance numeric(14,2) check (revolving_balance >= 0),
  total_credit_limit numeric(14,2) check (total_credit_limit >= 0),
  oldest_account_months integer check (oldest_account_months >= 0),
  late_payments_12m integer check (late_payments_12m >= 0),
  missed_payments_12m integer check (missed_payments_12m >= 0),
  applications_6m integer check (applications_6m >= 0),
  defaults_count integer check (defaults_count >= 0),
  collections_count integer check (collections_count >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists bills.credit_payment_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_type text,
  bill_id uuid,
  due_date date not null,
  paid_date date,
  amount_due numeric(14,2) not null default 0 check (amount_due >= 0),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  status text not null check (status in ('pending','on_time','late','missed','collection','default')),
  created_at timestamptz not null default now()
);

create table if not exists bills.credit_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lender_name text,
  product_type text,
  applied_at date not null,
  outcome text check (outcome in ('pending','approved','declined','withdrawn')),
  created_at timestamptz not null default now()
);

create table if not exists bills.credit_adverse_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('default','collection','judgment','write_off')),
  creditor_name text,
  amount numeric(14,2) check (amount >= 0),
  occurred_at date,
  resolved_at date,
  created_at timestamptz not null default now()
);

create table if not exists bills.credit_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  health_score integer not null check (health_score between 0 and 100),
  band text not null check (band in ('needs_attention','fair','good','strong')),
  factors jsonb not null default '{}'::jsonb,
  missing_fields jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists credit_payment_history_user_due_idx on bills.credit_payment_history(user_id,due_date desc);
create index if not exists credit_applications_user_date_idx on bills.credit_applications(user_id,applied_at desc);
create index if not exists credit_adverse_events_user_date_idx on bills.credit_adverse_events(user_id,occurred_at desc);
create index if not exists credit_assessments_user_created_idx on bills.credit_assessments(user_id,created_at desc);

alter table bills.credit_profiles enable row level security;
alter table bills.credit_payment_history enable row level security;
alter table bills.credit_applications enable row level security;
alter table bills.credit_adverse_events enable row level security;
alter table bills.credit_assessments enable row level security;
grant select,insert,update,delete on bills.credit_profiles,bills.credit_payment_history,bills.credit_applications,bills.credit_adverse_events,bills.credit_assessments to authenticated;
grant all privileges on bills.credit_profiles,bills.credit_payment_history,bills.credit_applications,bills.credit_adverse_events,bills.credit_assessments to service_role;

drop policy if exists "Users manage own credit profile" on bills.credit_profiles;
create policy "Users manage own credit profile" on bills.credit_profiles for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Users manage own payment history" on bills.credit_payment_history;
create policy "Users manage own payment history" on bills.credit_payment_history for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Users manage own credit applications" on bills.credit_applications;
create policy "Users manage own credit applications" on bills.credit_applications for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Users manage own adverse events" on bills.credit_adverse_events;
create policy "Users manage own adverse events" on bills.credit_adverse_events for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Users read own credit assessments" on bills.credit_assessments;
create policy "Users read own credit assessments" on bills.credit_assessments for select using (auth.uid()=user_id);

commit;

