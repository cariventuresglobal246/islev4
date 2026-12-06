import express from "express";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

const router = express.Router();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const BARBADOS_TIME_ZONE = "America/Barbados";
const NON_BOOKABLE_ACCOMMODATION_TYPES = new Set(["property for sale", "land for sale"]);
const BOOKABLE_STAY_TYPES = new Set([
  "hotel",
  "guesthouse",
  "apartment",
  "villa",
  "condo",
  "hostel",
  "resort",
  "house",
  "entire place",
  "private room",
  "shared room",
]);

const requireSupabaseAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: "Missing token" });

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    // Supabase auth verification is a network call. Do not tell a signed-in
    // user their token is invalid when the auth service itself is unreachable.
    if (error) {
      const errorText = `${error.name || ""} ${error.message || ""}`.toLowerCase();
      if (errorText.includes("fetch") || errorText.includes("network") || errorText.includes("eacces") || errorText.includes("enotfound")) {
        return res.status(503).json({ error: "Authentication service is temporarily unavailable. Please try again." });
      }
      return res.status(401).json({ error: "Invalid token" });
    }
    if (!user) return res.status(401).json({ error: "Invalid token" });

    req.user = user;
    next();
  } catch (err) {
    console.error("❌ [Auth] Middleware Error:", err);
    const errorText = `${err?.name || ""} ${err?.message || ""} ${err?.cause?.code || ""}`.toLowerCase();
    if (errorText.includes("fetch") || errorText.includes("network") || errorText.includes("eacces") || errorText.includes("enotfound")) {
      return res.status(503).json({ error: "Authentication service is temporarily unavailable. Please try again." });
    }
    res.status(500).json({ error: "Server Auth Error" });
  }
};

const parseBudgetToTotal = (budget) => {
  const b = String(budget || "").trim();
  if (!b) return 0;
  // Budget labels can contain an en dash (for example "$200–5,000")
  // as well as a normal hyphen. Treat a range as its upper bound instead
  // of concatenating the two values into an invalid total.
  const values = (b.match(/\d+(?:[.,]\d+)?/g) || [])
    .map((value) => Number(value.replace(/,/g, "")))
    .filter((value) => Number.isFinite(value));
  return values.length ? Math.max(...values) : 0;
};

const normalizeStayOption = (stayOption) => {
  const s = String(stayOption || "").trim();
  if (!s) return { name: "No Accommodation", sub: "Not booked yet", location: "Barbados" };
  const match = s.match(/^(.*?)\s*\((.*?)\)$/);
  if (match) return { name: match[1].trim(), sub: `${match[2].trim()} • Booked`, location: "Barbados" };
  return { name: s.slice(0, 80), sub: "Booked • Check-in 3:00pm", location: "Barbados" };
};

const normalizeGuestName = (guestName) => {
  const name = String(guestName || "").trim();
  return name || "Guest";
};

const normalizeListingType = (value) => String(value || "").trim().toLowerCase();
const normalizeCountry = (value) => String(value || "Barbados").trim() || "Barbados";
const normalizeCountryKey = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, " ")
  .replace(/\s+/g, " ")
  .trim();
const isSameCountry = (left, right) => normalizeCountryKey(left) === normalizeCountryKey(right);
const normalizeDateOrNull = (v) => {
  const s = String(v || "").trim().slice(0, 10);
  if (!s) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};
const normalizeTime = (t) => {
  const s = String(t || "").trim();
  if (!s) return "";
  const parts = s.split(":");
  if (parts.length >= 2) return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
  return s;
};

const hasSalePrice = (listing) => {
  const numeric = Number(listing?.sale_price);
  return Number.isFinite(numeric) && numeric > 0;
};

const isLandPropertyType = (listing) => {
  const listingType = normalizeListingType(listing?.property_type);
  return (
    listingType === "land for sale" ||
    listingType === "land" ||
    listingType.includes("lot") ||
    listingType.includes("parcel")
  );
};

const isSaleMarketListing = (listing) =>
  hasSalePrice(listing) || NON_BOOKABLE_ACCOMMODATION_TYPES.has(normalizeListingType(listing?.property_type));

const isHouseSaleListing = (listing) => isSaleMarketListing(listing) && !isLandPropertyType(listing);
const isLandSaleListing = (listing) => isSaleMarketListing(listing) && isLandPropertyType(listing);
const isBookableAccommodationListing = (listing) => !isSaleMarketListing(listing);

const getOnboardingStage = (record = {}) => {
  const hasCountry = Boolean(String(record?.country || "").trim());
  const hasDates = Boolean(normalizeDateOrNull(record?.start_date) && normalizeDateOrNull(record?.end_date));
  const hasBudget = Boolean(String(record?.budget || "").trim());
  const hasStay = Boolean(String(record?.stay_option || "").trim() || record?.stay_listing_id);
  const selectedActivities = Array.isArray(record?.selected_activities) ? record.selected_activities : [];
  const hasActivities = selectedActivities.length > 0;

  if (!hasCountry) return "country";
  if (!hasDates || !hasBudget) return "trip_details";
  if (!hasStay) return "stay";
  if (!hasActivities) return "activities";
  return "complete";
};

const getAllowedOnboardingInventory = (record = {}) => {
  const travelerType = String(record?.traveler_type || "tourist").toLowerCase();
  const stage = getOnboardingStage(record);

  return {
    stage,
    canSeeShortTerm: ["stay", "activities", "complete"].includes(stage),
    canSeePropertyForSale: travelerType === "local" && ["stay", "activities", "complete"].includes(stage),
    canSeeLandForSale: travelerType === "local" && ["stay", "activities", "complete"].includes(stage),
    canSeeActivities: ["activities", "complete"].includes(stage),
  };
};

