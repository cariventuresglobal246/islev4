import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  BedDouble,
  Building2,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Compass,
  FolderKanban,
  Landmark,
  Lightbulb,
  ListChecks,
  Mountain,
  RefreshCcw,
  ShieldAlert,
  Star,
  TentTree,
} from "lucide-react";
import { entitySupabase } from "./lib/entitySupabaseClient";
import { clearEntitySession, setEntitySession } from "./entitySession";
import { findEntityProfileForAuthUser, normalizeEntityIdentity } from "./entityProfileAuth";

import AccommodationProvider from "./AccommodationProvider";
import ActivitiesProvider from "./ActivitiesProvider";
import Government from "./Government";

const ROLES = {
  ACCOMMODATION: "Accommodation Provider",
  ACTIVITIES: "Activities Provider",
  GOVERNMENT: "Government",
};

const ROLE_BY_ENTITY_TYPE = {
  accommodation: ROLES.ACCOMMODATION,
  activities: ROLES.ACTIVITIES,
  government: ROLES.GOVERNMENT,
};

const ROLE_META = {
  [ROLES.ACCOMMODATION]: {
    badge: "Entities • Accommodation",
    icon: BedDouble,
    tabs: ["Bookings", "Calendar", "Reviews", "Advice (AI)", "Analytics", "Action Plans"],
  },
  [ROLES.ACTIVITIES]: {
    badge: "Entities • Activities",
    icon: TentTree,
    tabs: ["Bookings", "Calendar", "Activities", "Reviews", "Advice (AI)", "Challenges", "Analytics", "Action Plans"],
  },
  [ROLES.GOVERNMENT]: {
    badge: "Entities • Government",
    icon: Landmark,
    tabs: ["Challenges", "Directory", "Analytics", "Problems", "Action Plans"],
  },
};

const TAB_ICONS = {
  Bookings: ClipboardList,
  Calendar: CalendarDays,
  Reviews: Star,
  "Advice (AI)": Lightbulb,
  Analytics: ChartColumn,
  "Action Plans": ListChecks,
  Activities: Mountain,
  Challenges: Compass,
  Directory: Building2,
  Problems: ShieldAlert,
};

