// routes/touristTips.js
import express from "express";
import { createClient } from "@supabase/supabase-js";
import {
  getRequestedTourismLanguage,
  getTourismRouteText,
  localizeTourismRecord,
} from "../utils/tourismLanguage.js";

const router = express.Router();

/* ============================================================
   ENV
============================================================ */
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY");
}

const TOURISM_TIP_FIELDS = [
  "tip_text",
  "attraction_name",
  "title",
  "name",
  "description",
  "short_description",
  "location",
  "location_name",
  "operating_hours",
  "start_time",
  "festivals",
  "highlights",
  "what_to_bring",
  "included_items",
  "meeting_point_text",
  "meeting_point_address",
  "subtitle",
];

const BARBADOS_CATEGORY_TABLES = {
  food: "barbados_food",
  beaches: "barbados_beaches",
  entertainment: "barbados_entertainment",
  adventure: "barbados_adventure",
  tours: "barbados_tours",
};

const TIP_CATEGORY_LABELS = {
  food: "Food",
  entertainment: "Entertainment",
  beaches: "Beaches",
  adventure: "Adventure",
  tours: "Tours",
};

const LEGACY_CATEGORY_TABLE_SUFFIXES = {
  food: ["food"],
  entertainment: ["entertainment"],
  beaches: ["beaches", "beach"],
  adventure: ["adventure"],
  tours: ["tours", "tour"],
};

const normalizeCountryToken = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const COUNTRY_TIP_BASES = new Map();

const registerCountryTipBase = (base, aliases = []) => {
  [base, ...aliases]
    .filter(Boolean)
    .forEach((alias) => COUNTRY_TIP_BASES.set(normalizeCountryToken(alias), base));
};

registerCountryTipBase("barbados", ["Barbados"]);
registerCountryTipBase("jamaica", ["Jamaica"]);
registerCountryTipBase("trinidad_and_tobago", [
  "Trinidad & Tobago",
  "Trinidad and Tobago",
  "Trinidad",
]);
registerCountryTipBase("bahamas", ["Bahamas", "The Bahamas"]);
registerCountryTipBase("belize", ["Belize"]);
registerCountryTipBase("guyana", ["Guyana"]);
registerCountryTipBase("suriname", ["Suriname"]);
registerCountryTipBase("saint_lucia", ["Saint Lucia", "St Lucia", "St. Lucia"]);
registerCountryTipBase("grenada", ["Grenada"]);
registerCountryTipBase("antigua_and_barbuda", [
  "Antigua & Barbuda",
  "Antigua and Barbuda",
  "Antigua",
]);
registerCountryTipBase("dominica", ["Dominica"]);
registerCountryTipBase("saint_vincent", [
  "Saint Vincent",
  "St Vincent",
  "St. Vincent",
  "Saint Vincent and the Grenadines",
  "St Vincent and the Grenadines",
  "St. Vincent and the Grenadines",
]);
registerCountryTipBase("saint_kitts_and_nevis", [
  "Saint Kitts & Nevis",
  "Saint Kitts and Nevis",
  "St Kitts & Nevis",
  "St. Kitts & Nevis",
  "St Kitts and Nevis",
  "St. Kitts and Nevis",
  "Saint Kitts",
  "St Kitts",
  "St. Kitts",
]);
registerCountryTipBase("cuba", ["Cuba"]);
registerCountryTipBase("haiti", ["Haiti"]);
registerCountryTipBase("dominican_republic", ["Dominican Republic"]);
registerCountryTipBase("aruba", ["Aruba"]);
registerCountryTipBase("curacao", ["Curacao", "Curaçao"]);
registerCountryTipBase("sint_maarten", ["Sint Maarten", "St Maarten", "St. Maarten"]);
registerCountryTipBase("bonaire", ["Bonaire"]);
registerCountryTipBase("saba", ["Saba"]);
registerCountryTipBase("sint_eustatius", ["Sint Eustatius", "St Eustatius", "St. Eustatius", "Statia"]);
registerCountryTipBase("martinique", ["Martinique"]);
registerCountryTipBase("guadeloupe", ["Guadeloupe"]);
registerCountryTipBase("saint_martin", ["Saint Martin", "St Martin", "St. Martin"]);
registerCountryTipBase("saint_barthelemy", [
  "Saint Barthelemy",
  "St Barthelemy",
  "St. Barthelemy",
  "St Barts",
  "St. Barts",
  "Saint Barthélemy",
]);
registerCountryTipBase("french_guiana", ["French Guiana"]);
registerCountryTipBase("puerto_rico", ["Puerto Rico"]);
registerCountryTipBase("us_virgin_islands", [
  "US Virgin Islands",
  "U.S. Virgin Islands",
  "United States Virgin Islands",
  "USVI",
]);
registerCountryTipBase("british_virgin_islands", [
  "British Virgin Islands",
  "BVI",
]);
registerCountryTipBase("cayman_islands", ["Cayman Islands"]);
registerCountryTipBase("turks_and_caicos", [
  "Turks & Caicos",
  "Turks and Caicos",
  "Turks & Caicos Islands",
  "Turks and Caicos Islands",
]);
registerCountryTipBase("montserrat", ["Montserrat"]);
registerCountryTipBase("anguilla", ["Anguilla"]);
registerCountryTipBase("bermuda", ["Bermuda"]);

