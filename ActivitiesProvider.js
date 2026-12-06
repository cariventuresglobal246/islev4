// src/ActivitiesProvider.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { BarChart3, CalendarDays, ClipboardList, Compass, Lightbulb, MessageSquareQuote, ScrollText, Star, TentTree } from "lucide-react";

const T = {
  surface: "var(--theme-surface)",
  surfaceStrong: "var(--theme-surface-strong)",
  text: "var(--theme-text)",
  textMuted: "var(--theme-text-muted)",
  border: "var(--theme-border)",
  accent: "var(--theme-accent)",
  accentSoft: "var(--theme-accent-soft)",
  shadow: "var(--theme-shadow)",
};

const AI_REFRESH_TABS = new Set(["Analytics", "Advice (AI)"]);

const getAverageRating = (rows, ratingKeys) => {
  const values = rows
    .map((row) => {
      for (const key of ratingKeys) {
        const numeric = Number(row?.[key]);
        if (Number.isFinite(numeric) && numeric > 0) return numeric;
      }
      return null;
    })
    .filter((value) => value !== null);

  if (values.length === 0) return null;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1));
};

const getMostFrequentLabel = (labels, fallback = "N/A") => {
  const counts = new Map();

  labels
    .map((label) => String(label || "").trim())
    .filter(Boolean)
    .forEach((label) => counts.set(label, (counts.get(label) || 0) + 1));

  if (counts.size === 0) return fallback;

  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
};

const normalizeAiRows = (rows, fallbackPrefix) =>
  Array.isArray(rows)
    ? rows
        .map((row, index) => {
          const title = String(row?.title || `${fallbackPrefix} ${index + 1}`).trim();
          const text = String(row?.text || row?.body || "").trim();
          if (!text) return null;
          return { id: row?.id || `${fallbackPrefix.toLowerCase().replace(/\s+/g, "-")}-${index + 1}`, title, text };
        })
        .filter(Boolean)
    : [];

const InputGroup = ({ label, children }) => (
  <div style={{ marginBottom: 10, flex: 1, minWidth: "200px" }}>
    <label
      style={{
        color: "var(--theme-text-muted)",
        fontSize: 12,
        display: "block",
        marginBottom: 4,
      }}
    >
      {label}
    </label>
    {children}
  </div>
);

const Table = ({ S, columns, rows }) => (
  <table style={S.table}>
    <thead>
      <tr>{columns.map((c) => <th key={c} style={S.th}>{c}</th>)}</tr>
    </thead>
    <tbody>
      {rows.length === 0 ? (
        <tr>
          <td colSpan={columns.length} style={{ ...S.td, textAlign: "center" }}>
            No Data
          </td>
        </tr>
      ) : (
        rows.map((r, i) => (
          <tr key={r.id || i}>
            {columns.map((c) => <td key={c} style={S.td}>{r[c] ?? "—"}</td>)}
          </tr>
        ))
      )}
    </tbody>
  </table>
);