const filterListingsForOnboardingStage = ({ listings = [], onboarding }) => {
  const allowed = getAllowedOnboardingInventory(onboarding);
  return (Array.isArray(listings) ? listings : []).filter((listing) => {
    const type = normalizeListingType(listing?.property_type || listing?.room_type);

    if (isBookableAccommodationListing(listing)) {
      return allowed.canSeeShortTerm;
    }
    if (isLandSaleListing(listing)) {
      return allowed.canSeeLandForSale;
    }
    if (isHouseSaleListing(listing)) {
      return allowed.canSeePropertyForSale;
    }
    if (BOOKABLE_STAY_TYPES.has(type)) {
      return allowed.canSeeShortTerm;
    }
    return false;
  });
};

const mapOnboardingRecord = (data) => {
  const inventoryAccess = getAllowedOnboardingInventory(data);
  return {
    ...data,
    travelerType: data?.traveler_type || "tourist",
    selectedActivities: data?.selected_activities || [],
    stayListingId: data?.stay_listing_id || null,
    onboardingStage: inventoryAccess.stage,
    inventoryAccess,
  };
};

const getTimeZoneDateYmd = (date = new Date(), timeZone = BARBADOS_TIME_ZONE) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return year && month && day ? `${year}-${month}-${day}` : null;
};

const hasOnboardingTripEnded = (record, now = new Date()) => {
  const normalizedEndDate = normalizeDateOrNull(record?.end_date || record?.endDate);
  if (!normalizedEndDate) return false;

  const todayInBarbados = getTimeZoneDateYmd(now, BARBADOS_TIME_ZONE);
  if (!todayInBarbados) return false;

  return normalizedEndDate <= todayInBarbados;
};

const hasSavedTripDetails = (record = {}) =>
  Boolean(
    record.start_date ||
      record.end_date ||
      record.budget ||
      record.stay_option ||
      record.stay_listing_id ||
      (Array.isArray(record.interests) && record.interests.length > 0) ||
      (Array.isArray(record.selected_activities) && record.selected_activities.length > 0)
  );

const isUsableOnboardingTrip = (record) =>
  Boolean(record && (record.has_completed_onboarding || hasSavedTripDetails(record)));

// Unlike onboarding drafts, a dashboard trip must be completed or have a
// concrete itinerary. Partial preferences alone are not an active trip.
const isActiveDashboardTrip = (record) =>
  Boolean(record && (
    record.has_completed_onboarding ||
    record.start_date ||
    record.end_date ||
    (Array.isArray(record.selected_activities) && record.selected_activities.length > 0)
  ));

const getLatestOrCountryOnboarding = async ({ userId, country = null, preferActiveTrip = false }) => {
  let query = supabase
    .schema("tourism_features")
    .from("tourism_onboarding")
    .select("*")
    .eq("user_id", userId);

  // A voice request can create or update an unfinished country draft. Do not
  // let that newer draft hide the user's completed trip in the dashboard.
  query = query.order("updated_at", { ascending: false }).limit(100);
  const { data, error } = await query;
  if (error) return { data: null, error };
  const rows = Array.isArray(data) ? data : [];
  const candidates = country
    ? rows.filter((row) => isSameCountry(row?.country, country))
    : rows;
  const tripMatcher = preferActiveTrip ? isActiveDashboardTrip : isUsableOnboardingTrip;
  const countryTrip = candidates.find((row) => tripMatcher(row));
  const latestUsableTrip = rows.find((row) => tripMatcher(row));
  const fallback = preferActiveTrip ? null : (candidates[0] || rows[0] || null);
  const match = countryTrip || latestUsableTrip || fallback;
  return { data: match, error: null };
};

const listUserOnboardings = async ({ userId }) => {
  const { data, error } = await supabase
    .schema("tourism_features")
    .from("tourism_onboarding")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  return { data: Array.isArray(data) ? data : [], error };
};

const resetOnboardingRecord = async ({ userId, onboardingId }) => {
  if (onboardingId) {
    const cleanupQueries = [
      supabase.schema("tourism_features").from("activities_scheduled").delete().eq("onboarding_id", onboardingId),
      supabase.schema("tourism_features").from("trip_spending").delete().eq("trip_id", onboardingId),
      supabase.schema("tourism_features").from("trip_budgets").delete().eq("trip_id", onboardingId),
    ];

    const cleanupResults = await Promise.all(cleanupQueries);
    const cleanupError = cleanupResults.find((result) => result.error)?.error;
    if (cleanupError) throw cleanupError;
  }

  const { error: userActivityCleanupError } = await supabase
    .schema("tourism_features")
    .from("activities_scheduled")
    .delete()
    .eq("user_id", userId);

  if (userActivityCleanupError) throw userActivityCleanupError;

  if (!onboardingId) {
    return { onboardingId: null, hasCompletedOnboarding: false };
  }

  const resetPayload = {
    budget: null,
    start_date: null,
    end_date: null,
    want_reminder: false,
    stay_option: null,
    interests: [],
    want_bucket_list: false,
    selected_activities: [],
    stay_listing_id: null,
    has_completed_onboarding: false,
    updated_at: new Date().toISOString(),
  };

  const { data: resetData, error: resetError } = await supabase
    .schema("tourism_features")
    .from("tourism_onboarding")
    .update(resetPayload)
    .eq("id", onboardingId)
    .eq("user_id", userId)
    .select("id, has_completed_onboarding")
    .maybeSingle();

  if (resetError) throw resetError;

  return {
    onboardingId: resetData?.id || onboardingId,
    hasCompletedOnboarding: Boolean(resetData?.has_completed_onboarding),
  };
};

