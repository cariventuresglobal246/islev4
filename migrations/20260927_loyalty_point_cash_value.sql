-- Operator-defined monetary redemption value for loyalty points.
alter table tourism_entities.loyalty_programmes
  add column if not exists point_value numeric(12,6) not null default 0.01;

alter table tourism_entities.loyalty_programmes
  drop constraint if exists loyalty_programmes_point_value_check;
alter table tourism_entities.loyalty_programmes
  add constraint loyalty_programmes_point_value_check
  check (point_value > 0 and point_value <= 100);

notify pgrst, 'reload schema';
