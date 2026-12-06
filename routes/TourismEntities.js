/**
 * TourismEntities.js
 * Express router for CRUD (one + many) across tourism_entities schema tables.
 */

import express from "express";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

const router = express.Router();

const normalizeOne = (v) => String(v ?? "").trim().toLowerCase();
const normalizeEmail = (v) => String(v ?? "").trim().toLowerCase();
const NON_BOOKABLE_ACCOMMODATION_TYPES = new Set([
  "property for sale",
  "land for sale",
]);
const NON_FINAL_DIRECTORY_SALE_STATUSES = new Set([
  "pending",
  "cancelled",
  "canceled",
  "declined",
  "draft",
]);
const CANCELLED_DIRECTORY_BOOKING_STATUSES = new Set([
  "cancelled",
  "canceled",
]);
const CANCELLED_ACCOMMODATION_BOOKING_STATUSES = new Set([
  "cancelled",
  "canceled",
  "declined",
]);

const hasSalePrice = (listing) => {
  const numeric = Number(listing?.sale_price);
  return Number.isFinite(numeric) && numeric > 0;
};

const isLandPropertyType = (listing) => {
  const listingType = normalizeOne(listing?.property_type);
  return listingType === "land for sale"
    || listingType === "land"
    || listingType.includes("lot")
    || listingType.includes("parcel");
};

const isSaleMarketListing = (listing) =>
  hasSalePrice(listing) || NON_BOOKABLE_ACCOMMODATION_TYPES.has(normalizeOne(listing?.property_type));

const isLandSaleAccommodationListing = (listing) =>
  isSaleMarketListing(listing) && isLandPropertyType(listing);

const isPropertySaleAccommodationListing = (listing) =>
  isSaleMarketListing(listing) && !isLandSaleAccommodationListing(listing);

const isBookableAccommodationListing = (listing) =>
  !isSaleMarketListing(listing);

const isClosedDirectorySaleBooking = (booking) =>
  !NON_FINAL_DIRECTORY_SALE_STATUSES.has(normalizeOne(booking?.status));

const isCountableDirectoryBooking = (booking) =>
  !CANCELLED_DIRECTORY_BOOKING_STATUSES.has(normalizeOne(booking?.status));

const getAccommodationBookingLifecycle = (booking) => {
  const normalizedStatus = normalizeOne(booking?.status);
  if (CANCELLED_ACCOMMODATION_BOOKING_STATUSES.has(normalizedStatus)) return "cancelled";
  if (normalizedStatus.includes("pend")) return "pending";
  if (normalizedStatus.includes("confirm")) return "confirmed";
  if (booking?.confirmed === false) return "pending";
  return "confirmed";
};

const safeJsonParseArray = (s) => {
  try {
    const parsed = JSON.parse(s);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const parsePgArrayString = (s) => {
  const inner = s.slice(1, -1);
  if (!inner.trim()) return [];
  return inner
    .split(/,(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)/)
    .map((p) => p.trim().replace(/^"|"$/g, "").replace(/\"/g, '"'))
    .filter(Boolean);
};

const normalizeChallengeCountryScope = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const matchesChallengeCountryScope = (rowCountry, requestedCountry) => {
  const normalizedRequested = normalizeChallengeCountryScope(requestedCountry);
  if (!normalizedRequested) return true;
  return normalizeChallengeCountryScope(rowCountry) === normalizedRequested;
};

const normalizeNameList = (value) => {
  if (value == null) return [];

  if (Array.isArray(value)) {
    if (value.length === 1 && typeof value[0] === "string") {
      const s0 = value[0].trim();
      if (s0.startsWith("[") && s0.endsWith("]")) {
        const parsed = safeJsonParseArray(s0);
        if (parsed) return parsed.map(normalizeOne).filter(Boolean);
      }
      if (s0.startsWith("{") && s0.endsWith("}")) {
        return parsePgArrayString(s0).map(normalizeOne).filter(Boolean);
      }
    }
    return value.map(normalizeOne).filter(Boolean);
  }

  if (typeof value === "string") {
    const s = value.trim();
    if (!s) return [];
    if (s.startsWith("[") && s.endsWith("]")) {
      const parsed = safeJsonParseArray(s);
      if (parsed) return parsed.map(normalizeOne).filter(Boolean);
    }
    if (s.startsWith("{") && s.endsWith("}")) {
      return parsePgArrayString(s).map(normalizeOne).filter(Boolean);
    }
    return [normalizeOne(s)].filter(Boolean);
  }

  return [normalizeOne(value)].filter(Boolean);
};

const safeDecodeURIComponent = (v) => {
  try {
    return decodeURIComponent(String(v ?? ""));
  } catch {
    return String(v ?? "");
  }
};

const toNullableNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};

const toNullableText = (value) => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text ? text : null;
};

const pickPreferredNumber = (...values) => {
  for (const value of values) {
    const numeric = toNullableNumber(value);
    if (numeric !== null) return numeric;
  }
  return null;
};

const BOOKABLE_LISTING_ONLY_FIELDS = [
  "max_guests",
  "beds",
  "check_in_time",
  "check_out_time",
  "self_check_in",
  "smoking_allowed",
  "pets_allowed",
  "events_allowed",
  "quiet_hours",
  "price_night",
  "cleaning_fee",
  "security_deposit",
  "weekly_discount_percent",
  "monthly_discount_percent",
  "min_stay",
  "max_stay",
  "cancellation_policy",
  "instant_book",
];

const SALE_LISTING_ONLY_FIELDS = [
  "sale_price",
];

const PROPERTY_SALE_ONLY_FIELDS = [
  "size_sqm",
  "floor_level",
  "year_built",
  "property_condition",
  "hoa_fee",
];

const LAND_LISTING_ONLY_FIELDS = [
  "lot_size_sqm",
  "zoning_type",
  "road_access",
  "utilities_summary",
];

const LAND_INCOMPATIBLE_FIELDS = [
  "house_style",
  "max_guests",
  "bedrooms",
  "beds",
  "bathrooms",
  "floor_level",
  "size_sqm",
  "wifi",
  "ac",
  "kitchen",
  "tv",
  "pool",
  "washer",
  "dryer",
  "first_aid",
  "smoke_detector",
  "year_built",
  "property_condition",
  "hoa_fee",
];

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn("[TourismEntities] Missing SUPABASE_URL or SUPABASE_ANON_KEY env vars.");
}
if (!SUPABASE_SERVICE_ROLE_KEY) {
  console.warn("[TourismEntities] Missing SUPABASE_SERVICE_ROLE_KEY env var.");
}

function getBearerToken(req) {
  const h = req.headers.authorization || req.headers.Authorization;
  if (!h) return null;
  const v = String(h);
  return v.toLowerCase().startsWith("bearer ") ? v.slice(7).trim() : null;
}

function getEntityProfileHeader(req) {
  const value = req.headers["x-entity-id"] || req.headers["X-Entity-Id"];
  return value ? String(value).trim() : null;
}

function normalizeAuthAccountType(user) {
  const raw = user?.user_metadata?.account_type || user?.app_metadata?.account_type || "";
  const normalized = String(raw || "").trim().toLowerCase();
  return normalized || null;
}

function supabaseForReq(req) {
  const token = getBearerToken(req);
  const entityProfileId = getEntityProfileHeader(req);
  const authHeader = token ? `Bearer ${token}` : "";

  if (!token && entityProfileId && SUPABASE_SERVICE_ROLE_KEY) {
    return supabaseAdmin();
  }

  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
    global: {
      headers: authHeader ? { Authorization: authHeader } : {},
    },
  });
}