const normalizeTravelerType = (v) => {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return null;
  if (s === "local" || s === "tourist") return s;
  if (s === "visitor" || s === "traveler") return "tourist";
  if (s === "true") return "local";
  if (s === "false") return "tourist";
  return null;
};

const resolveGuestName = async (userId, guestName) => {
  const direct = normalizeGuestName(guestName);
  if (direct && direct !== "Guest") return direct;
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("username, full_name, name, email")
      .eq("id", userId)
      .maybeSingle();
    if (error || !data) return direct;
    return normalizeGuestName(data.full_name || data.name || data.username || data.email || direct);
  } catch {
    return direct;
  }
};

const curatedTasksFromOnboarding = ({ interests = [], wantBucket = false }) => {
  const tasks = [
    {
      id: "t-init-1",
      title: "Confirm accommodation details",
      priority: "Must-Do",
      column_name: "Planning",
      subtasks: ["Verify check-in", "Save address"],
      recurring: false,
      timebox_mins: 15,
    },
    {
      id: "t-init-2",
      title: "Arrange airport transfer",
      priority: "Must-Do",
      column_name: "Planning",
      subtasks: ["Compare taxi/shuttle", "Confirm pickup"],
      recurring: false,
      timebox_mins: 20,
    },
  ];

  const I = new Set((Array.isArray(interests) ? interests : []).map((x) => String(x).toLowerCase()));
  if (I.has("adventure")) tasks.push({ id: "t-adv", title: "Book adventure activity", priority: "Nice-to-Have", column_name: "Planning" });
  if (I.has("culture")) tasks.push({ id: "t-cult", title: "Visit heritage site", priority: "Nice-to-Have", column_name: "On Island" });
  if (wantBucket) tasks.push({ id: "t-buck", title: "Review Bucket List", priority: "Must-Do", column_name: "Wishlist" });

  return tasks;
};

const getOrMakeSessionId = async ({ userId, sessionId, country }) => {
  const provided = String(sessionId || "").trim();
  if (provided) return provided;

  const normalizedCountry = normalizeCountry(country);

  const { data } = await supabase
    .schema("tourism_features")
    .from("tourism_onboarding")
    .select("session_id")
    .eq("user_id", userId)
    .eq("country", normalizedCountry)
    .limit(1)
    .maybeSingle();

  if (data?.session_id) return data.session_id;
  return crypto.randomUUID();
};

const createFallbackOnboardingForCountry = (country, travelerType = "tourist") => ({
  country: normalizeCountry(country),
  traveler_type: travelerType,
  has_completed_onboarding: false,
  start_date: null,
  end_date: null,
  budget: null,
  stay_option: null,
  stay_listing_id: null,
  interests: [],
  want_bucket_list: false,
  selected_activities: [],
});

const getAccommodationListing = async (listingId) => {
  if (!listingId) return null;
  const { data, error } = await supabase
    .schema("tourism_entities")
    .from("accommodationprovider_listings")
    .select("id, active, property_type, room_type, sale_price, country")
    .eq("id", listingId)
    .maybeSingle();

  if (error && error.code !== "PGRST116") throw error;
  return data || null;
};