const CardTitle = ({ icon: Icon, label, S }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
    <div style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${T.border}`, background: T.accentSoft, color: T.accent, display: "grid", placeItems: "center", flexShrink: 0 }}>
      <Icon size={16} />
    </div>
    <h2 style={{ ...S.h2, margin: 0 }}>{label}</h2>
  </div>
);

const StatCard = ({ S, icon: Icon, title, value }) => (
  <div style={S.card}>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ width: 28, height: 28, borderRadius: 10, border: `1px solid ${T.border}`, background: T.accentSoft, color: T.accent, display: "grid", placeItems: "center" }}>
        {Icon ? <Icon size={14} /> : null}
      </div>
      <div style={S.muted}>{title}</div>
    </div>
    <div style={{ fontSize: 20, fontWeight: 1000, marginTop: 10 }}>{value}</div>
  </div>
);

export default function ActivitiesProvider({ fetchAPI, user, activeTab, S }) {
  const entityId = user?.entityProfileId || user?.entity_id || user?.id || null;
  const visibleChallengeOwnerIds = useMemo(
    () =>
      new Set(
        [user?.linked_entity_id, user?.entity_id, user?.entityProfileId, user?.id]
          .map((value) => String(value || "").trim())
          .filter(Boolean)
      ),
    [user?.linked_entity_id, user?.entity_id, user?.entityProfileId, user?.id]
  );
  const [bookings, setBookings] = useState([]);
  const [activities, setActivities] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [advice, setAdvice] = useState([]);
  const [challenges, setChallenges] = useState([]);
  const [aiInsightsLoading, setAiInsightsLoading] = useState(false);
  const [aiInsightsError, setAiInsightsError] = useState("");

  const [reviewQuestions, setReviewQuestions] = useState([]);
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newQuestionType, setNewQuestionType] = useState("yes_no");
  const [selectedReviewActivityId, setSelectedReviewActivityId] = useState("");

  const initialActivityState = {
    title: "",
    category: "Tours",
    short_description: "",
    duration_text: "2 hours",
    duration_minutes: 120,
    base_price: 0,
    price_currency: "USD",
    max_participants: 10,
    min_participants: 1,
    difficulty: "All levels",
    min_age: 0,
    max_age: 99,
    start_time: "09:00",
    end_time: "11:00",
    meeting_point_text: "Bridgetown Port",
    meeting_point_address: "",
    meeting_point_google_maps_url: "",
    pickup_available: false,
    instant_confirmation: true,
    waiver_required: true,
    cancellation_policy: "Standard",
    what_to_bring: "",
    highlights: "",
    included_items: "",
    not_included_items: "",
    contact_phone: "",
    contact_email: "",
    cover_image_url: "",
    gallery_image_urls: "",
    active: true,
  };

  const [newActivity, setNewActivity] = useState(initialActivityState);

  const [calendarFilter, setCalendarFilter] = useState("All");

  const initialChallengeState = {
    title: "",
    status: "Draft",
    country: "Barbados",
    details: "",
    image: "",
    prize: "",
    prize_collection_instructions: "",
    start_date: "",
    end_date: "",
    competitor_type: "for all",
    traveler_type: "tourist",
    tasks: [],
    qr_payload: "",
  };

  const [newChal, setNewChal] = useState(initialChallengeState);
  const [taskApproverDrafts, setTaskApproverDrafts] = useState({});

  const chalQrWrapRef = useRef(null);
  const taskQrWrapRefs = useRef({});
  const latestAiInsightsSignatureRef = useRef("");

  const getDefaultChallengeQrPayload = () => {
    const base = typeof window !== "undefined" ? window.location.origin : "https://isleai.pages.dev";
    const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    return `${base}/challenge/${id}`;
  };

  const getDefaultTaskQrPayload = (taskId, idx) => {
    const base = typeof window !== "undefined" ? window.location.origin : "https://isleai.pages.dev";
    const safeTaskId = String(taskId || "").trim() || `task-${idx + 1}`;
    const challengePart =
      String(newChal.qr_payload || "").trim() ||
      String(newChal.title || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") ||
      (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
    return `${base}/challenge/${challengePart}/task/${safeTaskId}`;
  };

  const downloadChallengeQrSvg = () => {
    try {
      const wrap = chalQrWrapRef.current;
      const svg = wrap ? wrap.querySelector("svg") : null;
      if (!svg) return;

      const serializer = new XMLSerializer();
      const source = serializer.serializeToString(svg);
      const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = `challenge-qr-${(newChal.title || "draft").replace(/\s+/g, "-").toLowerCase()}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // no-op
    }
  };

  const copyChallengeQrPayload = async () => {
    const v = String(newChal.qr_payload || "").trim();
    if (!v) return;
    try {
      await navigator.clipboard.writeText(v);
    } catch {
      // no-op
    }
  };

  const downloadTaskQrSvg = (idx) => {
    try {
      const wrap = taskQrWrapRefs.current?.[idx];
      const svg = wrap ? wrap.querySelector("svg") : null;
      if (!svg) return;

      const serializer = new XMLSerializer();
      const source = serializer.serializeToString(svg);
      const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);

      const task = newChal.tasks?.[idx] || {};
      const safeName = String(task.title || task.id || `task-${idx + 1}`)
        .trim()
        .replace(/\s+/g, "-")
        .toLowerCase();

      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeName || `task-${idx + 1}`}-qr.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // no-op
    }
  };

  const copyTaskQrPayload = async (idx) => {
    const v = String(newChal.tasks?.[idx]?.qr_payload || "").trim();
    if (!v) return;
    try {
      await navigator.clipboard.writeText(v);
    } catch {
      // no-op
    }
  };

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      const [bk, act, rev, adv, chal] = await Promise.all([
        fetchAPI("/activitiesprovider_bookings"),
        fetchAPI("/activitiesprovider_activities"),
        fetchAPI("/activitiesprovider_reviews"),
        fetchAPI("/entity_ai_advice?category=activities"),
        fetchAPI("/entity_challenges"),
      ]);
      if (bk) setBookings(bk);
      if (act) setActivities(act);
      if (rev) setReviews(rev);
      if (adv) setAdvice(normalizeAiRows(adv, "Advice"));
      if (chal) setChallenges(chal);
    };
    load();
  }, [fetchAPI, user]);

  useEffect(() => {
    latestAiInsightsSignatureRef.current = "";
    setAiInsightsError("");
  }, [entityId]);

  const activityById = useMemo(() => {
    const map = new Map();
    activities.forEach((a) => {
      if (a?.id) map.set(a.id, a);
    });
    return map;
  }, [activities]);

  const bookingRows = useMemo(() => {
    return bookings.map((b) => {
      const activity = activityById.get(b.activity_id) || activityById.get(b.activityId) || null;

      const date = b.date || b.activity_date || b.scheduled_date || "";
      const time = b.time || b.activity_time || b.scheduled_time || "";

      return {
        id: b.id,
        guest_name: b.guest_name || b.guest || "Guest",
        activity_name: b.activity_name || activity?.title || activity?.name || "Activity",
        date,
        time,
        status: b.status || (b.confirmed === false ? "Pending" : "Confirmed"),
        pax: b.pax || b.party_size || b.guests || 1,
      };
    });
  }, [bookings, activityById]);

  const visibleChallenges = useMemo(() => {
    return challenges.filter((challenge) => {
      const ownerId = String(challenge?.creator_entity_id || "").trim();
      return ownerId ? visibleChallengeOwnerIds.has(ownerId) : false;
    });
  }, [challenges, visibleChallengeOwnerIds]);

  const toArray = (str) => (str ? String(str).split(",").map((s) => s.trim()).filter(Boolean) : []);

  const toISOOrNull = (datetimeLocalStr) => {
    const v = String(datetimeLocalStr || "").trim();
    if (!v) return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString();
  };

  const handleAddActivity = async () => {
    if (!newActivity.title) return alert("Title is required");

    const payload = {
      ...newActivity,
      entity_id: entityId,
      highlights: toArray(newActivity.highlights),
      what_to_bring: toArray(newActivity.what_to_bring),
      included_items: toArray(newActivity.included_items),
      not_included_items: toArray(newActivity.not_included_items),
      gallery_image_urls: toArray(newActivity.gallery_image_urls),
      base_price: Number(newActivity.base_price),
      max_participants: Number(newActivity.max_participants),
      min_participants: Number(newActivity.min_participants),
      min_age: Number(newActivity.min_age),
      max_age: Number(newActivity.max_age),
      duration_minutes: Number(newActivity.duration_minutes),
    };

    const res = await fetchAPI("/activitiesprovider_activities", "POST", payload);
    if (res) {
      setActivities([res, ...activities]);
      setNewActivity(initialActivityState);
    }
  };

  const handleAddChallenge = async () => {
    if (!newChal.title) return alert("Title is required");

    const startISO = toISOOrNull(newChal.start_date);
    const endISO = toISOOrNull(newChal.end_date);

    if (startISO && endISO) {
      const s = new Date(startISO).getTime();
      const e = new Date(endISO).getTime();
      if (!Number.isNaN(s) && !Number.isNaN(e) && e < s) {
        return alert("End date/time must be the same as or after Start date/time.");
      }
    }

    const payload = {
      title: newChal.title,
      creator_entity_id: entityId,
      status: newChal.status || "Draft",
      country: newChal.country || null,
      details: newChal.details || null,
      image: newChal.image || null,
      prize: newChal.prize || null,
      prize_collection_instructions: newChal.prize_collection_instructions || null,
      start_date: startISO,
      end_date: endISO,
      approver_name: null,
      competitor_type: newChal.competitor_type || "for all",
      traveler_type: newChal.traveler_type || "tourist",
      tasks: Array.isArray(newChal.tasks)
        ? newChal.tasks.map((t) => {
            const names = Array.isArray(t?.approver_name)
              ? t.approver_name
              : String(t?.approver_name || "").trim()
                ? [String(t.approver_name).trim()]
                : [];
            return {
              id: String(t?.id || "").trim(),
              title: String(t?.title || "").trim(),
              points_assigned: Number(t?.points_assigned) || 0,
              description: String(t?.description || "").trim(),
              approver_name: Array.from(new Set(names.map((n) => String(n).trim()).filter(Boolean))),
              approver_company_name: String(t?.approver_company_name || "").trim(),
              approver_whatsapp_number: String(t?.approver_whatsapp_number || "").trim(),
              qr_payload: String(t?.qr_payload || "").trim(),
              gps_latitude:
                t?.gps_latitude === "" || t?.gps_latitude === null || t?.gps_latitude === undefined
                  ? null
                  : Number(t.gps_latitude),
              gps_longitude:
                t?.gps_longitude === "" || t?.gps_longitude === null || t?.gps_longitude === undefined
                  ? null
                  : Number(t.gps_longitude),
            };
          })
        : [],
      qr_payload: String(newChal.qr_payload || "").trim() || null,
    };

    const res = await fetchAPI("/entity_challenges", "POST", payload);
    if (res) {
      setChallenges([res, ...challenges]);
      setNewChal(initialChallengeState);
      setTaskApproverDrafts({});
      taskQrWrapRefs.current = {};
    }
  };

  const handleAddReviewQuestion = () => {
    if (!newQuestionText.trim()) return;
    setReviewQuestions([
      ...reviewQuestions,
      { id: Date.now(), text: newQuestionText.trim(), type: newQuestionType }
    ]);
    setNewQuestionText("");
    setNewQuestionType("yes_no");
  };

  const handleRemoveReviewQuestion = (id) => {
    setReviewQuestions(reviewQuestions.filter(q => q.id !== id));
  };

  const handleSaveReviewForm = async () => {
    if (reviewQuestions.length === 0) {
      alert("Please add at least one question before saving.");
      return;
    }

    try {
      const payload = {
        questions: reviewQuestions,
        activityId: selectedReviewActivityId || null,
        activities_id: selectedReviewActivityId || null,
      };
      const res = await fetchAPI("/entity_review_templates", "POST", payload);

      if (res) {
        const selectedActivity = activities.find((activity) => activity?.id === selectedReviewActivityId);
        const targetLabel = selectedActivity?.title || selectedActivity?.name || "all activities";
        alert(`Review form template saved for ${targetLabel}! You can now share your link with guests.`);
      } else {
        alert("Failed to save the form. Please check your console.");
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred while saving.");
    }
  };

  const calendarRows = useMemo(() => {
    let rows = bookingRows.map((b) => ({
      ...b,
      activity: b.activity_name,
    }));
    if (calendarFilter !== "All") rows = rows.filter((r) => r.status === calendarFilter);
    return rows;
  }, [bookingRows, calendarFilter]);

  const analytics = useMemo(() => {
    const confirmed = bookingRows.filter((b) => b.status === "Confirmed").length;
    const pending = bookingRows.filter((b) => b.status === "Pending").length;
    const avgRating = getAverageRating(reviews, ["activities_rating", "rating"]);
    const topActivity = getMostFrequentLabel(
      bookingRows.map((booking) => booking.activity_name),
      activities[0]?.title || "N/A"
    );

    return {
      confirmed,
      pending,
      utilization: Math.min(96, 50 + confirmed * 12),
      avgRating,
      topActivity,
    };
  }, [activities, bookingRows, reviews]);

  const analyticsPayload = useMemo(
    () => ({
      ...analytics,
      totalBookings: bookingRows.length,
      totalActivities: activities.length,
      totalReviews: reviews.length,
    }),
    [activities.length, analytics, bookingRows.length, reviews.length]
  );

  useEffect(() => {
    if (!user || !AI_REFRESH_TABS.has(activeTab)) return;

    const signature = JSON.stringify(analyticsPayload);
    if (latestAiInsightsSignatureRef.current === signature) return;

    let cancelled = false;

    const refreshAiInsights = async () => {
      setAiInsightsLoading(true);
      setAiInsightsError("");

      const result = await fetchAPI("/ai/insights", "POST", {
        entityType: "activities",
        analytics: analyticsPayload,
      });

      if (cancelled) return;

      if (result && typeof result === "object" && !Array.isArray(result)) {
        setAdvice(normalizeAiRows(result.advice, "Advice"));
        latestAiInsightsSignatureRef.current = signature;
      } else {
        setAiInsightsError("Unable to refresh AI insights from your analytics right now.");
      }

      setAiInsightsLoading(false);
    };

    refreshAiInsights();

    return () => {
      cancelled = true;
    };
  }, [activeTab, analyticsPayload, fetchAPI, user?.id]);

  const addTask = () => {
    const next = [
      ...newChal.tasks,
      {
        id: "",
        title: "",
        points_assigned: 0,
        description: "",
        approver_name: [],
        approver_company_name: "",
        approver_whatsapp_number: "",
        qr_payload: "",
        gps_latitude: "",
        gps_longitude: "",
      },
    ];
    setNewChal({ ...newChal, tasks: next });
  };

  const updateTask = (idx, patch) => {
    const next = newChal.tasks.map((t, i) => (i === idx ? { ...t, ...patch } : t));
    setNewChal({ ...newChal, tasks: next });
  };

  const removeTask = (idx) => {
    const next = newChal.tasks.filter((_, i) => i !== idx);
    setNewChal({ ...newChal, tasks: next });
    setTaskApproverDrafts((prev) => {
      const nextDrafts = { ...prev };
      delete nextDrafts[idx];
      return nextDrafts;
    });
    delete taskQrWrapRefs.current[idx];
  };

  const addTaskApproverName = (idx) => {
    const name = String(taskApproverDrafts[idx] || "").trim();
    if (!name) return;
    const current = Array.isArray(newChal.tasks[idx]?.approver_name) ? newChal.tasks[idx].approver_name : [];
    updateTask(idx, { approver_name: Array.from(new Set([...current, name])) });
    setTaskApproverDrafts((prev) => ({ ...prev, [idx]: "" }));
  };

  const removeTaskApproverName = (idx, nameIdx) => {
    const current = Array.isArray(newChal.tasks[idx]?.approver_name) ? newChal.tasks[idx].approver_name : [];
    updateTask(idx, { approver_name: current.filter((_, i) => i !== nameIdx) });
  };

  if (activeTab === "Bookings") {
    return (
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <CardTitle icon={ClipboardList} label="Bookings" S={S} />
          <div style={S.pill}>Confirmed: {analytics.confirmed}</div>
        </div>
        <Table S={S} columns={["guest_name", "activity_name", "date", "time", "status", "pax"]} rows={bookingRows} />
      </div>
    );
  }

  if (activeTab === "Calendar") {
    return (
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <CardTitle icon={CalendarDays} label="Calendar" S={S} />
          <div style={S.row}>
            {["All", "Confirmed", "Pending"].map((f) => (
              <button key={f} style={calendarFilter === f ? S.btnPrimary : S.btn} onClick={() => setCalendarFilter(f)}>
                {f}
              </button>
            ))}
          </div>
        </div>
        <Table S={S} columns={["date", "time", "guest_name", "activity", "status"]} rows={calendarRows} />
      </div>
    );
  }

  if (activeTab === "Activities") {
    return (
      <>
        <div style={S.card}>
          <CardTitle icon={TentTree} label="Add New Activity" S={S} />
          <div style={{ height: 0 }} />
        </div>

        <div style={S.card}>
          <h2 style={S.h2}>My Activities</h2>
          <Table
            S={S}
            columns={["title", "category", "duration_text", "base_price", "active"]}
            rows={activities.map((a) => ({ ...a, active: a.active ? "Yes" : "No" }))}
          />
        </div>
      </>
    );
  }

  if (activeTab === "Challenges") {
    return (
      <div style={S.card}>
        <CardTitle icon={Compass} label="Challenges" S={S} />

        <div style={{ ...S.split, marginBottom: 15, padding: 10, background: "var(--theme-surface-strong)", borderRadius: 12, border: "1px solid var(--theme-border)" }}>
          <InputGroup label="Title *">
            <input
              style={S.input}
              placeholder="e.g. Find the Hidden Mural"
              value={newChal.title}
              onChange={(e) => setNewChal({ ...newChal, title: e.target.value })}
            />
          </InputGroup>

          <InputGroup label="Status">
            <select
              style={S.select}
              value={newChal.status}
              onChange={(e) => setNewChal({ ...newChal, status: e.target.value })}
            >
              {["Draft", "Live", "Closed"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </InputGroup>

          <InputGroup label="Country">
            <input
              style={S.input}
              placeholder="Country"
              value={newChal.country}
              onChange={(e) => setNewChal({ ...newChal, country: e.target.value })}
            />
          </InputGroup>

          <InputGroup label="Competitor Type">
            <select
              style={S.select}
              value={newChal.competitor_type}
              onChange={(e) => setNewChal({ ...newChal, competitor_type: e.target.value })}
            >
              {["for all", "tourist", "local"].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </InputGroup>

          <InputGroup label="Traveler Type">
            <select
              style={S.select}
              value={newChal.traveler_type}
              onChange={(e) => setNewChal({ ...newChal, traveler_type: e.target.value })}
            >
              {["tourist", "local"].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </InputGroup>

          <InputGroup label="Prize">
            <input
              style={S.input}
              placeholder="e.g. $500 voucher"
              value={newChal.prize}
              onChange={(e) => setNewChal({ ...newChal, prize: e.target.value })}
            />
          </InputGroup>

          <InputGroup label="How to collect prize">
            <textarea
              style={{ ...S.input, height: 70 }}
              placeholder="Instructions for winners (where to go, what to show, hours, contact, etc.)"
              value={newChal.prize_collection_instructions}
              onChange={(e) =>
                setNewChal({ ...newChal, prize_collection_instructions: e.target.value })
              }
            />
          </InputGroup>

          <InputGroup label="Details">
            <textarea
              style={{ ...S.input, height: 70 }}
              placeholder="Describe the challenge..."
              value={newChal.details}
              onChange={(e) => setNewChal({ ...newChal, details: e.target.value })}
            />
          </InputGroup>

          <InputGroup label="Image URL">
            <input
              style={S.input}
              placeholder="https://..."
              value={newChal.image}
              onChange={(e) => setNewChal({ ...newChal, image: e.target.value })}
            />
          </InputGroup>

          <div style={{ gridColumn: "1 / -1" }}>
            <div style={{ ...S.h3, margin: "6px 0 6px 0" }}>QR Code</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
              <InputGroup label="QR Payload (URL or text)">
                <input
                  style={S.input}
                  placeholder="https://..."
                  value={newChal.qr_payload}
                  onChange={(e) => setNewChal({ ...newChal, qr_payload: e.target.value })}
                />
              </InputGroup>

              <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
                <button
                  type="button"
                  style={S.btn}
                  onClick={() =>
                    setNewChal((p) => ({
                      ...p,
                      qr_payload: String(p.qr_payload || "").trim() || getDefaultChallengeQrPayload(),
                    }))
                  }
                >
                  Generate
                </button>
                <button type="button" style={S.btn} onClick={copyChallengeQrPayload}>
                  Copy
                </button>
                <button type="button" style={S.btn} onClick={downloadChallengeQrSvg}>
                  Download SVG
                </button>
              </div>
            </div>

            {String(newChal.qr_payload || "").trim() ? (
              <div
                ref={chalQrWrapRef}
                style={{
                  display: "inline-block",
                  padding: 12,
                  background: T.surface,
                  border: `1px solid ${T.border}`,
                  borderRadius: 12,
                }}
              >
                <QRCode value={String(newChal.qr_payload).trim()} size={140} />
              </div>
            ) : (
              <div style={{ ...S.muted, marginTop: 6 }}>
                Enter a QR payload (or click Generate) to preview.
              </div>
            )}
          </div>

          <InputGroup label="Start Date/Time">
            <input
              style={S.input}
              type="datetime-local"
              value={newChal.start_date}
              onChange={(e) => setNewChal({ ...newChal, start_date: e.target.value })}
            />
          </InputGroup>

          <InputGroup label="End Date/Time">
            <input
              style={S.input}
              type="datetime-local"
              value={newChal.end_date}
              onChange={(e) => setNewChal({ ...newChal, end_date: e.target.value })}
            />
          </InputGroup>

          <div style={{ gridColumn: "1 / -1", marginTop: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <div style={{ ...S.h3, margin: 0 }}>Tasks</div>
              <button style={S.btn} onClick={addTask} type="button">
                + Add Task
              </button>
            </div>

            {newChal.tasks.length === 0 ? (
              <div style={{ ...S.muted, padding: 8, background: T.surface, borderRadius: 10, border: `1px dashed ${T.border}` }}>
                No tasks yet. Add tasks to define what competitors must do.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {newChal.tasks.map((t, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: 10,
                      borderRadius: 12,
                      background: T.surface,
                      border: `1px solid ${T.border}`,
                      color: T.text,
                      boxShadow: T.shadow,
                    }}
                  >
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <InputGroup label="Task ID (unique)">
                        <input
                          style={S.input}
                          value={t.id || ""}
                          onChange={(e) => updateTask(idx, { id: e.target.value })}
                          placeholder="e.g. food_1"
                        />
                      </InputGroup>

                      <InputGroup label="Stop / Task Title">
                        <input
                          style={S.input}
                          value={t.title || ""}
                          onChange={(e) => updateTask(idx, { title: e.target.value })}
                          placeholder="e.g. Stop 1: Cuz's Fish Stand"
                        />
                      </InputGroup>

                      <InputGroup label="Points Assigned">
                        <input
                          type="number"
                          min="0"
                          style={S.input}
                          value={t.points_assigned ?? 0}
                          onChange={(e) => updateTask(idx, { points_assigned: e.target.value })}
                          placeholder="e.g. 10"
                        />
                      </InputGroup>

                      <InputGroup label="Approver Names (task-level, multiple)">
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <input
                            style={{ ...S.input, flex: 1 }}
                            value={taskApproverDrafts[idx] || ""}
                            onChange={(e) =>
                              setTaskApproverDrafts((prev) => ({
                                ...prev,
                                [idx]: e.target.value,
                              }))
                            }
                            placeholder="Type a name, then click Add"
                          />
                          <button type="button" style={S.smallBtn} onClick={() => addTaskApproverName(idx)}>
                            Add
                          </button>
                        </div>
                        <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {(Array.isArray(t.approver_name) ? t.approver_name : []).map((name, nameIdx) => (
                            <span key={`${name}-${nameIdx}`} style={S.tag}>
                              {name}
                              <button
                                type="button"
                                style={S.tagX}
                                onClick={() => removeTaskApproverName(idx, nameIdx)}
                                aria-label={`Remove approver ${name}`}
                                title="Remove"
                              >
                                x
                              </button>
                            </span>
                          ))}
                          {(Array.isArray(t.approver_name) ? t.approver_name : []).length === 0 && (
                            <span style={{ opacity: 0.7 }}>No task approvers added yet.</span>
                          )}
                        </div>
                      </InputGroup>

                      <InputGroup label="Approver Company (task-level)">
                        <input
                          style={S.input}
                          value={t.approver_company_name || ""}
                          onChange={(e) => updateTask(idx, { approver_company_name: e.target.value })}
                          placeholder="e.g. Cuz Fish Stand"
                        />
                      </InputGroup>

                      <InputGroup label="Approver WhatsApp (task-level)">
                        <input
                          style={S.input}
                          value={t.approver_whatsapp_number || ""}
                          onChange={(e) => updateTask(idx, { approver_whatsapp_number: e.target.value })}
                          placeholder="+1 246 ..."
                        />
                      </InputGroup>
                    </div>

                    <InputGroup label="Task Description / Instructions">
                      <textarea
                        style={{ ...S.input, height: 80 }}
                        value={t.description || ""}
                        onChange={(e) => updateTask(idx, { description: e.target.value })}
                        placeholder='Example: Buy a fish cutter. Scan the QR code on the napkin dispenser and ask the owner for your code.'
                      />
                    </InputGroup>

                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <InputGroup label="Task QR Payload">
                        <input
                          style={S.input}
                          value={t.qr_payload || ""}
                          onChange={(e) => updateTask(idx, { qr_payload: e.target.value })}
                          placeholder="https://... or any text"
                        />
                      </InputGroup>

                      <InputGroup label="1st Pass GPS Latitude">
                        <input
                          style={S.input}
                          type="number"
                          step="any"
                          value={t.gps_latitude ?? ""}
                          onChange={(e) => updateTask(idx, { gps_latitude: e.target.value })}
                          placeholder="13.1939"
                        />
                      </InputGroup>

                      <InputGroup label="1st Pass GPS Longitude">
                        <input
                          style={S.input}
                          type="number"
                          step="any"
                          value={t.gps_longitude ?? ""}
                          onChange={(e) => updateTask(idx, { gps_longitude: e.target.value })}
                          placeholder="-59.5432"
                        />
                      </InputGroup>
                    </div>

                    <div style={{ marginTop: 6, marginBottom: 10 }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
                        <button
                          type="button"
                          style={S.btn}
                          onClick={() =>
                            updateTask(idx, {
                              qr_payload: String(t.qr_payload || "").trim() || getDefaultTaskQrPayload(t.id, idx),
                            })
                          }
                        >
                          Generate Task QR
                        </button>
                        <button type="button" style={S.btn} onClick={() => copyTaskQrPayload(idx)}>
                          Copy Task QR
                        </button>
                        <button type="button" style={S.btn} onClick={() => downloadTaskQrSvg(idx)}>
                          Download Task QR
                        </button>
                      </div>

                      {String(t.qr_payload || "").trim() ? (
                        <div
                          ref={(node) => {
                            if (node) taskQrWrapRefs.current[idx] = node;
                            else delete taskQrWrapRefs.current[idx];
                          }}
                          style={{
                            display: "inline-block",
                            marginTop: 10,
                            padding: 12,
                            background: T.surface,
                            border: `1px solid ${T.border}`,
                            borderRadius: 12,
                          }}
                        >
                          <QRCode value={String(t.qr_payload).trim()} size={132} />
                        </div>
                      ) : (
                        <div style={{ ...S.muted, marginTop: 8 }}>
                          Add a task QR payload or click Generate Task QR to preview it here.
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: "right" }}>
                      <button style={S.btn} onClick={() => removeTask(idx)} type="button">
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ gridColumn: "1 / -1", marginTop: 10, textAlign: "right" }}>
            <button style={S.btnPrimary} onClick={handleAddChallenge}>
              Create Challenge
            </button>
          </div>
        </div>

        <Table
          S={S}
          columns={["title", "country", "prize", "status", "competitor_type", "traveler_type", "start_date", "qr_payload"]}
          rows={visibleChallenges}
        />
      </div>
    );
  }

  if (activeTab === "Review Form") {
    return <div style={S.card}>Review form builder</div>;
  }

  if (activeTab === "Analytics") {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
          <StatCard S={S} icon={BarChart3} title="Confirmed" value={analytics.confirmed} />
          <StatCard S={S} icon={ClipboardList} title="Pending" value={analytics.pending} />
          <StatCard S={S} icon={Star} title="Avg Rating" value={analytics.avgRating ?? "N/A"} />
          <StatCard S={S} icon={Compass} title="Top Activity" value={analytics.topActivity} />
        </div>
      </div>
    );
  }

  if (activeTab === "Advice (AI)") {
    return (
      <div style={S.card}>
        <CardTitle icon={Lightbulb} label="Advice (AI)" S={S} />
        {aiInsightsLoading ? <div>Loading...</div> : null}
        {aiInsightsError ? <div>{aiInsightsError}</div> : null}
        {advice.map((item) => (
          <div key={item.id} style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 700 }}>{item.title}</div>
            <div>{item.text}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={S.card}>
      <CardTitle icon={ScrollText} label="Activities Provider" S={S} />
      <div style={S.muted}>Select a tab.</div>
    </div>
  );
}
