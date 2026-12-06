begin;

alter table bills.water_sim alter column calibration_due_at set default (now() + interval '15 days');
alter table bills.gas_sim alter column calibration_due_at set default (now() + interval '15 days');
alter table bills.electricty_sim alter column calibration_due_at set default (now() + interval '15 days');

update bills.water_sim set calibration_due_at = now() + interval '15 days';
update bills.gas_sim set calibration_due_at = now() + interval '15 days';
update bills.electricty_sim set calibration_due_at = now() + interval '15 days';

commit;