function supabaseAdmin() {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function requireSupabaseUser(req) {
  const token = getBearerToken(req);
  const entityProfileId = getEntityProfileHeader(req);
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    return { error: "Server misconfigured: SUPABASE_SERVICE_ROLE_KEY not set" };
  }

  if (!token || !entityProfileId) {
    return { error: "Missing entity auth. Send both Authorization: Bearer <access_token> and X-Entity-Id: <entity_profile_id>" };
  }

  const admin = supabaseAdmin();
  const {
    data: { user },
    error,
  } = await admin.auth.getUser(token);
  if (error || !user) return { error: "Invalid token" };

  const accountType = normalizeAuthAccountType(user);
  if (accountType && accountType !== "entity") {
    return { error: "Regular user accounts cannot access the entities portal. Please sign in through the main user login." };
  }

  return {
    user: {
      ...user,
      accountType,
      entityProfileId,
      isEntitySession: true,
    },
  };
}

async function resolveEntityProfileIdForUser(user) {
  if (user?.entityProfileId) return user.entityProfileId;
  if (user?.isEntitySession && user?.entityProfileId) return user.entityProfileId;

  const admin = supabaseAdmin();

  const { data: byAuthUserId, error: byAuthErr } = await admin
    .schema("tourism_entities")
    .from("entity_profiles")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!byAuthErr && byAuthUserId?.id) return byAuthUserId.id;

  throw new Error(
    "Entity profile not found for this user. Link auth.users to tourism_entities.entity_profiles first."
  );
}

async function resolveEntityRowForUser(user) {
  const entityProfileId = await resolveEntityProfileIdForUser(user);
  return resolveEntityRowForProfileId(entityProfileId);
}

async function resolveEntityRowForProfileId(entityProfileId) {
  const admin = supabaseAdmin();

  const { data: entityProfile, error } = await admin
    .schema("tourism_entities")
    .from("entity_profiles")
    .select("*")
    .eq("id", entityProfileId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || "Failed to resolve entity profile");
  }

  if (!entityProfile?.id) {
    throw new Error(
      "No tourism_entities.entity_profiles row is linked to this account."
    );
  }

  return entityProfile;
}

async function resolveRequestedEntityProfileId(req, user) {
  const requestedEntityProfileId = getEntityProfileHeader(req);
  if (!requestedEntityProfileId) return null;

  if (user?.entityProfileId && String(user.entityProfileId) === String(requestedEntityProfileId)) {
    return String(requestedEntityProfileId);
  }

  const admin = supabaseAdmin();
  const { data: entityProfile, error } = await admin
    .schema("tourism_entities")
    .from("entity_profiles")
    .select("id, auth_user_id, business_email")
    .eq("id", requestedEntityProfileId)
    .maybeSingle();

  if (error || !entityProfile?.id) {
    throw new Error("Invalid entity scope");
  }

  const ownsByAuthUserId =
    entityProfile.auth_user_id &&
    user?.id &&
    String(entityProfile.auth_user_id) === String(user.id);

  if (!ownsByAuthUserId) {
    throw new Error("Unauthorized entity scope");
  }

  return String(requestedEntityProfileId);
}

async function resolveOwnedEntityIdsForUser(user, options = {}) {
  const { entityProfileId = null } = options;
  const resolvedProfileId = entityProfileId ? String(entityProfileId) : await resolveEntityProfileIdForUser(user);
  return resolvedProfileId ? [String(resolvedProfileId)] : [];
}

async function resolveChallengeOwnerEntityProfileId(req, user) {
  const requestedEntityProfileId = await resolveRequestedEntityProfileId(req, user);
  return requestedEntityProfileId || (await resolveEntityProfileIdForUser(user));
}

const OWNED_ENTITY_TABLES = new Set([
  "accommodationprovider_listings",
  "activitiesprovider_activities",
  "entity_challenges",
  "government_problems",
  "entity_ai_advice",
]);

function applyOwnedEntityFilter(query, { table, ownedEntityIds, entityProfileId }) {
  if (!entityProfileId) return query;

  if (table === "entity_challenges") {
    return query.eq("creator_entity_id", entityProfileId);
  }

  return query.eq("entity_id", entityProfileId);
}

async function resolveOwnedEntityFilterContext({ schema, table, req }) {
  if (schema !== "tourism_entities" || !OWNED_ENTITY_TABLES.has(table)) {
    return { ownedEntityIds: null, entityProfileId: null };
  }

  const { user, error } = await requireSupabaseUser(req);
  if (error) throw new Error(error);
  const requestedEntityProfileId = await resolveRequestedEntityProfileId(req, user);
  const entityProfileId = await resolveChallengeOwnerEntityProfileId(req, user);

  return {
    ownedEntityIds: await resolveOwnedEntityIdsForUser(user, { entityProfileId: requestedEntityProfileId }),
    entityProfileId,
  };
}

async function ensureOwnedEntityRecord({ schema, table, req, pk, id }) {
  if (schema !== "tourism_entities" || !OWNED_ENTITY_TABLES.has(table)) return null;
  const admin = supabaseAdmin();
  const { user, error } = await requireSupabaseUser(req);
  if (error) throw new Error(error);
  const requestedEntityProfileId = await resolveRequestedEntityProfileId(req, user);
  const ownedEntityIds = await resolveOwnedEntityIdsForUser(user, { entityProfileId: requestedEntityProfileId });
  const entityProfileId = await resolveChallengeOwnerEntityProfileId(req, user);

  let query = admin.schema(schema).from(table).select("*").eq(pk, id);
  query = applyOwnedEntityFilter(query, { table, ownedEntityIds, entityProfileId });

  const { data, error: rowError } = await query.maybeSingle();
  if (rowError) throw rowError;
  return data || false;
}

function send(res, status, payload) {
  return res.status(status).json(payload);
}

async function buildOwnedInsertPayload({ table, req, body }) {
  const payload =
    table === "entity_challenges"
      ? sanitizeEntityChallengesRow(body || {})
      : table === "accommodationprovider_listings"
        ? sanitizeAccommodationListingRow(body || {})
        : body || {};

  if (!OWNED_ENTITY_TABLES.has(table)) {
    return payload;
  }

  const { user, error } = await requireSupabaseUser(req);
  if (error) throw new Error(error);

  if (table === "entity_challenges") {
    const entityProfileId = await resolveChallengeOwnerEntityProfileId(req, user);
    const next = {
      ...payload,
      creator_entity_id: entityProfileId,
    };

    delete next.creator_entity_profile_id;
    return next;
  }

  const requestedEntityProfileId = await resolveRequestedEntityProfileId(req, user);
  const entityRow = requestedEntityProfileId
    ? await resolveEntityRowForProfileId(requestedEntityProfileId)
    : await resolveEntityRowForUser(user);

  if (payload.entity_id === undefined || payload.entity_id === null || payload.entity_id === "") {
    return {
      ...payload,
      entity_id: entityRow.id,
    };
  }

  return payload;
}

function getCrudWriteClient({ schema, table, req }) {
  if (schema === "tourism_entities" && OWNED_ENTITY_TABLES.has(table)) {
    return supabaseAdmin();
  }
  return supabaseForReq(req);
}

function requireEnv(req, res, next) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return send(res, 500, {
      error: "Server misconfigured: SUPABASE_URL / SUPABASE_ANON_KEY not set",
    });
  }
  return next();
}

function requireAuth(req, res, next) {
  const token = getBearerToken(req);
  const entityProfileId = getEntityProfileHeader(req);
  if (!token || !entityProfileId) {
    return send(res, 401, {
      error: "Missing entity auth. Send both Authorization: Bearer <access_token> and X-Entity-Id: <entity_profile_id>",
    });
  }
  return next();
}

function sanitizeEntityChallengesRow(row) {
  if (!row || typeof row !== "object") return row;
  const next = { ...row };
  delete next.creator_entity_profile_id;
  delete next.approver_company_name;
  delete next.approver_name;
  delete next.approver_whatsapp_number;
  delete next.approver_whatsapp;
  return next;
}

