import pg from 'pg';

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required. Run with --env-file=backend/.env.');

const suggestions = [
  ['Travel onboarding', 'Plan a trip to Barbados.'], ['Travel onboarding', 'I’m travelling to Trinidad and Tobago.'], ['Travel onboarding', 'Start my vacation plan for Jamaica.'], ['Travel onboarding', 'I want to visit The Bahamas.'], ['Travel onboarding', 'My trip starts September 7th and ends November 30th.'], ['Travel onboarding', 'I’ll be in Trinidad from December 1st to December 8th.'], ['Travel onboarding', 'My budget is 1,500 dollars.'], ['Travel onboarding', 'I want a mid-range budget for two people.'], ['Travel onboarding', 'I’m travelling with my family.'], ['Travel onboarding', 'I want a romantic trip for two.'], ['Travel onboarding', 'I like beaches, food, culture, and adventure.'], ['Travel onboarding', 'Show me my trip progress.'], ['Travel onboarding', 'Show my itinerary.'], ['Travel onboarding', 'Open my travel dashboard.'],
  ['Accommodations', 'Show me places to stay in Barbados.'], ['Accommodations', 'Find accommodation in Trinidad.'], ['Accommodations', 'I need a hotel in Jamaica.'], ['Accommodations', 'Show me beach villas in The Bahamas.'], ['Accommodations', 'I want somewhere affordable near Bridgetown.'], ['Accommodations', 'Show me accommodation under 200 dollars per night.'], ['Accommodations', 'I want to stay at Rockley Beach Studio.'], ['Accommodations', 'Choose Rockley Beach Studio.'], ['Accommodations', 'Book this accommodation.'], ['Accommodations', 'Suggest an accommodation for me.'], ['Accommodations', 'Show the accommodation on a map.'],
  ['Activities', 'Show me activities in Trinidad.'], ['Activities', 'I want to book an activity in Trinidad.'], ['Activities', 'Find a food experience in Tobago.'], ['Activities', 'Show me snorkeling in Barbados.'], ['Activities', 'Find a tour in Jamaica.'], ['Activities', 'I want Harrison’s Cave.'], ['Activities', 'Book Harrison’s Cave Tram Tour.'], ['Activities', 'Yes, book it.'], ['Activities', 'Book it for September 29th at 12 p.m.'], ['Activities', 'Set the date to the eighth of September at 6 p.m.'], ['Activities', 'Confirm booking.'], ['Activities', 'Show my scheduled activities.'], ['Activities', 'Show me activities for this trip.'],
  ['Maps', 'Show me Bridgetown, Barbados.'], ['Maps', 'Show me Holetown on the map.'], ['Maps', 'Where is Harrison’s Cave?'], ['Maps', 'Map the best beaches in Trinidad.'], ['Maps', 'Show restaurants near Carlisle Bay.'], ['Maps', 'Take me to the nearest supermarket.'], ['Maps', 'Show me local markets in Tobago.'], ['Maps', 'Where can I find nightlife in Kingston?'],
  ['Tips', 'Give me a food tip for Barbados.'], ['Tips', 'Give me a beach tip.'], ['Tips', 'Give me an adventure tip for Trinidad.'], ['Tips', 'I need an entertainment tip in Jamaica.'], ['Tips', 'Show me a tours tip.'], ['Tips', 'Next tip.'], ['Tips', 'Add this tip as an activity.'], ['Tips', 'Open this tip on the map.'], ['Tips', 'Add this to our group decision.'],
  ['Property', 'Show me houses under 500,000 dollars.'], ['Property', 'Show me homes for sale in Barbados.'], ['Property', 'Find a two-bedroom house in Trinidad.'], ['Property', 'Show beachfront property in The Bahamas.'], ['Property', 'I want apartments for sale in Jamaica.'], ['Property', 'Show me property listings under 300,000.'], ['Property', 'Show this property on a map.'], ['Property', 'Tell me more about this listing.'],
  ['Interests and bucket list', 'Show me interests for my trip.'], ['Interests and bucket list', 'I’m interested in local food and beaches.'], ['Interests and bucket list', 'Add hiking to my interests.'], ['Interests and bucket list', 'I want water sports.'], ['Interests and bucket list', 'Show me my bucket list.'], ['Interests and bucket list', 'Create a bucket list for me.'], ['Interests and bucket list', 'Curate my bucket list.'], ['Interests and bucket list', 'Add snorkeling to my bucket list.'], ['Interests and bucket list', 'Remove nightlife from my bucket list.'], ['Interests and bucket list', 'Confirm selection.'],
  ['Challenges and decisions', 'Show me challenges.'], ['Challenges and decisions', 'Show current travel challenges.'], ['Challenges and decisions', 'Show me all decisions.'], ['Challenges and decisions', 'Create a group decision for Harrison’s Cave.'], ['Challenges and decisions', 'Add this activity to group decisions.'], ['Challenges and decisions', 'Vote yes.'], ['Challenges and decisions', 'Vote no.'], ['Challenges and decisions', 'Show my group decisions.'], ['Challenges and decisions', 'Show rewards and prizes.'],
  ['Bills', 'Show my bills.'], ['Bills', 'Help me with my electricity bill.'], ['Bills', 'Add an electricity bill.'], ['Bills', 'I want advice on my electricity bill.'], ['Bills', 'Help me lower my water bill.'], ['Bills', 'Add a water bill.'], ['Bills', 'Review my gas usage.'], ['Bills', 'Add a gas bill.'], ['Bills', 'Add a grocery bill.'], ['Bills', 'I spent 350 dollars at the supermarket.'], ['Bills', 'Show my grocery spending.'], ['Bills', 'Give me saving advice.'], ['Bills', 'Show my financial summary.'], ['Bills', 'What bills are due soon?'], ['Bills', 'Set a monthly spending budget.'], ['Bills', 'Create a savings goal.'],
  ['Country switching', 'Find hotels in Trinidad.'], ['Country switching', 'Show activities in Jamaica.'], ['Country switching', 'I want a villa in The Bahamas.'], ['Country switching', 'Give me a food tip for Barbados.'], ['Country switching', 'Show challenges in Trinidad and Tobago.'], ['Country switching', 'Show properties in Grenada.'],
  ['Multilingual', 'Quiero reservar una actividad en Trinidad.', 'es'], ['Multilingual', 'Je voudrais réserver une activité à la Barbade.', 'fr'], ['Multilingual', 'Mwen vle jwenn yon aktivite nan Trinidad.', 'ht'], ['Multilingual', 'Ik wil een activiteit boeken op Aruba.', 'nl'], ['Multilingual', 'Mi ke reserva un actividad na Aruba.', 'pap'],
];

const ddl = `
  create table if not exists public.trigger_suggestions (
    id bigint generated by default as identity primary key,
    category text not null,
    phrase text not null unique,
    language_code text not null default 'en',
    sort_order integer not null default 0,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  alter table public.trigger_suggestions enable row level security;
  grant usage on schema public to anon, authenticated;
  grant select on public.trigger_suggestions to anon, authenticated;
  drop policy if exists "Anyone can read active trigger suggestions" on public.trigger_suggestions;
  create policy "Anyone can read active trigger suggestions" on public.trigger_suggestions for select using (active = true);
`;

const pool = new Pool({ connectionString, ssl: { rejectUnauthorized: false } });
try {
  await pool.query(ddl);
  for (const [index, [category, phrase, languageCode = 'en']] of suggestions.entries()) {
    await pool.query(`
      insert into public.trigger_suggestions (category, phrase, language_code, sort_order, active)
      values ($1, $2, $3, $4, true)
      on conflict (phrase) do update set category = excluded.category, language_code = excluded.language_code, sort_order = excluded.sort_order, active = true, updated_at = now()
    `, [category, phrase, languageCode, index + 1]);
  }
  console.log(`Ready: ${suggestions.length} trigger suggestions.`);
} finally {
  await pool.end();
}