router.get("/status", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const country = req.query?.country ? normalizeCountry(req.query.country) : null;

    const { data, error } = await getLatestOrCountryOnboarding({ userId, country });

    if (error) return res.status(500).json({ error: error.message });
    if (!data || !data.has_completed_onboarding) {
      return res.json({ hasCompletedOnboarding: false, onboarding: null });
    }

    if (hasOnboardingTripEnded(data)) {
      await resetOnboardingRecord({ userId, onboardingId: data.id });
      return res.json({ hasCompletedOnboarding: false, onboarding: null });
    }

    return res.json({
      hasCompletedOnboarding: Boolean(data.has_completed_onboarding),
      onboarding: mapOnboardingRecord(data),
    });
  } catch (err) {
    console.error("Server error in GET /status:", err);
    return res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/all", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { data, error } = await listUserOnboardings({ userId });

    if (error) return res.status(500).json({ error: error.message });

    const active = [];
    for (const row of data) {
      if (!row?.has_completed_onboarding) continue;
      if (hasOnboardingTripEnded(row)) {
        await resetOnboardingRecord({ userId, onboardingId: row.id });
        continue;
      }
      active.push(mapOnboardingRecord(row));
    }

    return res.json({ success: true, onboardings: active });
  } catch (err) {
    console.error("Server error in GET /all:", err);
    return res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/trip", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const country = req.query?.country ? normalizeCountry(req.query.country) : null;

    const { data: obData, error } = await getLatestOrCountryOnboarding({ userId, country, preferActiveTrip: true });

    if (error) return res.status(500).json({ error: error.message });
    if (!isActiveDashboardTrip(obData)) {
      return res.json({ found: false, message: "No active trip" });
    }

    if (hasOnboardingTripEnded(obData)) {
      await resetOnboardingRecord({ userId, onboardingId: obData.id });
      return res.json({ found: false, message: "No active trip" });
    }

    const accommodation = normalizeStayOption(obData.stay_option);
    const budgetTotal = parseBudgetToTotal(obData.budget);
    const tasks = curatedTasksFromOnboarding({
      interests: obData.interests,
      wantBucket: obData.want_bucket_list,
    });

    return res.json({
      found: true,
      onboarding_id: obData.id,
      trip: {
        id: obData.session_id || "generated-trip-id",
        onboarding_id: obData.id,
        destination_country: obData.country,
        start_date: obData.start_date,
        end_date: obData.end_date,
        user_id: userId,
      },
      accommodation,
      budget: { total: budgetTotal, spent: 0, categories: [] },
      tasks: tasks.map((t, i) => ({ ...t, id: `gen-task-${i}` })),
      travelerType: obData.traveler_type || "tourist",
      selectedActivities: obData.selected_activities || [],
      stayListingId: obData.stay_listing_id || null,
      hasCompletedOnboarding: isActiveDashboardTrip(obData),
      onboarding: mapOnboardingRecord(obData),
    });
  } catch (err) {
    console.error("Server error in GET /trip:", err);
    return res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/available-accommodations", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const requestedCountry = normalizeCountry(req.query?.country);
    const start = String(req.query?.start_date || "").slice(0, 10);
    const end = String(req.query?.end_date || "").slice(0, 10);
    const budget = parseBudgetToTotal(req.query?.budget_total);

    const { data: onboarding, error: onboardingError } = await getLatestOrCountryOnboarding({
      userId,
      country: requestedCountry,
    });

    if (onboardingError) return res.status(500).json({ error: onboardingError.message });

    const effectiveOnboarding =
      onboarding || createFallbackOnboardingForCountry(requestedCountry);

    if (!start || !end) return res.status(400).json({ error: "Missing start_date/end_date" });
    const ds = new Date(`${start}T00:00:00Z`);
    const de = new Date(`${end}T00:00:00Z`);
    if (isNaN(ds) || isNaN(de) || de <= ds) return res.status(400).json({ error: "Invalid date range" });

    const MS_DAY = 24 * 60 * 60 * 1000;
    const nights = Math.max(1, Math.ceil((de - ds) / MS_DAY));
    // The onboarding budget is the user's total trip budget. A fixed
    // 20–30% lodging slice incorrectly hid real stays, so only enforce the
    // actual total-stay ceiling when a numeric budget was supplied.
    const nightlyMin = 0;
    const nightlyMax = budget > 0 ? budget / nights : 1000000;

    let q = supabase
      .schema("tourism_entities")
      .from("accommodationprovider_listings")
      .select("*");

    if (budget > 0) q = q.gt("price_night", 0).lte("price_night", nightlyMax);

    const { data: listings, error: listErr } = await q;
    if (listErr) return res.status(400).json({ error: listErr.message, details: listErr });

    const stayListings = (Array.isArray(listings) ? listings : []).filter(
      (listing) => isSameCountry(listing?.country, requestedCountry)
        && listing?.active !== false
        && isBookableAccommodationListing(listing)
    );

    const ids = stayListings.map((l) => l.id).filter(Boolean);
    if (!ids.length) {
      return res.json({
        data: [],
        meta: {
          nights,
          nightlyMin,
          nightlyMax,
          country: requestedCountry,
          onboardingStage: getAllowedOnboardingInventory({
            ...effectiveOnboarding,
            country: requestedCountry,
            start_date: start,
            end_date: end,
            budget: effectiveOnboarding?.budget || req.query?.budget_total || "__availability_lookup__",
          }).stage,
        },
      });
    }

    const { data: bookings, error: bookErr } = await supabase
      .schema("tourism_entities")
      .from("accommodationprovider_bookings")
      .select("listing_id, status, check_in, check_out")
      .in("listing_id", ids)
      .lt("check_in", end)
      .gt("check_out", start);

    if (bookErr) return res.status(400).json({ error: bookErr.message, details: bookErr });

    const blocked = new Set();
    (bookings || []).forEach((b) => {
      if (!b?.listing_id) return;
      const status = String(b.status || "").toLowerCase();
      if (["cancelled", "canceled", "declined"].includes(status)) return;
      blocked.add(b.listing_id);
    });

    const availableStayListings = stayListings.filter((listing) => {
      if (blocked.has(listing.id)) return false;
      const minStay = Number(listing?.min_stay);
      const maxStay = Number(listing?.max_stay);
      if (Number.isFinite(minStay) && minStay > 0 && nights < minStay) return false;
      if (Number.isFinite(maxStay) && maxStay > 0 && nights > maxStay) return false;
      return true;
    });

    return res.json({
      data: availableStayListings,
      meta: {
        nights,
        nightlyMin,
        nightlyMax,
        country: requestedCountry,
        blocked: blocked.size,
        onboardingStage: getAllowedOnboardingInventory({
          ...effectiveOnboarding,
          country: requestedCountry,
          start_date: start,
          end_date: end,
          budget: effectiveOnboarding?.budget || req.query?.budget_total || "__availability_lookup__",
        }).stage,
      },
    });
  } catch (e) {
    console.error("Error in GET /available-accommodations:", e);
    return res.status(500).json({ error: e.message || "Server error" });
  }
});

router.get("/public-accommodations", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const country = normalizeCountry(req.query?.country);

    const { data: onboarding, error: onboardingError } = await getLatestOrCountryOnboarding({ userId, country });
    if (onboardingError) return res.status(500).json({ error: onboardingError.message });

    const effectiveOnboarding =
      onboarding || createFallbackOnboardingForCountry(country);

    const allowed = getAllowedOnboardingInventory(effectiveOnboarding);

    let query = supabase
      .schema("tourism_entities")
      .from("accommodationprovider_listings")
      .select("*")
      .eq("active", true);

    const { data, error } = await query.order("updated_at", { ascending: false });
    if (error) return res.status(400).json({ error: error.message, details: error });

    const filtered = filterListingsForOnboardingStage({
      listings: (data || []).filter((listing) => isSameCountry(listing?.country, country)),
      onboarding: effectiveOnboarding,
    });

    return res.json({
      data: filtered,
      meta: { country, onboardingStage: allowed.stage, inventoryAccess: allowed },
    });
  } catch (e) {
    console.error("Error in GET /public-accommodations:", e);
    return res.status(500).json({ error: e.message || "Server error" });
  }
});

