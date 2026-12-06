begin;

create schema if not exists bills;

create or replace function bills.jsonb_positive_numeric(document jsonb, field_name text)
returns numeric
language sql
immutable
as $$
  select case
    when nullif(document ->> field_name, '') ~ '^\s*[0-9]+(?:\.[0-9]+)?\s*$'
      then (document ->> field_name)::numeric
    else null
  end
$$;

create or replace function bills.utility_unit_rate(
  utility_type text,
  bill_amount numeric,
  usage_amount numeric,
  usage_unit text,
  ocr_data jsonb
)
returns numeric
language plpgsql
immutable
as $$
declare
  direct_rate numeric;
  usage_value numeric;
  charge_value numeric;
  normalized_usage numeric;
  unit_value text := lower(coalesce(usage_unit, ocr_data ->> 'usageUnit', ''));
begin
  direct_rate := coalesce(
    bills.jsonb_positive_numeric(ocr_data, case utility_type when 'water' then 'ratePerM3' when 'gas' then 'ratePerKg' else 'ratePerKwh' end),
    bills.jsonb_positive_numeric(ocr_data, case utility_type when 'water' then 'waterRate' when 'gas' then 'gasRate' else 'electricityRate' end),
    bills.jsonb_positive_numeric(ocr_data, 'unitRate'),
    bills.jsonb_positive_numeric(ocr_data, 'tariffRate'),
    bills.jsonb_positive_numeric(ocr_data, 'rate')
  );
  if direct_rate is not null and direct_rate > 0 then
    return direct_rate;
  end if;

  usage_value := coalesce(usage_amount, bills.jsonb_positive_numeric(ocr_data, 'usage'));
  charge_value := coalesce(
    bills.jsonb_positive_numeric(ocr_data, 'currentCharges'),
    bills.jsonb_positive_numeric(ocr_data, 'amount'),
    bill_amount
  );
  if usage_value is null or usage_value <= 0 or charge_value is null or charge_value <= 0 then
    return null;
  end if;

  normalized_usage := usage_value;
  if utility_type = 'water' then
    if unit_value ~ 'gallon|(^|[^a-z])gal([^a-z]|$)' then normalized_usage := usage_value / 264.172052;
    elsif unit_value ~ 'litre|liter|(^|[^a-z])l([^a-z]|$)' then normalized_usage := usage_value / 1000;
    end if;
  elsif utility_type = 'gas' and unit_value ~ 'pound|(^|[^a-z])lb([^a-z]|$)' then
    normalized_usage := usage_value * 0.45359237;
  end if;

  return charge_value / nullif(normalized_usage, 0);
end;
$$;

