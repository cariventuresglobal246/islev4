// src/EntitiesPortal.jsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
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
  Mountain,
  RefreshCcw,
  Star,
  TentTree,
} from "lucide-react";

import { useTheme } from "./ThemeContext.jsx";
import { entitySupabase } from "./lib/entitySupabaseClient";
import { clearEntitySession, setEntitySession } from "./entitySession";
import { clearEntityBrowserAuthSession } from "./authIsolation";
import { isUserAccount } from "./authAccountType";
import { findEntityProfileForAuthUser, normalizeEntityIdentity } from "./entityProfileAuth";
import { getEntityLanguageHeaders, normalizeEntityLanguage, translateUiCopy } from "./entityI18nHelpers.js";
import {
  applyAppearanceToDocument,
  ENTITY_APPEARANCE_CHANGE_EVENT,
  ENTITY_APPEARANCE_STORAGE_KEY,
  ENTITY_LANGUAGE_CHANGE_EVENT,
  ENTITY_LANGUAGE_STORAGE_KEY,
  getStoredEntityAppearance,
  getStoredEntityLanguage,
  resolveEntityAppearance,
  resolveEntityLanguage,
} from "./entitySettings.js";
import AccommodationProvider from "./AccommodationProvider.jsx";
import ActivitiesProvider from "./ActivitiesProvider.jsx";
import Government from "./Government.jsx";
import EntityRewardsManagement from "./EntityRewardsManagement.jsx";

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
    tabs: ["Bookings", "Calendar", "Reviews", "Analytics", "Advice (AI)", "Rewards & team"],
  },
  [ROLES.ACTIVITIES]: {
    badge: "Entities • Activities",
    icon: TentTree,
    tabs: ["Bookings", "Activities", "Reviews", "Analytics", "Advice (AI)", "Challenges", "Rewards & team"],
  },
  [ROLES.GOVERNMENT]: {
    badge: "Entities • Government",
    icon: Landmark,
    tabs: ["Challenges", "Directory", "Analytics", "Rewards & team"],
  },
};

const TAB_ICONS = {
  "Rewards & team": Star,
  Bookings: ClipboardList,
  Calendar: CalendarDays,
  Reviews: Star,
  "Advice (AI)": Lightbulb,
  Analytics: ChartColumn,
  Activities: Mountain,
  Challenges: Compass,
  Directory: Building2,
};

const ENTITY_PORTAL_UI = {
  roleLabels: {
    [ROLES.ACCOMMODATION]: "Accommodation Provider",
    [ROLES.ACTIVITIES]: "Activities Provider",
    [ROLES.GOVERNMENT]: "Government",
  },
  badges: {
    [ROLES.ACCOMMODATION]: "Entities • Accommodation",
    [ROLES.ACTIVITIES]: "Entities • Activities",
    [ROLES.GOVERNMENT]: "Entities • Government",
  },
  tabs: {
    Bookings: "Bookings",
    Calendar: "Calendar",
    Reviews: "Reviews",
    "Advice (AI)": "Advice (AI)",
    Analytics: "Analytics",
    Activities: "Activities",
    Challenges: "Challenges",
    Directory: "Directory",
  },
  loading: "Loading...",
  notLoggedIn: "You're not logged into the entity portal",
  signInEntityAccount: "Please sign in with an entity account.",
  entityAccountRequired: "Entity Account Required",
  accountNotLinked: "This signed-in account is not linked to an entity profile.",
  signedInNotRegistered: "This signed-in account is not registered in tourism_entities.entity_profiles.",
  entitiesPortal: "Entities Portal",
  hideRoleToggle: "Hide Role Toggle",
  switchRole: "Switch Role",
  roleSwitcher: "Role Switcher",
  close: "Close",
  settings: "Settings",
  current: "Current",
  unableToReadSession: "Unable to read your entity session.",
  missingSession: "Your entity session is missing. Please sign in again.",
  notAuthorized: "Not authorized. Please log in again.",
  unableToLoadProfile: "Unable to load your entity profile.",
};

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