/* ============================================================
   AUTH MIDDLEWARE
============================================================ */
function getSupabase(req) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.replace("Bearer ", "")
    : null;

  const authSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const dbSupabase = createClient(
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );

  return { authSupabase, dbSupabase, token };
}

async function requireAuth(req, res, next) {
  const language = getRequestedTourismLanguage(req);
  const { authSupabase, dbSupabase, token } = getSupabase(req);
  if (!token) return res.status(401).json({ error: getTourismRouteText(language, "missingBearerToken") });

  const { data, error } = await authSupabase.auth.getUser(token);
  if (error || !data?.user) {
    return res.status(401).json({ error: getTourismRouteText(language, "invalidToken") });
  }

  req.supabase = dbSupabase;
  req.user = data.user;
  req.requestLanguage = language;
  next();
}

const getRequestedCountry = (req) =>
  String(
    req.query?.country ||
      req.headers["x-tourism-country"] ||
      req.headers["x-country-name"] ||
      "Barbados"
  ).trim() || "Barbados";

const normalizeCategoryToken = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]+/g, "");

const resolveCountryTipTableCandidates = (country) => {
  const normalized = normalizeCountryToken(country);
  const base = COUNTRY_TIP_BASES.get(normalized) || normalized || "barbados";
  return { base, combined: [`${base}_tip`, `${base}_tips`] };
};

const isMissingTableError = (error) => {
  const code = String(error?.code || "").trim();
  const message = String(error?.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    message.includes("could not find the table") ||
    (message.includes("relation") && message.includes("does not exist"))
  );
};

const isSchemaPermissionError = (error) => {
  const message = String(error?.message || "").toLowerCase();
  return message.includes("permission denied for schema tourist_tips");
};

async function fetchLocalizedRows(req, schema, table, filters = []) {
  let query = req.supabase.schema(schema).from(table).select("*").limit(50);
  filters.forEach(([column, value]) => {
    query = query.eq(column, value);
  });
  return query;
}

const pickRandomLocalizedRow = (rows, language) => {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const row = rows[Math.floor(Math.random() * rows.length)];
  return localizeTourismRecord(row, language, TOURISM_TIP_FIELDS);
};

const filterRowsByCategory = (rows, categoryKey) => {
  const wanted = normalizeCategoryToken(TIP_CATEGORY_LABELS[categoryKey] || categoryKey);
  return (Array.isArray(rows) ? rows : []).filter((row) => {
    const rawCategory = row?.category ?? row?.tip_category ?? row?.type ?? row?.kind ?? "";
    if (!rawCategory) return true;
    return normalizeCategoryToken(rawCategory) === wanted;
  });
};

const matchesRequestedCountry = (value, requestedCountry) => {
  const requestedBase = COUNTRY_TIP_BASES.get(normalizeCountryToken(requestedCountry)) || normalizeCountryToken(requestedCountry);
  const valueBase = COUNTRY_TIP_BASES.get(normalizeCountryToken(value)) || normalizeCountryToken(value);
  return Boolean(requestedBase && valueBase && requestedBase === valueBase);
};

async function sendLocalizedRandomRow(req, res, schema, table, filters = []) {
  const language = req.requestLanguage || getRequestedTourismLanguage(req);
  const { data, error } = await fetchLocalizedRows(req, schema, table, filters);

  if (error) {
    return res.status(400).json({
      error: getTourismRouteText(language, "failedToFetchTourismTip"),
      details: error.message,
    });
  }

  if (!data || data.length === 0) return res.json({ data: null });

  const row = data[Math.floor(Math.random() * data.length)];
  return res.json({ data: localizeTourismRecord(row, language, TOURISM_TIP_FIELDS) });
}