router.get("/public-activities", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const country = normalizeCountry(req.query?.country);

    const { data: onboarding, error: onboardingError } = await getLatestOrCountryOnboarding({ userId, country });
    if (onboardingError) return res.status(500).json({ error: onboardingError.message });

    const effectiveOnboarding =
      onboarding || createFallbackOnboardingForCountry(country);

    const allowed = getAllowedOnboardingInventory(effectiveOnboarding);

    let query = supabase
      .schema("tourism_entities")
      .from("activitiesprovider_activities")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: false });

    const { data, error } = await query;
    if (error) return res.status(400).json({ error: error.message, details: error });

    return res.json({
      data: (data || []).filter((activity) => isSameCountry(activity?.country, country)),
      meta: { country, onboardingStage: allowed.stage, inventoryAccess: allowed },
    });
  } catch (e) {
    console.error("Error in GET /public-activities:", e);
    return res.status(500).json({ error: e.message || "Server error" });
  }
});

router.post("/reset", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const country = normalizeCountry(req.body?.country || req.query?.country || "");

    const { data: onboarding, error: onboardingError } = await getLatestOrCountryOnboarding({
      userId,
      country: country || null,
    });

    if (onboardingError) return res.status(500).json({ error: onboardingError.message });

    const onboardingId = onboarding?.id || null;
    const resetResult = await resetOnboardingRecord({ userId, onboardingId });

    return res.json({
      success: true,
      reset: true,
      onboarding_id: resetResult.onboardingId,
      hasCompletedOnboarding: resetResult.hasCompletedOnboarding,
      country: onboarding?.country || country || null,
    });
  } catch (err) {
    console.error("Server error in POST /reset:", err);
    return res.status(500).json({ error: err?.message || "Internal Server Error" });
  }
});

router.get("/accommodation-booking-status", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const listingId = String(req.query?.listing_id || "").trim();
    const checkIn = String(req.query?.check_in || "").trim().slice(0, 10);
    const checkOut = String(req.query?.check_out || "").trim().slice(0, 10);

    if (!listingId) return res.status(400).json({ error: "listing_id is required" });

    const resolvedGuestName = await resolveGuestName(userId, null);
    const normalizedResolvedGuestName = normalizeGuestName(resolvedGuestName).toLowerCase();

    let query = supabase
      .schema("tourism_entities")
      .from("accommodationprovider_bookings")
      .select("id, listing_id, guest_name, check_in, check_out, status, created_at")
      .eq("listing_id", listingId)
      .order("created_at", { ascending: false })
      .limit(25);

    if (checkIn) query = query.eq("check_in", checkIn);
    if (checkOut) query = query.eq("check_out", checkOut);

    const { data, error } = await query;
    if (error) return res.status(400).json({ error: error.message, details: error });

    const rows = Array.isArray(data) ? data : data ? [data] : [];
    const rankBooking = (row) => {
      const normalizedGuestName = normalizeGuestName(row?.guest_name).toLowerCase();
      const normalizedStatus = String(row?.status || "").trim().toLowerCase();
      const matchesGuest = normalizedGuestName && normalizedGuestName === normalizedResolvedGuestName;
      const matchesDates =
        (!checkIn || String(row?.check_in || "").slice(0, 10) === checkIn) &&
        (!checkOut || String(row?.check_out || "").slice(0, 10) === checkOut);

      if (matchesGuest && matchesDates) return 0;
      if (matchesGuest) return 1;
      if (matchesDates && normalizedStatus.includes("confirm")) return 2;
      if (matchesDates && normalizedStatus.includes("pending")) return 3;
      if (matchesDates) return 4;
      if (normalizedStatus.includes("confirm")) return 5;
      if (normalizedStatus.includes("pending")) return 6;
      return 7;
    };

    const booking = rows.slice().sort((a, b) => {
      const rankDiff = rankBooking(a) - rankBooking(b);
      if (rankDiff !== 0) return rankDiff;
      return new Date(b?.created_at || 0).getTime() - new Date(a?.created_at || 0).getTime();
    })[0] || null;

    const normalizedStatus = String(booking?.status || "").trim().toLowerCase();
    const status = normalizedStatus.includes("confirm") ? "Confirmed" : booking?.status || "Pending";

    return res.json({ found: Boolean(booking), status, booking });
  } catch (e) {
    console.error("Error in GET /accommodation-booking-status:", e);
    return res.status(500).json({ error: e.message || "Server error" });
  }
});

router.get("/property-market-listings", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const country = normalizeCountry(req.query?.country);

    const { data: onboarding, error: onboardingError } = await getLatestOrCountryOnboarding({ userId, country });
    if (onboardingError) return res.status(500).json({ error: onboardingError.message });
    const effectiveOnboarding = onboarding || createFallbackOnboardingForCountry(country, "local");
    const allowed = getAllowedOnboardingInventory(effectiveOnboarding);

    let query = supabase
      .schema("tourism_entities")
      .from("accommodationprovider_listings")
      .select(`
        id,
        active,
        title,
        property_type,
        description,
        neighborhood_overview,
        house_style,
        country,
        state_province,
        city,
        neighborhood,
        address,
        cover_photo,
        gallery_photos,
        currency,
        whatsapp_contact,
        sale_price,
        lot_size_sqm,
        room_type,
        bedrooms,
        bathrooms,
        beds,
        size_sqm,
        year_built,
        property_condition,
        hoa_fee,
        zoning_type,
        road_access,
        utilities_summary,
        map_url,
        updated_at,
        created_at
      `)
      .ilike("country", country);

    const { data, error } = await query.order("updated_at", { ascending: false });
    if (error) return res.status(400).json({ error: error.message, details: error });

    const filtered = (Array.isArray(data) ? data : []).filter((listing) => {
      if (listing?.active === false) return false;
      return isHouseSaleListing(listing) || isLandSaleListing(listing);
    });

    return res.json({
      data: filtered,
      meta: { country, onboardingStage: allowed.stage, inventoryAccess: allowed },
    });
  } catch (e) {
    console.error("Error in GET /property-market-listings:", e);
    return res.status(500).json({ error: e.message || "Server error" });
  }
});

