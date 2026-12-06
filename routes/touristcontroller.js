// touristcontroller.js
import express from "express";
import { createClient } from "@supabase/supabase-js";
import { operatorDb } from "../lib/operatorAccess.js";
import { saveChallengeFirstPass } from "../lib/challengeFirstPass.js";
import {
  buildLocalizedTourismActivityTitle,
  getRequestedTourismLanguage,
  getTourismRouteText,
  localizeTourismQuestions,
  localizeTourismValueFields,
} from "../utils/tourismLanguage.js";

const router = express.Router();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY env vars.");
}

const FIXED_SPENDING_BUCKETS = [
  "Accommodation",
  "Activities",
  "Food & Dining",
  "Transportation",
  "Shopping",
  "Other",
];

const BARBADOS_TIME_ZONE = "America/Barbados";

const normalizeTourismOnboardingDateOrNull = (value) => {
  const normalized = String(value || "").trim().slice(0, 10);
  if (!normalized) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : null;
};

const getBarbadosDateYmd = (date = new Date(), timeZone = BARBADOS_TIME_ZONE) => {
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

const hasTourismOnboardingTripEnded = (record, now = new Date()) => {
  const normalizedEndDate = normalizeTourismOnboardingDateOrNull(record?.end_date || record?.endDate);
  if (!normalizedEndDate) return false;

  const todayInBarbados = getBarbadosDateYmd(now, BARBADOS_TIME_ZONE);
  if (!todayInBarbados) return false;

  return normalizedEndDate <= todayInBarbados;
};

const isTourismOnboardingActive = (record) =>
  Boolean(record?.has_completed_onboarding) && !hasTourismOnboardingTripEnded(record);

const MY_TRIP_ACTIVITY_FIELDS = [
  "title",
  "name",
  "description",
  "short_description",
  "location",
  "location_name",
  "attraction_name",
  "subtitle",
  "notes",
  "operating_hours",
  "subtasks",
];

const localizeMyTripActivities = (activities, language) =>
  (Array.isArray(activities) ? activities : []).map((activity) =>
    {
      const localizedActivity = localizeTourismValueFields(activity, language, MY_TRIP_ACTIVITY_FIELDS);
      return {
        ...localizedActivity,
        title: buildLocalizedTourismActivityTitle(activity, language, getTourismRouteText(language, "activity")),
      };
    }
  );

function normalizeTripSpendingCategory({ category, description }) {
  const raw = `${category || ""} ${description || ""}`.trim().toLowerCase();

  if (!raw) return "Other";
  if (/(hotel|room|stay|accommodation|villa|apartment|guesthouse|resort|lodging)/.test(raw)) return "Accommodation";
  if (/(taxi|bus|uber|transport|transfer|rental car|car rental|flight|ferry|shuttle)/.test(raw)) return "Transportation";
  if (/(shop|shopping|souvenir|gift|retail|market)/.test(raw)) return "Shopping";
  if (/(restaurant|dinner|lunch|breakfast|food|drink|dining|cafe|bar|meal)/.test(raw)) return "Food & Dining";
  if (/(activity|tour|tours|event|events|excursion|attraction|water sports|culture|heritage|wellness|experience|ticket)/.test(raw)) return "Activities";

  return "Other";
}

function buildTripSpendingTally(rows = []) {
  const totals = Object.fromEntries(FIXED_SPENDING_BUCKETS.map((name) => [name, 0]));

  (Array.isArray(rows) ? rows : []).forEach((row) => {
    const bucket = normalizeTripSpendingCategory(row || {});
    totals[bucket] += Number(row?.amount || 0);
  });

  return FIXED_SPENDING_BUCKETS.map((name) => ({
    name,
    amount: Number(totals[name].toFixed(2)),
  }));
}

// Helper: Calculate distance between two coordinates in meters
function getDistanceInMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Radius of the earth in meters
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function getChallengeTaskId(task, index = 0) {
  if (!task || typeof task !== "object") return `task-${index + 1}`;

  const rawId = task.id ?? task.task_id ?? task.slug ?? task.key ?? task.title;
  if (rawId !== undefined && rawId !== null) {
    const nextId = String(rawId).trim();
    if (nextId) return nextId;
  }

  return `task-${index + 1}`;
}

function findChallengeTask(tasks = [], taskId) {
  const wantedTaskId = String(taskId);
  return (Array.isArray(tasks) ? tasks : []).find(
    (task, index) => getChallengeTaskId(task, index) === wantedTaskId
  );
}

function getChallengeTaskCoordinates(task) {
  const lat = parseFloat(
    task?.gps_latitude ??
      task?.gpsLatitude ??
      task?.latitude ??
      task?.target_lat
  );
  const lng = parseFloat(
    task?.gps_longitude ??
      task?.gpsLongitude ??
      task?.longitude ??
      task?.target_lng
  );

  return {
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
  };
}

function getChallengeTaskQr(task, challenge) {
  const taskQr = String(task?.qr_payload ?? task?.qrPayload ?? "").trim();
  if (taskQr) return taskQr;

  const challengeQr = String(challenge?.qr_payload ?? "").trim();
  return challengeQr || null;
}

function getChallengeTaskPoints(task) {
  return Number(task?.points) || Number(task?.points_assigned) || 0;
}

function normalizeChallengeCountryScope(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesChallengeCountry(rowCountry, requestedCountry) {
  const normalizedRequested = normalizeChallengeCountryScope(requestedCountry);
  if (!normalizedRequested) return true;
  return normalizeChallengeCountryScope(rowCountry) === normalizedRequested;
}

// Helper: Enforce AST (-04:00) to UTC for all incoming JSONB activities
function enforceTimezoneToUTC(item) {
  if (!item || typeof item !== 'object') return item;
  const copy = { ...item };

  if (copy.scheduled_date) {
    const time = copy.scheduled_time || copy.time || "00:00";
    const localIso = `${copy.scheduled_date}T${time}:00.000-04:00`;
    const d = new Date(localIso);
    if (!isNaN(d.getTime())) {
      copy.starts_at = d.toISOString(); 
    }
  }

  if (copy.starts_at && typeof copy.starts_at === 'string') {
    if (!copy.starts_at.endsWith('Z') && !copy.starts_at.includes('+') && !copy.starts_at.includes('-')) {
      const d = new Date(`${copy.starts_at}-04:00`);
      if (!isNaN(d.getTime())) copy.starts_at = d.toISOString();
    }
  }

  return copy;
}

function getSupabaseForReq(req, timeoutMs = 0) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7)
    : null;
  return {
    supabase: createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        ...(timeoutMs ? { fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) }) } : {}),
      },
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    token,
  };
}

function supabaseAdmin() {
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    console.warn("Missing SUPABASE_SERVICE_ROLE_KEY! Backend verification might fail.");
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function findGroupMembership(admin, { groupId, userId }) {
  const normalizedGroupId = String(groupId || "").trim();
  const normalizedUserId = String(userId || "").trim();
  if (!normalizedGroupId || !normalizedUserId) return { data: null, error: null };

  return admin
    .schema("tourism_features")
    .from("group_members")
    .select("group_id, user_id, role, joined_at")
    .eq("group_id", normalizedGroupId)
    .eq("user_id", normalizedUserId)
    .limit(1)
    .maybeSingle();
}

async function requireAuth(req, res, next) {
  const language = getRequestedTourismLanguage(req);
  try {
    const isTaskScan = req.path.startsWith("/challenges/") && req.path.endsWith("/pass/1");
    const { supabase, token } = getSupabaseForReq(req, isTaskScan ? 10000 : 0);
    if (!token) return res.status(401).json({ error: getTourismRouteText(language, "missingBearerToken") });
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user)
      return res.status(401).json({ error: getTourismRouteText(language, "invalidOrExpiredToken") });
    req.supabase = supabase;
    req.user = data.user;
    req.requestLanguage = language;
    next();
  } catch {
    return res.status(500).json({ error: getTourismRouteText(language, "authMiddlewareError") });
  }
}

async function attachProfile(req, res, next) {
  try {
    const sb = req.supabase;
    const { data } = await sb
      .schema("public")
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .eq("id", req.user.id)
      .limit(1)
      .maybeSingle();

    req.profile = data
      ? {
          user_id: req.user.id,
          role: "tourist",
          username: data.username,
          display_name: data.display_name,
          avatar_url: data.avatar_url,
        }
      : { user_id: req.user.id, role: "tourist" };

    return next();
  } catch {
    return res.status(500).json({ error: "Profile middleware error" });
  }
}

router.get("/me", requireAuth, attachProfile, async (req, res) => {
  return res.json({
    user: { id: req.user.id, email: req.user.email },
    profile: req.profile,
  });
});

/* ============================================================
   ✅ ENTITY CHALLENGES (Global Challenges)
============================================================ */
router.get("/challenges", requireAuth, attachProfile, async (req, res) => {
  const sb = req.supabase;
  const { creator_type, challenge_type, audience, region, q } = req.query;

  let query = sb
    .schema("tourism_entities")
    .from("entity_challenges")
    .select("*")
    .order("created_at", { ascending: false });

  if (creator_type) query = query.eq("creator_entity_id", creator_type);
  if (challenge_type) query = query.eq("competitor_type", challenge_type);
  if (audience) query = query.eq("traveler_type", audience);
  if (q) query = query.or(`title.ilike.%${q}%,details.ilike.%${q}%`);

  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  const countryFiltered = Array.isArray(data)
    ? data.filter((row) => matchesChallengeCountry(row?.country, region))
    : [];
  return res.json({ data: countryFiltered });
});

