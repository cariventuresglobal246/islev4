// src/AccommodationProvider.jsx
import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { normalizeEntityLanguage, translateRows, translateText, translateUiCopy } from "./entityI18nHelpers.js";
import { BarChart3, BedDouble, BookOpenCheck, CalendarDays, Camera, CircleDollarSign, ClipboardList, Home, MapPin, MessageSquareQuote, ScrollText, ShieldCheck, Sparkles, Star, Wifi } from "lucide-react";

const T = {
  surface: "var(--theme-surface)",
  surfaceStrong: "var(--theme-surface-strong)",
  text: "var(--theme-text)",
  textMuted: "var(--theme-text-muted)",
  border: "var(--theme-border)",
  accent: "var(--theme-accent)",
  accentSoft: "var(--theme-accent-soft)",
  shadow: "var(--theme-shadow)",
};

const HOTEL_PROVIDER_TYPE = "hotel";
const REALTOR_PROVIDER_TYPE = "realtor";
const HOTEL_LISTING_TYPE = "Hotel Room";
const REALTOR_LISTING_TYPES = ["Short Term Booking", "Property for Sale", "Land for Sale"];
const HOTEL_ROOM_TYPE_OPTIONS = ["Standard Room", "Deluxe Room", "Suite", "Family Room", "Accessible Room"];
const REVIEW_ANSWER_TYPE_OPTIONS = [
  { value: "yes_no", label: "Yes / No" },
  { value: "short_answer", label: "Short Answer" },
  { value: "rating", label: "Rating (1-5)" },
];
const REALTOR_ROOM_TYPE_OPTIONS = {
  "Short Term Booking": ["Apartment", "House", "Villa", "Guesthouse", "Condo"],
  "Property for Sale": ["Apartment", "House", "Villa", "Townhouse", "Condo", "Commercial"],
  "Land for Sale": ["Residential Lot", "Commercial Lot", "Agricultural Land", "Development Parcel"],
};

const normalizeChoice = (value) => String(value || "").trim().toLowerCase();
const AI_REFRESH_TABS = new Set(["Analytics", "Advice (AI)"]);
const ACCOMMODATION_UI = {
  bookings: "Bookings",
  liveDataFromDb: "Live data from DB.",
  confirmed: "Confirmed",
  pending: "Pending",
  actions: "Actions",
  confirmBooking: "Confirm Booking",
  confirming: "Confirming...",
  addRoom: "Add Room",
  addNewListing: "Add New Listing",
  yourRooms: "Your Rooms",
  yourListings: "Your Listings",
  basicDetails: "Basic Details",
  location: "Location",
  amenities: "Amenities",
  pricing: "Pricing",
  photos: "Photos",
  calendar: "Calendar",
  reviews: "Reviews",
  customReviewFormBuilder: "Custom Review Form Builder",
  analytics: "Analytics",
  aiAdvice: "AI Advice",
  basicDetailsDescription: "Description",
  descriptionPlaceholder: "Tell guests what makes your place unique...",
  roomTitle: "Room Title",
  listingTitle: "Listing Title",
  propertyType: "Property Type",
  listingType: "Listing Type",
  roomType: "Room Type",
  landType: "Land Type",
  propertyStyle: "Property Style",
  houseStyleOptional: "House Style (Optional)",
  houseStylePlaceholder: "e.g. Modern, Colonial",
  realtorMode: "Realtor Mode",
  realtorModeDescription:
    "Create short-term stay listings, property-for-sale listings, or land-for-sale listings. Sale listings stay out of traveler stay selection and booking flows.",
  whatsappContact: "WhatsApp Contact",
  country: "Country",
  city: "City",
  neighborhood: "Neighborhood",
  addressHiddenPreBooking: "Address (Hidden pre-booking)",
  parking: "Parking",
  googleMapsLink: "Google Maps Link (Share Link or Embed URL)",
  googleMapsPlaceholder: "e.g. https://maps.app.goo.gl/...",
  googleMapsHint: "Go to Google Maps -> Share -> Copy Link",
  capacityLayout: "Capacity & Layout",
  maxGuests: "Max Guests",
  bedrooms: "Bedrooms",
  beds: "Beds",
  bathrooms: "Bathrooms",
  houseRules: "House Rules",
  checkInTime: "Check-in Time",
  checkOutTime: "Check-out Time",
  smokingAllowed: "Smoking Allowed",
  petsAllowed: "Pets Allowed",
  eventsAllowed: "Events Allowed",
  nightlyRate: "Nightly Rate",
  askingPrice: "Asking Price",
  bookingConfirmation: "Booking Confirmation",
  autoConfirmWhenAvailable: "Auto Confirm When Available",
  autoConfirmHelp:
    "Turn this on to auto-confirm bookings when the calendar is free. Turn it off to review requests manually in Bookings.",
  cleaningFee: "Cleaning Fee",
  currency: "Currency",
  coverPhotoUrl: "Cover Photo URL",
  galleryPhotoUrls: "Gallery Photo URLs (comma or new line separated)",
  publishRoom: "Publish Room",
  publishListing: "Publish Listing",
  table: "Table",
  month: "Month",
  year: "Year",
  all: "All",
  potentialGuests: "Potential Guests",
  potentialGuestsShort: "Potential",
  currentUpcomingGuests: "Current/Upcoming Guests",
  currentUpcomingGuestsShort: "Current",
  bucket: "Bucket",
  guest: "Guest",
  type: "Type",
  range: "Range",
  status: "Status",
  accommodation: "Accommodation",
  checkIn: "Check In",
  checkOut: "Check Out",
  title: "Title",
  price: "Price",
  active: "Active",
  inactive: "Inactive",
  untitled: "Untitled",
  propertySpecs: "Property Specs",
  saleDetails: "Sale Details",
  landDetails: "Land Details",
  propertySizeSqm: "Property Size (sqm)",
  lotSizeSqm: "Lot Size (sqm)",
  floorLevel: "Floor Level",
  yearBuilt: "Year Built",
  propertyCondition: "Property Condition",
  hoaFee: "HOA / Maintenance Fee",
  zoningType: "Zoning Type",
  roadAccess: "Road Access",
  utilitiesSummary: "Utilities / Site Notes",
  utilitiesPlaceholder: "Power, water, sewer, internet, setbacks, easements...",
  reviewBuilderDescription: "Build a custom feedback form to send to your guests after their stay.",
  questionText: "Question Text",
  questionPlaceholder: "e.g., Was the Wi-Fi speed sufficient?",
  answerType: "Answer Type",
  add: "+ Add",
  remove: "Remove",
  noCustomQuestions: "No custom questions added yet.",
  shareLink: "Share Link",
  saveFormTemplate: "Save Form Template",
  occupancyHint: "Occupancy Hint",
  avgRating: "Avg rating",
  topListing: "Top Listing",
  refreshingAiAdvice: "Refreshing AI advice from your analytics...",
  generatingFreshInsight: "Generating fresh insight from your analytics...",
  noData: "No Data",
  notApplicable: "N/A",
  dash: "-",
  yes: "Yes",
  no: "No",
  perNight: "/night",
  photoSingular: "photo",
  photoPlural: "photos",
  prevMonth: "Prev Month",
  nextMonth: "Next Month",
  prevYear: "Prev Year",
  nextYear: "Next Year",
  yearCalendar: "Calendar",
  showingAllMonths: "Showing all 12 months for",
  more: "more",
  roomAddedSuccess: "Room Added Successfully!",
  listingPublishedSuccess: "Listing Published Successfully!",
  enterTitleAndPrice: "Please enter at least a title and a price.",
  addQuestionBeforeSaving: "Please add at least one question before saving.",
  reviewTemplateSaved: "Review form template saved! You can now share your link with guests.",
  reviewTemplateFailed: "Failed to save the form. Please check your console.",
  reviewTemplateError: "An error occurred while saving.",
  aiInsightsError: "Unable to refresh AI insights from your analytics right now.",
  bookingColumns: [
    { key: "guest", label: "Guest" },
    { key: "type", label: "Type" },
    { key: "checkIn", label: "Check In" },
    { key: "checkOut", label: "Check Out" },
    { key: "status", label: "Status" },
    { key: "accommodation", label: "Accommodation" },
  ],
  listingColumns: [
    { key: "title", label: "Title" },
    { key: "property_type", label: "Property Type" },
    { key: "room_type", label: "Room Type" },
    { key: "price", label: "Price" },
    { key: "photos", label: "Photos" },
    { key: "active", label: "Active" },
  ],
  calendarColumns: [
    { key: "bucket", label: "Bucket" },
    { key: "guest", label: "Guest" },
    { key: "range", label: "Range" },
    { key: "status", label: "Status" },
    { key: "accommodation", label: "Accommodation" },
  ],
  reviewAnswerTypes: [
    { value: "yes_no", label: "Yes / No" },
    { value: "short_answer", label: "Short Answer" },
    { value: "rating", label: "Rating (1-5)" },
  ],
  monthNames: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  weekdayNames: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  optionLabels: {
    "Hotel Room": "Hotel Room",
    "Short Term Booking": "Short Term Booking",
    "Property for Sale": "Property for Sale",
    "Land for Sale": "Land for Sale",
    "Standard Room": "Standard Room",
    "Deluxe Room": "Deluxe Room",
    "Suite": "Suite",
    "Family Room": "Family Room",
    "Accessible Room": "Accessible Room",
    "Entire Place": "Entire Place",
    "Private Room": "Private Room",
    "Shared Room": "Shared Room",
    Apartment: "Apartment",
    House: "House",
    Villa: "Villa",
    Guesthouse: "Guesthouse",
    Condo: "Condo",
    Townhouse: "Townhouse",
    Commercial: "Commercial",
    "Residential Lot": "Residential Lot",
    "Commercial Lot": "Commercial Lot",
    "Agricultural Land": "Agricultural Land",
    "Development Parcel": "Development Parcel",
    "Move-in Ready": "Move-in Ready",
    "Good": "Good",
    "Needs Renovation": "Needs Renovation",
    "Shell/Core": "Shell/Core",
    Residential: "Residential",
    "Mixed Use": "Mixed Use",
    Tourism: "Tourism",
    Agricultural: "Agricultural",
    "Paved Road": "Paved Road",
    "Unpaved Road": "Unpaved Road",
    "Private Access": "Private Access",
    "No Direct Road Access": "No Direct Road Access",
    "Free Parking": "Free Parking",
    "Paid Parking": "Paid Parking",
    "Street Parking": "Street Parking",
    "No Parking": "No Parking",
  },
  amenityLabels: {
    wifi: "Wi-Fi",
    ac: "A/C",
    kitchen: "Kitchen",
    tv: "TV",
    pool: "Pool",
    washer: "Washer",
    firstAid: "First Aid",
    smokeDetector: "Smoke Detector",
  },
};