router.get("/debug-db", requireSupabaseAuth, async (req, res) => {
  try {
    const { count } = await supabase
      .schema("tourism_features")
      .from("tourism_onboarding")
      .select("*", { count: "exact", head: true });

    return res.json({ check: "DB Connected", user: req.user.id, count });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

router.post("/fix", requireSupabaseAuth, async (_req, res) => res.json({ success: true }));
router.patch("/tasks/:taskId", requireSupabaseAuth, async (_req, res) => res.json({ success: true }));

router.post("/book-accommodation", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { listingId, checkIn, checkOut, guestName, country } = req.body || {};
    if (!listingId || !checkIn || !checkOut) {
      return res.status(400).json({ error: "Missing listingId/checkIn/checkOut" });
    }

    const normalizedCheckIn = normalizeDateOrNull(checkIn);
    const normalizedCheckOut = normalizeDateOrNull(checkOut);
    if (!normalizedCheckIn || !normalizedCheckOut) {
      return res.status(400).json({ error: "Invalid checkIn/checkOut" });
    }

    const checkInDate = new Date(`${normalizedCheckIn}T00:00:00Z`);
    const checkOutDate = new Date(`${normalizedCheckOut}T00:00:00Z`);
    if (Number.isNaN(checkInDate.getTime()) || Number.isNaN(checkOutDate.getTime()) || checkOutDate <= checkInDate) {
      return res.status(400).json({ error: "Invalid date range" });
    }

    const requestedCountry = normalizeCountry(country);
    const { data: onboarding, error: onboardingError } = await getLatestOrCountryOnboarding({ userId, country: requestedCountry });
    if (onboardingError) return res.status(500).json({ error: onboardingError.message });
    if (!onboarding) return res.status(404).json({ error: "No onboarding found for this country." });

    const allowed = getAllowedOnboardingInventory(onboarding);
    if (!allowed.canSeeShortTerm && !allowed.canSeePropertyForSale && !allowed.canSeeLandForSale) {
      return res.status(403).json({ error: "Accommodation is locked at the current onboarding step." });
    }

    const listing = await getAccommodationListing(listingId);
    if (!listing || listing.active === false) {
      return res.status(400).json({ error: "Selected listing is not available." });
    }
    if (normalizeCountry(listing.country) !== requestedCountry) {
      return res.status(403).json({ error: "You can only book accommodation from the selected country or territory." });
    }
    if (!filterListingsForOnboardingStage({ listings: [listing], onboarding }).length) {
      return res.status(403).json({ error: "That listing is not available at your current onboarding step." });
    }
    if (!isBookableAccommodationListing(listing)) {
      return res.status(400).json({ error: "Selected listing is not available for short-term accommodation booking." });
    }

    const resolvedGuestName = await resolveGuestName(userId, guestName);
    const { data, error } = await supabase
      .schema("tourism_entities")
      .from("accommodationprovider_bookings")
      .insert({
        listing_id: listingId,
        guest_name: resolvedGuestName,
        check_in: normalizedCheckIn,
        check_out: normalizedCheckOut,
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message, details: error });
    return res.json({ success: true, data });
  } catch (e) {
    console.error("Accommodation booking error:", e);
    return res.status(500).json({ error: e.message });
  }
});

router.post("/book-activity", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { activityId, activityDate, activityTime, guestName, country } = req.body || {};
    if (!activityId || !activityDate || !activityTime) {
      return res.status(400).json({ error: "Missing activityId/activityDate/activityTime" });
    }

    const requestedCountry = normalizeCountry(country);
    const { data: onboarding, error: onboardingError } = await getLatestOrCountryOnboarding({ userId, country: requestedCountry });
    if (onboardingError) return res.status(500).json({ error: onboardingError.message });
    if (!onboarding) return res.status(404).json({ error: "No onboarding found for this country." });

    const { data: activity, error: activityError } = await supabase
      .schema("tourism_entities")
      .from("activitiesprovider_activities")
      .select("id, active, country, title, short_description, duration_text, duration_minutes, base_price, price_currency, category, meeting_point_text, meeting_point_address, location_name")
      .eq("id", activityId)
      .maybeSingle();

    if (activityError && activityError.code !== "PGRST116") return res.status(400).json({ error: activityError.message, details: activityError });
    if (!activity || activity.active === false) return res.status(400).json({ error: "Selected activity is not available." });
    if (normalizeCountry(activity.country) !== requestedCountry) {
      return res.status(403).json({ error: "You can only book activities from the selected country or territory." });
    }

    const resolvedGuestName = await resolveGuestName(userId, guestName);
    const { data, error } = await supabase
      .schema("tourism_entities")
      .from("activitiesprovider_bookings")
      .insert({
        activity_id: activityId,
        guest_name: resolvedGuestName,
        activity_date: activityDate,
        activity_time: normalizeTime(activityTime),
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message, details: error });

    // A confirmed voice booking must also appear in the same scheduled
    // activities feed used by the existing Leisure dashboard.
    const scheduledActivity = {
      id: activity.id,
      activity_id: activity.id,
      title: activity.title || activity.name || "Activity",
      name: activity.title || "Activity",
      short_description: activity.short_description || "",
      duration_text: activity.duration_text || (activity.duration_minutes ? `${activity.duration_minutes} minutes` : ""),
      base_price: activity.base_price ?? null,
      price_currency: activity.price_currency || "USD",
      category: activity.category || "",
      country: requestedCountry,
      meeting_point_text: activity.meeting_point_text || "",
      meeting_point_address: activity.meeting_point_address || "",
      location_name: activity.location_name || "",
      scheduled_date: activityDate,
      scheduled_time: normalizeTime(activityTime),
      booking_id: data.id,
      source: "orb-avatar-booking",
    };
    const { data: scheduledRow } = await supabase
      .schema("tourism_features")
      .from("activities_scheduled")
      .select("id, chat_activities")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();
    const currentScheduled = Array.isArray(scheduledRow?.chat_activities) ? scheduledRow.chat_activities : [];
    const withoutDuplicate = currentScheduled.filter((item) => String(item?.booking_id || "") !== String(data.id));
    if (scheduledRow?.id) {
      await supabase
        .schema("tourism_features")
        .from("activities_scheduled")
        .update({ chat_activities: [...withoutDuplicate, scheduledActivity] })
        .eq("id", scheduledRow.id);
    } else {
      await supabase
        .schema("tourism_features")
        .from("activities_scheduled")
        .insert({ user_id: userId, chat_activities: [scheduledActivity] });
    }
    return res.json({ success: true, data });
  } catch (e) {
    console.error("Activity booking error:", e);
    return res.status(500).json({ error: e.message });
  }
});

