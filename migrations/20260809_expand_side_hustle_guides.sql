begin;

alter table bills.side_hustle_plans add column if not exists guide jsonb not null default '{}'::jsonb;
alter table bills.side_hustle_plans add column if not exists viability_score integer check(viability_score between 0 and 100);
alter table bills.side_hustle_plans add column if not exists viability_band text check(viability_band in ('low','uncertain','promising','strong'));
alter table bills.side_hustle_plans add column if not exists target_launch_date date;
alter table bills.side_hustle_plans add column if not exists next_check_in_at timestamptz;
alter table bills.side_hustle_tasks add column if not exists due_at timestamptz;
alter table bills.side_hustle_tasks add column if not exists timer_minutes integer not null default 30 check(timer_minutes > 0);
alter table bills.side_hustle_tasks add column if not exists timer_started_at timestamptz;
alter table bills.side_hustle_tasks add column if not exists evidence_note text;

commit;