const getAverageRating = (rows, ratingKeys) => {
  const values = rows
    .map((row) => {
      for (const key of ratingKeys) {
        const numeric = Number(row?.[key]);
        if (Number.isFinite(numeric) && numeric > 0) return numeric;
      }
      return null;
    })
    .filter((value) => value !== null);

  if (values.length === 0) return null;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1));
};

const getMostFrequentLabel = (labels, fallback = "N/A") => {
  const counts = new Map();

  labels
    .map((label) => String(label || "").trim())
    .filter(Boolean)
    .forEach((label) => counts.set(label, (counts.get(label) || 0) + 1));

  if (counts.size === 0) return fallback;

  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
};

const getBookingStatusKey = (status, confirmed) => {
  const normalizedStatus = normalizeChoice(status);
  if (!normalizedStatus) return confirmed === false ? "pending" : "confirmed";
  if (normalizedStatus.includes("declin") || normalizedStatus.includes("cancel")) return "closed";
  if (normalizedStatus.includes("pend")) return "pending";
  if (normalizedStatus.includes("confirm")) return "confirmed";
  return confirmed === false ? "pending" : "confirmed";
};

const getBookingStatusLabel = (statusKey, rawStatus, ui = ACCOMMODATION_UI) => {
  if (statusKey === "pending") return ui.pending;
  if (statusKey === "confirmed") return ui.confirmed;
  return String(rawStatus || "").trim() || ui.notApplicable;
};

const formatPhotoCount = (count, ui = ACCOMMODATION_UI) =>
  `${count} ${count === 1 ? ui.photoSingular : ui.photoPlural}`;

const normalizeAiRows = (rows, fallbackPrefix) =>
  Array.isArray(rows)
    ? rows
        .map((row, index) => {
          const title = String(row?.title || `${fallbackPrefix} ${index + 1}`).trim();
          const text = String(row?.text || row?.body || "").trim();
          if (!text) return null;
          return { id: row?.id || `${fallbackPrefix.toLowerCase().replace(/\s+/g, "-")}-${index + 1}`, title, text };
        })
        .filter(Boolean)
    : [];

const getReviewAnswerTypeLabel = (type, ui) => {
  const normalizedType = normalizeChoice(type);
  return (ui?.reviewAnswerTypes || REVIEW_ANSWER_TYPE_OPTIONS).find((option) => option.value === normalizedType)?.label || ui?.reviewAnswerTypes?.[1]?.label || "Short Answer";
};

const getAccommodationProviderMode = (user) => {
  const providerType = normalizeChoice(
    user?.accommodation_provider_type ||
      user?.provider_type ||
      user?.accommodation_type
  );

  if (
    providerType === REALTOR_PROVIDER_TYPE ||
    providerType === "short term rentals" ||
    providerType === "long term rentals" ||
    providerType === "for sale"
  ) {
    return REALTOR_PROVIDER_TYPE;
  }

  return HOTEL_PROVIDER_TYPE;
};

const getRoomTypeOptions = (providerMode, listingType) => {
  if (providerMode === HOTEL_PROVIDER_TYPE) return HOTEL_ROOM_TYPE_OPTIONS;
  return REALTOR_ROOM_TYPE_OPTIONS[listingType] || REALTOR_ROOM_TYPE_OPTIONS["Short Term Booking"];
};

const toNullableInteger = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const numeric = Number(text);
  return Number.isFinite(numeric) ? Math.trunc(numeric) : null;
};

const toNullableNumeric = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const numeric = Number(text.replace(/[^\d.-]/g, ""));
  return Number.isFinite(numeric) ? numeric : null;
};

const toNullableText = (value) => {
  const text = String(value ?? "").trim();
  return text ? text : null;
};

const getDefaultAccommodationDraft = (providerMode) => {
  const propertyType =
    providerMode === HOTEL_PROVIDER_TYPE ? HOTEL_LISTING_TYPE : REALTOR_LISTING_TYPES[0];

  return {
    title: "",
    propertyType,
    roomType: getRoomTypeOptions(providerMode, propertyType)[0],
    description: "",
    neighborhoodOverview: "",
    style: "",
    country: "",
    city: "",
    neighborhood: "",
    address: "",
    parking: "Free Parking",
    mapUrl: "",
    maxGuests: 2,
    bedrooms: 1,
    beds: 1,
    bathrooms: 1,
    wifi: false,
    ac: false,
    kitchen: false,
    tv: false,
    pool: false,
    washer: false,
    firstAid: false,
    smokeDetector: false,
    checkInTime: "15:00",
    checkOutTime: "11:00",
    instantBook: true,
    smoking: false,
    pets: false,
    events: false,
    price: "",
    cleaningFee: "",
    currency: "USD",
    minStay: 1,
    cancellation: "Flexible",
    sizeSqm: "",
    floorLevel: "",
    yearBuilt: "",
    propertyCondition: "Good",
    hoaFee: "",
    zoningType: "Residential",
    roadAccess: "Paved Road",
    utilitiesSummary: "",
    coverPhoto: "",
    whatsappContact: "",
    galleryPhotos: "",
  };
};

const ACCOMMODATION_BOOKINGS_PROVIDER_ENDPOINT = "/accommodationprovider_bookings/provider";