router.post("/complete", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      sessionId,
      country,
      budget,
      startDate,
      endDate,
      wantReminder,
      stayOption,
      stayOptionLabel,
      stayListingId,
      interests,
      wantBucket,
      selectedActivities,
      guestName,
      travelerType,
      traveler_type,
      isLocal,
    } = req.body || {};

    const normalizedStartDate = normalizeDateOrNull(startDate);
    const normalizedEndDate = normalizeDateOrNull(endDate);
    const normalizedCountry = normalizeCountry(country);

    const travelerTypeNormalized =
      normalizeTravelerType(travelerType ?? traveler_type) ??
      (typeof isLocal === "boolean" ? (isLocal ? "local" : "tourist") : null);

    const ensuredSessionId = await getOrMakeSessionId({ userId, sessionId, country: normalizedCountry });

    const payload = {
      user_id: userId,
      session_id: ensuredSessionId,
      country: normalizedCountry,
      budget: budget ?? null,
      start_date: normalizedStartDate,
      end_date: normalizedEndDate,
      want_reminder: !!wantReminder,
      stay_option: stayOptionLabel || stayOption || null,
      interests: Array.isArray(interests) ? interests : [],
      want_bucket_list: !!wantBucket,
      selected_activities: Array.isArray(selectedActivities) ? selectedActivities.filter((row) => normalizeCountry(row?.country || normalizedCountry) === normalizedCountry) : [],
      stay_listing_id: stayListingId || null,
      traveler_type: travelerTypeNormalized || "tourist",
      updated_at: new Date().toISOString(),
      has_completed_onboarding: true,
    };

    const { data: result, error } = await supabase
      .schema("tourism_features")
      .from("tourism_onboarding")
      .upsert(payload, { onConflict: "user_id,country" })
      .select()
      .single();

    if (error) throw error;

    const bookingErrors = [];
    const bookingsCreated = { accommodation: null, activities: [] };
    const resolvedGuestName = await resolveGuestName(userId, guestName);

    if (payload.stay_listing_id && payload.start_date && payload.end_date) {
      try {
        const stayListing = await getAccommodationListing(payload.stay_listing_id);
        if (!stayListing || stayListing.active === false) {
          bookingErrors.push({ type: "accommodation", error: "Selected stay listing is not available." });
        } else if (normalizeCountry(stayListing.country) !== normalizedCountry) {
          bookingErrors.push({ type: "accommodation", error: "Selected stay listing belongs to a different country." });
        } else if (!isBookableAccommodationListing(stayListing)) {
          bookingErrors.push({ type: "accommodation", error: "Selected stay listing is not bookable." });
        } else {
          const { data: existingBooking, error: existsErr } = await supabase
            .schema("tourism_entities")
            .from("accommodationprovider_bookings")
            .select("id")
            .eq("listing_id", payload.stay_listing_id)
            .eq("guest_name", resolvedGuestName)
            .eq("check_in", payload.start_date)
            .eq("check_out", payload.end_date)
            .maybeSingle();

          if (!existsErr && !existingBooking) {
            const { data: bookingData, error: bookingErr } = await supabase
              .schema("tourism_entities")
              .from("accommodationprovider_bookings")
              .insert({
                listing_id: payload.stay_listing_id,
                guest_name: resolvedGuestName,
                check_in: payload.start_date,
                check_out: payload.end_date,
              })
              .select()
              .single();

            if (bookingErr) bookingErrors.push({ type: "accommodation", error: bookingErr.message });
            else bookingsCreated.accommodation = bookingData;
          }
        }
      } catch (e) {
        bookingErrors.push({ type: "accommodation", error: e.message || String(e) });
      }
    }

    if (Array.isArray(payload.selected_activities) && payload.selected_activities.length) {
      for (const act of payload.selected_activities) {
        try {
          const activityId = act?.id || act?.activity_id;
          const activityDate = act?.scheduled_date || act?.activity_date;
          const activityTime = normalizeTime(act?.scheduled_time || act?.activity_time);
          const activityCountry = normalizeCountry(act?.country || normalizedCountry);
          if (!activityId || !activityDate || !activityTime) continue;
          if (activityCountry !== normalizedCountry) continue;

          const { data: activityRecord, error: activityRecordError } = await supabase
            .schema("tourism_entities")
            .from("activitiesprovider_activities")
            .select("id, active, country")
            .eq("id", activityId)
            .maybeSingle();

          if (activityRecordError && activityRecordError.code !== "PGRST116") {
            bookingErrors.push({ type: "activity", activityId, error: activityRecordError.message });
            continue;
          }
          if (!activityRecord || activityRecord.active === false) continue;
          if (normalizeCountry(activityRecord.country) !== normalizedCountry) continue;

          const { data: existingAct, error: actExistsErr } = await supabase
            .schema("tourism_entities")
            .from("activitiesprovider_bookings")
            .select("id")
            .eq("activity_id", activityId)
            .eq("guest_name", resolvedGuestName)
            .eq("activity_date", activityDate)
            .eq("activity_time", activityTime)
            .maybeSingle();

          if (!actExistsErr && !existingAct) {
            const { data: actBooking, error: actBookingErr } = await supabase
              .schema("tourism_entities")
              .from("activitiesprovider_bookings")
              .insert({
                activity_id: activityId,
                guest_name: resolvedGuestName,
                activity_date: activityDate,
                activity_time: activityTime,
              })
              .select()
              .single();

            if (actBookingErr) bookingErrors.push({ type: "activity", activityId, error: actBookingErr.message });
            else bookingsCreated.activities.push(actBooking);
          }
        } catch (e) {
          bookingErrors.push({ type: "activity", activityId: act?.id, error: e.message || String(e) });
        }
      }
    }

    return res.json({ success: true, data: result, bookings: bookingsCreated, bookingErrors });
  } catch (e) {
    console.error("Save error:", e);
    return res.status(500).json({ error: e.message });
  }
});

