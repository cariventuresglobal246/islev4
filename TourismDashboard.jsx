import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

// ✅ FRONTEND Supabase client (anon key)
import { supabase } from "./lib/supabaseClient";
import { getLiveAccessToken, getStoredAccessToken } from "./authToken";
import { TOURISM_TRIP_RESET_EVENT, hasTourismTripEnded } from "./tourismTripReset";
import { getStoredSelectedTourismCountryName } from "./tourismCountries";
import { getTourismText, normalizeTourismLanguage } from "./tourismCopy";

// Tabs
import ChallengesTab from "./touristtabs/ChallengesTab";
import AutoBookingTab from "../AutoBookingTab"; 
import TasksTab from "./touristtabs/TasksTab"; 
import ProgressTab from "./touristtabs/ProgressTab";
import CollaborationTab from "./touristtabs/CollaborationTab";
import AutomationTab from "./touristtabs/AutomationTab";
import MotivationTab from "./touristtabs/MotivationTab";
import SurveyTab from "./touristtabs/SurveyTab";
import MyTrip from "./touristtabs/MyTrip"; 

// API base (works in dev + prod)
const API_BASE = (import.meta?.env?.VITE_API_URL || '').replace(/\/$/, '');

const DASHBOARD_TAB_COPY = {
  en: {
    myTrip: "My Trip",
    myActivities: "My Activities",
    challenges: "Challenges",
    collaboration: "Collaboration",
    myTripDesc: "Autobooking + Tasks + Calendar (combined)",
    challengesDesc: "Incentives + territory + leaderboards",
    collaborationDesc: "Groups + approvals + decisions + spending + group challenges",
    exit: "Exit",
    auth: "Auth",
    sessionActive: "session active",
    notLoggedIn: "not logged in",
  },
  es: {
    myTrip: "Mi viaje",
    myActivities: "Mis actividades",
    challenges: "Desafios",
    collaboration: "Colaboracion",
    myTripDesc: "Reservas automaticas + tareas + calendario",
    challengesDesc: "Incentivos + territorio + clasificaciones",
    collaborationDesc: "Grupos + aprobaciones + decisiones + gastos + desafios grupales",
    exit: "Salir",
    auth: "Autenticacion",
    sessionActive: "sesion activa",
    notLoggedIn: "sin iniciar sesion",
  },
  fr: {
    myTrip: "Mon voyage",
    myActivities: "Mes activites",
    challenges: "Defis",
    collaboration: "Collaboration",
    myTripDesc: "Reservation automatique + taches + calendrier",
    challengesDesc: "Incitations + territoire + classements",
    collaborationDesc: "Groupes + validations + decisions + depenses + defis de groupe",
    exit: "Quitter",
    auth: "Auth",
    sessionActive: "session active",
    notLoggedIn: "non connecte",
  },
  ht: {
    myTrip: "Vwayaj mwen",
    myActivities: "Aktivite mwen",
    challenges: "Defi",
    collaboration: "Kolaborasyon",
    myTripDesc: "Rezervasyon otomatik + travay + kalandriye",
    challengesDesc: "Ankourajman + teritwa + klasman",
    collaborationDesc: "Gwoup + apwobasyon + desizyon + depans + defi gwoup",
    exit: "Soti",
    auth: "Otantifikasyon",
    sessionActive: "sesyon aktif",
    notLoggedIn: "pa konekte",
  },
  nl: {
    myTrip: "Mijn reis",
    myActivities: "Mijn activiteiten",
    challenges: "Uitdagingen",
    collaboration: "Samenwerking",
    myTripDesc: "Autoboeking + taken + kalender",
    challengesDesc: "Incentives + gebied + ranglijsten",
    collaborationDesc: "Groepen + goedkeuringen + beslissingen + uitgaven + groepsuitdagingen",
    exit: "Afsluiten",
    auth: "Auth",
    sessionActive: "sessie actief",
    notLoggedIn: "niet ingelogd",
  },
  pap: {
    myTrip: "Mi biahe",
    myActivities: "Mi aktivitetnan",
    challenges: "Retonan",
    collaboration: "Kolaborashon",
    myTripDesc: "Reserva outomatiko + tarea + kalènder",
    challengesDesc: "Incentivonan + teritorio + klasifikashon",
    collaborationDesc: "Gruponan + aprobashon + desishon + gastonan + retonan di grupo",
    exit: "Sali",
    auth: "Auth",
    sessionActive: "seshon aktivo",
    notLoggedIn: "no a login",
  },
};


