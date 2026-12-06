create table if not exists tourism_entities.guided_flights (
  id uuid primary key default gen_random_uuid(),
  flight_number text not null,
  airline text not null,
  origin_code text not null,
  origin_city text not null,
  origin_country text not null,
  destination_code text not null,
  destination_city text not null,
  destination_country text not null,
  departure_time time not null,
  arrival_time time not null,
  duration_minutes integer not null check (duration_minutes > 0),
  operating_days text[] not null default array['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
  price_bbd numeric(10,2) not null check (price_bbd >= 0),
  seats_remaining integer not null default 0 check (seats_remaining >= 0),
  stops integer not null default 0 check (stops >= 0),
  source_name text not null default 'IsleAI demo inventory',
  source_url text,
  scraped_at timestamptz not null default now(),
  is_demo boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (flight_number, origin_code, destination_code)
);

create index if not exists guided_flights_route_idx
  on tourism_entities.guided_flights (origin_code, destination_code, active);

alter table tourism_entities.guided_flights enable row level security;
grant usage on schema tourism_entities to anon, authenticated;
grant select on tourism_entities.guided_flights to anon, authenticated;
drop policy if exists guided_flights_public_demo_read on tourism_entities.guided_flights;
create policy guided_flights_public_demo_read on tourism_entities.guided_flights
  for select to anon, authenticated using (active = true and is_demo = true);
notify pgrst, 'reload schema';