function sanitizeAccommodationListingRow(row) {
  if (!row || typeof row !== "object") return row;

  const next = { ...row };
  const isSaleListing = isSaleMarketListing(next);
  const isLandListing = isLandSaleAccommodationListing(next);
  const isPropertySaleListing = isPropertySaleAccommodationListing(next);

  next.price_night = toNullableNumber(next.price_night);
  next.sale_price = toNullableNumber(next.sale_price);
  next.cleaning_fee = toNullableNumber(next.cleaning_fee);
  next.security_deposit = toNullableNumber(next.security_deposit);
  next.weekly_discount_percent = toNullableNumber(next.weekly_discount_percent);
  next.monthly_discount_percent = toNullableNumber(next.monthly_discount_percent);
  next.min_stay = toNullableNumber(next.min_stay);
  next.max_stay = toNullableNumber(next.max_stay);
  next.max_guests = toNullableNumber(next.max_guests);
  next.bedrooms = toNullableNumber(next.bedrooms);
  next.beds = toNullableNumber(next.beds);
  next.bathrooms = toNullableNumber(next.bathrooms);
  next.floor_level = toNullableNumber(next.floor_level);
  next.size_sqm = toNullableNumber(next.size_sqm);
  next.lot_size_sqm = toNullableNumber(next.lot_size_sqm);
  next.year_built = toNullableNumber(next.year_built);
  next.hoa_fee = toNullableNumber(next.hoa_fee);
  next.property_condition = toNullableText(next.property_condition);
  next.zoning_type = toNullableText(next.zoning_type);
  next.road_access = toNullableText(next.road_access);
  next.utilities_summary = toNullableText(next.utilities_summary);

  if (isSaleListing) {
    next.sale_price = pickPreferredNumber(next.sale_price, next.price_night);
    BOOKABLE_LISTING_ONLY_FIELDS.forEach((field) => {
      next[field] = null;
    });
  } else {
    next.price_night = pickPreferredNumber(next.price_night, next.sale_price);
    SALE_LISTING_ONLY_FIELDS.forEach((field) => {
      next[field] = null;
    });
    PROPERTY_SALE_ONLY_FIELDS.forEach((field) => {
      next[field] = null;
    });
    LAND_LISTING_ONLY_FIELDS.forEach((field) => {
      next[field] = null;
    });
  }

  if (isPropertySaleListing) {
    LAND_LISTING_ONLY_FIELDS.forEach((field) => {
      next[field] = null;
    });
  }

  if (isLandListing) {
    LAND_INCOMPATIBLE_FIELDS.forEach((field) => {
      next[field] = null;
    });
  }

  return next;
}

function sanitizeCrudRow(table, row) {
  if (table === "entity_challenges") return sanitizeEntityChallengesRow(row);
  if (table === "accommodationprovider_listings") return sanitizeAccommodationListingRow(row);
  return row;
}

function chunkArray(items, size) {
  if (!Array.isArray(items) || !items.length) return [];
  const chunkSize = Math.max(1, Number(size) || 1);
  const chunks = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

function compareNullableValues(left, right, ascending = true) {
  const direction = ascending ? 1 : -1;
  if (left == null && right == null) return 0;
  if (left == null) return 1 * direction;
  if (right == null) return -1 * direction;

  const leftDate = Date.parse(left);
  const rightDate = Date.parse(right);
  if (!Number.isNaN(leftDate) && !Number.isNaN(rightDate)) {
    if (leftDate === rightDate) return 0;
    return leftDate > rightDate ? direction : -direction;
  }

  const leftNum = typeof left === "number" ? left : Number(left);
  const rightNum = typeof right === "number" ? right : Number(right);
  if (!Number.isNaN(leftNum) && !Number.isNaN(rightNum)) {
    if (leftNum === rightNum) return 0;
    return leftNum > rightNum ? direction : -direction;
  }

  const leftText = String(left).toLowerCase();
  const rightText = String(right).toLowerCase();
  if (leftText === rightText) return 0;
  return leftText > rightText ? direction : -direction;
}

async function loadOverlappingAccommodationBookings(admin, {
  listingId,
  checkIn,
  checkOut,
  excludeBookingId = null,
}) {
  let query = admin
    .schema("tourism_entities")
    .from("accommodationprovider_bookings")
    .select("*")
    .eq("listing_id", listingId)
    .lt("check_in", checkOut)
    .gt("check_out", checkIn);

  if (excludeBookingId) {
    query = query.neq("id", excludeBookingId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

function sanitizeEntityChallengesForUser(row, userId, winnerByChallengeId) {
  const next = sanitizeEntityChallengesRow(row);
  if (!next || typeof next !== "object") return next;

  const winnerId = winnerByChallengeId?.[next.id] || null;
  const isWinner = winnerId && String(winnerId) === String(userId);

  if (!isWinner) {
    delete next.prize_collection_instructions;
  }
  return next;
}

router.get("/challenges/public", requireEnv, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const requestedCountry = String(req.query?.country || "").trim();

    let query = admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .select("*")
      .in("status", ["Live", "Closed", "Draft"])
      .order("created_at", { ascending: false });

    const { data, error } = await query;

    if (error) throw error;
    return send(res, 200, {
      data: (data || [])
        .filter((row) => matchesChallengeCountryScope(row?.country, requestedCountry))
        .map(sanitizeEntityChallengesRow),
    });
  } catch (e) {
    console.error("[GET /challenges/public] Error:", e);
    return send(res, 400, { error: e.message || "Failed to load public challenges" });
  }
});

router.get("/challenges/public/:id", requireEnv, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const { id } = req.params;

    const { data, error } = await admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return send(res, 404, { error: "Challenge not found" });

    return send(res, 200, { data: sanitizeEntityChallengesRow(data) });
  } catch (e) {
    console.error("[GET /challenges/public/:id] Error:", e);
    return send(res, 400, { error: e.message || "Failed to load challenge" });
  }
});

router.get("/entities/current", requireEnv, requireAuth, async (req, res) => {
  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const requestedEntityProfileId = await resolveRequestedEntityProfileId(req, user);
    const entityRow = requestedEntityProfileId
      ? await resolveEntityRowForProfileId(requestedEntityProfileId)
      : await resolveEntityRowForUser(user);

    return send(res, 200, { data: entityRow });
  } catch (e) {
    console.error("[GET /entities/current] Error:", e);
    return send(res, 400, { error: e.message || "Failed to resolve current entity" });
  }
});

router.post("/entity_challenges/:id/generate-qr", requireEnv, requireAuth, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const { id } = req.params;
    const baseUrl = String(req.body?.baseUrl || req.query?.baseUrl || "").trim();

    const challengeResult = await admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (challengeResult.error) throw challengeResult.error;
    if (!challengeResult.data) return send(res, 404, { error: "Challenge not found" });

    const challenge = challengeResult.data;

    try {
      const { user, error: authErr } = await requireSupabaseUser(req);
      if (authErr) return send(res, 401, { error: authErr });
      const entityProfileId = await resolveChallengeOwnerEntityProfileId(req, user);
      const ownsChallenge = String(challenge.creator_entity_id || "") === String(entityProfileId);

      if (!ownsChallenge) {
        return send(res, 403, { error: "You do not own this challenge" });
      }
    } catch (ownErr) {
      return send(res, 401, { error: ownErr.message || "Unauthorized" });
    }

    const payload = baseUrl
      ? `${baseUrl.replace(/\/$/, "")}/challenge/${id}`
      : `challenge:${id}`;

    const { data: updated, error: updateError } = await admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .update({ qr_payload: payload })
      .eq("id", id)
      .select("*")
      .single();

    if (updateError) throw updateError;

    return send(res, 200, {
      success: true,
      data: sanitizeEntityChallengesRow(updated),
      qr_payload: payload,
    });
  } catch (e) {
    console.error("[POST /entity_challenges/:id/generate-qr] Error:", e);
    return send(res, 400, { error: e.message || "Failed to generate QR payload" });
  }
});