create table if not exists bills.water_sim (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_id uuid not null references bills.water_bills(id) on delete cascade,
  appliance_name text not null,
  flow_rate_lpm numeric(14, 6) not null check (flow_rate_lpm >= 0),
  minutes_per_use numeric(12, 4) not null default 0 check (minutes_per_use >= 0),
  uses_per_day numeric(12, 4) not null default 0 check (uses_per_day >= 0),
  quantity numeric(12, 4) not null default 1 check (quantity > 0),
  days_per_week numeric(5, 2) not null default 7 check (days_per_week between 0 and 7),
  unit_rate numeric(16, 8),
  daily_usage numeric(18, 6) not null default 0,
  monthly_usage numeric(18, 6) not null default 0,
  monthly_cost numeric(14, 2) not null default 0,
  contribution_percentage numeric(9, 4) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bills.gas_sim (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_id uuid not null references bills.gas_bills(id) on delete cascade,
  appliance_name text not null,
  consumption_kg_per_hour numeric(14, 6) not null check (consumption_kg_per_hour >= 0),
  hours_per_day numeric(12, 4) not null default 0 check (hours_per_day >= 0),
  quantity numeric(12, 4) not null default 1 check (quantity > 0),
  days_per_week numeric(5, 2) not null default 7 check (days_per_week between 0 and 7),
  unit_rate numeric(16, 8),
  daily_usage numeric(18, 6) not null default 0,
  monthly_usage numeric(18, 6) not null default 0,
  monthly_cost numeric(14, 2) not null default 0,
  contribution_percentage numeric(9, 4) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The requested table name intentionally keeps the product spelling "electricty_sim".
create table if not exists bills.electricty_sim (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bill_id uuid not null references bills.light_bills(id) on delete cascade,
  appliance_name text not null,
  watts numeric(14, 4) not null check (watts >= 0),
  hours_per_day numeric(12, 4) not null default 0 check (hours_per_day >= 0),
  quantity numeric(12, 4) not null default 1 check (quantity > 0),
  days_per_week numeric(5, 2) not null default 7 check (days_per_week between 0 and 7),
  unit_rate numeric(16, 8),
  daily_usage numeric(18, 6) not null default 0,
  monthly_usage numeric(18, 6) not null default 0,
  monthly_cost numeric(14, 2) not null default 0,
  contribution_percentage numeric(9, 4) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function bills.recalculate_water_sim()
returns trigger language plpgsql security definer set search_path = bills, public as $$
declare source_bill bills.water_bills%rowtype;
begin
  select * into source_bill from bills.water_bills where id = new.bill_id and user_id = new.user_id;
  if not found then raise exception 'Linked water bill does not belong to this user'; end if;
  new.unit_rate := coalesce(bills.utility_unit_rate('water', source_bill.amount, source_bill.usage_amount, source_bill.usage_unit, source_bill.ocr_to_json), new.unit_rate, 0);
  new.daily_usage := new.flow_rate_lpm * new.minutes_per_use * new.uses_per_day * new.quantity;
  new.monthly_usage := new.daily_usage * (new.days_per_week / 7.0) * 30.4375;
  new.monthly_cost := round((new.monthly_usage / 1000.0) * new.unit_rate, 2);
  new.contribution_percentage := case when source_bill.amount > 0 then round((new.monthly_cost / source_bill.amount) * 100, 4) else 0 end;
  new.updated_at := now();
  return new;
end $$;

create or replace function bills.recalculate_gas_sim()
returns trigger language plpgsql security definer set search_path = bills, public as $$
declare source_bill bills.gas_bills%rowtype;
begin
  select * into source_bill from bills.gas_bills where id = new.bill_id and user_id = new.user_id;
  if not found then raise exception 'Linked gas bill does not belong to this user'; end if;
  new.unit_rate := coalesce(bills.utility_unit_rate('gas', source_bill.amount, source_bill.usage_amount, source_bill.usage_unit, source_bill.ocr_to_json), new.unit_rate, 0);
  new.daily_usage := new.consumption_kg_per_hour * new.hours_per_day * new.quantity;
  new.monthly_usage := new.daily_usage * (new.days_per_week / 7.0) * 30.4375;
  new.monthly_cost := round(new.monthly_usage * new.unit_rate, 2);
  new.contribution_percentage := case when source_bill.amount > 0 then round((new.monthly_cost / source_bill.amount) * 100, 4) else 0 end;
  new.updated_at := now();
  return new;
end $$;

create or replace function bills.recalculate_electricty_sim()
returns trigger language plpgsql security definer set search_path = bills, public as $$
declare source_bill bills.light_bills%rowtype;
begin
  select * into source_bill from bills.light_bills where id = new.bill_id and user_id = new.user_id;
  if not found then raise exception 'Linked electricity bill does not belong to this user'; end if;
  new.unit_rate := coalesce(bills.utility_unit_rate('electricity', source_bill.amount, source_bill.usage_amount, source_bill.usage_unit, source_bill.ocr_to_json), new.unit_rate, 0);
  new.daily_usage := (new.watts * new.hours_per_day * new.quantity) / 1000.0;
  new.monthly_usage := new.daily_usage * (new.days_per_week / 7.0) * 30.4375;
  new.monthly_cost := round(new.monthly_usage * new.unit_rate, 2);
  new.contribution_percentage := case when source_bill.amount > 0 then round((new.monthly_cost / source_bill.amount) * 100, 4) else 0 end;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists water_sim_recalculate on bills.water_sim;
create trigger water_sim_recalculate before insert or update on bills.water_sim for each row execute function bills.recalculate_water_sim();
drop trigger if exists gas_sim_recalculate on bills.gas_sim;
create trigger gas_sim_recalculate before insert or update on bills.gas_sim for each row execute function bills.recalculate_gas_sim();
drop trigger if exists electricty_sim_recalculate on bills.electricty_sim;
create trigger electricty_sim_recalculate before insert or update on bills.electricty_sim for each row execute function bills.recalculate_electricty_sim();

create or replace function bills.refresh_linked_simulations()
returns trigger language plpgsql security definer set search_path = bills, public as $$
begin
  if tg_table_name = 'water_bills' then update bills.water_sim set updated_at = now() where bill_id = new.id;
  elsif tg_table_name = 'gas_bills' then update bills.gas_sim set updated_at = now() where bill_id = new.id;
  elsif tg_table_name = 'light_bills' then update bills.electricty_sim set updated_at = now() where bill_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists water_bill_refresh_simulations on bills.water_bills;
create trigger water_bill_refresh_simulations after update of amount, usage_amount, usage_unit, ocr_to_json on bills.water_bills for each row execute function bills.refresh_linked_simulations();
drop trigger if exists gas_bill_refresh_simulations on bills.gas_bills;
create trigger gas_bill_refresh_simulations after update of amount, usage_amount, usage_unit, ocr_to_json on bills.gas_bills for each row execute function bills.refresh_linked_simulations();
drop trigger if exists light_bill_refresh_simulations on bills.light_bills;
create trigger light_bill_refresh_simulations after update of amount, usage_amount, usage_unit, ocr_to_json on bills.light_bills for each row execute function bills.refresh_linked_simulations();

create index if not exists water_sim_user_bill_idx on bills.water_sim(user_id, bill_id);
create index if not exists gas_sim_user_bill_idx on bills.gas_sim(user_id, bill_id);
create index if not exists electricty_sim_user_bill_idx on bills.electricty_sim(user_id, bill_id);

alter table bills.water_sim enable row level security;
alter table bills.gas_sim enable row level security;
alter table bills.electricty_sim enable row level security;
grant select, insert, update, delete on bills.water_sim, bills.gas_sim, bills.electricty_sim to authenticated;
grant all privileges on bills.water_sim, bills.gas_sim, bills.electricty_sim to service_role;

drop policy if exists "Users manage own water simulations" on bills.water_sim;
create policy "Users manage own water simulations" on bills.water_sim for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own gas simulations" on bills.gas_sim;
create policy "Users manage own gas simulations" on bills.gas_sim for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own electricity simulations" on bills.electricty_sim;
create policy "Users manage own electricity simulations" on bills.electricty_sim for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

commit;

