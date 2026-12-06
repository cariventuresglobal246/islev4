-- Operator-defined points thresholds that fill matching loyalty discount offers.
alter table tourism_entities.loyalty_programmes
  add column if not exists discount_tiers jsonb not null default '[]'::jsonb;

alter table tourism_entities.loyalty_programmes
  drop constraint if exists loyalty_programmes_discount_tiers_check;
alter table tourism_entities.loyalty_programmes
  add constraint loyalty_programmes_discount_tiers_check
  check (jsonb_typeof(discount_tiers) = 'array' and jsonb_array_length(discount_tiers) <= 20);

notify pgrst, 'reload schema';
