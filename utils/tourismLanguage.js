const SUPPORTED_TOURISM_LANGUAGES = new Set(["en", "es", "fr", "ht", "nl", "pap"]);

const TOURISM_LANGUAGE_SUFFIXES = {
  en: ["en", "english"],
  es: ["es", "spanish"],
  fr: ["fr", "french"],
  ht: ["ht", "kreyol", "creole", "haitian"],
  nl: ["nl", "dutch"],
  pap: ["pap", "papiamento", "papiamentu"],
};

const TOURISM_ROUTE_COPY = {
  en: {
    missingBearerToken: "Missing Bearer token",
    missingToken: "Missing token",
    invalidToken: "Invalid token",
    invalidOrExpiredToken: "Invalid or expired token",
    authMiddlewareError: "Authentication error",
    serverAuthError: "Server auth error",
    failedToFetchFact: "Failed to fetch fact",
    failedToFetchTip: "Failed to fetch tip",
    failedToFetchTourismTip: "Failed to fetch tourism tip",
    internalServerError: "Internal server error",
    noData: "No data",
    guest: "Guest",
    yes: "Yes",
    no: "No",
    activity: "Activity",
    noAccommodation: "No Accommodation",
    notBookedYet: "Not booked yet",
    booked: "Booked",
    bookedCheckin: "Booked | Check-in 3:00pm",
    confirmAccommodationDetails: "Confirm accommodation details",
    arrangeAirportTransfer: "Arrange airport transfer",
    bookAdventureActivity: "Book adventure activity",
    visitHeritageSite: "Visit heritage site",
    reviewBucketList: "Review Bucket List",
    verifyCheckIn: "Verify check-in",
    saveAddress: "Save address",
    compareTaxiShuttle: "Compare taxi/shuttle",
    confirmPickup: "Confirm pickup",
    activityIdRequired: "activity_id is required",
    entityIdRequired: "entity_id is required",
    failedToSaveActivityReview: "Failed to save activity review",
    failedToSaveAccommodationReview: "Failed to save accommodation review",
    accommodations: "Accommodations",
    activities: "Activities",
    countryOverall: "Country Overall",
    howWasYourStay: "How was your stay?",
    defaultTipText: "Take a catamaran cruise to swim with turtles off the coast.",
  },
  es: {
    missingBearerToken: "Falta el token Bearer",
    missingToken: "Falta el token",
    invalidToken: "Token invalido",
    invalidOrExpiredToken: "Token invalido o vencido",
    authMiddlewareError: "Error de autenticacion",
    serverAuthError: "Error de autenticacion del servidor",
    failedToFetchFact: "No se pudo obtener el dato",
    failedToFetchTip: "No se pudo obtener el consejo",
    failedToFetchTourismTip: "No se pudo obtener el consejo turistico",
    internalServerError: "Error interno del servidor",
    noData: "No hay datos",
    guest: "Invitado",
    yes: "Si",
    no: "No",
    activity: "Actividad",
    noAccommodation: "Sin alojamiento",
    notBookedYet: "Aun no reservado",
    booked: "Reservado",
    bookedCheckin: "Reservado | Check-in 3:00pm",
    confirmAccommodationDetails: "Confirmar detalles del alojamiento",
    arrangeAirportTransfer: "Organizar traslado al aeropuerto",
    bookAdventureActivity: "Reservar actividad de aventura",
    visitHeritageSite: "Visitar sitio historico",
    reviewBucketList: "Revisar lista de deseos",
    verifyCheckIn: "Verificar check-in",
    saveAddress: "Guardar direccion",
    compareTaxiShuttle: "Comparar taxi o shuttle",
    confirmPickup: "Confirmar recogida",
    activityIdRequired: "activity_id es obligatorio",
    entityIdRequired: "entity_id es obligatorio",
    failedToSaveActivityReview: "No se pudo guardar la resena de la actividad",
    failedToSaveAccommodationReview: "No se pudo guardar la resena del alojamiento",
    accommodations: "Alojamiento",
    activities: "Actividades",
    countryOverall: "Pais en general",
    howWasYourStay: "Como estuvo tu estadia?",
    defaultTipText: "Haz un crucero en catamaran para nadar con tortugas frente a la costa.",
  },
  fr: {
    missingBearerToken: "Jeton Bearer manquant",
    missingToken: "Jeton manquant",
    invalidToken: "Jeton invalide",
    invalidOrExpiredToken: "Jeton invalide ou expire",
    authMiddlewareError: "Erreur d'authentification",
    serverAuthError: "Erreur d'authentification du serveur",
    failedToFetchFact: "Impossible de recuperer le fait",
    failedToFetchTip: "Impossible de recuperer le conseil",
    failedToFetchTourismTip: "Impossible de recuperer le conseil touristique",
    internalServerError: "Erreur interne du serveur",
    noData: "Aucune donnee",
    guest: "Invite",
    yes: "Oui",
    no: "Non",
    activity: "Activite",
    noAccommodation: "Aucun hebergement",
    notBookedYet: "Pas encore reserve",
    booked: "Reserve",
    bookedCheckin: "Reserve | Check-in 3:00pm",
    confirmAccommodationDetails: "Confirmer les details de l'hebergement",
    arrangeAirportTransfer: "Organiser le transfert aeroport",
    bookAdventureActivity: "Reserver une activite d'aventure",
    visitHeritageSite: "Visiter un site historique",
    reviewBucketList: "Revoir la liste de souhaits",
    verifyCheckIn: "Verifier le check-in",
    saveAddress: "Enregistrer l'adresse",
    compareTaxiShuttle: "Comparer taxi ou navette",
    confirmPickup: "Confirmer la prise en charge",
    activityIdRequired: "activity_id est requis",
    entityIdRequired: "entity_id est requis",
    failedToSaveActivityReview: "Impossible d'enregistrer l'avis sur l'activite",
    failedToSaveAccommodationReview: "Impossible d'enregistrer l'avis sur l'hebergement",
    accommodations: "Hebergements",
    activities: "Activites",
    countryOverall: "Pays en general",
    howWasYourStay: "Comment s'est passe votre sejour ?",
    defaultTipText: "Faites une croisiere en catamaran pour nager avec les tortues au large.",
  },
  ht: {
    missingBearerToken: "Bearer token manke",
    missingToken: "Token manke",
    invalidToken: "Token pa valab",
    invalidOrExpiredToken: "Token pa valab oswa ekspire",
    authMiddlewareError: "Ere otantifikasyon",
    serverAuthError: "Ere otantifikasyon seve a",
    failedToFetchFact: "Pa t ka pran enfomasyon an",
    failedToFetchTip: "Pa t ka pran tip la",
    failedToFetchTourismTip: "Pa t ka pran tip touris la",
    internalServerError: "Ere entenal seve a",
    noData: "Pa gen done",
    guest: "Envite",
    yes: "Wi",
    no: "Non",
    activity: "Aktivite",
    noAccommodation: "Pa gen lojman",
    notBookedYet: "Poko rezave",
    booked: "Rezave",
    bookedCheckin: "Rezave | Check-in 3:00pm",
    confirmAccommodationDetails: "Konfime detay lojman an",
    arrangeAirportTransfer: "Ranje transfere ayewopo",
    bookAdventureActivity: "Rezave aktivite avanti",
    visitHeritageSite: "Vizite sit eritaj",
    reviewBucketList: "Revize lis swet ou",
    verifyCheckIn: "Verifye check-in",
    saveAddress: "Sove adres la",
    compareTaxiShuttle: "Konpare taksi oswa navet",
    confirmPickup: "Konfime ranmasaj la",
    activityIdRequired: "activity_id obligatwa",
    entityIdRequired: "entity_id obligatwa",
    failedToSaveActivityReview: "Pa t ka sove revi aktivite a",
    failedToSaveAccommodationReview: "Pa t ka sove revi lojman an",
    accommodations: "Lojman",
    activities: "Aktivite",
    countryOverall: "Peyi an jeneral",
    howWasYourStay: "Kijan sejou ou te ye?",
    defaultTipText: "Pran yon kwazyen katamaran pou naje ak torti toupre kot la.",
  },
  nl: {
    missingBearerToken: "Bearer-token ontbreekt",
    missingToken: "Token ontbreekt",
    invalidToken: "Ongeldig token",
    invalidOrExpiredToken: "Ongeldig of verlopen token",
    authMiddlewareError: "Authenticatiefout",
    serverAuthError: "Server-authenticatiefout",
    failedToFetchFact: "Feit ophalen mislukt",
    failedToFetchTip: "Tip ophalen mislukt",
    failedToFetchTourismTip: "Toeristentip ophalen mislukt",
    internalServerError: "Interne serverfout",
    noData: "Geen gegevens",
    guest: "Gast",
    yes: "Ja",
    no: "Nee",
    activity: "Activiteit",
    noAccommodation: "Geen accommodatie",
    notBookedYet: "Nog niet geboekt",
    booked: "Geboekt",
    bookedCheckin: "Geboekt | Check-in 3:00pm",
    confirmAccommodationDetails: "Bevestig accommodatiedetails",
    arrangeAirportTransfer: "Regel luchthavenvervoer",
    bookAdventureActivity: "Boek avontuurlijke activiteit",
    visitHeritageSite: "Bezoek erfgoedlocatie",
    reviewBucketList: "Bekijk bucketlist",
    verifyCheckIn: "Controleer check-in",
    saveAddress: "Adres opslaan",
    compareTaxiShuttle: "Vergelijk taxi of shuttle",
    confirmPickup: "Bevestig ophaaltijd",
    activityIdRequired: "activity_id is vereist",
    entityIdRequired: "entity_id is vereist",
    failedToSaveActivityReview: "Activiteitsreview opslaan mislukt",
    failedToSaveAccommodationReview: "Accommodatiereview opslaan mislukt",
    accommodations: "Accommodaties",
    activities: "Activiteiten",
    countryOverall: "Land algemeen",
    howWasYourStay: "Hoe was je verblijf?",
    defaultTipText: "Maak een catamarancruise om met schildpadden voor de kust te zwemmen.",
  },
  pap: {
    missingBearerToken: "Falta Bearer token",
    missingToken: "Falta token",
    invalidToken: "Token invalido",
    invalidOrExpiredToken: "Token invalido of vencio",
    authMiddlewareError: "Error di autenticacion",
    serverAuthError: "Error di autenticacion di server",
    failedToFetchFact: "No por a haya e hecho",
    failedToFetchTip: "No por a haya e tip",
    failedToFetchTourismTip: "No por a haya e tip turistiko",
    internalServerError: "Error interno di server",
    noData: "No tin data",
    guest: "Huesped",
    yes: "Si",
    no: "No",
    activity: "Actividad",
    noAccommodation: "Sin alojamiento",
    notBookedYet: "Ainda no reserva",
    booked: "Reserva",
    bookedCheckin: "Reserva | Check-in 3:00pm",
    confirmAccommodationDetails: "Konfirma detaljenan di alojamiento",
    arrangeAirportTransfer: "Organisa transporte for di aeropuerto",
    bookAdventureActivity: "Reserva actividad di aventura",
    visitHeritageSite: "Bishita sitio historiko",
    reviewBucketList: "Revisa bucket list",
    verifyCheckIn: "Verifika check-in",
    saveAddress: "Warda direccion",
    compareTaxiShuttle: "Compara taxi of shuttle",
    confirmPickup: "Confirma recogida",
    activityIdRequired: "activity_id ta obligatorio",
    entityIdRequired: "entity_id ta obligatorio",
    failedToSaveActivityReview: "No por a warda e review di actividad",
    failedToSaveAccommodationReview: "No por a warda e review di alojamiento",
    accommodations: "Alojamento",
    activities: "Actividadnan",
    countryOverall: "Pais den general",
    howWasYourStay: "Con ta bay bo estadia?",
    defaultTipText: "Tuma un cruise di catamaran pa landa ku tortuganan den laman banda di costa.",
  },
};

