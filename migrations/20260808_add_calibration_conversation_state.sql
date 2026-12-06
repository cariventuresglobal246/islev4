begin;

alter table bills.water_sim
  add column if not exists calibration_step integer,
  add column if not exists calibration_answers jsonb not null default '{}'::jsonb,
  add column if not exists calibration_started_at timestamptz;
alter table bills.gas_sim
  add column if not exists calibration_step integer,
  add column if not exists calibration_answers jsonb not null default '{}'::jsonb,
  add column if not exists calibration_started_at timestamptz;
alter table bills.electricty_sim
  add column if not exists calibration_step integer,
  add column if not exists calibration_answers jsonb not null default '{}'::jsonb,
  add column if not exists calibration_started_at timestamptz;

commit;