router.get("/challenge_passes/provider", requireEnv, requireAuth, async (req, res) => {
  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const entityProfileId = await resolveChallengeOwnerEntityProfileId(req, user);
    if (!entityProfileId) return send(res, 200, { data: [] });

    const admin = supabaseAdmin();
    const requestedChallengeId = String(req.query.challenge_id || "").trim();

    let challengesQuery = admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .select("id, title, creator_entity_id, tasks, qr_payload, gps_latitude, gps_longitude")
      .order("created_at", { ascending: false });

    challengesQuery = applyOwnedEntityFilter(challengesQuery, {
      table: "entity_challenges",
      entityProfileId,
    });

    if (requestedChallengeId) {
      challengesQuery = challengesQuery.eq("id", requestedChallengeId);
    }

    const { data: ownedChallenges, error: challengeError } = await challengesQuery;
    if (challengeError) throw challengeError;

    const challengeIds = (ownedChallenges || []).map((row) => row.id).filter(Boolean);
    if (!challengeIds.length) return send(res, 200, { data: [] });

    const { data: passes, error: passError } = await admin
      .schema("tourism_entities")
      .from("challenge_passes")
      .select("*")
      .in("challenge_id", challengeIds)
      .order("created_at", { ascending: false });

    if (passError) throw passError;

    const challengeById = new Map();
    for (const challenge of ownedChallenges || []) {
      challengeById.set(challenge.id, challenge);
    }

    const enriched = (passes || []).map((passRow) => {
      const challenge = challengeById.get(passRow.challenge_id) || null;
      const tasks = Array.isArray(challenge?.tasks) ? challenge.tasks : [];
      const taskId = String(passRow.task_id || "main");
      const matchedTask =
        tasks.find((task, idx) => {
          const candidateId = String(
            task?.id || task?.task_id || task?.slug || task?.key || (idx === 0 ? "main" : `task-${idx + 1}`)
          );
          return candidateId === taskId;
        }) || null;

      const taskTitle =
        matchedTask?.title ||
        matchedTask?.name ||
        matchedTask?.task ||
        (taskId === "main" ? challenge?.title || "Main Challenge" : taskId);

      const taskQrPayload = matchedTask?.qr_payload || matchedTask?.qrPayload || null;
      const taskGpsLatitude = toNullableNumber(
        matchedTask?.gps_latitude ?? matchedTask?.gpsLatitude ?? matchedTask?.latitude ?? null
      );
      const taskGpsLongitude = toNullableNumber(
        matchedTask?.gps_longitude ?? matchedTask?.gpsLongitude ?? matchedTask?.longitude ?? null
      );

      return {
        ...passRow,
        challenge_title: challenge?.title || null,
        challenge_qr_payload: challenge?.qr_payload || null,
        challenge_gps_latitude: toNullableNumber(challenge?.gps_latitude),
        challenge_gps_longitude: toNullableNumber(challenge?.gps_longitude),
        task_title: taskTitle,
        task_qr_payload: taskQrPayload,
        task_gps_latitude: taskGpsLatitude,
        task_gps_longitude: taskGpsLongitude,
      };
    });

    return send(res, 200, { data: enriched });
  } catch (e) {
    console.error("[GET /challenge_passes/provider] Error:", e);
    return send(res, 400, { error: e.message || "Failed to load provider challenge passes" });
  }
});

router.patch("/entity_challenges/:id/tasks", requireEnv, requireAuth, async (req, res) => {
  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const entityProfileId = await resolveChallengeOwnerEntityProfileId(req, user);
    const admin = supabaseAdmin();
    const { id } = req.params;
    const tasksInput = Array.isArray(req.body?.tasks) ? req.body.tasks : null;

    if (!tasksInput) return send(res, 400, { error: "Body must include tasks: []" });

    let existingQuery = admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .select("*")
      .eq("id", id);

    existingQuery = applyOwnedEntityFilter(existingQuery, {
      table: "entity_challenges",
      entityProfileId,
    });

    const { data: existing, error: existingError } = await existingQuery.maybeSingle();

    if (existingError) throw existingError;
    if (!existing) return send(res, 404, { error: "Challenge not found" });

    const normalizedTasks = tasksInput.map((task, idx) => {
      const next = { ...(task || {}) };
      if (!next.id && !next.task_id && !next.slug && !next.key) {
        next.id = idx === 0 ? "main" : `task-${idx + 1}`;
      }
      if (next.gps_latitude !== undefined) next.gps_latitude = toNullableNumber(next.gps_latitude);
      if (next.gps_longitude !== undefined) next.gps_longitude = toNullableNumber(next.gps_longitude);
      if (next.gpsLatitude !== undefined && next.gps_latitude === undefined) next.gps_latitude = toNullableNumber(next.gpsLatitude);
      if (next.gpsLongitude !== undefined && next.gps_longitude === undefined) next.gps_longitude = toNullableNumber(next.gpsLongitude);
      return next;
    });

    const { data: updated, error: updateError } = await admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .update({ tasks: normalizedTasks })
      .eq("id", id)
      .select("*")
      .single();

    if (updateError) throw updateError;

    return send(res, 200, {
      success: true,
      data: sanitizeEntityChallengesRow(updated),
    });
  } catch (e) {
    console.error("[PATCH /entity_challenges/:id/tasks] Error:", e);
    return send(res, 400, { error: e.message || "Failed to update challenge tasks" });
  }
});

router.get("/entity_challenges/by-qr", requireEnv, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const payload = safeDecodeURIComponent(req.query.payload);
    if (!payload) return send(res, 400, { error: "Missing payload query param" });

    const { data, error } = await admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .select("*")
      .eq("qr_payload", payload)
      .maybeSingle();

    if (error) throw error;
    if (!data) return send(res, 404, { error: "Challenge not found" });

    return send(res, 200, { data: sanitizeEntityChallengesRow(data) });
  } catch (e) {
    console.error("[GET /entity_challenges/by-qr] Error:", e);
    return send(res, 400, { error: e.message || "Failed to find challenge by QR" });
  }
});

router.get("/entity_challenges/task-by-qr", requireEnv, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const payload = safeDecodeURIComponent(req.query.payload);
    if (!payload) return send(res, 400, { error: "Missing payload query param" });

    const { data: rows, error } = await admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .select("*")
      .not("tasks", "is", null)
      .order("created_at", { ascending: false });

    if (error) throw error;

    for (const challenge of rows || []) {
      const tasks = Array.isArray(challenge?.tasks) ? challenge.tasks : [];
      const foundIndex = tasks.findIndex((task) => {
        const taskPayload = String(task?.qr_payload || task?.qrPayload || "").trim();
        return taskPayload && taskPayload === payload;
      });

      if (foundIndex >= 0) {
        const task = tasks[foundIndex] || {};
        const taskId = String(
          task?.id || task?.task_id || task?.slug || task?.key || (foundIndex === 0 ? "main" : `task-${foundIndex + 1}`)
        );
        return send(res, 200, {
          data: {
            challenge: sanitizeEntityChallengesRow(challenge),
            task: {
              ...task,
              id: taskId,
              title: task?.title || task?.name || task?.task || taskId,
              gps_latitude: toNullableNumber(task?.gps_latitude ?? task?.gpsLatitude ?? task?.latitude ?? null),
              gps_longitude: toNullableNumber(task?.gps_longitude ?? task?.gpsLongitude ?? task?.longitude ?? null),
            },
          },
        });
      }
    }

    return send(res, 404, { error: "Task QR not found" });
  } catch (e) {
    console.error("[GET /entity_challenges/task-by-qr] Error:", e);
    return send(res, 400, { error: e.message || "Failed to find task by QR" });
  }
});

