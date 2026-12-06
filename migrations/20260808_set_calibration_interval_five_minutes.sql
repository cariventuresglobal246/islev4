begin;

-- Temporary testing cadence. Change interval '5 minutes' to interval '15 days' for production.
alter table bills.water_sim alter column calibration_due_at set default (now() + interval '5 minutes');
alter table bills.gas_sim alter column calibration_due_at set default (now() + interval '5 minutes');
alter table bills.electricty_sim alter column calibration_due_at set default (now() + interval '5 minutes');

update bills.water_sim
   set calibration_due_at = least(calibration_due_at, now() + interval '5 minutes');
update bills.gas_sim
   set calibration_due_at = least(calibration_due_at, now() + interval '5 minutes');
update bills.electricty_sim
   set calibration_due_at = least(calibration_due_at, now() + interval '5 minutes');

commit;