const TOURISM_KNOWN_TEXT_KEY_MAP = {
  Guest: "guest",
  Yes: "yes",
  No: "no",
  Activity: "activity",
  "No Accommodation": "noAccommodation",
  "Not booked yet": "notBookedYet",
  Booked: "booked",
  "Booked | Check-in 3:00pm": "bookedCheckin",
  "Booked • Check-in 3:00pm": "bookedCheckin",
  "Confirm accommodation details": "confirmAccommodationDetails",
  "Arrange airport transfer": "arrangeAirportTransfer",
  "Book adventure activity": "bookAdventureActivity",
  "Visit heritage site": "visitHeritageSite",
  "Review Bucket List": "reviewBucketList",
  "Verify check-in": "verifyCheckIn",
  "Save address": "saveAddress",
  "Compare taxi/shuttle": "compareTaxiShuttle",
  "Confirm pickup": "confirmPickup",
  Accommodations: "accommodations",
  Activities: "activities",
  "Country Overall": "countryOverall",
  "How was your stay?": "howWasYourStay",
};

const TOURISM_FACT_FALLBACKS = {
  en: [
    { questions: "What is the capital of Barbados?", answers: "Bridgetown" },
    { questions: "What sport is most popular in Barbados?", answers: "Cricket" },
    { questions: "Who is a famous singer from Barbados?", answers: "Rihanna" },
  ],
  es: [
    { questions: "Cual es la capital de Barbados?", answers: "Bridgetown" },
    { questions: "Que deporte es mas popular en Barbados?", answers: "Cricket" },
    { questions: "Quien es una cantante famosa de Barbados?", answers: "Rihanna" },
  ],
  fr: [
    { questions: "Quelle est la capitale de la Barbade ?", answers: "Bridgetown" },
    { questions: "Quel sport est le plus populaire a la Barbade ?", answers: "Cricket" },
    { questions: "Quelle chanteuse celebre vient de la Barbade ?", answers: "Rihanna" },
  ],
  ht: [
    { questions: "Ki kapital Barbad la?", answers: "Bridgetown" },
    { questions: "Ki espo ki pi popile nan Barbad?", answers: "Cricket" },
    { questions: "Ki chantez ki popile ki soti Barbad?", answers: "Rihanna" },
  ],
  nl: [
    { questions: "Wat is de hoofdstad van Barbados?", answers: "Bridgetown" },
    { questions: "Welke sport is het populairst in Barbados?", answers: "Cricket" },
    { questions: "Welke beroemde zangeres komt uit Barbados?", answers: "Rihanna" },
  ],
  pap: [
    { questions: "Kiko ta e kapital di Barbados?", answers: "Bridgetown" },
    { questions: "Ki deporte ta e mas popular na Barbados?", answers: "Cricket" },
    { questions: "Ken ta un kantante famosa for di Barbados?", answers: "Rihanna" },
  ],
};

