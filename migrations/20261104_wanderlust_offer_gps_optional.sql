-- OPTIONAL, NOT APPLIED. Existing provider GPS can be used when unambiguous.
-- Set these fields to the actual redemption site, not a business mailing address.
alter table tourism_entities.reward_offers
  add column if not exists gps_latitude double precision,
  add column if not exists gps_longitude double precision;
alter table tourism_entities.loyalty_programmes
  add column if not exists gps_latitude double precision,
  add column if not exists gps_longitude double precision;

-- Constraints are intentionally separate so migration owners can inspect and
-- validate any previously populated coordinates before applying them.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'reward_offers_gps_pair_valid' and conrelid = 'tourism_entities.reward_offers'::regclass) then
    alter table tourism_entities.reward_offers add constraint reward_offers_gps_pair_valid check (
      (gps_latitude is null and gps_longitude is null) or
      (gps_latitude is not null and gps_longitude is not null and gps_latitude between -90 and 90 and gps_longitude between -180 and 180)
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'loyalty_programmes_gps_pair_valid' and conrelid = 'tourism_entities.loyalty_programmes'::regclass) then
    alter table tourism_entities.loyalty_programmes add constraint loyalty_programmes_gps_pair_valid check (
      (gps_latitude is null and gps_longitude is null) or
      (gps_latitude is not null and gps_longitude is not null and gps_latitude between -90 and 90 and gps_longitude between -180 and 180)
    );
  end if;
end $$;
