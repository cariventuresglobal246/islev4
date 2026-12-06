import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Languages, Save } from "lucide-react";

import { normalizeEntityLanguage, translateUiCopy } from "./entityI18nHelpers.js";
import { useTheme } from "./ThemeContext.jsx";
import {
  applyAppearanceToDocument,
  ENTITY_APPEARANCE_CHANGE_EVENT,
  ENTITY_APPEARANCE_STORAGE_KEY,
  ENTITY_LANGUAGE_OPTIONS,
  ENTITY_MODE_OPTIONS,
  ENTITY_THEME_OPTIONS,
  getStoredEntityAppearance,
  getStoredEntityLanguage,
  resolveEntityAppearance,
  resolveEntityLanguage,
  setStoredEntityAppearance,
  setStoredEntityLanguage,
} from "./entitySettings.js";

const ENTITY_SETTINGS_UI = {
  title: "Entity Settings",
  subtitle: "These settings apply only to the entities portal.",
  languageSection: "Portal Language",
  languageDescription:
    "Choose the language used inside the entities portal. This does not change the tourism dashboard settings.",
  languageLabel: "Entity portal language",
  saved: "Entity settings saved.",
  backToPortal: "Back to Entities Portal",
  currentLanguage: "Current language",
  currentTheme: "Current theme",
  currentMode: "Current mode",
  appearanceSection: "Appearance",
  appearanceDescription:
    "Choose a theme and mode for the entities portal. This stays separate from the tourism dashboard.",
  themeLabel: "Entity theme",
  modeLabel: "Entity mode",
  help: "Names, IDs, phone numbers, URLs, prices, and dates stay unchanged on purpose.",
  save: "Save",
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
  shadow: "var(--theme-shadow)",
};

const THEME_PREVIEW_STYLES = {
  default: {
    background: "linear-gradient(135deg, #06122a, #0c4da2 60%, #6dc8ff)",
    color: "#ffffff",
  },
  national: {
    background: "linear-gradient(180deg, #ffffff, #f8fbff)",
    color: "#0f172a",
    boxShadow: "inset 0 0 0 1px rgba(0, 37, 84, 0.08)",
  },
  gamified: {
    background: "linear-gradient(135deg, #ffdf8c, #8ef5ff 55%, #ffc7e7)",
    color: "#272343",
  },
  classy: {
    background: "linear-gradient(135deg, #f9efe2, #ead8bf 60%, #d7b894)",
    color: "#4a2c16",
  },
  smoky: {
    background: "linear-gradient(135deg, #111111, #2b2b2b 55%, #4b4b4b)",
    color: "#ffffff",
  },
  mono: {
    background: "linear-gradient(180deg, #ffffff, #fafafa)",
    color: "#000000",
    boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.1)",
  },
};

