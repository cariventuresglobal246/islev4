import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error(
    "[entitySupabaseClient] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Check your .env."
  );
}

const ENTITY_SUPABASE_SINGLETON_KEY = "__isle_entity_supabase";
const ENTITY_SUPABASE_PROXY_KEY = "__isle_entity_supabase_proxy";

const globalForSupabase = globalThis;

export function getEntitySupabase() {
  if (!globalForSupabase[ENTITY_SUPABASE_SINGLETON_KEY]) {
    globalForSupabase[ENTITY_SUPABASE_SINGLETON_KEY] = createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: "isle_entity_auth",
        },
      }
    );
  }

  return globalForSupabase[ENTITY_SUPABASE_SINGLETON_KEY];
}

if (!globalForSupabase[ENTITY_SUPABASE_PROXY_KEY]) {
  globalForSupabase[ENTITY_SUPABASE_PROXY_KEY] = new Proxy(
    {},
    {
      get(_target, prop) {
        const client = getEntitySupabase();
        const value = client[prop];
        return typeof value === "function" ? value.bind(client) : value;
      },
      set(_target, prop, value) {
        const client = getEntitySupabase();
        client[prop] = value;
        return true;
      },
      has(_target, prop) {
        return prop in getEntitySupabase();
      },
      ownKeys() {
        return Reflect.ownKeys(getEntitySupabase());
      },
      getOwnPropertyDescriptor(_target, prop) {
        const descriptor = Object.getOwnPropertyDescriptor(getEntitySupabase(), prop);
        return descriptor ? { ...descriptor, configurable: true } : undefined;
      },
    }
  );
}

export const entitySupabase = globalForSupabase[ENTITY_SUPABASE_PROXY_KEY];
