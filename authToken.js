import { supabase } from "./lib/supabaseClient";

export function getStoredAccessToken() {
  const directKeys = [
    "access_token",
    "auth_token",
    "supabase_access_token",
    "sb-access-token",
    "token",
    "jwt",
    "auth_token",
  ];

  for (const key of directKeys) {
    const value = localStorage.getItem(key);
    if (!value || typeof value !== "string") continue;
    if (value.split(".").length === 3 || value.length > 20) return value;
  }

  // The shared Isle Supabase client uses this explicit storage key. Reading it
  // here keeps every bill component working during the brief interval before
  // getSession() has restored the in-memory session after a reload.
  try {
    const isleSession = JSON.parse(localStorage.getItem("isle_user_auth") || "null");
    const isleToken =
      isleSession?.access_token ||
      isleSession?.currentSession?.access_token ||
      isleSession?.session?.access_token ||
      null;
    if (isleToken) return isleToken;
  } catch {
    // ignore malformed Isle auth storage
  }

  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("sb-") || !key.endsWith("-auth-token")) continue;

      const raw = localStorage.getItem(key);
      if (!raw) continue;

      const parsed = JSON.parse(raw);
      const token =
        parsed?.access_token ||
        parsed?.currentSession?.access_token ||
        parsed?.session?.access_token ||
        null;

      if (token) return token;
    }
  } catch {
    // ignore malformed localStorage auth entries
  }

  const legacy = localStorage.getItem("supabase.auth.token");
  if (legacy) {
    try {
      const parsed = JSON.parse(legacy);
      return parsed?.currentSession?.access_token || parsed?.access_token || null;
    } catch {
      // ignore malformed legacy auth entry
    }
  }

  return null;
}

export async function getLiveAccessToken() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;

    const liveToken = data?.session?.access_token || null;
    if (liveToken) {
      try {
        localStorage.setItem("access_token", liveToken);
      } catch {
        // ignore localStorage write failures
      }
      return liveToken;
    }
  } catch {
    // fall back to stored token
  }

  return getStoredAccessToken();
}

export async function refreshAccessToken() {
  try {
    const { data, error } = await supabase.auth.refreshSession();
    if (error) throw error;
    const refreshedToken = data?.session?.access_token || null;
    if (refreshedToken) localStorage.setItem("access_token", refreshedToken);
    return refreshedToken;
  } catch {
    return null;
  }
}

export async function getCurrentAuthUser() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (data?.session?.user) return data.session.user;
  } catch {
    // fall through
  }

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return data?.user || null;
  } catch {
    return null;
  }
}
