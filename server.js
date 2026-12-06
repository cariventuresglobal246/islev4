import { generateMetaText } from "./lib/metaAi.js";
// server.js
import "dotenv/config";
import express from "express";
import cors from "cors";
import session from "express-session";
import pgSession from "connect-pg-simple";
import passport from "passport";
import csurf from "csurf";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import axios from "axios";
import { createClient } from "@supabase/supabase-js";

// Routes imports
import profileRoutes from "./routes/profile.js";
import apiRoutes from "./routes/api.js";
import loginRoutes, { isAuthenticated } from "./routes/login.js";
import notificationsRoutes from "./routes/notify.js";
import tourismOnboardingRoutes from "./routes/tourismOnboarding.js";
import touristController from "./routes/touristcontroller.js";
import rewardsWalletRouter from "./routes/rewardsWallet.js";
import operatorManagementRouter from "./routes/operatorManagement.js";
import touristTips from "./routes/touristTips.js";
import tourismEntitiesRouter from "./routes/TourismEntities.js";
import entitiesAiRouter from "./routes/EntitiesAi.js";
import billsAgentRouter from "./routes/billsAgent.js";
import taxGuidanceRouter from "./routes/taxGuidance.js";

// ---------- Supabase (for prompts_count) ----------
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

// ---------- App ----------
const app = express();
const isDev = process.env.NODE_ENV !== "production";
if (!isDev) app.set("trust proxy", 1);

// ---------- CORS ----------
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:5175",
  "https://isleai.pages.dev",
  "https://isleai.net",
  "https://www.isleai.net",
  "https://isleai.org",
  "https://www.isleai.org",
  process.env.FRONTEND_URL,
  ...(process.env.FRONTEND_URLS || '').split(',').map((origin) => origin.trim()),
].filter(Boolean);

const corsOptions = {
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    console.warn(`CORS blocked request from: ${origin}`);
    const error = new Error("Not allowed by CORS");
    error.code = "CORS_ORIGIN_DENIED";
    return cb(error);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-CSRF-Token",
    "X-Entity-Id",
    "x-entity-id",
    "Accept-Language",
    "accept-language",
    "X-App-Language",
    "x-app-language",
  ],
  exposedHeaders: ["Content-Range", "Range"],
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

// ---------- Security (Helmet) ----------
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        fontSrc: ["'self'", "https:", "data:"],
        formAction: ["'self'"],
        frameAncestors: ["'self'"],
        imgSrc: [
          "'self'",
          "data:",
          "https://*.supabase.co",
          "https://maps.googleapis.com",
          "https://www.google.com",
          "https://*.gstatic.com",
        ],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        scriptSrcAttr: ["'none'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https:"],
        frameSrc: [
          "'self'",
          "https://www.google.com",
          "https://www.google.com/maps",
          "https://www.google.com/maps/embed",
          "https://maps.googleapis.com",
        ],
        upgradeInsecureRequests: [],
      },
    },
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ---------- Session ----------
const PgSession = pgSession(session);
const sessionOptions = {
  name: "sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: isDev
    ? { secure: false, httpOnly: true, sameSite: "lax", maxAge: 24 * 60 * 60 * 1000 }
    : { secure: true, httpOnly: true, sameSite: "none", maxAge: 24 * 60 * 60 * 1000 },
};

// Local development should remain usable when the production Postgres host is
// unavailable. Production keeps the durable Postgres-backed session store.
if (!isDev) {
  sessionOptions.store = new PgSession({
    conString: process.env.DATABASE_URL,
    tableName: "session",
    createTableIfMissing: true,
  });
}

app.use(session(sessionOptions));

app.use(passport.initialize());
app.use(passport.session());

app.use("/api/bills", billsAgentRouter);
app.use("/api/tax-guidance", taxGuidanceRouter);

const csrfProtection = csurf({
  cookie: isDev ? { httpOnly: false, secure: false, sameSite: "lax" } : { httpOnly: false, secure: true, sameSite: "none" },
});

const askLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.id || req.sessionID || "anonymous",
});

if (isDev) app.get("/debug/session", (req, res) => {
  res.json({ sessionID: req.sessionID, cookie: req.session?.cookie, passport: req.session?.passport, user: req.user || null });
});

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

async function incrementPromptsCount(userId) {
  try {
    const { data: promptData } = await supabase.from("prompts_count").select("id, count").eq("user_id", userId).single();
    if (promptData) await supabase.from("prompts_count").update({ count: promptData.count + 1 }).eq("id", promptData.id);
    else await supabase.from("prompts_count").insert({ user_id: userId, count: 1 });
  } catch (analyticsErr) {
    // no-op
  }
}

/* =========================================================================
   Tourism Search Logic / Categorization Constants (EXPANDED)
============================================================================ */

const TOURISM_DISCOVERY_KEYWORDS = {
  LIST: ["activities in", "things to do", "list activities", "give me activities", "show activities", "top activities", "best activities", "list 5", "top 5", "best 5", "recommendations", "ideas for"],
  CHILD_FRIENDLY: ["child friendly", "kid friendly", "kids", "children", "family", "family friendly", "for kids", "toddler"],
  CHEAPEST: ["cheapest", "lowest price", "most affordable", "least expensive"],
  BUDGET: ["cheap", "budget", "affordable", "low cost", "inexpensive", "free", "not expensive"],
  LUXURY: ["luxury", "luxurious", "vip", "premium", "exclusive", "high end", "fancy"],
  MOST_EXPENSIVE: ["most expensive", "highest price", "priciest", "splurge"],
  ADVENTURE: ["adventure", "extreme", "jet ski", "jetski", "snorkel", "dive", "surf", "atv", "zipline", "hike", "hiking", "safari", "scuba", "watersports"],
  FOOD: ["food", "eat", "restaurant", "seafood", "rum", "foodie", "culinary", "grub", "eats", "dining", "dinner", "lunch", "breakfast", "cafe", "street food"],
  CULTURE: ["culture", "cultural", "history", "historical", "museum", "heritage", "art", "monument", "architecture"],
  NIGHTLIFE: ["nightlife", "party", "club", "bar", "night out", "drinks", "pub", "dancing", "clubbing"],
  BEACH: ["beach", "beaches", "swim", "turtle", "catamaran", "ocean", "sea", "sand", "coast"],
  TONIGHT: ["tonight", "this evening", "later tonight"],
  HALF_DAY: ["half day", "half-day", "few hours", "short tour"],
  HIDDEN_GEMS: ["hidden gems", "hidden gem", "local favorite", "local favourites", "off the beaten path", "underrated", "secret spot", "not crowded"],
  PHOTO_SPOTS: ["photo spot", "photo spots", "best photos", "photography", "instagrammable", "instagram worthy", "scenic spots", "viewpoints", "views", "lookout"],
};

const TOURISM_AREAS = [
  "christ church", "st michael", "saint michael", "st james", "saint james", "st peter", "saint peter", "st lucy", "saint lucy",
  "st philip", "saint philip", "st george", "saint george", "st john", "saint john", "st joseph", "saint joseph", "st thomas",
  "saint thomas", "st andrew", "saint andrew", "bridgetown", "oistins", "holetown", "speightstown", "bathsheba", "st lawrence gap", "the gap",
  "west coast", "south coast", "east coast", "north coast"
];

