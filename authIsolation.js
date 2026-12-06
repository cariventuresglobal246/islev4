import { supabase } from "./lib/supabaseClient";
import { entitySupabase } from "./lib/entitySupabaseClient";
import { clearEntitySession } from "./entitySession";

function clearUserStorageArtifacts() {
  try {
    localStorage.removeItem("access_token");
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user");
  } catch {
    // ignore storage cleanup failures
  }
}

export async function clearUserBrowserAuthSession() {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // ignore sign-out failures; local cleanup below still matters
  }
  clearUserStorageArtifacts();
}

export async function clearEntityBrowserAuthSession() {
  try {
    await entitySupabase.auth.signOut({ scope: "local" });
  } catch {
    // ignore sign-out failures; local cleanup below still matters
  }

  try {
    clearEntitySession();
    localStorage.removeItem("isle_entity_auth");
  } catch {
    // ignore storage cleanup failures
  }
}