router.get("/guided-flights", async (req, res) => {
  try {
    const origin = String(req.query?.origin || "").trim().toUpperCase().slice(0, 3);
    const destination = String(req.query?.destination || "").trim().toUpperCase().slice(0, 3);
    const limit = Math.min(20, Math.max(1, Number(req.query?.limit) || 20));
    let query = supabaseAdmin()
      .schema("tourism_entities")
      .from("guided_flights")
      .select("id,flight_number,airline,origin_code,origin_city,origin_country,destination_code,destination_city,destination_country,departure_time,arrival_time,duration_minutes,operating_days,price_bbd,seats_remaining,stops,source_name,scraped_at,is_demo")
      .eq("active", true)
      .order("price_bbd", { ascending: true })
      .limit(limit);
    if (origin) query = query.eq("origin_code", origin);
    if (destination) query = query.eq("destination_code", destination);
    const { data, error } = await query;
    if (error) throw error;
    return res.json({ data: data || [], meta: { demo: true, disclaimer: "Demo schedules and prices for interface testing only. Verify with an airline before travel." } });
  } catch (error) {
    console.error("[Guided flights]", error);
    return res.status(500).json({ error: "Unable to load guided flights." });
  }
});

router.post("/challenges/:id/join", requireAuth, attachProfile, async (req, res) => {
  const sb = req.supabase;
  const challengeId = req.params.id;

  try {
    const { data, error } = await sb
      .schema("tourism_entities")
      .from("entity_challenge_memberships")
      .upsert(
        {
          challenge_id: challengeId,
          user_id: req.user.id,
          status: "joined",
          joined_at: new Date().toISOString()
        },
        { onConflict: "challenge_id,user_id" } 
      )
      .select("*")
      .maybeSingle();
      
    if (error) {
      console.error("Error joining challenge:", error);
      return res.status(400).json({ error: error.message, details: error });
    }
    
    return res.json({ ok: true, data });
  } catch (err) {
    console.error("Server error joining challenge:", err);
    return res.status(500).json({ error: "Server error joining challenge" });
  }
});

router.post("/challenges/:id/leave", requireAuth, attachProfile, async (req, res) => {
  const sb = req.supabase;
  const challengeId = req.params.id;

  const { error } = await sb
    .schema("tourism_entities")
    .from("entity_challenge_memberships")
    .delete()
    .eq("challenge_id", challengeId)
    .eq("user_id", req.user.id);
    
  if (error) return res.status(400).json({ error: error.message, details: error });
  return res.json({ ok: true });
});

router.get("/challenges/:id/tasks-progress", requireAuth, async (req, res) => {
  const admin = supabaseAdmin();
  const challengeId = req.params.id;

  const { data: challenge, error: cErr } = await admin
    .schema("tourism_entities")
    .from("entity_challenges")
    .select("tasks")
    .eq("id", challengeId)
    .single();
  if (cErr) return res.status(400).json({ error: cErr.message });

  const tasks = Array.isArray(challenge?.tasks) ? challenge.tasks : [];
  if (tasks.length === 0) return res.json({ data: [] });

  const { data: passes, error: passErr } = await admin
    .schema("tourism_entities")
    .from("challenge_passes")
    .select("*")
    .eq("challenge_id", challengeId)
    .eq("user_id", req.user.id);
  if (passErr) return res.status(400).json({ error: passErr.message });

  const merged = tasks.map((task, index) => {
    const tId = getChallengeTaskId(task, index);
    const userPass = passes?.find((p) => String(p.task_id) === tId);
    return { ...task, id: tId, pass: userPass || { status: "pending" } };
  });

  return res.json({ data: merged });
});

router.get("/challenges/:id/leaderboard", requireAuth, async (req, res) => {
  try {
    const challengeId = req.params.id;
    const admin = supabaseAdmin();
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const { data: rows, error: lbErr } = await admin
      .schema("tourism_entities")
      .from("v_challenge_leaderboard")
      .select("challenge_id,user_id,total_points,last_awarded_at,rank")
      .eq("challenge_id", challengeId)
      .order("rank", { ascending: true })
      .range(offset, offset + limit - 1);

    if (lbErr) return res.status(400).json({ error: lbErr.message });

    const leaderboard = rows || [];
    const userIds = [...new Set(leaderboard.map((r) => r.user_id).filter(Boolean))];

    let profilesByUserId = {};

    const buildProfilesMap = (profs = []) => {
      return Object.fromEntries(
        (profs || []).map((p) => {
          const uid = p?.id; 
          if (!uid) return null;
          return [
            uid,
            {
              user_id: uid,
              username: p.username || null,
              display_name: p.display_name || null,
              avatar_url: p.avatar_url || null,
            },
          ];
        }).filter(Boolean)
      );
    };

    if (userIds.length > 0) {
      const { data: profData, error: profErr } = await admin
        .schema("public")
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", userIds);

      if (profErr) {
        console.warn("[leaderboard] public.profiles lookup failed:", profErr.message);
      } else if (profData && profData.length > 0) {
        profilesByUserId = buildProfilesMap(profData);
      }
    }

    const enriched = leaderboard.map((r) => ({
      ...r,
      profile: profilesByUserId[r.user_id] || null,
      is_me: r.user_id === req.user.id,
    }));

    const meRow = enriched.find((r) => r.is_me) || null;

    return res.json({
      data: enriched,
      me: meRow,
      paging: { limit, offset, returned: enriched.length },
    });
  } catch (e) {
    console.error("[/tourist/challenges/:id/leaderboard] unexpected:", e);
    return res.status(500).json({ error: "Server error loading leaderboard" });
  }
});

router.post("/challenges/:id/tasks/:taskId/pass/1", requireAuth, async (req, res) => {
  const challengeId = req.params.id;
  const taskId = decodeURIComponent(req.params.taskId);
  
  const { lat, lng, scanned_qr } = req.body;

  let challenge;
  try {
    const result = await operatorDb().query(
      { text: "select tasks, gps_latitude, gps_longitude, qr_payload from tourism_entities.entity_challenges where id=$1",
        values: [challengeId], query_timeout: 12000 }
    );
    challenge = result.rows[0];
  } catch (error) {
    console.error("[challenge first pass] challenge lookup failed:", error);
    return res.status(503).json({ error: "Challenge verification is temporarily unavailable. Please try again." });
  }
  
  if (!challenge) {
    return res.status(404).json({ error: "Challenge not found" });
  }

  const taskDef = findChallengeTask(challenge.tasks || [], taskId);

  if (!taskDef) return res.status(404).json({ error: "Task not found" });

  const completesOnQrScan = taskDef?.completion_mode === "single_qr" || taskDef?.requires_second_pass === false;
  if (completesOnQrScan && !String(scanned_qr || "").trim()) {
    return res.status(400).json({ error: "Scan a QR code to complete this task." });
  }

  const expectedQr = getChallengeTaskQr(taskDef, challenge);
  if (expectedQr && String(scanned_qr).trim() !== String(expectedQr).trim()) {
    return res.status(400).json({ error: "Invalid QR Code scanned for this task." });
  }

  const taskCoordinates = getChallengeTaskCoordinates(taskDef);
  const rootLat = parseFloat(challenge.gps_latitude);
  const rootLng = parseFloat(challenge.gps_longitude);

  let targetLat = null;
  let targetLng = null;

  if (taskCoordinates.lat !== null && taskCoordinates.lng !== null) {
    targetLat = taskCoordinates.lat;
    targetLng = taskCoordinates.lng;
  } else if (!isNaN(rootLat) && !isNaN(rootLng)) {
    targetLat = rootLat;
    targetLng = rootLng;
  }

  if (targetLat !== null && targetLng !== null) {
    if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ error: "Valid GPS coordinates are required for verification." });
    }

    const distance = getDistanceInMeters(lat, lng, targetLat, targetLng);
    const MAX_DISTANCE_METERS = 200;

    if (distance > MAX_DISTANCE_METERS) {
      return res.status(400).json({
        error: `You are too far away! Get closer to the target. (Distance: ${Math.round(distance)}m)`
      });
    }
  }

  let client;
  try {
    client = await operatorDb().connect();
    await client.query("begin");
    await client.query("set local statement_timeout = '12000ms'");
    const { pass, alreadyRecorded } = await saveChallengeFirstPass(client, {
      challengeId, taskId, userId: req.user.id, lat, lng, completesOnQrScan,
      taskPoints: getChallengeTaskPoints(taskDef), taskTitle: taskDef.title,
    });
    await client.query("commit");
    return res.json({ data: pass, already_recorded: alreadyRecorded });
  } catch (error) {
    if (client) await client.query("rollback").catch(() => {});
    console.error("[challenge first pass] save failed:", error);
    return res.status(503).json({ error: "Challenge verification could not be saved. Please try again." });
  } finally {
    client?.release();
  }
});