router.post("/challenge_passes/first-pass", requireEnv, requireAuth, async (req, res) => {
  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const admin = supabaseAdmin();
    const challengeId = String(req.body?.challenge_id || "").trim();
    const taskId = String(req.body?.task_id || "main").trim() || "main";
    const firstPassGpsLat = toNullableNumber(req.body?.first_pass_gps_lat);
    const firstPassGpsLng = toNullableNumber(req.body?.first_pass_gps_lng);

    if (!challengeId) return send(res, 400, { error: "challenge_id is required" });

    const nowIso = new Date().toISOString();
    const payload = {
      challenge_id: challengeId,
      user_id: user.id,
      task_id: taskId,
      first_pass_at: nowIso,
      first_pass_gps_lat: firstPassGpsLat,
      first_pass_gps_lng: firstPassGpsLng,
      updated_at: nowIso,
    };

    const { data, error } = await admin
      .schema("tourism_entities")
      .from("challenge_passes")
      .upsert(payload, { onConflict: "challenge_id,user_id,task_id" })
      .select("*")
      .single();

    if (error) throw error;
    return send(res, 200, { success: true, data });
  } catch (e) {
    console.error("[POST /challenge_passes/first-pass] Error:", e);
    return send(res, 400, { error: e.message || "Failed to save first pass" });
  }
});

router.post("/challenge_verification_codes/generate", requireEnv, requireAuth, async (req, res) => {
  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const admin = supabaseAdmin();
    const challengeId = String(req.body?.challenge_id || "").trim();
    const taskId = String(req.body?.task_id || "main").trim() || "main";
    const approverName = String(req.body?.approver_name || "").trim() || null;
    const expiresInMinutes = Math.max(1, Math.min(1440, Number(req.body?.expires_in_minutes || 15)));

    if (!challengeId) return send(res, 400, { error: "challenge_id is required" });

    const requestedEntityProfileId = await resolveRequestedEntityProfileId(req, user);
    const entityProfileId = requestedEntityProfileId || (await resolveEntityProfileIdForUser(user));

    let challengeQuery = admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .select("*")
      .eq("id", challengeId);

    challengeQuery = applyOwnedEntityFilter(challengeQuery, {
      table: "entity_challenges",
      entityProfileId,
    });

    const { data: challenge, error: challengeError } = await challengeQuery.maybeSingle();

    if (challengeError) throw challengeError;
    if (!challenge) return send(res, 404, { error: "Challenge not found" });

    const code = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000).toISOString();

    const { data, error } = await admin
      .schema("tourism_entities")
      .from("challenge_verification_codes")
      .insert({
        challenge_id: challengeId,
        task_id: taskId,
        code,
        approver_name: approverName,
        expires_at: expiresAt,
      })
      .select("*")
      .single();

    if (error) throw error;
    return send(res, 201, { success: true, data });
  } catch (e) {
    console.error("[POST /challenge_verification_codes/generate] Error:", e);
    return send(res, 400, { error: e.message || "Failed to generate verification code" });
  }
});

router.post("/challenge_passes/second-pass", requireEnv, requireAuth, async (req, res) => {
  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const admin = supabaseAdmin();
    const challengeId = String(req.body?.challenge_id || "").trim();
    const taskId = String(req.body?.task_id || "main").trim() || "main";
    const code = String(req.body?.code || "").trim();
    const approverNameInput = String(req.body?.approver_name || "").trim();

    if (!challengeId || !code) {
      return send(res, 400, { error: "challenge_id and code are required" });
    }

    const { data: verificationCode, error: codeError } = await admin
      .schema("tourism_entities")
      .from("challenge_verification_codes")
      .select("*")
      .eq("challenge_id", challengeId)
      .eq("task_id", taskId)
      .eq("code", code)
      .maybeSingle();

    if (codeError) throw codeError;
    if (!verificationCode) return send(res, 404, { error: "Verification code not found" });

    if (verificationCode.expires_at && new Date(verificationCode.expires_at).getTime() < Date.now()) {
      return send(res, 400, { error: "Verification code expired" });
    }

    const approverName = approverNameInput || verificationCode.approver_name || null;
    const nowIso = new Date().toISOString();

    const { data, error } = await admin
      .schema("tourism_entities")
      .from("challenge_passes")
      .upsert(
        {
          challenge_id: challengeId,
          user_id: user.id,
          task_id: taskId,
          second_pass_at: nowIso,
          second_pass_code_id: verificationCode.id,
          second_pass_approver_name: approverName,
          status: "completed",
          updated_at: nowIso,
        },
        { onConflict: "challenge_id,user_id,task_id" }
      )
      .select("*")
      .single();

    if (error) throw error;
    return send(res, 200, { success: true, data });
  } catch (e) {
    console.error("[POST /challenge_passes/second-pass] Error:", e);
    return send(res, 400, { error: e.message || "Failed to approve second pass" });
  }
});

async function getWinnerByChallengeIds(admin, challengeIds = []) {
  const winnerByChallengeId = {};
  if (!Array.isArray(challengeIds) || challengeIds.length === 0) return winnerByChallengeId;

  const { data: passes, error } = await admin
    .schema("tourism_entities")
    .from("challenge_passes")
    .select("challenge_id, user_id, task_id, second_pass_at, status")
    .in("challenge_id", challengeIds)
    .eq("status", "completed")
    .order("second_pass_at", { ascending: true });

  if (error) throw error;

  const perChallenge = new Map();
  for (const row of passes || []) {
    const key = String(row.challenge_id);
    if (!perChallenge.has(key)) perChallenge.set(key, []);
    perChallenge.get(key).push(row);
  }

  for (const [challengeId, rows] of perChallenge.entries()) {
    const counts = new Map();
    for (const row of rows) {
      const userId = String(row.user_id);
      if (!counts.has(userId)) counts.set(userId, { count: 0, lastCompletedAt: row.second_pass_at || null });
      const entry = counts.get(userId);
      entry.count += 1;
      entry.lastCompletedAt = row.second_pass_at || entry.lastCompletedAt;
      counts.set(userId, entry);
    }

    const sorted = Array.from(counts.entries()).sort((a, b) => {
      const countDiff = (b[1].count || 0) - (a[1].count || 0);
      if (countDiff !== 0) return countDiff;
      const aTime = a[1].lastCompletedAt ? new Date(a[1].lastCompletedAt).getTime() : Number.MAX_SAFE_INTEGER;
      const bTime = b[1].lastCompletedAt ? new Date(b[1].lastCompletedAt).getTime() : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });

    const winner = sorted[0]?.[0] || null;
    if (winner) winnerByChallengeId[challengeId] = winner;
  }

  return winnerByChallengeId;
}

router.get("/entity_challenges/me-visible", requireEnv, requireAuth, async (req, res) => {
  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const admin = supabaseAdmin();
    const { data: challenges, error } = await admin
      .schema("tourism_entities")
      .from("entity_challenges")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const challengeIds = (challenges || []).map((c) => c.id).filter(Boolean);
    const winnerByChallengeId = await getWinnerByChallengeIds(admin, challengeIds);

    return send(res, 200, {
      data: (challenges || []).map((row) => sanitizeEntityChallengesForUser(row, user.id, winnerByChallengeId)),
    });
  } catch (e) {
    console.error("[GET /entity_challenges/me-visible] Error:", e);
    return send(res, 400, { error: e.message || "Failed to load challenges" });
  }
});

