export const TOURISM_TRIP_RESET_EVENT = "tourism:trip-reset";
const TOURISM_TIME_ZONE = "America/Barbados";

export const createEmptyTourismOnboardingData = () => ({
  budget: "",
  startDate: "",
  endDate: "",
  wantReminder: false,
  stayOption: "",
  stayListingId: null,
  interests: [],
  wantBucket: false,
  selectedActivities: [],
});

const formatDateToYmdInTimeZone = (date, timeZone = TOURISM_TIME_ZONE) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return year && month && day ? `${year}-${month}-${day}` : null;
};

export const normalizeTourismTripEndDate = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return null;

  const isoDateMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateMatch) {
    return `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}`;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return formatDateToYmdInTimeZone(parsed);
};

export const hasTourismTripEnded = (value, now = new Date()) => {
  const endDateYmd = normalizeTourismTripEndDate(value);
  const todayYmd = formatDateToYmdInTimeZone(now);
  if (!endDateYmd || !todayYmd) return false;
  return endDateYmd <= todayYmd;
};

const TOURISM_TRIP_STORAGE_KEYS = [
  "tourism_onboarding_id",
  "mytrip_dismissed_stay_review_keys",
  "mytrip_dismissed_activity_review_ids",
];

export const clearTourismTripClientState = ({ broadcast = true } = {}) => {
  if (typeof window === "undefined") return;

  try {
    TOURISM_TRIP_STORAGE_KEYS.forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {
    // Ignore storage access issues so the reset flow can continue.
  }

  if (broadcast) {
    window.dispatchEvent(new CustomEvent(TOURISM_TRIP_RESET_EVENT));
  }
};