async function sendLocalizedRandomCountryTip(req, res, categoryKey) {
  const language = req.requestLanguage || getRequestedTourismLanguage(req);
  const requestedCountry = getRequestedCountry(req);

  if (normalizeCountryToken(requestedCountry) === "barbados") {
    return sendLocalizedRandomRow(
      req,
      res,
      "tourist_tips",
      BARBADOS_CATEGORY_TABLES[categoryKey]
    );
  }

  const candidateTables = resolveCountryTipTableCandidates(requestedCountry);
  let lastNonMissingError = null;

  const legacyCategoryTables = (LEGACY_CATEGORY_TABLE_SUFFIXES[categoryKey] || []).map(
    (suffix) => `${candidateTables.base}_${suffix}`
  );

  for (const table of legacyCategoryTables) {
    const { data, error } = await fetchLocalizedRows(req, "tourist_tips", table);

    if (error) {
      if (isMissingTableError(error)) continue;
      lastNonMissingError = error;
      continue;
    }

    const localized = pickRandomLocalizedRow(data, language);
    if (localized) {
      return res.json({ data: localized });
    }
  }

  for (const table of candidateTables.combined) {
    const { data, error } = await fetchLocalizedRows(req, "tourist_tips", table);

    if (error) {
      if (isMissingTableError(error)) continue;
      lastNonMissingError = error;
      continue;
    }

    const filteredRows = filterRowsByCategory(data, categoryKey);
    const localized = pickRandomLocalizedRow(filteredRows, language);
    if (localized) {
      return res.json({ data: localized });
    }
  }

  if (lastNonMissingError) {
    return res.status(400).json({
      error: isSchemaPermissionError(lastNonMissingError)
        ? "tourist_tips schema access is not granted. Run backend/sql/grant_tourist_tips_schema_access.sql in Supabase."
        : getTourismRouteText(language, "failedToFetchTourismTip"),
      details: lastNonMissingError.message,
    });
  }

  return res.json({ data: null });
}

/* ============================================================
   RANDOM TIP ROUTES
============================================================ */

// FOOD
router.get("/food/random", requireAuth, async (req, res) => {
  return sendLocalizedRandomCountryTip(req, res, "food");
});

// BEACHES
router.get("/beaches/random", requireAuth, async (req, res) => {
  return sendLocalizedRandomCountryTip(req, res, "beaches");
});

// ENTERTAINMENT
router.get("/entertainment/random", requireAuth, async (req, res) => {
  return sendLocalizedRandomCountryTip(req, res, "entertainment");
});

// ADVENTURE
router.get("/adventure/random", requireAuth, async (req, res) => {
  return sendLocalizedRandomCountryTip(req, res, "adventure");
});

// TOURS
router.get("/tours/random", requireAuth, async (req, res) => {
  return sendLocalizedRandomCountryTip(req, res, "tours");
});

// REGISTERED ACTIVITIES (Pulled on cycle steps 6, 12, and 13)
router.get("/activities/random", requireAuth, async (req, res) => {
  const language = req.requestLanguage || getRequestedTourismLanguage(req);
  const requestedCountry = getRequestedCountry(req);
  try {
    const { data, error } = await req.supabase
      .schema("tourism_entities")
      .from("activitiesprovider_activities")
      .select("*")
      .eq("active", true)
      .limit(50);

    if (error) {
      console.error("Supabase Error on /activities/random:", error);
      return res.status(400).json({
        error: getTourismRouteText(language, "failedToFetchTourismTip"),
        details: error.message,
      });
    }
    
    const countryScopedRows = (Array.isArray(data) ? data : []).filter((row) =>
      matchesRequestedCountry(row?.country, requestedCountry)
    );

    if (countryScopedRows.length === 0) return res.json({ data: null });

    return res.json({
      data: localizeTourismRecord(
        countryScopedRows[Math.floor(Math.random() * countryScopedRows.length)],
        language,
        TOURISM_TIP_FIELDS
      ),
    });
  } catch (err) {
    console.error("Server Error on /activities/random:", err);
    return res.status(500).json({
      error: getTourismRouteText(language, "failedToFetchTourismTip"),
      details: err.message,
    });
  }
});

export default router;