const createStyles = (viewportWidth = 1280) => {
  const isPhone = viewportWidth < 720;
  const isCompact = viewportWidth < 960;
  const isMedium = viewportWidth < 1180;

  return {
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
    badge: {
      fontSize: 12,
      padding: "4px 10px",
      borderRadius: 999,
      border: `1px solid ${T.border}`,
      background: T.surfaceStrong,
      fontWeight: 800,
      display: "inline-flex",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },
    body: {
      display: "grid",
      gridTemplateColumns: isCompact ? "1fr" : "minmax(248px, 280px) minmax(0, 1fr)",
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
      color: T.text,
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
    h2: {
      margin: "0 0 10px 0",
      fontSize: 14,
      fontWeight: 900,
    },
    muted: {
      color: T.textMuted,
      fontSize: 12,
    },
    row: {
      display: "flex",
      gap: 10,
      flexWrap: "wrap",
      alignItems: "center",
    },
    btn: {
      padding: "10px 12px",
      borderRadius: 12,
      border: `1px solid ${T.border}`,
      background: T.surfaceStrong,
      color: T.text,
      cursor: "pointer",
      fontWeight: 900,
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
    },
    btnPrimary: {
      padding: "10px 12px",
      borderRadius: 12,
      border: `1px solid ${T.accent}`,
      background: T.accentSoft,
      cursor: "pointer",
      fontWeight: 900,
      color: T.accent,
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
    },
    tabs: {
      display: "grid",
      gap: 8,
      marginTop: 10,
      gridTemplateColumns: isCompact ? "repeat(auto-fit, minmax(170px, 1fr))" : "1fr",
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
      fontWeight: 900,
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      gap: 10,
    }),
    pill: {
      fontSize: 12,
      padding: "4px 10px",
      borderRadius: 999,
      border: `1px solid ${T.border}`,
      background: T.surfaceStrong,
      fontWeight: 800,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      whiteSpace: "normal",
    },
    sectionLead: {
      display: "flex",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 10,
    },
    input: {
      padding: "10px 10px",
      borderRadius: 12,
      border: `1px solid ${T.border}`,
      fontWeight: 800,
      width: "100%",
      background: T.surfaceStrong,
      color: T.text,
    },
    select: {
      padding: "10px 10px",
      borderRadius: 12,
      border: `1px solid ${T.border}`,
      fontWeight: 900,
      background: T.surfaceStrong,
      color: T.text,
      width: isPhone ? "100%" : "auto",
      maxWidth: "100%",
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: isPhone ? 12 : 13,
    },
    th: {
      textAlign: "left",
      padding: "10px 8px",
      borderBottom: `1px solid ${T.border}`,
    },
    td: {
      padding: "10px 8px",
      borderBottom: `1px solid ${T.border}`,
      verticalAlign: "top",
    },
    split: {
      display: "grid",
      gridTemplateColumns: isPhone ? "1fr" : "repeat(2, minmax(0, 1fr))",
      gap: 12,
    },
    grid3: {
      display: "grid",
      gridTemplateColumns: isPhone ? "1fr" : isMedium ? "repeat(2, minmax(0, 1fr))" : "repeat(3, minmax(0, 1fr))",
      gap: 12,
    },
    topToggleWrap: {
      position: "absolute",
      top: isPhone ? 74 : 60,
      left: 0,
      right: 0,
      zIndex: 50,
      pointerEvents: "none",
    },
    topTogglePanel: {
      pointerEvents: "auto",
      margin: "0 auto",
      width: "min(980px, calc(100% - 24px))",
      border: `1px solid ${T.border}`,
      borderRadius: 14,
      background: T.surface,
      boxShadow: T.shadow,
      overflow: "hidden",
      color: T.text,
    },
    topToggleHeader: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 10,
      padding: 12,
      borderBottom: `1px solid ${T.border}`,
      background: T.surface,
    },
    topToggleBody: {
      padding: isPhone ? 10 : 12,
      background: T.surface,
    },
    alert: {
      border: "1px solid rgba(239,68,68,0.35)",
      background: "rgba(239,68,68,0.12)",
      borderRadius: 12,
      padding: 12,
      fontWeight: 800,
      color: "#ef4444",
      marginBottom: 14,
    },
  };
};

