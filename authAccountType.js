export function normalizeAuthAccountType(user) {
  const raw =
    user?.user_metadata?.account_type ||
    user?.app_metadata?.account_type ||
    "";

  const normalized = String(raw || "").trim().toLowerCase();
  return normalized || null;
}

export function isEntityAccount(user) {
  return normalizeAuthAccountType(user) === "entity";
}

export function isUserAccount(user) {
  return normalizeAuthAccountType(user) === "user";
}

