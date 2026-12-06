const ROOT_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/g, "");

export const TRANSLATE_API = ROOT_BASE.endsWith("/api")
  ? `${ROOT_BASE}/translate`
  : `${ROOT_BASE}/api/translate`;

const runtimeTranslationCache = new Map();

export const normalizeRuntimeLanguage = (language) =>
  String(language || "en")
    .trim()
    .toLowerCase()
    .split(",")[0]
    .split("-")[0] || "en";

export async function translateRuntimeText(value, language) {
  const rawValue = String(value || "");
  const trimmedValue = rawValue.trim();
  const normalizedLanguage = normalizeRuntimeLanguage(language);

  if (!trimmedValue || trimmedValue === "-" || normalizedLanguage === "en") {
    return rawValue;
  }

  const cacheKey = `${normalizedLanguage}::${trimmedValue}`;
  if (runtimeTranslationCache.has(cacheKey)) {
    return runtimeTranslationCache.get(cacheKey);
  }

  try {
    const response = await fetch(TRANSLATE_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: trimmedValue,
        targetLang: normalizedLanguage,
      }),
    });

    const data = await response.json().catch(() => ({}));
    const translatedText =
      response.ok && typeof data?.translatedText === "string" && data.translatedText.trim()
        ? data.translatedText.trim()
        : rawValue;

    runtimeTranslationCache.set(cacheKey, translatedText);
    return translatedText;
  } catch {
    return rawValue;
  }
}