export default function EntitiesSettings() {
  const { i18n } = useTranslation();
  const { appearance: appAppearance } = useTheme();
  const [entityLanguage, setEntityLanguage] = useState(() =>
    resolveEntityLanguage(getStoredEntityLanguage(), i18n.resolvedLanguage || i18n.language)
  );
  const [entityAppearance, setEntityAppearance] = useState(() => getStoredEntityAppearance());
  const [ui, setUi] = useState(ENTITY_SETTINGS_UI);
  const [themeOptionsUi, setThemeOptionsUi] = useState(ENTITY_THEME_OPTIONS);
  const [modeOptionsUi, setModeOptionsUi] = useState(ENTITY_MODE_OPTIONS);
  const [saved, setSaved] = useState(false);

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
    let cancelled = false;

    const loadUi = async () => {
      const [nextUi, nextThemeOptions, nextModeOptions] = await Promise.all([
        translateUiCopy(ENTITY_SETTINGS_UI, normalizedLanguage, { localOnly: true }),
        translateUiCopy({ items: ENTITY_THEME_OPTIONS }, normalizedLanguage, { localOnly: true }),
        translateUiCopy({ items: ENTITY_MODE_OPTIONS }, normalizedLanguage, { localOnly: true }),
      ]);
      if (cancelled) return;
      setUi(nextUi);
      setThemeOptionsUi(nextThemeOptions.items || ENTITY_THEME_OPTIONS);
      setModeOptionsUi(nextModeOptions.items || ENTITY_MODE_OPTIONS);
    };

    loadUi();
    return () => {
      cancelled = true;
    };
  }, [normalizedLanguage]);

  useEffect(() => {
    if (!saved) return undefined;
    const timeoutId = window.setTimeout(() => setSaved(false), 2200);
    return () => window.clearTimeout(timeoutId);
  }, [saved]);

  useEffect(() => {
    if (getStoredEntityLanguage()) return;
    setEntityLanguage(fallbackLanguage);
  }, [fallbackLanguage]);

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

  const handleLanguageChange = (event) => {
    const nextLanguage = setStoredEntityLanguage(event.target.value);
    setEntityLanguage(nextLanguage);
    setSaved(true);
  };

  const handleThemeChange = (theme) => {
    const nextAppearance = setStoredEntityAppearance(
      { ...resolvedAppearance, theme },
      appAppearance
    );
    setEntityAppearance(nextAppearance);
    setSaved(true);
  };

  const handleModeChange = (mode) => {
    const nextAppearance = setStoredEntityAppearance(
      { ...resolvedAppearance, mode },
      appAppearance
    );
    setEntityAppearance(nextAppearance);
    setSaved(true);
  };

  return (
    <div
      data-i18n-skip="true"
      style={{
        minHeight: "100vh",
        background: T.bg,
        color: T.text,
        padding: 24,
        fontFamily: "var(--theme-font-body, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif)",
      }}
    >
      <div style={{ maxWidth: 880, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 18, flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "4px 10px", borderRadius: 999, border: `1px solid ${T.border}`, background: T.surfaceStrong, fontWeight: 800, fontSize: 12 }}>
                <Languages size={14} />
                <span>{ui.currentLanguage}: {ENTITY_LANGUAGE_OPTIONS.find((option) => option.id === normalizedLanguage)?.label || normalizedLanguage}</span>
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "4px 10px", borderRadius: 999, border: `1px solid ${T.border}`, background: T.surfaceStrong, fontWeight: 800, fontSize: 12 }}>
                <span>{ui.currentTheme}: {themeOptionsUi.find((option) => option.id === resolvedAppearance.theme)?.label || resolvedAppearance.theme}</span>
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "4px 10px", borderRadius: 999, border: `1px solid ${T.border}`, background: T.surfaceStrong, fontWeight: 800, fontSize: 12 }}>
                <span>{ui.currentMode}: {modeOptionsUi.find((option) => option.id === resolvedAppearance.mode)?.label || resolvedAppearance.mode}</span>
              </div>
            </div>
            <h1 style={{ margin: "14px 0 8px", fontSize: 30, lineHeight: 1.1 }}>{ui.title}</h1>
            <p style={{ margin: 0, color: T.textMuted, maxWidth: 700 }}>{ui.subtitle}</p>
          </div>

          <Link
            to="/entities"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 14px",
              borderRadius: 12,
              border: `1px solid ${T.border}`,
              background: T.surfaceStrong,
              color: T.text,
              textDecoration: "none",
              fontWeight: 800,
            }}
          >
            <ArrowLeft size={16} />
            <span>{ui.backToPortal}</span>
          </Link>
        </div>

        <section
          style={{
            border: `1px solid ${T.border}`,
            borderRadius: 18,
            background: T.surface,
            boxShadow: T.shadow,
            padding: 22,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start", flexWrap: "wrap", marginBottom: 18 }}>
            <div>
              <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>{ui.languageSection}</h2>
              <p style={{ margin: 0, color: T.textMuted, maxWidth: 640 }}>{ui.languageDescription}</p>
            </div>
            {saved ? (
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 12, border: `1px solid ${T.accent}`, background: T.accentSoft, color: T.accent, fontWeight: 800 }}>
                <Save size={15} />
                <span>{ui.saved}</span>
              </div>
            ) : null}
          </div>

          <label style={{ display: "block", fontWeight: 800, marginBottom: 8 }}>{ui.languageLabel}</label>
          <select
            value={normalizedLanguage}
            onChange={handleLanguageChange}
            style={{
              width: "100%",
              maxWidth: 560,
              padding: "12px 14px",
              borderRadius: 12,
              border: `1px solid ${T.border}`,
              background: T.surfaceStrong,
              color: T.text,
              fontWeight: 700,
            }}
          >
            {ENTITY_LANGUAGE_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>

          <div style={{ marginTop: 28, paddingTop: 22, borderTop: `1px solid ${T.border}` }}>
            <div style={{ marginBottom: 18 }}>
              <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>{ui.appearanceSection}</h2>
              <p style={{ margin: 0, color: T.textMuted, maxWidth: 640 }}>{ui.appearanceDescription}</p>
            </div>

            <label style={{ display: "block", fontWeight: 800, marginBottom: 10 }}>{ui.themeLabel}</label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 12,
              }}
            >
              {themeOptionsUi.map((option) => {
                const isActive = resolvedAppearance.theme === option.id;
                const previewStyle = THEME_PREVIEW_STYLES[option.id] || THEME_PREVIEW_STYLES.default;
                const previewLineColor = ["national", "classy", "mono"].includes(option.id)
                  ? "rgba(0,0,0,0.18)"
                  : "rgba(255,255,255,0.78)";

                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleThemeChange(option.id)}
                    style={{
                      textAlign: "left",
                      padding: 14,
                      borderRadius: 16,
                      border: `1px solid ${isActive ? T.accent : T.border}`,
                      background: T.surfaceStrong,
                      color: T.text,
                      cursor: "pointer",
                      boxShadow: isActive ? T.shadow : "none",
                    }}
                  >
                    <div
                      style={{
                        ...previewStyle,
                        minHeight: 108,
                        borderRadius: 14,
                        padding: 14,
                        display: "grid",
                        gap: 8,
                        alignContent: "end",
                        marginBottom: 12,
                      }}
                    >
                      <span style={{ display: "block", width: "58%", height: 12, borderRadius: 999, background: previewLineColor }} />
                      <span style={{ display: "block", width: "78%", height: 10, borderRadius: 999, background: previewLineColor, opacity: 0.75 }} />
                      <span style={{ display: "block", width: "42%", height: 10, borderRadius: 999, background: previewLineColor, opacity: 0.55 }} />
                    </div>
                    <div style={{ fontWeight: 800, marginBottom: 6 }}>{option.label}</div>
                    <div style={{ color: T.textMuted, fontSize: 14, lineHeight: 1.45 }}>{option.description}</div>
                  </button>
                );
              })}
            </div>

            <label style={{ display: "block", fontWeight: 800, margin: "20px 0 10px" }}>{ui.modeLabel}</label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 12,
              }}
            >
              {modeOptionsUi.map((option) => {
                const isActive = resolvedAppearance.mode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleModeChange(option.id)}
                    style={{
                      textAlign: "left",
                      padding: "14px 16px",
                      borderRadius: 16,
                      border: `1px solid ${isActive ? T.accent : T.border}`,
                      background: isActive ? T.accentSoft : T.surfaceStrong,
                      color: T.text,
                      cursor: "pointer",
                      fontWeight: 800,
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p style={{ margin: "18px 0 0", color: T.textMuted }}>{ui.help}</p>
        </section>
      </div>
    </div>
  );
}
