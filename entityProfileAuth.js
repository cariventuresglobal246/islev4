import { entitySupabase } from "./lib/entitySupabaseClient";

const ENTITY_PROFILE_BASE_COLUMNS = [
  "id",
  "company_name",
  "business_email",
  "entity_type",
  "contact_name",
  "phone",
  "website",
  "registration_number",
  "address",
  "accommodation_type",
  "unit_count",
  "operating_area",
  "activity_category",
  "activity_capacity",
  "government_area",
  "office_location",
].join(", ");

const ENTITY_PROFILE_COLUMNS_WITH_AUTH = `${ENTITY_PROFILE_BASE_COLUMNS}, auth_user_id`;
const LEGACY_PASSWORD_HASH_PLACEHOLDER = "__managed_by_supabase_auth__";

export function normalizeBusinessEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function isMissingAuthUserIdColumn(error) {
  const message = [error?.message, error?.details, error?.hint, error?.code]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return (
    message.includes("auth_user_id") &&
    (message.includes("column") ||
      message.includes("schema cache") ||
      error?.code === "42703" ||
      error?.code === "PGRST204")
  );
}

function isLegacyPasswordHashRequired(error) {
  const message = [error?.message, error?.details, error?.hint, error?.code]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return (
    message.includes("password_hash") &&
    (message.includes("not-null") ||
      message.includes("violates not-null constraint") ||
      error?.code === "23502")
  );
}

function isAuthUserIdForeignKeyViolation(error) {
  const message = [error?.message, error?.details, error?.hint, error?.code]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return (
    message.includes("entity_profiles_auth_user_id_fkey") ||
    (message.includes("auth_user_id") && error?.code === "23503")
  );
}

export function canPersistAuthUserId(authUser) {
  if (!authUser?.id) return false;
  if (!Array.isArray(authUser.identities)) return true;
  return authUser.identities.length > 0;
}