const PERSON_HINTS = [
  "person", "people", "man", "woman", "artist", "singer", "actor", "actress", "chef", "guide", "politician", "prime minister",
  "historian", "cricketer", "footballer", "owner", "founder", "creator", "local"
];

const PLACE_HINTS = [
  "beach", "cave", "bay", "garden", "park", "museum", "church", "gap", "town", "city", "parish", "restaurant", "hotel", "inn",
  "fort", "harbour", "harbor", "coast", "boardwalk", "reserve", "wildlife", "flower", "lookout", "point", "square", "plaza", "market",
  "spring", "falls", "abbey", "cliff", "spot", "spots", "monument", "building", "shop", "store", "mall"
];

const THING_HINTS = ["food", "dish", "drink", "festival", "crop over", "history", "music", "flag", "currency", "language", "tradition", "custom", "recipe", "sport", "event", "celebration"];

const COUNTRY_SCOPE_CATALOG = [
  { canonical: "Barbados", aliases: ["barbados", "bajan", "barbadian"] },
  { canonical: "Jamaica", aliases: ["jamaica", "jamaican"] },
  { canonical: "Bermuda", aliases: ["bermuda", "bermudian"] },
  { canonical: "Trinidad & Tobago", aliases: ["trinidad", "tobago", "trinidad and tobago", "trinidad & tobago", "trinbagonian"] },
  { canonical: "Bahamas", aliases: ["bahamas", "bahamian"] },
  { canonical: "Belize", aliases: ["belize", "belizean"] },
  { canonical: "Guyana", aliases: ["guyana", "guyanese"] },
  { canonical: "Suriname", aliases: ["suriname", "surinamese"] },
  { canonical: "Saint Lucia", aliases: ["saint lucia", "st lucia", "st. lucia", "lucian"] },
  { canonical: "Grenada", aliases: ["grenada", "grenadian"] },
  { canonical: "Antigua & Barbuda", aliases: ["antigua", "antigua and barbuda", "antigua & barbuda", "antiguan", "barbudan"] },
  { canonical: "Dominica", aliases: ["dominica", "dominican"] },
  { canonical: "Saint Vincent", aliases: ["saint vincent", "st vincent", "st. vincent", "saint vincent and the grenadines", "vincentian"] },
  { canonical: "Saint Kitts & Nevis", aliases: ["saint kitts", "st kitts", "st. kitts", "nevis", "saint kitts and nevis", "kittitian", "nevisian"] },
  { canonical: "Cuba", aliases: ["cuba", "cuban"] },
  { canonical: "Haiti", aliases: ["haiti", "haitian"] },
  { canonical: "Dominican Republic", aliases: ["dominican republic", "dr"] },
  { canonical: "Aruba", aliases: ["aruba", "aruban"] },
  { canonical: "Curacao", aliases: ["curacao", "curaçao", "curacaoan"] },
  { canonical: "Sint Maarten", aliases: ["sint maarten", "st maarten", "st. maarten", "sint maartener"] },
  { canonical: "Bonaire", aliases: ["bonaire", "bonairian"] },
  { canonical: "Saba", aliases: ["saba", "saban"] },
  { canonical: "Sint Eustatius", aliases: ["sint eustatius", "st eustatius", "st. eustatius", "statia", "statian"] },
  { canonical: "Martinique", aliases: ["martinique", "martiniquais"] },
  { canonical: "Guadeloupe", aliases: ["guadeloupe", "guadeloupean"] },
  { canonical: "Saint Martin", aliases: ["saint martin", "st martin", "st. martin", "saint martinois"] },
  { canonical: "Saint Barthelemy", aliases: ["saint barthelemy", "st barthelemy", "st. barthelemy", "saint barth", "st barth", "barth"] },
  { canonical: "French Guiana", aliases: ["french guiana", "french guianese"] },
  { canonical: "Puerto Rico", aliases: ["puerto rico", "puerto rican"] },
  { canonical: "US Virgin Islands", aliases: ["us virgin islands", "u.s. virgin islands", "american virgin islands", "virgin islands"] },
  { canonical: "British Virgin Islands", aliases: ["british virgin islands", "bvi"] },
  { canonical: "Cayman Islands", aliases: ["cayman islands", "cayman", "caymanian"] },
  { canonical: "Turks & Caicos", aliases: ["turks and caicos", "turks & caicos", "turks caicos"] },
  { canonical: "Montserrat", aliases: ["montserrat", "montserratian"] },
  { canonical: "Anguilla", aliases: ["anguilla", "anguillan"] },
];

const SUPPORTED_RESPONSE_LANGUAGES = new Set(["en", "es", "fr", "ht", "nl", "pap"]);

const RESPONSE_LANGUAGE_NAMES = {
  en: "English",
  es: "Spanish",
  fr: "French",
  ht: "Haitian Creole",
  nl: "Dutch",
  pap: "Papiamento",
};