export default function AccommodationProvider({ fetchAPI, user, activeTab, S, entityLanguage }) {
  const { i18n } = useTranslation();
  const normalizedLanguage = useMemo(
    () => normalizeEntityLanguage(entityLanguage || i18n.resolvedLanguage || i18n.language),
    [entityLanguage, i18n.language, i18n.resolvedLanguage]
  );
  const entityId = user?.entityProfileId || user?.entity_id || user?.id || null;
  const providerMode = useMemo(() => getAccommodationProviderMode(user), [user]);
  const isHotelProvider = providerMode === HOTEL_PROVIDER_TYPE;
  const isRealtorProvider = providerMode === REALTOR_PROVIDER_TYPE;
  const [ui, setUi] = useState(ACCOMMODATION_UI);
  const [confirmingBookingId, setConfirmingBookingId] = useState(null);
  
  // --- STATE ---
  const [bookings, setBookings] = useState([]);
  const [accommodations, setAccommodations] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [advice, setAdvice] = useState([]);
  const [aiInsightsLoading, setAiInsightsLoading] = useState(false);
  const [aiInsightsError, setAiInsightsError] = useState("");
  const latestAiInsightsSignatureRef = useRef("");

  // --- REVIEW FORM BUILDER STATE ---
  const [reviewQuestions, setReviewQuestions] = useState([]);
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newQuestionType, setNewQuestionType] = useState("yes_no");

  // --- FORM STATE ---
  const [newAcc, setNewAcc] = useState(() => getDefaultAccommodationDraft(providerMode));

  // --- CALENDAR STATE (Flattened Primitives) ---
  const [calendarFilter, setCalendarFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table");
  const [calendarLayout, setCalendarLayout] = useState("month");
  
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());

  useEffect(() => {
    let cancelled = false;

    const loadUi = async () => {
      const nextUi = await translateUiCopy(ACCOMMODATION_UI, normalizedLanguage, { localOnly: true });
      if (!cancelled) setUi(nextUi);
    };

    loadUi();
    return () => {
      cancelled = true;
    };
  }, [normalizedLanguage]);

  const localizeBookings = useCallback(
    async (rows) => {
      const translatedBookings = await translateRows(rows, normalizedLanguage, {
        fields: ["accommodation_name"],
        localOnly: true,
      });

      return Promise.all(
        translatedBookings.map(async (booking) => {
          const rawStatus = String(booking?.status || "").trim();
          if (!rawStatus) return booking;
          return {
            ...booking,
            status_label: await translateText(rawStatus, normalizedLanguage, { localOnly: true }),
          };
        })
      );
    },
    [normalizedLanguage]
  );

  useEffect(() => {
    setNewAcc((prev) => {
      const propertyType =
        providerMode === HOTEL_PROVIDER_TYPE
          ? HOTEL_LISTING_TYPE
          : REALTOR_LISTING_TYPES.includes(prev.propertyType)
            ? prev.propertyType
            : REALTOR_LISTING_TYPES[0];
      const roomTypeOptions = getRoomTypeOptions(providerMode, propertyType);
      const roomType = roomTypeOptions.includes(prev.roomType) ? prev.roomType : roomTypeOptions[0];

      if (prev.propertyType === propertyType && prev.roomType === roomType) return prev;
      return { ...prev, propertyType, roomType };
    });
  }, [providerMode]);

  // --- LOAD DATA ---
  useEffect(() => {
    const load = async () => {
      if (!user) return;
      const [bk, acc, rev, adv] = await Promise.all([
        fetchAPI(ACCOMMODATION_BOOKINGS_PROVIDER_ENDPOINT),
        fetchAPI("/accommodationprovider_listings"),
        fetchAPI("/accommodationprovider_reviews"),
        fetchAPI("/entity_ai_advice?category=accommodation"),
      ]);

      if (bk) {
        setBookings(await localizeBookings(bk));
      }

        if (acc) {
          const translatedAccommodations = await translateRows(acc, normalizedLanguage, {
            fields: [
              "title", "description", "neighborhood_overview", "house_style",
              "city", "neighborhood", "address", "parking", "cancellation", "country", "state_province",
              "property_condition", "zoning_type", "road_access", "utilities_summary"
            ],
            localOnly: true,
          });
          setAccommodations(translatedAccommodations);
        }

      if (rev) {
        const translatedReviews = await translateRows(rev, normalizedLanguage, {
          fields: ["review_title", "review_text", "question", "question_text", "template_name", "response"],
          localOnly: true,
        });
        setReviews(translatedReviews);
      }

      if (adv) {
        const translatedAdvice = await translateRows(adv, normalizedLanguage, {
          fields: ["title", "text", "body"],
          localOnly: true,
        });
        setAdvice(normalizeAiRows(translatedAdvice, "Advice"));
      }
    };
    load();
  }, [fetchAPI, localizeBookings, normalizedLanguage, user]);

  useEffect(() => {
    latestAiInsightsSignatureRef.current = "";
    setAiInsightsError("");
  }, [entityId]);

  const accommodationById = useMemo(() => {
    const map = new Map();
    accommodations.forEach((a) => {
      if (a?.id) map.set(a.id, a);
    });
    return map;
  }, [accommodations]);

  const bookingRows = useMemo(() => {
    return bookings.map((b) => {
      const listing =
        accommodationById.get(b.listing_id) ||
        accommodationById.get(b.accommodation_id) ||
        accommodationById.get(b.listingId) ||
        null;

      const normalizeDate = (v) => {
        const s = String(v || "");
        return s.length >= 10 ? s.slice(0, 10) : s;
      };

      const checkIn = normalizeDate(b.check_in || b.check_in_date || b.start_date || "");
      const checkOut = normalizeDate(b.check_out || b.check_out_date || b.end_date || "");
      const rawStatus = String(b.status || "").trim();
      const statusKey = getBookingStatusKey(rawStatus, b.confirmed);
      const rawType = b.booking_type || b.type || "";

      return {
        id: b.id,
        guest: b.guest_name || b.guest || ui.guest,
        type: ui.optionLabels?.[rawType] || rawType || ui.type,
        checkIn,
        checkOut,
        status: getBookingStatusLabel(statusKey, b.status_label || rawStatus, ui),
        statusKey,
        accommodation: b.accommodation_name || listing?.title || ui.accommodation,
        check_in: checkIn,
        check_out: checkOut,
      };
    });
  }, [accommodationById, bookings, ui]);

  // --- DERIVED STATE ---
  const analytics = useMemo(() => {
    const confirmed = bookingRows.filter((b) => b.statusKey === "confirmed").length;
    const pending = bookingRows.filter((b) => b.statusKey === "pending").length;
    const avgRating = getAverageRating(reviews, ["accommodations_rating", "rating"]);
    const topListing = getMostFrequentLabel(
      bookingRows.map((booking) => booking.accommodation),
      accommodations[0]?.title || "N/A"
    );

    return {
      confirmed,
      pending,
      occupancyHint: Math.min(98, 55 + confirmed * 9),
      avgRating,
      topListing,
    };
  }, [bookingRows, accommodations, reviews]);

  const analyticsPayload = useMemo(
    () => ({
      ...analytics,
      totalBookings: bookingRows.length,
      totalListings: accommodations.length,
      totalReviews: reviews.length,
    }),
    [analytics, bookingRows.length, accommodations.length, reviews.length]
  );

  const calendarRows = useMemo(() => {
    const rows = bookingRows
      .filter((b) => !!b.checkIn && !!b.checkOut && b.statusKey !== "closed")
      .map((b) => ({
        id: b.id,
        guest: b.guest,
        range: `${b.checkIn} -> ${b.checkOut}`,
        check_in: b.checkIn,
        check_out: b.checkOut,
        status: b.status,
        statusKey: b.statusKey,
        bucket: b.statusKey === "pending" ? ui.potentialGuests : ui.currentUpcomingGuests,
        accommodation: b.accommodation || ui.accommodation,
      }));
    if (calendarFilter === "Potential Guests") return rows.filter((r) => r.bucket === ui.potentialGuests);
    if (calendarFilter === "Current/Upcoming Guests") return rows.filter((r) => r.bucket === ui.currentUpcomingGuests);
    return rows;
  }, [bookingRows, calendarFilter, ui]);

  const handleConfirmBooking = useCallback(
    async (bookingId) => {
      if (!bookingId || confirmingBookingId) return;
      setConfirmingBookingId(bookingId);

      try {
        const confirmedBooking = await fetchAPI(
          `/accommodationprovider_bookings/${bookingId}/confirm`,
          "POST"
        );

        if (!confirmedBooking) return;

        const refreshedBookings = await fetchAPI(ACCOMMODATION_BOOKINGS_PROVIDER_ENDPOINT);
        if (refreshedBookings) {
          setBookings(await localizeBookings(refreshedBookings));
        }
      } finally {
        setConfirmingBookingId(null);
      }
    },
    [confirmingBookingId, fetchAPI, localizeBookings]
  );

  const bookingTableColumns = useMemo(
    () => [...ui.bookingColumns, { key: "actions", label: ui.actions }],
    [ui.actions, ui.bookingColumns]
  );

  const bookingTableRows = useMemo(
    () =>
      bookingRows.map((booking) => ({
        ...booking,
        actions:
          booking.statusKey === "pending" ? (
            <button
              type="button"
              onClick={() => handleConfirmBooking(booking.id)}
              disabled={confirmingBookingId === booking.id}
              style={
                confirmingBookingId === booking.id
                  ? { ...S.btn, padding: "8px 12px", opacity: 0.65, cursor: "wait" }
                  : { ...S.btnPrimary, padding: "8px 12px" }
              }
            >
              {confirmingBookingId === booking.id ? ui.confirming : ui.confirmBooking}
            </button>
          ) : ui.dash,
      })),
    [S, bookingRows, confirmingBookingId, handleConfirmBooking, ui.confirmBooking, ui.confirming, ui.dash]
  );

  const currentListingType = isHotelProvider ? HOTEL_LISTING_TYPE : newAcc.propertyType;
  const roomTypeOptions = useMemo(
    () => getRoomTypeOptions(providerMode, currentListingType),
    [providerMode, currentListingType]
  );
  const optionLabel = (value) => ui.optionLabels?.[value] || value;
  const listingTypeOptions = useMemo(
    () =>
      (isHotelProvider ? [HOTEL_LISTING_TYPE] : REALTOR_LISTING_TYPES).map((value) => ({
        value,
        label: optionLabel(value),
      })),
    [isHotelProvider, ui.optionLabels]
  );
  const translatedRoomTypeOptions = useMemo(
    () =>
      roomTypeOptions.map((value) => ({
        value,
        label: optionLabel(value),
      })),
    [roomTypeOptions, ui.optionLabels]
  );
  const parkingOptions = useMemo(
    () =>
      ["Free Parking", "Paid Parking", "Street Parking", "No Parking"].map((value) => ({
        value,
        label: optionLabel(value),
      })),
    [ui.optionLabels]
  );
  const calendarFilterOptions = useMemo(
    () => [
      { value: "All", label: ui.all, shortLabel: ui.all },
      { value: "Potential Guests", label: ui.potentialGuests, shortLabel: ui.potentialGuestsShort },
      { value: "Current/Upcoming Guests", label: ui.currentUpcomingGuests, shortLabel: ui.currentUpcomingGuestsShort },
    ],
    [ui]
  );
  const isBookableListing =
    isHotelProvider || normalizeChoice(currentListingType) === normalizeChoice("Short Term Booking");
  const isPropertySaleListing =
    normalizeChoice(currentListingType) === normalizeChoice("Property for Sale");
  const isLandListing = normalizeChoice(currentListingType) === normalizeChoice("Land for Sale");
  const isSaleListing = isPropertySaleListing || isLandListing;
  const listingCardTitle = isHotelProvider ? ui.addRoom : ui.addNewListing;
  const listingTableTitle = isHotelProvider ? ui.yourRooms : ui.yourListings;
  const listingTitleLabel = isHotelProvider ? ui.roomTitle : ui.listingTitle;
  const propertyTypeLabel = isHotelProvider ? ui.propertyType : ui.listingType;
  const roomTypeLabel = isHotelProvider
    ? ui.roomType
    : isLandListing
      ? ui.landType
      : isPropertySaleListing
        ? ui.propertyType
        : ui.propertyStyle;
  const priceLabel = isBookableListing ? ui.nightlyRate : ui.askingPrice;
  const propertyConditionOptions = useMemo(
    () =>
      ["Move-in Ready", "Good", "Needs Renovation", "Shell/Core"].map((value) => ({
        value,
        label: optionLabel(value),
      })),
    [ui.optionLabels]
  );
  const zoningOptions = useMemo(
    () =>
      ["Residential", "Commercial", "Mixed Use", "Tourism", "Agricultural"].map((value) => ({
        value,
        label: optionLabel(value),
      })),
    [ui.optionLabels]
  );
  const roadAccessOptions = useMemo(
    () =>
      ["Paved Road", "Unpaved Road", "Private Access", "No Direct Road Access"].map((value) => ({
        value,
        label: optionLabel(value),
      })),
    [ui.optionLabels]
  );

  const handlePropertyTypeChange = (value) => {
    setNewAcc((prev) => {
      const nextType = REALTOR_LISTING_TYPES.includes(value) ? value : REALTOR_LISTING_TYPES[0];
      const nextRoomType = getRoomTypeOptions(providerMode, nextType)[0];
      const normalizedPrevType = normalizeChoice(prev.propertyType);
      const wasBookableListing = normalizedPrevType === normalizeChoice("Short Term Booking");
      const wasLandListing = normalizedPrevType === normalizeChoice("Land for Sale");
      const wasPropertySaleListing = normalizedPrevType === normalizeChoice("Property for Sale");
      const isNextBookableListing = normalizeChoice(nextType) === normalizeChoice("Short Term Booking");
      const isNextLandListing = normalizeChoice(nextType) === normalizeChoice("Land for Sale");
      const isNextPropertySaleListing = normalizeChoice(nextType) === normalizeChoice("Property for Sale");

      return {
        ...prev,
        propertyType: nextType,
        roomType: nextRoomType,
        maxGuests: isNextBookableListing ? (prev.maxGuests || 2) : "",
        bedrooms:
          isNextLandListing
            ? ""
            : (wasLandListing && !prev.bedrooms ? 1 : prev.bedrooms),
        beds: isNextBookableListing ? (prev.beds || 1) : "",
        bathrooms:
          isNextLandListing
            ? ""
            : (wasLandListing && !prev.bathrooms ? 1 : prev.bathrooms),
        wifi: isNextLandListing ? false : prev.wifi,
        ac: isNextLandListing ? false : prev.ac,
        kitchen: isNextLandListing ? false : prev.kitchen,
        tv: isNextLandListing ? false : prev.tv,
        pool: isNextLandListing ? false : prev.pool,
        washer: isNextLandListing ? false : prev.washer,
        firstAid: isNextLandListing ? false : prev.firstAid,
        smokeDetector: isNextLandListing ? false : prev.smokeDetector,
        checkInTime: isNextBookableListing ? (prev.checkInTime || "15:00") : "",
        checkOutTime: isNextBookableListing ? (prev.checkOutTime || "11:00") : "",
        instantBook: isNextBookableListing ? (wasBookableListing ? prev.instantBook : true) : prev.instantBook,
        smoking: isNextBookableListing ? prev.smoking : false,
        pets: isNextBookableListing ? prev.pets : false,
        events: isNextBookableListing ? prev.events : false,
        cleaningFee: isNextBookableListing ? prev.cleaningFee : "",
        minStay: isNextBookableListing ? (prev.minStay || 1) : "",
        cancellation: isNextBookableListing ? (prev.cancellation || "Flexible") : "",
        sizeSqm:
          isNextLandListing || isNextPropertySaleListing
            ? prev.sizeSqm
            : (wasLandListing || wasPropertySaleListing ? "" : prev.sizeSqm),
        floorLevel: isNextPropertySaleListing ? prev.floorLevel : "",
        yearBuilt: isNextPropertySaleListing ? prev.yearBuilt : "",
        propertyCondition: isNextPropertySaleListing ? (prev.propertyCondition || "Good") : "Good",
        hoaFee: isNextPropertySaleListing ? prev.hoaFee : "",
        zoningType: isNextLandListing ? (prev.zoningType || "Residential") : "Residential",
        roadAccess: isNextLandListing ? (prev.roadAccess || "Paved Road") : "Paved Road",
        utilitiesSummary: isNextLandListing ? prev.utilitiesSummary : "",
      };
    });
  };

  // --- ACTIONS ---
  const handleAddAccommodation = async (e) => {
    e?.preventDefault();
    const title = (newAcc.title || "").trim();
    const priceNum = toNullableNumeric(newAcc.price);
    const cleaningNum = toNullableNumeric(newAcc.cleaningFee);
    
    if (!title || !priceNum || priceNum <= 0) {
      alert(ui.enterTitleAndPrice);
      return;
    }

    const galleryArr = String(newAcc.galleryPhotos || "")
      .split(/[\n,]+/g)
      .map(s => s.trim())
      .filter(Boolean);

    const payload = {
      entity_id: entityId,
      title: title,
      property_type: currentListingType,
      room_type: newAcc.roomType || roomTypeOptions[0],
      description: newAcc.description,
      neighborhood_overview: newAcc.neighborhoodOverview,
      house_style: newAcc.style,
      country: newAcc.country,
      city: newAcc.city,
      neighborhood: newAcc.neighborhood,
      address: newAcc.address,
      parking_type: newAcc.parking,
      map_url: newAcc.mapUrl,
      max_guests: isBookableListing ? toNullableInteger(newAcc.maxGuests) : null,
      bedrooms: isLandListing ? null : toNullableInteger(newAcc.bedrooms),
      beds: isBookableListing ? toNullableInteger(newAcc.beds) : null,
      bathrooms: isLandListing ? null : toNullableNumeric(newAcc.bathrooms),
      floor_level: isPropertySaleListing ? toNullableInteger(newAcc.floorLevel) : null,
      size_sqm: isPropertySaleListing ? toNullableInteger(newAcc.sizeSqm) : null,
      lot_size_sqm: isLandListing ? toNullableInteger(newAcc.sizeSqm) : null,
      year_built: isPropertySaleListing ? toNullableInteger(newAcc.yearBuilt) : null,
      property_condition: isPropertySaleListing ? toNullableText(newAcc.propertyCondition) : null,
      hoa_fee: isPropertySaleListing ? toNullableNumeric(newAcc.hoaFee) : null,
      zoning_type: isLandListing ? toNullableText(newAcc.zoningType) : null,
      road_access: isLandListing ? toNullableText(newAcc.roadAccess) : null,
      utilities_summary: isLandListing ? toNullableText(newAcc.utilitiesSummary) : null,
      wifi: isLandListing ? null : newAcc.wifi,
      ac: isLandListing ? null : newAcc.ac,
      kitchen: isLandListing ? null : newAcc.kitchen,
      tv: isLandListing ? null : newAcc.tv,
      pool: isLandListing ? null : newAcc.pool,
      washer: isLandListing ? null : newAcc.washer,
      first_aid: isLandListing ? null : newAcc.firstAid,
      smoke_detector: isLandListing ? null : newAcc.smokeDetector,
      check_in_time: isBookableListing ? newAcc.checkInTime : null,
      check_out_time: isBookableListing ? newAcc.checkOutTime : null,
      instant_book: isBookableListing ? Boolean(newAcc.instantBook) : null,
      smoking_allowed: isBookableListing ? newAcc.smoking : null,
      pets_allowed: isBookableListing ? newAcc.pets : null,
      events_allowed: isBookableListing ? newAcc.events : null,
      price_night: isBookableListing ? priceNum : null,
      sale_price: isSaleListing ? priceNum : null,
      cleaning_fee: isBookableListing ? cleaningNum : null,
      currency: newAcc.currency,
      min_stay: isBookableListing ? toNullableInteger(newAcc.minStay) : null,
      cancellation_policy: isBookableListing ? toNullableText(newAcc.cancellation) : null,
      cover_photo: newAcc.coverPhoto,
      whatsapp_contact: newAcc.whatsappContact,
      gallery_photos: galleryArr.length ? galleryArr : null, 
      active: true
    };

    const res = await fetchAPI("/accommodationprovider_listings", "POST", payload);
    if (res) {
      setAccommodations((prev) => [res, ...prev]);
      setNewAcc(getDefaultAccommodationDraft(providerMode));
      alert(isHotelProvider ? ui.roomAddedSuccess : ui.listingPublishedSuccess);
    }
  };

  const updateField = (field, value) => {
    setNewAcc(prev => ({ ...prev, [field]: value }));
  };

  const handleAddReviewQuestion = (e) => {
    e?.preventDefault();
    if (!newQuestionText.trim()) return;
    setReviewQuestions([...reviewQuestions, { id: Date.now(), text: newQuestionText, type: newQuestionType }]);
    setNewQuestionText("");
  };

  const handleRemoveReviewQuestion = (id) => {
    setReviewQuestions(reviewQuestions.filter(q => q.id !== id));
  };

  const handleSaveReviewForm = async (e) => {
    e?.preventDefault();
    if (reviewQuestions.length === 0) {
      alert(ui.addQuestionBeforeSaving);
      return;
    }

    try {
      const payload = { questions: reviewQuestions };
      const res = await fetchAPI("/accommodation_review_templates", "POST", payload);
      
      if (res) {
        alert(ui.reviewTemplateSaved);
      } else {
        alert(ui.reviewTemplateFailed);
      }
    } catch (err) {
      console.error(err);
      alert(ui.reviewTemplateError);
    }
  };

  // --- PRIMITIVE CALENDAR HANDLERS ---
  const handleNextMonth = (e) => {
    e?.preventDefault();
    setCalMonth((prevMonth) => {
      if (prevMonth === 11) {
        setCalYear((prevYear) => prevYear + 1);
        return 0;
      }
      return prevMonth + 1;
    });
  };

  const handlePrevMonth = (e) => {
    e?.preventDefault();
    setCalMonth((prevMonth) => {
      if (prevMonth === 0) {
        setCalYear((prevYear) => prevYear - 1);
        return 11;
      }
      return prevMonth - 1;
    });
  };

  const handleNextYear = (e) => {
    e?.preventDefault();
    setCalYear((prevYear) => prevYear + 1);
  };

  const handlePrevYear = (e) => {
    e?.preventDefault();
    setCalYear((prevYear) => prevYear - 1);
  };

  useEffect(() => {
    const hasAnalyticsInput = bookingRows.length > 0 || accommodations.length > 0 || reviews.length > 0;
    if (!user || !AI_REFRESH_TABS.has(activeTab) || !hasAnalyticsInput) return;

    const signature = JSON.stringify(analyticsPayload);
    if (latestAiInsightsSignatureRef.current === signature) return;

    let cancelled = false;

    const refreshAiInsights = async () => {
      setAiInsightsLoading(true);
      setAiInsightsError("");

      const result = await fetchAPI("/ai/insights", "POST", {
        entityType: "accommodation",
        analytics: analyticsPayload,
      });

      if (cancelled) return;

      if (result && typeof result === "object" && !Array.isArray(result)) {
        setAdvice(normalizeAiRows(result.advice, "Advice"));
        latestAiInsightsSignatureRef.current = signature;
      } else {
        setAiInsightsError(ui.aiInsightsError);
      }

      setAiInsightsLoading(false);
    };

    refreshAiInsights();

    return () => {
      cancelled = true;
    };
  }, [activeTab, analyticsPayload, bookingRows.length, accommodations.length, fetchAPI, reviews.length, ui.aiInsightsError, user?.id]);

  // --- RENDERERS ---

  if (activeTab === "Bookings") {
    return (
      <>
        <div style={S.card}>
          <div style={{ display: "flex", gap: 12, justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 260px" }}><CardTitle icon={ClipboardList} label={ui.bookings} S={S} /><div style={S.muted}>{ui.liveDataFromDb}</div></div>
            <div style={{ ...S.pill, marginLeft: "auto" }}>{ui.confirmed}: {analytics.confirmed} / {ui.pending}: {analytics.pending}</div>
          </div>
          <div style={{ marginTop: 10 }}>
            <SmartTable
              S={S}
              columns={bookingTableColumns}
              rows={bookingTableRows}
              ui={ui}
            />
          </div>
        </div>

        <div style={S.card}>
          <CardTitle icon={Home} label={listingCardTitle} S={S} large />
          
          <SectionHeader title={ui.basicDetails} icon={BookOpenCheck} S={S} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 30, marginBottom: 32 }}>
            <InputGroup label={listingTitleLabel} value={newAcc.title} onChange={v=>updateField('title', v)} S={S} />
            <SelectGroup
              label={propertyTypeLabel}
              value={currentListingType}
              onChange={handlePropertyTypeChange}
              options={listingTypeOptions}
              disabled={isHotelProvider}
              S={S}
            />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: isLandListing ? "1fr" : "1fr 1fr", gap: 30, marginBottom: 32 }}>
            <SelectGroup label={roomTypeLabel} value={newAcc.roomType} onChange={v=>updateField('roomType', v)} options={translatedRoomTypeOptions} S={S} />
            {!isLandListing ? (
              <InputGroup label={ui.houseStyleOptional} placeholder={ui.houseStylePlaceholder} value={newAcc.style} onChange={v=>updateField('style', v)} S={S} />
            ) : null}
          </div>
          {isRealtorProvider && (
            <div style={{ marginBottom: 24, padding: 14, borderRadius: 12, border: `1px solid ${T.border}`, background: T.surfaceStrong, color: T.text }}>
              <div style={{ fontWeight: 800, marginBottom: 6 }}>{ui.realtorMode}</div>
              <div style={{ ...S.muted, fontSize: 13 }}>
                {ui.realtorModeDescription}
              </div>
            </div>
          )}
          <div style={{ marginBottom: 32 }}>
             <div style={{...S.muted, marginBottom: 8}}>{ui.basicDetailsDescription}</div>
             <textarea 
               style={{...S.input, height: 110, resize:'vertical', fontFamily:'inherit', lineHeight: '1.5'}} 
               value={newAcc.description} 
               onChange={(e) => updateField('description', e.target.value)} 
               placeholder={ui.descriptionPlaceholder}
             />
          </div>

          <div style={{ marginBottom: 32 }}>
            <InputGroup
              label={ui.whatsappContact}
              placeholder="+1 246 555 1234"
              value={newAcc.whatsappContact}
              onChange={v=>updateField('whatsappContact', v)}
              S={S}
            />
          </div>

          <SectionHeader title={ui.location} icon={MapPin} S={S} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 30, marginBottom: 32 }}>
            <InputGroup label={ui.country} value={newAcc.country} onChange={v=>updateField('country', v)} S={S} />
            <InputGroup label={ui.city} value={newAcc.city} onChange={v=>updateField('city', v)} S={S} />
            <InputGroup label={ui.neighborhood} value={newAcc.neighborhood} onChange={v=>updateField('neighborhood', v)} S={S} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 30, marginBottom: 32 }}>
            <InputGroup label={ui.addressHiddenPreBooking} value={newAcc.address} onChange={v=>updateField('address', v)} S={S} />
            <SelectGroup label={ui.parking} value={newAcc.parking} onChange={v=>updateField('parking', v)} options={parkingOptions} S={S} />
          </div>

          <div style={{ marginBottom: 32 }}>
            <InputGroup 
              label={ui.googleMapsLink} 
              placeholder={ui.googleMapsPlaceholder} 
              value={newAcc.mapUrl} 
              onChange={v=>updateField('mapUrl', v)} 
              S={S} 
            />
            <div style={{ fontSize: 13, color: "var(--theme-text-muted)", marginTop: 6 }}>
              {ui.googleMapsHint}
            </div>
          </div>

          {isBookableListing ? (
            <>
              <SectionHeader title={ui.capacityLayout} icon={BedDouble} S={S} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 30, marginBottom: 32 }}>
                <InputGroup label={ui.maxGuests} type="number" value={newAcc.maxGuests} onChange={v=>updateField('maxGuests', v)} S={S} />
                <InputGroup label={ui.bedrooms} type="number" value={newAcc.bedrooms} onChange={v=>updateField('bedrooms', v)} S={S} />
                <InputGroup label={ui.beds} type="number" value={newAcc.beds} onChange={v=>updateField('beds', v)} S={S} />
                <InputGroup label={ui.bathrooms} type="number" value={newAcc.bathrooms} onChange={v=>updateField('bathrooms', v)} S={S} />
              </div>
            </>
          ) : null}

          {isPropertySaleListing ? (
            <>
              <SectionHeader title={ui.propertySpecs} icon={BedDouble} S={S} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 30, marginBottom: 32 }}>
                <InputGroup label={ui.bedrooms} type="number" value={newAcc.bedrooms} onChange={v=>updateField('bedrooms', v)} S={S} />
                <InputGroup label={ui.bathrooms} type="number" value={newAcc.bathrooms} onChange={v=>updateField('bathrooms', v)} S={S} />
                <InputGroup label={ui.propertySizeSqm} type="number" value={newAcc.sizeSqm} onChange={v=>updateField('sizeSqm', v)} S={S} />
                <InputGroup label={ui.floorLevel} type="number" value={newAcc.floorLevel} onChange={v=>updateField('floorLevel', v)} S={S} />
              </div>

              <SectionHeader title={ui.saleDetails} icon={CircleDollarSign} S={S} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 30, marginBottom: 32 }}>
                <InputGroup label={ui.yearBuilt} type="number" value={newAcc.yearBuilt} onChange={v=>updateField('yearBuilt', v)} S={S} />
                <SelectGroup label={ui.propertyCondition} value={newAcc.propertyCondition} onChange={v=>updateField('propertyCondition', v)} options={propertyConditionOptions} S={S} />
                <InputGroup label={ui.hoaFee} placeholder="$0.00" value={newAcc.hoaFee} onChange={v=>updateField('hoaFee', v)} S={S} />
                <InputGroup label={priceLabel} placeholder="$0.00" value={newAcc.price} onChange={v=>updateField('price', v)} S={S} />
              </div>
            </>
          ) : null}

          {isLandListing ? (
            <>
              <SectionHeader title={ui.landDetails} icon={MapPin} S={S} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 30, marginBottom: 32 }}>
                <InputGroup label={ui.lotSizeSqm} type="number" value={newAcc.sizeSqm} onChange={v=>updateField('sizeSqm', v)} S={S} />
                <SelectGroup label={ui.zoningType} value={newAcc.zoningType} onChange={v=>updateField('zoningType', v)} options={zoningOptions} S={S} />
                <SelectGroup label={ui.roadAccess} value={newAcc.roadAccess} onChange={v=>updateField('roadAccess', v)} options={roadAccessOptions} S={S} />
              </div>
              <div style={{ marginBottom: 32 }}>
                <div style={{...S.muted, marginBottom: 8}}>{ui.utilitiesSummary}</div>
                <textarea
                  style={{...S.input, height: 110, resize:'vertical', fontFamily:'inherit', lineHeight: '1.5'}}
                  value={newAcc.utilitiesSummary}
                  onChange={(e) => updateField('utilitiesSummary', e.target.value)}
                  placeholder={ui.utilitiesPlaceholder}
                />
              </div>
            </>
          ) : null}

          {!isLandListing ? (
            <>
              <SectionHeader title={ui.amenities} icon={Wifi} S={S} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20, marginBottom: 32 }}>
                <Checkbox label={ui.amenityLabels.wifi} checked={newAcc.wifi} onChange={v=>updateField('wifi', v)} />
                <Checkbox label={ui.amenityLabels.ac} checked={newAcc.ac} onChange={v=>updateField('ac', v)} />
                <Checkbox label={ui.amenityLabels.kitchen} checked={newAcc.kitchen} onChange={v=>updateField('kitchen', v)} />
                <Checkbox label={ui.amenityLabels.tv} checked={newAcc.tv} onChange={v=>updateField('tv', v)} />
                <Checkbox label={ui.amenityLabels.pool} checked={newAcc.pool} onChange={v=>updateField('pool', v)} />
                <Checkbox label={ui.amenityLabels.washer} checked={newAcc.washer} onChange={v=>updateField('washer', v)} />
                <Checkbox label={ui.amenityLabels.firstAid} checked={newAcc.firstAid} onChange={v=>updateField('firstAid', v)} />
                <Checkbox label={ui.amenityLabels.smokeDetector} checked={newAcc.smokeDetector} onChange={v=>updateField('smokeDetector', v)} />
              </div>
            </>
          ) : null}

          {isBookableListing && (
            <>
              <SectionHeader title={ui.houseRules} icon={ShieldCheck} S={S} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 30, marginBottom: 32 }}>
                <InputGroup label={ui.checkInTime} type="time" value={newAcc.checkInTime} onChange={v=>updateField('checkInTime', v)} S={S} />
                <InputGroup label={ui.checkOutTime} type="time" value={newAcc.checkOutTime} onChange={v=>updateField('checkOutTime', v)} S={S} />
              </div>
              <div style={{ display: "flex", gap: 40, marginBottom: 32 }}>
                <Checkbox label={ui.smokingAllowed} checked={newAcc.smoking} onChange={v=>updateField('smoking', v)} />
                <Checkbox label={ui.petsAllowed} checked={newAcc.pets} onChange={v=>updateField('pets', v)} />
                <Checkbox label={ui.eventsAllowed} checked={newAcc.events} onChange={v=>updateField('events', v)} />
              </div>

              <div
                style={{
                  marginBottom: 32,
                  padding: 16,
                  borderRadius: 12,
                  border: `1px solid ${T.border}`,
                  background: T.surfaceStrong,
                }}
              >
                <div style={{ fontWeight: 800, color: T.text, marginBottom: 10 }}>{ui.bookingConfirmation}</div>
                <Checkbox
                  label={ui.autoConfirmWhenAvailable}
                  checked={Boolean(newAcc.instantBook)}
                  onChange={v=>updateField('instantBook', v)}
                />
                <div style={{ ...S.muted, marginTop: 8 }}>{ui.autoConfirmHelp}</div>
              </div>
            </>
          )}

          <SectionHeader title={ui.pricing} icon={CircleDollarSign} S={S} />
          <div style={{ display: "grid", gridTemplateColumns: isBookableListing ? "1fr 1fr 1fr" : "1fr 1fr", gap: 30, marginBottom: 32 }}>
            {!isPropertySaleListing ? (
              <InputGroup label={priceLabel} placeholder="$0.00" value={newAcc.price} onChange={v=>updateField('price', v)} S={S} />
            ) : null}
            {isBookableListing ? (
              <InputGroup label={ui.cleaningFee} placeholder="$0.00" value={newAcc.cleaningFee} onChange={v=>updateField('cleaningFee', v)} S={S} />
            ) : null}
            <SelectGroup label={ui.currency} value={newAcc.currency} onChange={v=>updateField('currency', v)} options={["USD","BBD", "EUR", "GBP"]} S={S} />
          </div>

          <SectionHeader title={ui.photos} icon={Camera} S={S} />
          <div style={{marginBottom: 40}}>
            <InputGroup label={ui.coverPhotoUrl} placeholder="https://..." value={newAcc.coverPhoto} onChange={v=>updateField('coverPhoto', v)} S={S} />
            
            <div style={{ marginTop: 20 }}>
              <div style={{...S.muted, marginBottom: 8}}>{ui.galleryPhotoUrls}</div>
              <textarea 
                style={{...S.input, height: 110, resize:'vertical', fontFamily:'inherit', lineHeight: '1.5'}} 
                value={newAcc.galleryPhotos} 
                onChange={(e) => updateField('galleryPhotos', e.target.value)} 
                placeholder={"https://image1.jpg\nhttps://image2.jpg"}
              />
            </div>
          </div>

          <div style={{ marginTop: 20, display: "flex", justifyContent: "flex-end", borderTop:'1px solid var(--theme-border)', paddingTop: 25 }}>
            <button type="button" style={{...S.btnPrimary, fontSize: 14, padding: "14px 36px"}} onClick={handleAddAccommodation}>
              {isHotelProvider ? ui.publishRoom : ui.publishListing}
            </button>
          </div>
        </div>

        <div style={S.card}>
          <CardTitle icon={BedDouble} label={listingTableTitle} S={S} />
          <SmartTable 
            S={S} 
            columns={ui.listingColumns} 
            rows={accommodations.map((a) => ({
              ...a, 
              title: a.title || ui.untitled,
              property_type: ui.optionLabels?.[a.property_type] || a.property_type || ui.notApplicable,
              room_type: ui.optionLabels?.[a.room_type] || a.room_type || ui.notApplicable,
              price: (a.sale_price ?? a.price_night)
                ? "$" + (a.sale_price ?? a.price_night) + ((normalizeChoice(a.property_type) === normalizeChoice("Property for Sale") || normalizeChoice(a.property_type) === normalizeChoice("Land for Sale")) ? "" : ui.perNight)
                : ui.notApplicable, 
              photos: Array.isArray(a.gallery_photos) ? formatPhotoCount(a.gallery_photos.length, ui) : ui.dash,
              active: a.active ? ui.active : ui.inactive 
            }))}
            ui={ui}
          />
        </div>
      </>
    );
  }

  if (activeTab === "Calendar") {
    return (
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 20 }}>
          <CardTitle icon={CalendarDays} label={ui.calendar} S={S} />
          
          <div style={{display:'flex', gap: 12}}>
            <div style={{display:'flex', background: 'var(--theme-surface-strong)', borderRadius: 10, padding: 3, border: '1px solid var(--theme-border)'}}>
              <button 
                type="button"
                onClick={(e) => { e.preventDefault(); setViewMode("table"); }}
                style={{
                  border:'none', borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer",
                  background: viewMode === "table" ? "var(--theme-surface)" : "transparent",
                  color: viewMode === "table" ? "var(--theme-text)" : "var(--theme-text-muted)",
                  boxShadow: viewMode === "table" ? "var(--theme-shadow)" : "none"
                }}
              >
                {ui.table}
              </button>
              <button 
                type="button"
                onClick={(e) => { e.preventDefault(); setViewMode("calendar"); }}
                style={{
                  border:'none', borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer",
                  background: viewMode === "calendar" ? "var(--theme-surface)" : "transparent",
                  color: viewMode === "calendar" ? "var(--theme-text)" : "var(--theme-text-muted)",
                  boxShadow: viewMode === "calendar" ? "var(--theme-shadow)" : "none"
                }}
              >
                {ui.calendar}
              </button>
            </div>

            {viewMode === "calendar" ? (
              <div style={{display:'flex', background: 'var(--theme-surface-strong)', borderRadius: 10, padding: 3, border: '1px solid var(--theme-border)'}}>
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); setCalendarLayout("month"); }}
                  style={{
                    border:'none', borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer",
                    background: calendarLayout === "month" ? "var(--theme-surface)" : "transparent",
                    color: calendarLayout === "month" ? "var(--theme-text)" : "var(--theme-text-muted)",
                    boxShadow: calendarLayout === "month" ? "var(--theme-shadow)" : "none"
                  }}
                >
                  {ui.month}
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); setCalendarLayout("year"); }}
                  style={{
                    border:'none', borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer",
                    background: calendarLayout === "year" ? "var(--theme-surface)" : "transparent",
                    color: calendarLayout === "year" ? "var(--theme-text)" : "var(--theme-text-muted)",
                    boxShadow: calendarLayout === "year" ? "var(--theme-shadow)" : "none"
                  }}
                >
                  {ui.year}
                </button>
              </div>
            ) : null}

            <div style={S.row}>
              {calendarFilterOptions.map((filter) => (
                <button 
                  key={filter.value} 
                  type="button"
                  style={calendarFilter === filter.value ? S.btnPrimary : S.btn} 
                  onClick={(e) => { e.preventDefault(); setCalendarFilter(filter.value); }}
                >
                  {filter.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        {viewMode === "table" ? (
          <SmartTable S={S} columns={ui.calendarColumns} rows={calendarRows} ui={ui} />
        ) : (
          calendarLayout === "year" ? (
            <YearCalendarGrid 
              bookings={calendarRows} 
              currentYear={calYear}
              onNextYear={handleNextYear}
              onPrevYear={handlePrevYear}
              S={S}
              ui={ui} 
            />
          ) : (
            <CalendarGrid
              key={`${calYear}-${calMonth}`}
              bookings={calendarRows}
              currentYear={calYear}
              currentMonth={calMonth}
              onNextMonth={handleNextMonth}
              onPrevMonth={handlePrevMonth}
              S={S}
              ui={ui}
            />
          )
        )}
      </div>
    );
  }

  if (activeTab === "Reviews") {
    return (
      <>
        <div style={S.card}>
          <CardTitle icon={MessageSquareQuote} label={ui.reviews} S={S} />
          {reviews.length === 0 && <div style={S.muted}>{ui.noData}</div>}
          {reviews.map(r => (
            <div key={r.id} style={{border:`1px solid ${T.border}`, background: T.surfaceStrong, color: T.text, padding:10, marginBottom:10, borderRadius:8}}>
              <b>{r.reviewer_name}</b>: {r.text}
            </div>
          ))}
        </div>

        <div style={{...S.card, marginTop: 20}}>
          <CardTitle icon={ScrollText} label={ui.customReviewFormBuilder} S={S} />
          <p style={{...S.muted, marginBottom: 20}}>{ui.reviewBuilderDescription}</p>

          <div style={{ display: "flex", gap: 15, marginBottom: 20, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div style={{ flex: 2 }}>
              <InputGroup 
                label={ui.questionText} 
                value={newQuestionText} 
                onChange={setNewQuestionText} 
                placeholder={ui.questionPlaceholder} 
                S={S} 
              />
            </div>
            <div style={{ flex: 1 }}>
              <SelectGroup 
                label={ui.answerType} 
                value={newQuestionType} 
                onChange={setNewQuestionType} 
                options={ui.reviewAnswerTypes} 
                S={S} 
              />
            </div>
            <button type="button" style={{...S.btnPrimary, height: "42px", marginBottom: "2px"}} onClick={handleAddReviewQuestion}>
              {ui.add}
            </button>
          </div>

          {reviewQuestions.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
              {reviewQuestions.map((q, idx) => (
                <div key={q.id} style={{ padding: 12, borderRadius: 8, background: T.surfaceStrong, border: `1px solid ${T.border}`, color: T.text, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <span style={{ fontWeight: "800", marginRight: 10, color: T.textMuted }}>Q{idx + 1}:</span>
                    <span style={{ fontWeight: "500" }}>{q.text}</span>
                    <span style={{ fontSize: 11, color: T.textMuted, marginLeft: 12, background: T.surface, border: `1px solid ${T.border}`, padding: "3px 8px", borderRadius: 12, textTransform: "uppercase", fontWeight: "700" }}>
                      {getReviewAnswerTypeLabel(q.type, ui)}
                    </span>
                  </div>
                  <button type="button" style={{...S.btn, padding: "4px 8px", fontSize: 12}} onClick={() => handleRemoveReviewQuestion(q.id)}>{ui.remove}</button>
                </div>
              ))}
            </div>
          ) : (
              <div style={{ ...S.muted, padding: 15, background: T.surface, borderRadius: 10, border: `1px dashed ${T.border}`, marginBottom: 20 }}>
                {ui.noCustomQuestions}
              </div>
          )}

          <div style={{ borderTop: `1px solid ${T.border}`, paddingTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 15 }}>
            <div style={S.muted}>
              {ui.shareLink}: <b style={{color: T.text}}>https://yourdomain.com/feedback/{user?.id || 'provider'}</b>
            </div>
            <button type="button" style={S.btnPrimary} onClick={handleSaveReviewForm}>{ui.saveFormTemplate}</button>
          </div>
        </div>
      </>
    );
  }

  if (activeTab === "Advice (AI)") {
    return <AdviceList S={S} advice={advice} loading={aiInsightsLoading} error={aiInsightsError} ui={ui} />;
  }
  if (activeTab === "Analytics") {
    return (
      <div style={S.card}>
        <CardTitle icon={BarChart3} label={ui.analytics} S={S} />
        <div style={{ marginTop: 12, ...S.grid3 }}>
          <StatCard S={S} icon={BarChart3} title={ui.occupancyHint} value={`${analytics.occupancyHint}%`} />
          <StatCard S={S} icon={Star} title={ui.avgRating} value={analytics.avgRating ?? ui.notApplicable} />
          <StatCard S={S} icon={Home} title={ui.topListing} value={analytics.topListing} />
        </div>
        {aiInsightsLoading ? <div style={{ ...S.muted, marginTop: 14 }}>{ui.refreshingAiAdvice}</div> : null}
        {aiInsightsError ? <div style={{ marginTop: 12, color: "#ef4444", fontWeight: 700, fontSize: 12 }}>{aiInsightsError}</div> : null}
      </div>
    );
  }

  return null;
}

const CalendarGrid = ({ bookings, currentYear, currentMonth, onNextMonth, onPrevMonth, S, ui = ACCOMMODATION_UI }) => {
  const currentMonthLabel = ui.monthNames?.[currentMonth] || ui.month;
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay(); 

  const cells = [];
  
  for (let i = 0; i < firstDay; i++) {
    cells.push(<div key={`empty-${currentYear}-${currentMonth}-${i}`} style={{ background: 'transparent' }}></div>);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayBookings = bookings.filter(b => dateStr >= b.check_in && dateStr < b.check_out);
    const hasBooking = dayBookings.length > 0;

    cells.push(
      <div key={dateStr} style={{
        minHeight: 100, 
        border: hasBooking ? `1px solid ${T.accent}` : `1px solid ${T.border}`, 
        borderRadius: 8, 
        padding: 8,
        background: hasBooking ? T.accentSoft : T.surfaceStrong, 
        display: "flex", 
        flexDirection: "column", 
        gap: 4,
        position: 'relative'
      }}>
        <div style={{ 
          fontSize: 12, 
          fontWeight: 700, 
          color: hasBooking ? T.accent : T.textMuted,
          marginBottom: 4
        }}>
          {day}
        </div>

        {dayBookings.map((b, idx) => (
          <div key={`${b.id}-${idx}`} style={{
            fontSize: 10, 
            background: b.statusKey === "confirmed" ? T.surface : T.accentSoft,
            color: b.statusKey === "confirmed" ? T.text : T.accent,
            border: b.statusKey === "confirmed" ? `1px solid ${T.border}` : `1px solid ${T.accent}`,
            padding: '2px 6px', 
            borderRadius: 4, 
            fontWeight: 700,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            boxShadow: T.shadow
          }} title={`${b.guest} (${b.status})`}>
            {b.guest}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ marginTop: 15 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 15, flexWrap: "wrap" }}>
        <button type="button" onClick={onPrevMonth} style={{...S.btn, padding: "6px 12px"}}>{"<"} {ui.prevMonth}</button>
        <div style={{ fontWeight: "800", fontSize: 16, color: T.text, textAlign: "center" }}>
          {currentMonthLabel} {currentYear}
        </div>
        <button type="button" onClick={onNextMonth} style={{...S.btn, padding: "6px 12px"}}>{ui.nextMonth} {">"}</button>
      </div>

      <div style={{ 
        display: "grid", 
        gridTemplateColumns: "repeat(7, 1fr)", 
        textAlign: "center", 
        fontSize: 11, 
        fontWeight: "800", 
        color: T.textMuted, 
        marginBottom: 10, 
        textTransform: 'uppercase',
        gap: 6 
      }}>
        {ui.weekdayNames?.map((weekday) => <div key={`${currentMonthLabel}-${weekday}`}>{weekday}</div>)}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
        {cells}
      </div>
    </div>
  );
};

const YEAR_MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const YEAR_WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const YearCalendarGrid = ({ bookings, currentYear, onNextYear, onPrevYear, S, ui = ACCOMMODATION_UI }) => {
  return (
    <div style={{ marginTop: 15 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 18,
          flexWrap: "wrap",
        }}
      >
        <button type="button" onClick={onPrevYear} style={{ ...S.btn, padding: "6px 12px" }}>
          {"<"} {ui.prevYear}
        </button>
        <div style={{ fontWeight: 800, fontSize: 18, color: T.text, textAlign: "center" }}>
          {currentYear} {ui.yearCalendar}
        </div>
        <button type="button" onClick={onNextYear} style={{ ...S.btn, padding: "6px 12px" }}>
          {ui.nextYear} {">"}
        </button>
      </div>

      <div style={{ ...S.muted, marginBottom: 16 }}>
        {ui.showingAllMonths} {currentYear}.
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 14,
        }}
      >
        {(ui.monthNames || ACCOMMODATION_UI.monthNames).map((monthLabel, monthIndex) => (
          <YearMonthCalendar
            key={`${currentYear}-${monthLabel}`}
            bookings={bookings}
            monthIndex={monthIndex}
            monthLabel={monthLabel}
            year={currentYear}
            ui={ui}
          />
        ))}
      </div>
    </div>
  );
};

const YearMonthCalendar = ({ bookings, monthIndex, monthLabel, year, ui = ACCOMMODATION_UI }) => {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const cells = [];

  for (let i = 0; i < firstDay; i += 1) {
    cells.push(<div key={`empty-${monthLabel}-${i}`} style={{ minHeight: 58 }} />);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayBookings = bookings.filter((b) => dateStr >= b.check_in && dateStr < b.check_out);
    const hasBooking = dayBookings.length > 0;
    const visibleBookings = dayBookings.slice(0, 2);
    const hiddenCount = Math.max(0, dayBookings.length - visibleBookings.length);

    cells.push(
      <div
        key={dateStr}
        style={{
          minHeight: 58,
          border: hasBooking ? `1px solid ${T.accent}` : `1px solid ${T.border}`,
          borderRadius: 8,
          padding: 6,
          background: hasBooking ? T.accentSoft : T.surfaceStrong,
          display: "flex",
          flexDirection: "column",
          gap: 4,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            color: hasBooking ? T.accent : T.textMuted,
            lineHeight: 1,
          }}
        >
          {day}
        </div>

        {visibleBookings.map((booking, idx) => (
          <div
            key={`${booking.id || booking.guest}-${idx}`}
            style={{
              fontSize: 9,
              background: booking.statusKey === "confirmed" ? T.surface : T.accentSoft,
              color: booking.statusKey === "confirmed" ? T.text : T.accent,
              border: booking.statusKey === "confirmed" ? `1px solid ${T.border}` : `1px solid ${T.accent}`,
              padding: "2px 4px",
              borderRadius: 999,
              fontWeight: 700,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={`${booking.guest} (${booking.status})`}
          >
            {booking.guest}
          </div>
        ))}

        {hiddenCount > 0 ? (
          <div style={{ fontSize: 9, color: T.textMuted, fontWeight: 700 }}>
            +{hiddenCount} {ui.more}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      style={{
        border: `1px solid ${T.border}`,
        borderRadius: 14,
        background: T.surface,
        padding: 12,
        boxShadow: T.shadow,
      }}
    >
      <div style={{ fontWeight: 900, fontSize: 15, color: T.text, marginBottom: 10 }}>
        {monthLabel}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          textAlign: "center",
          fontSize: 10,
          fontWeight: 800,
          color: T.textMuted,
          marginBottom: 8,
          textTransform: "uppercase",
          gap: 4,
        }}
      >
        {(ui.weekdayNames || ACCOMMODATION_UI.weekdayNames).map((weekday) => (
          <div key={`${monthLabel}-${weekday}`}>{weekday}</div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {cells}
      </div>
    </div>
  );
};

const CardTitle = ({ icon: Icon, label, S, large = false }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: large ? 25 : 10, paddingBottom: large ? 15 : 0, borderBottom: large ? `1px solid ${T.border}` : "none" }}>
    <div style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${T.border}`, background: T.accentSoft, color: T.accent, display: "grid", placeItems: "center", flexShrink: 0 }}>
      <Icon size={16} />
    </div>
    <h2 style={{ ...S.h2, fontSize: large ? 18 : S.h2.fontSize, margin: 0 }}>{label}</h2>
  </div>
);

const SectionHeader = ({ title, icon: Icon, S }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, color: T.text, fontWeight: "800", fontSize: 13, textTransform: "uppercase", letterSpacing: "0.5px", marginTop: 35, marginBottom: 20, borderBottom: `1px solid ${T.border}`, paddingBottom: 8 }}>
    {Icon ? <Icon size={15} color={T.accent} /> : null}
    <span>{title}</span>
  </div>
);

const InputGroup = ({ label, value, onChange, placeholder, type="text", S }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <div style={S.muted}>{label}</div>
    <input 
      style={S.input} 
      type={type} 
      value={value} 
      onChange={(e) => onChange(e.target.value)} 
      placeholder={placeholder} 
    />
  </div>
);

const SelectGroup = ({ label, value, onChange, options, disabled = false, S }) => {
  const normalizedOptions = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={S.muted}>{label}</div>
      <select 
        value={value} 
        onChange={(e) => onChange(e.target.value)} 
        disabled={disabled}
        style={{ ...S.select, width: "100%", opacity: disabled ? 0.7 : 1, cursor: disabled ? "not-allowed" : "pointer" }}
      >
        {normalizedOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
};

const Checkbox = ({ label, checked, onChange }) => (
  <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 14, fontWeight: 600, color: T.text, padding: "6px 0" }}>
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

const Table = ({ S, columns, rows, ui = ACCOMMODATION_UI }) => (
  <table style={S.table}>
    <thead>
      <tr>{columns.map((c) => <th key={c} style={S.th}>{c}</th>)}</tr>
    </thead>
    <tbody>
      {rows.length === 0 ? (
        <tr>
          <td colSpan={columns.length} style={{ ...S.td, textAlign: "center" }}>
            {ui.noData}
          </td>
        </tr>
      ) : (
        rows.map((r, i) => (
          <tr key={r.id || i}>
            {columns.map((c) => (
              <td key={c} style={S.td}>
                {r[c] || ui.dash}
              </td>
            ))}
          </tr>
        ))
      )}
    </tbody>
  </table>
);
const getTableColumnKeys = (column) => {
  const raw = String(column || "").trim();
  if (!raw) return [];

  const lower = raw.toLowerCase();
  const snake = lower.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const camel = snake.replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
  const compact = lower.replace(/[^a-z0-9]+/g, "");

  return Array.from(new Set([raw, lower, snake, camel, compact].filter(Boolean)));
};

const getTableCellValue = (row, column) => {
  if (!row || typeof row !== "object") return undefined;

  for (const key of getTableColumnKeys(column)) {
    if (Object.prototype.hasOwnProperty.call(row, key)) return row[key];
  }

  return undefined;
};

const renderTableCellValue = (value, ui = ACCOMMODATION_UI) => {
  if (value === null || value === undefined || value === "") return ui.dash;
  if (typeof value === "boolean") return value ? ui.yes : ui.no;
  if (Array.isArray(value)) return value.length ? value.join(", ") : ui.dash;
  return value;
};

const formatSmartTableCellValue = (value, ui = ACCOMMODATION_UI) => {
  if (value === null || value === undefined || value === "") return ui.notApplicable;
  if (typeof value === "boolean") return value ? ui.yes : ui.no;
  if (Array.isArray(value)) return value.length ? value.join(", ") : ui.notApplicable;
  return value;
};

const SmartTable = ({ S, columns, rows, ui = ACCOMMODATION_UI }) => (
  <table style={S.table}>
    <thead>
      <tr>{columns.map((column) => { const key = typeof column === "object" ? column.key || column.label : column; const label = typeof column === "object" ? column.label || column.key : column; return <th key={key} style={S.th}>{label}</th>; })}</tr>
    </thead>
    <tbody>
      {rows.length === 0 ? (
        <tr>
          <td colSpan={columns.length} style={{ ...S.td, textAlign: "center" }}>
            {ui.noData}
          </td>
        </tr>
      ) : (
        rows.map((r, i) => (
          <tr key={r.id || i}>
            {columns.map((column) => {
              const key = typeof column === "object" ? column.key || column.label : column;
              return (
              <td key={key} style={S.td}>
                {renderTableCellValue(formatSmartTableCellValue(getTableCellValue(r, key), ui), ui)}
              </td>
            );})}
          </tr>
        ))
      )}
    </tbody>
  </table>
);
const StatCard = ({ S, icon: Icon, title, value }) => <div style={S.card}><div style={{ display: "flex", alignItems: "center", gap: 8 }}><div style={{ width: 28, height: 28, borderRadius: 10, border: `1px solid ${T.border}`, background: T.accentSoft, color: T.accent, display: "grid", placeItems: "center" }}>{Icon ? <Icon size={14} /> : null}</div><div style={S.muted}>{title}</div></div><div style={{ fontSize: 20, fontWeight: 1000, marginTop: 10 }}>{value}</div></div>;
const AdviceList = ({ S, advice, title, loading = false, error = "", ui = ACCOMMODATION_UI }) => (
  <div style={S.card}>
    <CardTitle icon={Sparkles} label={title || ui.aiAdvice} S={S} />
    {loading ? <div style={{ ...S.muted, marginBottom: 10 }}>{ui.generatingFreshInsight}</div> : null}
    {error ? <div style={{ color: "#ef4444", fontSize: 12, fontWeight: 700, marginBottom: 10 }}>{error}</div> : null}
    {advice.length===0 && !loading && <div style={S.muted}>{ui.noData}</div>}
    {advice.map(a=><div key={a.id} style={{border:`1px solid ${T.border}`, background: T.surfaceStrong, color: T.text, padding:10, marginBottom:10, borderRadius:8}}><b>{a.title}</b><p style={{margin:0}}>{a.text}</p></div>)}
  </div>
);
