// src/ActivitiesProvider.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { normalizeEntityLanguage, translateRows, translateUiCopy } from "./entityI18nHelpers.js";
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
const ACTIVITY_CATEGORY_OPTIONS = ["Surfing", "Tours", "Foodie", "Culture", "Nature", "Family Fun"];
const ACTIVITY_DIFFICULTY_OPTIONS = ["Beginner", "Intermediate", "Advanced", "All levels", "Family-friendly"];
const CHALLENGE_STATUS_OPTIONS = ["Draft", "Live", "Closed"];
const CHALLENGE_COMPETITOR_TYPE_OPTIONS = ["for all", "tourist", "local"];
const CHALLENGE_TRAVELER_TYPE_OPTIONS = ["for all", "tourist", "local"];
const CHALLENGE_PROGRAMME_OPTIONS = [
  {
    value: "loyalty_programme",
    label: "Loyalty programme",
    description: "Earn points across participating stays, dining, attractions and activities.",
  },
  {
    value: "reward_competition",
    label: "Reward competition",
    description: "Time-bound completion challenge with discounts, sponsor rewards or prizes, subject to local legal review.",
  },
  {
    value: "multi_territory_campaign",
    label: "Multi-territory campaign",
    description: "Use common campaign rules with local providers and local-language content across Caribbean destinations.",
  },
];
const ACTIVITIES_UI = {
  bookingsCalendar: "Bookings & Calendar",
  calendarView: "Calendar View",
  manageReservationsDescription: "Manage guest reservations and see the same schedule in one place.",
  total: "Total",
  confirmed: "Confirmed",
  pending: "Pending",
  month: "Month",
  year: "Year",
  all: "All",
  guestName: "Guest Name",
  activityName: "Activity Name",
  date: "Date",
  time: "Time",
  status: "Status",
  pax: "Pax",
  noScheduledBookings: "No scheduled activity bookings yet.",
  addNewActivity: "Add New Activity",
  basicInfo: "Basic Info",
  title: "Title",
  category: "Category",
  difficulty: "Difficulty",
  shortDescription: "Short Description",
  logisticsPricing: "Logistics & Pricing",
  price: "Price",
  currency: "Currency",
  maxParticipants: "Max Participants",
  durationText: "Duration (Text)",
  durationMins: "Duration (Mins)",
  startTime: "Start Time",
  endTime: "End Time",
  minAge: "Min Age",
  location: "Location",
  meetingPointName: "Meeting Point Name",
  meetingPointAddress: "Meeting Point Address",
  googleMapsUrl: "Google Maps URL",
  pickupAvailable: "Pickup Available",
  instantConfirm: "Instant Confirm",
  waiverRequired: "Waiver Req.",
  detailsCommaSeparated: "Details (Comma Separated)",
  highlights: "Highlights (e.g. Open Bar, Snorkeling, Transport)",
  includedItems: "Included Items",
  whatToBring: "What to bring",
  contactMedia: "Contact & Media",
  contactPhone: "Contact Phone",
  contactEmail: "Contact Email",
  coverImageUrl: "Cover Image URL",
  galleryImages: "Gallery Images (Comma separated URLs)",
  createActivity: "Create Activity",
  myActivities: "My Activities",
  challenges: "Challenges",
  challengeTitleRequired: "Title *",
  country: "Country",
  competitorType: "Competitor Type",
  travelerType: "Traveler Type",
  challengeProgramme: "Challenge programme",
  selectChallengeProgramme: "Select a programme",
  prize: "Prize",
  howToCollectPrize: "How to collect prize",
  details: "Details",
  imageUrl: "Image URL",
  qrCode: "QR Code",
  qrPayload: "QR Payload (URL or text)",
  tasks: "Tasks",
  createChallenge: "Create Challenge",
  customerReviews: "Customer Reviews",
  customReviewFormBuilder: "Custom Review Form Builder",
  reviewBuilderDescription: "Build a custom feedback form to send to your guests after their tour/activity.",
  activitiesRegister: "Activities Register",
  providerWideTemplate: "Provider-wide template (all activities)",
  questionText: "Question Text",
  questionPlaceholder: "e.g., Was the tour guide knowledgeable?",
  answerType: "Answer Type",
  add: "+ Add",
  remove: "Remove",
  sunsetPlaceholder: "e.g. Sunset Catamaran",
  durationPlaceholder: "e.g. 2 hours",
  challengeTitlePlaceholder: "e.g. Find the Hidden Mural",
  prizePlaceholder: "e.g. $500 voucher",
  prizeInstructionsPlaceholder: "Instructions for winners (where to go, what to show, hours, contact, etc.)",
  challengeDetailsPlaceholder: "Describe the challenge...",
  generate: "Generate",
  copy: "Copy",
  downloadSvg: "Download SVG",
  qrPreviewPrompt: "Enter a QR payload (or click Generate) to preview.",
  startDateTime: "Start Date/Time",
  endDateTime: "End Date/Time",
  addTask: "+ Add Task",
  noTasksYet: "No tasks yet. Add tasks to define what competitors must do.",
  taskIdUnique: "Task ID (unique)",
  taskIdPlaceholder: "e.g. food_1",
  stopTaskTitle: "Stop / Task Title",
  stopTaskTitlePlaceholder: "e.g. Stop 1: Cuz's Fish Stand",
  pointsAssigned: "Points Assigned",
  pointsPlaceholder: "e.g. 10",
  approverNamesTaskLevelMultiple: "Approver Names (task-level, multiple)",
  typeNameThenClickAdd: "Type a name, then click Add",
  noTaskApproversYet: "No task approvers added yet.",
  approverCompanyTaskLevel: "Approver Company (task-level)",
  approverCompanyPlaceholder: "e.g. Cuz Fish Stand",
  approverWhatsappTaskLevel: "Approver WhatsApp (task-level)",
  taskDescriptionInstructions: "Task Description / Instructions",
  taskDescriptionPlaceholder: "Example: Buy a fish cutter. Scan the QR code on the napkin dispenser and ask the owner for your code.",
  ratingLabel: "Rating (1-5)",
  shortAnswerLabel: "Short Answer",
  noCustomQuestions: "No custom questions added yet.",
  shareLink: "Share Link",
  saveFormTemplate: "Save Form Template",
  addQuestionBeforeSaving: "Please add at least one question before saving.",
  reviewTemplateSavedFor: "Review form template saved for",
  allActivities: "all activities",
  reviewTemplateSavedSuffix: "You can now share your link with guests.",
  reviewTemplateFailed: "Failed to save the form. Please check your console.",
  reviewTemplateError: "An error occurred while saving.",
  aiAdvice: "AI Advice",
  analytics: "Analytics",
  utilization: "Utilization",
  avgRating: "Avg rating",
  topActivity: "Top Activity",
  noData: "No Data",
  notApplicable: "N/A",
  yes: "Yes",
  no: "No",
  activity: "Activity",
  guest: "Guest",
  scheduled: "Scheduled",
  prevMonth: "Prev Month",
  nextMonth: "Next Month",
  prevYear: "Prev Year",
  nextYear: "Next Year",
  yearCalendar: "Calendar",
  showingAllMonths: "Showing all 12 months for",
  more: "more",
  refreshingAiAdvice: "Refreshing AI advice from your analytics...",
  generatingFreshInsight: "Generating fresh insight from your analytics...",
  aiInsightsError: "Unable to refresh AI insights from your analytics right now.",
  titleRequired: "Title is required",
  endDateValidation: "End date/time must be the same as or after Start date/time.",
  monthNames: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  weekdayNames: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  optionLabels: {
    Surfing: "Surfing",
    Tours: "Tours",
    Foodie: "Foodie",
    Culture: "Culture",
    Nature: "Nature",
    "Family Fun": "Family Fun",
    Beginner: "Beginner",
    Intermediate: "Intermediate",
    Advanced: "Advanced",
    "All levels": "All levels",
    "Family-friendly": "Family-friendly",
    Draft: "Draft",
    Live: "Live",
    Closed: "Closed",
    "for all": "for all",
    tourist: "tourist",
    local: "local",
  },
  bookingColumns: [
    { key: "guest_name", label: "Guest Name" },
    { key: "activity_name", label: "Activity Name" },
    { key: "date", label: "Date" },
    { key: "time", label: "Time" },
    { key: "status_label", label: "Status" },
    { key: "pax", label: "Pax" },
  ],
  activityColumns: [
    { key: "title", label: "Title" },
    { key: "category", label: "Category" },
    { key: "duration_text", label: "Duration" },
    { key: "base_price", label: "Base Price" },
    { key: "active", label: "Active" },
  ],
  challengeColumns: [
    { key: "title", label: "Title" },
    { key: "country", label: "Country" },
    { key: "challenge_type", label: "Programme" },
    { key: "prize", label: "Prize" },
    { key: "status", label: "Status" },
    { key: "competitor_type", label: "Competitor Type" },
    { key: "traveler_type", label: "Traveler Type" },
    { key: "start_date", label: "Start Date" },
    { key: "qr_payload", label: "QR Payload" },
  ],
};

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