router.get("/entity_profiles/directory", requireEnv, requireAuth, async (req, res) => {
  try {
    const { error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const admin = supabaseAdmin();
    const [
      profilesResult,
      accommodationListingsResult,
      accommodationBookingsResult,
      activitiesResult,
      activityBookingsResult,
    ] = await Promise.all([
      admin
        .schema("tourism_entities")
        .from("entity_profiles")
        .select(
          "id, company_name, business_email, entity_type, contact_name, phone, website, address, accommodation_type, operating_area, activity_category, government_area, office_location, created_at, updated_at"
        )
        .order("company_name", { ascending: true }),
      admin
        .schema("tourism_entities")
        .from("accommodationprovider_listings")
        .select("id, entity_id, property_type"),
      admin
        .schema("tourism_entities")
        .from("accommodationprovider_bookings")
        .select("id, listing_id, status"),
      admin
        .schema("tourism_entities")
        .from("activitiesprovider_activities")
        .select("id, entity_id"),
      admin
        .schema("tourism_entities")
        .from("activitiesprovider_bookings")
        .select("id, activity_id, status"),
    ]);

    if (profilesResult.error) throw profilesResult.error;
    if (accommodationListingsResult.error) throw accommodationListingsResult.error;
    if (accommodationBookingsResult.error) throw accommodationBookingsResult.error;
    if (activitiesResult.error) throw activitiesResult.error;
    if (activityBookingsResult.error) throw activityBookingsResult.error;

    const zeroCounts = () => ({
      listing_count: 0,
      activity_count: 0,
      booking_count: 0,
      property_sold_count: 0,
      land_sold_count: 0,
      property_for_sale_count: 0,
      land_for_sale_count: 0,
    });

    const countsByEntityId = new Map();
    const ensureCounts = (entityId) => {
      const key = String(entityId || "").trim();
      if (!key) return null;
      if (!countsByEntityId.has(key)) countsByEntityId.set(key, zeroCounts());
      return countsByEntityId.get(key);
    };

    const accommodationListingById = new Map();
    for (const listing of accommodationListingsResult.data || []) {
      const listingId = String(listing?.id || "").trim();
      const entityId = String(listing?.entity_id || "").trim();
      if (!listingId || !entityId) continue;

      accommodationListingById.set(listingId, listing);

      const counts = ensureCounts(entityId);
      if (!counts) continue;
      counts.listing_count += 1;

      const listingType = normalizeOne(listing?.property_type);
      if (listingType === "property for sale") counts.property_for_sale_count += 1;
      if (listingType === "land for sale") counts.land_for_sale_count += 1;
    }

    for (const booking of accommodationBookingsResult.data || []) {
      const listingId = String(booking?.listing_id || "").trim();
      if (!listingId) continue;

      const listing = accommodationListingById.get(listingId);
      const entityId = String(listing?.entity_id || "").trim();
      if (!listing || !entityId) continue;

      const counts = ensureCounts(entityId);
      if (!counts) continue;

      const listingType = normalizeOne(listing?.property_type);
      if (listingType === "property for sale") {
        if (isClosedDirectorySaleBooking(booking)) counts.property_sold_count += 1;
        continue;
      }

      if (listingType === "land for sale") {
        if (isClosedDirectorySaleBooking(booking)) counts.land_sold_count += 1;
        continue;
      }

      if (isBookableAccommodationListing(listing) && isCountableDirectoryBooking(booking)) {
        counts.booking_count += 1;
      }
    }

    const activityById = new Map();
    for (const activity of activitiesResult.data || []) {
      const activityId = String(activity?.id || "").trim();
      const entityId = String(activity?.entity_id || "").trim();
      if (!activityId || !entityId) continue;

      activityById.set(activityId, activity);

      const counts = ensureCounts(entityId);
      if (!counts) continue;
      counts.activity_count += 1;
    }

    for (const booking of activityBookingsResult.data || []) {
      const activityId = String(booking?.activity_id || "").trim();
      if (!activityId) continue;

      const activity = activityById.get(activityId);
      const entityId = String(activity?.entity_id || "").trim();
      if (!activity || !entityId) continue;

      const counts = ensureCounts(entityId);
      if (!counts) continue;
      if (isCountableDirectoryBooking(booking)) {
        counts.booking_count += 1;
      }
    }

    const rows = (profilesResult.data || []).map((profile) => {
      const entityId = String(profile?.id || "").trim();
      return {
        ...profile,
        ...(countsByEntityId.get(entityId) || zeroCounts()),
      };
    });

    return send(res, 200, { data: rows });
  } catch (e) {
    console.error("[GET /entity_profiles/directory] Error:", e);
    return send(res, 400, { error: e.message || "Failed to load entity directory" });
  }
});

router.get("/accommodationprovider_bookings/provider", requireEnv, requireAuth, async (req, res) => {
  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const requestedEntityProfileId = await resolveRequestedEntityProfileId(req, user);
    const entityProfileId = requestedEntityProfileId || (await resolveEntityProfileIdForUser(user));
    const admin = supabaseAdmin();

    const { data: listings, error: listingError } = await admin
      .schema("tourism_entities")
      .from("accommodationprovider_listings")
      .select("id")
      .eq("entity_id", entityProfileId);

    if (listingError) throw listingError;

    const listingIds = (listings || []).map((listing) => listing.id).filter(Boolean);
    if (!listingIds.length) return send(res, 200, { data: [] });

    const rowFilters = Object.entries(req.query || {}).filter(([k, v]) => {
      if (["limit", "offset", "order", "ascending", "select"].includes(k)) return false;
      return !(v === undefined || v === null || v === "");
    });

    const allowedOrderColumns = new Set([
      "id",
      "listing_id",
      "guest_name",
      "check_in",
      "check_out",
      "status",
      "created_at",
      "updated_at",
    ]);
    const requestedOrder = safeDecodeURIComponent(req.query.order || "").trim();
    const order = allowedOrderColumns.has(requestedOrder) ? requestedOrder : "check_in";
    const ascending = String(req.query.ascending ?? "false") === "true";
    const limit = req.query.limit ? Number(req.query.limit) : null;
    const offset = req.query.offset ? Number(req.query.offset) : null;
    const bookingChunks = chunkArray(listingIds, 100);
    const bookingRows = [];

    for (const listingIdChunk of bookingChunks) {
      let chunkQuery = admin
        .schema("tourism_entities")
        .from("accommodationprovider_bookings")
        .select("*")
        .in("listing_id", listingIdChunk);

      rowFilters.forEach(([k, v]) => {
        chunkQuery = chunkQuery.eq(k, safeDecodeURIComponent(v));
      });

      const { data, error } = await chunkQuery;
      if (error) throw error;
      if (Array.isArray(data) && data.length) {
        bookingRows.push(...data);
      }
    }

    bookingRows.sort((left, right) => compareNullableValues(left?.[order], right?.[order], ascending));

    const from = Number.isFinite(offset) && offset >= 0 ? offset : 0;
    const pagedRows =
      Number.isFinite(limit) && limit > 0
        ? bookingRows.slice(from, from + limit)
        : bookingRows.slice(from);

    return send(res, 200, { data: pagedRows });
  } catch (e) {
    console.error("[GET /accommodationprovider_bookings/provider] Error:", e);
    return send(res, 400, { error: e.message || "Failed to load provider accommodation bookings" });
  }
});

