import express from "express";
import { createClient } from "@supabase/supabase-js";
import { MetaGenerativeAI, AI_MODEL } from "../lib/metaAi.js";

const router = express.Router();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const META_API_KEY = process.env.META_API_KEY;
const MODEL_NAME = AI_MODEL;

const ENTITY_AI_CATEGORIES = {
  accommodation: {
    advice: "accommodation",
    actionPlans: "action_plan_acc",
    label: "Accommodation Provider",
  },
  activities: {
    advice: "activities",
    actionPlans: "action_plan_act",
    label: "Activities Provider",
  },
};

function send(res, status, payload) {
  return res.status(status).json(payload);
}

function getBearerToken(req) {
  const header = req.headers.authorization || req.headers.Authorization;
  if (!header) return null;
  const value = String(header);
  return value.toLowerCase().startsWith("bearer ") ? value.slice(7).trim() : null;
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

function supabaseAdmin() {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function requireSupabaseUser(req) {
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    return { error: "Server misconfigured: SUPABASE_SERVICE_ROLE_KEY not set" };
  }

  const admin = supabaseAdmin();
  const token = getBearerToken(req);
  const entityProfileId = getEntityProfileHeader(req);

  if (!token || !entityProfileId) {
    return { error: "Missing entity auth. Send both Authorization: Bearer <access_token> and X-Entity-Id: <entity_profile_id>" };
  }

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

  throw new Error("Entity profile not found for this user.");
}

function toFiniteNumber(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function sanitizeAnalyticsValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeAnalyticsValue);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, innerValue]) => [key, sanitizeAnalyticsValue(innerValue)])
    );
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  return value ?? null;
}

function stripCodeFence(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed.startsWith("```")) return trimmed;
  return trimmed.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
}

function parseJsonResponse(text) {
  const cleaned = stripCodeFence(text);
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Meta did not return valid JSON.");
  }
}

function normalizeInsightItems(items, fallbackPrefix) {
  if (!Array.isArray(items)) return [];

  return items
    .map((item, index) => {
      const title = String(item?.title || `${fallbackPrefix} ${index + 1}`).trim();
      const text = String(item?.text || item?.description || "").trim();
      if (!text) return null;
      return { id: `${fallbackPrefix.toLowerCase().replace(/\s+/g, "-")}-${index + 1}`, title, text };
    })
    .filter(Boolean)
    .slice(0, 3);
}

function buildFallbackInsights({ entityType, analytics }) {
  const confirmed = toFiniteNumber(analytics.confirmed) ?? 0;
  const pending = toFiniteNumber(analytics.pending) ?? 0;
  const occupancyHint = toFiniteNumber(analytics.occupancyHint);
  const utilization = toFiniteNumber(analytics.utilization);
  const avgRating = toFiniteNumber(analytics.avgRating);
  const topAsset =
    String(analytics.topListing || analytics.topActivity || analytics.topProduct || "your strongest offer").trim();

  const pressureMetric =
    entityType === "accommodation"
      ? occupancyHint ?? Math.min(98, 55 + confirmed * 9)
      : utilization ?? Math.min(96, 50 + confirmed * 12);

  const headline =
    pressureMetric >= 80
      ? "Demand is healthy. Focus on conversion quality and repeat revenue."
      : "Capacity is available. Focus on filling open demand and sharpening your offer.";

  const advice = [
    {
      title: "Watch Conversion Closely",
      text:
        pending > confirmed
          ? "You have more pending interest than confirmed business. Tighten follow-up speed, payment reminders, and booking confirmation messaging."
          : "Confirmed volume is keeping pace. Keep your response time fast so you do not lose momentum at the inquiry stage.",
    },
    {
      title: "Protect Review Quality",
      text:
        avgRating !== null && avgRating < 4.5
          ? "Your current rating suggests service friction. Audit guest pain points, especially check-in clarity, timing, and expectation-setting."
          : "Keep review quality visible in your workflow. Prompt happy guests quickly while the experience is still fresh.",
    },
    {
      title: "Double Down on the Best Performer",
      text: `Use ${topAsset} as the benchmark for pricing, photos, packaging, and promotion because it is currently your strongest visible offer.`,
    },
  ];

  const actionPlans = [
    {
      title: "This Week",
      text: "Review all pending bookings or reservations and clear the oldest ones first with direct confirmation or follow-up.",
    },
    {
      title: "Next 14 Days",
      text:
        entityType === "accommodation"
          ? "Refresh your top listing photos, headline, and amenities summary to lift occupancy on slower dates."
          : "Refresh your top activity description, meeting-point clarity, and inclusions so conversion friction drops before checkout.",
    },
    {
      title: "This Month",
      text: "Create a short operating review from these analytics and compare it against next month so pricing and fulfillment decisions get more disciplined.",
    },
  ];

  return {
    headline,
    advice,
    actionPlans,
    provider: "fallback",
    model: null,
  };
}