const hasMeaningfulValue = (value) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
};

const interpolateTourismRouteText = (text, values = {}) =>
  String(text || "").replace(/\{\{(\w+)\}\}/g, (_, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : ""
  );

const getTranslationContainerValue = (container, language, suffixes) => {
  if (!container || typeof container !== "object" || Array.isArray(container)) return undefined;

  if (hasMeaningfulValue(container[language])) return container[language];
  for (const suffix of suffixes) {
    if (hasMeaningfulValue(container[suffix])) return container[suffix];
  }
  return undefined;
};

const localizeKnownTourismValue = (language, value) => {
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === "string" ? translateTourismKnownText(language, item) : item));
  }
  if (typeof value === "string") return translateTourismKnownText(language, value);
  return value;
};

export const normalizeTourismLanguage = (language = "en") => {
  const normalized = String(language || "en")
    .split(",")[0]
    .split("-")[0]
    .trim()
    .toLowerCase();
  return SUPPORTED_TOURISM_LANGUAGES.has(normalized) ? normalized : "en";
};

export const getRequestedTourismLanguage = (req) =>
  normalizeTourismLanguage(
    req?.query?.language ||
      req?.body?.language ||
      req?.get?.("x-app-language") ||
      req?.get?.("accept-language") ||
      "en"
  );

