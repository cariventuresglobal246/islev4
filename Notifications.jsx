import { supabase } from './lib/supabaseClient';
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { formatDistanceToNow } from "date-fns";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BedDouble,
  Bell,
  Bot,
  Clock3,
  Droplets,
  Inbox,
  ShieldAlert,
  Sparkles,
  Trash2,
  Waves,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { getLiveAccessToken, getStoredAccessToken } from "./authToken";
import ChallengeRouteButton from './ChallengeRouteButton';

const API_BASE =
  (import.meta.env.VITE_API_URL || import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "") ||
  window.location.origin;

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

const TYPE_META = {
  traffic: {
    label: "Travel Alert",
    icon: Waves,
    color: "#2563eb",
    bg: "rgba(37, 99, 235, 0.14)",
    border: "rgba(37, 99, 235, 0.28)",
  },
  water: {
    label: "Water Update",
    icon: Droplets,
    color: "#0891b2",
    bg: "rgba(8, 145, 178, 0.14)",
    border: "rgba(8, 145, 178, 0.28)",
  },
  waste: {
    label: "Waste Notice",
    icon: Trash2,
    color: "#ca8a04",
    bg: "rgba(202, 138, 4, 0.14)",
    border: "rgba(202, 138, 4, 0.28)",
  },
  ai: {
    label: "AI Insight",
    icon: Bot,
    color: "#7c3aed",
    bg: "rgba(124, 58, 237, 0.14)",
    border: "rgba(124, 58, 237, 0.28)",
  },
  hospitality: {
    label: "Hospitality Alert",
    icon: BedDouble,
    color: "#c2410c",
    bg: "rgba(194, 65, 12, 0.14)",
    border: "rgba(194, 65, 12, 0.28)",
  },
  tourism: {
    label: "Hospitality Alert",
    icon: BedDouble,
    color: "#c2410c",
    bg: "rgba(194, 65, 12, 0.14)",
    border: "rgba(194, 65, 12, 0.28)",
  },
  default: {
    label: "Notification",
    icon: Bell,
    color: "#0f766e",
    bg: "rgba(15, 118, 110, 0.14)",
    border: "rgba(15, 118, 110, 0.24)",
  },
};

function getNotificationMeta(type) {
  const key = String(type || "").trim().toLowerCase();
  return TYPE_META[key] || TYPE_META.default;
}

function formatRelativeTime(value, t) {
  if (!value) return t("Just now");

  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return t("Just now");
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return t("Just now");
  }
}