async function getEntityProfileByEmail(email, includeAuthUserId = true) {
  const selectColumns = includeAuthUserId ? ENTITY_PROFILE_COLUMNS_WITH_AUTH : ENTITY_PROFILE_BASE_COLUMNS;
  const { data, error } = await entitySupabase
    .schema("tourism_entities")
    .from("entity_profiles")
    .select(selectColumns)
    .ilike("business_email", normalizeBusinessEmail(email))
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

export async function findEntityProfileByEmail(email) {
  try {
    const profile = await getEntityProfileByEmail(email, true);
    return { profile, supportsAuthUserId: true };
  } catch (error) {
    if (!isMissingAuthUserIdColumn(error)) throw error;
    const profile = await getEntityProfileByEmail(email, false);
    return { profile, supportsAuthUserId: false };
  }
}

export async function linkEntityProfileToAuthUser(profileId, authUserId) {
  if (!profileId || !authUserId) return false;

  const { error } = await entitySupabase
    .schema("tourism_entities")
    .from("entity_profiles")
    .update({ auth_user_id: authUserId })
    .eq("id", profileId);

  if (error) {
    if (isMissingAuthUserIdColumn(error)) return false;
    throw error;
  }

  return true;
}

export async function findEntityProfileForAuthUser(authUser) {
  if (!authUser?.id && !authUser?.email) {
    return { profile: null, supportsAuthUserId: true };
  }

  try {
    if (authUser?.id) {
      const { data, error } = await entitySupabase
        .schema("tourism_entities")
        .from("entity_profiles")
        .select(ENTITY_PROFILE_COLUMNS_WITH_AUTH)
        .eq("auth_user_id", authUser.id)
        .maybeSingle();

      if (error) throw error;
      if (data) return { profile: data, supportsAuthUserId: true };
    }

    const fallback = await getEntityProfileByEmail(authUser.email, true);
    if (fallback && !fallback.auth_user_id && authUser?.id) {
      await linkEntityProfileToAuthUser(fallback.id, authUser.id);
      return {
        profile: { ...fallback, auth_user_id: authUser.id },
        supportsAuthUserId: true,
      };
    }

    return { profile: fallback, supportsAuthUserId: true };
  } catch (error) {
    if (!isMissingAuthUserIdColumn(error)) throw error;

    const fallback = authUser?.email
      ? await getEntityProfileByEmail(authUser.email, false)
      : null;

    return { profile: fallback, supportsAuthUserId: false };
  }
}

export async function saveEntityProfileForAuthUser({
  authUser,
  values,
  existingProfile = null,
  supportsAuthUserId = true,
  includeLegacyPasswordHash = false,
}) {
  const payload = {
    ...values,
    business_email: normalizeBusinessEmail(values.business_email || authUser?.email),
    ...(includeLegacyPasswordHash ? { password_hash: LEGACY_PASSWORD_HASH_PLACEHOLDER } : {}),
  };

  const shouldPersistAuthUserId =
    supportsAuthUserId &&
    canPersistAuthUserId(authUser) &&
    (!existingProfile?.id || !existingProfile?.auth_user_id);

  if (shouldPersistAuthUserId) {
    payload.auth_user_id = authUser.id;
  }

  const table = entitySupabase.schema("tourism_entities").from("entity_profiles");
  const selectColumns = supportsAuthUserId ? ENTITY_PROFILE_COLUMNS_WITH_AUTH : ENTITY_PROFILE_BASE_COLUMNS;

  if (existingProfile?.id) {
    console.log("AUTH USER ID:", authUser?.id || null);
    console.log("EXISTING PROFILE:", existingProfile);
    console.log("PAYLOAD:", payload);

    if (
      supportsAuthUserId &&
      canPersistAuthUserId(authUser) &&
      existingProfile.auth_user_id &&
      existingProfile.auth_user_id !== authUser.id
    ) {
      throw new Error(
        "This email is already linked to another account. Please log in instead."
      );
    }

    const { data, error } = await table
      .update(payload)
      .eq("id", existingProfile.id)
      .select(selectColumns)
      .single();

    if (error) {
      if (!supportsAuthUserId && !isMissingAuthUserIdColumn(error)) throw error;
      if (supportsAuthUserId && isMissingAuthUserIdColumn(error)) {
        return saveEntityProfileForAuthUser({
          authUser,
          values,
          existingProfile,
          supportsAuthUserId: false,
        });
      }
      if (!includeLegacyPasswordHash && isLegacyPasswordHashRequired(error)) {
        return saveEntityProfileForAuthUser({
          authUser,
          values,
          existingProfile,
          supportsAuthUserId,
          includeLegacyPasswordHash: true,
        });
      }
      if (isAuthUserIdForeignKeyViolation(error)) {
        throw new Error(
          "We couldn't link this email to a new auth account. Please log in instead."
        );
      }
      throw error;
    }

    return data;
  }

  console.log("AUTH USER ID:", authUser?.id || null);
  console.log("EXISTING PROFILE:", existingProfile);
  console.log("PAYLOAD:", payload);

  const { data, error } = await table.insert(payload).select(selectColumns).single();

  if (error) {
    if (supportsAuthUserId && isMissingAuthUserIdColumn(error)) {
      return saveEntityProfileForAuthUser({
        authUser,
        values,
        existingProfile,
        supportsAuthUserId: false,
      });
    }
    if (!includeLegacyPasswordHash && isLegacyPasswordHashRequired(error)) {
      return saveEntityProfileForAuthUser({
        authUser,
        values,
        existingProfile,
        supportsAuthUserId,
        includeLegacyPasswordHash: true,
      });
    }
    if (isAuthUserIdForeignKeyViolation(error)) {
      throw new Error(
        "We couldn't link this email to a new auth account. Please log in instead."
      );
    }
    throw error;
  }

  return data;
}

export function normalizeEntityIdentity(profile, authUser = null) {
  if (!profile) return null;

  return {
    ...profile,
    id: profile.id,
    entity_id: profile.id,
    entityProfileId: profile.id,
    authUserId: authUser?.id || profile.auth_user_id || null,
    email: normalizeBusinessEmail(profile.business_email),
    entity_account: true,
  };
}
