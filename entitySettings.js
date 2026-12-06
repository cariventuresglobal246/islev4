import { DEFAULT_APPEARANCE, MODE_OPTIONS, THEME_OPTIONS } from "./ThemeContext.jsx";
import { normalizeEntityLanguage } from "./entityI18nHelpers.js";

export const ENTITY_LANGUAGE_STORAGE_KEY = "isle.entity.language";
export const ENTITY_LANGUAGE_CHANGE_EVENT = "isle:entity-language-change";
export const ENTITY_APPEARANCE_STORAGE_KEY = "isle.entity.appearance";
export const ENTITY_APPEARANCE_CHANGE_EVENT = "isle:entity-appearance-change";

export const ENTITY_LANGUAGE_OPTIONS = [
  { id: "en", label: "English (Antigua, Bahamas, Barbados, Jamaica, Trinidad, etc.)" },
  { id: "es", label: "Espanol / Spanish (Cuba, Dominican Republic, Puerto Rico)" },
  { id: "fr", label: "Francais / French (Guadeloupe, Martinique, St. Barts, St. Martin)" },
  { id: "ht", label: "Kreyol Ayisyen / Haitian Creole (Haiti)" },
  { id: "nl", label: "Nederlands / Dutch (Aruba, Bonaire, Curacao, Sint Maarten)" },
  { id: "pap", label: "Papiamento (Aruba, Bonaire, Curacao)" },
];
export const ENTITY_THEME_OPTIONS = THEME_OPTIONS;
export const ENTITY_MODE_OPTIONS = MODE_OPTIONS;

const ENTITY_THEME_IDS = new Set(ENTITY_THEME_OPTIONS.map((option) => option.id));
const ENTITY_MODE_IDS = new Set(ENTITY_MODE_OPTIONS.map((option) => option.id));

const sanitizeEntityAppearance = (appearance, fallbackAppearance = DEFAULT_APPEARANCE) => {
  const safeFallbackTheme = ENTITY_THEME_IDS.has(fallbackAppearance?.theme)
    ? fallbackAppearance.theme
    : DEFAULT_APPEARANCE.theme;
  const safeFallbackMode = ENTITY_MODE_IDS.has(fallbackAppearance?.mode)
    ? fallbackAppearance.mode
    : DEFAULT_APPEARANCE.mode;

  return {
    theme: ENTITY_THEME_IDS.has(appearance?.theme) ? appearance.theme : safeFallbackTheme,
    mode: ENTITY_MODE_IDS.has(appearance?.mode) ? appearance.mode : safeFallbackMode,
  };
};

export const getStoredEntityLanguage = () => {
  if (typeof window === "undefined") return null;
  const storedLanguage = window.localStorage.getItem(ENTITY_LANGUAGE_STORAGE_KEY);
  return storedLanguage ? normalizeEntityLanguage(storedLanguage) : null;
};

export const getStoredEntityAppearance = () => {
  if (typeof window === "undefined") return null;

  try {
    const storedAppearance = window.localStorage.getItem(ENTITY_APPEARANCE_STORAGE_KEY);
    return storedAppearance ? sanitizeEntityAppearance(JSON.parse(storedAppearance)) : null;
  } catch {
    return null;
  }
};

export const resolveEntityLanguage = (language, fallbackLanguage = "en") =>
  normalizeEntityLanguage(language || fallbackLanguage);

export const resolveEntityAppearance = (appearance, fallbackAppearance = DEFAULT_APPEARANCE) =>
  sanitizeEntityAppearance(appearance, fallbackAppearance);

export const setStoredEntityLanguage = (language) => {
  const normalizedLanguage = normalizeEntityLanguage(language);
  if (typeof window === "undefined") return normalizedLanguage;

  window.localStorage.setItem(ENTITY_LANGUAGE_STORAGE_KEY, normalizedLanguage);
  window.dispatchEvent(
    new CustomEvent(ENTITY_LANGUAGE_CHANGE_EVENT, {
      detail: { language: normalizedLanguage },
    })
  );
  return normalizedLanguage;
};

export const setStoredEntityAppearance = (appearance, fallbackAppearance = DEFAULT_APPEARANCE) => {
  const normalizedAppearance = sanitizeEntityAppearance(appearance, fallbackAppearance);
  if (typeof window === "undefined") return normalizedAppearance;

  window.localStorage.setItem(
    ENTITY_APPEARANCE_STORAGE_KEY,
    JSON.stringify(normalizedAppearance)
  );
  window.dispatchEvent(
    new CustomEvent(ENTITY_APPEARANCE_CHANGE_EVENT, {
      detail: { appearance: normalizedAppearance },
    })
  );
  return normalizedAppearance;
};

export const applyAppearanceToDocument = (appearance, fallbackAppearance = DEFAULT_APPEARANCE) => {
  const normalizedAppearance = sanitizeEntityAppearance(appearance, fallbackAppearance);
  if (typeof document === "undefined") return normalizedAppearance;

  document.documentElement.dataset.theme = normalizedAppearance.theme;
  document.documentElement.dataset.mode = normalizedAppearance.mode;

  if (document.body) {
    document.body.dataset.theme = normalizedAppearance.theme;
    document.body.dataset.mode = normalizedAppearance.mode;
  }

  return normalizedAppearance;
};