router.post("/challenges/:id/tasks/:taskId/pass/2", requireAuth, async (req, res) => {
  const admin = supabaseAdmin();
  const challengeId = req.params.id;
  const taskId = decodeURIComponent(req.params.taskId);
  const { code } = req.body;

  if (!code) return res.status(400).json({ error: "Verification code is required" });

  const cleanCode = String(code).trim().toUpperCase();

  const { data: codeData, error: codeErr } = await admin
    .schema("tourism_entities")
    .from("challenge_verification_codes")
    .select("*")
    .eq("challenge_id", challengeId)
    .eq("task_id", taskId)
    .eq("code", cleanCode)
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .single();

  if (codeErr || !codeData)
    return res.status(400).json({ error: "Invalid, expired, or used code." });

  await admin
    .schema("tourism_entities")
    .from("challenge_verification_codes")
    .update({ used_by: req.user.id, used_at: new Date().toISOString() })
    .eq("id", codeData.id);

  const { data: challenge, error: challengeErr } = await admin
    .schema("tourism_entities")
    .from("entity_challenges")
    .select("title, tasks")
    .eq("id", challengeId)
    .single();
  if (challengeErr || !challenge) {
    return res.status(404).json({ error: "Challenge not found" });
  }

  const taskDef = findChallengeTask(challenge.tasks || [], taskId);
  if (!taskDef) {
    return res.status(404).json({ error: "Task not found" });
  }

  const taskPoints = getChallengeTaskPoints(taskDef);
  console.log(`[Entity Pass 2] Evaluated taskPoints: ${taskPoints} for taskId: ${taskId}`);

  const { data: passData, error: passErr } = await admin
    .schema("tourism_entities")
    .from("challenge_passes")
    .update({
      second_pass_at: new Date().toISOString(),
      second_pass_code_id: codeData.id,
      second_pass_approver_name: Array.isArray(taskDef?.approver_name)
        ? taskDef.approver_name.join(", ")
        : taskDef?.approver_name || "Approver",
      status: "completed",
    })
    .eq("challenge_id", challengeId)
    .eq("task_id", taskId)
    .eq("user_id", req.user.id)
    .select()
    .single();

  if (passErr)
    return res
      .status(400)
      .json({ error: "Could not locate 1st Pass. Ensure QR was scanned first." });

  try {
    if (taskPoints > 0) {
      const { error: ledgerErr } = await admin.schema("tourism_entities").from("points_ledger").insert({
        user_id: req.user.id,
        challenge_id: challengeId,
        task_id: taskId,
        points_awarded: taskPoints,
        reason: `Completed task: ${taskDef?.title || taskId}`,
      });
      
      if (ledgerErr) {
        console.error("[Points Ledger Error - 2nd Pass Insert]:", ledgerErr);
      } else {
        console.log("[Entity Pass 2] Points successfully logged to ledger.");
      }
    }

    const { data: allUserPasses } = await admin
      .schema("tourism_entities")
      .from("challenge_passes")
      .select("task_id")
      .eq("challenge_id", challengeId)
      .eq("user_id", req.user.id)
      .eq("status", "completed");

    const completedTaskIds = new Set((allUserPasses || []).map((p) => String(p.task_id)));
    
    const allTaskIds = (challenge?.tasks || []).map((task, index) =>
      getChallengeTaskId(task, index)
    );

    const isChallengeComplete =
      allTaskIds.length > 0 && allTaskIds.every((id) => completedTaskIds.has(id));

    if (isChallengeComplete) {
      await admin
        .schema("tourism_entities")
        .from("entity_challenge_memberships")
        .update({ status: "completed" })
        .eq("challenge_id", challengeId)
        .eq("user_id", req.user.id);
    }
  } catch (ledgerErr) {
    console.error("[Points Ledger Catch - 2nd Pass]:", ledgerErr);
  }

  return res.json({ success: true, data: passData, points_awarded: taskPoints });
});

router.get("/challenge-memberships/mine", requireAuth, attachProfile, async (req, res) => {
  try {
    const sb = req.supabase;
    const userId = req.user.id;

    const { data, error } = await sb
      .schema("tourism_entities")
      .from("entity_challenge_memberships")
      .select("challenge_id, status")
      .eq("user_id", userId);

    if (error) {
      return res.status(400).json({
        error: "Failed to load challenge memberships",
        details: error.message,
      });
    }

    return res.json({ data: data || [] });
  } catch (e) {
    console.error("[/tourist/challenge-memberships/mine] unexpected error:", e);
    return res.status(500).json({ error: "Server error loading challenge memberships" });
  }
});


/* ============================================================
   ✅ TOURISM ONBOARDING (JWT / NO SESSION)
============================================================ */
router.get("/onboarding/mine", requireAuth, async (req, res) => {
  try {
    const sb = req.supabase;
    const admin = supabaseAdmin();

    const { data, error } = await sb
      .schema("tourism_features")
      .from("tourism_onboarding")
      .select("*")
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.json({ onboarding: null });

    if (!isTourismOnboardingActive(data)) {
      await Promise.all([
        admin
          .schema("tourism_features")
          .from("activities_scheduled")
          .delete()
          .eq("onboarding_id", data.id),

        admin
          .schema("tourism_features")
          .from("trip_spending")
          .delete()
          .eq("trip_id", data.id),

        admin
          .schema("tourism_features")
          .from("trip_budgets")
          .delete()
          .eq("trip_id", data.id),
      ]);

      await admin
        .schema("tourism_features")
        .from("tourism_onboarding")
        .update({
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
        })
        .eq("id", data.id)
        .eq("user_id", req.user.id);

      return res.json({ onboarding: null });
    }

    return res.json({ onboarding: data });
  } catch (e) {
    return res.status(500).json({ error: e.message || String(e) });
  }
});

/* ============================================================
   ✅ STRICT COLUMN ROUTING: ACTIVITIES SCHEDULED
============================================================ */

const ACTIVITIES_COLUMNS = new Set([
  "selected_activities",
  "tips_activities",
  "chat_activities",
]);

function isValidActivitiesColumn(col) {
  return ACTIVITIES_COLUMNS.has(col);
}

function normalizeArray(value) {
  if (Array.isArray(value)) return value;
  if (value == null) return [];
  return [value];
}

async function ensureActivitiesScheduledRow(sb, { column = null, onboarding_id, user_id = null }) {
  let q = sb.schema("tourism_features").from("activities_scheduled").select("id").limit(1);
  const payload = {};

  if (column === "selected_activities") {
    if (!onboarding_id) throw new Error("onboarding_id required for selected_activities");
    q = q.eq("onboarding_id", onboarding_id);
    payload.onboarding_id = onboarding_id;
  } else if (column === "tips_activities" || column === "chat_activities") {
    if (!user_id) throw new Error(`user_id required for ${column}`);
    q = q.eq("user_id", user_id);
    payload.user_id = user_id;
  } else {
    throw new Error("Invalid activities column mapping");
  }

  const { data: existing, error: selErr } = await q.maybeSingle();
  if (selErr) throw selErr;
  if (existing?.id) return existing;

  const { data: created, error: insErr } = await sb
    .schema("tourism_features")
    .from("activities_scheduled")
    .insert(payload)
    .select("id")
    .single();

  if (insErr) throw insErr;
  return created;
}

// ✅ ENRICHED FETCH WITH PROVIDER PRICING LOOKUP
const normalizeActivityCountryScope = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

async function filterActivitiesForCountryScope(sb, activities, country) {
  const normalizedCountry = normalizeActivityCountryScope(country);
  const safeActivities = Array.isArray(activities) ? activities : [];
  if (!normalizedCountry || safeActivities.length === 0) return safeActivities;

  const unresolvedIds = [];
  const providerCountryById = new Map();

  safeActivities.forEach((activity) => {
    const activityId = activity?.id ?? activity?.activity_id ?? null;
    const directCountry = normalizeActivityCountryScope(
      activity?.country || activity?.destination_country || activity?.location_country
    );

    if (directCountry && activityId) {
      providerCountryById.set(String(activityId), directCountry);
      return;
    }

    if (!directCountry && activityId) {
      unresolvedIds.push(String(activityId));
    }
  });

  const lookupIds = Array.from(new Set(unresolvedIds));
  if (lookupIds.length) {
    const { data: providerRows, error: providerError } = await sb
      .schema("tourism_entities")
      .from("activitiesprovider_activities")
      .select("id, country")
      .in("id", lookupIds);

    if (providerError) throw providerError;

    (providerRows || []).forEach((row) => {
      providerCountryById.set(String(row.id), normalizeActivityCountryScope(row.country));
    });
  }

  return safeActivities.filter((activity) => {
    const directCountry = normalizeActivityCountryScope(
      activity?.country || activity?.destination_country || activity?.location_country
    );
    if (directCountry) return directCountry === normalizedCountry;

    const activityId = activity?.id ?? activity?.activity_id ?? null;
    if (!activityId) return false;
    return providerCountryById.get(String(activityId)) === normalizedCountry;
  });
}

