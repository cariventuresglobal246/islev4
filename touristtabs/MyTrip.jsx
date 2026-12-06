import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import jsPDF from "jspdf";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ProgressTab from "./ProgressTab";
import { X, Calendar as CalIcon, Clock, MapPin } from 'lucide-react';
import { getLiveAccessToken, getStoredAccessToken } from "../authToken";
import { formatTourismDate, getTourismDateLocale } from "../tourismCopy";
import {
  getMyTripColumnLabel,
  getMyTripFallbackStayReviewQuestions,
  getMyTripPriorityLabel,
  getMyTripSpendingBucketLabel,
  getMyTripStatusLabel,
  getMyTripText,
  getMyTripWeekdayLabels,
  localizeMyTripQuestions,
  translateMyTripValue,
} from "./myTripCopy";
import { normalizeRuntimeLanguage, translateRuntimeText } from "./runtimeTranslate";
import { TourismMyTripSkeleton } from "./TourismSkeleton";
import {
  TOURISM_TRIP_RESET_EVENT,
  clearTourismTripClientState,
  hasTourismTripEnded,
} from "../tourismTripReset";
import {
  getStoredSelectedTourismCountryName,
  normalizeTourismCountryName,
} from "../tourismCountries";
import { supabase } from "../lib/supabaseClient";

const parseOnboardingBudgetTotal = (value) => {
  const amounts = (String(value || "").match(/\d+(?:[.,]\d+)?/g) || [])
    .map((amount) => Number(amount.replace(/,/g, "")))
    .filter(Number.isFinite);
  return amounts.length ? Math.max(...amounts) : 0;
};

const loadTripDirectlyFromSupabase = async (country) => {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData?.session?.user?.id;
  if (!userId) throw new Error("No signed-in Supabase session is available.");

  const baseQuery = () => supabase
    .schema("tourism_features")
    .from("tourism_onboarding")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(100);

  let { data: rows, error } = await baseQuery();
  if (error) throw error;


  // A budget or a few interests only describe an unfinished draft. They must
  // never replace a completed itinerary in the voice dashboard.
  const isActiveTrip = (row) => Boolean(
    row && (
      row.has_completed_onboarding ||
      row.start_date ||
      row.end_date ||
      (Array.isArray(row.selected_activities) && row.selected_activities.length > 0)
    )
  );

  const allRows = Array.isArray(rows) ? rows : [];
  const countryRows = country
    ? allRows.filter((row) => normalizeTourismCountryName(row?.country) === normalizeTourismCountryName(country))
    : allRows;
  const countryTrip = countryRows.find(isActiveTrip);
  rows = countryTrip ? [countryTrip] : [];

  // An unfinished onboarding for the selected country must not hide a
  // completed trip from another country. Use the latest active saved trip
  // before falling back to an incomplete draft.
  if (rows.length === 0) {
    const latestActiveTrip = allRows.find(isActiveTrip);
    rows = latestActiveTrip ? [latestActiveTrip] : countryRows;
  }

  const onboarding = Array.isArray(rows) ? rows[0] : null;
  const hasSavedTripDetails = Boolean(
    onboarding &&
      (onboarding.start_date ||
        onboarding.end_date ||
        onboarding.budget ||
        onboarding.stay_option ||
        onboarding.stay_listing_id ||
        (Array.isArray(onboarding.interests) && onboarding.interests.length > 0) ||
        (Array.isArray(onboarding.selected_activities) && onboarding.selected_activities.length > 0))
  );

  if (!onboarding || (!onboarding.has_completed_onboarding && !hasSavedTripDetails)) {
    return { found: false, message: "No active trip" };
  }

  const stayName = String(onboarding.stay_option || "").trim();
  return {
    found: true,
    onboarding_id: onboarding.id,
    trip: {
      id: onboarding.session_id || onboarding.id,
      onboarding_id: onboarding.id,
      destination_country: onboarding.country,
      start_date: onboarding.start_date,
      end_date: onboarding.end_date,
      user_id: userId,
    },
    accommodation: {
      name: stayName || "No hotel selected",
      stay_option: stayName || null,
      sub: stayName ? "Booked" : "Not booked yet",
      location: onboarding.country || country || "Barbados",
      stay_listing_id: onboarding.stay_listing_id || null,
    },
    budget: {
      total: parseOnboardingBudgetTotal(onboarding.budget),
      spent: 0,
      categories: [],
    },
    tasks: [],
    travelerType: onboarding.traveler_type || "tourist",
    selectedActivities: onboarding.selected_activities || [],
    stayListingId: onboarding.stay_listing_id || null,
    hasCompletedOnboarding: Boolean(onboarding.has_completed_onboarding || hasSavedTripDetails),
    onboarding,
  };
};

const FIXED_SPENDING_BUCKETS = [
  "Accommodation",
  "Activities",
  "Food & Dining",
  "Transportation",
  "Shopping",
  "Other",
];

const createEmptySpendingTally = () =>
  FIXED_SPENDING_BUCKETS.map((name) => ({ name, amount: 0 }));

const normalizeSpendingTally = (categories = []) => {
  const totals = Object.fromEntries(FIXED_SPENDING_BUCKETS.map((name) => [name, 0]));

  (Array.isArray(categories) ? categories : []).forEach((category) => {
    const name = FIXED_SPENDING_BUCKETS.includes(category?.name) ? category.name : "Other";
    totals[name] += Number(category?.amount || 0);
  });

  return FIXED_SPENDING_BUCKETS.map((name) => ({
    name,
    amount: Number(totals[name].toFixed(2)),
  }));
};

const normalizeCalendarDateValue = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return null;

  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;

  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const pickCalendarDateValue = (...values) => {
  for (const value of values) {
    const normalized = normalizeCalendarDateValue(value);
    if (normalized) return normalized;
  }
  return null;
};

const TOURISM_LANGUAGE_SUFFIXES = {
  en: ["en", "english"],
  es: ["es", "spanish"],
  fr: ["fr", "french"],
  ht: ["ht", "kreyol", "creole", "haitian"],
  nl: ["nl", "dutch"],
  pap: ["pap", "papiamento", "papiamentu"],
};

const normalizeTourismFieldLanguage = (language) =>
  String(language || "en")
    .trim()
    .toLowerCase()
    .split(",")[0]
    .split("-")[0] || "en";

const hasMeaningfulTourismValue = (value) => {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
};

const getTranslationContainerValue = (container, language, suffixes) => {
  if (!container || typeof container !== "object" || Array.isArray(container)) return undefined;
  if (hasMeaningfulTourismValue(container[language])) return container[language];
  for (const suffix of suffixes) {
    if (hasMeaningfulTourismValue(container[suffix])) return container[suffix];
  }
  return undefined;
};

const pickLocalizedActivityField = (record, field, language) => {
  if (!record || !field) return { value: undefined, localized: false };

  const normalizedLanguage = normalizeTourismFieldLanguage(language);
  const baseValue = record[field];
  if (normalizedLanguage === "en") return { value: baseValue, localized: false };

  const suffixes = TOURISM_LANGUAGE_SUFFIXES[normalizedLanguage] || [normalizedLanguage];

  if (hasMeaningfulTourismValue(baseValue) && typeof baseValue === "object" && !Array.isArray(baseValue)) {
    const nestedValue = getTranslationContainerValue(baseValue, normalizedLanguage, suffixes);
    if (hasMeaningfulTourismValue(nestedValue)) return { value: nestedValue, localized: true };
  }

  const containers = [
    record[`${field}_translations`],
    record[`${field}Translations`],
    record?.translations?.[field],
    record?.localized?.[field],
  ];

  for (const container of containers) {
    const localizedValue = getTranslationContainerValue(container, normalizedLanguage, suffixes);
    if (hasMeaningfulTourismValue(localizedValue)) return { value: localizedValue, localized: true };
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
      if (hasMeaningfulTourismValue(candidateValue)) {
        return { value: candidateValue, localized: true };
      }
    }
  }

  return { value: baseValue, localized: false };
};

const buildLocalizedActivityTitle = (record, language, fallbackTitle = "Activity") => {
  if (!record || typeof record !== "object") return fallbackTitle;

  const titleMeta = pickLocalizedActivityField(record, "title", language);
  const nameMeta = pickLocalizedActivityField(record, "name", language);
  const attractionMeta = pickLocalizedActivityField(record, "attraction_name", language);
  const subtitleMeta = pickLocalizedActivityField(record, "subtitle", language);
  const locationMeta = pickLocalizedActivityField(record, "location_name", language);

  if (hasMeaningfulTourismValue(titleMeta.value) && titleMeta.localized) return String(titleMeta.value);

  const localizedBaseName =
    (nameMeta.localized && hasMeaningfulTourismValue(nameMeta.value) && String(nameMeta.value)) ||
    (attractionMeta.localized && hasMeaningfulTourismValue(attractionMeta.value) && String(attractionMeta.value)) ||
    (subtitleMeta.localized && hasMeaningfulTourismValue(subtitleMeta.value) && String(subtitleMeta.value)) ||
    "";

  const localizedLocation =
    locationMeta.localized && hasMeaningfulTourismValue(locationMeta.value)
      ? String(locationMeta.value)
      : "";

  if (localizedBaseName && localizedLocation) return `${localizedBaseName} - ${localizedLocation}`;
  if (localizedBaseName) return localizedBaseName;
  if (hasMeaningfulTourismValue(titleMeta.value)) return String(titleMeta.value);
  if (hasMeaningfulTourismValue(nameMeta.value)) return String(nameMeta.value);
  if (hasMeaningfulTourismValue(attractionMeta.value)) return String(attractionMeta.value);
  if (hasMeaningfulTourismValue(subtitleMeta.value)) return String(subtitleMeta.value);

  return fallbackTitle;
};