export const getTourismRouteText = (language, key, values = {}) => {
  const normalizedLanguage = normalizeTourismLanguage(language);
  const template =
    TOURISM_ROUTE_COPY[normalizedLanguage]?.[key] ??
    TOURISM_ROUTE_COPY.en[key] ??
    key;
  return interpolateTourismRouteText(template, values);
};

export const getTourismFactFallback = (language) => {
  const normalizedLanguage = normalizeTourismLanguage(language);
  const facts = TOURISM_FACT_FALLBACKS[normalizedLanguage] || TOURISM_FACT_FALLBACKS.en;
  return { ...(facts[Math.floor(Math.random() * facts.length)] || TOURISM_FACT_FALLBACKS.en[0]) };
};

export const getTourismDefaultTip = (language) => ({
  tip_text: getTourismRouteText(language, "defaultTipText"),
});

export const pickLocalizedTourismValue = (record, field, language) => {
  if (!record || !field) return undefined;

  const normalizedLanguage = normalizeTourismLanguage(language);
  const baseValue = record[field];
  if (normalizedLanguage === "en") return baseValue;

  const suffixes = TOURISM_LANGUAGE_SUFFIXES[normalizedLanguage] || [normalizedLanguage];

  if (hasMeaningfulValue(baseValue) && typeof baseValue === "object" && !Array.isArray(baseValue)) {
    const nestedValue = getTranslationContainerValue(baseValue, normalizedLanguage, suffixes);
    if (hasMeaningfulValue(nestedValue)) return nestedValue;
  }

  const containers = [
    record[`${field}_translations`],
    record[`${field}Translations`],
    record?.translations?.[field],
    record?.localized?.[field],
  ];

  for (const container of containers) {
    const localizedValue = getTranslationContainerValue(container, normalizedLanguage, suffixes);
    if (hasMeaningfulValue(localizedValue)) return localizedValue;
  }

  for (const suffix of suffixes) {
    const suffixTitleCase = suffix.charAt(0).toUpperCase() + suffix.slice(1);
    const candidates = [
      `${field}_${suffix}`,
      `${field}_${suffix.toUpperCase()}`,
      `${field}${suffixTitleCase}`,
    ];

    for (const candidate of candidates) {
      const candidateValue = record[candidate];
      if (hasMeaningfulValue(candidateValue)) return candidateValue;
    }
  }

  return baseValue;
};