async function fetchActivitiesColumn(sb, { column, onboarding_id, user_id = null, language = null, country = null }) {
  if (!isValidActivitiesColumn(column)) throw new Error(`Invalid column: ${column}`);
  let q = sb.schema("tourism_features").from("activities_scheduled").select(column).limit(1);

  if (column === "selected_activities") {
    if (!onboarding_id) return [];

    const { data: onboardingRow, error: onboardingError } = await sb
      .schema("tourism_features")
      .from("tourism_onboarding")
      .select("id, user_id, end_date, has_completed_onboarding")
      .eq("id", onboarding_id)
      .limit(1)
      .maybeSingle();

    if (onboardingError) throw onboardingError;
    if (!onboardingRow || (user_id && String(onboardingRow.user_id) !== String(user_id)) || !isTourismOnboardingActive(onboardingRow)) {
      return [];
    }

    q = q.eq("onboarding_id", onboarding_id);
  } else if (column === "tips_activities" || column === "chat_activities") {
    if (!user_id) return [];
    q = q.eq("user_id", user_id);
  } else {
    return [];
  }

  const { data, error } = await q.maybeSingle();
  if (error) throw error;
  
  let activities = data?.[column] || [];

  // ✅ DYNAMIC PRICING INJECTION
  if (column === "selected_activities" && activities.length > 0) {
     const activityIds = activities.map(a => a.id || a.activity_id).filter(Boolean);
     
     if (activityIds.length > 0) {
        const { data: providerData, error: providerErr } = await sb
           .schema("tourism_entities")
           .from("activitiesprovider_activities")
           .select("id, base_price")
           .in("id", activityIds);
           
        if (!providerErr && providerData && providerData.length > 0) {
           const priceMap = {};
           providerData.forEach(pa => priceMap[pa.id] = pa.base_price);
           
           activities = activities.map(a => ({
               ...a,
               base_price: priceMap[a.id || a.activity_id] || a.base_price || a.cost || 0
           }));
        }
     }
  }

  if ((column === "tips_activities" || column === "chat_activities") && country) {
    activities = await filterActivitiesForCountryScope(sb, activities, country);
  }

  return language ? localizeMyTripActivities(activities, language) : activities;
}

async function setActivitiesColumn(sb, { column, onboarding_id, user_id = null, value }) {
  if (!isValidActivitiesColumn(column)) throw new Error(`Invalid column: ${column}`);
  const row = await ensureActivitiesScheduledRow(sb, { column, onboarding_id, user_id });
  const arr = normalizeArray(value);

  const { data, error } = await sb
    .schema("tourism_features")
    .from("activities_scheduled")
    .update({ [column]: arr })
    .eq("id", row.id)
    .select(column)
    .single();

  if (error) throw error;
  return data?.[column] || [];
}

async function appendActivitiesColumn(sb, { column, onboarding_id, user_id = null, items }) {
  if (!isValidActivitiesColumn(column)) throw new Error(`Invalid column: ${column}`);
  const row = await ensureActivitiesScheduledRow(sb, { column, onboarding_id, user_id });

  const current = await fetchActivitiesColumn(sb, { column, onboarding_id, user_id });
  const add = normalizeArray(items);
  const next = [...(current || []), ...add];

  const { data, error } = await sb
    .schema("tourism_features")
    .from("activities_scheduled")
    .update({ [column]: next })
    .eq("id", row.id)
    .select(column)
    .single();

  if (error) throw error;
  return data?.[column] || [];
}

async function removeActivitiesColumnById(sb, { column, onboarding_id, user_id = null, ids }) {
  if (!isValidActivitiesColumn(column)) throw new Error(`Invalid column: ${column}`);
  const row = await ensureActivitiesScheduledRow(sb, { column, onboarding_id, user_id });

  const current = await fetchActivitiesColumn(sb, { column, onboarding_id, user_id });
  const idList = Array.isArray(ids) ? ids : [ids];
  const idSet = new Set(idList.filter(Boolean).map(String));

  const next = (current || []).filter((x) => {
    const xId = x?.id ?? x?.activity_id ?? x?.task_id ?? x?.place_id ?? null;
    if (!xId) return true;
    return !idSet.has(String(xId));
  });

  const { data, error } = await sb
    .schema("tourism_features")
    .from("activities_scheduled")
    .update({ [column]: next })
    .eq("id", row.id)
    .select(column)
    .single();

  if (error) throw error;
  return data?.[column] || [];
}

/* ============================================================
   SHARED ACTIVITIES (one row per group)
============================================================ */

async function ensureSharedActivitiesRow(sb, { group_id }) {
  if (!group_id) throw new Error("group_id is required");

  const { data: existing, error: selErr } = await sb
    .schema("tourism_features")
    .from("shared_activities")
    .select("id, group_id")
    .eq("group_id", group_id)
    .limit(1)
    .maybeSingle();

  if (selErr) throw selErr;
  if (existing?.id) return existing;

  const { data: created, error: insErr } = await sb
    .schema("tourism_features")
    .from("shared_activities")
    .insert({ group_id })
    .select("id, group_id")
    .single();

  if (insErr) throw insErr;
  return created;
}

async function fetchSharedActivities(sb, { group_id }) {
  if (!group_id) return [];
  const { data, error } = await sb
    .schema("tourism_features")
    .from("shared_activities")
    .select("shared_activities")
    .eq("group_id", group_id)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return Array.isArray(data?.shared_activities) ? data.shared_activities : [];
}

async function appendSharedActivities(sb, { group_id, items }) {
  if (!group_id) throw new Error("group_id is required");
  const row = await ensureSharedActivitiesRow(sb, { group_id });
  const current = await fetchSharedActivities(sb, { group_id });
  const add = normalizeArray(items);

  const existingDecisionIds = new Set(
    (current || [])
      .map((x) => x?.decision_id ?? null)
      .filter(Boolean)
      .map(String)
  );
  const existingIds = new Set(
    (current || [])
      .map((x) => x?.id ?? x?.activity_id ?? x?.task_id ?? x?.place_id ?? null)
      .filter(Boolean)
      .map(String)
  );

  const toAdd = add.filter((x) => {
    const d = x?.decision_id ? String(x.decision_id) : null;
    if (d && existingDecisionIds.has(d)) return false;
    const xid = x?.id ?? x?.activity_id ?? x?.task_id ?? x?.place_id ?? null;
    if (xid && existingIds.has(String(xid))) return false;
    return true;
  });

  const next = [...(current || []), ...toAdd];

  const { data, error } = await sb
    .schema("tourism_features")
    .from("shared_activities")
    .update({ shared_activities: next })
    .eq("id", row.id)
    .select("shared_activities")
    .single();

  if (error) throw error;
  return Array.isArray(data?.shared_activities) ? data.shared_activities : [];
}

async function removeSharedActivitiesById(sb, { group_id, ids }) {
  if (!group_id) throw new Error("group_id is required");
  const row = await ensureSharedActivitiesRow(sb, { group_id });
  const current = await fetchSharedActivities(sb, { group_id });
  const idList = Array.isArray(ids) ? ids : [ids];
  const idSet = new Set(idList.filter(Boolean).map(String));

  const next = (current || []).filter((x) => {
    const xId = x?.id ?? x?.activity_id ?? x?.task_id ?? x?.place_id ?? null;
    if (!xId) return true;
    return !idSet.has(String(xId));
  });

  const { data, error } = await sb
    .schema("tourism_features")
    .from("shared_activities")
    .update({ shared_activities: next })
    .eq("id", row.id)
    .select("shared_activities")
    .single();

  if (error) throw error;
  return Array.isArray(data?.shared_activities) ? data.shared_activities : [];
}