export default function MyTrip({
  S,
  accessToken: providedAccessToken,
  selectedCountryName: selectedCountryNameProp = null,
  voiceView = "all",
}) {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const localeLanguage = i18n.resolvedLanguage || i18n.language || "en";
  const dateLocale = getTourismDateLocale(localeLanguage);
  const language = localeLanguage;
  const mt = (key, values) => getMyTripText(language, key, values);
  const translateLabel = (value) => translateMyTripValue(language, value);
  const columnLabel = (value) => getMyTripColumnLabel(language, value);
  const priorityLabel = (value) => getMyTripPriorityLabel(language, value);
  const statusLabel = (value) => getMyTripStatusLabel(language, value);
  const spendingBucketLabel = (value) => getMyTripSpendingBucketLabel(language, value);
  const translateMyTripDynamicLabel = useCallback(
    async (value) => {
      const rawValue = String(value || "");
      const trimmedValue = rawValue.trim();
      if (!trimmedValue) return rawValue;

      const fallbackValue = translateMyTripValue(language, rawValue);
      if (
        normalizeRuntimeLanguage(language) === "en" ||
        String(fallbackValue || "").trim() !== trimmedValue
      ) {
        return fallbackValue;
      }

      return translateRuntimeText(rawValue, language);
    },
    [language]
  );
  const T = {
    surface: 'var(--theme-surface)',
    surfaceStrong: 'var(--theme-surface-strong)',
    text: 'var(--theme-text)',
    textSoft: 'var(--theme-text-soft)',
    textMuted: 'var(--theme-text-muted)',
    border: 'var(--theme-border)',
    accent: 'var(--theme-accent)',
    accentSoft: 'var(--theme-accent-soft)',
    shadow: 'var(--theme-shadow)',
  };

  const buildTripReportPdf = ({ tasks, tripDates, travelerType, pageTitle, tripProgress, accommodationStatus, accommodation, budget, budgetStatus, kanbanColumns }) => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 40;
    const contentWidth = pageWidth - marginX * 2;
    const bottomMargin = 48;
    let y = 44;

    const ensureSpace = (needed = 20) => {
      if (y + needed <= pageHeight - bottomMargin) return;
      doc.addPage();
      y = 44;
    };

    const addTitle = (text) => {
      ensureSpace(30);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text(text, marginX, y);
      y += 24;
    };

    const addSection = (title) => {
      ensureSpace(34);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(title, marginX, y);
      y += 22;
    };

    const addParagraph = (text, indent = 0) => {
      const value = String(text || '').trim();
      if (!value) return;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      const lines = doc.splitTextToSize(value, contentWidth - indent);
      ensureSpace(lines.length * 13 + 4);
      doc.text(lines, marginX + indent, y);
      y += lines.length * 13 + 8;
    };

    const addBullet = (label, value = '') => {
      const line = value ? `${label}: ${value}` : label;
      addParagraph(`- ${line}`);
    };

    const formatDate = (value) => {
      if (!value) return mt('notSet');
      const parts = String(value).split('-');
      const date = parts.length === 3
        ? new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
        : new Date(value);
      if (Number.isNaN(date.getTime())) return String(value);
      return formatTourismDate(date, localeLanguage, { year: 'numeric', month: 'long', day: 'numeric' });
    };

    const formatCurrency = (value) => {
      const amount = Number(value || 0);
      return `${budget.currency || 'USD'} ${amount.toFixed(2)}`;
    };

    const sortedTasks = [...tasks].sort((a, b) => {
      const dateCompare = String(a.scheduledDate || '9999-99-99').localeCompare(String(b.scheduledDate || '9999-99-99'));
      if (dateCompare !== 0) return dateCompare;
      return String(a.scheduledTime || '').localeCompare(String(b.scheduledTime || ''));
    });

    const unscheduledKey = "__unscheduled__";
    const itineraryGroups = sortedTasks.reduce((acc, task) => {
      const key = task.scheduledDate || unscheduledKey;
      if (!acc[key]) acc[key] = [];
      acc[key].push(task);
      return acc;
    }, {});

    addTitle(`ISLE AI ${pageTitle} ${mt('offlineVersion')}`);
    addParagraph(
      mt('generatedOn', {
        value:
          formatTourismDate(new Date(), localeLanguage, { year: 'numeric', month: 'long', day: 'numeric' }) +
          ` ${new Date().toLocaleTimeString(dateLocale, { hour: 'numeric', minute: '2-digit' })}`,
      })
    );
    addParagraph(travelerType === 'local' ? mt('travelerTypeLocalStaycation') : mt('travelerTypeTourist'));

    addSection(mt('tripOverview'));
    addBullet(mt('tripDates'), `${formatDate(tripDates.start)} ${mt('to')} ${formatDate(tripDates.end)}`);
    addBullet(mt('progress'), mt('percentComplete', { count: tripProgress }));
    addBullet(mt('accommodationStatus'), statusLabel(accommodationStatus || 'Pending'));
    addBullet(mt('totalTasks'), String(tasks.length));
    addBullet(mt('completedTasks'), String(tasks.filter((task) => task.column === 'Completed').length));

    addSection(travelerType === 'local' ? mt('staycationDetails') : mt('accommodation'));
    addBullet(mt('name'), translateLabel(accommodation.name || mt('noHotelSelected')));
    addBullet(mt('details'), translateLabel(accommodation.sub || mt('detailsUnavailable')));
    addBullet(mt('location'), translateLabel(accommodation.location || mt('barbados')));
    if (accommodation.note) addBullet(mt('note'), translateLabel(accommodation.note));

    addSection(mt('budgetSummary'));
    addBullet(mt('budgetTotal'), formatCurrency(budget.total));
    addBullet(mt('spent'), formatCurrency(budget.spent));
    addBullet(mt('remaining'), formatCurrency(budgetStatus.remaining));
    addBullet(mt('status'), budgetStatus.underOver);
    if (Array.isArray(budget.categories) && budget.categories.length > 0) {
      budget.categories.forEach((category) => {
        addBullet(mt('spendingBucket', { name: spendingBucketLabel(category.name) }), formatCurrency(category.amount));
      });
    }

    addSection(mt('itinerary'));
    Object.entries(itineraryGroups).forEach(([dateKey, items]) => {
      addParagraph(dateKey === unscheduledKey ? mt('unscheduledActivities') : formatDate(dateKey));
      items.forEach((task) => {
        const headline = [
          translateLabel(task.title || mt('activity')),
          task.scheduledTime ? `${mt('at')} ${task.scheduledTime}` : null,
          task.column ? `[${columnLabel(task.column)}]` : null,
        ].filter(Boolean).join(' ');
        const meta = [
          task.cost > 0 ? formatCurrency(task.cost) : null,
          task.timeboxMins > 0 ? mt('minutesShort', { count: task.timeboxMins }) : null,
          task.isSharedActivity ? mt('sharedActivity') : null,
          task.isTip ? mt('tip') : null,
          task.isBooking ? mt('booking') : null,
        ].filter(Boolean).join(' | ');
        addBullet(headline, meta);
      });
      y += 10;
    });

    addSection(mt('tasksByStatus'));
    kanbanColumns.forEach((column) => {
      const columnTasks = tasks.filter((task) => task.column === column);
      addParagraph(`${columnLabel(column)} (${columnTasks.length})`);
      if (columnTasks.length === 0) {
        addBullet(mt('noTasksInThisSection'));
      } else {
        columnTasks.forEach((task) => {
          const details = [
            task.scheduledDate ? formatDate(task.scheduledDate) : null,
            task.scheduledTime || null,
            task.timeboxMins > 0 ? mt('minutesShort', { count: task.timeboxMins }) : null,
          ].filter(Boolean).join(' | ');
          addBullet(translateLabel(task.title || mt('task')), details);
        });
      }
      y += 10;
    });

    return doc;
  };
  const ROOT_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/g, "");
  const ONBOARDING_BASE = ROOT_BASE.endsWith("/api") ? `${ROOT_BASE}/tourism-onboarding` : `${ROOT_BASE}/api/tourism-onboarding`;
  const ENTITIES_BASE = ROOT_BASE.endsWith("/api") ? `${ROOT_BASE}/tourism-entities` : `${ROOT_BASE}/api/tourism-entities`;
  const TOURIST_BASE = ROOT_BASE.endsWith("/api") ? `${ROOT_BASE}/tourist` : `${ROOT_BASE}/api/tourist`;
  const resolvedSelectedCountryName = useMemo(
    () =>
      normalizeTourismCountryName(
        selectedCountryNameProp || getStoredSelectedTourismCountryName("Barbados"),
        "Barbados"
      ),
    [selectedCountryNameProp]
  );
  const isUuid = (value) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || "").trim());

  const [tripId, setTripId] = useState(null);
  const [resolvedAccessToken, setResolvedAccessToken] = useState(() => providedAccessToken || getStoredAccessToken());
  const [accessResolved, setAccessResolved] = useState(false);
  const [tripLoading, setTripLoading] = useState(false);
  const [onboardingId, setOnboardingId] = useState(null);
  const [tripDates, setTripDates] = useState({ start: null, end: null });

  const [reviewQueue, setReviewQueue] = useState([]);
  const [activeReview, setActiveReview] = useState(null);
  const [reviewAnswers, setReviewAnswers] = useState({});
  const [activityReviewSubmitError, setActivityReviewSubmitError] = useState("");
  const [isSubmittingActivityReview, setIsSubmittingActivityReview] = useState(false);

  const [stayReview, setStayReview] = useState(null);
  const [stayReviewAnswers, setStayReviewAnswers] = useState({});
  const [stayReviewSubmitError, setStayReviewSubmitError] = useState("");
  const [isSubmittingStayReview, setIsSubmittingStayReview] = useState(false);
  const [stayReviewSubmitted, setStayReviewSubmitted] = useState(false);

  const [dismissedStayReviewKeys, setDismissedStayReviewKeys] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("mytrip_dismissed_stay_review_keys") || "[]");
    } catch {
      return [];
    }
  });

  const [dismissedActivityReviewIds, setDismissedActivityReviewIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("mytrip_dismissed_activity_review_ids") || "[]");
    } catch {
      return [];
    }
  });
  const [submittedActivityReviewIds, setSubmittedActivityReviewIds] = useState([]);

  const [baseTasks, setBaseTasks] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [budget, setBudget] = useState({ base_spent: 0, spent: 0, total: 0, currency: 'USD', categories: createEmptySpendingTally() });
  const [spendingEntries, setSpendingEntries] = useState([]);
  const [spendingTallyLoaded, setSpendingTallyLoaded] = useState(false);

  const [accommodationState, setAccommodationState] = useState({
    name: "Loading...",
    sub: "",
    location: "",
    note: "",
  });
  const [accommodationStatus, setAccommodationStatus] = useState("Pending");
  const [travelerType, setTravelerType] = useState("tourist");

  const [activeGroupId, setActiveGroupId] = useState(localStorage.getItem("activeGroupId") || null);
  const [sharedGroupActivities, setSharedGroupActivities] = useState([]);
  const [tipsActivities, setTipsActivities] = useState([]);
  const [chatActivities, setChatActivities] = useState([]);

  const [selectedDate, setSelectedDate] = useState(null);
  const [isDayModalOpen, setIsDayModalOpen] = useState(false);
  const expiredTripResetKeyRef = useRef(null);

  const resetTripViewState = useCallback((fallbackName = "No Trip Data Found") => {
    setTripLoading(false);
    setTripId(null);
    setOnboardingId(null);
    setTripDates({ start: null, end: null });
    setTravelerType("tourist");
    setReviewQueue([]);
    setActiveReview(null);
    setReviewAnswers({});
    setActivityReviewSubmitError("");
    setStayReview(null);
    setStayReviewAnswers({});
    setStayReviewSubmitError("");
    setIsSubmittingStayReview(false);
    setStayReviewSubmitted(false);
    setDismissedStayReviewKeys([]);
    setDismissedActivityReviewIds([]);
    setSubmittedActivityReviewIds([]);
    setBaseTasks([]);
    setTasks([]);
    setBudget({ base_spent: 0, spent: 0, total: 0, currency: "USD", categories: createEmptySpendingTally() });
    setSpendingEntries([]);
    setSpendingTallyLoaded(false);
    setAccommodationState({
      name: fallbackName,
      sub: "",
      location: "",
      note: "",
      entity_id: null,
      stay_listing_id: null,
    });
    setAccommodationStatus("Pending");
    setSharedGroupActivities([]);
    setTipsActivities([]);
    setChatActivities([]);
    setSelectedDate(null);
    setIsDayModalOpen(false);
  }, []);

  const accommodation = useMemo(() => accommodationState, [accommodationState]);
  const dismissedStayReviewKeySet = useMemo(
    () => new Set((dismissedStayReviewKeys || []).map((id) => String(id))),
    [dismissedStayReviewKeys]
  );

  const dismissedActivityReviewIdSet = useMemo(
    () => new Set((dismissedActivityReviewIds || []).map((id) => String(id))),
    [dismissedActivityReviewIds]
  );

  const hiddenActivityReviewIdSet = useMemo(
    () => new Set([
      ...(dismissedActivityReviewIds || []).map((id) => String(id)),
      ...(submittedActivityReviewIds || []).map((id) => String(id)),
    ]),
    [dismissedActivityReviewIds, submittedActivityReviewIds]
  );

  const isLocalTraveler = travelerType === "local";
  const pageTitle = isLocalTraveler ? mt('myActivities') : mt('myTrip');
  const progressTitle = isLocalTraveler ? mt('activitiesProgress') : mt('tripProgress');
  const stayTitle = isLocalTraveler ? mt('staycation') : mt('accommodation');
  const accessToken = resolvedAccessToken || providedAccessToken || getStoredAccessToken();
  const requestHeaders = useMemo(
    () => ({
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      'Accept-Language': localeLanguage,
      'X-App-Language': language,
    }),
    [accessToken, language, localeLanguage]
  );
  const hasActiveTrip = Boolean(onboardingId || tripId);
  const tripExpired = hasTourismTripEnded(tripDates?.end);

  const completeTripAndRestartOnboarding = useCallback(async () => {
    if (!accessToken) {
      throw new Error("Please sign in again to start a new trip.");
    }

    await axios.post(
      `${ONBOARDING_BASE}/reset`,
      { country: resolvedSelectedCountryName },
      {
        withCredentials: true,
        headers: requestHeaders,
      }
    );

    clearTourismTripClientState();
    resetTripViewState();
  }, [accessToken, ONBOARDING_BASE, requestHeaders, resetTripViewState, resolvedSelectedCountryName]);

  const refreshSpendingTally = useCallback(async () => {
    if (!accessToken || !onboardingId) {
      setSpendingEntries([]);
      setSpendingTallyLoaded(false);
      return;
    }

    try {
      const res = await axios.get(`${TOURIST_BASE}/onboarding/${onboardingId}/spending`, {
        withCredentials: true,
        headers: requestHeaders,
      });

      const totalSpent = Number(res.data?.total_spent || 0);
      const normalizedCategories = normalizeSpendingTally(res.data?.categories);
      const normalizedEntries = await Promise.all(
        (Array.isArray(res.data?.data) ? res.data.data : []).map(async (row, index) => ({
          id: row?.id || `spending-${index}`,
          description: await translateMyTripDynamicLabel(String(row?.description || mt('noDescription'))),
          amount: Number(row?.amount || 0),
          currency: row?.currency || null,
          category: row?.category || null,
        }))
      );
      const currency =
        res.data?.onboarding_budget?.currency ||
        res.data?.data?.find((row) => row?.currency)?.currency ||
        "USD";

      setSpendingEntries(normalizedEntries);
      setBudget((prev) => ({
        ...prev,
        base_spent: totalSpent,
        spent: totalSpent,
        currency: currency || prev.currency || "USD",
        categories: normalizedCategories,
      }));
      setSpendingTallyLoaded(true);

      axios
        .patch(
          `${TOURIST_BASE}/onboarding/${onboardingId}/budget`,
          { spent: totalSpent, categories: normalizedCategories, currency },
          { withCredentials: true, headers: requestHeaders }
        )
        .catch((e) => console.warn("Failed to sync spending tally to budget:", e));
    } catch (err) {
      console.warn("Failed to refresh spending tally", err);
      setSpendingEntries([]);
      setSpendingTallyLoaded(false);
    }
  }, [accessToken, onboardingId, TOURIST_BASE, requestHeaders, language, translateMyTripDynamicLabel]);

  useEffect(() => {
    let mounted = true;

    const syncAccessToken = async () => {
      try {
        const nextToken = providedAccessToken || await getLiveAccessToken();
        if (!mounted) return;
        setResolvedAccessToken(nextToken || null);
      } finally {
        if (mounted) setAccessResolved(true);
      }
    };

    syncAccessToken();

    return () => {
      mounted = false;
    };
  }, [providedAccessToken]);

  useEffect(() => {
    let mounted = true;

    const fetchTripData = async () => {
      if (mounted) setTripLoading(true);
      try {
        // Read the signed-in visitor's saved onboarding first. The backend can
        // return a newer, unfinished country draft, while this lookup selects
        // the latest usable trip for this exact user.
        let rootData = null;
        try {
          const directTrip = await loadTripDirectlyFromSupabase(resolvedSelectedCountryName);
          if (directTrip?.found) rootData = directTrip;
        } catch (directTripError) {
          console.warn("Direct active-trip lookup failed; trying the local API.", directTripError);
        }

        if (!rootData) {
          try {
            const res = await axios.get(`${ONBOARDING_BASE}/trip`, {
              withCredentials: true,
              headers: requestHeaders,
              params: {},
            });
            rootData = res.data;
          } catch (apiError) {
            console.warn("Local trip API unavailable.", apiError);
          }
        }

        if (Array.isArray(rootData)) rootData = rootData.length > 0 ? rootData[0] : null;

        if (!rootData || rootData.found === false || (!rootData.trip && !rootData.found)) {
          if (mounted) resetTripViewState("No Trip Data Found");
          return;
        }

        const tripObj = rootData.trip || rootData;
        const rawOnboardingIdValue =
          rootData.onboarding_id ||
          rootData.onboardingId ||
          tripObj.onboarding_id ||
          tripObj.onboardingId ||
          rootData.onboarding?.id ||
          rootData.onboarding?.onboarding_id ||
          rootData.onboarding?.onboardingId ||
          rootData.id ||
          null;
        const onboardingIdValue = isUuid(rawOnboardingIdValue) ? rawOnboardingIdValue : null;

        const travelerTypeValue =
          rootData.travelerType ||
          tripObj.travelerType ||
          rootData.traveler_type ||
          tripObj.traveler_type ||
          "tourist";

        if (mounted) setTravelerType(String(travelerTypeValue || "tourist"));

        const accObj = rootData.accommodation || tripObj;
        const budgetObj = rootData.budget || {};

        const stayListingId =
          rootData.stayListingId ||
          rootData.stay_listing_id ||
          tripObj.stayListingId ||
          tripObj.stay_listing_id ||
          accObj?.stay_listing_id ||
          accObj?.listing_id ||
          accObj?.id ||
          null;

        const stayCheckIn =
          pickCalendarDateValue(
            rootData.start_date,
            rootData.startDate,
            rootData.onboarding?.start_date,
            rootData.onboarding?.startDate,
            tripObj.start_date,
            tripObj.startDate,
            accObj?.check_in,
            accObj?.check_in_date,
            accObj?.checkIn,
            accObj?.start_date
          ) || null;

        const stayCheckOut =
          pickCalendarDateValue(
            rootData.end_date,
            rootData.endDate,
            rootData.onboarding?.end_date,
            rootData.onboarding?.endDate,
            tripObj.end_date,
            tripObj.endDate,
            accObj?.check_out,
            accObj?.check_out_date,
            accObj?.checkOut,
            accObj?.end_date
          ) || null;

        if (hasTourismTripEnded(stayCheckOut)) {
          if (mounted) {
            resetTripViewState();
            clearTourismTripClientState();
          }

          axios
            .post(
              `${ONBOARDING_BASE}/reset`,
              { country: resolvedSelectedCountryName },
              {
                withCredentials: true,
                headers: requestHeaders,
              }
            )
            .catch((err) => {
              console.warn("Failed to reset expired trip during fetch:", err);
            });

          return;
        }

        const fetchBookingStatus = async () => {
          if (!stayListingId) return "Pending";
          try {
            const resBookingStatus = await axios.get(`${ONBOARDING_BASE}/accommodation-booking-status`, {
              withCredentials: true,
              headers: requestHeaders,
              params: {
                listing_id: stayListingId,
                ...(stayCheckIn ? { check_in: stayCheckIn } : {}),
                ...(stayCheckOut ? { check_out: stayCheckOut } : {}),
              },
            });
            const normalizedStatus = String(resBookingStatus.data?.status || "").trim();
            return normalizedStatus || "Pending";
          } catch (e) {
            console.warn("Could not fetch accommodation booking status", e);
            return "Pending";
          }
        };

        const resolveAccommodationEntityId = async () => {
          const directEntityId =
            accObj?.entity_id ||
            accObj?.provider_entity_id ||
            rootData?.accommodation_entity_id ||
            tripObj?.accommodation_entity_id ||
            null;

          return directEntityId ? String(directEntityId) : null;
        };

        const dbTasks = rootData.tasks || [];
        const rawActivities =
          rootData.selectedActivities ||
          rootData.selected_activities ||
          (rootData.onboarding
            ? rootData.onboarding.selectedActivities || rootData.onboarding.selected_activities
            : null) ||
          [];

        const onboardingActivities = rawActivities.map((act, idx) => ({
          id: act.id || act.activity_id || `onb-act-${idx}`,
          title: buildLocalizedActivityTitle(act, language, mt('activity')),
          priority: "Normal",
          column: "Activities To Do",
          subtasks: [],
          recurring: false,
          timeboxMins: Number(act.duration_minutes || act.durationMins || 0) || 0,
          scheduledDate: act.scheduled_date || act.scheduledDate || null,
          scheduledTime: act.scheduled_time || act.scheduledTime || null,
          cost: Number(act.cost || act.price || act.base_price || 0),
          isBooking: true,
          isFromOnboarding: true,
          _raw: act,
        }));

        const allBaseTasks = [...dbTasks, ...onboardingActivities];
        const [status, resolvedEntityId] = await Promise.all([
          fetchBookingStatus(),
          resolveAccommodationEntityId(),
        ]);

        const rawName = accObj.stay_option || accObj.name;
        const finalName = accObj.title || rawName || "No hotel selected";
        const [localizedAccommodationName, localizedAccommodationSub, localizedAccommodationLocation] =
          await Promise.all([
            translateMyTripDynamicLabel(finalName),
            translateMyTripDynamicLabel(accObj.sub || "Details unavailable"),
            translateMyTripDynamicLabel(
              accObj.location || tripObj.destination_country || resolvedSelectedCountryName
            ),
          ]);

        if (mounted) {
          if (tripObj && tripObj.id) setTripId(tripObj.id);
          setOnboardingId(onboardingIdValue);
          setTripDates({
            start: pickCalendarDateValue(
              tripObj.start_date,
              tripObj.startDate,
              rootData.start_date,
              rootData.startDate,
              rootData.onboarding?.start_date,
              rootData.onboarding?.startDate,
              tripObj.trip_start,
              tripObj.tripStart,
              rootData.trip_start,
              rootData.tripStart,
              accObj?.check_in,
              accObj?.check_in_date,
              accObj?.checkIn,
              accObj?.start_date
            ),
            end: pickCalendarDateValue(
              tripObj.end_date,
              tripObj.endDate,
              rootData.end_date,
              rootData.endDate,
              rootData.onboarding?.end_date,
              rootData.onboarding?.endDate,
              tripObj.trip_end,
              tripObj.tripEnd,
              rootData.trip_end,
              rootData.tripEnd,
              accObj?.check_out,
              accObj?.check_out_date,
              accObj?.checkOut,
              accObj?.end_date
            ),
          });
          setBaseTasks(allBaseTasks);
          setBudget({
            base_spent: Number(budgetObj.spent) || 0,
            spent: Number(budgetObj.spent) || 0,
            total: Number(budgetObj.total) || 0,
            currency: budgetObj.currency || 'USD',
            categories: normalizeSpendingTally(budgetObj.categories),
          });

          setAccommodationState({
            name: localizedAccommodationName,
            sub: localizedAccommodationSub,
            location: localizedAccommodationLocation,
            note: accObj.reservation_code || "",
            entity_id: resolvedEntityId,
            stay_listing_id: stayListingId,
          });
          setAccommodationStatus(status);
        }
      } catch (err) {
        console.error("Error fetching trip:", err);
        if (mounted) resetTripViewState("Error loading data");
      } finally {
        if (mounted) setTripLoading(false);
      }
    };

    if (accessToken) {
      fetchTripData();
    } else if (mounted) {
      setTripLoading(false);
    }
    return () => {
      mounted = false;
    };
  }, [accessToken, ENTITIES_BASE, ONBOARDING_BASE, requestHeaders, translateMyTripDynamicLabel, resetTripViewState, resolvedSelectedCountryName]);

  useEffect(() => {
    if (!hasActiveTrip || !tripExpired) {
      expiredTripResetKeyRef.current = null;
      return;
    }

    const resetKey = `${onboardingId || tripId || "trip"}:${tripDates?.end || ""}`;
    if (expiredTripResetKeyRef.current === resetKey) return;
    expiredTripResetKeyRef.current = resetKey;

    resetTripViewState();
    clearTourismTripClientState();

    axios
      .post(
        `${ONBOARDING_BASE}/reset`,
        { country: resolvedSelectedCountryName },
        {
          withCredentials: true,
          headers: requestHeaders,
        }
      )
      .catch((err) => {
        console.warn("Failed to reset expired trip:", err);
      });
  }, [
    hasActiveTrip,
    tripExpired,
    onboardingId,
    tripId,
    tripDates?.end,
    ONBOARDING_BASE,
    requestHeaders,
    resetTripViewState,
    resolvedSelectedCountryName,
  ]);

  useEffect(() => {
    let cancelled = false;

    const loadSubmittedActivityReviews = async () => {
      if (!accessToken) return;

      try {
        const res = await axios.get(`${TOURIST_BASE}/reviews/activity/mine`, {
          withCredentials: true,
          headers: requestHeaders,
        });

        if (cancelled) return;

        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        const reviewedIds = rows
          .map((row) => row?.activities_id || row?.activity_id)
          .filter(Boolean)
          .map((id) => String(id));

        setSubmittedActivityReviewIds(Array.from(new Set(reviewedIds)));
      } catch (err) {
        if (!cancelled) console.warn("Failed to load submitted activity reviews", err);
      }
    };

    loadSubmittedActivityReviews();
    return () => {
      cancelled = true;
    };
  }, [accessToken, ENTITIES_BASE, requestHeaders]);

  useEffect(() => {
    refreshSpendingTally();
  }, [refreshSpendingTally]);

  useEffect(() => {
    const onStorage = () => setActiveGroupId(localStorage.getItem("activeGroupId") || null);
    const onActiveGroupChanged = () => setActiveGroupId(localStorage.getItem("activeGroupId") || null);
    window.addEventListener("storage", onStorage);
    window.addEventListener("active_group_changed", onActiveGroupChanged);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("active_group_changed", onActiveGroupChanged);
    };
  }, []);

  useEffect(() => {
    const handleTourismTripReset = () => {
      expiredTripResetKeyRef.current = null;
      resetTripViewState();
    };

    window.addEventListener(TOURISM_TRIP_RESET_EVENT, handleTourismTripReset);
    return () => {
      window.removeEventListener(TOURISM_TRIP_RESET_EVENT, handleTourismTripReset);
    };
  }, [resetTripViewState]);

  const persistDismissedStayReviewKeys = (nextKeys) => {
    setDismissedStayReviewKeys(nextKeys);
    localStorage.setItem("mytrip_dismissed_stay_review_keys", JSON.stringify(nextKeys));
  };

  const markStayReviewDismissed = (reviewKey) => {
    const normalizedKey = String(reviewKey || "").trim();
    if (!normalizedKey || dismissedStayReviewKeySet.has(normalizedKey)) return;
    persistDismissedStayReviewKeys([...(dismissedStayReviewKeys || []).map(String), normalizedKey]);
  };

  const persistDismissedActivityReviewIds = (nextIds) => {
    setDismissedActivityReviewIds(nextIds);
    localStorage.setItem("mytrip_dismissed_activity_review_ids", JSON.stringify(nextIds));
  };

  const markActivityReviewDismissed = (reviewId) => {
    const normalizedId = String(reviewId || "").trim();
    if (!normalizedId || dismissedActivityReviewIdSet.has(normalizedId)) return;
    persistDismissedActivityReviewIds([...(dismissedActivityReviewIds || []).map(String), normalizedId]);
  };

  useEffect(() => {
    if (!accessToken || !tripDates?.end || !accommodationState?.name || stayReview || tripExpired) return;

    const endDate = new Date(`${tripDates.end}T23:59:59`);
    if (Number.isNaN(endDate.getTime()) || new Date() < endDate) return;

    const reviewKey = String(
      onboardingId ||
      tripId ||
      accommodationState?.stay_listing_id ||
      accommodationState?.entity_id ||
      accommodationState?.name ||
      "stay-review"
    );

    if (dismissedStayReviewKeySet.has(reviewKey)) return;

    const fallbackQuestions = getMyTripFallbackStayReviewQuestions(language);

    const parseQuestions = (rawQuestions) => {
      if (Array.isArray(rawQuestions)) return rawQuestions;
      if (typeof rawQuestions === "string") {
        try {
          const parsed = JSON.parse(rawQuestions);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      return [];
    };

    const openStayReview = (questions) => {
      setStayReview({
        id: reviewKey,
        title: accommodationState?.name || mt('yourStay'),
        entity_id: accommodationState?.entity_id || null,
        stay_listing_id: accommodationState?.stay_listing_id || null,
        onboarding_id: isUuid(onboardingId) ? onboardingId : null,
        questions:
          Array.isArray(questions) && questions.length > 0
            ? localizeMyTripQuestions(language, questions)
            : fallbackQuestions,
      });
      setStayReviewAnswers({});
      setStayReviewSubmitError("");
      setStayReviewSubmitted(false);
    };

    const templateKey = accommodationState?.entity_id || accommodationState?.stay_listing_id;
    if (!templateKey) {
      openStayReview(fallbackQuestions);
      return;
    }

    axios
      .get(`${TOURIST_BASE}/accommodation_review_templates/${templateKey}`, {
        withCredentials: true,
        headers: requestHeaders,
      })
      .then((res) => {
        openStayReview(parseQuestions(res.data?.data?.questions));
      })
      .catch((err) => {
        console.warn("Failed to load stay review template", err);
        openStayReview(fallbackQuestions);
      });
  }, [
    accessToken,
    TOURIST_BASE,
    tripDates,
    onboardingId,
    tripId,
    accommodationState,
    stayReview,
    tripExpired,
    dismissedStayReviewKeySet,
    language,
    requestHeaders,
  ]);

  useEffect(() => {
    let mounted = true;

    const loadScheduledActivities = async () => {
      if (!accessToken) return;
      if (!hasActiveTrip) {
        if (mounted) {
          setSharedGroupActivities([]);
          setTipsActivities([]);
          setChatActivities([]);
        }
        return;
      }

      try {
        const fetchSharedDirect = async () => {
          if (!activeGroupId) return { data: { activities: [] } };
          try {
            return await axios.get(`${TOURIST_BASE}/shared-activities?group_id=${activeGroupId}`, {
              withCredentials: true,
              headers: requestHeaders,
            });
          } catch (e) {
            console.error("Fetch shared activities failed:", e);
            return { data: { activities: [] } };
          }
        };

        const [resShared, resTripTips, resPersonalTips, resChatScoped, resChatPersonal] = await Promise.all([
          fetchSharedDirect(),
          onboardingId
              ? axios.get(`${TOURIST_BASE}/activities-scheduled/tips`, {
                  withCredentials: true,
                  headers: requestHeaders,
                  params: { onboarding_id: onboardingId },
                })
            : Promise.resolve({ data: { activities: [] } }),
          axios.get(`${TOURIST_BASE}/activities-scheduled/tips`, {
            withCredentials: true,
            headers: requestHeaders,
            params: {},
          }),
          axios.get(`${TOURIST_BASE}/activities-scheduled/chat`, {
            withCredentials: true,
            headers: requestHeaders,
            params: {
              ...(activeGroupId
                ? { group_id: activeGroupId }
                : onboardingId
                  ? { onboarding_id: onboardingId }
                  : {}),
            },
          }),
          axios.get(`${TOURIST_BASE}/activities-scheduled/chat`, {
            withCredentials: true,
            headers: requestHeaders,
            params: {},
          }),
        ]);

        if (mounted) {
          const parseData = (data) => {
            if (typeof data === 'string') {
              try {
                return JSON.parse(data);
              } catch {
                return [];
              }
            }
            return Array.isArray(data) ? data : [];
          };

          const safeShared = parseData(resShared.data?.activities);
          const safeTripTips = parseData(resTripTips.data?.activities);
          const safePersonalTips = parseData(resPersonalTips.data?.activities);
          const safeChatScoped = parseData(resChatScoped.data?.activities);
          const safeChatPersonal = parseData(resChatPersonal.data?.activities);

          const mergedChat = [...safeChatScoped];
          const chatIds = new Set(
            mergedChat.map((x) => String(x?.id || x?.activity_id || x?.task_id || x?.place_id || ''))
          );
          for (const c of safeChatPersonal) {
            const cid = String(c?.id || c?.activity_id || c?.task_id || c?.place_id || '');
            if (!cid || !chatIds.has(cid)) {
              mergedChat.push(c);
              if (cid) chatIds.add(cid);
            }
          }

          const allTips = [...safeTripTips];
          const tripTipIds = new Set(allTips.map((t) => String(t.id)));
          for (const pt of safePersonalTips) {
            if (!tripTipIds.has(String(pt.id))) allTips.push(pt);
          }

          setSharedGroupActivities(safeShared);
          setTipsActivities(allTips);
          setChatActivities(mergedChat);
        }
      } catch (e) {
        console.warn("Failed to load scheduled activities/tips", e);
      }
    };

    loadScheduledActivities();
    const interval = setInterval(loadScheduledActivities, 30000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [accessToken, activeGroupId, onboardingId, TOURIST_BASE, requestHeaders, hasActiveTrip, resolvedSelectedCountryName]);

  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const parseActivityDate = (rawStart, explicitDate, explicitTime) => {
      let dateStr = normalizeCalendarDateValue(explicitDate);
      let timeStr = explicitTime || null;

      if (!dateStr && rawStart) {
        const normalizedRawStart = normalizeCalendarDateValue(rawStart);
        if (normalizedRawStart) {
          dateStr = normalizedRawStart;
          if (!timeStr && typeof rawStart === 'string' && rawStart.includes('T')) {
            const parsedStart = new Date(rawStart);
            if (!Number.isNaN(parsedStart.getTime())) {
              timeStr = `${String(parsedStart.getHours()).padStart(2, '0')}:${String(parsedStart.getMinutes()).padStart(2, '0')}`;
            }
          }
        } else {
          try {
            const d = new Date(rawStart);
            if (!Number.isNaN(d.getTime())) {
              const y = d.getFullYear();
              const m = String(d.getMonth() + 1).padStart(2, '0');
              const day = String(d.getDate()).padStart(2, '0');
              dateStr = `${y}-${m}-${day}`;
              if (!timeStr && String(rawStart).includes('T')) {
                timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
              }
            }
          } catch {
            // noop
          }
        }
      }
      return { dateStr, timeStr };
    };

    const checkIsComplete = (dateStr, timeStr, rawStart) => {
      if (rawStart && typeof rawStart === 'string' && rawStart.includes('T')) {
        const d = new Date(rawStart);
        if (!Number.isNaN(d.getTime())) return d <= now;
      }
      if (dateStr) {
        if (dateStr < todayStr) return true;
        if (dateStr === todayStr && timeStr) {
          const parts = timeStr.split(':');
          if (parts.length >= 2) {
            const tDate = new Date();
            tDate.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
            return tDate <= now;
          }
        }
      }
      return false;
    };

    const buildTasks = async () => {
      const processList = async (list, typeFlags) =>
        Promise.all(
          (list || []).map(async (a, idx) => {
            const rawStart = a?.starts_at || a?.start_at || a?.when || a?.scheduled_date || a?.scheduledDate || null;
            const baseTitle = buildLocalizedActivityTitle(a, language, mt('activity'));
            const [localizedTitle, translatedLocation, translatedMeetingPointText, translatedOperatingHours] =
              await Promise.all([
                translateMyTripDynamicLabel(baseTitle),
                translateMyTripDynamicLabel(a?.location_name || a?.location || ''),
                translateMyTripDynamicLabel(a?.meeting_point_text || ''),
                translateMyTripDynamicLabel(a?.operating_hours || ''),
              ]);

            const { dateStr, timeStr } = parseActivityDate(
              rawStart,
              a?.scheduled_date || a?.scheduledDate,
              a?.time || a?.scheduled_time || a?.scheduledTime
            );

            let currentColumn = a?.column || a?.column_name || "Activities To Do";
            const cost = Number(a?.cost || a?.price || a?.base_price || a?.estimated_cost || 0);
            const isComplete = checkIsComplete(dateStr, timeStr, rawStart);

            if (isComplete && currentColumn !== "Completed") {
              currentColumn = "Completed";
              const taskId = a?.id || a?.activity_id;

              if (cost > 0 && onboardingId) {
                axios
                  .post(
                    `${TOURIST_BASE}/onboarding/${onboardingId}/spending`,
                    {
                      amount: cost,
                      description: localizedTitle,
                      activity_id: taskId,
                      category: a?.category || "Activity",
                    },
                    { withCredentials: true, headers: requestHeaders }
                  )
                  .then(() => refreshSpendingTally())
                  .catch((e) => console.warn("Failed to auto-log spending:", e));
              }

              if (taskId && !a.isFromOnboarding && !typeFlags.isSharedActivity && !typeFlags.isTip && !typeFlags.isChatActivity) {
                axios
                  .patch(
                    `${ONBOARDING_BASE}/tasks/${taskId}`,
                    { column_name: "Completed" },
                    { withCredentials: true, headers: requestHeaders }
                  )
                  .catch((e) => console.warn("Could not auto-sync task completion", e));
              }

              if (taskId && !hiddenActivityReviewIdSet.has(String(taskId))) {
                setTimeout(() => {
                  setReviewQueue((prev) => {
                    if (
                      prev.some((r) => String(r.id) === String(taskId)) ||
                      hiddenActivityReviewIdSet.has(String(taskId))
                    ) {
                      return prev;
                    }
                    return [...prev, { id: taskId, title: localizedTitle, _raw: a }];
                  });
                }, 3000);
              }
            }

            return {
              id: a?.id || a?.activity_id || a?.task_id || a?.place_id || `${typeFlags.prefix}_${idx}`,
              title: localizedTitle,
              priority: a?.priority || "Normal",
              column: currentColumn,
              subtasks: a?.subtasks || [],
              recurring: false,
              timeboxMins: Number(a?.duration_minutes || a?.durationMins || 0) || 0,
              scheduledDate: dateStr,
              scheduledTime: timeStr,
              cost,
              isBooking:
                a?.isBooking ||
                !!typeFlags.isBooking ||
                (a?.title || '').toLowerCase().includes('booking') ||
                (a?.name || '').toLowerCase().includes('booking'),
              _raw: a,
              _translations: {
                location: translatedLocation,
                meeting_point_text: translatedMeetingPointText,
                operating_hours: translatedOperatingHours,
              },
              ...typeFlags,
              isFromOnboarding: a?.isFromOnboarding || false,
            };
          })
        );

      const [finalBase, finalShared, finalTips, finalChat] = await Promise.all([
        processList(baseTasks, { prefix: 'base' }),
        processList(sharedGroupActivities, { isSharedActivity: true, prefix: 'shared' }),
        processList(tipsActivities, { isTip: true, prefix: 'tip' }),
        processList(chatActivities, { isChatActivity: true, isBooking: true, prefix: 'chat' }),
      ]);

      const merged = [...finalBase, ...finalShared, ...finalTips, ...finalChat];
      const uniqueMap = new Map();

      for (const t of merged) {
        const strId = String(t.id);
        if (!uniqueMap.has(strId)) uniqueMap.set(strId, t);
        else if (t.isChatActivity || t.isSharedActivity) uniqueMap.set(strId, t);
      }

      if (!cancelled) {
        setTasks(Array.from(uniqueMap.values()));
      }
    };

    buildTasks();
    return () => {
      cancelled = true;
    };
  }, [
    baseTasks,
    sharedGroupActivities,
    tipsActivities,
    chatActivities,
    ONBOARDING_BASE,
    TOURIST_BASE,
    onboardingId,
    accessToken,
    hiddenActivityReviewIdSet,
    requestHeaders,
    language,
    refreshSpendingTally,
    translateMyTripDynamicLabel,
  ]);

  useEffect(() => {
    if (reviewQueue.length > 0 && !activeReview) {
      const nextReview = reviewQueue[0];
      axios
        .get(`${TOURIST_BASE}/entity_review_templates/activity/${nextReview.id}`, {
          withCredentials: true,
          headers: requestHeaders,
        })
        .then((res) => {
          const questions = res.data?.data?.questions || [];
          if (questions.length > 0) {
            setActiveReview({ ...nextReview, questions: localizeMyTripQuestions(language, questions) });
            setReviewAnswers({});
          } else {
            setReviewQueue((prev) => prev.slice(1));
          }
        })
        .catch((err) => {
          console.warn("Failed to load review template", err);
          setReviewQueue((prev) => prev.slice(1));
        });
    }
  }, [reviewQueue, activeReview, accessToken, TOURIST_BASE, language, requestHeaders]);

  useEffect(() => {
    const completedTasksCostSum = tasks.reduce((sum, t) => (t.column === 'Completed' ? sum + (t.cost || 0) : sum), 0);
    const calculatedSpent = spendingTallyLoaded ? Number(budget.base_spent || 0) : (Number(budget.base_spent || 0) + completedTasksCostSum);

    if (budget.spent !== calculatedSpent) {
      setBudget((prev) => ({ ...prev, spent: calculatedSpent }));
      if (onboardingId) {
        axios
          .patch(
            `${TOURIST_BASE}/onboarding/${onboardingId}/budget`,
            { spent: calculatedSpent, categories: budget.categories },
            { withCredentials: true, headers: requestHeaders }
          )
          .catch((e) => console.warn("Failed to sync budget to DB:", e));
      }
    }
  }, [tasks, budget.base_spent, budget.spent, budget.categories, onboardingId, TOURIST_BASE, accessToken, spendingTallyLoaded, requestHeaders]);

  const parseLocalDate = (dateStr) => {
    if (!dateStr) return null;
    const normalized = normalizeCalendarDateValue(dateStr);
    if (normalized) {
      const parts = normalized.split("-");
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }

    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return null;
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  };

  const resolveCalendarMonthValue = (startDate, endDate, anchorDate) => {
    const parsedStart = startDate ? parseLocalDate(startDate) : null;
    if (parsedStart && !Number.isNaN(parsedStart.getTime())) {
      return new Date(parsedStart.getFullYear(), parsedStart.getMonth(), 1);
    }

    const parsedEnd = endDate ? parseLocalDate(endDate) : null;
    if (parsedEnd && !Number.isNaN(parsedEnd.getTime())) {
      return new Date(parsedEnd.getFullYear(), parsedEnd.getMonth(), 1);
    }

    const parsedAnchor = anchorDate ? parseLocalDate(anchorDate) : null;
    if (parsedAnchor && !Number.isNaN(parsedAnchor.getTime())) {
      return new Date(parsedAnchor.getFullYear(), parsedAnchor.getMonth(), 1);
    }

    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  };

  const handleDateClick = (dateStr) => {
    setSelectedDate(dateStr);
    setIsDayModalOpen(true);
  };

  const tasksForSelectedDate = useMemo(() => {
    if (!selectedDate || !tasks.length) return [];
    return tasks
      .filter((t) => t.scheduledDate === selectedDate)
      .slice()
      .sort((a, b) => (a.scheduledTime || '').localeCompare(b.scheduledTime || ''));
  }, [selectedDate, tasks]);

  const tripProgress = useMemo(() => {
    if (!tasks.length) return 0;
    const completedCount = tasks.filter((t) => t.column === 'Completed').length;
    return Math.round((completedCount / tasks.length) * 100);
  }, [tasks]);

  const budgetStatus = useMemo(() => {
    const spent = Number(budget.spent || 0);
    const total = Math.max(1, Number(budget.total || 0));
    return {
      remaining: Math.max(0, total - spent),
      pct: Math.max(0, Math.min(100, Math.round((spent / total) * 100))),
      underOver: spent <= total ? mt('underBudget') : mt('overBudget'),
      spent,
    };
  }, [budget, language]);

  const kanbanColumns = ["Planning", "Activities To Do", "Completed"];
  const calendarAnchorDate = useMemo(() => {
    const tripStart = normalizeCalendarDateValue(tripDates.start);
    if (tripStart) return tripStart;

    const tripEnd = normalizeCalendarDateValue(tripDates.end);
    if (tripEnd) return tripEnd;

    const scheduledDates = tasks
      .map((task) => normalizeCalendarDateValue(task?.scheduledDate))
      .filter(Boolean)
      .sort();

    return scheduledDates[0] || null;
  }, [tripDates.start, tripDates.end, tasks]);

  const calendarBaseMonth = useMemo(
    () => resolveCalendarMonthValue(tripDates.start, tripDates.end, calendarAnchorDate),
    [tripDates.start, tripDates.end, calendarAnchorDate]
  );

  const [calendarMonth, setCalendarMonth] = useState(() => calendarBaseMonth);

  useEffect(() => {
    setCalendarMonth(calendarBaseMonth);
  }, [calendarBaseMonth]);

  const moveTask = async (taskId, nextColumn) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, column: nextColumn } : t)));

    try {
      const taskObj = tasks.find((t) => t.id === taskId);

      if (nextColumn === 'Completed' && taskObj && taskObj.cost > 0 && onboardingId) {
        axios
          .post(
            `${TOURIST_BASE}/onboarding/${onboardingId}/spending`,
            {
              amount: taskObj.cost,
              description: taskObj.title,
              activity_id: taskObj.id,
              category: taskObj.category || 'Activity',
            },
            { withCredentials: true, headers: requestHeaders }
          )
          .then(() => refreshSpendingTally())
          .catch((e) => console.warn("Failed to log spending to DB:", e));
      }

      if (taskObj && !taskObj.isFromOnboarding && !taskObj.isSharedActivity && !taskObj.isTip && !taskObj.isChatActivity) {
        await axios.patch(
          `${ONBOARDING_BASE}/tasks/${taskId}`,
          { column_name: nextColumn },
          { withCredentials: true, headers: requestHeaders }
        );
      }

      if (nextColumn === 'Completed' && !hiddenActivityReviewIdSet.has(String(taskId))) {
        setTimeout(() => {
          setReviewQueue((prev) => {
            if (
              prev.some((r) => String(r.id) === String(taskId)) ||
              hiddenActivityReviewIdSet.has(String(taskId))
            ) {
              return prev;
            }
            return [...prev, { id: taskId, title: taskObj?.title || taskObj?.name || mt('activity'), _raw: taskObj?._raw }];
          });
        }, 3000);
      }
    } catch (e) {
      console.warn("Could not save move", e);
    }
  };

  const DayDetailsModal = () => {
    if (!isDayModalOpen) return null;

    const displayDate = formatTourismDate(parseLocalDate(selectedDate), localeLanguage, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });

    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.55)',
          backdropFilter: 'blur(2px)',
          animation: 'fade-in 0.2s',
        }}
        onClick={() => setIsDayModalOpen(false)}
      >
        <div
          style={{
            backgroundColor: T.surface,
            width: '90%',
            maxWidth: '400px',
            borderRadius: '16px',
            boxShadow: T.shadow,
            overflow: 'hidden',
            animation: 'scale-up 0.2s',
            color: T.text,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ padding: '16px', borderBottom: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: T.text }}>{mt('itinerary')}</h3>
              <p style={{ margin: 0, fontSize: '13px', color: T.textMuted }}>{displayDate}</p>
            </div>
            <button onClick={() => setIsDayModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: T.textMuted }}>
              <X size={20} />
            </button>
          </div>

          <div style={{ padding: '16px', maxHeight: '60vh', overflowY: 'auto' }}>
            {tasksForSelectedDate.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px', color: T.textMuted }}>
                <CalIcon size={32} style={{ marginBottom: 8, opacity: 0.5 }} />
                <p>{mt('noActivitiesScheduledForThisDay')}</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {tasksForSelectedDate.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      border: task.isSharedActivity ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                      backgroundColor: task.column === 'Completed' ? '#f0fdf4' : task.isSharedActivity ? '#f8fafc' : '#fff',
                    }}
                  >
                    <div style={{ fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                      {task.isSharedActivity ? `${mt('shared')}: ` : ''}{task.title}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', fontSize: '12px', color: '#64748b' }}>
                      {task.scheduledTime && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={12} /> {task.scheduledTime}
                        </span>
                      )}
                      {task.timeboxMins > 0 && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={12} /> {mt('minutesShort', { count: task.timeboxMins })}
                        </span>
                      )}
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={12} /> {task._translations?.location || translateLabel(task._raw?.location || task._raw?.location_name || 'Barbados')}
                      </span>
                    </div>
                    {task.column !== 'Completed' && (
                      <div style={{ marginTop: 8 }}>
                        <span
                          style={{
                            fontSize: '10px',
                            padding: '3px 8px',
                            borderRadius: '99px',
                            background: '#eff6ff',
                            color: '#1d4ed8',
                            fontWeight: 600,
                          }}
                        >
                          {columnLabel(task.column)}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ padding: '12px', background: T.surfaceStrong, textAlign: 'center', borderTop: `1px solid ${T.border}` }}>
            <button
              onClick={() => setIsDayModalOpen(false)}
              style={{ padding: '8px 24px', borderRadius: '99px', border: 'none', background: T.accent, color: 'white', fontWeight: 500, cursor: 'pointer' }}
            >
              {mt('close')}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const ActivityReviewModal = ({
    activeReview,
    reviewAnswers,
    onAnswerChange,
    onSubmit,
    onSkip,
    heading = mt('howWasYourActivity'),
    intro = mt('pleaseReview'),
    isSubmitting = false,
    submitError = "",
  }) => {
    if (!activeReview) return null;

    const questions = localizeMyTripQuestions(language, Array.isArray(activeReview?.questions) ? activeReview.questions : []);
    const getQuestionKey = (q, idx) => String(q?.id ?? q?.question_id ?? q?.key ?? q?.text ?? `q_${idx}`);
    const getQuestionLabel = (q, idx) => q?.text || q?.question || q?.label || mt('questionN', { count: idx + 1 });
    const getQuestionType = (q) => String(q?.type || 'long_text').trim().toLowerCase();

    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 10000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.6)',
          backdropFilter: 'blur(3px)',
          animation: 'fade-in 0.2s',
        }}
      >
        <div
          style={{
            backgroundColor: 'white',
            width: '90%',
            maxWidth: '450px',
            borderRadius: '16px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ padding: '20px', borderBottom: '1px solid #e2e8f0', background: '#1e293b', color: 'white' }}>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>{heading}</h3>
            <p style={{ margin: 0, fontSize: '13px', opacity: 0.9, marginTop: '4px' }}>
              {intro} <strong>{translateLabel(activeReview.title)}</strong>!
            </p>
          </div>

          <div style={{ padding: '20px', maxHeight: '50vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {questions.map((q, idx) => {
              const questionKey = getQuestionKey(q, idx);
              const questionLabel = getQuestionLabel(q, idx);
              const questionType = getQuestionType(q);

              if (questionType === 'rating' || questionType === 'stars' || questionType === 'star_rating') {
                return (
                  <div key={questionKey}>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#334155', marginBottom: '8px' }}>{questionLabel}</label>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      value={reviewAnswers[questionKey] || ''}
                      onChange={(e) => onAnswerChange(questionKey, e.target.value)}
                      style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', boxSizing: 'border-box' }}
                    />
                  </div>
                );
              }

              if (questionType === 'yes_no' || questionType === 'yes/no' || questionType === 'boolean' || questionType === 'yesno') {
                return (
                  <div key={questionKey}>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#334155', marginBottom: '8px' }}>{questionLabel}</label>
                    <select
                      value={reviewAnswers[questionKey] === true ? 'yes' : reviewAnswers[questionKey] === false ? 'no' : ''}
                      onChange={(e) => onAnswerChange(questionKey, e.target.value === 'yes' ? true : e.target.value === 'no' ? false : '')}
                      style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', boxSizing: 'border-box' }}
                    >
                      <option value="">{mt('selectAnOption')}</option>
                      <option value="yes">{mt('yes')}</option>
                      <option value="no">{mt('no')}</option>
                    </select>
                  </div>
                );
              }

              return (
                <div key={questionKey}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#334155', marginBottom: '8px' }}>{questionLabel}</label>
                  <textarea
                    rows={3}
                    placeholder={mt('shareYourExperience')}
                    value={reviewAnswers[questionKey] || ''}
                    onChange={(e) => onAnswerChange(questionKey, e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', boxSizing: 'border-box' }}
                  />
                </div>
              );
            })}

            {submitError ? (
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#fef2f2', color: '#b91c1c', fontSize: '13px', border: '1px solid #fecaca' }}>
                {submitError}
              </div>
            ) : null}
          </div>

          <div style={{ padding: '16px', background: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid #e2e8f0' }}>
            <button onClick={onSkip} disabled={isSubmitting} style={{ padding: '8px 16px', borderRadius: '99px', border: '1px solid #cbd5e1', background: 'white', color: '#475569', fontWeight: 600, cursor: 'pointer' }}>
              {mt('skip')}
            </button>
            <button onClick={onSubmit} disabled={isSubmitting} style={{ padding: '8px 24px', borderRadius: '99px', border: 'none', background: '#1E90FF', color: 'white', fontWeight: 600, cursor: 'pointer' }}>
              {isSubmitting ? mt('submitting') : mt('submitReview')}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const TripCalendar = ({ startDate, endDate, currentMonth, onMonthChange }) => {
    const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
    const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    const dayNames = getMyTripWeekdayLabels(localeLanguage);

    const prevMonth = () => onMonthChange(new Date(year, month - 1, 1));
    const nextMonth = () => onMonthChange(new Date(year, month + 1, 1));

    const getFormattedDate = (day) => {
      const d = new Date(year, month, day);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayStr = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${dayStr}`;
    };

    const isWithinTrip = (day) => {
      const normalizedStartDate = normalizeCalendarDateValue(startDate);
      const normalizedEndDate = normalizeCalendarDateValue(endDate);
      if (!normalizedStartDate || !normalizedEndDate) return false;
      const dateStr = getFormattedDate(day);
      return dateStr >= normalizedStartDate && dateStr <= normalizedEndDate;
    };

    const hasActivities = (day) => {
      const dateStr = getFormattedDate(day);
      return tasks.some((t) => t.scheduledDate === dateStr);
    };

    return (
      <div style={S.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
          <button type="button" style={{ ...S.btn, padding: '4px 8px' }} onClick={prevMonth}>&lt;</button>
          <h3 style={{ margin: 0, fontWeight: 700 }}>{formatTourismDate(currentMonth, localeLanguage, { month: 'long', year: 'numeric' })}</h3>
          <button type="button" style={{ ...S.btn, padding: '4px 8px' }} onClick={nextMonth}>&gt;</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5, textAlign: 'center' }}>
          {dayNames.map((d, index) => (
            <div key={`weekday-${index}`} style={{ fontSize: 11, fontWeight: 'bold', color: T.textMuted, paddingBottom: 5 }}>{d}</div>
          ))}

          {Array.from({ length: firstDay }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const active = isWithinTrip(day);
            const dateStr = getFormattedDate(day);
            const hasActivity = hasActivities(day);

            return (
              <div
                key={day}
                onClick={() => handleDateClick(dateStr)}
                style={{
                  height: 34,
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 6,
                  fontSize: 13,
                  cursor: 'pointer',
                  backgroundColor: hasActivity ? T.accentSoft : active ? T.surfaceStrong : 'transparent',
                  color: active ? T.accent : T.textSoft,
                  fontWeight: active ? 'bold' : 'normal',
                  border: hasActivity ? `1px solid ${T.accent}` : active ? `1px solid ${T.border}` : '1px solid transparent',
                  transition: 'all 0.2s',
                }}
              >
                {day}
                {hasActivity && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '4px',
                      width: '4px',
                      height: '4px',
                      borderRadius: '50%',
                      backgroundColor: T.accent,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 15, fontSize: 12, color: T.textMuted, textAlign: 'center', borderTop: `1px solid ${T.border}`, paddingTop: 10 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: T.accent }} /> {mt('activityScheduled')}
          </span>
        </div>
      </div>
    );
  };

  const handleReviewAnswerChange = (questionKey, value) => {
    setActivityReviewSubmitError("");
    setReviewAnswers((prev) => ({ ...prev, [questionKey]: value }));
  };

  const handleReviewClose = (reviewId) => {
    if (reviewId) {
      markActivityReviewDismissed(reviewId);
      setReviewQueue((prev) => prev.filter((item) => String(item.id) !== String(reviewId)));
    }
    setActiveReview(null);
    setReviewAnswers({});
    setActivityReviewSubmitError("");
  };

  const handleReviewSubmit = async () => {
    if (!activeReview) return;

    const questions = Array.isArray(activeReview?.questions)
      ? activeReview.questions
      : (() => {
          if (typeof activeReview?.questions !== 'string') return [];
          try {
            const parsed = JSON.parse(activeReview.questions);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        })();

    const getQuestionKey = (q, idx) => String(q?.id ?? q?.question_id ?? q?.key ?? q?.text ?? `q_${idx}`);
    const getQuestionLabel = (q, idx) => q?.text || q?.question || q?.label || mt('questionN', { count: idx + 1 });
    const getQuestionType = (q) => String(q?.type || 'long_text').trim().toLowerCase();

    const normalizedResponses = questions.map((q, idx) => {
      const questionKey = getQuestionKey(q, idx);
      return {
        key: questionKey,
        label: getQuestionLabel(q, idx),
        type: getQuestionType(q),
        value: reviewAnswers[questionKey] ?? '',
      };
    });

    const answerMap = Object.fromEntries(
      normalizedResponses
        .filter((item) => item.value !== '' && item.value !== null && item.value !== undefined)
        .map((item) => [item.key, item.value])
    );

    const textResponses = normalizedResponses
      .map((item) => (typeof item.value === 'string' ? item.value.trim() : ''))
      .filter(Boolean);

    const textSummary = normalizedResponses
      .filter((item) => item.value !== '' && item.value !== null && item.value !== undefined)
      .map((item) => `${item.label}: ${item.value}`)
      .join(' | ');

    const firstRating = normalizedResponses.find((item) => item.type === 'rating' || item.type === 'stars' || item.type === 'star_rating');
    const ratingValue = firstRating ? Number(firstRating.value) : null;
    const yesNoResponse = normalizedResponses.find((item) => item.type === 'yes_no' || item.type === 'yes/no' || item.type === 'boolean' || item.type === 'yesno')?.value;

    let reviewerName = mt('guest');
    let reviewerUserId = null;
    try {
      const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
      reviewerName = storedUser?.full_name || storedUser?.display_name || storedUser?.username || storedUser?.email || reviewerName;
      reviewerUserId = storedUser?.id || null;
    } catch {
      // noop
    }

    try {
      setIsSubmittingActivityReview(true);
      setActivityReviewSubmitError("");

      const payload = Object.fromEntries(
        Object.entries({
          activity_id: activeReview.id,
          entity_id: activeReview?._raw?.entity_id || undefined,
          reviewer_name: reviewerName,
          user_id: reviewerUserId || undefined,
          rating: Number.isFinite(ratingValue) ? ratingValue : undefined,
          review_text: textResponses[0] || textSummary || activeReview.title || mt('reviewSubmitted'),
          answers: answerMap,
          yesno_response: typeof yesNoResponse === 'boolean' ? yesNoResponse : undefined,
        }).filter(([, value]) => value !== undefined && value !== null && value !== '')
      );

      await axios.post(`${TOURIST_BASE}/reviews/activity`, payload, {
        withCredentials: true,
        headers: requestHeaders,
      });

      setSubmittedActivityReviewIds((prev) => {
        const nextId = String(activeReview.id);
        return prev.includes(nextId) ? prev : [...prev, nextId];
      });

      handleReviewClose(activeReview?.id);
    } catch (err) {
      console.error('Failed to submit activity review', err);
      const message = err?.response?.data?.error || err?.message || mt('couldNotSubmitActivityReview');
      setActivityReviewSubmitError(message);
    } finally {
      setIsSubmittingActivityReview(false);
    }
  };

  const handleReviewSkip = () => handleReviewClose(activeReview?.id);

  const handleStayReviewAnswerChange = (questionKey, value) => {
    setStayReviewSubmitError("");
    setStayReviewAnswers((prev) => ({ ...prev, [questionKey]: value }));
  };

  const handleStayReviewClose = (reviewId) => {
    if (reviewId) markStayReviewDismissed(reviewId);
    setStayReview(null);
    setStayReviewAnswers({});
    setStayReviewSubmitError("");
    setStayReviewSubmitted(false);
  };

  const handleStayReviewSubmit = async () => {
    if (!stayReview) return;

    const questions = Array.isArray(stayReview?.questions)
      ? stayReview.questions
      : (() => {
          if (typeof stayReview?.questions !== 'string') return [];
          try {
            const parsed = JSON.parse(stayReview.questions);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        })();

    const getQuestionKey = (q, idx) => String(q?.id ?? q?.question_id ?? q?.key ?? q?.text ?? `q_${idx}`);
    const getQuestionLabel = (q, idx) => q?.text || q?.question || q?.label || mt('questionN', { count: idx + 1 });
    const getQuestionType = (q) => String(q?.type || 'long_text').trim().toLowerCase();

    const normalizedResponses = questions.map((q, idx) => {
      const questionKey = getQuestionKey(q, idx);
      return {
        key: questionKey,
        label: getQuestionLabel(q, idx),
        type: getQuestionType(q),
        value: stayReviewAnswers[questionKey] ?? '',
      };
    });

    const textResponses = normalizedResponses
      .map((item) => (typeof item.value === 'string' ? item.value.trim() : ''))
      .filter(Boolean);

    const firstText = textResponses[0] || '';

    const detectRatingValue = (matcher) => {
      const match = normalizedResponses.find((item) => matcher(item));
      const num = Number(match?.value);
      return Number.isFinite(num) ? num : null;
    };

    const accommodationsRating =
      detectRatingValue((item) => {
        const key = String(item.key || '').toLowerCase();
        const label = String(item.label || '').toLowerCase();
        return key.includes('accommodation') || key.includes('stay_rating') || label.includes('accommodation') || label.includes('stay');
      }) ?? null;

    const activitiesRating =
      detectRatingValue((item) => {
        const key = String(item.key || '').toLowerCase();
        const label = String(item.label || '').toLowerCase();
        return key.includes('activities') || key.includes('activity') || label.includes('activities') || label.includes('activity');
      }) ?? null;

    const countryOverallRating =
      detectRatingValue((item) => {
        const key = String(item.key || '').toLowerCase();
        const label = String(item.label || '').toLowerCase();
        return key.includes('country') || key.includes('overall') || label.includes('country') || label.includes('overall');
      }) ?? null;

    const notesValue = (() => {
      const direct = normalizedResponses.find((item) => {
        const key = String(item.key || '').toLowerCase();
        const label = String(item.label || '').toLowerCase();
        return key === 'notes' || label === 'notes' || label.includes('how was your stay');
      });
      if (typeof direct?.value === 'string' && direct.value.trim()) return direct.value.trim();
      return firstText || '';
    })();

    let reviewerName = mt('guest');
    let reviewerUserId = null;
    try {
      const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
      reviewerName = storedUser?.full_name || storedUser?.display_name || storedUser?.username || storedUser?.email || reviewerName;
      reviewerUserId = storedUser?.id || null;
    } catch {
      // noop
    }

    setIsSubmittingStayReview(true);
    setStayReviewSubmitError("");
    let surveyWasSaved = stayReviewSubmitted;

    try {
      const resolvedEntityId = stayReview?.entity_id || accommodationState?.entity_id || undefined;
      const stayListingId = stayReview?.stay_listing_id || accommodationState?.stay_listing_id || undefined;

      if (!resolvedEntityId && !stayListingId) {
        setStayReviewSubmitError(mt('accommodationProviderCouldNotBeIdentified'));
        setIsSubmittingStayReview(false);
        return;
      }

      const rating = accommodationsRating ?? null;
      const safeOnboardingId =
        (isUuid(stayReview?.onboarding_id) && stayReview?.onboarding_id) ||
        (isUuid(onboardingId) && onboardingId) ||
        undefined;

      const payload = Object.fromEntries(
        Object.entries({
          entity_id: resolvedEntityId,
          stay_listing_id: stayListingId,
          onboarding_id: safeOnboardingId,
          reviewer_name: reviewerName,
          user_id: reviewerUserId || undefined,
          rating: Number.isFinite(rating) ? rating : undefined,
          review_text: notesValue || stayReview.title || mt('reviewSubmitted'),
          accommodations_rating: Number.isFinite(accommodationsRating) ? accommodationsRating : undefined,
          activities_rating: Number.isFinite(activitiesRating) ? activitiesRating : undefined,
          country_overall_rating: Number.isFinite(countryOverallRating) ? countryOverallRating : undefined,
          notes: notesValue || undefined,
          "How was your stay?": notesValue || undefined,
        }).filter(([, value]) => value !== undefined && value !== null && value !== '')
      );

      if (!stayReviewSubmitted) {
        await axios.post(`${TOURIST_BASE}/reviews/accommodation`, payload, {
          withCredentials: true,
          headers: requestHeaders,
        });
        setStayReviewSubmitted(true);
        surveyWasSaved = true;
      }

      await completeTripAndRestartOnboarding();
    } catch (err) {
      const message =
        err?.response?.data?.error ||
        err?.message ||
        (surveyWasSaved
          ? "Your survey was saved, but we couldn't reset the trip yet. Please try again."
          : mt('couldNotSubmitAccommodationReview'));
      console.error('Failed to submit accommodation review', err);
      setStayReviewSubmitError(message);
    } finally {
      setIsSubmittingStayReview(false);
    }
  };

  const handleStayReviewSkip = async () => {
    setIsSubmittingStayReview(true);
    setStayReviewSubmitError("");

    try {
      await completeTripAndRestartOnboarding();
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Couldn't reset this trip yet. Please try again.";
      console.error('Failed to reset completed trip', err);
      setStayReviewSubmitError(message);
    } finally {
      setIsSubmittingStayReview(false);
    }
  };

  const AccommodationSection = () => (
    <div style={S.card}>
      <h2 style={S.h2}>{stayTitle}</h2>
      <div style={S.muted}>{mt('whereYoureStaying')}</div>
      <div style={{ marginTop: 10, border: `1px solid ${T.border}`, borderRadius: 14, background: T.surface, padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ fontWeight: 1000, fontSize: 14 }}>{translateLabel(accommodation.name)}</div>
          <span style={S.pill}>{statusLabel(accommodationStatus)}</span>
        </div>
        <div style={{ marginTop: 6, fontSize: 13, color: T.text }}>{translateLabel(accommodation.sub)}</div>
      </div>
    </div>
  );

  const showMyTripSkeleton =
    !accessResolved ||
    (tripLoading &&
      !tripId &&
      !onboardingId &&
      String(accommodationState?.name || "").trim() === "Loading...");
  const showEmptyTripState = !showMyTripSkeleton && !hasActiveTrip;
  const showAllTripComponents = voiceView === "all";
  const showTripProgress = showAllTripComponents || voiceView === "trip-progress";
  const showTripBudget = showAllTripComponents || voiceView === "trip-budget";
  const showTripSpending = showAllTripComponents || voiceView === "trip-spending";
  const showTripCalendar = showAllTripComponents || voiceView === "trip-calendar";
  const showTripAccommodation = showAllTripComponents || voiceView === "trip-accommodation";
  const showTripActivities = showAllTripComponents || voiceView === "trip-activities";
  const showTripDownload = showAllTripComponents || voiceView === "trip-download";

  return (
    <>
      {showMyTripSkeleton ? (
        <TourismMyTripSkeleton S={S} />
      ) : showEmptyTripState ? (
        <div style={S.card}>
          <h2 style={S.h2}>No active trip yet</h2>
          <div style={S.muted}>Start a new onboarding in the tourism chat to build your next trip.</div>
          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              style={S.btnPrimary}
              onClick={() => navigate("/chat")}
            >
              Start New Onboarding
            </button>
          </div>
        </div>
      ) : (
        <>
      {showTripCalendar && <DayDetailsModal />}
      {showAllTripComponents && <ActivityReviewModal
        activeReview={activeReview}
        reviewAnswers={reviewAnswers}
        isSubmitting={isSubmittingActivityReview}
        submitError={activityReviewSubmitError}
        onAnswerChange={handleReviewAnswerChange}
        onSubmit={handleReviewSubmit}
        onSkip={handleReviewSkip}
      />}
      {showAllTripComponents && <ActivityReviewModal
        activeReview={stayReview}
        reviewAnswers={stayReviewAnswers}
        isSubmitting={isSubmittingStayReview}
        submitError={stayReviewSubmitError}
        onAnswerChange={handleStayReviewAnswerChange}
        onSubmit={handleStayReviewSubmit}
        onSkip={handleStayReviewSkip}
        heading={mt('tripSurvey')}
        intro={mt('rateAccommodationsActivitiesCountryOverallFor')}
      />}

      {showTripDownload && <div style={S.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 style={S.h2}>{pageTitle}</h2>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              style={S.btnPrimary}
              onClick={() =>
                buildTripReportPdf({
                  tasks,
                  tripDates,
                  travelerType,
                  pageTitle,
                  tripProgress,
                  accommodationStatus,
                  accommodation,
                  budget,
                  budgetStatus,
                  kanbanColumns,
                }).save(`isleai_${pageTitle.toLowerCase().replace(/\s+/g, '_')}_report.pdf`)
              }
            >
              {mt('downloadOfflineVersion')}
            </button>
          </div>
        </div>
      </div>}

      {(showTripProgress || showTripBudget || showTripSpending) && <ProgressTab
        S={S}
        tripProgress={tripProgress}
        budget={budget}
        budgetStatus={budgetStatus}
        progressTitle={progressTitle}
        travelerType={travelerType}
        spendingEntries={spendingEntries}
        view={showAllTripComponents ? "all" : showTripProgress ? "progress" : showTripBudget ? "budget" : "tally"}
      />}
      {showTripCalendar && <TripCalendar
        startDate={tripDates.start}
        endDate={tripDates.end}
        currentMonth={calendarMonth}
        onMonthChange={setCalendarMonth}
      />}
      {showTripAccommodation && <AccommodationSection />}

      {showTripActivities && <div style={S.card}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <h2 style={{ ...S.h2, margin: 0 }}>{mt('tasks')}</h2>
          <span style={S.pill}>{mt('kanbanBoard')}</span>
        </div>
      </div>}

      {showTripActivities && <div style={S.kanban}>
        {kanbanColumns.map((col) => (
          <div key={col} style={S.col}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ fontWeight: 900 }}>{columnLabel(col)}</div>
              <span style={S.pill}>{tasks.filter((t) => t.column === col).length}</span>
            </div>

            {tasks
              .filter((t) => t.column === col)
              .map((t) => (
                <div
                  key={t.id}
                  style={{
                    ...S.task,
                    borderLeft: t.isSharedActivity
                      ? '4px solid #3b82f6'
                      : t.isBooking
                        ? '4px solid #9333ea'
                        : t.isTip
                          ? '4px solid #f59e0b'
                          : S.task?.borderLeft || '4px solid transparent',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ fontWeight: 900 }}>{t.title}</div>
                    {!t.isTip && (
                      <span style={{ ...S.pill, background: t.priority === 'Must-Do' ? '#fecaca' : '#e5e7eb', color: t.priority === 'Must-Do' ? '#991b1b' : 'inherit' }}>
                        {priorityLabel(t.priority)}
                      </span>
                    )}
                  </div>

                  <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {t.isBooking && <span style={{ ...S.pill, background: '#f3e8ff', color: '#6b21a8' }}>{mt('booking')}</span>}
                    {t.isSharedActivity && <span style={{ ...S.pill, background: '#eff6ff', color: '#1d4ed8', fontWeight: 'bold' }}>{mt('shared')}</span>}
                    {t.isTip && (
                      <span style={{ ...S.pill, background: '#fef3c7', color: '#d97706', fontWeight: 'bold' }}>
                        <i className="fa-solid fa-wand-magic-sparkles" style={{ marginRight: '4px' }} /> {mt('tip')}
                      </span>
                    )}
                    {t.cost > 0 && <span style={{ ...S.pill, background: '#dcfce7', color: '#166534' }}>${t.cost}</span>}
                    {t.timeboxMins > 0 && <span style={S.pill}>{mt('minutesShort', { count: t.timeboxMins })}</span>}
                    {t.isTip && t._raw?.operating_hours && <span style={{ ...S.pill, fontSize: 10, background: '#e0e7ff', color: '#4338ca' }}>{t._translations?.operating_hours || translateLabel(t._raw.operating_hours)}</span>}
                    {t._raw?.location_name && <span style={{ ...S.pill, fontSize: 10, background: '#eef2ff', color: '#4338ca' }}>{t._translations?.location || translateLabel(t._raw.location_name)}</span>}
                    {t._raw?.meeting_point_text && <span style={{ ...S.pill, fontSize: 10, background: '#f8fafc', color: '#334155' }}>{t._translations?.meeting_point_text || translateLabel(t._raw.meeting_point_text)}</span>}
                    {t.scheduledDate && <span style={{ ...S.pill, fontSize: 10, background: '#ecf9ff', color: '#0284c7' }}>{t.scheduledDate}</span>}
                    {t.scheduledTime && <span style={{ ...S.pill, fontSize: 10, background: '#fef9c3', color: '#92400e' }}>{t.scheduledTime}</span>}
                  </div>

                  <div style={{ marginTop: 10 }}>
                    <select value={t.column} onChange={(e) => moveTask(t.id, e.target.value)} style={S.select}>
                      {kanbanColumns.map((c) => (
                        <option key={c} value={c} disabled={c === t.column}>
                          {mt('moveTo')}: {columnLabel(c)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
          </div>
        ))}
      </div>}

      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scale-up { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
      `}</style>
        </>
      )}
    </>
  );
}