const normalizeColumnKey = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const getColumnConfig = (column) => {
  if (column && typeof column === "object") {
    const label = String(column.label || column.key || "").trim();
    return {
      label,
      key: String(column.key || normalizeColumnKey(label)),
    };
  }

  const label = String(column || "").trim();
  return {
    label,
    key: normalizeColumnKey(label),
  };
};

const getRowValueForColumn = (row, key) => {
  if (!row || typeof row !== "object") return undefined;
  if (Object.prototype.hasOwnProperty.call(row, key)) return row[key];

  const camelKey = key.replace(/_([a-z0-9])/g, (_, char) => char.toUpperCase());
  if (Object.prototype.hasOwnProperty.call(row, camelKey)) return row[camelKey];

  const normalizedTarget = normalizeColumnKey(key);
  const matchingKey = Object.keys(row).find((candidate) => normalizeColumnKey(candidate) === normalizedTarget);
  if (matchingKey) return row[matchingKey];

  const partialMatchKey = Object.keys(row).find((candidate) => {
    const normalizedCandidate = normalizeColumnKey(candidate);
    return normalizedCandidate.startsWith(normalizedTarget) || normalizedTarget.startsWith(normalizedCandidate);
  });
  return partialMatchKey ? row[partialMatchKey] : undefined;
};