router.get("/activities-scheduled/selected", requireAuth, async (req, res) => {
  try {
    const sb = req.supabase;
    const { onboarding_id } = req.query;
    const activities = await fetchActivitiesColumn(sb, {
      column: "selected_activities",
      onboarding_id,
      language: req.requestLanguage,
    });
    return res.json({ activities });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

router.get("/activities-scheduled/tips", requireAuth, async (req, res) => {
  try {
    const sb = req.supabase;
    const user_id = req.user.id;
    const { country = null } = req.query || {};
    const activities = await fetchActivitiesColumn(sb, {
      column: "tips_activities",
      user_id,
      language: req.requestLanguage,
      country,
    });
    return res.json({ activities });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

router.get("/activities-scheduled/chat", requireAuth, async (req, res) => {
  try {
    const sb = req.supabase;
    const user_id = req.user.id;
    const { country = null } = req.query || {};
    const activities = await fetchActivitiesColumn(sb, {
      column: "chat_activities",
      user_id,
      language: req.requestLanguage,
      country,
    });
    return res.json({ activities });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

router.get("/activities-scheduled", requireAuth, async (req, res) => {
  try {
    const sb = req.supabase;
    const { column, onboarding_id, country = null } = req.query;
    const user_id = req.user.id; 

    if (!isValidActivitiesColumn(column)) {
      return res.status(400).json({ error: "Invalid column" });
    }

    const activities = await fetchActivitiesColumn(sb, {
      column,
      onboarding_id,
      user_id,
      language: req.requestLanguage,
      country,
    });
    return res.json({ column, activities });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

router.post("/activities-scheduled/append", requireAuth, async (req, res) => {
  try {
    const { column, onboarding_id = null, items } = req.body || {};
    const user_id = req.user.id;

    if (!isValidActivitiesColumn(column)) {
      return res.status(400).json({ error: "Invalid column" });
    }

    const rawItems = Array.isArray(items) ? items : (items ? [items] : []);
    const add = rawItems.map(enforceTimezoneToUTC);
    if (add.length === 0) return res.status(400).json({ error: "Missing items" });

    const admin = supabaseAdmin();

    if (column === "selected_activities" && onboarding_id) {
      const { data: onboardRow, error: oErr } = await admin
        .schema("tourism_features")
        .from("tourism_onboarding")
        .select("id,user_id")
        .eq("id", onboarding_id)
        .limit(1)
        .maybeSingle();

      if (oErr) return res.status(400).json({ error: oErr.message });
      if (String(onboardRow?.user_id) !== String(user_id)) {
        return res.status(403).json({ error: "Not allowed for this onboarding_id" });
      }
    }

    const activities = await appendActivitiesColumn(admin, {
      column,
      onboarding_id,
      user_id,
      items: add,
    });

    return res.json({ column, activities: localizeMyTripActivities(activities, req.requestLanguage) });
  } catch (e) {
    return res.status(400).json({ error: e.message || String(e) });
  }
});

router.post("/activities-scheduled/set", requireAuth, async (req, res) => {
  try {
    const sb = req.supabase;
    const { column, onboarding_id, value } = req.body || {};
    const user_id = req.user.id;

    if (!isValidActivitiesColumn(column)) {
      return res.status(400).json({ error: "Invalid column" });
    }

    const activities = await setActivitiesColumn(sb, {
      column,
      onboarding_id,
      user_id,
      value,
    });

    return res.json({ column, activities: localizeMyTripActivities(activities, req.requestLanguage) });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

router.post("/activities-scheduled/remove", requireAuth, async (req, res) => {
  try {
    const sb = req.supabase;
    const { column, onboarding_id, ids } = req.body || {};
    const user_id = req.user.id;

    if (!isValidActivitiesColumn(column)) {
      return res.status(400).json({ error: "Invalid column" });
    }

    const activities = await removeActivitiesColumnById(sb, {
      column,
      onboarding_id,
      user_id,
      ids,
    });

    return res.json({ column, activities: localizeMyTripActivities(activities, req.requestLanguage) });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

router.get("/shared-activities", requireAuth, async (req, res) => {
  try {
    const { group_id } = req.query || {};
    if (!group_id) return res.status(400).json({ error: "group_id is required" });

    const admin = supabaseAdmin();
    const { data: membership, error: membershipError } = await findGroupMembership(admin, {
      groupId: group_id,
      userId: req.user.id,
    });

    if (membershipError) return res.status(400).json({ error: membershipError.message });
    if (!membership?.user_id) return res.status(403).json({ error: "Not a member of this group" });

    const activities = await fetchSharedActivities(admin, { group_id });
    return res.json({ activities: localizeMyTripActivities(activities, req.requestLanguage) });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

router.post("/shared-activities/append", requireAuth, async (req, res) => {
  try {
    const { group_id, items } = req.body || {};
    const user_id = req.user.id;

    const rawItems = Array.isArray(items) ? items : (items ? [items] : []);
    const add = rawItems.map(enforceTimezoneToUTC);
    if (!group_id) return res.status(400).json({ error: "group_id is required" });
    if (add.length === 0) return res.status(400).json({ error: "Missing items" });

    const admin = supabaseAdmin();

    const { data: gm, error: gErr } = await admin
      .schema("tourism_features")
      .from("group_members")
      .select("user_id")
      .eq("group_id", group_id)
      .eq("user_id", user_id)
      .limit(1)
      .maybeSingle();

    if (gErr) return res.status(400).json({ error: gErr.message });
    if (!gm?.user_id) return res.status(403).json({ error: "Not a member of this group" });

    const activities = await appendSharedActivities(admin, { group_id, items: add });
    return res.json({ activities: localizeMyTripActivities(activities, req.requestLanguage) });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

router.post("/shared-activities/remove", requireAuth, async (req, res) => {
  try {
    const { group_id, ids } = req.body || {};
    const user_id = req.user.id;
    if (!group_id) return res.status(400).json({ error: "group_id is required" });

    const admin = supabaseAdmin();

    const { data: gm, error: gErr } = await admin
      .schema("tourism_features")
      .from("group_members")
      .select("user_id")
      .eq("group_id", group_id)
      .eq("user_id", user_id)
      .limit(1)
      .maybeSingle();

    if (gErr) return res.status(400).json({ error: gErr.message });
    if (!gm?.user_id) return res.status(403).json({ error: "Not a member of this group" });

    const activities = await removeSharedActivitiesById(admin, { group_id, ids });
    return res.json({ activities: localizeMyTripActivities(activities, req.requestLanguage) });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

/* -------------------------
   TRIPS, GROUPS & SPENDING
-------------------------- */
router.get("/trips", requireAuth, attachProfile, async (req, res) => {
  const sb = req.supabase;
  const { data, error } = await sb
    .schema("tourism_features")
    .from("trips")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ data });
});

router.post("/trips", requireAuth, attachProfile, async (req, res) => {
  const sb = req.supabase;
  const { data, error } = await sb
    .schema("tourism_features")
    .from("trips")
    .insert({ user_id: req.user.id, ...req.body })
    .select("*")
    .single();
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ data });
});

router.get("/trips/:tripId/overview", requireAuth, attachProfile, async (req, res) => {
  const sb = req.supabase;
  const tripId = req.params.tripId;
  const [tripR, accomR, tasksR, budgetR, notifsR] = await Promise.all([
    sb.schema("tourism_features").from("trips").select("*").eq("id", tripId).single(),
    sb
      .schema("tourism_features")
      .from("trip_accommodations")
      .select("*")
      .eq("trip_id", tripId)
      .limit(1)
      .maybeSingle(),
    sb.schema("tourism_features").from("trip_tasks").select("*").eq("trip_id", tripId),
    sb
      .schema("tourism_features")
      .from("trip_budgets")
      .select("*")
      .eq("trip_id", tripId)
      .maybeSingle(),
    sb
      .schema("tourism_features")
      .from("trip_notifications")
      .select("*")
      .eq("trip_id", tripId)
      .limit(50),
  ]);
  return res.json({
    data: {
      trip: tripR.data,
      accommodation: accomR.data,
      tasks: tasksR.data,
      budget: budgetR.data,
      notifications: notifsR.data,
    },
  });
});

// ✅ UPDATE TRIP BUDGET BY ONBOARDING ID
router.patch("/onboarding/:onboardingId/budget", requireAuth, async (req, res) => {
  const admin = supabaseAdmin(); 
  const onboardingId = req.params.onboardingId;
  const { spent, total, categories, currency } = req.body;

  const payload = { updated_at: new Date().toISOString() };
  if (spent !== undefined) payload.spent = Number(spent);
  if (total !== undefined) payload.total = Number(total);
  if (categories !== undefined) payload.categories = categories;
  if (currency !== undefined) payload.currency = currency;

  try {
    const { data, error } = await admin
      .schema("tourism_features")
      .from("trip_budgets")
      .upsert({
        trip_id: onboardingId, 
        ...payload
      }, { onConflict: 'trip_id' })
      .select()
      .single();

    if (error) throw error;
    return res.json({ data });
  } catch (err) {
    console.error("Budget Update Error:", err);
    return res.status(400).json({ error: err.message });
  }
});


// ✅ LOG A NEW EXPENSE TO trip_spending AND PULL BUDGET
router.post("/onboarding/:onboardingId/spending", requireAuth, async (req, res) => {
  const admin = supabaseAdmin(); 
  const onboardingId = req.params.onboardingId;
  const { amount, currency = "USD", category = "Activity", description, activity_id } = req.body;
  const normalizedCategory = normalizeTripSpendingCategory({ category, description });

  try {
    if (activity_id) {
       const { data: existing } = await admin
         .schema("tourism_features")
         .from("trip_spending")
         .select("id")
         .eq("trip_id", onboardingId)
         .eq("activity_id", String(activity_id))
         .maybeSingle();
         
       if (existing) {
         return res.json({ message: "Expense already logged for this activity", data: existing });
       }
    }

    const { data: spending, error: spendErr } = await admin
      .schema("tourism_features")
      .from("trip_spending")
      .insert({
        trip_id: onboardingId,
        user_id: req.user.id, 
        amount: Number(amount) || 0,
        currency,
        category: normalizedCategory,
        description,
        activity_id: activity_id ? String(activity_id) : null
      })
      .select()
      .single();

    if (spendErr) throw spendErr;

    const { data: onboarding } = await admin
      .schema("tourism_features")
      .from("tourism_onboarding")
      .select("budget")
      .eq("id", onboardingId)
      .maybeSingle();

    const { data: allSpending } = await admin
      .schema("tourism_features")
      .from("trip_spending")
      .select("*")
      .eq("trip_id", onboardingId);

    return res.json({ 
       success: true, 
        data: spending, 
        onboarding_budget: onboarding?.budget,
        categories: buildTripSpendingTally(allSpending || [])
    });
  } catch (err) {
    console.error("Spending Log Error:", err);
    return res.status(400).json({ error: err.message });
  }
});

// ✅ GET ALL SPENDING RECORDS FOR A TRIP
router.get("/onboarding/:onboardingId/spending", requireAuth, async (req, res) => {
  const sb = req.supabase;
  const onboardingId = req.params.onboardingId;
  const language = req.requestLanguage || getRequestedTourismLanguage(req);

  try {
    const { data: spending, error } = await sb
      .schema("tourism_features")
      .from("trip_spending")
      .select("*")
      .eq("trip_id", onboardingId)
      .order("spent_at", { ascending: false });

    if (error) throw error;

    const { data: onboardingData } = await sb
      .schema("tourism_features")
      .from("tourism_onboarding")
      .select("budget")
      .eq("id", onboardingId)
      .maybeSingle();

    const totalSpent = spending.reduce((sum, item) => sum + Number(item.amount), 0);
    const normalizedRows = (spending || []).map((item) => {
      const localizedItem = localizeTourismValueFields(item, language, ["description"]);
      return {
        ...localizedItem,
        category: normalizeTripSpendingCategory(item || {}),
      };
    });
    const categories = buildTripSpendingTally(spending || []);

    return res.json({ 
      data: normalizedRows, 
      total_spent: totalSpent,
      categories,
      onboarding_budget: onboardingData?.budget 
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});


router.get("/groups", requireAuth, attachProfile, async (req, res) => {
  const sb = req.supabase;
  const { data, error } = await sb
    .schema("tourism_features")
    .from("groups")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ data });
});

/* ============================================================
   ✅ GROUP DECISIONS
============================================================ */
router.post("/group-decisions/create", requireAuth, async (req, res) => {
  try {
    const { group_id, question, meta, decision_date } = req.body || {};

    if (!group_id) return res.status(400).json({ error: "group_id is required" });
    const encodeDecisionQuestion = (m) => {
      const title = String(m?.title || "").trim();
      const starts_at = String(m?.starts_at || "");
      const location = String(m?.location || "").trim();
      const notes = String(m?.notes || "").trim();
      const activity_id =
        m?.activity_id ||
        m?.activityId ||
        (m?.selectedActivityId && m.selectedActivityId !== "custom" ? m.selectedActivityId : "");

      return JSON.stringify({
        title,
        starts_at,
        location,
        notes,
        activity_id: activity_id ? String(activity_id) : "",
      });
    };

    const resolvedQuestion =
      (meta && typeof meta === "object" ? encodeDecisionQuestion(meta) : null) ||
      (typeof question === "string" ? question.trim() : "");

    if (!resolvedQuestion) {
      return res.status(400).json({ error: "question (or meta) is required" });
    }

    const admin = supabaseAdmin();
    const { data: membership, error: membershipError } = await findGroupMembership(admin, {
      groupId: group_id,
      userId: req.user.id,
    });

    if (membershipError) return res.status(400).json({ error: membershipError.message });
    if (!membership?.user_id) return res.status(403).json({ error: "Not a member of this group" });

    const baseInsert = {
      group_id,
      question: resolvedQuestion,
      status: "open",
      created_by: req.user.id,
    };

    const tryInsertDecision = async (withDate) => {
      const payload = withDate && decision_date ? { ...baseInsert, decision_date } : baseInsert;
      return admin
        .schema("tourism_features")
        .from("group_decisions")
        .insert(payload)
        .select("*")
        .single();
    };

    let decision;
    let dErr;
    try {
      const r1 = await tryInsertDecision(true);
      decision = r1.data;
      dErr = r1.error;
      if (dErr) throw dErr;
    } catch (e1) {
      const r2 = await tryInsertDecision(false);
      decision = r2.data;
      dErr = r2.error;
    }

    if (dErr) return res.status(400).json({ error: dErr.message, details: dErr });

    let options = [];

    const tryInsertOptions = async (mode) => {
      if (mode === "label") {
        return admin
          .schema("tourism_features")
          .from("group_decision_options")
          .insert([
            { decision_id: decision.id, label: "Yes" },
            { decision_id: decision.id, label: "No" },
          ])
          .select("*");
      }
      return admin
        .schema("tourism_features")
        .from("group_decision_options")
        .insert([
          { decision_id: decision.id, option_text: "Yes" },
          { decision_id: decision.id, option_text: "No" },
        ])
        .select("*");
    };

    try {
      const { data: optData, error: optErr } = await tryInsertOptions("label");
      if (optErr) throw optErr;
      options = optData || [];
    } catch (e1) {
      try {
        const { data: optData2, error: optErr2 } = await tryInsertOptions("option_text");
        if (optErr2) throw optErr2;
        options = optData2 || [];
      } catch (e2) {
        console.warn("[/tourist/group-decisions/create] failed to insert decision options:", e2?.message || e2);
      }
    }

    return res.json({ decision, options });
  } catch (e) {
    console.error("[/tourist/group-decisions/create] error:", e);
    return res.status(500).json({ error: "Server error creating group decision" });
  }
});

/* ============================================================
   ✅ GROUP CHALLENGES
============================================================ */
router.get("/group-challenges", requireAuth, attachProfile, async (req, res) => {
  try {
    const sb = req.supabase;
    const { group_id } = req.query || {};
    if (!group_id) return res.status(400).json({ error: "group_id is required" });

    const admin = supabaseAdmin();
    const { data: gm, error: gmErr } = await admin
      .schema("tourism_features")
      .from("group_members")
      .select("user_id")
      .eq("group_id", group_id)
      .eq("user_id", req.user.id)
      .limit(1)
      .maybeSingle();

    if (gmErr) return res.status(400).json({ error: gmErr.message });
    if (!gm?.user_id) return res.status(403).json({ error: "Not a member of this group" });

    const { data, error } = await sb
      .schema("tourism_features")
      .from("group_challenges")
      .select("*")
      .eq("group_id", group_id)
      .order("created_at", { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ data: data || [] });
  } catch (e) {
    console.error("[/tourist/group-challenges] error:", e);
    return res.status(500).json({ error: e.message || String(e) });
  }
});

router.post("/group-challenges", requireAuth, attachProfile, async (req, res) => {
  try {
    const sb = req.supabase;
    const {
      group_id,
      title,
      description,
      details,
      reward,
      prize,
      audience = "Group Members Only",
      status = "Draft",
      duration_hours = 24,
      country,
      image,
      start_date,
      end_date,
      gps_latitude,
      gps_longitude,
      tasks = [],
      prize_collection_instructions
    } = req.body || {};

    if (!group_id) return res.status(400).json({ error: "group_id is required" });
    if (!title || !String(title).trim()) return res.status(400).json({ error: "title is required" });

    const admin = supabaseAdmin();
    const { data: gm, error: gmErr } = await admin
      .schema("tourism_features")
      .from("group_members")
      .select("user_id")
      .eq("group_id", group_id)
      .eq("user_id", req.user.id)
      .limit(1)
      .maybeSingle();

    if (gmErr) return res.status(400).json({ error: gmErr.message });
    if (!gm?.user_id) return res.status(403).json({ error: "Not a member of this group" });

    const finalDescription = String(description || details || title).trim();
    const finalDetails = details || description || null;
    const finalPrize = prize || reward || null;

    const { data, error } = await sb
      .schema("tourism_features")
      .from("group_challenges")
      .insert({
        group_id,
        title: String(title).trim(),
        description: finalDescription,
        details: finalDetails,
        reward: finalPrize,
        prize: finalPrize,
        audience,
        status,
        duration_hours,
        created_by: req.user.id,
        country: country || null,
        image: image || null,
        start_date: start_date || null,
        end_date: end_date || null,
        gps_latitude: gps_latitude || null,
        gps_longitude: gps_longitude || null,
        tasks: Array.isArray(tasks) ? tasks : [],
        prize_collection_instructions: prize_collection_instructions || null
      })
      .select("*")
      .single();

    if (error) return res.status(400).json({ error: error.message, details: error });
    return res.json({ data });
  } catch (e) {
    console.error("[POST /tourist/group-challenges] error:", e);
    return res.status(500).json({ error: e.message || String(e) });
  }
});

router.post("/group-challenges/:id/join", requireAuth, async (req, res) => {
  const sb = req.supabase; 
  const admin = supabaseAdmin();

  const userId = req.user?.id;
  const challengeId = req.params.id;

  try {
    const { data: ch, error: chErr } = await admin
      .schema("tourism_features")
      .from("group_challenges")
      .select("id, group_id, duration_hours, status")
      .eq("id", challengeId)
      .maybeSingle();

    if (chErr) return res.status(400).json({ error: chErr.message });
    if (!ch) return res.status(404).json({ error: "Challenge not found" });

    const status = String(ch.status || "").toLowerCase();
    if (status !== "active" && status !== "live") {
      return res.status(400).json({ error: "Challenge is not live" });
    }

    const { data: gm, error: gmErr } = await admin
      .schema("tourism_features")
      .from("group_members")
      .select("user_id") 
      .eq("group_id", ch.group_id)
      .eq("user_id", userId)
      .maybeSingle();

    if (gmErr) return res.status(400).json({ error: gmErr.message });
    if (!gm) return res.status(403).json({ error: "Not a member of this group" });

    const dur = Number(ch.duration_hours);
    const hours = Number.isFinite(dur) && dur > 0 ? dur : 24;
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

    const { data: membership, error: insErr } = await sb
      .schema("tourism_features")
      .from("group_challenge_memberships")
      .upsert(
        {
          group_challenge_id: challengeId,
          user_id: userId,
          joined_at: new Date().toISOString(),
          status: "joined",
          expires_at: expiresAt,
          progress: "0%",
          tasks_progress: {} 
        },
        { onConflict: "group_challenge_id,user_id" }
      )
      .select("*")
      .maybeSingle();

    if (insErr) return res.status(400).json({ error: insErr.message });

    return res.json({ ok: true, membership });
  } catch (e) {
    console.error("Join group challenge failed:", e);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/group-challenges/:id/leave", requireAuth, async (req, res) => {
  const sb = req.supabase;
  const userId = req.user?.id;
  const challengeId = req.params.id;

  try {
    const { error } = await sb
      .schema("tourism_features")
      .from("group_challenge_memberships")
      .delete()
      .eq("group_challenge_id", challengeId)
      .eq("user_id", userId);

    if (error) return res.status(400).json({ error: error.message });

    return res.json({ ok: true, left: true, challenge_id: challengeId });
  } catch (e) {
    console.error("Leave group challenge failed:", e);
    return res.status(500).json({ error: "Server error" });
  }
});


router.get("/group-challenges/:id/tasks-progress", requireAuth, async (req, res) => {
  const sb = req.supabase;
  const challengeId = req.params.id;

  try {
    const { data: challenge, error: cErr } = await sb
      .schema("tourism_features")
      .from("group_challenges")
      .select("tasks")
      .eq("id", challengeId)
      .single();
    if (cErr) return res.status(400).json({ error: cErr.message });

    const tasks = Array.isArray(challenge?.tasks) ? challenge.tasks : [];
    if (tasks.length === 0) return res.json({ data: [] });

    const { data: membership } = await sb
      .schema("tourism_features")
      .from("group_challenge_memberships")
      .select("tasks_progress") 
      .eq("group_challenge_id", challengeId)
      .eq("user_id", req.user.id)
      .maybeSingle();

    const passes = membership?.tasks_progress || {};

    const merged = tasks.map((task) => {
      const tId = String(task.id || task.title);
      return { ...task, pass: passes[tId] || { status: "pending" } };
    });

    return res.json({ data: merged });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

router.post("/group-challenges/:id/tasks/:taskId/pass/1", requireAuth, async (req, res) => {
  const sb = req.supabase;
  const admin = supabaseAdmin();
  const challengeId = req.params.id;
  const taskId = decodeURIComponent(req.params.taskId);
  const { lat, lng } = req.body;

  try {
    const { data: membership, error: memErr } = await sb
      .schema("tourism_features")
      .from("group_challenge_memberships")
      .select("group_challenge_id, user_id, tasks_progress, status")
      .eq("group_challenge_id", challengeId)
      .eq("user_id", req.user.id)
      .maybeSingle();

    if (memErr || !membership) {
      return res.status(400).json({ 
        error: "Could not find your active membership for this challenge. Try leaving and re-joining!" 
      });
    }

    const passes = membership.tasks_progress || {};
    
    if (passes[taskId]?.status === "completed") {
      return res.json({ data: passes[taskId], message: "Task already completed." });
    }

    const { data: challenge, error: cErr } = await sb
      .schema("tourism_features")
      .from("group_challenges")
      .select("tasks, gps_latitude, gps_longitude, prize")
      .eq("id", challengeId)
      .single();

    if (cErr || !challenge) return res.status(404).json({ error: "Challenge not found" });

    const tasks = Array.isArray(challenge.tasks) ? challenge.tasks : [];
    const taskDef = tasks.find(t => String(t.id || t.title) === String(taskId));
    if (!taskDef) return res.status(404).json({ error: "Task not found" });

    const taskTargetLat = parseFloat(taskDef.target_lat);
    const taskTargetLng = parseFloat(taskDef.target_lng);
    const rootLat = parseFloat(challenge.gps_latitude);
    const rootLng = parseFloat(challenge.gps_longitude);

    let targetLat = null;
    let targetLng = null;

    if (!isNaN(taskTargetLat) && !isNaN(taskTargetLng)) {
      targetLat = taskTargetLat;
      targetLng = taskTargetLng;
    } else if (!isNaN(rootLat) && !isNaN(rootLng)) {
      targetLat = rootLat;
      targetLng = rootLng;
    }

    if (targetLat !== null && targetLng !== null) {
      if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
        return res.status(400).json({ error: "Valid GPS coordinates are required." });
      }

      const distance = getDistanceInMeters(lat, lng, targetLat, targetLng);
      const MAX_DISTANCE_METERS = 200; 

      if (distance > MAX_DISTANCE_METERS) {
        return res.status(400).json({ 
          error: `You are too far away! Get closer. (Distance: ${Math.round(distance)}m)` 
        });
      } 
    }

    const taskPass = passes[taskId] || {};
    taskPass.status = "completed";
    taskPass.completed_at = new Date().toISOString();
    taskPass.gps_lat = lat;
    taskPass.gps_lng = lng;
    passes[taskId] = taskPass;

    const allTaskIds = tasks.map(t => String(t.id || t.title));
    const completedTaskIds = Object.keys(passes).filter(k => passes[k].status === "completed");
    const isComplete = allTaskIds.length > 0 && allTaskIds.every(id => completedTaskIds.includes(id));
    
    const newStatus = isComplete ? "completed" : (membership.status || "joined");

    const { error: updateErr } = await admin
      .schema("tourism_features")
      .from("group_challenge_memberships")
      .update({ tasks_progress: passes, status: newStatus })
      .eq("group_challenge_id", challengeId)
      .eq("user_id", req.user.id);

    if (updateErr) throw updateErr;

    try {
      const taskPoints = Number(taskDef.points_assigned) || 0;
      if (taskPoints > 0) {
        await admin.schema("tourism_features").from("points_ledger").insert({
          user_id: req.user.id,
          group_challenge_id: challengeId,
          task_id: taskId,
          points_awarded: taskPoints,
          reason: `Completed task: ${taskDef.title || taskId}`,
        });
      }

      if (isComplete) {
        const { data: existingWin } = await admin.schema("tourism_features")
          .from("challenge_winners")
          .select("id")
          .eq("challenge_id", challengeId)
          .eq("user_id", req.user.id)
          .maybeSingle();

        if (!existingWin) {
          const { count } = await admin.schema("tourism_features")
            .from("challenge_winners")
            .select("*", { count: "exact", head: true })
            .eq("challenge_id", challengeId);

          const position = (count || 0) + 1;
          await admin.schema("tourism_features").from("challenge_winners").insert({
            challenge_id: challengeId,
            user_id: req.user.id,
            position: position,
            prize_awarded: position === 1 ? challenge.prize : null
          });
        }
      }
    } catch(err) {
      console.error("Points/Winner logging error:", err);
    }

    return res.json({ data: taskPass });
  } catch (e) {
    console.error("GPS Pass Error:", e);
    return res.status(500).json({ error: "Server error verifying location." });
  }
});

router.get("/group-challenges/:id/leaderboard", requireAuth, async (req, res) => {
  try {
    const challengeId = req.params.id;
    const admin = supabaseAdmin();

    const { data: rows, error: lbErr } = await admin
      .schema("tourism_features")
      .from("v_group_challenge_leaderboard")
      .select("*")
      .eq("group_challenge_id", challengeId)
      .order("rank", { ascending: true });

    if (lbErr) throw lbErr;

    const leaderboard = rows || [];
    const userIds = [...new Set(leaderboard.map((r) => r.user_id).filter(Boolean))];

    const { data: winnersData } = await admin.schema("tourism_features")
       .from("challenge_winners")
       .select("user_id, position")
       .eq("challenge_id", challengeId);
    
    const winnersMap = {};
    (winnersData || []).forEach(w => {
       winnersMap[w.user_id] = w.position;
    });

    let profilesByUserId = {};
    if (userIds.length > 0) {
      const { data: profData } = await admin
        .schema("public")
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", userIds);

      if (profData) {
        profData.forEach(p => {
          profilesByUserId[p.id] = {
            user_id: p.id,
            username: p.username || null,
            display_name: p.display_name || null,
            avatar_url: p.avatar_url || null,
          };
        });
      }
    }

    const enriched = leaderboard.map(r => ({
      ...r,
      winner_position: winnersMap[r.user_id] || null,
      profile: profilesByUserId[r.user_id] || null,
      is_me: r.user_id === req.user.id
    }));

    const meRow = enriched.find(r => r.is_me) || null;

    return res.json({ data: enriched, me: meRow });

  } catch (e) {
    console.error("Group challenge leaderboard error:", e);
    return res.status(500).json({ error: "Server error generating leaderboard" });
  }
});


/* ============================================================
   ✅ REVIEW TEMPLATES (Form Builders)
============================================================ */

router.post("/entity_review_templates", requireAuth, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const { questions, activityId } = req.body;
    const entityId = req.user.id; 
    const normalizedActivityId = String(activityId || "").trim() || null;

    if (!normalizedActivityId) {
      return res.status(400).json({ error: "activityId is required for activity review templates" });
    }

    let existingQuery = admin
      .schema("tourism_entities")
      .from("entity_review_templates")
      .select("id")
      .eq("entity_id", entityId)
      .eq("activities_id", normalizedActivityId);

    const { data: existing } = await existingQuery.maybeSingle();

    let queryResult;

    if (existing) {
      queryResult = await admin
        .schema("tourism_entities")
        .from("entity_review_templates")
        .update({
          questions: Array.isArray(questions) ? questions : [],
          activities_id: normalizedActivityId,
          updated_at: new Date().toISOString()
        })
        .eq("entity_id", entityId)
        .eq("activities_id", normalizedActivityId)
        .select()
        .single();
    } else {
      queryResult = await admin
        .schema("tourism_entities")
        .from("entity_review_templates")
        .insert({
          entity_id: entityId,
          activities_id: normalizedActivityId,
          questions: Array.isArray(questions) ? questions : []
        })
        .select()
        .single();
    }

    if (queryResult.error) throw queryResult.error;
    
    return res.json({ success: true, data: queryResult.data });
  } catch (e) {
    console.error("[POST /entity_review_templates] Error:", e);
    return res.status(400).json({ error: e.message });
  }
});

// For Activity Reviews
router.get("/entity_review_templates/activity/:activityId", requireAuth, async (req, res) => {
  try {
    const admin = supabaseAdmin(); 
    const { activityId } = req.params;
    const language = req.requestLanguage || getRequestedTourismLanguage(req);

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
    
    return res.json({
      data: {
        ...(data || {}),
        questions: localizeTourismQuestions(language, data?.questions || []),
      },
    });
  } catch (e) {
    console.error("[GET /entity_review_templates/activity] Error:", e);
    return res.status(400).json({ error: e.message });
  }
});

// ✅ NEW DEDICATED ACCOMMODATION REVIEW TEMPLATES ROUTE
router.get("/accommodation_review_templates/:stayId", requireAuth, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const { stayId } = req.params;
    const language = req.requestLanguage || getRequestedTourismLanguage(req);
    let resolvedEntityId = String(stayId || "").trim();
    let data = null;
    let error = null;

    if (resolvedEntityId) {
      const templateResult = await admin
        .schema("tourism_entities")
        .from("accommodation_review_templates")
        .select("questions")
        .eq("entity_id", resolvedEntityId)
        .maybeSingle();

      data = templateResult.data;
      error = templateResult.error;
      if (error && error.code !== "PGRST116") throw error;
    }

    if (!data && resolvedEntityId) {
      const { data: listingRow, error: listingErr } = await admin
        .schema("tourism_entities")
        .from("accommodationprovider_listings")
        .select("entity_id")
        .eq("id", resolvedEntityId)
        .maybeSingle();

      if (listingErr && listingErr.code !== "PGRST116") throw listingErr;

      const listingEntityId = String(listingRow?.entity_id || "").trim();
      if (listingEntityId) {
        resolvedEntityId = listingEntityId;
        const templateResult = await admin
          .schema("tourism_entities")
          .from("accommodation_review_templates")
          .select("questions")
          .eq("entity_id", resolvedEntityId)
          .maybeSingle();

        data = templateResult.data;
        error = templateResult.error;
        if (error && error.code !== "PGRST116") throw error;
      }
    }
    
    return res.json({
      data: {
        ...(data || {}),
        questions: localizeTourismQuestions(language, data?.questions || []),
      },
    });
  } catch (e) {
    console.error("[GET /accommodation_review_templates] Error:", e);
    return res.status(400).json({ error: e.message });
  }
});

router.post("/accommodation_review_templates", requireAuth, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const entityId = req.user.id;
    const { questions } = req.body || {};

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
          updated_at: new Date().toISOString()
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
          questions: Array.isArray(questions) ? questions : []
        })
        .select()
        .single();
    }

    if (queryResult.error) throw queryResult.error;

    return res.json({ success: true, data: queryResult.data });
  } catch (e) {
    console.error("[POST /accommodation_review_templates] Error:", e);
    return res.status(400).json({ error: e.message });
  }
});

router.get("/reviews/activity/mine", requireAuth, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const language = req.requestLanguage || getRequestedTourismLanguage(req);
    const { data, error } = await admin
      .schema("tourism_entities")
      .from("activitiesprovider_reviews")
      .select("*")
      .eq("user_id", req.user.id)
      .order("id", { ascending: false });

    if (error) throw error;
    return res.json({ data: data || [] });
  } catch (e) {
    console.error("[GET /reviews/activity/mine] Error:", e);
    return res
      .status(400)
      .json({ error: e.message || getTourismRouteText(req.requestLanguage, "internalServerError") });
  }
});

router.post("/reviews/activity", requireAuth, attachProfile, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const language = req.requestLanguage || getRequestedTourismLanguage(req);
    const {
      activity_id,
      activities_id,
      entity_id,
      reviewer_name,
      user_id,
      rating = null,
      review_text = null,
      yesno_response = null,
      answers = {},
    } = req.body || {};

    const normalizedActivityId = String(activity_id || activities_id || "").trim();
    if (!normalizedActivityId) {
      return res.status(400).json({ error: getTourismRouteText(language, "activityIdRequired") });
    }

    let resolvedEntityId = entity_id || null;
    if (!resolvedEntityId) {
      const { data: activityRow, error: activityErr } = await admin
        .schema("tourism_entities")
        .from("activitiesprovider_activities")
        .select("entity_id")
        .eq("id", normalizedActivityId)
        .maybeSingle();

      if (activityErr && activityErr.code !== "PGRST116") throw activityErr;
      resolvedEntityId = activityRow?.entity_id || null;
    }

    const payload = Object.fromEntries(
      Object.entries({
        activities_id: normalizedActivityId,
        entity_id: resolvedEntityId,
        user_id: user_id || req.user.id,
        reviewer_name:
          reviewer_name ||
          req.profile?.display_name ||
          req.profile?.username ||
          req.user.email ||
          getTourismRouteText(language, "guest"),
        rating: rating === "" || rating == null ? undefined : Number(rating),
        review_text: review_text || null,
        yesno_response: typeof yesno_response === "boolean" ? yesno_response : undefined,
        answers: answers && typeof answers === "object" ? answers : undefined,
      }).filter(([, value]) => value !== undefined && value !== null && value !== "")
    );

    let existing = null;
    if (payload.user_id) {
      const { data: existingRow, error: existingErr } = await admin
        .schema("tourism_entities")
        .from("activitiesprovider_reviews")
        .select("id")
        .eq("activities_id", normalizedActivityId)
        .eq("user_id", payload.user_id)
        .maybeSingle();

      if (existingErr && existingErr.code !== "PGRST116") throw existingErr;
      existing = existingRow;
    }

    let result;
    if (existing?.id) {
      result = await admin
        .schema("tourism_entities")
        .from("activitiesprovider_reviews")
        .update(payload)
        .eq("id", existing.id)
        .select("*")
        .single();
    } else {
      result = await admin
        .schema("tourism_entities")
        .from("activitiesprovider_reviews")
        .insert(payload)
        .select("*")
        .single();
    }

    if (result.error) throw result.error;
    return res.json({ success: true, data: result.data });
  } catch (e) {
    console.error("[POST /reviews/activity] Error:", e);
    return res
      .status(400)
      .json({ error: e.message || getTourismRouteText(req.requestLanguage, "failedToSaveActivityReview") });
  }
});

router.post("/reviews/accommodation", requireAuth, attachProfile, async (req, res) => {
  try {
    const admin = supabaseAdmin();
    const language = req.requestLanguage || getRequestedTourismLanguage(req);
    const {
      entity_id,
      stay_listing_id,
      reviewer_name,
      user_id,
      rating = null,
      review_text = null,
      yesno_response = null,
      answers = {},
    } = req.body || {};

    let normalizedEntityId = String(entity_id || "").trim();
    const normalizedStayListingId = String(stay_listing_id || "").trim();

    if (!normalizedEntityId && normalizedStayListingId) {
      const { data: listingRow, error: listingErr } = await admin
        .schema("tourism_entities")
        .from("accommodationprovider_listings")
        .select("entity_id")
        .eq("id", normalizedStayListingId)
        .maybeSingle();

      if (listingErr && listingErr.code !== "PGRST116") throw listingErr;
      normalizedEntityId = String(listingRow?.entity_id || "").trim();
    }

    if (!normalizedEntityId) {
      return res.status(400).json({ error: getTourismRouteText(language, "entityIdRequired") });
    }

    const payload = Object.fromEntries(
      Object.entries({
        entity_id: normalizedEntityId,
        user_id: user_id || req.user.id,
        reviewer_name:
          reviewer_name ||
          req.profile?.display_name ||
          req.profile?.username ||
          req.user.email ||
          getTourismRouteText(language, "guest"),
        rating: rating === "" || rating == null ? undefined : Number(rating),
        review_text: review_text || null,
        yesno_response: typeof yesno_response === "boolean" ? yesno_response : undefined,
        answers: answers && typeof answers === "object" ? answers : undefined,
      }).filter(([, value]) => value !== undefined && value !== null && value !== "")
    );

    let existing = null;
    if (payload.user_id) {
      const { data: existingRow, error: existingErr } = await admin
        .schema("tourism_entities")
        .from("accommodationprovider_reviews")
        .select("id")
        .eq("entity_id", normalizedEntityId)
        .eq("user_id", payload.user_id)
        .maybeSingle();

      if (existingErr && existingErr.code !== "PGRST116") throw existingErr;
      existing = existingRow;
    }

    let result;
    if (existing?.id) {
      result = await admin
        .schema("tourism_entities")
        .from("accommodationprovider_reviews")
        .update(payload)
        .eq("id", existing.id)
        .select("*")
        .single();
    } else {
      result = await admin
        .schema("tourism_entities")
        .from("accommodationprovider_reviews")
        .insert(payload)
        .select("*")
        .single();
    }

    if (result.error) throw result.error;
    return res.json({ success: true, data: result.data });
  } catch (e) {
    console.error("[POST /reviews/accommodation] Error:", e);
    return res
      .status(400)
      .json({ error: e.message || getTourismRouteText(req.requestLanguage, "failedToSaveAccommodationReview") });
  }
});

export default router;