router.post("/curate-bucket-list", requireSupabaseAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { country = "Barbados", startDate, endDate, interests, guestName, count = 5, sessionId } = req.body || {};

    const normalizedCountry = normalizeCountry(country);
    const start = String(startDate || "").slice(0, 10);
    const end = String(endDate || "").slice(0, 10);

    if (!start || !end) return res.status(400).json({ error: "Missing startDate/endDate" });

    const ds = new Date(`${start}T00:00:00Z`);
    const de = new Date(`${end}T00:00:00Z`);
    if (isNaN(ds) || isNaN(de) || de < ds) return res.status(400).json({ error: "Invalid trip dates" });

    const I = Array.isArray(interests) ? interests.map((x) => String(x).trim()).filter(Boolean) : [];
    if (!I.length) return res.status(400).json({ error: "Missing interests" });

    const tripDays = [];
    for (let dt = new Date(ds); dt <= de; dt.setUTCDate(dt.getUTCDate() + 1)) {
      tripDays.push(dt.toISOString().slice(0, 10));
    }

    const { data: acts, error: actErr } = await supabase
      .schema("tourism_entities")
      .from("activitiesprovider_activities")
      .select("id, title, category, country, start_time, end_time, duration_minutes, meeting_point_text, cover_image_url")
      .eq("active", true)
      .eq("country", normalizedCountry)
      .in("category", I);

    if (actErr) return res.status(400).json({ error: actErr.message, details: actErr });

    const pool = Array.isArray(acts) ? acts : [];
    if (!pool.length) {
      return res.json({ success: true, curated: [], message: "No activities matched those interests in this country." });
    }

    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const take = Math.max(1, Math.min(Number(count) || 5, 12));
    const picked = pool.slice(0, Math.min(take, pool.length));

    const usedDays = new Set();
    const pickDay = () => {
      if (!tripDays.length) return start;
      if (tripDays.length >= picked.length) {
        let tries = 0;
        while (tries++ < 20) {
          const d = tripDays[Math.floor(Math.random() * tripDays.length)];
          if (!usedDays.has(d)) {
            usedDays.add(d);
            return d;
          }
        }
      }
      return tripDays[Math.floor(Math.random() * tripDays.length)];
    };

    const hhmm = (t, fallback) => {
      const s = String(t || "").trim();
      if (!s) return fallback;
      const parts = s.split(":");
      if (parts.length >= 2) return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
      return fallback;
    };

    const resolvedGuestName = await resolveGuestName(userId, guestName);

    const curated = picked.map((a) => ({
      activity_id: a.id,
      id: a.id,
      title: a.title,
      category: a.category,
      country: normalizedCountry,
      scheduled_date: pickDay(),
      scheduled_time: hhmm(a.start_time, "10:00"),
      end_time: hhmm(a.end_time, "12:00"),
      duration_minutes: a.duration_minutes ?? null,
      meeting_point_text: a.meeting_point_text ?? null,
      cover_image_url: a.cover_image_url ?? null,
      guest_name: resolvedGuestName,
      curated: true,
    }));

    const ensuredSessionId = await getOrMakeSessionId({ userId, sessionId, country: normalizedCountry });

    const payload = {
      user_id: userId,
      session_id: ensuredSessionId,
      country: normalizedCountry,
      start_date: start,
      end_date: end,
      interests: I,
      want_bucket_list: true,
      selected_activities: curated,
      has_completed_onboarding: true,
      updated_at: new Date().toISOString(),
    };

    const { data: saved, error } = await supabase
      .schema("tourism_features")
      .from("tourism_onboarding")
      .upsert(payload, { onConflict: "user_id,country" })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message, details: error });

    return res.json({
      success: true,
      curated,
      onboarding: {
        ...saved,
        selectedActivities: saved.selected_activities || [],
      },
    });
  } catch (e) {
    console.error("Error in POST /curate-bucket-list:", e);
    return res.status(500).json({ error: e.message || "Server error" });
  }
});

export default router;
