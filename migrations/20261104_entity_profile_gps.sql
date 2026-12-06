begin;

alter table tourism_entities.entity_profiles
  add column if not exists gps_latitude double precision,
  add column if not exists gps_longitude double precision;

-- Only copy a location when the provider's active records agree on one site.
with sites as (
  select entity_id, latitude::double precision as lat, longitude::double precision as lng
  from tourism_entities.accommodationprovider_listings where active
  union
  select entity_id, latitude::double precision, longitude::double precision
  from tourism_entities.activitiesprovider_activities where active
), single_site as (
  select entity_id, min(lat) as lat, min(lng) as lng
  from sites
  where lat between -90 and 90 and lng between -180 and 180
    and (lat <> 0 or lng <> 0)
  group by entity_id having count(distinct (lat, lng)) = 1
)
update tourism_entities.entity_profiles as profile
set gps_latitude = site.lat, gps_longitude = site.lng
from single_site as site
where profile.id = site.entity_id
  and profile.gps_latitude is null and profile.gps_longitude is null;

-- Expose only the provider ID and coordinates, without widening profile RLS.
create or replace function tourism_entities.wanderlust_provider_locations()
returns table (id uuid, gps_latitude double precision, gps_longitude double precision)
language sql stable security definer set search_path = ''
as $$
  select profile.id, profile.gps_latitude, profile.gps_longitude
  from tourism_entities.entity_profiles as profile
  where profile.gps_latitude between -90 and 90
    and profile.gps_longitude between -180 and 180
    and exists (
      select 1 from tourism_entities.reward_offers as offer
      where offer.provider_entity_id = profile.id and offer.active and offer.distribution = 'wallet'
      union all
      select 1 from tourism_entities.loyalty_programmes as programme
      where programme.provider_entity_id = profile.id and programme.active
    );
$$;
revoke all on function tourism_entities.wanderlust_provider_locations() from public, anon;
grant execute on function tourism_entities.wanderlust_provider_locations() to authenticated;
notify pgrst, 'reload schema';
commit;
