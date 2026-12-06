begin;

alter table bills.water_sim
  add column if not exists users_count integer not null default 1 check (users_count > 0),
  add column if not exists last_calibrated_at timestamptz not null default now(),
  add column if not exists calibration_due_at timestamptz not null default (now() + interval '30 days');
alter table bills.gas_sim
  add column if not exists users_count integer not null default 1 check (users_count > 0),
  add column if not exists last_calibrated_at timestamptz not null default now(),
  add column if not exists calibration_due_at timestamptz not null default (now() + interval '30 days');
alter table bills.electricty_sim
  add column if not exists users_count integer not null default 1 check (users_count > 0),
  add column if not exists last_calibrated_at timestamptz not null default now(),
  add column if not exists calibration_due_at timestamptz not null default (now() + interval '30 days');

create or replace function bills.recalculate_water_sim()
returns trigger language plpgsql security definer set search_path = bills, public as $$
declare source_bill bills.water_bills%rowtype;
begin
  select * into source_bill from bills.water_bills where id = new.bill_id and user_id = new.user_id;
  if not found then raise exception 'Linked water bill does not belong to this user'; end if;
  new.unit_rate := coalesce(bills.utility_unit_rate('water', source_bill.amount, source_bill.usage_amount, source_bill.usage_unit, source_bill.ocr_to_json), new.unit_rate, 0);
  new.daily_usage := new.flow_rate_lpm * new.minutes_per_use * new.uses_per_day * new.quantity * new.users_count;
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
  new.daily_usage := new.consumption_kg_per_hour * new.hours_per_day * new.quantity * new.users_count;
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
  new.daily_usage := (new.watts * new.hours_per_day * new.quantity * new.users_count) / 1000.0;
  new.monthly_usage := new.daily_usage * (new.days_per_week / 7.0) * 30.4375;
  new.monthly_cost := round(new.monthly_usage * new.unit_rate, 2);
  new.contribution_percentage := case when source_bill.amount > 0 then round((new.monthly_cost / source_bill.amount) * 100, 4) else 0 end;
  new.updated_at := now();
  return new;
end $$;

create index if not exists water_sim_calibration_due_idx on bills.water_sim(user_id, calibration_due_at);
create index if not exists gas_sim_calibration_due_idx on bills.gas_sim(user_id, calibration_due_at);
create index if not exists electricty_sim_calibration_due_idx on bills.electricty_sim(user_id, calibration_due_at);

commit;