export default function EntitiesPortal() {
  const API_URL = (import.meta.env.VITE_API_URL || '').trim();
  const TOURISM_API = `${API_URL}/api/tourism-entities`;

  const [entityUser, setEntityUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeEntity, setActiveEntity] = useState(null);
  const [entityLoading, setEntityLoading] = useState(true);
  const [entityError, setEntityError] = useState("");
  const [role, setRole] = useState(ROLES.ACCOMMODATION);
  const [activeTab, setActiveTab] = useState(ROLE_META[ROLES.ACCOMMODATION].tabs[0]);
  const [roleToggleOpen, setRoleToggleOpen] = useState(false);
  const [apiError, setApiError] = useState("");

  const RoleIcon = ROLE_META[role].icon;

  useEffect(() => {
    let active = true;

    const loadEntityAuth = async () => {
      try {
        const { data, error } = await entitySupabase.auth.getSession();
        if (error) throw error;
        if (!active) return;
        setEntityUser(data?.session?.user || null);
      } catch (_err) {
        if (!active) return;
        setEntityUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    loadEntityAuth();

    const { data: listener } = entitySupabase.auth.onAuthStateChange((_event, session) => {
      setEntityUser(session?.user || null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadEntityProfile = async () => {
      if (!entityUser) {
        clearEntitySession();
        setActiveEntity(null);
        setEntityError("");
        setEntityLoading(false);
        return;
      }

      setEntityLoading(true);
      setEntityError("");

      try {
        const { profile } = await findEntityProfileForAuthUser(entityUser);
        if (cancelled) return;

        if (!profile) {
          clearEntitySession();
          setActiveEntity(null);
          setEntityError("This signed-in account is not linked to an entity profile.");
          return;
        }

        const entityIdentity = normalizeEntityIdentity(profile, entityUser);
        setEntitySession(entityIdentity);
        setActiveEntity(entityIdentity);
      } catch (err) {
        if (cancelled) return;
        clearEntitySession();
        setActiveEntity(null);
        setEntityError(err.message || "Unable to load your entity profile.");
      } finally {
        if (!cancelled) setEntityLoading(false);
      }
    };

    loadEntityProfile();

    return () => {
      cancelled = true;
    };
  }, [entityUser?.id]);

  useEffect(() => {
    const nextRole = ROLE_BY_ENTITY_TYPE[activeEntity?.entity_type];
    if (!nextRole) return;

    setRole((currentRole) => (currentRole === nextRole ? currentRole : nextRole));
    setActiveTab((currentTab) =>
      ROLE_META[nextRole].tabs.includes(currentTab) ? currentTab : ROLE_META[nextRole].tabs[0]
    );
  }, [activeEntity?.entity_type]);

  const fetchAPI = useCallback(
    async (endpoint, method = "GET", body = null) => {
      setApiError("");
      const { data, error } = await entitySupabase.auth.getSession();
      const token = data?.session?.access_token || null;

      if (error) {
        setApiError(error.message || "Unable to read your entity session.");
        return null;
      }

      if (!token) {
        setApiError("Your entity session is missing. Please sign in again.");
        return null;
      }

      try {
        const response = await axios({
          url: `${TOURISM_API}${endpoint}`,
          method,
          withCredentials: true,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          data: body,
        });
        return response.data?.data ?? [];
      } catch (err) {
        const status = err.response?.status;
        const errorMsg = err.response?.data?.error || err.message || "Request failed";
        console.error(`API Error (${method} ${endpoint})`, errorMsg);

        if (status === 401 || status === 403) {
          setApiError("Not authorized. Please log in again.");
        } else {
          setApiError(errorMsg);
        }
        return null;
      }
    },
    [TOURISM_API]
  );

  const handleRoleChange = (newRole) => {
    setRole(newRole);
    setActiveTab(ROLE_META[newRole].tabs[0]);
  };

  const providerMountKey = useMemo(() => {
    return [activeEntity?.entity_id || activeEntity?.id || "no-entity", role, activeTab].join("::");
  }, [activeEntity?.entity_id, activeEntity?.id, role, activeTab]);

  if (authLoading || (entityLoading && !activeEntity)) {
    return <div style={{ ...S.page, display: "flex", justifyContent: "center", alignItems: "center" }}>Loading...</div>;
  }

  if (!entityUser) {
    return (
      <div style={{ ...S.page, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ ...S.card, maxWidth: 520 }}>
          <div style={{ fontWeight: 1000, fontSize: 18 }}>You&apos;re not logged into the entity portal</div>
          <div style={{ marginTop: 8, color: T.textMuted, fontWeight: 700 }}>Please sign in with an entity account.</div>
        </div>
      </div>
    );
  }

  if (!activeEntity) {
    return (
      <div style={{ ...S.page, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ ...S.card, maxWidth: 560 }}>
          <div style={{ fontWeight: 1000, fontSize: 18 }}>Entity Account Required</div>
          <div style={{ marginTop: 8, color: T.textMuted, fontWeight: 700 }}>
            {entityError || "This signed-in account is not registered in tourism_entities.entity_profiles."}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={S.page}>
      <header style={S.topbar}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={S.badge}>
            <RoleIcon size={14} />
            <span>{ROLE_META[role].badge}</span>
          </div>
          <div style={S.muted}>Entities Portal</div>
        </div>
        <div style={S.row}>
          <button style={S.btnPrimary} onClick={() => setRoleToggleOpen((v) => !v)}>
            <RefreshCcw size={14} />
            <span>{roleToggleOpen ? "Hide Role Toggle" : "Switch Role"}</span>
          </button>
        </div>
      </header>

      {roleToggleOpen && (
        <div style={S.topToggleWrap}>
          <div style={S.topTogglePanel}>
            <div style={S.topToggleHeader}>
              <div style={S.sectionLead}>
                <IconOrb>
                  <RoleIcon size={18} />
                </IconOrb>
                <div style={{ fontWeight: 1000 }}>Role Switcher</div>
              </div>
              <button style={S.btn} onClick={() => setRoleToggleOpen(false)}>
                Close
              </button>
            </div>
            <div style={S.topToggleBody}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <span style={S.pill}>Current: {role}</span>
                <select style={S.select} value={role} onChange={(e) => handleRoleChange(e.target.value)}>
                  {Object.values(ROLES).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={S.body}>
        <aside style={S.left}>
          <div style={S.card}>
            <div style={S.sectionLead}>
              <IconOrb>
                <RoleIcon size={18} />
              </IconOrb>
              <div style={{ fontWeight: 1000 }}>{role}</div>
            </div>
            <div style={S.tabs}>
              {ROLE_META[role].tabs.map((t) => {
                const TabIcon = TAB_ICONS[t] || FolderKanban;
                return (
                  <button key={t} style={S.tabBtn(activeTab === t)} onClick={() => setActiveTab(t)}>
                    <TabIcon size={15} />
                    <span>{t}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <main style={S.main}>
          {apiError ? <div style={S.alert}>{apiError}</div> : null}
          {role === ROLES.ACCOMMODATION && (
            <AccommodationProvider
              key={providerMountKey}
              fetchAPI={fetchAPI}
              user={activeEntity}
              activeTab={activeTab}
              S={S}
            />
          )}
          {role === ROLES.ACTIVITIES && (
            <ActivitiesProvider
              key={providerMountKey}
              fetchAPI={fetchAPI}
              user={activeEntity}
              activeTab={activeTab}
              S={S}
            />
          )}
          {role === ROLES.GOVERNMENT && (
            <Government
              key={providerMountKey}
              fetchAPI={fetchAPI}
              user={activeEntity}
              activeTab={activeTab}
              S={S}
            />
          )}
        </main>
      </div>
    </div>
  );
}

const T = {
  bg: "var(--theme-bg)",
  surface: "var(--theme-surface)",
  surfaceStrong: "var(--theme-surface-strong)",
  text: "var(--theme-text)",
  textMuted: "var(--theme-text-muted)",
  border: "var(--theme-border)",
  accent: "var(--theme-accent)",
  accentSoft: "var(--theme-accent-soft)",
  nav: "var(--theme-nav-bg)",
  navText: "var(--theme-nav-text)",
  shadow: "var(--theme-shadow)",
};

const S = {
  page: { width: "100vw", height: "100vh", background: T.bg, overflow: "hidden", position: "relative", fontFamily: "var(--theme-font-body, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif)", color: T.text },
  topbar: { height: 60, borderBottom: `1px solid ${T.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", background: T.nav, color: T.navText, position: "sticky", top: 0, zIndex: 10, backdropFilter: "blur(14px)" },
  badge: { fontSize: 12, padding: "4px 10px", borderRadius: 999, border: `1px solid ${T.border}`, background: T.surfaceStrong, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 8 },
  body: { display: "grid", gridTemplateColumns: "280px 1fr", height: "calc(100vh - 60px)" },
  left: { borderRight: `1px solid ${T.border}`, padding: 12, overflowY: "auto", background: T.surface },
  main: { padding: 16, overflowY: "auto", background: "transparent", color: T.text },
  card: { border: `1px solid ${T.border}`, borderRadius: 14, background: T.surface, boxShadow: T.shadow, padding: 14, marginBottom: 14, color: T.text },
  h2: { margin: "0 0 10px 0", fontSize: 14, fontWeight: 900 },
  muted: { color: T.textMuted, fontSize: 12 },
  row: { display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" },
  btn: { padding: "10px 12px", borderRadius: 12, border: `1px solid ${T.border}`, background: T.surfaceStrong, color: T.text, cursor: "pointer", fontWeight: 900, display: "inline-flex", alignItems: "center", gap: 8 },
  btnPrimary: { padding: "10px 12px", borderRadius: 12, border: `1px solid ${T.accent}`, background: T.accentSoft, cursor: "pointer", fontWeight: 900, color: T.accent, display: "inline-flex", alignItems: "center", gap: 8 },
  tabs: { display: "grid", gap: 8, marginTop: 10 },
  tabBtn: (on) => ({ width: "100%", textAlign: "left", padding: "10px 12px", borderRadius: 12, border: `1px solid ${T.border}`, background: on ? T.accentSoft : T.surfaceStrong, color: on ? T.accent : T.text, fontWeight: 900, cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }),
  pill: { fontSize: 12, padding: "4px 10px", borderRadius: 999, border: `1px solid ${T.border}`, background: T.surfaceStrong, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", textAlign: "center" },
  sectionLead: { display: "flex", alignItems: "center", gap: 10 },
  input: { padding: "10px 10px", borderRadius: 12, border: `1px solid ${T.border}`, fontWeight: 800, width: "100%", background: T.surfaceStrong, color: T.text },
  select: { padding: "10px 10px", borderRadius: 12, border: `1px solid ${T.border}`, fontWeight: 900, background: T.surfaceStrong, color: T.text },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { textAlign: "left", padding: "10px 8px", borderBottom: `1px solid ${T.border}` },
  td: { padding: "10px 8px", borderBottom: `1px solid ${T.border}`, verticalAlign: "top" },
  split: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
  grid3: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 },
  topToggleWrap: { position: "absolute", top: 60, left: 0, right: 0, zIndex: 50, pointerEvents: "none" },
  topTogglePanel: { pointerEvents: "auto", margin: "0 auto", width: "min(980px, calc(100% - 24px))", border: `1px solid ${T.border}`, borderRadius: 14, background: T.surface, boxShadow: T.shadow, overflow: "hidden", color: T.text },
  topToggleHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: 12, borderBottom: `1px solid ${T.border}`, background: T.surface },
  topToggleBody: { padding: 12, background: T.surface },
  alert: { border: "1px solid rgba(239,68,68,0.35)", background: "rgba(239,68,68,0.12)", borderRadius: 12, padding: 12, fontWeight: 800, color: "#ef4444", marginBottom: 14 },
};

function IconOrb({ children }) {
  return (
    <div
      style={{
        width: 34,
        height: 34,
        borderRadius: 12,
        border: `1px solid ${T.border}`,
        background: T.accentSoft,
        color: T.accent,
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
      }}
    >
      {children}
    </div>
  );
}
