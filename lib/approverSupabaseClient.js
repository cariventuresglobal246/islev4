import { createClient } from '@supabase/supabase-js';
// Staff, travellers and entity owners have independent browser sessions.
export function getApproverSupabase() {
  globalThis.__isle_approver_supabase ||= createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'isle_approver_auth' },
  });
  return globalThis.__isle_approver_supabase;
}
