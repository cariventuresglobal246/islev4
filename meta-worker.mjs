import { transcribeVoice, wanderlustSources } from './worker/meta-services.mjs';

const corsHeaders = (origin) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-CSRF-Token, Accept-Language, X-App-Language',
  Vary: 'Origin',
});

const SUPABASE_URL = 'https://lgurtucciqvwgjaphdqp.supabase.co';

const activeTrip = (row) => Boolean(
  row && (
    row.has_completed_onboarding ||
    row.start_date ||
    row.end_date ||
    (Array.isArray(row.selected_activities) && row.selected_activities.length > 0)
  )
);

const parseBudget = (value) => {
  const amounts = (String(value || '').match(/\d+(?:[.,]\d+)?/g) || [])
    .map((amount) => Number(amount.replace(/,/g, '')))
    .filter(Number.isFinite);
  return amounts.length ? Math.max(...amounts) : 0;
};

const previewTripResponse = async (request, env) => {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ') || !env.SUPABASE_ANON_KEY) return null;

  // Supabase verifies the visitor token and applies row-level security here.
  // Avoid a second /auth/v1/user request, which some preview sessions reject.
  const rowsResponse = await fetch(
    `${SUPABASE_URL}/rest/v1/tourism_onboarding?select=*&order=updated_at.desc&limit=100`,
    {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: authHeader,
        'Accept-Profile': 'tourism_features',
      },
    }
  );
  if (!rowsResponse.ok) {
    const status = rowsResponse.status === 401 || rowsResponse.status === 403 ? 401 : 502;
    return new Response(JSON.stringify({ error: status === 401 ? 'Please sign in to view your trip.' : 'Unable to load the saved trip.' }), { status });
  }

  const onboarding = (await rowsResponse.json()).find(activeTrip);
  if (!onboarding) return Response.json({ found: false, message: 'No active trip' });

  const stay = String(onboarding.stay_option || '').trim();
  return Response.json({
    found: true,
    onboarding_id: onboarding.id,
    trip: {
      id: onboarding.session_id || onboarding.id,
      onboarding_id: onboarding.id,
      destination_country: onboarding.country,
      start_date: onboarding.start_date,
      end_date: onboarding.end_date,
      user_id: onboarding.user_id,
    },
    accommodation: {
      name: stay || 'No hotel selected',
      stay_option: stay || null,
      sub: stay ? 'Booked' : 'Not booked yet',
      location: onboarding.country || 'Barbados',
      stay_listing_id: onboarding.stay_listing_id || null,
    },
    budget: { total: parseBudget(onboarding.budget), spent: 0, categories: [] },
    tasks: [],
    travelerType: onboarding.traveler_type || 'tourist',
    selectedActivities: onboarding.selected_activities || [],
    stayListingId: onboarding.stay_listing_id || null,
    hasCompletedOnboarding: true,
    onboarding,
  });
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isApiRequest = url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/') || url.pathname === '/ask';

    if (isApiRequest) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders(url.origin) });
      }

      if (url.pathname === '/api/voice/transcribe' || url.pathname === '/api/wanderlust/opportunities') {
        const response = await (url.pathname === '/api/voice/transcribe' ? transcribeVoice(request, env) : wanderlustSources(request, env));
        const headers = new Headers(response.headers);
        for (const [name, value] of Object.entries(corsHeaders(url.origin))) headers.set(name, value);
        return new Response(response.body, { status: response.status, headers });
      }

      if (request.method === 'GET' && url.pathname === '/api/tourism-onboarding/trip') {
        const tripResponse = await previewTripResponse(request, env);
        if (tripResponse) {
          const headers = new Headers(tripResponse.headers);
          for (const [name, value] of Object.entries(corsHeaders(url.origin))) headers.set(name, value);
          return new Response(tripResponse.body, { status: tripResponse.status, headers });
        }
      }

      const upstream = new URL(request.url);
      upstream.protocol = 'https:';
      // Route this deployment to its isolated Meta backend. The preserved
      // Gemini Worker continues using the original isleai.org gateway.
      if (!env.BACKEND_URL) return Response.json({ error: 'Backend is not configured.' }, { status: 503 });
      const backend = new URL(env.BACKEND_URL);
      upstream.hostname = backend.hostname;
      upstream.port = backend.port;

      const headers = new Headers(request.headers);
      headers.set('Origin', url.origin);
      const upstreamRequest = new Request(upstream.toString(), {
        method: request.method,
        headers,
        body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
        duplex: 'half',
        redirect: 'manual',
      });
      const upstreamResponse = await fetch(upstreamRequest);
      const responseHeaders = new Headers(upstreamResponse.headers);
      for (const [name, value] of Object.entries(corsHeaders(url.origin))) responseHeaders.set(name, value);
      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    }

    return env.ASSETS.fetch(request);
  },
};