const ASK_RESPONSE_COPY = {
  en: {
    discoveryGeneric: "Here are activities that match your request{{areaSuffix}}.",
    areaSuffix: " in {{area}}",
    mapListDefault: "Here they are on the map.",
    mapSingle: "Here is {{title}} on the map.",
    mapFallback: "I could not confidently extract the earlier places, so here is {{country}} on the map.",
    mapParsingIssue: "I hit a parsing issue, so here is {{country}} on the map.",
    verifiedPersonUnknown: "I don't have enough verified information about that person right now.",
    countryScopeMismatch: "This chat is currently set to {{selectedCountry}}, so I can't answer about {{mentionedCountry}} here. Switch the flag to {{mentionedCountry}} first, then ask again.",
  },
  es: {
    discoveryGeneric: "Aqui tienes actividades que coinciden con tu solicitud{{areaSuffix}}.",
    areaSuffix: " en {{area}}",
    mapListDefault: "Aqui estan en el mapa.",
    mapSingle: "Aqui esta {{title}} en el mapa.",
    mapFallback: "No pude identificar con confianza los lugares anteriores, asi que aqui tienes {{country}} en el mapa.",
    mapParsingIssue: "Hubo un problema al interpretar la respuesta, asi que aqui tienes {{country}} en el mapa.",
    verifiedPersonUnknown: "No tengo suficiente informacion verificada sobre esa persona en este momento.",
    countryScopeMismatch: "Este chat esta configurado actualmente en {{selectedCountry}}, asi que no puedo responder aqui sobre {{mentionedCountry}}. Cambia la bandera a {{mentionedCountry}} primero y vuelve a preguntar.",
  },
  fr: {
    discoveryGeneric: "Voici des activites qui correspondent a votre demande{{areaSuffix}}.",
    areaSuffix: " a {{area}}",
    mapListDefault: "Les voici sur la carte.",
    mapSingle: "Voici {{title}} sur la carte.",
    mapFallback: "Je n'ai pas pu identifier avec certitude les lieux precedents, alors voici {{country}} sur la carte.",
    mapParsingIssue: "J'ai rencontre un probleme d'analyse, alors voici {{country}} sur la carte.",
    verifiedPersonUnknown: "Je n'ai pas assez d'informations verifiees sur cette personne pour le moment.",
    countryScopeMismatch: "Ce chat est actuellement regle sur {{selectedCountry}}, donc je ne peux pas repondre ici au sujet de {{mentionedCountry}}. Basculez d'abord le drapeau sur {{mentionedCountry}}, puis reposez votre question.",
  },
  ht: {
    discoveryGeneric: "Men aktivite ki matche ak sa ou mande a{{areaSuffix}}.",
    areaSuffix: " nan {{area}}",
    mapListDefault: "Men yo sou kat la.",
    mapSingle: "Men {{title}} sou kat la.",
    mapFallback: "Mwen pa t ka idantifye kote yo ak ase konfyans, se sa ki fe mwen montre w {{country}} sou kat la.",
    mapParsingIssue: "Te gen yon pwoblem analiz, se sa ki fe mwen montre w {{country}} sou kat la.",
    verifiedPersonUnknown: "Mwen pa gen ase enfomasyon verifye sou moun sa a kounye a.",
    countryScopeMismatch: "Chat sa a sou {{selectedCountry}} kounye a, kidonk mwen pa ka reponn sou {{mentionedCountry}} isit la. Chanje drapo a pou {{mentionedCountry}} avan epi mande anko.",
  },
  nl: {
    discoveryGeneric: "Hier zijn activiteiten die passen bij je verzoek{{areaSuffix}}.",
    areaSuffix: " in {{area}}",
    mapListDefault: "Hier staan ze op de kaart.",
    mapSingle: "Hier is {{title}} op de kaart.",
    mapFallback: "Ik kon de eerdere locaties niet zeker genoeg herkennen, dus hier is {{country}} op de kaart.",
    mapParsingIssue: "Ik had een probleem met het verwerken van de reactie, dus hier is {{country}} op de kaart.",
    verifiedPersonUnknown: "Ik heb op dit moment niet genoeg geverifieerde informatie over die persoon.",
    countryScopeMismatch: "Deze chat staat momenteel op {{selectedCountry}}, dus ik kan hier geen antwoord geven over {{mentionedCountry}}. Zet eerst de vlag op {{mentionedCountry}} en vraag het daarna opnieuw.",
  },
  pap: {
    discoveryGeneric: "Aki tin aktividatnan ku ta kombina ku bo petishon{{areaSuffix}}.",
    areaSuffix: " na {{area}}",
    mapListDefault: "Aki nan riba mapa.",
    mapSingle: "Aki ta {{title}} riba mapa.",
    mapFallback: "Mi no por a identifika e luganan anterior ku suficiente seguridat, p'esei aki ta {{country}} riba mapa.",
    mapParsingIssue: "Mi a topa ku un problema di analisis, p'esei aki ta {{country}} riba mapa.",
    verifiedPersonUnknown: "Mi no tin sufisiente informacion verifika riba e persona ei aworaki.",
    countryScopeMismatch: "E chat aki ta pone riba {{selectedCountry}} awor, asina mi no por kontesta tokante {{mentionedCountry}} aki. Kambia e bandera pa {{mentionedCountry}} prome, despues puntra atrobe.",
  },
};

const normalizeResponseLanguage = (language = "en") => {
  const normalized = String(language || "en").split(",")[0].split("-")[0].trim().toLowerCase();
  return SUPPORTED_RESPONSE_LANGUAGES.has(normalized) ? normalized : "en";
};

const interpolateResponseText = (template, values = {}) =>
  String(template || "").replace(/\{\{(\w+)\}\}/g, (_, key) => String(values?.[key] ?? ""));

const getResponseText = (language, key, values = {}) => {
  const normalizedLanguage = normalizeResponseLanguage(language);
  const dictionary = ASK_RESPONSE_COPY[normalizedLanguage] || ASK_RESPONSE_COPY.en;
  return interpolateResponseText(dictionary[key] || ASK_RESPONSE_COPY.en[key] || key, values);
};

const buildResponseLanguageInstruction = (language) =>
  `Reply in ${RESPONSE_LANGUAGE_NAMES[normalizeResponseLanguage(language)] || "English"}. Keep the brand name "Isle" exactly as "Isle" if you mention it.`;

const callMetaText = (finalPrompt, timeoutMs = 30_000) => generateMetaText(finalPrompt, { timeoutMs });

const normalizeTourismText = (s = "") =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const normalizeListingType = (value = "") => String(value || "").trim().toLowerCase();
const NON_BOOKABLE_PROPERTY_TYPES = new Set(["property for sale", "land for sale"]);

const hasSalePrice = (listing) => {
  const numeric = Number(listing?.sale_price);
  return Number.isFinite(numeric) && numeric > 0;
};

const isLandPropertyType = (listing) => {
  const listingType = normalizeListingType(listing?.property_type);
  return listingType === "land"
    || listingType === "land for sale"
    || listingType.includes("lot")
    || listingType.includes("parcel");
};

const isSaleMarketListing = (listing) =>
  hasSalePrice(listing) || NON_BOOKABLE_PROPERTY_TYPES.has(normalizeListingType(listing?.property_type));

const isLandSaleListing = (listing) =>
  isSaleMarketListing(listing) && isLandPropertyType(listing);

const isHouseSaleListing = (listing) =>
  isSaleMarketListing(listing) && !isLandSaleListing(listing);

const normalizeCountryName = (value = "") => {
  const cleaned = String(value || "").trim();
  return cleaned || "Barbados";
};

const detectCrossCountryMention = (prompt = "", selectedCountry = "") => {
  const normalizedPrompt = normalizeTourismText(prompt);
  const normalizedSelected = normalizeTourismText(selectedCountry);
  if (!normalizedPrompt || !normalizedSelected) return null;

  for (const entry of COUNTRY_SCOPE_CATALOG) {
    if (normalizeTourismText(entry.canonical) === normalizedSelected) continue;
    if ((entry.aliases || []).some((alias) => alias && containsWholePhrase(normalizedPrompt, alias))) {
      return entry.canonical;
    }
  }
  return null;
};

const extractMetadataValues = (metadata) => {
  if (metadata == null) return [];
  if (typeof metadata === "string") {
    try {
      return extractMetadataValues(JSON.parse(metadata));
    } catch {
      return [metadata];
    }
  }
  if (Array.isArray(metadata)) return metadata.flatMap(extractMetadataValues);
  if (typeof metadata === "object") return Object.values(metadata).flatMap(extractMetadataValues);
  return [String(metadata)];
};

const escapeRegExp = (s = "") => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildWordBoundaryRegex = (phrase = "") => {
  const normalized = normalizeTourismText(phrase);
  if (!normalized) return null;
  const pattern = normalized.split(" ").map(escapeRegExp).join("\\s+");
  return new RegExp(`(^|\\s)${pattern}(?=\\s|$)`, "i");
};

const containsWholePhrase = (text = "", phrase = "") => {
  const rx = buildWordBoundaryRegex(phrase);
  return rx ? rx.test(normalizeTourismText(text)) : false;
};