async function generateInsightsWithMeta({ entityType, analytics }) {
  if (!META_API_KEY) {
    return buildFallbackInsights({ entityType, analytics });
  }

  const providerMeta = ENTITY_AI_CATEGORIES[entityType];
  const genAI = new MetaGenerativeAI(META_API_KEY);
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: {
      responseMimeType: "application/json",
    },
  });

  const prompt = [
    "You are a tourism business analyst helping Caribbean tourism entities improve performance.",
    `The entity type is: ${providerMeta.label}.`,
    "Use only the provided analytics JSON.",
    "Return strict JSON with exactly these keys:",
    "{",
    '  "headline": "one short summary line",',
    '  "advice": [{ "title": "string", "text": "string" }],',
    '  "actionPlans": [{ "title": "string", "text": "string" }]',
    "}",
    "Requirements:",
    "- advice must contain 3 concise items.",
    "- actionPlans must contain 3 practical items.",
    "- Be concrete and operational, not generic.",
    "- Mention weak spots only when supported by the analytics.",
    "",
    `ANALYTICS_JSON:\n${JSON.stringify(analytics, null, 2)}`,
  ].join("\n");

  try {
    const result = await model.generateContent(prompt);
    const text = result?.response?.text?.() || "";
    const parsed = parseJsonResponse(text);

    return {
      headline: String(parsed?.headline || "").trim() || buildFallbackInsights({ entityType, analytics }).headline,
      advice: normalizeInsightItems(parsed?.advice, "Advice"),
      actionPlans: normalizeInsightItems(parsed?.actionPlans, "Action Plan"),
      provider: "meta",
      model: MODEL_NAME,
    };
  } catch (error) {
    console.error("[EntitiesAi] Meta generation failed, using fallback", error);
    return buildFallbackInsights({ entityType, analytics });
  }
}

function ensureInsightDefaults(insights, entityType, analytics) {
  const fallback = buildFallbackInsights({ entityType, analytics });

  return {
    headline: insights?.headline || fallback.headline,
    advice: Array.isArray(insights?.advice) && insights.advice.length ? insights.advice : fallback.advice,
    actionPlans:
      Array.isArray(insights?.actionPlans) && insights.actionPlans.length
        ? insights.actionPlans
        : fallback.actionPlans,
    provider: insights?.provider || fallback.provider,
    model: insights?.model || fallback.model,
  };
}

function isMissingAnalyticsSnapshotTable(error) {
  const message = [error?.message, error?.details, error?.hint, error?.code].filter(Boolean).join(" ").toLowerCase();
  return message.includes("entity_analytics_snapshots") && (message.includes("does not exist") || error?.code === "42p01");
}

async function persistAnalyticsSnapshot({ admin, entityId, entityType, analytics, insights }) {
  const payload = {
    entity_id: entityId,
    entity_type: entityType,
    analytics: analytics,
    ai_headline: insights.headline,
    ai_advice: insights.advice,
    ai_action_plans: insights.actionPlans,
    provider: insights.provider,
    source_model: insights.model,
  };

  const { data, error } = await admin
    .schema("tourism_entities")
    .from("entity_analytics_snapshots")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    if (isMissingAnalyticsSnapshotTable(error)) {
      console.warn("[EntitiesAi] entity_analytics_snapshots table is missing. Run the SQL in backend/sql first.");
      return null;
    }
    throw error;
  }

  return data?.id || null;
}

async function syncAdviceRows({ admin, entityId, entityType, insights }) {
  const categories = ENTITY_AI_CATEGORIES[entityType];

  await admin
    .schema("tourism_entities")
    .from("entity_ai_advice")
    .delete()
    .eq("entity_id", entityId)
    .in("category", [categories.advice, categories.actionPlans]);

  const rows = [
    ...insights.advice.map((item) => ({
      entity_id: entityId,
      category: categories.advice,
      type: "advice",
      title: item.title,
      body: item.text,
    })),
    ...insights.actionPlans.map((item) => ({
      entity_id: entityId,
      category: categories.actionPlans,
      type: "action_plan",
      title: item.title,
      body: item.text,
    })),
  ];

  if (rows.length === 0) {
    return { advice: [], actionPlans: [] };
  }

  const { data, error } = await admin
    .schema("tourism_entities")
    .from("entity_ai_advice")
    .insert(rows)
    .select("id, title, body, type, category");

  if (error) throw error;

  return {
    advice: (data || [])
      .filter((row) => row.category === categories.advice)
      .map((row) => ({ ...row, text: row.body ?? "" })),
    actionPlans: (data || [])
      .filter((row) => row.category === categories.actionPlans)
      .map((row) => ({ ...row, text: row.body ?? "" })),
  };
}

router.post("/ai/insights", async (req, res) => {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return send(res, 500, { error: "Server misconfigured: Supabase env vars are missing." });
  }

  try {
    const { user, error: authErr } = await requireSupabaseUser(req);
    if (authErr) return send(res, 401, { error: authErr });

    const entityType = String(req.body?.entityType || "").trim().toLowerCase();
    const categories = ENTITY_AI_CATEGORIES[entityType];
    if (!categories) {
      return send(res, 400, { error: "entityType must be 'accommodation' or 'activities'." });
    }

    const analytics = sanitizeAnalyticsValue(req.body?.analytics || {});
    if (!analytics || typeof analytics !== "object" || Array.isArray(analytics)) {
      return send(res, 400, { error: "analytics must be an object." });
    }

    const entityId = await resolveEntityProfileIdForUser(user);
    const admin = supabaseAdmin();

    const generatedInsights = await generateInsightsWithMeta({ entityType, analytics });
    const insights = ensureInsightDefaults(generatedInsights, entityType, analytics);

    const snapshotId = await persistAnalyticsSnapshot({
      admin,
      entityId,
      entityType,
      analytics,
      insights,
    });

    const syncedRows = await syncAdviceRows({
      admin,
      entityId,
      entityType,
      insights,
    });

    return send(res, 200, {
      data: {
        headline: insights.headline,
        advice: syncedRows.advice.length ? syncedRows.advice : insights.advice,
        actionPlans: syncedRows.actionPlans.length ? syncedRows.actionPlans : insights.actionPlans,
        snapshotId,
        provider: insights.provider,
        model: insights.model,
      },
    });
  } catch (error) {
    console.error("[EntitiesAi] Failed to generate entity insights", error);
    return send(res, 500, {
      error: error?.message || "Failed to generate AI insights.",
    });
  }
});

export default router;
