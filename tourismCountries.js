export const TOURISM_COUNTRIES = [
  { name: "Barbados", key: "barbados", flagUrl: "https://flagcdn.com/w320/bb.png" },
  { name: "Jamaica", key: "jamaica", flagUrl: "https://flagcdn.com/w320/jm.png" },
  { name: "Trinidad & Tobago", key: "trinidad", flagUrl: "https://flagcdn.com/w320/tt.png" },
  { name: "Bahamas", key: "bahamas", flagUrl: "https://flagcdn.com/w320/bs.png" },
  { name: "Bermuda", key: "bermuda", flagUrl: "https://flagcdn.com/w320/bm.png", nickname: "Bermudian", nationality: "Bermudian" },
  { name: "Belize", key: "belize", flagUrl: "https://flagcdn.com/w320/bz.png", nickname: "Belizean", nationality: "Belizean" },
  { name: "Guyana", key: "guyana", flagUrl: "https://flagcdn.com/w320/gy.png", nickname: "Guyanese", nationality: "Guyanese" },
  { name: "Suriname", key: "suriname", flagUrl: "https://flagcdn.com/w320/sr.png", nickname: "Surinamese", nationality: "Surinamese" },
  { name: "Saint Lucia", key: "saint_lucia", flagUrl: "https://flagcdn.com/w320/lc.png" },
  { name: "Grenada", key: "grenada", flagUrl: "https://flagcdn.com/w320/gd.png" },
  { name: "Antigua & Barbuda", key: "antigua", flagUrl: "https://flagcdn.com/w320/ag.png" },
  { name: "Dominica", key: "dominica", flagUrl: "https://flagcdn.com/w320/dm.png" },
  { name: "Saint Vincent", key: "saint_vincent", flagUrl: "https://flagcdn.com/w320/vc.png" },
  { name: "Saint Kitts & Nevis", key: "saint_kitts", flagUrl: "https://flagcdn.com/w320/kn.png" },
  { name: "Cuba", key: "cuba", flagUrl: "https://flagcdn.com/w320/cu.png" },
  { name: "Haiti", key: "haiti", flagUrl: "https://flagcdn.com/w320/ht.png" },
  { name: "Dominican Republic", key: "dominican_republic", flagUrl: "https://flagcdn.com/w320/do.png" },

  { name: "Aruba", key: "aruba", flagUrl: "https://flagcdn.com/w320/aw.png" },
  { name: "Curacao", key: "curacao", flagUrl: "https://flagcdn.com/w320/cw.png" },
  { name: "Sint Maarten", key: "sint_maarten", flagUrl: "https://flagcdn.com/w320/sx.png" },
  { name: "Bonaire", key: "bonaire", flagUrl: "https://flagcdn.com/w320/bq.png" },
  { name: "Saba", key: "saba", flagUrl: "https://flagcdn.com/w320/bq.png" },
  { name: "Sint Eustatius", key: "sint_eustatius", flagUrl: "https://flagcdn.com/w320/bq.png" },

  { name: "Martinique", key: "martinique", flagUrl: "https://flagcdn.com/w320/mq.png" },
  { name: "Guadeloupe", key: "guadeloupe", flagUrl: "https://flagcdn.com/w320/gp.png" },
  { name: "Saint Martin", key: "saint_martin", flagUrl: "https://flagcdn.com/w320/mf.png" },
  { name: "Saint Barthelemy", key: "saint_barthelemy", flagUrl: "https://flagcdn.com/w320/bl.png" },
  { name: "French Guiana", key: "french_guiana", flagUrl: "https://flagcdn.com/w320/gf.png" },

  { name: "Puerto Rico", key: "puerto_rico", flagUrl: "https://flagcdn.com/w320/pr.png" },
  { name: "US Virgin Islands", key: "us_virgin_islands", flagUrl: "https://flagcdn.com/w320/vi.png" },
  { name: "British Virgin Islands", key: "british_virgin_islands", flagUrl: "https://flagcdn.com/w320/vg.png" },
  { name: "Cayman Islands", key: "cayman_islands", flagUrl: "https://flagcdn.com/w320/ky.png" },
  { name: "Turks & Caicos", key: "turks_caicos", flagUrl: "https://flagcdn.com/w320/tc.png" },
  { name: "Montserrat", key: "montserrat", flagUrl: "https://flagcdn.com/w320/ms.png" },
  { name: "Anguilla", key: "anguilla", flagUrl: "https://flagcdn.com/w320/ai.png" },
];

const COUNTRY_LOOKUP = new Map();