export default function EntitiesPortal() {
  const { i18n } = useTranslation();
  const { appearance: appAppearance } = useTheme();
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
  const [ui, setUi] = useState(ENTITY_PORTAL_UI);
  const [entityLanguage, setEntityLanguage] = useState(() => getStoredEntityLanguage());
  const [entityAppearance, setEntityAppearance] = useState(() => getStoredEntityAppearance());
  const [viewportWidth, setViewportWidth] = useState(() => (typeof window !== "undefined" ? window.innerWidth : 1280));

  const RoleIcon = ROLE_META[role].icon;
  const S = useMemo(() => createStyles(viewportWidth), [viewportWidth]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadEntityAuth = async () => {
      try {
        const { data, error } = await entitySupabase.auth.getSession();
        if (error) throw error;
        if (!active) return;
        if (data?.session?.user && isUserAccount(data.session.user)) {
          await clearEntityBrowserAuthSession();
          setEntityUser(null);
          setEntityError("This signed-in account is a regular user account. Please use entity login.");
          return;
        }
        setEntityUser(data?.session?.user || null);
      } catch {
        if (!active) return;
        setEntityUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    loadEntityAuth();

    const { data: listener } = entitySupabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user && isUserAccount(session.user)) {
        clearEntityBrowserAuthSession().catch(() => {});
        setEntityUser(null);
        setEntityError("This signed-in account is a regular user account. Please use entity login.");
        setAuthLoading(false);
        return;
      }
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
          setEntityError(ui.accountNotLinked);
          return;
        }

        const entityIdentity = normalizeEntityIdentity(profile, entityUser);
        let linkedEntity = null;

        try {
          const { data: sessionData } = await entitySupabase.auth.getSession();
          const token = sessionData?.session?.access_token || null;

          if (token) {
            const response = await axios.get(`${TOURISM_API}/entities/current`, {
              withCredentials: true,
              headers: {
                Authorization: `Bearer ${token}`,
                "X-Entity-Id": profile.id,
              },
            });
            linkedEntity = response.data?.data || null;
          }
        } catch (linkErr) {
          console.error("Failed to resolve linked entity row", linkErr);
        }

        const scopedEntityIdentity = linkedEntity?.id
          ? {
              ...entityIdentity,
              linked_entity_id: linkedEntity.id,
            }
          : entityIdentity;

        setEntitySession(scopedEntityIdentity);
        setActiveEntity(scopedEntityIdentity);
      } catch (err) {
        if (cancelled) return;
        clearEntitySession();
        setActiveEntity(null);
        setEntityError(err.message || ui.unableToLoadProfile);
      } finally {
        if (!cancelled) setEntityLoading(false);
      }
    };

    loadEntityProfile();

    return () => {
      cancelled = true;
    };
  }, [TOURISM_API, entityUser?.id, ui.accountNotLinked, ui.unableToLoadProfile]);

  useEffect(() => {
    const nextRole = ROLE_BY_ENTITY_TYPE[activeEntity?.entity_type];
    if (!nextRole) return;

    setRole((currentRole) => (currentRole === nextRole ? currentRole : nextRole));
    setActiveTab((currentTab) =>
      ROLE_META[nextRole].tabs.includes(currentTab) ? currentTab : ROLE_META[nextRole].tabs[0]
    );
  }, [activeEntity?.entity_type]);

  const fallbackLanguage = useMemo(
    () => normalizeEntityLanguage(i18n.resolvedLanguage || i18n.language),
    [i18n.language, i18n.resolvedLanguage]
  );

  const normalizedLanguage = useMemo(
    () => resolveEntityLanguage(entityLanguage, fallbackLanguage),
    [entityLanguage, fallbackLanguage]
  );

  const resolvedAppearance = useMemo(
    () => resolveEntityAppearance(entityAppearance, appAppearance),
    [entityAppearance, appAppearance]
  );

  useEffect(() => {
    const syncEntityLanguage = (event) => {
      const nextLanguage =
        event?.detail?.language ||
        (event?.key === ENTITY_LANGUAGE_STORAGE_KEY ? event.newValue : getStoredEntityLanguage());
      setEntityLanguage(nextLanguage ? normalizeEntityLanguage(nextLanguage) : null);
    };

    window.addEventListener(ENTITY_LANGUAGE_CHANGE_EVENT, syncEntityLanguage);
    window.addEventListener("storage", syncEntityLanguage);
    return () => {
      window.removeEventListener(ENTITY_LANGUAGE_CHANGE_EVENT, syncEntityLanguage);
      window.removeEventListener("storage", syncEntityLanguage);
    };
  }, []);

  useEffect(() => {
    const syncEntityAppearance = (event) => {
      try {
        const nextAppearance =
          event?.detail?.appearance ||
          (event?.key === ENTITY_APPEARANCE_STORAGE_KEY && event.newValue
            ? JSON.parse(event.newValue)
            : getStoredEntityAppearance());
        setEntityAppearance(nextAppearance || null);
      } catch {
        setEntityAppearance(getStoredEntityAppearance());
      }
    };

    window.addEventListener(ENTITY_APPEARANCE_CHANGE_EVENT, syncEntityAppearance);
    window.addEventListener("storage", syncEntityAppearance);
    return () => {
      window.removeEventListener(ENTITY_APPEARANCE_CHANGE_EVENT, syncEntityAppearance);
      window.removeEventListener("storage", syncEntityAppearance);
    };
  }, []);

  useEffect(() => {
    applyAppearanceToDocument(resolvedAppearance, appAppearance);
    return () => {
      applyAppearanceToDocument(appAppearance);
    };
  }, [appAppearance, resolvedAppearance]);

  useEffect(() => {
    let cancelled = false;

    const loadUi = async () => {
      const nextUi = await translateUiCopy(ENTITY_PORTAL_UI, normalizedLanguage, { localOnly: true });
      if (!cancelled) setUi(nextUi);
    };

    loadUi();
    return () => {
      cancelled = true;
    };
  }, [normalizedLanguage]);

  const fetchAPI = useCallback(
    async (endpoint, method = "GET", body = null) => {
      setApiError("");
      const entityProfileId =
        activeEntity?.entity_profile_id ||
        activeEntity?.entityProfileId ||
        activeEntity?.entity_id ||
        activeEntity?.id ||
        null;

      const { data, error } = await entitySupabase.auth.getSession();
      const token = data?.session?.access_token || null;

      if (error) {
        setApiError(error.message || ui.unableToReadSession);
        return null;
      }

      if (!token) {
        setApiError(ui.missingSession);
        return null;
      }

      try {
        const requestConfig = {
          url: `${TOURISM_API}${endpoint}`,
          method,
          withCredentials: true,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...getEntityLanguageHeaders(normalizedLanguage),
            ...(entityProfileId ? { "X-Entity-Id": entityProfileId } : {}),
          },
        };

        if (body !== null && body !== undefined) {
          requestConfig.data = body;
        }

        const response = await axios(requestConfig);

        return response.data?.data ?? [];
      } catch (err) {
        const status = err.response?.status;
        const errorMsg = err.response?.data?.error || err.message || "Request failed";

        console.error(`API Error (${method} ${endpoint})`, errorMsg);

        if (status === 401 || status === 403) {
          setApiError(ui.notAuthorized);
        } else {
          setApiError(errorMsg);
        }

        return null;
      }
    },
    [
      TOURISM_API,
      activeEntity?.entity_profile_id,
      activeEntity?.entityProfileId,
      activeEntity?.entity_id,
      activeEntity?.id,
      normalizedLanguage,
      ui.missingSession,
      ui.notAuthorized,
      ui.unableToReadSession,
    ]
  );

  const handleRoleChange = (newRole) => {
    setRole(newRole);
    setActiveTab(ROLE_META[newRole].tabs[0]);
  };

  if (authLoading || (entityLoading && !activeEntity)) {
    return (
      <div
        style={{
          ...S.page,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {ui.loading}
      </div>
    );
  }

  if (!entityUser) {
    return (
      <div
        style={{
          ...S.page,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <div style={{ ...S.card, maxWidth: 520 }}>
          <div style={{ fontWeight: 1000, fontSize: 18 }}>{ui.notLoggedIn}</div>
          <div style={{ marginTop: 8, color: T.textMuted, fontWeight: 700 }}>
            {ui.signInEntityAccount}
          </div>
        </div>
      </div>
    );
  }

  if (!activeEntity) {
    return (
      <div
        style={{
          ...S.page,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <div style={{ ...S.card, maxWidth: 560 }}>
          <div style={{ fontWeight: 1000, fontSize: 18 }}>{ui.entityAccountRequired}</div>
          <div style={{ marginTop: 8, color: T.textMuted, fontWeight: 700 }}>
            {entityError || ui.signedInNotRegistered}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-i18n-skip="true" style={S.page}>
      <header style={S.topbar}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div style={S.badge}>
            <RoleIcon size={14} />
            <span>{ui.badges?.[role] || ROLE_META[role].badge}</span>
          </div>
          <div style={S.muted}>{ui.entitiesPortal}</div>
        </div>

        <div style={S.row}>
          <Link to="/entities-settings" style={{ ...S.btn, textDecoration: "none" }}>
            <span>{ui.settings}</span>
          </Link>
          <button style={S.btnPrimary} onClick={() => setRoleToggleOpen((open) => !open)}>
            <RefreshCcw size={14} />
            <span>{roleToggleOpen ? ui.hideRoleToggle : ui.switchRole}</span>
          </button>
        </div>
      </header>

      {roleToggleOpen ? (
        <div style={S.topToggleWrap}>
          <div style={S.topTogglePanel}>
            <div style={S.topToggleHeader}>
              <div style={S.sectionLead}>
                <IconOrb>
                  <RoleIcon size={18} />
                </IconOrb>
                <div style={{ fontWeight: 1000 }}>{ui.roleSwitcher}</div>
              </div>

              <button style={S.btn} onClick={() => setRoleToggleOpen(false)}>
                {ui.close}
              </button>
            </div>

            <div style={S.topToggleBody}>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <span style={S.pill}>{ui.current}: {ui.roleLabels?.[role] || role}</span>
                <select style={S.select} value={role} onChange={(e) => handleRoleChange(e.target.value)}>
                  {Object.values(ROLES).map((nextRole) => (
                    <option key={nextRole} value={nextRole}>
                      {ui.roleLabels?.[nextRole] || nextRole}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div style={S.body}>
        <aside style={S.left}>
          <div style={S.card}>
            <div style={S.sectionLead}>
              <IconOrb>
                <RoleIcon size={18} />
              </IconOrb>
              <div style={{ fontWeight: 1000 }}>{ui.roleLabels?.[role] || role}</div>
            </div>

            <div style={S.tabs}>
              {ROLE_META[role].tabs.map((tab) => {
                const TabIcon = TAB_ICONS[tab] || FolderKanban;

                return (
                  <button key={tab} style={S.tabBtn(activeTab === tab)} onClick={() => setActiveTab(tab)}>
                    <TabIcon size={15} />
                    <span>{ui.tabs?.[tab] || tab}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <main style={S.main}>
          {apiError ? <div style={S.alert}>{apiError}</div> : null}

          {activeTab === "Rewards & team" ? <EntityRewardsManagement /> : null}
          {activeTab !== "Rewards & team" && role === ROLES.ACCOMMODATION ? (
            <AccommodationProvider fetchAPI={fetchAPI} user={activeEntity} activeTab={activeTab} S={S} entityLanguage={normalizedLanguage} />
          ) : null}
          {activeTab !== "Rewards & team" && role === ROLES.ACTIVITIES ? (
            <ActivitiesProvider fetchAPI={fetchAPI} user={activeEntity} activeTab={activeTab} S={S} entityLanguage={normalizedLanguage} />
          ) : null}
          {activeTab !== "Rewards & team" && role === ROLES.GOVERNMENT ? (
            <Government fetchAPI={fetchAPI} user={activeEntity} activeTab={activeTab} S={S} entityLanguage={normalizedLanguage} />
          ) : null}
        </main>
      </div>
    </div>
  );
}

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
