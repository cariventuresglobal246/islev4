-- New loyalty programmes begin with a 1:1 earning and redemption value.
-- Existing programme values are intentionally preserved.
alter table tourism_entities.loyalty_programmes
  alter column point_value set default 1;

notify pgrst, 'reload schema';
