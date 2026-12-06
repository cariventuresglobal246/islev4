begin;

alter table tourism_entities.entity_profiles
  add column if not exists gps_is_approximate boolean not null default false,
  add column if not exists gps_location_label text;

-- Area reference points for existing profiles with no confirmed venue pin.
-- Never use these for navigation or on-site proximity claims.
with reference_points(id, latitude, longitude, label) as (values
  ('42b17944-a8b3-4255-b837-bffcba213605'::uuid, 13.0700, -59.5350, 'Christ Church area, Barbados'),
  ('b463fc0e-fd64-466e-b336-154efca4328c'::uuid, 13.18672, -59.63808, 'Holetown area, Barbados'),
  ('bfa3db81-2447-4c8c-8a87-31a228ae624e'::uuid, 13.1939, -59.5432, 'Barbados reference point'),
  ('bed7e336-99c9-40bd-b326-565f46e3d15e'::uuid, 13.1939, -59.5432, 'Barbados reference point'),
  ('9042c023-a38d-4e16-ad50-45cf9c3db966'::uuid, 13.1939, -59.5432, 'Barbados reference point'),
  ('1e9135f9-0e5d-4aa4-9646-f3989126eeb3'::uuid, 13.1939, -59.5432, 'Barbados reference point'),
  ('ac89b553-17d9-40ae-8bed-5c0058902111'::uuid, 13.10732, -59.62021, 'Bridgetown area, Barbados')
)
update tourism_entities.entity_profiles as profile
set gps_latitude = point.latitude,
    gps_longitude = point.longitude,
    gps_is_approximate = true,
    gps_location_label = point.label
from reference_points as point
where profile.id = point.id
  and profile.gps_latitude is null and profile.gps_longitude is null;

drop function if exists tourism_entities.wanderlust_provider_locations();
create function tourism_entities.wanderlust_provider_locations()
returns table (id uuid, gps_latitude double precision, gps_longitude double precision,
  gps_is_approximate boolean, gps_location_label text)
language sql stable security definer set search_path = ''
as $$
  select profile.id, profile.gps_latitude, profile.gps_longitude,
    profile.gps_is_approximate, profile.gps_location_label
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