export default function Notifications() {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const fetchNotifications = async () => {
      try {
        setLoading(true);
        setError("");

        const token = getStoredAccessToken() || (await getLiveAccessToken());
        const response = await api.get("/api/notifications", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        if (!active) return;

        const rows = Array.isArray(response.data)
          ? response.data
          : Array.isArray(response.data?.notifications)
            ? response.data.notifications
            : [];

        const { data: account } = await supabase.auth.getUser();
        let nearby = [];
        try { nearby = JSON.parse(localStorage.getItem('isle_wanderlust_notifications') || '[]').filter((note) => !note.ownerUserId || note.ownerUserId === account?.user?.id); } catch { /* Optional local notices. */ }
        setNotifications([...new Map([...rows, ...(Array.isArray(nearby) ? nearby : [])].map((note) => [note.id, note])).values()]);
      } catch (err) {
        if (!active) return;

        if (err?.response?.status === 401) {
          navigate("/login", { replace: true });
          return;
        }

        setError(
          err.response?.data?.error ||
            err.message ||
            t("Failed to load notifications. Please try again later.")
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchNotifications();

    return () => {
      active = false;
    };
  }, [navigate, t]);

  useEffect(() => {
    const receive = ({ detail }) => { if (detail?.id) setNotifications((notes) => [detail, ...notes.filter((note) => note.id !== detail.id)]); };
    window.addEventListener('isle:wanderlust-notification', receive);
    return () => window.removeEventListener('isle:wanderlust-notification', receive);
  }, []);

  const orderedNotifications = useMemo(() => {
    return [...notifications].sort((left, right) => {
      const distanceOrder = (left.distanceMeters ?? Infinity) - (right.distanceMeters ?? Infinity);
      if (distanceOrder) return distanceOrder;
      const leftTime = new Date(left?.created_at || 0).getTime();
      const rightTime = new Date(right?.created_at || 0).getTime();
      return rightTime - leftTime;
    });
  }, [notifications]);

  const stats = useMemo(() => {
    const totals = {
      all: orderedNotifications.length,
      ai: 0,
      service: 0,
      alerts: 0,
    };

    orderedNotifications.forEach((note) => {
      const key = String(note?.type || "").trim().toLowerCase();
      if (key === "ai") {
        totals.ai += 1;
      } else if (key === "hospitality" || key === "tourism") {
        totals.alerts += 1;
      } else if (key === "water" || key === "waste") {
        totals.service += 1;
      } else if (key === "traffic") {
        totals.alerts += 1;
      }
    });

    return totals;
  }, [orderedNotifications]);

  const latestUpdateLabel = useMemo(() => {
    if (!orderedNotifications.length) return t("No activity yet");
    return formatRelativeTime(orderedNotifications[0]?.created_at, t);
  }, [orderedNotifications, t]);

  return (
    <div className="notifications-page">
      <nav className="notifications-nav">
        <Link to="/chat" className="notifications-brand">
          <img src="/isle-ai-logo.png" alt="Isle Logo" className="notifications-logo" />
          <div>
            <div className="notifications-brand-title">ISLE</div>
            <div className="notifications-brand-subtitle">{t("Updates, alerts, and AI activity")}</div>
          </div>
        </Link>

        <div className="notifications-nav-links">
          <NavLink to="/profile" className={({ isActive }) => `notifications-nav-link${isActive ? " notifications-nav-link-active" : ""}`}>
            {t("Profile")}
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `notifications-nav-link${isActive ? " notifications-nav-link-active" : ""}`}>
            {t("Settings")}
          </NavLink>
          <NavLink to="/notifications" className={({ isActive }) => `notifications-nav-link${isActive ? " notifications-nav-link-active" : ""}`}>
            {t("Notifications")}
          </NavLink>
        </div>
      </nav>

      <main className="notifications-content">
        <section className="notifications-hero theme-panel">
          <div>
            <div className="notifications-eyebrow">
              <Bell size={16} aria-hidden="true" />
              {t("Notification Center")}
            </div>
            <h1 className="notifications-title">{t("Everything important in one full-width feed")}</h1>
            <p className="notifications-lead">
              {t(
                "Track system updates, tourism notices, and AI-driven activity inside the same theme-aware experience used across the rest of Isle."
              )}
            </p>
            <div className="notifications-pill-row">
              <span className="notifications-pill">{stats.all} {t("total updates")}</span>
              <span className="notifications-pill">{t("Latest")}: {latestUpdateLabel}</span>
            </div>
          </div>

          <div className="notifications-hero-actions">
            <Link to="/chat" className="notifications-button notifications-button-secondary">
              <ArrowLeft size={17} aria-hidden="true" />
              {t("Back to Chat")}
            </Link>
            <div className="notifications-stat-grid">
              <div className="notifications-stat-card">
                <span className="notifications-stat-label">{t("All")}</span>
                <strong className="notifications-stat-value">{stats.all}</strong>
              </div>
              <div className="notifications-stat-card">
                <span className="notifications-stat-label">{t("AI")}</span>
                <strong className="notifications-stat-value">{stats.ai}</strong>
              </div>
              <div className="notifications-stat-card">
                <span className="notifications-stat-label">{t("Service")}</span>
                <strong className="notifications-stat-value">{stats.service}</strong>
              </div>
              <div className="notifications-stat-card">
                <span className="notifications-stat-label">{t("Alerts")}</span>
                <strong className="notifications-stat-value">{stats.alerts}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="notifications-layout">
          <section className="notifications-card theme-panel">
            <div className="notifications-card-header">
              <div>
                <div className="notifications-section-label">{t("Live Feed")}</div>
                <h2 className="notifications-card-title">{t("Recent notifications")}</h2>
              </div>
              <span className="notifications-card-chip">{orderedNotifications.length} {t("items")}</span>
            </div>

            {loading ? <div className="notifications-state">{t("Loading notifications")}</div> : null}
            {!loading && error ? <div className="notifications-state notifications-state-error">{error}</div> : null}
            {!loading && !error && orderedNotifications.length === 0 ? (
              <div className="notifications-empty">
                <div className="notifications-empty-icon">
                  <Inbox size={22} aria-hidden="true" />
                </div>
                <h3 className="notifications-empty-title">{t("No notifications available")}</h3>
                <p className="notifications-empty-copy">
                  {t("When new updates arrive, they will appear here with the same feed styling as the rest of the app.")}
                </p>
              </div>
            ) : null}

            {!loading && !error && orderedNotifications.length > 0 ? (
              <div className="notifications-list">
                {orderedNotifications.map((note) => {
                  const meta = getNotificationMeta(note?.type);
                  const Icon = meta.icon;

                  return (
                    <article key={note.id} className="notification-item">
                      <div
                        className="notification-item-icon"
                        style={{
                          background: meta.bg,
                          color: meta.color,
                          borderColor: meta.border,
                        }}
                      >
                        <Icon size={20} aria-hidden="true" />
                      </div>

                      <div className="notification-item-copy">
                        <div className="notification-item-meta">
                          <span
                            className="notification-item-type"
                            style={{
                              background: meta.bg,
                              color: meta.color,
                              borderColor: meta.border,
                            }}
                          >
                            {t(meta.label)}
                          </span>
                          <span className="notification-item-time">
                            <Clock3 size={14} aria-hidden="true" />
                            {formatRelativeTime(note?.created_at, t)}
                          </span>
                        </div>

                        <h3 className="notification-item-title">{note?.title || t("Notification")}</h3>
                        <p className="notification-item-description">{note?.description || t("No details")}</p>
                        <ChallengeRouteButton note={note} />
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </section>

          <aside className="notifications-side-stack">
            <section className="notifications-card notifications-card-accent theme-panel">
              <div className="notifications-side-icon">
                <Sparkles size={20} aria-hidden="true" />
              </div>
              <h2 className="notifications-card-title">{t("How this feed works")}</h2>
              <p className="notifications-card-copy">
                {t("Notifications can include platform updates, local service notices, and AI-generated activity that matters to your account or current experience.")}
              </p>
              <div className="notifications-action-pills">
                <span className="notifications-mini-pill">{t("Theme aware")}</span>
                <span className="notifications-mini-pill">{t("Full width layout")}</span>
                <span className="notifications-mini-pill">{t("Live updates ready")}</span>
              </div>
            </section>

            <section className="notifications-card theme-panel">
              <div className="notifications-section-label">{t("Categories")}</div>
              <div className="notifications-legend-list">
                <div className="notifications-legend-item">
                  <div className="notifications-legend-swatch notifications-legend-swatch-ai">
                    <Bot size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <div className="notifications-legend-title">{t("AI Insight")}</div>
                    <div className="notifications-legend-copy">{t("Platform intelligence, suggestions, or AI-led activity.")}</div>
                  </div>
                </div>

                <div className="notifications-legend-item">
                  <div className="notifications-legend-swatch notifications-legend-swatch-hospitality">
                    <BedDouble size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <div className="notifications-legend-title">{t("Hospitality Alert")}</div>
                    <div className="notifications-legend-copy">{t("Stay, tourism, or hospitality-related updates that need attention.")}</div>
                  </div>
                </div>

              
              </div>
            </section>
          </aside>
        </section>
      </main>

      <style>{styles}</style>
    </div>
  );
}

const styles = `
  .notifications-page {
    min-height: 100vh;
    min-height: 100dvh;
    width: calc(100vw - 24px);
    max-width: none;
    margin: 12px auto;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    box-sizing: border-box;
  }

  .notifications-nav {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding: 18px 22px;
    border-radius: 22px;
    background: var(--theme-nav-bg);
    color: var(--theme-nav-text);
    border: 1px solid var(--theme-border);
    box-shadow: var(--theme-shadow);
  }

  .notifications-brand {
    display: inline-flex;
    align-items: center;
    gap: 14px;
    text-decoration: none;
    color: inherit;
    min-width: 0;
  }

  .notifications-logo {
    width: 56px;
    height: 56px;
    object-fit: contain;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.18);
    padding: 6px;
  }

  .notifications-brand-title {
    font-family: var(--theme-font-display);
    font-size: 1.15rem;
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .notifications-brand-subtitle {
    font-size: 0.92rem;
    color: var(--theme-text-muted);
  }

  .notifications-nav-links {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .notifications-nav-link {
    text-decoration: none;
    color: inherit;
    padding: 10px 14px;
    border-radius: 999px;
    border: 1px solid transparent;
    transition: transform 160ms ease, background 160ms ease, border-color 160ms ease;
  }

  .notifications-nav-link:hover,
  .notifications-nav-link-active {
    background: var(--theme-accent-soft);
    border-color: var(--theme-border);
    transform: translateY(-1px);
  }

  .notifications-content {
    display: grid;
    gap: 20px;
  }

  .notifications-hero,
  .notifications-card {
    border-radius: 26px;
    border: 1px solid var(--theme-border);
    background: var(--theme-surface);
    color: var(--theme-text);
    box-shadow: var(--theme-shadow);
    backdrop-filter: blur(18px);
  }

  .notifications-hero {
    padding: 28px;
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(320px, 0.9fr);
    gap: 22px;
    background:
      linear-gradient(135deg, var(--theme-accent-soft), transparent 42%),
      var(--theme-surface);
  }

  .notifications-eyebrow,
  .notifications-section-label {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 0.78rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: var(--theme-text-muted);
  }

  .notifications-title,
  .notifications-card-title,
  .notifications-empty-title,
  .notification-item-title {
    margin: 0;
    font-family: var(--theme-font-display);
  }

  .notifications-title {
    margin-top: 14px;
    font-size: clamp(2.1rem, 3.2vw, 3.5rem);
    line-height: 1;
    max-width: 13ch;
  }

  .notifications-lead,
  .notifications-card-copy,
  .notifications-empty-copy,
  .notification-item-description,
  .notifications-legend-copy {
    color: var(--theme-text-soft);
  }

  .notifications-lead {
    margin: 14px 0 0;
    max-width: 68ch;
    line-height: 1.65;
  }

  .notifications-pill-row,
  .notifications-action-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .notifications-pill-row {
    margin-top: 20px;
  }

  .notifications-pill,
  .notifications-card-chip,
  .notifications-mini-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border-radius: 999px;
    background: var(--theme-surface-strong);
    border: 1px solid var(--theme-border);
    font-weight: 700;
  }

  .notifications-hero-actions {
    display: grid;
    gap: 14px;
    align-content: start;
  }

  .notifications-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 46px;
    padding: 12px 16px;
    border-radius: 16px;
    text-decoration: none;
    font-weight: 800;
    border: 1px solid transparent;
    transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease, background 160ms ease;
  }

  .notifications-button-secondary {
    background: var(--theme-surface-strong);
    color: var(--theme-text);
    border-color: var(--theme-border);
  }

  .notifications-button:hover {
    transform: translateY(-1px);
    box-shadow: 0 16px 28px rgba(0, 0, 0, 0.12);
  }

  .notifications-stat-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .notifications-stat-card {
    padding: 16px;
    border-radius: 18px;
    background: var(--theme-surface-strong);
    border: 1px solid var(--theme-border);
    display: grid;
    gap: 6px;
  }

  .notifications-stat-label {
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--theme-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  .notifications-stat-value {
    font-size: clamp(1.35rem, 2vw, 1.8rem);
    font-family: var(--theme-font-display);
  }

  .notifications-layout {
    display: grid;
    grid-template-columns: minmax(0, 1.45fr) minmax(300px, 0.8fr);
    gap: 20px;
    align-items: start;
  }

  .notifications-card {
    padding: 24px;
  }

  .notifications-card-accent {
    background:
      linear-gradient(135deg, var(--theme-accent-soft), transparent 44%),
      var(--theme-surface);
  }

  .notifications-card-header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 16px;
    margin-bottom: 20px;
  }

  .notifications-card-title {
    margin-top: 8px;
    font-size: 1.55rem;
  }

  .notifications-state,
  .notifications-empty {
    border-radius: 22px;
    border: 1px solid var(--theme-border);
    background: var(--theme-surface-strong);
  }

  .notifications-state {
    padding: 18px;
    text-align: center;
    color: var(--theme-text-soft);
  }

  .notifications-state-error {
    color: #ef4444;
  }

  .notifications-empty {
    padding: 28px;
    display: grid;
    gap: 12px;
    justify-items: start;
  }

  .notifications-empty-icon,
  .notifications-side-icon {
    width: 48px;
    height: 48px;
    display: grid;
    place-items: center;
    border-radius: 16px;
    background: var(--theme-accent-soft);
    color: var(--theme-text);
    border: 1px solid var(--theme-border);
  }

  .notifications-empty-title {
    font-size: 1.35rem;
  }

  .notifications-list,
  .notifications-side-stack,
  .notifications-legend-list {
    display: grid;
    gap: 16px;
  }

  .notification-item {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 16px;
    padding: 18px;
    border-radius: 22px;
    background: var(--theme-surface-strong);
    border: 1px solid var(--theme-border);
    transition: transform 180ms ease, border-color 180ms ease, background 180ms ease;
  }

  .notification-item:hover {
    transform: translateY(-1px);
    border-color: color-mix(in srgb, var(--theme-accent) 35%, var(--theme-border));
    background: color-mix(in srgb, var(--theme-surface-strong) 84%, var(--theme-accent-soft));
  }

  .notification-item-icon {
    width: 48px;
    height: 48px;
    border-radius: 16px;
    display: grid;
    place-items: center;
    border: 1px solid transparent;
    flex-shrink: 0;
  }

  .notification-item-copy {
    min-width: 0;
    display: grid;
    gap: 10px;
  }

  .notification-item-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .notification-item-type,
  .notification-item-time {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border-radius: 999px;
    font-size: 0.84rem;
  }

  .notification-item-type {
    padding: 8px 12px;
    border: 1px solid transparent;
    font-weight: 800;
  }

  .notification-item-time {
    color: var(--theme-text-muted);
    font-weight: 700;
  }

  .notification-item-title {
    font-size: 1.18rem;
    line-height: 1.2;
  }

  .notification-item-description {
    margin: 0;
    line-height: 1.6;
  }

  .notifications-action-pills {
    margin-top: 18px;
  }

  .notifications-mini-pill {
    padding: 9px 12px;
    font-size: 0.85rem;
  }

  .notifications-legend-item {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 12px;
    align-items: start;
  }

  .notifications-legend-swatch {
    width: 42px;
    height: 42px;
    border-radius: 14px;
    display: grid;
    place-items: center;
    border: 1px solid var(--theme-border);
  }

  .notifications-legend-swatch-ai {
    background: rgba(124, 58, 237, 0.14);
    color: #7c3aed;
  }

  .notifications-legend-swatch-service {
    background: rgba(8, 145, 178, 0.14);
    color: #0891b2;
  }

  .notifications-legend-swatch-hospitality {
    background: rgba(194, 65, 12, 0.14);
    color: #c2410c;
  }

  .notifications-legend-swatch-alert {
    background: rgba(37, 99, 235, 0.14);
    color: #2563eb;
  }

  .notifications-legend-title {
    font-weight: 800;
    margin-bottom: 4px;
  }

  .notifications-legend-copy,
  .notifications-card-copy,
  .notifications-empty-copy {
    margin: 0;
    line-height: 1.6;
  }

  @media (max-width: 980px) {
    .notifications-hero,
    .notifications-layout {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 760px) {
    .notifications-page {
      width: calc(100vw - 12px);
      margin: 6px auto;
      padding: 10px 6px 18px;
      gap: 16px;
    }

    .notifications-nav,
    .notifications-hero,
    .notifications-card {
      border-radius: 22px;
    }

    .notifications-nav {
      padding: 16px;
      flex-direction: column;
      align-items: stretch;
    }

    .notifications-nav-links {
      width: 100%;
    }

    .notifications-nav-link {
      flex: 1 1 0;
      text-align: center;
    }

    .notifications-hero,
    .notifications-card {
      padding: 20px;
    }

    .notifications-title {
      max-width: none;
      font-size: clamp(1.9rem, 9vw, 2.6rem);
    }

    .notifications-stat-grid {
      grid-template-columns: 1fr 1fr;
    }

    .notification-item {
      grid-template-columns: 1fr;
    }

    .notification-item-icon {
      width: 44px;
      height: 44px;
    }
  }
`;
