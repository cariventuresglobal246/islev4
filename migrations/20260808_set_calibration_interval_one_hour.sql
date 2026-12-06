begin;

-- Temporary testing cadence. Change interval '1 hour' to interval '15 days' for production.
alter table bills.water_sim alter column calibration_due_at set default (now() + interval '1 hour');
alter table bills.gas_sim alter column calibration_due_at set default (now() + interval '1 hour');
alter table bills.electricty_sim alter column calibration_due_at set default (now() + interval '1 hour');

update bills.water_sim
   set calibration_due_at = least(calibration_due_at, last_calibrated_at + interval '1 hour');
update bills.gas_sim
   set calibration_due_at = least(calibration_due_at, last_calibrated_at + interval '1 hour');
update bills.electricty_sim
   set calibration_due_at = least(calibration_due_at, last_calibrated_at + interval '1 hour');

commit;