export const buildLocalizedTourismActivityTitle = (record, language, fallbackTitle = null) => {
  if (!record || typeof record !== "object") {
    return fallbackTitle ?? getTourismRouteText(language, "activity");
  }

  const normalizedLanguage = normalizeTourismLanguage(language);
  const resolvedFallback = fallbackTitle ?? getTourismRouteText(normalizedLanguage, "activity");
  const baseTitle = record.title;
  const localizedTitle = pickLocalizedTourismValue(record, "title", normalizedLanguage);
  const localizedName = pickLocalizedTourismValue(record, "name", normalizedLanguage);
  const localizedAttractionName = pickLocalizedTourismValue(record, "attraction_name", normalizedLanguage);
  const localizedSubtitle = pickLocalizedTourismValue(record, "subtitle", normalizedLanguage);
  const localizedLocation = pickLocalizedTourismValue(record, "location_name", normalizedLanguage);

  const titleChanged =
    hasMeaningfulValue(localizedTitle) &&
    String(localizedTitle).trim() !== String(baseTitle || "").trim();

  if (titleChanged) return String(localizedTitle);

  const baseName =
    (hasMeaningfulValue(localizedName) && String(localizedName).trim()) ||
    (hasMeaningfulValue(localizedAttractionName) && String(localizedAttractionName).trim()) ||
    (hasMeaningfulValue(localizedSubtitle) && String(localizedSubtitle).trim()) ||
    "";

  const locationName = hasMeaningfulValue(localizedLocation) ? String(localizedLocation).trim() : "";

  if (normalizedLanguage !== "en" && baseName && locationName) return `${baseName} - ${locationName}`;
  if (normalizedLanguage !== "en" && baseName) return baseName;
  if (hasMeaningfulValue(localizedTitle)) return String(localizedTitle);
  if (baseName) return baseName;

  return resolvedFallback;
};

export const localizeTourismRecord = (record, language, fields = []) => {
  if (!record || typeof record !== "object") return record;
  const localizedRecord = { ...record };

  for (const field of fields) {
    const localizedValue = pickLocalizedTourismValue(record, field, language);
    if (hasMeaningfulValue(localizedValue)) {
      localizedRecord[field] = localizedValue;
    }
  }

  return localizedRecord;
};

export const translateTourismKnownText = (language, value) => {
  const text = String(value || "");
  const trimmed = text.trim();
  if (!trimmed) return text;
  const mappedKey = TOURISM_KNOWN_TEXT_KEY_MAP[trimmed];
  return mappedKey ? getTourismRouteText(language, mappedKey) : text;
};

export const localizeTourismValueFields = (record, language, fields = []) => {
  if (!record || typeof record !== "object") return record;

  const localizedRecord = localizeTourismRecord(record, language, fields);
  for (const field of fields) {
    if (!hasMeaningfulValue(localizedRecord[field])) continue;
    localizedRecord[field] = localizeKnownTourismValue(language, localizedRecord[field]);
  }

  return localizedRecord;
};

export const localizeTourismQuestions = (language, questions = []) =>
  (Array.isArray(questions) ? questions : []).map((question) => {
    if (!question || typeof question !== "object") return question;

    const localizedQuestion = { ...question };

    ["text", "question", "label", "placeholder"].forEach((field) => {
      const localizedValue = pickLocalizedTourismValue(question, field, language);
      if (hasMeaningfulValue(localizedValue)) {
        localizedQuestion[field] = localizeKnownTourismValue(language, localizedValue);
      }
    });

    if (Array.isArray(question.options)) {
      localizedQuestion.options = question.options.map((option) => {
        if (typeof option === "string") return translateTourismKnownText(language, option);
        if (!option || typeof option !== "object") return option;

        return {
          ...option,
          label: hasMeaningfulValue(option.label) ? translateTourismKnownText(language, option.label) : option.label,
          text: hasMeaningfulValue(option.text) ? translateTourismKnownText(language, option.text) : option.text,
        };
      });
    }

    return localizedQuestion;
  });