const COUNTRY_SPOKEN_ALIASES = {
  barbados: ["barbados", "barbade"],
  trinidad: ["trinidad and tobago", "trinidad & tobago", "trinidad y tobago", "trinite et tobago", "trinidad"],
  bahamas: ["the bahamas", "bahamas", "les bahamas"],
  saint_lucia: ["saint lucia", "st lucia", "st. lucia", "sainte lucie"],
  antigua: ["antigua and barbuda", "antigua & barbuda", "antigua y barbuda", "antigua et barbuda", "antigua"],
  saint_vincent: ["saint vincent and the grenadines", "st vincent and the grenadines", "saint vincent", "st vincent", "st. vincent"],
  saint_kitts: ["saint kitts and nevis", "st kitts and nevis", "saint kitts", "st kitts", "st. kitts"],
  dominican_republic: ["dominican republic", "the dominican republic", "republica dominicana", "republique dominicaine"],
  haiti: ["haiti", "haïti"],
  curacao: ["curacao", "curaçao"],
  sint_maarten: ["sint maarten", "st maarten", "st. maarten"],
  sint_eustatius: ["sint eustatius", "statia"],
  martinique: ["martinique"],
  guadeloupe: ["guadeloupe"],
  saint_martin: ["saint martin", "st martin", "st. martin"],
  saint_barthelemy: ["saint barthelemy", "saint barthélemy", "st barts", "st. barts"],
  french_guiana: ["french guiana", "guyane francaise", "guyane française"],
  puerto_rico: ["puerto rico", "porto rico"],
  us_virgin_islands: ["us virgin islands", "u.s. virgin islands", "united states virgin islands"],
  british_virgin_islands: ["british virgin islands", "bvi"],
  cayman_islands: ["cayman islands", "the cayman islands", "caymans"],
  turks_caicos: ["turks and caicos", "turks & caicos", "turks and caicos islands"],
};

const normalizeCountryMentionText = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/&/g, " and ")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

TOURISM_COUNTRIES.forEach((country) => {
  const aliases = [
    country.name,
    country.key,
    country.nickname,
    country.nationality,
  ];

  if (country.key === "trinidad") {
    aliases.push("trinidad and tobago", "trinidad & tobago", "trinidad");
  }
  if (country.key === "saint_lucia") {
    aliases.push("st lucia", "st. lucia");
  }
  if (country.key === "bermuda") {
    aliases.push("bermuda", "bermudian");
  }
  if (country.key === "saint_vincent") {
    aliases.push("st vincent", "st. vincent", "saint vincent and the grenadines", "st vincent and the grenadines");
  }
  if (country.key === "saint_kitts") {
    aliases.push("st kitts", "st. kitts", "saint kitts", "st kitts and nevis", "st. kitts and nevis");
  }
  if (country.key === "antigua") {
    aliases.push("antigua and barbuda", "antigua");
  }

  aliases
    .filter(Boolean)
    .forEach((alias) => COUNTRY_LOOKUP.set(String(alias).trim().toLowerCase(), country));
});

const slugifyCountry = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

export const getTourismCountryMeta = (value) => {
  if (!value) return null;

  if (typeof value === "object" && value.name) {
    const resolved = COUNTRY_LOOKUP.get(String(value.name).trim().toLowerCase());
    return resolved ? { ...resolved, ...value } : { ...value, key: value.key || slugifyCountry(value.name) };
  }

  const raw = String(value || "").trim();
  if (!raw) return null;

  const resolved = COUNTRY_LOOKUP.get(raw.toLowerCase());
  if (resolved) return resolved;

  return {
    name: raw,
    key: slugifyCountry(raw),
    nickname: raw,
    nationality: raw,
    flagUrl: null,
  };
};

export const normalizeTourismCountryName = (value, fallback = "Barbados") =>
  getTourismCountryMeta(value)?.name || fallback;

export const getTourismCountryKey = (value, fallback = "barbados") =>
  getTourismCountryMeta(value)?.key || fallback;

export const getTourismCountryFlagUrl = (value) =>
  getTourismCountryMeta(value)?.flagUrl || null;

/** Resolve a Caribbean country mentioned anywhere in a natural-language request. */
export const findTourismCountryMention = (value) => {
  const normalizedValue = ` ${normalizeCountryMentionText(value)} `;
  if (normalizedValue.trim().length === 0) return null;

  const aliases = TOURISM_COUNTRIES.flatMap((country) => {
    const values = [
      country.name,
      country.key?.replace(/_/g, " "),
      country.nickname,
      country.nationality,
      ...(COUNTRY_SPOKEN_ALIASES[country.key] || []),
    ];
    return [...new Set(values.filter(Boolean).map(normalizeCountryMentionText))]
      .filter(Boolean)
      .map((alias) => ({ country, alias }));
  }).sort((a, b) => b.alias.length - a.alias.length);

  return aliases.find(({ alias }) => normalizedValue.includes(` ${alias} `))?.country || null;
};

export const getStoredSelectedTourismCountryName = (fallback = "Barbados") => {
  if (typeof window === "undefined") {
    return normalizeTourismCountryName(null, fallback);
  }

  try {
    const raw = window.localStorage?.getItem("selected_country");
    if (!raw) return normalizeTourismCountryName(null, fallback);

    try {
      const parsed = JSON.parse(raw);
      return normalizeTourismCountryName(
        parsed?.name || parsed?.country || parsed,
        fallback
      );
    } catch {
      return normalizeTourismCountryName(raw, fallback);
    }
  } catch {
    return normalizeTourismCountryName(null, fallback);
  }
};