const extractEntityQuery = (text = "") => {
  let cleaned = String(text || "").trim();
  cleaned = cleaned.replace(/^(hi|hello|hey|please|can\s+you|could\s+you|would\s+you|i\s+want\s+to\s+know|i\s+would\s+love\s+to\s+know|i\s+was\s+wondering(?:\s+if\s+you\s+could)?|do\s+you\s+know)\s+/i, "");
  cleaned = cleaned.replace(/^(tell\s+me(?:\s+about)?|what\s+are|what\s+is|what's|who\s+is|who's|where\s+are|where\s+is|where's|give\s+me(?:\s+some)?\s+info(?:rmation)?\s+on|info\s+on|information\s+on|about|show\s+me)\s+/i, "");
  return cleaned.replace(/\?+$/g, "").trim();
};

const activityBlob = (activity = {}) =>
  normalizeTourismText(
    [
      activity.title,
      activity.name,
      activity.category,
      activity.short_description,
      activity.meeting_point_text,
      activity.meeting_point_address,
      activity.location_name,
      Array.isArray(activity.highlights) ? activity.highlights.join(" ") : activity.highlights,
      Array.isArray(activity.what_to_bring) ? activity.what_to_bring.join(" ") : activity.what_to_bring,
      activity.difficulty,
      typeof activity.metadata === "string" ? activity.metadata : JSON.stringify(activity.metadata || {}),
    ]
      .filter(Boolean)
      .join(" ")
  );

const detectDiscoveryIntents = (prompt = "") => {
  const text = normalizeTourismText(prompt);
  return Object.entries(TOURISM_DISCOVERY_KEYWORDS)
    .filter(([, words]) => words.some((word) => containsWholePhrase(text, word)))
    .map(([key]) => key);
};

const collectDiscoveryAreaCandidates = (activities = [], countryName = "") => {
  const country = normalizeTourismText(countryName);
  const areas = new Set(TOURISM_AREAS);

  const addArea = (value) => {
    let cleaned = normalizeTourismText(value);
    if (country) {
      cleaned = cleaned.replace(new RegExp(`\\b${escapeRegExp(country)}\\b`, "g"), " ");
    }
    cleaned = cleaned.replace(/\bthe\b/g, " ").replace(/\s+/g, " ").trim();
    if (!cleaned || cleaned.length < 3 || cleaned.length > 40) return;
    const wordCount = cleaned.split(" ").filter(Boolean).length;
    if (wordCount > 5) return;
    if (!/[a-z]/i.test(cleaned)) return;
    areas.add(cleaned);
  };

  for (const activity of activities || []) {
    [
      activity?.location_name,
      activity?.meeting_point_text,
      activity?.meeting_point_address,
      ...extractMetadataValues(activity?.metadata),
    ]
      .filter(Boolean)
      .forEach((value) => {
        String(value)
          .split(/,|\/|\|| - /g)
          .map((segment) => segment.trim())
          .filter(Boolean)
          .forEach(addArea);
      });
  }

  return Array.from(areas).sort((a, b) => b.length - a.length);
};

const detectDiscoveryArea = (prompt = "", areaCandidates = TOURISM_AREAS) => {
  const text = normalizeTourismText(prompt);
  return (areaCandidates || []).find((area) => containsWholePhrase(text, area)) || null;
};

const looksLikeDiscoveryPrompt = (prompt = "") => {
  const text = normalizeTourismText(prompt);
  const discoveryPhrases = [
    "activities", "things to do", "experiences", "tours", "adventure", "nightlife", "food", 
    "culture", "beach", "hidden gem", "family friendly", "kid friendly", "cheap", "luxury", 
    "photo spot", "photo spots", "best spots", "recommendations", "ideas for"
  ];
  return discoveryPhrases.some((phrase) => containsWholePhrase(text, phrase));
};

const classifyTourismEntityQuery = (text = "") => {
  const raw = String(text || "").trim();
  const normalized = normalizeTourismText(raw);
  const entity = normalizeTourismText(extractEntityQuery(raw));

  if (!raw) return "thing";
  if (/^\s*who\s+(is|was)\b/i.test(raw) || PERSON_HINTS.some((hint) => containsWholePhrase(normalized, hint))) return "person";
  if (PLACE_HINTS.some((hint) => containsWholePhrase(entity, hint) || containsWholePhrase(normalized, hint))) return "place";
  if (THING_HINTS.some((hint) => containsWholePhrase(entity, hint) || containsWholePhrase(normalized, hint))) return "thing";
  if (/^\s*(tell\s+me\s+about|what\s+is|what's|where\s+is|where's)\b/i.test(raw) && entity.split(" ").length >= 2) return "place";
  return "thing";
};

const isLocationIntent = (text = "") =>
  /\b(where|location|located|address|directions?|how\s+to\s+get|how\s+do\s+i\s+get|map|near\s+me|nearest|navigate|route\s+to|take\s+me\s+to|show\s+me\s+(it|them)\s+on\s+the\s+map|show\s+on\s+map|where\s+exactly)\b/i.test(
    String(text || "")
  );

const isMapFollowUpIntent = (text = "") => {
  const normalized = normalizeTourismText(text);
  return [
    "show me them on the map", "show them on the map", "show me it on the map", "show it on the map",
    "map them", "map it", "put them on the map", "put it on the map",
    "where are they", "where are those", "where is it", "show on map"
  ].some((phrase) => containsWholePhrase(normalized, phrase));
};

const buildDiscoverySummary = (intents = [], area = null, language = "en") => {
  const areaSuffix = area ? getResponseText(language, "areaSuffix", { area: area.replace(/\b\w/g, (m) => m.toUpperCase()) }) : "";
  return getResponseText(language, "discoveryGeneric", { areaSuffix });
};

const findBestRegisteredActivityMatch = (activities = [], prompt = "") => {
  const needle = normalizeTourismText(prompt);
  if (!needle) return null;

  const ranked = (activities || [])
    .filter((a) => a && a.active !== false)
    .map((activity) => {
      const title = normalizeTourismText(activity?.title || activity?.name || "");
      if (!title) return { activity, score: 0, exact: false };
      let score = 0;
      if (containsWholePhrase(needle, title)) score += 120;
      if (containsWholePhrase(title, needle)) score += 80;
      const overlap = title.split(" ").filter((word) => word.length > 2 && containsWholePhrase(needle, word)).length;
      score += overlap * 12;
      return { activity, score, exact: needle === title };
    })
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  if (!best) return null;
  if (best.exact) return best.activity;
  return best.score >= 24 ? best.activity : null;
};

const rankDiscoveryActivities = (activities = [], discoveryIntents = [], discoveryArea = null, prompt = "") => {
  const text = normalizeTourismText(prompt);
  let ranked = (activities || []).filter((a) => a && a.active !== false);

  if (discoveryArea) ranked = ranked.filter((a) => activityBlob(a).includes(discoveryArea));
  if (discoveryIntents.includes("CHILD_FRIENDLY")) ranked = ranked.filter((a) => String(a?.difficulty || "").toLowerCase().includes("family") || Number(a?.min_age || 99) <= 12 || /family|kids|children|toddler/.test(activityBlob(a)));
  if (discoveryIntents.includes("ADVENTURE")) ranked = ranked.filter((a) => /adventure|extreme|jet ski|jetski|snorkel|dive|surf|atv|zipline|hike|safari|scuba/.test(activityBlob(a)));
  if (discoveryIntents.includes("FOOD")) ranked = ranked.filter((a) => /food|eat|seafood|rum|culinary|restaurant|dining|dinner|lunch|breakfast|cafe/.test(activityBlob(a)));
  if (discoveryIntents.includes("CULTURE")) ranked = ranked.filter((a) => /culture|history|museum|heritage|art|histor|monument|architecture/.test(activityBlob(a)));
  if (discoveryIntents.includes("NIGHTLIFE")) ranked = ranked.filter((a) => /night|party|club|bar|music|drinks|pub|dancing/.test(activityBlob(a)));
  if (discoveryIntents.includes("BEACH")) ranked = ranked.filter((a) => /beach|swim|turtle|catamaran|coast|sea|ocean|sand/.test(activityBlob(a)));
  if (discoveryIntents.includes("TONIGHT")) ranked = ranked.filter((a) => /night|sunset|evening/.test(activityBlob(a)) || /pm/.test(String(a?.start_time || "").toLowerCase()) || /^1[6-9]:|^2[0-3]:/.test(String(a?.start_time || "").toLowerCase()));
  if (discoveryIntents.includes("HALF_DAY")) ranked = ranked.filter((a) => {
    const mins = Number(a?.duration_minutes || 0);
    return (mins >= 120 && mins <= 360) || /half day/.test(String(a?.duration_text || "").toLowerCase());
  });
  if (discoveryIntents.includes("HIDDEN_GEMS")) ranked = ranked.filter((a) => /hidden|local|underrated|off the beaten path|gem|secret spot/.test(activityBlob(a)) || (Number(a?.average_rating || 0) >= 4 && Number(a?.review_count || 0) > 0 && Number(a?.review_count || 0) <= 40));

  ranked = ranked.map((a) => ({
    ...a,
    _score:
      Number(a?.average_rating || 0) * 10 +
      Math.min(Number(a?.review_count || 0), 100) / 10 +
      (discoveryArea && activityBlob(a).includes(discoveryArea) ? 25 : 0) +
      (text.includes(normalizeTourismText(a?.title || a?.name || "")) ? 20 : 0) +
      (discoveryIntents.includes("TONIGHT") && (/night|sunset|evening/.test(activityBlob(a)) || /pm/.test(String(a?.start_time || "").toLowerCase())) ? 15 : 0) +
      (discoveryIntents.includes("HIDDEN_GEMS") && (Number(a?.review_count || 0) <= 40 || /hidden|local|underrated|gem/.test(activityBlob(a))) ? 12 : 0),
  }));

  ranked.sort((a, b) => b._score - a._score);
  if (discoveryIntents.includes("CHEAPEST") || discoveryIntents.includes("BUDGET")) ranked.sort((a, b) => Number(a?.base_price || 0) - Number(b?.base_price || 0));
  if (discoveryIntents.includes("LUXURY") || discoveryIntents.includes("MOST_EXPENSIVE")) ranked.sort((a, b) => Number(b?.base_price || 0) - Number(a?.base_price || 0));

  return ranked.slice(0, 5).map(({ _score, ...rest }) => rest);
};

const titleCase = (value = "") =>
  String(value || "")
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());

const parseConversationContext = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const extractLastAssistantContextText = (conversation = []) => {
  const lastAssistant = [...(Array.isArray(conversation) ? conversation : [])]
    .reverse()
    .find((msg) => msg?.role === "assistant");

  if (!lastAssistant) return "";

  const chunks = [];
  if (typeof lastAssistant.content === "string" && lastAssistant.content.trim()) chunks.push(lastAssistant.content.trim());
  if (typeof lastAssistant.response === "string" && lastAssistant.response.trim()) chunks.push(lastAssistant.response.trim());

  if (Array.isArray(lastAssistant.activities) && lastAssistant.activities.length) {
    chunks.push(
      lastAssistant.activities
        .map((a, i) => `${i + 1}. **${a?.title || a?.name || ""}**${a?.location_name ? ` - ${a.location_name}` : ""}`)
        .filter(Boolean)
        .join("\n")
    );
  }

  if (Array.isArray(lastAssistant.maps) && lastAssistant.maps.length) {
    chunks.push(
      lastAssistant.maps
        .map((m, i) => `${i + 1}. **${m?.title || ""}**${m?.subtitle ? ` - ${m.subtitle}` : ""}`)
        .filter(Boolean)
        .join("\n")
    );
  }

  return chunks.filter(Boolean).join("\n").trim();
};

const buildGMapsEmbedUrl = (query = "") => {
  const q = String(query || "").trim();
  if (!q) return null;
  return `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
};

const extractMapCandidatesFromText = (text = "", countryName = "Barbados") => {
  const raw = String(text || "").trim();
  if (!raw) return [];

  const segments = raw
    .replace(/\r?\n/g, "\n")
    .replace(/(\d+)\.\s+\*\*/g, "\n$1. **")
    .replace(/(\d+)\.\s+(?=[A-Z])/g, "\n$1. ")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const results = [];
  const seen = new Set();

  const addCandidate = (name) => {
    const cleaned = String(name || "")
      .replace(/^\s*\d+\.\s*/, "")
      .replace(/^[-*•]+\s*/, "")
      .replace(/^['"“”]+|['"“”]+$/g, "")
      .replace(/\s*located\s+on.*$/i, "")
      .replace(/\s*situated\s+on.*$/i, "")
      .replace(/\s*known\s+for.*$/i, "")
      .replace(/\s*featuring.*$/i, "")
      .replace(/\s*offering.*$/i, "")
      .trim();

    if (!cleaned || cleaned.length < 3) return;
    const key = normalizeTourismText(cleaned);
    if (!key || seen.has(key)) return;
    if (!/ (beach|cave|bay|garden|abbey|gap|town|point|boardwalk|museum|park|lookout|cliff|fort|spot|spots) /i.test(cleaned) && cleaned.split(" ").length > 6) return;

    seen.add(key);
    const query = `${cleaned}${countryName ? `, ${countryName}` : ""}`;
    results.push({
      title: cleaned,
      query,
      mapEmbedUrl: buildGMapsEmbedUrl(query),
    });
  };

  for (const segment of segments) {
    const boldMatches = [...segment.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]);
    if (boldMatches.length) {
      boldMatches.forEach(addCandidate);
      continue;
    }

    const leadingName = segment.match(/^\d+\.\s*([^:.\-–—]+(?:beach|cave|bay|garden|abbey|gap|town|point|boardwalk|museum|park|lookout|cliff|fort|spot|spots))/i);
    if (leadingName) {
      addCandidate(leadingName[1]);
      continue;
    }

    if (/[:\-–—]/.test(segment)) addCandidate(segment.split(/[:\-–—]/)[0]);

    const parenMatch = segment.match(/^(.+?)\s*\(([^)]+)\)/);
    if (parenMatch) addCandidate(parenMatch[1]);

    if (/ (beach|cave|bay|garden|abbey|gap|town|point|boardwalk|museum|park|lookout|cliff|fort|spot|spots) /i.test(segment) && segment.length <= 120) {
      addCandidate(segment.replace(/\*\*/g, ""));
    }
  }

  return results.slice(0, 8);
};

const buildMapListResponse = (spots = [], responseText = null, language = "en") => ({
  mode: "map_list",
  responseType: "map_list",
  response: responseText || getResponseText(language, "mapListDefault"),
  mapEmbedUrl: null,
  mapList: spots,
  maps: spots,
  activity: null,
  activities: [],
});

// ---------- API Routes Mounting ----------

app.use("/api/tourist/wallet", rewardsWalletRouter);
app.use("/api/operator", operatorManagementRouter);
app.use("/tourist", touristController);
app.use("/api/tourist", touristController);
app.use("/auth", loginRoutes);
app.use("/api", tourismEntitiesRouter);
app.use("/api/tourism-entities", tourismEntitiesRouter);
app.use("/api/tourism-entities", entitiesAiRouter);
app.use("/api", profileRoutes);
app.use("/api", apiRoutes);
app.use("/api", notificationsRoutes);
app.use("/api/tourism-onboarding", tourismOnboardingRoutes);
app.use("/api/tourist-tips", touristTips);

app.post("/api/translate", askLimiter, async (req, res) => {
  try {
    const rawText = String(req.body?.text || "").trim();
    const targetLang = normalizeResponseLanguage(req.body?.targetLang || req.body?.language || "en");

    if (!rawText) return res.status(400).json({ error: "text is required" });
    if (targetLang === "en") return res.json({ translatedText: rawText });
    if (!process.env.META_API_KEY) return res.status(500).json({ error: "AI service not configured" });

    const translatedText = await callMetaText(
      [
        "You are a translation service for a tourism web app.",
        `Translate the user text into ${RESPONSE_LANGUAGE_NAMES[targetLang] || "English"}.`,
        "Preserve proper nouns, place names, business names, dates, times, prices, IDs, and brand names.",
        "Return only the translated text.",
        "If the text is already in the target language, return it unchanged.",
        "",
        `TEXT: ${rawText}`,
      ].join("\n")
    );

    return res.json({ translatedText: String(translatedText || rawText).trim() || rawText });
  } catch (error) {
    console.error("[/api/translate] error:", error?.response?.data || error?.message || error);
    return res.status(500).json({ error: "Translation failed" });
  }
});

app.post("/api/detect-language", askLimiter, async (req, res) => {
  try {
    const text = String(req.body?.text || "").trim();
    if (!text) return res.status(400).json({ error: "text is required" });
    if (!process.env.META_API_KEY) return res.status(500).json({ error: "AI service not configured" });

    const detected = await callMetaText(
      [
        "Detect the language of this speech transcript.",
        "Allowed answers: en, es, fr, ht, nl, pap.",
        "Use ht for Haitian Creole and pap for Papiamento/Papiamentu.",
        "Return exactly one language code and nothing else.",
        "",
        `TRANSCRIPT: ${text}`,
      ].join("\n"),
      10_000
    );
    const language = String(detected || "").trim().toLowerCase().match(/\b(en|es|fr|ht|nl|pap)\b/)?.[1];
    if (!language) return res.status(422).json({ error: "Language could not be detected" });
    return res.json({ language });
  } catch (error) {
    console.error("[/api/detect-language] error:", error?.response?.data || error?.message || error);
    return res.status(500).json({ error: "Language detection failed" });
  }
});

app.post("/api/activity-match", isAuthenticated, askLimiter, csrfProtection, async (req, res) => {
  try {
    const transcript = String(req.body?.transcript || "").trim();
    if (!transcript) return res.status(400).json({ error: "transcript is required" });

    const { data, error } = await supabase
      .schema("tourism_entities")
      .from("activitiesprovider_activities")
      .select("id, title, name, country, category, location_name, meeting_point_text, meeting_point_address, short_description, active")
      .eq("active", true)
      .limit(500);
    if (error) throw error;

    const activities = Array.isArray(data) ? data.filter((activity) => activity?.active !== false) : [];
    const localMatch = findBestRegisteredActivityMatch(activities, transcript);
    if (localMatch) return res.json({ activity: localMatch, source: "registered" });
    if (!activities.length || !process.env.META_API_KEY) return res.json({ activity: null, source: "none" });

    const normalizedRequest = normalizeTourismText(transcript)
      .replace(/\b(?:i|we|want|would|like|need|to|book|booking|reserve|reservation|please|the|a|an|activity|tour|for|me|us)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const requestTerms = normalizedRequest.split(" ").filter((term) => term.length > 1);
    const titleCandidates = activities
      .map((activity) => {
        const title = String(activity?.title || activity?.name || "").trim();
        const normalizedTitle = normalizeTourismText(title);
        const score = requestTerms.reduce((total, term) => {
          if (normalizedTitle.includes(term)) return total + 40;
          const titleTerm = normalizedTitle.split(" ").find((word) => word.startsWith(term.slice(0, 3)) || term.startsWith(word.slice(0, 3)));
          return total + (titleTerm ? 15 : 0);
        }, 0);
        return { activity, title, score };
      })
      .filter((candidate) => candidate.title)
      .sort((left, right) => right.score - left.score || left.title.localeCompare(right.title))
      .slice(0, 8);
    if (!titleCandidates.length) return res.json({ activity: null, source: "none" });

    const responseText = await callMetaText([
      "Match an imperfect spoken tourism activity name to one of the candidate titles.",
      "Speech may be shortened or phonetically misheard. Use meaning and sound, but do not invent titles.",
      "For example, Harris, Hari, Harrison Kid, and Harrison Cave may refer to Harrison's Cave if that title is present.",
      "Return exactly JSON in this form: {\"candidateIndex\": 0} or {\"candidateIndex\": null}.",
      `SPOKEN REQUEST: ${transcript}`,
      `CANDIDATE TITLES: ${JSON.stringify(titleCandidates.map((candidate, index) => ({ candidateIndex: index, title: candidate.title })))}`,
    ].join("\n"), 12_000);
    const jsonText = String(responseText || "").match(/\{[\s\S]*\}/)?.[0] || "{}";
    let candidateIndex = null;
    try {
      const parsedIndex = JSON.parse(jsonText)?.candidateIndex;
      candidateIndex = Number.isInteger(parsedIndex) ? parsedIndex : null;
    } catch {
      candidateIndex = null;
    }
    const activity = candidateIndex !== null ? titleCandidates[candidateIndex]?.activity || null : null;
    return res.json({ activity, source: activity ? "meta-title-match" : "none" });
  } catch (error) {
    console.error("[/api/activity-match] error:", error?.response?.data || error?.message || error);
    return res.status(500).json({ error: "Activity matching failed" });
  }
});
// ---------- AI Core Logic ----------

app.post("/ask", isAuthenticated, askLimiter, csrfProtection, async (req, res) => {
  try {
    const { prompt, rawQuery, userId, countryName, activityId, propertyListingId, conversationContext, previousAssistantMessage, previousAssistantResponse, language } = req.body;

    if (!userId || userId !== req.user.id) {
      return res.status(403).json({ error: "Unauthorized: User ID mismatch" });
    }

    const routedUserText = String(rawQuery || prompt || "").trim();
    const llmUserText = String(prompt || rawQuery || "").trim();
    const responseLanguage = normalizeResponseLanguage(
      language ||
      req.headers["x-app-language"] ||
      req.headers["accept-language"] ||
      "en"
    );
    const languageInstruction = buildResponseLanguageInstruction(responseLanguage);
    const selectedCountry = normalizeCountryName(countryName);
    const mentionedOtherCountry = detectCrossCountryMention(routedUserText, selectedCountry);

    if (!routedUserText) return res.status(400).json({ error: "Prompt is required" });
    if (!process.env.META_API_KEY) return res.status(500).json({ error: "AI service not configured" });

    if (mentionedOtherCountry) {
      return res.json({
        mode: "country_scope_mismatch",
        responseType: "text",
        response: getResponseText(responseLanguage, "countryScopeMismatch", {
          selectedCountry,
          mentionedCountry: mentionedOtherCountry,
        }),
        mapEmbedUrl: null,
        activity: null,
        activities: [],
        mapList: [],
        maps: [],
      });
    }

    incrementPromptsCount(req.user.id).catch(() => {});

    const recentConversation = parseConversationContext(conversationContext);
    const explicitAssistantText = String(previousAssistantMessage || previousAssistantResponse || "").trim();
    const lastAssistantText = explicitAssistantText || extractLastAssistantContextText(recentConversation);

    const entityType = classifyTourismEntityQuery(routedUserText);
    const locationIntent = isLocationIntent(routedUserText);
    const mapFollowUp = isMapFollowUpIntent(routedUserText);
    const discoveryIntents = detectDiscoveryIntents(routedUserText);
    let discoveryArea = detectDiscoveryArea(routedUserText);
    let discoveryPrompt = looksLikeDiscoveryPrompt(routedUserText) && (discoveryIntents.length > 0 || !!discoveryArea);

    if (entityType === "person") {
      const personInstruction = [
        `You are a helpful local knowledge assistant for ${selectedCountry}.`,
        languageInstruction,
        "Provide accurate, factual information about the person asked about.",
        `If they are a local figure from ${selectedCountry} (like a journalist, reporter, politician, artist, or athlete), state their actual profession accurately.`,
        "CRITICAL: Do NOT invent tourism credentials or fake job titles for them.",
        `If you do not know exactly who the person is, simply reply: '${getResponseText(responseLanguage, "verifiedPersonUnknown")}'`
      ].join("\n");

      const text = await callMetaText(`${personInstruction}\n\nUSER_QUESTION:\n${llmUserText}`);
      
      return res.json({
        mode: "person",
        responseType: "text",
        response: text,
        mapEmbedUrl: null,
        activity: null,
        activities: [],
        mapList: [],
        maps: []
      });
    }

    if (mapFollowUp) {
      try {
        const candidates = extractMapCandidatesFromText(lastAssistantText, selectedCountry);
        if (candidates.length >= 2) {
          return res.json(buildMapListResponse(candidates, getResponseText(responseLanguage, "mapListDefault"), responseLanguage));
        }
        if (candidates.length === 1) {
          return res.json({
            mode: "followup_map",
            responseType: "map",
            response: getResponseText(responseLanguage, "mapSingle", { title: candidates[0].title }),
            mapEmbedUrl: candidates[0].mapEmbedUrl,
            mapList: candidates,
            maps: candidates,
            activity: null,
            activities: [],
          });
        }

        return res.json({
          mode: "followup_map_fallback",
          responseType: "map",
          response: getResponseText(responseLanguage, "mapFallback", { country: selectedCountry }),
          mapEmbedUrl: buildGMapsEmbedUrl(selectedCountry),
          mapList: [],
          maps: [],
          activity: null,
          activities: [],
        });
      } catch (mapErr) {
        console.error("Map follow-up parsing failed", mapErr);
        return res.json({
          mode: "followup_map_fallback",
          responseType: "map",
          response: getResponseText(responseLanguage, "mapParsingIssue", { country: selectedCountry }),
          mapEmbedUrl: buildGMapsEmbedUrl(selectedCountry),
          mapList: [],
          maps: [],
          activity: null,
          activities: [],
        });
      }
    }

    if (propertyListingId) {
      const propertySelect = [
        "id", "title", "property_type", "room_type", "description", "neighborhood_overview", "house_style",
        "country", "state_province", "city", "neighborhood", "address", "currency", "sale_price", "lot_size_sqm",
        "bedrooms", "bathrooms", "beds", "size_sqm", "year_built", "property_condition", "hoa_fee",
        "zoning_type", "road_access", "utilities_summary", "map_url", "active",
      ].join(",");

      const { data: propertyListing, error: propertyError } = await supabase
        .schema("tourism_entities")
        .from("accommodationprovider_listings")
        .select(propertySelect)
        .eq("id", propertyListingId)
        .ilike("country", selectedCountry)
        .maybeSingle();

      if (!propertyError && propertyListing && propertyListing.active !== false && (isHouseSaleListing(propertyListing) || isLandSaleListing(propertyListing))) {
        const addressLabel = [
          propertyListing?.address,
          propertyListing?.neighborhood,
          propertyListing?.city,
          propertyListing?.state_province,
          propertyListing?.country,
        ].filter(Boolean).join(", ");

        const propertyContext = {
          id: propertyListing.id,
          title: propertyListing.title,
          property_type: propertyListing.property_type,
          room_type: propertyListing.room_type,
          sale_price: propertyListing.sale_price,
          currency: propertyListing.currency,
          bedrooms: propertyListing.bedrooms,
          bathrooms: propertyListing.bathrooms,
          beds: propertyListing.beds,
          size_sqm: propertyListing.size_sqm,
          lot_size_sqm: propertyListing.lot_size_sqm,
          year_built: propertyListing.year_built,
          property_condition: propertyListing.property_condition,
          house_style: propertyListing.house_style,
          hoa_fee: propertyListing.hoa_fee,
          zoning_type: propertyListing.zoning_type,
          road_access: propertyListing.road_access,
          utilities_summary: propertyListing.utilities_summary,
          description: propertyListing.description,
          neighborhood_overview: propertyListing.neighborhood_overview,
          address: addressLabel,
          country: selectedCountry,
          listing_kind: isLandSaleListing(propertyListing) ? "land" : "house",
        };

        const propertySystemInstruction = [
          `You are a tourism and real-estate assistant for ${selectedCountry}.`,
          languageInstruction,
          "Answer ONLY using the provided PROPERTY_CONTEXT where relevant.",
          "If the user asks about price or cost, use sale_price and currency.",
          "If the user asks about size or specs, use the bedrooms, bathrooms, size_sqm, lot_size_sqm, year_built, condition, zoning, road access, HOA fee, and utilities fields when available.",
          "If the user asks about location or address, answer using the provided address.",
          "Keep the answer concise and factual. If a requested detail is missing, say it is not listed.",
        ].join("\n");

        const text = await callMetaText(`${propertySystemInstruction}\n\nPROPERTY_CONTEXT:\n${JSON.stringify(propertyContext, null, 2)}\n\nUSER_QUESTION:\n${routedUserText}`);
        const wantsMap = locationIntent;
        const mapQuery = addressLabel || `${propertyListing.title || "Property"}, ${selectedCountry}`;

        return res.json({
          mode: "property_listing",
          responseType: wantsMap ? "map" : "text",
          response: text,
          mapEmbedUrl: wantsMap ? buildGMapsEmbedUrl(mapQuery) : null,
          property: propertyListing,
          activity: null,
          activities: [],
          mapList: [],
          maps: [],
        });
      }
    }

    const baseActivitySelect = [
      "id", "entity_id", "title", "short_description", "highlights", "duration_text", "duration_minutes",
      "base_price", "price_currency", "max_participants", "meeting_point_text", "meeting_point_address",
      "location_name", "start_time", "end_time", "category", "difficulty", "min_age", "max_age",
      "age_restrictions", "cover_image_url", "gallery_image_urls", "average_rating", "review_count",
      "what_to_bring", "metadata", "active", "country",
    ].join(",");

    let activitiesData = [];
    if (!activityId || discoveryPrompt || entityType === "place") {
      const { data, error } = await supabase
        .schema("tourism_entities")
        .from("activitiesprovider_activities")
        .select(baseActivitySelect)
        .eq("active", true)
        .eq("country", selectedCountry)
        .limit(200);

      if (!error && Array.isArray(data)) activitiesData = data;
    }

    if (!discoveryArea && activitiesData.length) {
      discoveryArea = detectDiscoveryArea(routedUserText, collectDiscoveryAreaCandidates(activitiesData, selectedCountry));
      discoveryPrompt = looksLikeDiscoveryPrompt(routedUserText) && (discoveryIntents.length > 0 || !!discoveryArea);
    }

    const explicitListStyleQuery = /\b(activities|things to do|recommend|recommendations|top|best|options|ideas|list|show)\b/i.test(routedUserText);
    const fallbackMatchedActivity = !activityId && activitiesData.length
      ? findBestRegisteredActivityMatch(activitiesData, routedUserText)
      : null;

    // --- UPDATED: Registered Discovery Block ---
    if (!activityId && discoveryPrompt && !(fallbackMatchedActivity && !explicitListStyleQuery)) {
      const activities = rankDiscoveryActivities(activitiesData, discoveryIntents, discoveryArea, routedUserText);
      if (activities.length) {
        return res.json({
          mode: "discovery",
          responseType: discoveryArea ? "map" : "text",
          response: buildDiscoverySummary(discoveryIntents, discoveryArea, responseLanguage),
          activities, // Creates Booking Cards
          detectedIntents: discoveryIntents,
          detectedArea: discoveryArea,
          mapEmbedUrl: discoveryArea ? buildGMapsEmbedUrl(`${discoveryArea}, ${selectedCountry}`) : null,
          activity: null,
          mapList: [],
          maps: [],
        });
      }
    }

    let activity = null;
    if (activityId) {
      const { data, error } = await supabase
        .schema("tourism_entities")
        .from("activitiesprovider_activities")
        .select(baseActivitySelect)
        .eq("id", activityId)
        .eq("country", selectedCountry)
        .maybeSingle();

      if (!error && data && data.active !== false) activity = data;
    }

    if (!activity && !activityId && activitiesData.length) {
      activity = fallbackMatchedActivity || findBestRegisteredActivityMatch(activitiesData, routedUserText);
    }

    if (activity) {
      const activityContext = {
        id: activity.id,
        title: activity.title,
        base_price: activity.base_price,
        duration_text: activity.duration_text,
        duration_minutes: activity.duration_minutes,
        max_participants: activity.max_participants,
        meeting_point_text: activity.meeting_point_text,
        meeting_point_address: activity.meeting_point_address,
        location_name: activity.location_name,
        start_time: activity.start_time,
        end_time: activity.end_time,
        category: activity.category,
        difficulty: activity.difficulty,
        min_age: activity.min_age,
        max_age: activity.max_age,
        age_restrictions: activity.age_restrictions,
        short_description: activity.short_description,
        highlights: activity.highlights,
        country: selectedCountry,
      };

      const systemInstruction = [
        `You are a tourism assistant for ${selectedCountry}.`,
        languageInstruction,
        "Answer ONLY using the provided ACTIVITY_CONTEXT where relevant.",
        "If the user asks about location/where/address/directions, include the meeting point or location clearly.",
        "If the user asks about price/cost, give the base price and what is known.",
        "Keep answers concise.",
      ].join("\n");

      const text = await callMetaText(`${systemInstruction}\n\nACTIVITY_CONTEXT:\n${JSON.stringify(activityContext, null, 2)}\n\nUSER_QUESTION:\n${routedUserText}`);
      const mapQuery = /harrison.{0,3}s? cave/i.test(activity.title || "") && /barbados/i.test(selectedCountry)
        ? "Harrison's Cave Eco-Adventure Park, Barbados"
        : `${activity.title}, ${selectedCountry}`;

      return res.json({
        mode: "registered_activity",
        responseType: "map",
        response: text,
        mapEmbedUrl: buildGMapsEmbedUrl(mapQuery),
        activity,
        activities: [],
        mapList: [],
        maps: [],
      });
    }

    // --- UPDATED: Non-Registered Places / Lists generated by Gemini ---
    if (entityType === "place" || locationIntent) {
      const placeQuery = `${extractEntityQuery(routedUserText)}, ${selectedCountry}`;
      const systemInstruction = [
        `You are a tourism assistant for ${selectedCountry}.`,
        languageInstruction,
        "If the user is asking for a map or location, answer the specific place or places they asked about.",
        `Do not answer with only where ${selectedCountry} is unless the user explicitly asked for ${selectedCountry} itself.`,
        "Be direct and useful.",
      ].join("\n");
      const text = await callMetaText(`${systemInstruction}\n\nUSER_QUESTION:\n${llmUserText}`);

      if (locationIntent) {
        const extractedMaps = extractMapCandidatesFromText(text, selectedCountry);
        return res.json({
          mode: "non_registered_place_location",
          responseType: extractedMaps.length > 1 ? "map_list" : "map",
          response: "",
          mapEmbedUrl: extractedMaps.length === 1 ? extractedMaps[0].mapEmbedUrl : buildGMapsEmbedUrl(placeQuery),
          activity: null,
          activities: [],
          mapList: extractedMaps,
          maps: extractedMaps,
        });
      }

      return res.json({
        mode: "non_registered_place",
        responseType: "text",
        response: text,
        mapEmbedUrl: null,
        activity: null,
        activities: [],
        mapList: [],
        maps: [],
      });
    }

    // --- UPDATED: Generic Fallback Map Parsing ---
    const genericSystemInstruction = [
      `You are a tourism assistant for ${selectedCountry}.`,
      languageInstruction,
      "Answer the user's actual question directly.",
      "Do not force activity recommendations unless they asked for activities or things to do.",
      "If the request is about people, things, culture, or general facts, answer that directly.",
    ].join("\n");

    const text = await callMetaText(`${genericSystemInstruction}\n\nUSER_QUESTION:\n${llmUserText}`);
    const extractedMaps = extractMapCandidatesFromText(text, selectedCountry);

    return res.json({
      mode: "thing",
      responseType: extractedMaps.length > 0 ? "map_list" : "text",
      response: text,
      mapEmbedUrl: null,
      activity: null,
      activities: [],
      mapList: extractedMaps,
      maps: extractedMaps,
    });
  } catch (err) {
    const status = err.response?.status ?? 500;
    const detail = err.response?.data?.error?.message ?? err.response?.data ?? err.message ?? "Unknown error";
    console.error("Gemini call failed", { status, detail });
    return res.status(status).json({ error: "LLM call failed", detail });
  }
});

app.get("/api/csrf-token", csrfProtection, (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});

app.use((err, req, res, next) => {
  if (err.code === "CORS_ORIGIN_DENIED") {
    return res.status(403).json({ error: "This website origin is not permitted." });
  }
  if (err.code === "EBADCSRFTOKEN") {
    return res.status(403).json({ error: "Invalid CSRF token" });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(err.statusCode || 400).json({
      error: "Invalid JSON body",
      details: err.message,
    });
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error", details: err.message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