router.post("/accommodationprovider_bookings/:id/confirm", requireEnv, requireAuth, async (req, res) => {
  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const requestedEntityProfileId = await resolveRequestedEntityProfileId(req, user);
    const entityProfileId = requestedEntityProfileId || (await resolveEntityProfileIdForUser(user));
    const admin = supabaseAdmin();
    const { id } = req.params;

    const { data: booking, error: bookingError } = await admin
      .schema("tourism_entities")
      .from("accommodationprovider_bookings")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (bookingError) throw bookingError;
    if (!booking) return send(res, 404, { error: "Booking not found" });

    const { data: listing, error: listingError } = await admin
      .schema("tourism_entities")
      .from("accommodationprovider_listings")
      .select("id, entity_id, property_type")
      .eq("id", booking.listing_id)
      .maybeSingle();

    if (listingError) throw listingError;
    if (!listing) return send(res, 404, { error: "Listing not found" });
    if (String(listing.entity_id || "") !== String(entityProfileId || "")) {
      return send(res, 403, { error: "You do not own this listing" });
    }
    if (!isBookableAccommodationListing(listing)) {
      return send(res, 400, { error: "This listing does not accept accommodation bookings." });
    }

    const lifecycle = getAccommodationBookingLifecycle(booking);
    if (lifecycle === "cancelled") {
      return send(res, 400, { error: "Cancelled or declined bookings cannot be confirmed." });
    }
    if (lifecycle === "confirmed") {
      return send(res, 200, { success: true, data: booking });
    }

    const overlappingBookings = await loadOverlappingAccommodationBookings(admin, {
      listingId: booking.listing_id,
      checkIn: booking.check_in,
      checkOut: booking.check_out,
      excludeBookingId: booking.id,
    });

    const confirmedConflicts = overlappingBookings.filter(
      (row) => getAccommodationBookingLifecycle(row) === "confirmed"
    );
    if (confirmedConflicts.length > 0) {
      return send(res, 409, { error: "Selected dates conflict with another confirmed booking." });
    }

    const { data: updatedBooking, error: updateError } = await admin
      .schema("tourism_entities")
      .from("accommodationprovider_bookings")
      .update({
        status: "Confirmed",
      })
      .eq("id", booking.id)
      .select("*")
      .single();

    if (updateError) throw updateError;

    const overlappingPendingIds = overlappingBookings
      .filter((row) => getAccommodationBookingLifecycle(row) === "pending")
      .map((row) => row.id)
      .filter(Boolean);

    if (overlappingPendingIds.length > 0) {
      const { error: cancelError } = await admin
        .schema("tourism_entities")
        .from("accommodationprovider_bookings")
        .update({
          status: "Cancelled",
        })
        .in("id", overlappingPendingIds);

      if (cancelError) throw cancelError;
    }

    return send(res, 200, {
      success: true,
      data: updatedBooking,
      cancelled_booking_ids: overlappingPendingIds,
      declined_booking_ids: overlappingPendingIds,
    });
  } catch (e) {
    console.error("[POST /accommodationprovider_bookings/:id/confirm] Error:", e);
    return send(res, 400, { error: e.message || "Failed to confirm booking" });
  }
});