export default function TouristDashboard({ voiceTarget = null }) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const tourismLanguage = normalizeTourismLanguage(i18n.resolvedLanguage || i18n.language || "en");
  const dashboardText = React.useCallback(
    (key, fallbackKey = key) =>
      DASHBOARD_TAB_COPY[tourismLanguage]?.[key] ||
      DASHBOARD_TAB_COPY.en[key] ||
      getTourismText(tourismLanguage, fallbackKey) ||
      t(fallbackKey),
    [i18n.language, i18n.resolvedLanguage, t, tourismLanguage]
  );
  const selectedCountryName = useMemo(
    () => getStoredSelectedTourismCountryName("Barbados"),
    []
  );

  // ----- UI State -----
  const [activeTab, setActiveTab] = useState("Challenges");
  const [moodOpen, setMoodOpen] = useState(false);
  const [selectedMood, setSelectedMood] = useState("chill");
  const [surveyOpen, setSurveyOpen] = useState(false);

  // ✅ Supabase access token (JWT) for Axios -> backend -> Supabase RLS
  const [accessToken, setAccessToken] = useState(() => getStoredAccessToken());
  const [travelerType, setTravelerType] = useState("tourist");
  const [viewportWidth, setViewportWidth] = useState(() => (typeof window !== "undefined" ? window.innerWidth : 1280));

  useEffect(() => {
    let alive = true;

    // Initial load
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!alive) return;
        setAccessToken(data?.session?.access_token ?? (await getLiveAccessToken()));
      })
      .catch((err) => {
        console.error("Supabase getSession error:", err);
      });

    // Listen for login / refresh / logout
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccessToken(session?.access_token ?? getStoredAccessToken());
    });

    return () => {
      alive = false;
      listener?.subscription?.unsubscribe?.();
    };
  }, []);

  const API_ROOT = import.meta.env.VITE_API_URL || "";
  const ONBOARDING_BASE = API_ROOT
    ? `${API_ROOT.replace(/\/$/, "")}/api/tourism-onboarding`
    : "/api/tourism-onboarding";
  const myTripKey = travelerType === "local" ? "My Activities" : "My Trip";

  // The orb-avatar can open this unchanged dashboard through a spoken intent.
  // Keep the route's normal default when no voice target is supplied.
  useEffect(() => {
    if (voiceTarget === "my-trip") setActiveTab(myTripKey);
    if (voiceTarget === "challenges") setActiveTab("Challenges");
    if (voiceTarget === "collaboration") setActiveTab("Collaboration");
  }, [myTripKey, voiceTarget]);
  const T = {
    bg: "var(--theme-bg)",
    surface: "var(--theme-surface)",
    surfaceStrong: "var(--theme-surface-strong)",
    surfaceMuted: "var(--theme-surface-muted)",
    text: "var(--theme-text)",
    textSoft: "var(--theme-text-soft)",
    textMuted: "var(--theme-text-muted)",
    border: "var(--theme-border)",
    accent: "var(--theme-accent)",
    accentStrong: "var(--theme-accent-strong)",
    accentSoft: "var(--theme-accent-soft)",
    nav: "var(--theme-nav-bg)",
    navText: "var(--theme-nav-text)",
    shadow: "var(--theme-shadow)",
  };
  const isPhone = viewportWidth < 720;
  const isCompact = viewportWidth < 960;
  const isMedium = viewportWidth < 1180;

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    const handleTourismTripReset = () => {
      setTravelerType("tourist");
    };

    window.addEventListener(TOURISM_TRIP_RESET_EVENT, handleTourismTripReset);
    return () => {
      window.removeEventListener(TOURISM_TRIP_RESET_EVENT, handleTourismTripReset);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const loadTravelerType = async () => {
      if (!accessToken) return;
      try {
        const tripUrl = `${ONBOARDING_BASE}/trip?${new URLSearchParams({
          country: selectedCountryName,
        }).toString()}`;
        const res = await fetch(tripUrl, {
          method: "GET",
          headers: { Authorization: `Bearer ${accessToken}` },
          credentials: "include",
        });
        if (!res.ok) return;
        const data = await res.json();
        const root = Array.isArray(data) ? (data[0] || {}) : (data || {});
        if (!root?.found || hasTourismTripEnded(root?.trip?.end_date || root?.end_date || root?.endDate)) {
          if (alive) setTravelerType("tourist");
          return;
        }
        const trip = root.trip || root;
        const tt = root.travelerType || trip.travelerType || root.traveler_type || trip.traveler_type || "tourist";
        if (alive) setTravelerType(String(tt || "tourist"));
      } catch (e) {
        console.warn("Could not load traveler type", e);
      }
    };
    loadTravelerType();
    return () => {
      alive = false;
    };
  }, [accessToken, ONBOARDING_BASE, selectedCountryName]);


  // ----- Fake Data: Challenges (Kept for reference/fallback) -----
  const challenges = useMemo(
    () => ({
      government: [
        {
          id: "gov-1",
          title: "Clean Coastline Challenge",
          type: "Incentive (Reward)",
          audience: "All",
          region: "Barbados",
          reward: "Free museum pass",
          points: 250,
          description: "Join a beach cleanup, check in, and upload a photo. Earn points + a reward voucher.",
        },
        // ... (rest of your original dummy data kept intact)
      ],
      // ... (other categories)
    }),
    []
  );

  const incentiveLeaderboard = useMemo(
    () => [
      { rank: 1, name: "Barbados Tourism Authority", creatorType: "Gov", points: 8120 },
      { rank: 2, name: "CVG Challenges", creatorType: "CVG", points: 7450 },
      { rank: 3, name: "Island Adventures Co.", creatorType: "Tourism Entity", points: 7010 },
      { rank: 4, name: "Local Eats Collective", creatorType: "Tourism Entity", points: 6220 },
    ],
    []
  );

  const shoppingHunt = useMemo(
    () => [
      {
        item: "Handmade Pottery",
        authenticSpots: [
          { name: "Craft Market (Bridgetown)", price: "$35–$60", note: "Certified local artisans" },
          { name: "St. Lawrence Craft Row", price: "$30–$70", note: "More variety, bargain friendly" },
        ],
        bestValue: "Craft Market (Bridgetown)",
      },
      // ... (rest of shopping data)
    ],
    []
  );

  // ----- Fake Data: Tasks / Kanban -----
  const [tasks, setTasks] = useState(() => [
    {
      id: "t1",
      title: "Book Airport Transfer",
      priority: "Must-Do",
      column: "Planning",
      subtasks: ["Compare options", "Confirm payment", "Save reservation number"],
      recurring: false,
      timeboxMins: 20,
    },
    {
      id: "t2",
      title: "Try Cou-Cou & Flying Fish",
      priority: "Nice-to-Have",
      column: "On Island",
      subtasks: ["Pick restaurant", "Go before 7pm", "Rate meal"],
      recurring: false,
      timeboxMins: 90,
    },
    // ... (rest of tasks)
  ]);

  const kanbanColumns = useMemo(() => ["Planning", "On Island", "Completed", "Wishlist"], []);

  const tripProgress = useMemo(() => {
    const total = tasks.length || 1;
    const done = tasks.filter((t) => t.column === "Completed").length;
    return Math.round((done / total) * 100);
  }, [tasks]);

  // ----- Budget Tracker (Fake) -----
  const [budget] = useState(() => ({
    total: 2500,
    spent: 980,
    categories: [
      { name: "Food", amount: 320 },
      { name: "Transport", amount: 180 },
      { name: "Activities", amount: 410 },
      { name: "Shopping", amount: 70 },
    ],
  }));

  const budgetStatus = useMemo(() => {
    const remaining = budget.total - budget.spent;
    return {
      remaining,
      pct: Math.min(100, Math.round((budget.spent / budget.total) * 100)),
      underOver: remaining >= 0 ? "Under budget" : "Over budget",
    };
  }, [budget]);

  const [notifications, setNotifications] = useState(() => [
    { id: "n1", type: "smart", text: "It’s sunset near the beach you liked — want to go now?" },
    { id: "n2", type: "culture", text: "Tipping prompt: many places appreciate 10% if service isn’t included." },
  ]);

  useEffect(() => {
    const interval = setInterval(() => {
      const samples = [
        "Wellness: Hydrate—today looks warm and active.",
        "Wellness: Re-apply sunscreen if you’ve been outside.",
        "Wellness: Take a rest break—high-activity day detected.",
      ];
      const pick = samples[Math.floor(Math.random() * samples.length)];
      setNotifications((prev) => [{ id: `n-${Date.now()}`, type: "wellness", text: pick }, ...prev].slice(0, 8));
    }, 45000);

    return () => clearInterval(interval);
  }, []);

  const moveTask = (taskId, nextColumn) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, column: nextColumn } : t)));
  };

  const downloadOfflinePack = () => {
    const pack = {
      itinerary: [
        { day: 1, plan: ["Check-in", "Beach walk", "Dinner"] },
        { day: 2, plan: ["Snorkeling", "Local lunch", "Sunset spot"] },
      ],
      tasks,
      maps: ["Offline map placeholder: Barbados hotspots"],
      createdAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "isleai_offline_pack.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  // ----- UI Styles (Original) -----
  const S = {
    page: {
      width: "100%",
      minHeight: "100dvh",
      background: T.bg,
      overflowX: "hidden",
      position: "relative",
      fontFamily: "var(--theme-font-body, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif)",
      color: T.text,
    },
    topbar: {
      minHeight: 60,
      borderBottom: `1px solid ${T.border}`,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 12,
      padding: isPhone ? "12px 14px" : "10px 16px",
      background: T.nav,
      color: T.navText,
      position: "sticky",
      top: 0,
      zIndex: 10,
      backdropFilter: "blur(14px)",
    },
    brand: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" },
    badge: {
      fontSize: 12,
      padding: "4px 10px",
      borderRadius: 999,
      border: `1px solid ${T.border}`,
      background: T.surfaceStrong,
      display: "inline-flex",
      alignItems: "center",
      flexWrap: "wrap",
    },
    body: {
      display: "grid",
      gridTemplateColumns: isCompact ? "1fr" : "minmax(240px, 260px) minmax(0, 1fr)",
      minHeight: isCompact ? "auto" : "calc(100dvh - 60px)",
    },
    left: {
      borderRight: isCompact ? "none" : `1px solid ${T.border}`,
      borderBottom: isCompact ? `1px solid ${T.border}` : "none",
      padding: isPhone ? 12 : 14,
      overflowY: isCompact ? "visible" : "auto",
      background: T.surface,
    },
    main: {
      minWidth: 0,
      padding: isPhone ? 12 : 16,
      overflowX: "auto",
      overflowY: isCompact ? "visible" : "auto",
      background: "transparent",
    },
    card: {
      border: `1px solid ${T.border}`,
      borderRadius: 14,
      background: T.surface,
      boxShadow: T.shadow,
      padding: isPhone ? 12 : 14,
      marginBottom: 14,
      color: T.text,
      minWidth: 0,
    },
    h1: { margin: 0, fontSize: 16, fontWeight: 800 },
    h2: { margin: "0 0 10px 0", fontSize: 14, fontWeight: 800 },
    muted: { color: T.textMuted, fontSize: 12 },
    tabs: {
      display: "grid",
      gap: 8,
      marginTop: 10,
      gridTemplateColumns: isCompact ? "repeat(auto-fit, minmax(180px, 1fr))" : "1fr",
    },
    tabBtn: (on) => ({
      width: "100%",
      minWidth: 0,
      textAlign: "left",
      padding: "10px 12px",
      borderRadius: 12,
      border: `1px solid ${T.border}`,
      background: on ? T.accentSoft : T.surfaceStrong,
      color: on ? T.accent : T.text,
      fontWeight: 800,
      cursor: "pointer",
    }),
    row: { display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" },
    pill: {
      fontSize: 12,
      padding: "4px 10px",
      borderRadius: 999,
      border: `1px solid ${T.border}`,
      background: T.surfaceStrong,
      fontWeight: 700,
      whiteSpace: "normal",
    },
    btn: {
      padding: "10px 12px",
      borderRadius: 12,
      border: `1px solid color-mix(in srgb, ${T.navText} 18%, transparent)`,
      background: `color-mix(in srgb, ${T.navText} 12%, ${T.nav} 88%)`,
      color: T.navText,
      cursor: "pointer",
      fontWeight: 800,
      boxShadow: "0 10px 24px rgba(15, 23, 42, 0.12)",
    },
    btnPrimary: {
      padding: "10px 12px",
      borderRadius: 12,
      border: `1px solid ${T.accent}`,
      background: T.accentSoft,
      cursor: "pointer",
      fontWeight: 900,
      color: T.accent,
    },
    grid2: {
      display: "grid",
      gridTemplateColumns: isPhone ? "1fr" : "repeat(2, minmax(0, 1fr))",
      gap: 12,
    },
    grid3: {
      display: "grid",
      gridTemplateColumns: isPhone ? "1fr" : isMedium ? "repeat(2, minmax(0, 1fr))" : "repeat(3, minmax(0, 1fr))",
      gap: 12,
    },
    modalBackdrop: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.45)",
      display: "grid",
      placeItems: "center",
      zIndex: 5000,
      padding: 16,
    },
    modal: {
      width: "min(720px, 100%)",
      maxHeight: "min(85dvh, 100%)",
      overflow: "auto",
      borderRadius: 16,
      background: T.surface,
      border: `1px solid ${T.border}`,
      boxShadow: T.shadow,
      padding: 16,
      color: T.text,
    },
    table: { width: "100%", borderCollapse: "collapse", fontSize: isPhone ? 12 : 13 },
    th: { textAlign: "left", padding: "10px 8px", borderBottom: `1px solid ${T.border}` },
    td: { padding: "10px 8px", borderBottom: `1px solid ${T.border}`, verticalAlign: "top" },
    mini: { fontSize: 12, color: T.textMuted },
    kanban: {
      display: "grid",
      gridTemplateColumns: isPhone ? "1fr" : isCompact ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))",
      gap: 12,
    },
    col: {
      border: `1px solid ${T.border}`,
      borderRadius: 14,
      padding: 10,
      background: T.surface,
      minHeight: 220,
      minWidth: 0,
    },
    task: {
      border: `1px solid ${T.border}`,
      borderRadius: 12,
      padding: 10,
      background: T.surfaceStrong,
      marginBottom: 10,
    },
    select: {
      padding: "8px 10px",
      borderRadius: 12,
      border: `1px solid ${T.border}`,
      background: T.surfaceStrong,
      color: T.text,
      fontWeight: 700,
      width: isPhone ? "100%" : "auto",
      maxWidth: "100%",
    },
  };

  const moodRecommendations = useMemo(() => {
    const base = {
      chill: ["Beach lounge + light snorkeling", "Spa / wellness hour", "Sunset viewpoint + quiet dinner"],
      explore: ["Heritage site tour + local museum", "North coast scenic drive", "Craft market + authentic shopping hunt"],
      party: ["Night market / street food", "Live music venue", "Late-night beach walk (safe zones)"],
    };
    return base[selectedMood] || base.chill;
  }, [selectedMood]);

  const [survey, setSurvey] = useState({
    accommodation: 5,
    activities: 4,
    countryOverall: 5,
    notes: "",
  });

  const renderContent = () => {
    switch (activeTab) {
      case "Challenges":
        return (
          // ✅ FIX: Pass accessToken so real data loads
          <ChallengesTab
            S={S}
            accessToken={accessToken}
            apiBase="/api/tourist"
            selectedCountryName={selectedCountryName}
            // (Old props kept in case you revert to dummy data later)
            challenges={challenges}
            incentiveLeaderboard={incentiveLeaderboard}
            shoppingHunt={shoppingHunt}
          />
        );

      case myTripKey:
        return (
          <MyTrip
            S={S}
            accessToken={accessToken}
            apiBase="/tourist"
            selectedCountryName={selectedCountryName}
          />
        );

      case "Autobooking":
        return (
          <AutoBookingTab
            S={S}
            notifications={notifications}
            downloadOfflinePack={downloadOfflinePack}
            onOpenMood={() => setMoodOpen(true)}
          />
        );

      case "Tasks":
        return <TasksTab S={S} tasks={tasks} kanbanColumns={kanbanColumns} moveTask={moveTask} />;

      case "Progress":
        return <ProgressTab S={S} tripProgress={tripProgress} budget={budget} budgetStatus={budgetStatus} />;

      case "Collaboration":
        return <CollaborationTab S={S} />;

      case "Automation":
        return (
          <AutomationTab
            S={S}
            onAddNotification={() =>
              setNotifications((prev) =>
                [
                  { id: `n-${Date.now()}`, type: "smart", text: "Automation: Suggested a new task based on context (demo)." },
                  ...prev,
                ].slice(0, 8)
              )
            }
          />
        );

      case "Motivation":
        return <MotivationTab S={S} />;

      case "Survey":
        return <SurveyTab S={S} onOpenSurvey={() => setSurveyOpen(true)} />;

      default:
        return (
          // ✅ FIX: Default case updated too
          <ChallengesTab
            S={S}
            accessToken={accessToken}
            apiBase="/api/tourist"
            selectedCountryName={selectedCountryName}
            challenges={challenges}
            incentiveLeaderboard={incentiveLeaderboard}
            shoppingHunt={shoppingHunt}
          />
        );
    }
  };

  return (
    <div style={S.page}>
      <header style={S.topbar}>
        <div style={S.brand}>
          <button
            onClick={() => navigate("/chat")}
            title="Return to Baje"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              minHeight: 38,
              padding: "0 14px",
              borderRadius: 999,
              border: `1px solid color-mix(in srgb, ${T.navText} 18%, transparent)`,
              background: `color-mix(in srgb, ${T.navText} 12%, ${T.nav} 88%)`,
              color: T.navText,
              cursor: "pointer",
              fontSize: 0,
              fontWeight: 900,
              lineHeight: 1,
              boxShadow: "0 10px 24px rgba(15, 23, 42, 0.12)",
              backdropFilter: "blur(12px)",
            }}
          >
            ←
            <span style={{ fontSize: 14 }}>{dashboardText("exit")}</span>
          </button>
        </div>

        <div style={S.row} />
      </header>

      <div style={S.body}>
        <aside style={S.left}>
          <div style={S.card}>
            <div style={S.tabs}>
              {[
                { key: myTripKey, label: myTripKey === "My Activities" ? dashboardText("myActivities", "My Activities") : dashboardText("myTrip", "My Trip"), desc: dashboardText("myTripDesc") },
                { key: "Challenges", label: dashboardText("challenges", "Challenges"), desc: dashboardText("challengesDesc") },
                { key: "Collaboration", label: dashboardText("collaboration", "Collaboration"), desc: dashboardText("collaborationDesc") },
              ].map(({ key, label, desc }) => (
                <button
                  key={key}
                  style={S.tabBtn(activeTab === key)}
                  onClick={() => setActiveTab(key)}
                  title={desc}
                >
                  {label}
                  <div style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, marginTop: 4 }}>{desc}</div>
                </button>
              ))}
            </div>

            <div style={{ marginTop: 10, ...S.muted }}>
              {dashboardText("auth", "Auth")}: {accessToken ? dashboardText("sessionActive", "session active") : dashboardText("notLoggedIn", "not logged in")}
            </div>
          </div>
        </aside>

        <main style={S.main}>{renderContent()}</main>
      </div>

      {/* Mood Popup */}
      {moodOpen && (
        <div style={S.modalBackdrop} onClick={() => setMoodOpen(false)}>
          <div style={S.modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <div style={{ fontWeight: 1000, fontSize: 16 }}>{t("Mood-based Suggestions")}</div>
                <div style={S.muted}>{t("Choose a mood and get instant recommendations")}</div>
              </div>

              <button style={S.btn} onClick={() => setMoodOpen(false)}>
                {t("Close")}
              </button>
            </div>

            <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
              {["chill", "explore", "party"].map((m) => (
                <button key={m} style={m === selectedMood ? S.btnPrimary : S.btn} onClick={() => setSelectedMood(m)}>
                  {m === "chill" ? t("Chill day") : m === "explore" ? t("Explore day") : t("Party night")}
                </button>
              ))}
            </div>

            <div style={{ marginTop: 12, ...S.card }}>
              <h2 style={S.h2}>{t("Recommendations")}</h2>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                {moodRecommendations.map((x) => (
                  <li key={x}>{t(x)}</li>
                ))}
              </ul>
            </div>

            <div style={{ marginTop: 10, ...S.muted }}>{t("Later: hook these into your itinerary + maps + booking engine.")}</div>
          </div>
        </div>
      )}

      {/* End-of-Trip Survey Modal */}
      {surveyOpen && (
        <div style={S.modalBackdrop} onClick={() => setSurveyOpen(false)}>
          <div style={S.modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <div style={{ fontWeight: 1000, fontSize: 16 }}>{t("Trip Survey")}</div>
                <div style={S.muted}>{t("Rate accommodations, activities, and the country overall.")}</div>
              </div>

              <button style={S.btn} onClick={() => setSurveyOpen(false)}>
                {t("Close")}
              </button>
            </div>

            <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
              <div style={S.card}>
                <div style={{ fontWeight: 900, marginBottom: 6 }}>{t("Accommodations")}</div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={survey.accommodation}
                  onChange={(e) => setSurvey((s) => ({ ...s, accommodation: Number(e.target.value) }))}
                  style={{ width: "100%" }}
                />
                <div style={S.muted}>{t("Rating")}: {survey.accommodation}/5</div>
              </div>

              <div style={S.card}>
                <div style={{ fontWeight: 900, marginBottom: 6 }}>{t("Activities")}</div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={survey.activities}
                  onChange={(e) => setSurvey((s) => ({ ...s, activities: Number(e.target.value) }))}
                  style={{ width: "100%" }}
                />
                <div style={S.muted}>{t("Rating")}: {survey.activities}/5</div>
              </div>

              <div style={S.card}>
                <div style={{ fontWeight: 900, marginBottom: 6 }}>{t("Country Overall")}</div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={survey.countryOverall}
                  onChange={(e) => setSurvey((s) => ({ ...s, countryOverall: Number(e.target.value) }))}
                  style={{ width: "100%" }}
                />
                <div style={S.muted}>{t("Rating")}: {survey.countryOverall}/5</div>
              </div>

              <div style={S.card}>
                <div style={{ fontWeight: 900, marginBottom: 6 }}>{t("Notes")}</div>
                <textarea
                  value={survey.notes}
                  onChange={(e) => setSurvey((s) => ({ ...s, notes: e.target.value }))}
                  placeholder={t("Tell us what you loved, what could improve, and any safety notes...")}
                  style={{
                    width: "100%",
                    minHeight: 90,
                    borderRadius: 12,
                    border: "1px solid #e5e7eb",
                    padding: 10,
                    fontWeight: 600,
                    resize: "vertical",
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button style={S.btn} onClick={() => setSurveyOpen(false)}>
                  {t("Cancel")}
                </button>
                <button style={S.btnPrimary} onClick={() => setSurveyOpen(false)}>
                  {t("Submit Survey")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