const Table = ({ S, columns, rows, ui = ACTIVITIES_UI }) => {
  const normalizedColumns = columns.map(getColumnConfig);

  return (
  <table style={S.table}>
    <thead>
      <tr>
        {normalizedColumns.map((column) => (
          <th key={column.key || column.label} style={S.th}>
            {column.label}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.length === 0 ? (
        <tr>
          <td colSpan={normalizedColumns.length} style={{ ...S.td, textAlign: "center" }}>
            {ui.noData}
          </td>
        </tr>
      ) : (
        rows.map((row, index) => (
          <tr key={row.id || index}>
            {columns.map((c) => <td key={c} style={S.td}>{r[c] ?? "—"}</td>)}
          </tr>
        ))
      )}
    </tbody>
  </table>
);
};

const SmartTable = ({ S, columns, rows, ui = ACTIVITIES_UI }) => {
  const normalizedColumns = columns.map(getColumnConfig);

  return (
    <table style={S.table}>
      <thead>
        <tr>
          {normalizedColumns.map((column) => (
            <th key={column.key || column.label} style={S.th}>
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={normalizedColumns.length} style={{ ...S.td, textAlign: "center" }}>
              {ui.noData}
            </td>
          </tr>
        ) : (
          rows.map((row, index) => (
            <tr key={row.id || index}>
              {normalizedColumns.map((column) => (
                <td key={column.key || column.label} style={S.td}>
                  {getRowValueForColumn(row, column.key) ?? "â€”"}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
};

const EntitySmartTable = ({ S, columns, rows, ui }) => {
  const normalizedColumns = columns.map(getColumnConfig);

  return (
    <table style={S.table}>
      <thead>
        <tr>
          {normalizedColumns.map((column) => (
            <th key={column.key || column.label} style={S.th}>
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={normalizedColumns.length} style={{ ...S.td, textAlign: "center" }}>
              {ui.noData}
            </td>
          </tr>
        ) : (
          rows.map((row, index) => (
            <tr key={row.id || index}>
              {normalizedColumns.map((column) => (
                <td key={column.key || column.label} style={S.td}>
                  {getRowValueForColumn(row, column.key) ?? ui.notApplicable}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
};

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

export default function ActivitiesProvider({ fetchAPI, user, activeTab, S, entityLanguage }) {
  const { i18n } = useTranslation();
  const normalizedLanguage = useMemo(
    () => normalizeEntityLanguage(entityLanguage || i18n.resolvedLanguage || i18n.language),
    [entityLanguage, i18n.language, i18n.resolvedLanguage]
  );
  const entityId = user?.entityProfileId || user?.entity_id || user?.id || null;
  const [ui, setUi] = useState(ACTIVITIES_UI);
  const [bookings, setBookings] = useState([]);
  const [activities, setActivities] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [advice, setAdvice] = useState([]);
  const [challenges, setChallenges] = useState([]);
  const [aiInsightsLoading, setAiInsightsLoading] = useState(false);
  const [aiInsightsError, setAiInsightsError] = useState("");

  // --- REVIEW FORM BUILDER STATE ---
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
  const [calendarLayout, setCalendarLayout] = useState("month");
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());

  useEffect(() => {
    let cancelled = false;

    const loadUi = async () => {
      const nextUi = await translateUiCopy(ACTIVITIES_UI, normalizedLanguage, { localOnly: true });
      if (!cancelled) setUi(nextUi);
    };

    loadUi();
    return () => {
      cancelled = true;
    };
  }, [normalizedLanguage]);

  const initialChallengeState = {
    title: "",
    status: "Live",
    country: "Barbados",
    details: "",
    image: "",
    prize: "",
    prize_collection_instructions: "",
    start_date: "", 
    end_date: "", 
    competitor_type: "for all", 
    traveler_type: "for all",
    challenge_type: "", 
    tasks: [], 
    qr_payload: "", 
  };

  const [newChal, setNewChal] = useState(initialChallengeState);
  const [taskApproverDrafts, setTaskApproverDrafts] = useState({});

  const chalQrWrapRef = useRef(null);
  const latestAiInsightsSignatureRef = useRef("");

  const getDefaultChallengeQrPayload = () => {
    const base = typeof window !== "undefined" ? window.location.origin : "https://isleai.pages.dev";
    const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    return `${base}/challenge/${id}`;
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

      if (bk) {
        const translatedBookings = await translateRows(bk, normalizedLanguage, {
          fields: ["activity_name", "guest_note", "booking_type", "type"],
          localOnly: true,
        });
        setBookings(translatedBookings);
      }

      if (act) {
        const translatedActivities = await translateRows(act, normalizedLanguage, {
          fields: [
            "title", "category", "short_description", "meeting_point_text", "meeting_point_address",
            "cancellation_policy", "what_to_bring", "highlights", "included_items", "not_included_items",
            "difficulty", "country", "details"
          ],
          localOnly: true,
        });
        setActivities(translatedActivities);
      }

      if (rev) {
        const translatedReviews = await translateRows(rev, normalizedLanguage, {
          fields: ["review_title", "review_text", "question", "question_text", "template_name", "response"],
          localOnly: true,
        });
        setReviews(translatedReviews);
      }

      if (adv) {
        const translatedAdvice = await translateRows(adv, normalizedLanguage, {
          fields: ["title", "text", "body"],
          localOnly: true,
        });
        setAdvice(normalizeAiRows(translatedAdvice, "Advice"));
      }

      if (chal) {
        const translatedChallenges = await translateRows(chal, normalizedLanguage, {
          fields: ["title", "status", "country", "details", "prize", "prize_collection_instructions", "challenge_type", "competitor_type", "traveler_type", "tasks"],
          localOnly: true,
        });
        setChallenges(translatedChallenges);
      }
    };
    load();
  }, [fetchAPI, normalizedLanguage, user]);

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

      const normalizeDate = (value) => {
        const raw = String(value || "").trim();
        return raw.length >= 10 ? raw.slice(0, 10) : raw;
      };

      const date = normalizeDate(b.date || b.activity_date || b.scheduled_date || "");
      const time = b.time || b.activity_time || b.scheduled_time || "";

      return {
        id: b.id,
        guest_name: b.guest_name || b.guest || ui.guest,
        activity_name: b.activity_name || activity?.title || activity?.name || ui.activity,
        date,
        time,
        status: b.status || (b.confirmed === false ? "Pending" : "Confirmed"),
        status_label: (b.status || (b.confirmed === false ? "Pending" : "Confirmed")) === "Pending" ? ui.pending : ui.confirmed,
        pax: b.pax || b.party_size || b.guests || 1,
      };
    });
  }, [activityById, bookings, ui]);

  const toArray = (str) => (str ? String(str).split(",").map((s) => s.trim()).filter(Boolean) : []);

  const toISOOrNull = (datetimeLocalStr) => {
    const v = String(datetimeLocalStr || "").trim();
    if (!v) return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString();
  };

  const handleAddActivity = async () => {
    if (!newActivity.title) return alert(ui.titleRequired);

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
    if (!newChal.title) return alert(ui.titleRequired);

    const startISO = toISOOrNull(newChal.start_date);
    const endISO = toISOOrNull(newChal.end_date);

    if (startISO && endISO) {
      const s = new Date(startISO).getTime();
      const e = new Date(endISO).getTime();
      if (!Number.isNaN(s) && !Number.isNaN(e) && e < s) {
        return alert(ui.endDateValidation);
      }
    }

    const payload = {
      title: newChal.title,
      creator_entity_id: entityId,
      status: newChal.status || "Live",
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
      challenge_type: newChal.challenge_type || null,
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
      alert(ui.addQuestionBeforeSaving);
      return;
    }

    try {
      const payload = {
        questions: reviewQuestions,
        activityId: selectedReviewActivityId || null,
        activities_id: selectedReviewActivityId || null,
      };
      const res = await fetchAPI("/entity_review_templates", "POST", payload);
      
      // Since fetchAPI automatically unwraps the response, 'res' is the data itself
      if (res) {
        const selectedActivity = activities.find((activity) => activity?.id === selectedReviewActivityId);
        const targetLabel = selectedActivity?.title || selectedActivity?.name || ui.allActivities;
        alert(`${ui.reviewTemplateSavedFor} ${targetLabel}! ${ui.reviewTemplateSavedSuffix}`);
      } else {
        alert(ui.reviewTemplateFailed);
      }
    } catch (err) {
      console.error(err);
      alert(ui.reviewTemplateError);
    }
  };

  const calendarRows = useMemo(() => {
    let rows = bookingRows
      .filter((b) => !!b.date)
      .map((b) => ({
        ...b,
        activity: b.activity_name,
        calendar_date: b.date,
      }))
      .sort((a, b) => `${a.calendar_date} ${a.time}`.localeCompare(`${b.calendar_date} ${b.time}`));
    if (calendarFilter !== "All") rows = rows.filter((r) => r.status === calendarFilter);
    return rows;
  }, [bookingRows, calendarFilter]);

  const handleNextMonth = () => {
    setCalMonth((prevMonth) => {
      if (prevMonth === 11) {
        setCalYear((prevYear) => prevYear + 1);
        return 0;
      }
      return prevMonth + 1;
    });
  };

  const handlePrevMonth = () => {
    setCalMonth((prevMonth) => {
      if (prevMonth === 0) {
        setCalYear((prevYear) => prevYear - 1);
        return 11;
      }
      return prevMonth - 1;
    });
  };

  const handleNextYear = () => {
    setCalYear((prevYear) => prevYear + 1);
  };

  const handlePrevYear = () => {
    setCalYear((prevYear) => prevYear - 1);
  };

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
  const getOptionLabel = (value) => ui.optionLabels?.[value] || value;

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
        setAiInsightsError(ui.aiInsightsError);
      }

      setAiInsightsLoading(false);
    };

    refreshAiInsights();

    return () => {
      cancelled = true;
    };
  }, [activeTab, analyticsPayload, fetchAPI, ui.aiInsightsError, user?.id]);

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

  if (activeTab === "Bookings" || activeTab === "Calendar") {
    return (
      <>
        <div style={S.card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <CardTitle icon={ClipboardList} label={ui.bookingsCalendar} S={S} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <div style={S.pill}>{ui.total}: {bookingRows.length}</div>
              <div style={S.pill}>{ui.confirmed}: {analytics.confirmed}</div>
              <div style={S.pill}>{ui.pending}: {analytics.pending}</div>
            </div>
          </div>
          <div style={{ ...S.muted, marginBottom: 14 }}>
            {ui.manageReservationsDescription}
          </div>
          <EntitySmartTable S={S} columns={ui.bookingColumns} rows={bookingRows} ui={ui} />
        </div>

        <div style={S.card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <CardTitle icon={CalendarDays} label={ui.calendarView} S={S} />
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <div style={{ display: "flex", background: T.surfaceStrong, borderRadius: 10, padding: 3, border: `1px solid ${T.border}` }}>
                <button
                  type="button"
                  onClick={() => setCalendarLayout("month")}
                  style={{
                    border: "none",
                    borderRadius: 8,
                    padding: "6px 14px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                    background: calendarLayout === "month" ? T.surface : "transparent",
                    color: calendarLayout === "month" ? T.text : T.textMuted,
                    boxShadow: calendarLayout === "month" ? T.shadow : "none",
                  }}
                >
                  {ui.month}
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarLayout("year")}
                  style={{
                    border: "none",
                    borderRadius: 8,
                    padding: "6px 14px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                    background: calendarLayout === "year" ? T.surface : "transparent",
                    color: calendarLayout === "year" ? T.text : T.textMuted,
                    boxShadow: calendarLayout === "year" ? T.shadow : "none",
                  }}
                >
                  {ui.year}
                </button>
              </div>
              <div style={S.row}>
                {[
                  { value: "All", label: ui.all },
                  { value: "Confirmed", label: ui.confirmed },
                  { value: "Pending", label: ui.pending },
                ].map((filter) => (
                  <button key={filter.value} style={calendarFilter === filter.value ? S.btnPrimary : S.btn} onClick={() => setCalendarFilter(filter.value)}>
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {calendarRows.length === 0 ? (
            <div style={{ ...S.muted, marginBottom: 12 }}>{ui.noScheduledBookings}</div>
          ) : null}
          {calendarLayout === "year" ? (
            <ActivitiesYearCalendarGrid
              bookings={calendarRows}
              currentYear={calYear}
              onNextYear={handleNextYear}
              onPrevYear={handlePrevYear}
              S={S}
              ui={ui}
            />
          ) : (
            <ActivitiesCalendarGrid
              key={`${calYear}-${calMonth}-${calendarFilter}`}
              bookings={calendarRows}
              currentYear={calYear}
              currentMonth={calMonth}
              onNextMonth={handleNextMonth}
              onPrevMonth={handlePrevMonth}
              S={S}
              ui={ui}
            />
          )}
        </div>
      </>
    );
  }

  if (activeTab === "Activities") {
    return (
      <>
        <div style={S.card}>
          <CardTitle icon={TentTree} label={ui.addNewActivity} S={S} />

          <h3 style={{ ...S.h3, marginTop: 10, color: T.text, borderBottom: `1px solid ${T.border}` }}>{ui.basicInfo}</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <InputGroup label={ui.title}>
              <input
                style={S.input}
                value={newActivity.title}
                onChange={(e) => setNewActivity({ ...newActivity, title: e.target.value })}
                placeholder={ui.sunsetPlaceholder}
              />
            </InputGroup>

            <InputGroup label={ui.category}>
              <select
                style={S.select}
                value={newActivity.category}
                onChange={(e) => setNewActivity({ ...newActivity, category: e.target.value })}
              >
                {ACTIVITY_CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {getOptionLabel(cat)}
                  </option>
                ))}
              </select>
            </InputGroup>

            <InputGroup label={ui.difficulty}>
              <select
                style={S.select}
                value={newActivity.difficulty}
                onChange={(e) => setNewActivity({ ...newActivity, difficulty: e.target.value })}
              >
                {ACTIVITY_DIFFICULTY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {getOptionLabel(option)}
                  </option>
                ))}
              </select>
            </InputGroup>
          </div>

          <InputGroup label={ui.shortDescription}>
            <textarea
              style={{ ...S.input, height: 60 }}
              value={newActivity.short_description}
              onChange={(e) => setNewActivity({ ...newActivity, short_description: e.target.value })}
            />
          </InputGroup>

          <h3 style={{ ...S.h3, marginTop: 15, color: T.text, borderBottom: `1px solid ${T.border}` }}>{ui.logisticsPricing}</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <InputGroup label={ui.price}>
              <input
                type="number"
                style={S.input}
                value={newActivity.base_price}
                onChange={(e) => setNewActivity({ ...newActivity, base_price: e.target.value })}
              />
            </InputGroup>
            <InputGroup label={ui.currency}>
              <select
                style={S.select}
                value={newActivity.price_currency}
                onChange={(e) => setNewActivity({ ...newActivity, price_currency: e.target.value })}
              >
                <option>USD</option>
                <option>BBD</option>
              </select>
            </InputGroup>
            <InputGroup label={ui.maxParticipants}>
              <input
                type="number"
                style={S.input}
                value={newActivity.max_participants}
                onChange={(e) => setNewActivity({ ...newActivity, max_participants: e.target.value })}
              />
            </InputGroup>
            <InputGroup label={ui.durationText}>
              <input
                style={S.input}
                value={newActivity.duration_text}
                onChange={(e) => setNewActivity({ ...newActivity, duration_text: e.target.value })}
                placeholder={ui.durationPlaceholder}
              />
            </InputGroup>
            <InputGroup label={ui.durationMins}>
              <input
                type="number"
                style={S.input}
                value={newActivity.duration_minutes}
                onChange={(e) => setNewActivity({ ...newActivity, duration_minutes: e.target.value })}
              />
            </InputGroup>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <InputGroup label={ui.startTime}>
              <input
                type="time"
                style={S.input}
                value={newActivity.start_time}
                onChange={(e) => setNewActivity({ ...newActivity, start_time: e.target.value })}
              />
            </InputGroup>
            <InputGroup label={ui.endTime}>
              <input
                type="time"
                style={S.input}
                value={newActivity.end_time}
                onChange={(e) => setNewActivity({ ...newActivity, end_time: e.target.value })}
              />
            </InputGroup>
            <InputGroup label={ui.minAge}>
              <input
                type="number"
                style={S.input}
                value={newActivity.min_age}
                onChange={(e) => setNewActivity({ ...newActivity, min_age: e.target.value })}
              />
            </InputGroup>
          </div>

          <h3 style={{ ...S.h3, marginTop: 15, color: T.text, borderBottom: `1px solid ${T.border}` }}>{ui.location}</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <InputGroup label={ui.meetingPointName}>
              <input
                style={S.input}
                value={newActivity.meeting_point_text}
                onChange={(e) => setNewActivity({ ...newActivity, meeting_point_text: e.target.value })}
              />
            </InputGroup>
            <InputGroup label={ui.meetingPointAddress}>
              <input
                style={S.input}
                value={newActivity.meeting_point_address}
                onChange={(e) => setNewActivity({ ...newActivity, meeting_point_address: e.target.value })}
              />
            </InputGroup>
            <InputGroup label={ui.googleMapsUrl}>
              <input
                style={S.input}
                value={newActivity.meeting_point_google_maps_url}
                onChange={(e) => setNewActivity({ ...newActivity, meeting_point_google_maps_url: e.target.value })}
              />
            </InputGroup>
          </div>

          <div style={{ marginTop: 5 }}>
            <label style={{ marginRight: 15 }}>
              <input
                type="checkbox"
                checked={newActivity.pickup_available}
                onChange={(e) => setNewActivity({ ...newActivity, pickup_available: e.target.checked })}
              />{" "}
              {ui.pickupAvailable}
            </label>
            <label style={{ marginRight: 15 }}>
              <input
                type="checkbox"
                checked={newActivity.instant_confirmation}
                onChange={(e) => setNewActivity({ ...newActivity, instant_confirmation: e.target.checked })}
              />{" "}
              {ui.instantConfirm}
            </label>
            <label>
              <input
                type="checkbox"
                checked={newActivity.waiver_required}
                onChange={(e) => setNewActivity({ ...newActivity, waiver_required: e.target.checked })}
              />{" "}
              {ui.waiverRequired}
            </label>
          </div>

          <h3 style={{ ...S.h3, marginTop: 15, color: T.text, borderBottom: `1px solid ${T.border}` }}>{ui.detailsCommaSeparated}</h3>
          <InputGroup label={ui.highlights}>
            <input
              style={S.input}
              value={newActivity.highlights}
              onChange={(e) => setNewActivity({ ...newActivity, highlights: e.target.value })}
            />
          </InputGroup>
          <InputGroup label={ui.includedItems}>
            <input
              style={S.input}
              value={newActivity.included_items}
              onChange={(e) => setNewActivity({ ...newActivity, included_items: e.target.value })}
            />
          </InputGroup>
          <InputGroup label={ui.whatToBring}>
            <input
              style={S.input}
              value={newActivity.what_to_bring}
              onChange={(e) => setNewActivity({ ...newActivity, what_to_bring: e.target.value })}
            />
          </InputGroup>

          <h3 style={{ ...S.h3, marginTop: 15, color: T.text, borderBottom: `1px solid ${T.border}` }}>{ui.contactMedia}</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <InputGroup label={ui.contactPhone}>
              <input
                style={S.input}
                value={newActivity.contact_phone}
                onChange={(e) => setNewActivity({ ...newActivity, contact_phone: e.target.value })}
              />
            </InputGroup>
            <InputGroup label={ui.contactEmail}>
              <input
                style={S.input}
                value={newActivity.contact_email}
                onChange={(e) => setNewActivity({ ...newActivity, contact_email: e.target.value })}
              />
            </InputGroup>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <InputGroup label={ui.coverImageUrl}>
              <input
                style={S.input}
                value={newActivity.cover_image_url}
                onChange={(e) => setNewActivity({ ...newActivity, cover_image_url: e.target.value })}
              />
            </InputGroup>
            <InputGroup label={ui.galleryImages}>
              <textarea
                style={{ ...S.input, height: 50 }}
                value={newActivity.gallery_image_urls}
                onChange={(e) => setNewActivity({ ...newActivity, gallery_image_urls: e.target.value })}
                placeholder="https://example.com/img1.jpg, https://example.com/img2.jpg"
              />
            </InputGroup>
          </div>

          <div style={{ marginTop: 20, textAlign: "right" }}>
            <button style={S.btnPrimary} onClick={handleAddActivity}>
              {ui.createActivity}
            </button>
          </div>
        </div>

        <div style={S.card}>
          <h2 style={S.h2}>{ui.myActivities}</h2>
          <EntitySmartTable
            S={S}
            columns={ui.activityColumns}
            rows={activities.map((a) => ({ ...a, active: a.active ? ui.yes : ui.no }))}
            ui={ui}
          />
        </div>
      </>
    );
  }

  if (activeTab === "Challenges") {
    return (
      <div style={S.card}>
        <CardTitle icon={Compass} label={ui.challenges} S={S} />

        <div style={{ ...S.split, marginBottom: 15, padding: 10, background: "var(--theme-surface-strong)", borderRadius: 12, border: "1px solid var(--theme-border)" }}>
          <InputGroup label={ui.challengeTitleRequired}>
            <input
              style={S.input}
              placeholder={ui.challengeTitlePlaceholder}
              value={newChal.title}
              onChange={(e) => setNewChal({ ...newChal, title: e.target.value })}
            />
          </InputGroup>

          <InputGroup label={ui.status}>
            <select
              style={S.select}
              value={newChal.status}
              onChange={(e) => setNewChal({ ...newChal, status: e.target.value })}
            >
              {CHALLENGE_STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {getOptionLabel(option)}
                </option>
              ))}
            </select>
          </InputGroup>

          <InputGroup label={ui.country}>
            <input
              style={S.input}
              placeholder={ui.country}
              value={newChal.country}
              onChange={(e) => setNewChal({ ...newChal, country: e.target.value })}
            />
          </InputGroup>

          <InputGroup label={ui.competitorType}>
            <select
              style={S.select}
              value={newChal.competitor_type}
              onChange={(e) => setNewChal({ ...newChal, competitor_type: e.target.value })}
            >
              {CHALLENGE_COMPETITOR_TYPE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {getOptionLabel(option)}
                </option>
              ))}
            </select>
          </InputGroup>

          <InputGroup label={ui.travelerType}>
            <select
              style={S.select}
              value={newChal.traveler_type}
              onChange={(e) => setNewChal({ ...newChal, traveler_type: e.target.value })}
            >
              {CHALLENGE_TRAVELER_TYPE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {getOptionLabel(option)}
                </option>
              ))}
            </select>
          </InputGroup>

          <InputGroup label={ui.challengeProgramme}>
            <select
              style={S.select}
              value={newChal.challenge_type}
              onChange={(e) => setNewChal({ ...newChal, challenge_type: e.target.value })}
            >
              <option value="">{ui.selectChallengeProgramme}</option>
              {CHALLENGE_PROGRAMME_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {CHALLENGE_PROGRAMME_OPTIONS.filter((option) => option.value === newChal.challenge_type).map((option) => (
              <div key={option.value} style={{ marginTop: 7, color: "var(--theme-muted)", fontSize: 13, lineHeight: 1.45 }}>
                {option.description}
              </div>
            ))}
          </InputGroup>

          <InputGroup label={ui.prize}>
            <input
              style={S.input}
              placeholder={ui.prizePlaceholder}
              value={newChal.prize}
              onChange={(e) => setNewChal({ ...newChal, prize: e.target.value })}
            />
          </InputGroup>

          <InputGroup label={ui.howToCollectPrize}>
            <textarea
              style={{ ...S.input, height: 70 }}
              placeholder={ui.prizeInstructionsPlaceholder}
              value={newChal.prize_collection_instructions}
              onChange={(e) =>
                setNewChal({ ...newChal, prize_collection_instructions: e.target.value })
              }
            />
          </InputGroup>

          <InputGroup label={ui.details}>
            <textarea
              style={{ ...S.input, height: 70 }}
              placeholder={ui.challengeDetailsPlaceholder}
              value={newChal.details}
              onChange={(e) => setNewChal({ ...newChal, details: e.target.value })}
            />
          </InputGroup>

          <InputGroup label={ui.imageUrl}>
            <input
              style={S.input}
              placeholder="https://..."
              value={newChal.image}
              onChange={(e) => setNewChal({ ...newChal, image: e.target.value })}
            />
          </InputGroup>

          <div style={{ gridColumn: "1 / -1" }}>
            <div style={{ ...S.h3, margin: "6px 0 6px 0" }}>{ui.qrCode}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
              <InputGroup label={ui.qrPayload}>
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
                  {ui.generate}
                </button>
                <button type="button" style={S.btn} onClick={copyChallengeQrPayload}>
                  {ui.copy}
                </button>
                <button type="button" style={S.btn} onClick={downloadChallengeQrSvg}>
                  {ui.downloadSvg}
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
                {ui.qrPreviewPrompt}
              </div>
            )}
          </div>

          <InputGroup label={ui.startDateTime}>
            <input
              style={S.input}
              type="datetime-local"
              value={newChal.start_date}
              onChange={(e) => setNewChal({ ...newChal, start_date: e.target.value })}
            />
          </InputGroup>

          <InputGroup label={ui.endDateTime}>
            <input
              style={S.input}
              type="datetime-local"
              value={newChal.end_date}
              onChange={(e) => setNewChal({ ...newChal, end_date: e.target.value })}
            />
          </InputGroup>

          <div style={{ gridColumn: "1 / -1", marginTop: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <div style={{ ...S.h3, margin: 0 }}>{ui.tasks}</div>
              <button style={S.btn} onClick={addTask} type="button">
                {ui.addTask}
              </button>
            </div>

            {newChal.tasks.length === 0 ? (
              <div style={{ ...S.muted, padding: 8, background: T.surface, borderRadius: 10, border: `1px dashed ${T.border}` }}>
                {ui.noTasksYet}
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
                      <InputGroup label={ui.taskIdUnique}>
                        <input
                          style={S.input}
                          value={t.id || ""}
                          onChange={(e) => updateTask(idx, { id: e.target.value })}
                          placeholder={ui.taskIdPlaceholder}
                        />
                      </InputGroup>

                      <InputGroup label={ui.stopTaskTitle}>
                        <input
                          style={S.input}
                          value={t.title || ""}
                          onChange={(e) => updateTask(idx, { title: e.target.value })}
                          placeholder={ui.stopTaskTitlePlaceholder}
                        />
                      </InputGroup>

                      <InputGroup label={ui.pointsAssigned}>
                        <input
                          type="number"
                          min="0"
                          style={S.input}
                          value={t.points_assigned ?? 0}
                          onChange={(e) => updateTask(idx, { points_assigned: e.target.value })}
                          placeholder={ui.pointsPlaceholder}
                        />
                      </InputGroup>

                      <InputGroup label={ui.approverNamesTaskLevelMultiple}>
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
                            placeholder={ui.typeNameThenClickAdd}
                          />
                          <button type="button" style={S.smallBtn} onClick={() => addTaskApproverName(idx)}>
                            {ui.add}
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
                                aria-label={`${ui.remove} approver ${name}`}
                                title={ui.remove}
                              >
                                x
                              </button>
                            </span>
                          ))}
                          {(Array.isArray(t.approver_name) ? t.approver_name : []).length === 0 && (
                            <span style={{ opacity: 0.7 }}>{ui.noTaskApproversYet}</span>
                          )}
                        </div>
                      </InputGroup>

                      <InputGroup label={ui.approverCompanyTaskLevel}>
                        <input
                          style={S.input}
                          value={t.approver_company_name || ""}
                          onChange={(e) => updateTask(idx, { approver_company_name: e.target.value })}
                          placeholder={ui.approverCompanyPlaceholder}
                        />
                      </InputGroup>

                      <InputGroup label={ui.approverWhatsappTaskLevel}>
                        <input
                          style={S.input}
                          value={t.approver_whatsapp_number || ""}
                          onChange={(e) => updateTask(idx, { approver_whatsapp_number: e.target.value })}
                          placeholder="+1 246 ..."
                        />
                      </InputGroup>
                    </div>

                    <InputGroup label={ui.taskDescriptionInstructions}>
                      <textarea
                        style={{ ...S.input, height: 80 }}
                        value={t.description || ""}
                        onChange={(e) => updateTask(idx, { description: e.target.value })}
                        placeholder={ui.taskDescriptionPlaceholder}
                      />
                    </InputGroup>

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
              {ui.createChallenge}
            </button>
          </div>
        </div>

        <EntitySmartTable
          S={S}
          columns={ui.challengeColumns}
          rows={challenges}
          ui={ui}
        />
      </div>
    );
  }

  if (activeTab === "Reviews") {
    return (
      <>
        <div style={S.card}>
          <CardTitle icon={MessageSquareQuote} label={ui.customerReviews} S={S} />
          {reviews.length === 0 ? (
            <div style={S.muted}>{ui.noData}</div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} style={{border:`1px solid ${T.border}`, background: T.surfaceStrong, color: T.text, padding:10, marginBottom:10, borderRadius:8}}>
                <b>{r.reviewer_name || ui.guest}</b>: {r.text}
              </div>
            ))
          )}
        </div>

        <div style={{...S.card, marginTop: 20}}>
          <CardTitle icon={ScrollText} label={ui.customReviewFormBuilder} S={S} />
          <p style={{...S.muted, marginBottom: 20}}>{ui.reviewBuilderDescription}</p>

          <div style={{ display: "flex", gap: 15, marginBottom: 20, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 240 }}>
              <InputGroup label={ui.activitiesRegister}>
                <select
                  style={S.select}
                  value={selectedReviewActivityId}
                  onChange={(e) => setSelectedReviewActivityId(e.target.value)}
                >
                  <option value="">{ui.providerWideTemplate}</option>
                  {activities.map((activity) => (
                    <option key={activity.id} value={activity.id}>
                      {activity.title || activity.name || `${ui.activity} ${activity.id}`}
                    </option>
                  ))}
                </select>
              </InputGroup>
            </div>
            <div style={{ flex: 2 }}>
              <InputGroup label={ui.questionText}>
                <input 
                  style={S.input} 
                  value={newQuestionText} 
                  onChange={(e) => setNewQuestionText(e.target.value)} 
                  placeholder={ui.questionPlaceholder} 
                />
              </InputGroup>
            </div>
            <div style={{ flex: 1 }}>
              <InputGroup label={ui.answerType}>
                <select 
                  style={S.select} 
                  value={newQuestionType} 
                  onChange={(e) => setNewQuestionType(e.target.value)}
                >
                  <option value="yes_no">{ui.yes} / {ui.no}</option>
                  <option value="rating">{ui.ratingLabel}</option>
                  <option value="short_answer">{ui.shortAnswerLabel}</option>
                </select>
              </InputGroup>
            </div>
            <button style={{...S.btnPrimary, height: "42px", marginBottom: "10px"}} onClick={handleAddReviewQuestion}>
              {ui.add}
            </button>
          </div>

          {reviewQuestions.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
              {reviewQuestions.map((q, idx) => (
                <div key={q.id} style={{ padding: 12, borderRadius: 8, background: T.surfaceStrong, border: `1px solid ${T.border}`, color: T.text, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <span style={{ fontWeight: "800", marginRight: 10, color: T.textMuted }}>Q{idx + 1}:</span>
                    <span style={{ fontWeight: "500" }}>{q.text}</span>
                    <span style={{ fontSize: 11, color: T.textMuted, marginLeft: 12, background: T.surface, border: `1px solid ${T.border}`, padding: "3px 8px", borderRadius: 12, textTransform: "uppercase", fontWeight: "700" }}>
                      {q.type === 'yes_no'
                        ? `${ui.yes} / ${ui.no}`
                        : q.type === 'rating'
                          ? ui.ratingLabel
                          : ui.shortAnswerLabel}
                    </span>
                  </div>
                  <button style={{...S.btn, padding: "4px 8px", fontSize: 12}} onClick={() => handleRemoveReviewQuestion(q.id)}>{ui.remove}</button>
                </div>
              ))}
            </div>
          ) : (
              <div style={{ ...S.muted, padding: 15, background: T.surface, borderRadius: 10, border: `1px dashed ${T.border}`, marginBottom: 20 }}>
                {ui.noCustomQuestions}
              </div>
          )}

          <div style={{ borderTop: `1px solid ${T.border}`, paddingTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 15 }}>
            <div style={S.muted}>
              {ui.shareLink}: <b style={{color: T.text}}>https://yourdomain.com/feedback/{user?.id || 'provider'}</b>
            </div>
            <button style={S.btnPrimary} onClick={handleSaveReviewForm}>{ui.saveFormTemplate}</button>
          </div>
        </div>
      </>
    );
  }
  if (activeTab === "Advice (AI)")
    return (
      <div style={S.card}>
        <CardTitle icon={Lightbulb} label={ui.aiAdvice} S={S} />
        {aiInsightsLoading ? <div style={{ ...S.muted, marginBottom: 10 }}>{ui.generatingFreshInsight}</div> : null}
        {aiInsightsError ? <div style={{ color: "#ef4444", fontSize: 12, fontWeight: 700, marginBottom: 10 }}>{aiInsightsError}</div> : null}
        {advice.length === 0 && !aiInsightsLoading ? <div style={S.muted}>{ui.noData}</div> : null}
        {advice.map((a) => (
          <div key={a.id} style={{ border:`1px solid ${T.border}`, background: T.surfaceStrong, color: T.text, padding:10, marginBottom:10, borderRadius:8 }}>
            <b>{a.title}</b>: {a.text}
          </div>
        ))}
      </div>
    );
  if (activeTab === "Analytics")
    return (
      <div style={S.card}>
        <CardTitle icon={BarChart3} label={ui.analytics} S={S} />
        <div style={{ marginTop: 12, ...S.grid3 }}>
          <StatCard S={S} icon={BarChart3} title={ui.utilization} value={`${analytics.utilization}%`} />
          <StatCard S={S} icon={Star} title={ui.avgRating} value={analytics.avgRating ?? ui.notApplicable} />
          <StatCard S={S} icon={TentTree} title={ui.topActivity} value={analytics.topActivity} />
        </div>
        {aiInsightsLoading ? <div style={{ ...S.muted, marginTop: 14 }}>{ui.refreshingAiAdvice}</div> : null}
        {aiInsightsError ? <div style={{ marginTop: 12, color: "#ef4444", fontWeight: 700, fontSize: 12 }}>{aiInsightsError}</div> : null}
      </div>
    );
  return null;
}

const YEAR_MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const YEAR_WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const ActivitiesCalendarGrid = ({ bookings, currentYear, currentMonth, onNextMonth, onPrevMonth, S, ui = ACTIVITIES_UI }) => {
  const currentMonthLabel = (ui.monthNames || ACTIVITIES_UI.monthNames)[currentMonth] || ui.month;
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const cells = [];

  for (let i = 0; i < firstDay; i += 1) {
    cells.push(<div key={`empty-${currentYear}-${currentMonth}-${i}`} style={{ background: "transparent" }} />);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayBookings = bookings.filter((booking) => booking.calendar_date === dateStr);
    const hasBooking = dayBookings.length > 0;
    const visibleBookings = dayBookings.slice(0, 3);
    const hiddenCount = Math.max(0, dayBookings.length - visibleBookings.length);

    cells.push(
      <div
        key={dateStr}
        style={{
          minHeight: 120,
          border: hasBooking ? `1px solid ${T.accent}` : `1px solid ${T.border}`,
          borderRadius: 8,
          padding: 8,
          background: hasBooking ? T.accentSoft : T.surfaceStrong,
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        <div
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: hasBooking ? T.accent : T.textMuted,
            marginBottom: 4,
          }}
        >
          {day}
        </div>

        {visibleBookings.map((booking, index) => (
          <div
            key={`${booking.id || booking.guest_name}-${index}`}
            style={{
              fontSize: 10,
              background: booking.status === "Confirmed" ? T.surface : T.accentSoft,
              color: booking.status === "Confirmed" ? T.text : T.accent,
              border: booking.status === "Confirmed" ? `1px solid ${T.border}` : `1px solid ${T.accent}`,
              padding: "4px 6px",
              borderRadius: 6,
              fontWeight: 700,
              lineHeight: 1.3,
              boxShadow: T.shadow,
            }}
            title={`${booking.time || "Scheduled"} • ${booking.guest_name} • ${booking.activity}`}
          >
            <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {booking.time || "Scheduled"} • {booking.guest_name}
            </div>
            <div style={{ fontSize: 9, opacity: 0.8, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {booking.activity}
            </div>
          </div>
        ))}

        {hiddenCount > 0 ? (
          <div style={{ fontSize: 10, color: T.textMuted, fontWeight: 700 }}>
            +{hiddenCount} {ui.more}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div style={{ marginTop: 15 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 15, flexWrap: "wrap" }}>
        <button type="button" onClick={onPrevMonth} style={{ ...S.btn, padding: "6px 12px" }}>
          {"<"} {ui.prevMonth}
        </button>
        <div style={{ fontWeight: 800, fontSize: 16, color: T.text, textAlign: "center" }}>
          {currentMonthLabel} {currentYear}
        </div>
        <button type="button" onClick={onNextMonth} style={{ ...S.btn, padding: "6px 12px" }}>
          {ui.nextMonth} {">"}
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          textAlign: "center",
          fontSize: 11,
          fontWeight: 800,
          color: T.textMuted,
          marginBottom: 10,
          textTransform: "uppercase",
          gap: 6,
        }}
      >
        {(ui.weekdayNames || ACTIVITIES_UI.weekdayNames).map((weekday) => (
          <div key={`${currentMonthLabel}-${weekday}`}>{weekday}</div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
        {cells}
      </div>
    </div>
  );
};

const ActivitiesYearCalendarGrid = ({ bookings, currentYear, onNextYear, onPrevYear, S, ui = ACTIVITIES_UI }) => {
  return (
    <div style={{ marginTop: 15 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 18,
          flexWrap: "wrap",
        }}
      >
        <button type="button" onClick={onPrevYear} style={{ ...S.btn, padding: "6px 12px" }}>
          {"<"} {ui.prevYear}
        </button>
        <div style={{ fontWeight: 800, fontSize: 18, color: T.text, textAlign: "center" }}>
          {currentYear} {ui.yearCalendar}
        </div>
        <button type="button" onClick={onNextYear} style={{ ...S.btn, padding: "6px 12px" }}>
          {ui.nextYear} {">"}
        </button>
      </div>

      <div style={{ ...S.muted, marginBottom: 16 }}>
        {ui.showingAllMonths} {currentYear}.
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 14,
        }}
      >
        {(ui.monthNames || ACTIVITIES_UI.monthNames).map((monthLabel, monthIndex) => (
          <ActivitiesYearMonthCalendar
            key={`${currentYear}-${monthLabel}`}
            bookings={bookings}
            monthIndex={monthIndex}
            monthLabel={monthLabel}
            year={currentYear}
            ui={ui}
          />
        ))}
      </div>
    </div>
  );
};

const ActivitiesYearMonthCalendar = ({ bookings, monthIndex, monthLabel, year, ui = ACTIVITIES_UI }) => {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const cells = [];

  for (let i = 0; i < firstDay; i += 1) {
    cells.push(<div key={`empty-${monthLabel}-${i}`} style={{ minHeight: 58 }} />);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayBookings = bookings.filter((booking) => booking.calendar_date === dateStr);
    const hasBooking = dayBookings.length > 0;
    const visibleBookings = dayBookings.slice(0, 2);
    const hiddenCount = Math.max(0, dayBookings.length - visibleBookings.length);

    cells.push(
      <div
        key={dateStr}
        style={{
          minHeight: 58,
          border: hasBooking ? `1px solid ${T.accent}` : `1px solid ${T.border}`,
          borderRadius: 8,
          padding: 6,
          background: hasBooking ? T.accentSoft : T.surfaceStrong,
          display: "flex",
          flexDirection: "column",
          gap: 4,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            color: hasBooking ? T.accent : T.textMuted,
            lineHeight: 1,
          }}
        >
          {day}
        </div>

        {visibleBookings.map((booking, index) => (
          <div
            key={`${booking.id || booking.guest_name}-${index}`}
            style={{
              fontSize: 9,
              background: booking.status === "Confirmed" ? T.surface : T.accentSoft,
              color: booking.status === "Confirmed" ? T.text : T.accent,
              border: booking.status === "Confirmed" ? `1px solid ${T.border}` : `1px solid ${T.accent}`,
              padding: "2px 4px",
              borderRadius: 999,
              fontWeight: 700,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={`${booking.time || "Scheduled"} • ${booking.guest_name}`}
          >
            {booking.guest_name}
          </div>
        ))}

        {hiddenCount > 0 ? (
          <div style={{ fontSize: 9, color: T.textMuted, fontWeight: 700 }}>
            +{hiddenCount} {ui.more}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      style={{
        border: `1px solid ${T.border}`,
        borderRadius: 14,
        background: T.surface,
        padding: 12,
        boxShadow: T.shadow,
      }}
    >
      <div style={{ fontWeight: 900, fontSize: 15, color: T.text, marginBottom: 10 }}>
        {monthLabel}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          textAlign: "center",
          fontSize: 10,
          fontWeight: 800,
          color: T.textMuted,
          marginBottom: 8,
          textTransform: "uppercase",
          gap: 4,
        }}
      >
        {(ui.weekdayNames || ACTIVITIES_UI.weekdayNames).map((weekday) => (
          <div key={`${monthLabel}-${weekday}`}>{weekday}</div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {cells}
      </div>
    </div>
  );
};