function mountCrud({ name, table, schema = "tourism_entities", pk = "id" }) {
  const base = `/${name}`;

  router.get(base, requireEnv, async (req, res) => {
    try {
      const supabase =
        schema === "tourism_entities" && OWNED_ENTITY_TABLES.has(table)
          ? supabaseAdmin()
          : supabaseForReq(req);
      let query = supabase.schema(schema).from(table).select("*");

      try {
        const ownedFilterContext = await resolveOwnedEntityFilterContext({ schema, table, req });
        if (ownedFilterContext.ownedEntityIds || ownedFilterContext.entityProfileId) {
          query = applyOwnedEntityFilter(query, { table, ...ownedFilterContext });
        }
      } catch (e) {
        return send(res, 401, { error: e.message || "Unauthorized" });
      }

      Object.entries(req.query || {}).forEach(([k, v]) => {
        if (["limit", "offset", "order", "ascending", "select"].includes(k)) return;
        if (v === undefined || v === null || v === "") return;
        query = query.eq(k, safeDecodeURIComponent(v));
      });

      const order = req.query.order || pk;
      const ascending = String(req.query.ascending ?? "true") !== "false";
      query = query.order(order, { ascending });

      const limit = req.query.limit ? Number(req.query.limit) : null;
      const offset = req.query.offset ? Number(req.query.offset) : null;
      if (Number.isFinite(limit) && limit > 0) {
        const from = Number.isFinite(offset) && offset >= 0 ? offset : 0;
        const to = from + limit - 1;
        query = query.range(from, to);
      }

      const { data, error } = await query;
      if (error) return send(res, 400, { error: error.message, details: error });

      const rows = (data || []).map((row) => sanitizeCrudRow(table, row));
      return send(res, 200, { data: rows });
    } catch (e) {
      return send(res, 400, { error: e.message || "Failed to fetch rows" });
    }
  });

  router.get(`${base}/:${pk}`, requireEnv, async (req, res) => {
    try {
      const supabase = supabaseForReq(req);
      const { data, error } = await supabase
        .schema(schema)
        .from(table)
        .select("*")
        .eq(pk, req.params[pk])
        .maybeSingle();

      if (error) return send(res, 400, { error: error.message, details: error });
      if (!data) return send(res, 404, { error: "Record not found" });

      const row = sanitizeCrudRow(table, data);
      return send(res, 200, { data: row });
    } catch (e) {
      return send(res, 400, { error: e.message || "Failed to fetch row" });
    }
  });

  router.post(base, requireEnv, requireAuth, async (req, res) => {
    try {
      const supabase = getCrudWriteClient({ schema, table, req });
      const payload = await buildOwnedInsertPayload({ table, req, body: req.body });
      const { data, error } = await supabase.schema(schema).from(table).insert(payload).select("*").single();
      if (error) return send(res, 400, { error: error.message, details: error });
      return send(res, 201, { data: sanitizeCrudRow(table, data) });
    } catch (e) {
      return send(res, 400, { error: e.message || "Failed to create record" });
    }
  });

  router.patch(`${base}/:${pk}`, requireEnv, requireAuth, async (req, res) => {
    let ownedRow = null;
    try {
      ownedRow = await ensureOwnedEntityRecord({ schema, table, req, pk, id: req.params[pk] });
      if (ownedRow === false) return send(res, 404, { error: "Record not found" });
    } catch (e) {
      if (OWNED_ENTITY_TABLES.has(table)) return send(res, 401, { error: e.message || "Unauthorized" });
    }

    const supabase = getCrudWriteClient({ schema, table, req });
    const payload =
      table === "entity_challenges"
        ? sanitizeEntityChallengesRow(req.body || {})
        : table === "accommodationprovider_listings"
          ? sanitizeAccommodationListingRow({ ...(ownedRow || {}), ...(req.body || {}) })
          : req.body || {};
    delete payload.creator_entity_id;
    delete payload.creator_entity_profile_id;
    delete payload.id;
    delete payload.created_at;

    const { data, error } = await supabase.schema(schema).from(table).update(payload).eq(pk, req.params[pk]).select("*").single();
    if (error) return send(res, 400, { error: error.message, details: error });
    return send(res, 200, { data: sanitizeCrudRow(table, data) });
  });

  router.delete(`${base}/:${pk}`, requireEnv, requireAuth, async (req, res) => {
    try {
      const ownedRow = await ensureOwnedEntityRecord({ schema, table, req, pk, id: req.params[pk] });
      if (ownedRow === false) return send(res, 404, { error: "Record not found" });
    } catch (e) {
      return send(res, 401, { error: e.message || "Unauthorized" });
    }

    const supabase = getCrudWriteClient({ schema, table, req });
    const { data, error } = await supabase.schema(schema).from(table).delete().eq(pk, req.params[pk]).select("*").single();
    if (error) return send(res, 400, { error: error.message, details: error });
    return send(res, 200, { data: sanitizeCrudRow(table, data) });
  });

  router.post(`${base}/bulk`, requireEnv, requireAuth, async (req, res) => {
    try {
      const supabase = getCrudWriteClient({ schema, table, req });
      const rows = Array.isArray(req.body) ? req.body : req.body?.rows || [];
      if (!Array.isArray(rows) || rows.length === 0) return send(res, 400, { error: "Provide an array of rows" });

      const payloadRows = await Promise.all(rows.map((row) => buildOwnedInsertPayload({ table, req, body: row })));
      const { data, error } = await supabase.schema(schema).from(table).insert(payloadRows).select("*");
      if (error) return send(res, 400, { error: error.message, details: error });

      return send(res, 201, {
        data: (data || []).map((row) => sanitizeCrudRow(table, row)),
      });
    } catch (e) {
      return send(res, 400, { error: e.message || "Failed to create records" });
    }
  });

  router.delete(base, requireEnv, requireAuth, async (req, res) => {
    const supabase = getCrudWriteClient({ schema, table, req });
    const ids = String(req.query.ids || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    if (ids.length === 0) return send(res, 400, { error: "Provide query param ?ids=<comma,separated,ids>" });

    if (OWNED_ENTITY_TABLES.has(table)) {
      for (const id of ids) {
        const ownedRow = await ensureOwnedEntityRecord({ schema, table, req, pk, id });
        if (ownedRow === false) {
          return send(res, 404, { error: `Record not found: ${id}` });
        }
      }
    }

    const { data, error } = await supabase.schema(schema).from(table).delete().in(pk, ids).select("*");
    if (error) return send(res, 400, { error: error.message, details: error });
    return send(res, 200, { data });
  });
}

mountCrud({ name: "accommodationprovider_listings", table: "accommodationprovider_listings" });
mountCrud({ name: "accommodationprovider_bookings", table: "accommodationprovider_bookings" });
mountCrud({ name: "accommodationprovider_reviews", table: "accommodationprovider_reviews" });
mountCrud({ name: "activitiesprovider_activities", table: "activitiesprovider_activities" });
mountCrud({ name: "activitiesprovider_bookings", table: "activitiesprovider_bookings" });
mountCrud({ name: "activitiesprovider_reviews", table: "activitiesprovider_reviews" });
mountCrud({ name: "entity_challenges", table: "entity_challenges" });
mountCrud({ name: "challenge_passes", table: "challenge_passes" });
mountCrud({ name: "government_problems", table: "government_problems" });
mountCrud({ name: "entity_ai_advice", table: "entity_ai_advice" });

router.post("/entity_review_templates", requireEnv, requireAuth, async (req, res) => {
  const { user, error: authErr } = await requireSupabaseUser(req);
  if (authErr) return send(res, 401, { error: authErr });

  try {
    const admin = supabaseAdmin();
    const { questions, activities_id } = req.body;
    const entityRow = await resolveEntityRowForUser(user);
    const entityId = entityRow.id;
    const safeActivitiesId = activities_id || null;

    let query = admin
      .schema("tourism_entities")
      .from("entity_review_templates")
      .select("id")
      .eq("entity_id", entityId);

    if (safeActivitiesId) query = query.eq("activities_id", safeActivitiesId);
    else query = query.is("activities_id", null);

    const { data: existing } = await query.maybeSingle();

    let queryResult;
    if (existing) {
      queryResult = await admin
        .schema("tourism_entities")
        .from("entity_review_templates")
        .update({
          questions: Array.isArray(questions) ? questions : [],
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select()
        .single();
    } else {
      queryResult = await admin
        .schema("tourism_entities")
        .from("entity_review_templates")
        .insert({
          entity_id: entityId,
          activities_id: safeActivitiesId,
          questions: Array.isArray(questions) ? questions : [],
        })
        .select()
        .single();
    }

    if (queryResult.error) throw queryResult.error;
    return send(res, 200, { success: true, data: queryResult.data });
  } catch (e) {
    console.error("[POST /entity_review_templates] Error:", e);
    return send(res, 400, { error: e.message });
  }
});

router.get("/entity_review_templates/activity/:activityId", requireEnv, requireAuth, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const { activityId } = req.params;

    let { data, error } = await admin
      .schema("tourism_entities")
      .from("entity_review_templates")
      .select("questions")
      .eq("activities_id", activityId)
      .maybeSingle();

    if ((!data || !Array.isArray(data.questions) || data.questions.length === 0) && !error) {
      const { data: activityData, error: activityError } = await admin
        .schema("tourism_entities")
        .from("activitiesprovider_activities")
        .select("entity_id")
        .eq("id", activityId)
        .maybeSingle();

      if (activityError && activityError.code !== "PGRST116") throw activityError;

      if (activityData?.entity_id) {
        const { data: generalData, error: generalError } = await admin
          .schema("tourism_entities")
          .from("entity_review_templates")
          .select("questions")
          .eq("entity_id", activityData.entity_id)
          .is("activities_id", null)
          .maybeSingle();

        if (generalError && generalError.code !== "PGRST116") throw generalError;
        if (generalData) data = generalData;
      }
    }

    if (error && error.code !== "PGRST116") throw error;
    return send(res, 200, { data: data || { questions: [] } });
  } catch (e) {
    console.error("[GET /entity_review_templates/activity] Error:", e);
    return send(res, 400, { error: e.message });
  }
});

router.get("/entity_review_templates/:entityId", requireEnv, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const { entityId } = req.params;

    const { data, error } = await admin
      .schema("tourism_entities")
      .from("entity_review_templates")
      .select("questions")
      .eq("entity_id", entityId)
      .is("activities_id", null)
      .maybeSingle();

    if (error) throw error;
    return send(res, 200, { data: data || { questions: [] } });
  } catch (e) {
    console.error("[GET /entity_review_templates] Error:", e);
    return send(res, 400, { error: e.message });
  }
});

router.post("/accommodation_review_templates", requireEnv, requireAuth, async (req, res) => {
  const { user, error: authErr } = await requireSupabaseUser(req);
  if (authErr) return send(res, 401, { error: authErr });

  try {
    const admin = supabaseAdmin();
    const { questions } = req.body || {};
    const entityRow = await resolveEntityRowForUser(user);
    const entityId = entityRow.id;

    const { data: existing } = await admin
      .schema("tourism_entities")
      .from("accommodation_review_templates")
      .select("id")
      .eq("entity_id", entityId)
      .maybeSingle();

    let queryResult;
    if (existing?.id) {
      queryResult = await admin
        .schema("tourism_entities")
        .from("accommodation_review_templates")
        .update({
          questions: Array.isArray(questions) ? questions : [],
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select()
        .single();
    } else {
      queryResult = await admin
        .schema("tourism_entities")
        .from("accommodation_review_templates")
        .insert({
          entity_id: entityId,
          questions: Array.isArray(questions) ? questions : [],
        })
        .select()
        .single();
    }

    if (queryResult.error) throw queryResult.error;
    return send(res, 200, { success: true, data: queryResult.data });
  } catch (e) {
    console.error("[POST /accommodation_review_templates] Error:", e);
    return send(res, 400, { error: e.message });
  }
});

router.get("/accommodation_review_templates/:stayId", requireEnv, requireAuth, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const { stayId } = req.params;

    const { data, error } = await admin
      .schema("tourism_entities")
      .from("accommodation_review_templates")
      .select("questions")
      .eq("entity_id", stayId)
      .maybeSingle();

    if (error && error.code !== "PGRST116") throw error;
    return send(res, 200, { data: data || { questions: [] } });
  } catch (e) {
    console.error("[GET /accommodation_review_templates] Error:", e);
    return send(res, 400, { error: e.message });
  }
});

router.get("/", (req, res) => {
  res.json({ ok: true, schema: "tourism_entities", message: "Tourism API ready" });
});

export default router;
