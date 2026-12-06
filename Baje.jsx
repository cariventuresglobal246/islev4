import React, { useState, useRef, useEffect, useMemo } from 'react';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './Baje.css';
import './tailwind.css';
import ChatBarTourism from './ChatBarTourism'; // tourism sidebar
import ChatBarBills from './ChatBarBills';
import GuidedFlightCard from './GuidedFlightCard';
import WhatsappPopUp from './WhatsappPopup';
import CountrySelector, { CARIBBEAN_COUNTRIES } from './CountrySelector.jsx';
import VariableProximity from '../components/VariableProximity';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faAddressBook, faBell, faBook, faMapPin, faPlane, faReceipt, faUmbrellaBeach, faWaveSquare } from '@fortawesome/free-solid-svg-icons';
import { Umbrella, Waves, Menu, X, MapPin, Eye, Wifi, Wind, Coffee, Tv, Check } from 'lucide-react';
import { getLiveAccessToken, getStoredAccessToken } from './authToken';
import {
  TOURISM_TRIP_RESET_EVENT,
  clearTourismTripClientState,
  createEmptyTourismOnboardingData,
  hasTourismTripEnded,
} from './tourismTripReset';
import { getTourismText, normalizeTourismLanguage } from './tourismCopy';
import { normalizeRuntimeLanguage, translateRuntimeText } from './touristtabs/runtimeTranslate';
import { normalizeAgent, selectIsleTool } from './agentConfig';
import { isAffirmativeVoiceIntent, isNegativeVoiceIntent } from './leisureVoiceIntent';

const LOCAL_BUDGET_OPTIONS = [
  '$100-$300',
  '$500-$800',
  '$1000-$3000',
  '$4000-$6000',
];

/* =========================================================================
   Lightweight Client-Side Helpers (Classification moved to backend)
============================================================================ */
const normalizeTourismText = (s = '') => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const normalizeListingType = (value = '') => String(value || '').trim().toLowerCase();
const NON_BOOKABLE_ACCOMMODATION_TYPES = new Set(['property for sale', 'land for sale']);

const hasSalePrice = (listing) => {
  const numeric = Number(listing?.sale_price);
  return Number.isFinite(numeric) && numeric > 0;
};

const isLandPropertyType = (listing) => {
  const listingType = normalizeListingType(listing?.property_type);
  return listingType === 'land'
    || listingType === 'land for sale'
    || listingType.includes('lot')
    || listingType.includes('parcel');
};

const isSaleMarketListing = (listing) =>
  hasSalePrice(listing) || NON_BOOKABLE_ACCOMMODATION_TYPES.has(normalizeListingType(listing?.property_type));

const isLandSaleListing = (listing) =>
  isSaleMarketListing(listing) && isLandPropertyType(listing);

const isHouseSaleListing = (listing) =>
  isSaleMarketListing(listing) && !isLandSaleListing(listing);

const isBookableStayListing = (listing) =>
  !isSaleMarketListing(listing);

const unwrapApiArray = (response) => {
  if (Array.isArray(response?.data?.data)) return response.data.data;
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const formatListingMoney = (amount, currency = 'USD') => {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return 'Contact for price';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
    maximumFractionDigits: 0,
  }).format(numeric);
};

const parseYmdDate = (value = '') => {
  const ymd = String(value || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [year, month, day] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return Number.isFinite(dt.getTime()) ? dt : null;
};

const isValidStayDateRange = (startDate, endDate) => {
  const start = parseYmdDate(startDate);
  const end = parseYmdDate(endDate);
  return Boolean(start && end && end > start);
};

const getNextYmd = (value = '') => {
  const dt = parseYmdDate(value);
  if (!dt) return '';
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10);
};

const getListingLocationLabel = (listing) =>
  [listing?.neighborhood, listing?.city, listing?.country].filter(Boolean).join(', ') || 'Barbados';

export const getStayListingPriceLabel = (listing) =>
  listing?.price_night != null
    ? `${formatListingMoney(listing.price_night, listing.currency || 'USD')} / night`
    : 'Contact for price';

export const getStayListingRatingLabel = (listing) =>
  Number(listing?.review_count) > 0
    ? `${listing.rating_overall} (${listing.review_count})`
    : 'New';

export const getStayListingLabel = (listing) =>
  `${listing?.title || 'Accommodation'} (${getStayListingPriceLabel(listing)}, ${listing?.room_type || listing?.property_type || 'Stay'}, ⭐ ${getStayListingRatingLabel(listing)})`;

const truncateListingText = (value, limit = 140) => {
  const text = String(value || '').trim();
  if (!text) return '';
  return text.length <= limit ? text : `${text.slice(0, limit).trim()}...`;
};

const propertyMarketBlob = (listing = {}) =>
  normalizeTourismText(
    [
      listing?.title,
      listing?.property_type,
      listing?.room_type,
      listing?.description,
      listing?.neighborhood_overview,
      listing?.house_style,
      listing?.country,
      listing?.state_province,
      listing?.city,
      listing?.neighborhood,
      listing?.address,
      listing?.zoning_type,
      listing?.road_access,
      listing?.utilities_summary,
      listing?.bedrooms,
      listing?.bathrooms,
      listing?.beds,
      listing?.size_sqm,
      listing?.lot_size_sqm,
      listing?.year_built,
      listing?.property_condition,
    ]
      .filter((value) => value !== null && value !== undefined && value !== '')
      .join(' ')
  );

const findBestPropertyMarketListingMatch = (listings = [], prompt = '') => {
  const needle = normalizeTourismText(prompt);
  if (!needle) return null;

  const ranked = (listings || [])
    .filter((listing) => listing && listing.active !== false && isSaleMarketListing(listing))
    .map((listing) => {
      const title = normalizeTourismText(listing?.title || '');
      if (!title) return { listing, score: 0, exact: false };

      let score = 0;
      if (needle.includes(title)) score += 120;
      if (title.includes(needle)) score += 80;

      const titleWords = title.split(' ').filter(Boolean);
      const overlap = titleWords.filter((word) => word.length > 2 && needle.includes(word)).length;
      score += overlap * 12;

      const listingText = propertyMarketBlob(listing);
      if (listingText && titleWords.filter((word) => word.length > 3 && listingText.includes(word) && needle.includes(word)).length >= 2) {
        score += 12;
      }

      return {
        listing,
        score,
        exact: needle === title,
      };
    })
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  if (!best) return null;
  if (best.exact) return best;
  return best.score >= 24 ? best : null;
};

const PROPERTY_MARKET_SPECIFIC_ROOM_TYPES = [
  { value: 'Apartment', phrases: ['apartment', 'apartments'] },
  { value: 'Villa', phrases: ['villa', 'villas'] },
  { value: 'Townhouse', phrases: ['townhouse', 'townhouses', 'town home', 'town homes'] },
  { value: 'Condo', phrases: ['condo', 'condos', 'condominium', 'condominiums'] },
  { value: 'Commercial', phrases: ['commercial property', 'commercial building', 'commercial space'] },
  { value: 'Residential Lot', phrases: ['residential lot', 'residential lots', 'residential land'] },
  { value: 'Commercial Lot', phrases: ['commercial lot', 'commercial lots'] },
  { value: 'Agricultural Land', phrases: ['agricultural land', 'agricultural lot', 'farm land', 'farmland'] },
  { value: 'Development Parcel', phrases: ['development parcel', 'development parcels', 'development land', 'development site', 'development sites'] },
];

const PROPERTY_MARKET_CONDITION_HINTS = [
  { value: 'Move-in Ready', phrases: ['move in ready', 'move-in ready', 'turnkey', 'ready to move in'] },
  { value: 'Good', phrases: ['good condition', 'well kept', 'well maintained'] },
  { value: 'Needs Renovation', phrases: ['needs renovation', 'renovation project', 'fixer upper', 'fixer-upper', 'needs work'] },
  { value: 'Shell/Core', phrases: ['shell core', 'shell/core', 'shell and core', 'unfinished shell'] },
];

const PROPERTY_MARKET_ZONING_HINTS = [
  { value: 'Residential', phrases: ['residential zoning', 'residential zone', 'residential'] },
  { value: 'Commercial', phrases: ['commercial zoning', 'commercial zone'] },
  { value: 'Mixed Use', phrases: ['mixed use', 'mixed-use'] },
  { value: 'Tourism', phrases: ['tourism zoning', 'tourism zone', 'tourism use'] },
  { value: 'Agricultural', phrases: ['agricultural zoning', 'agricultural zone', 'agricultural use'] },
];

const PROPERTY_MARKET_ROAD_ACCESS_HINTS = [
  { value: 'Paved Road', phrases: ['paved road', 'paved access', 'paved frontage'] },
  { value: 'Unpaved Road', phrases: ['unpaved road', 'dirt road', 'gravel road'] },
  { value: 'Private Access', phrases: ['private access', 'private road', 'gated access'] },
  { value: 'No Direct Road Access', phrases: ['no direct road access', 'no road access', 'landlocked'] },
];

const PROPERTY_MARKET_UTILITY_HINTS = [
  { key: 'any', label: 'utilities available', phrases: ['with utilities', 'utilities available', 'utilities on site', 'all utilities'] },
  { key: 'electricity', label: 'electricity', phrases: ['electricity', 'electric power', 'power'] },
  { key: 'water', label: 'water', phrases: ['water connection', 'water', 'piped water'] },
  { key: 'sewer', label: 'sewer', phrases: ['sewer', 'sewage'] },
  { key: 'internet', label: 'internet', phrases: ['internet', 'fiber', 'wifi'] },
];

const PROPERTY_PRICE_AMOUNT_PATTERN = '(?:[$€£]|usd|us\\$|bbd|bb\\$|bds)?\\s*([\\d,.]+)\\s*(k|m|b|thousand|million|billion)?';
const PROPERTY_SIZE_UNIT_PATTERN = '(sqm|sq\\.?\\s*m|square\\s*meters?|square\\s*metres?|sq\\.?\\s*ft|sqft|square\\s*feet|acre|acres)';

const looksLikePropertyMarketQuery = (prompt = '') =>
  /\b(house|houses|home|homes|property|properties|land|lot|lots|parcel|parcels|villa|villas|condo|condos|apartment|apartments|townhouse|townhouses|real estate|realtor|for sale|bedroom|bathroom|hoa|zoning|lot size|road access|utilities|sq m|sqm|square meter|size|sale price)\b/i.test(
    String(prompt || '')
  );

const isPropertyMarketListQuery = (prompt = '') => {
  const text = String(prompt || '');
  return /\b(show|list|browse|find|looking for|search|need|want|any|available|options|what|which|recommend)\b/i.test(text)
    || /\b(houses?|homes?|properties?|land|lots?|parcels?)\s+for\s+sale\b/i.test(text)
    || /\bfor\s+sale\b/i.test(text);
};

const detectPropertyMarketType = (prompt = '') => {
  const text = normalizeTourismText(prompt);
  const wantsLand = /\b(land|lot|lots|parcel|parcels|acreage|plot|plots|agricultural land|development land|development parcel)\b/.test(text);
  const wantsHouse = /\b(house|houses|home|homes|villa|villas|condo|condos|apartment|apartments|townhouse|townhouses|property|properties|commercial property)\b/.test(text);
  if (wantsLand && wantsHouse) return 'all';
  if (wantsLand) return 'land';
  if (wantsHouse) return 'house';
  return 'all';
};

const toNullablePositiveNumber = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
};

const hasNumericPropertyFilter = (filter = null) =>
  Boolean(filter && [filter.exact, filter.min, filter.max].some((value) => value != null && Number.isFinite(Number(value))));

const matchesNumericPropertyFilter = (value, filter = null) => {
  if (!hasNumericPropertyFilter(filter)) return true;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return false;
  if (filter?.exact != null) return numeric === Number(filter.exact);
  if (filter?.min != null && numeric < Number(filter.min)) return false;
  if (filter?.max != null && numeric > Number(filter.max)) return false;
  return true;
};

const formatNaturalList = (values = []) => {
  const list = (Array.isArray(values) ? values : []).filter(Boolean);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} or ${list[1]}`;
  return `${list.slice(0, -1).join(', ')}, or ${list[list.length - 1]}`;
};

const detectMappedPropertyFilters = (prompt = '', definitions = [], valueKey = 'value') => {
  const text = normalizeTourismText(prompt);
  return definitions
    .filter((definition) => definition.phrases.some((phrase) => containsTourismWholePhrase(text, phrase)))
    .map((definition) => definition[valueKey])
    .filter(Boolean);
};

const detectPropertyCountFilter = (prompt = '', labelPattern = '') => {
  const text = String(prompt || '');
  const betweenMatch =
    text.match(new RegExp(`(?:between|from)\\s*(\\d+)\\s*(?:and|to)\\s*(\\d+)\\s*(${labelPattern})\\b`, 'i'))
    || text.match(new RegExp(`(\\d+)\\s*(?:-|–|—|to)\\s*(\\d+)\\s*(${labelPattern})\\b`, 'i'));
  if (betweenMatch) {
    const min = toNullablePositiveNumber(betweenMatch[1]);
    const max = toNullablePositiveNumber(betweenMatch[2]);
    if (min != null || max != null) return { min, max, exact: null };
  }

  const exactMatch = text.match(new RegExp(`(?:exactly|equal to|just)\\s*(\\d+)\\s*(${labelPattern})\\b`, 'i'));
  if (exactMatch) {
    const exact = toNullablePositiveNumber(exactMatch[1]);
    if (exact != null) return { min: null, max: null, exact };
  }

  const plusMatch =
    text.match(new RegExp(`(\\d+)\\+\\s*(${labelPattern})\\b`, 'i'))
    || text.match(new RegExp(`(\\d+)\\s*(${labelPattern})\\b\\s*(?:or more|and up)`, 'i'));
  if (plusMatch) {
    const min = toNullablePositiveNumber(plusMatch[1]);
    if (min != null) return { min, max: null, exact: null };
  }

  const underMatch = text.match(new RegExp(`(?:under|below|less than|no more than|not more than|at most|max(?:imum)?|up to)\\s*(\\d+)\\s*(${labelPattern})\\b`, 'i'));
  if (underMatch) {
    const max = toNullablePositiveNumber(underMatch[1]);
    if (max != null) return { min: null, max, exact: null };
  }

  const maxQualifierMatch = text.match(new RegExp(`(\\d+)\\s*(${labelPattern})\\b\\s*(?:or less|or fewer)`, 'i'));
  if (maxQualifierMatch) {
    const max = toNullablePositiveNumber(maxQualifierMatch[1]);
    if (max != null) return { min: null, max, exact: null };
  }

  const overMatch = text.match(new RegExp(`(?:over|above|more than|greater than|at least|min(?:imum)?|not less than|no less than)\\s*(\\d+)\\s*(${labelPattern})\\b`, 'i'));
  if (overMatch) {
    const min = toNullablePositiveNumber(overMatch[1]);
    if (min != null) return { min, max: null, exact: null };
  }

  const plainMatch = text.match(new RegExp(`(\\d+)\\s*(${labelPattern})\\b`, 'i'));
  if (plainMatch) {
    const min = toNullablePositiveNumber(plainMatch[1]);
    if (min != null) return { min, max: null, exact: null };
  }

  return null;
};

const detectPropertyBedroomFilter = (prompt = '') =>
  detectPropertyCountFilter(prompt, 'bed|beds|bedroom|bedrooms|bd');

const detectPropertyBathroomFilter = (prompt = '') =>
  detectPropertyCountFilter(prompt, 'bath|baths|bathroom|bathrooms|ba');

const detectPropertySort = (prompt = '') => {
  const text = normalizeTourismText(prompt);
  if (/\b(cheapest|cheap|budget|affordable|lowest price|least expensive)\b/.test(text)) return 'price_asc';
  if (/\b(luxury|premium|exclusive|most expensive|highest price|priciest)\b/.test(text)) return 'price_desc';
  if (/\b(newest|latest|recent)\b/.test(text)) return 'newest';
  return 'recent';
};

const collectPropertyAreaCandidates = (listings = [], countryName = '') => {
  const country = normalizeTourismText(countryName);
  const areaSet = new Set();

  const maybeAdd = (value) => {
    let cleaned = normalizeTourismText(value);
    if (country) {
      cleaned = cleaned.replace(new RegExp(`\\b${escapeTourismRegExp(country)}\\b`, 'g'), ' ');
    }
    cleaned = cleaned.replace(/\b(the)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned || cleaned.length < 3 || cleaned.length > 40) return;
    const wordCount = cleaned.split(' ').filter(Boolean).length;
    if (wordCount > 5) return;
    if (!/[a-z]/.test(cleaned)) return;
    areaSet.add(cleaned);
  };

  (listings || []).forEach((listing) => {
    [
      listing?.neighborhood,
      listing?.city,
      listing?.state_province,
      listing?.address,
    ]
      .filter(Boolean)
      .forEach((value) => {
        String(value)
          .split(/,|\/|\|| - /g)
          .map((segment) => segment.trim())
          .filter(Boolean)
          .forEach(maybeAdd);
      });
  });

  return Array.from(areaSet).sort((a, b) => b.length - a.length);
};

const detectPropertyAreaFilter = (prompt = '', listings = [], countryName = '') => {
  const text = normalizeTourismText(prompt);
  const areaCandidates = collectPropertyAreaCandidates(listings, countryName);
  return areaCandidates.find((area) => containsTourismWholePhrase(text, area)) || null;
};

const normalizeNumericString = (value = '') => String(value || '').replace(/,/g, '').trim();

const parseAmountWithSuffix = (value = '', suffix = '') => {
  const numeric = Number(normalizeNumericString(value));
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const normalizedSuffix = String(suffix || '').trim().toLowerCase();
  if (normalizedSuffix === 'k' || normalizedSuffix === 'thousand') return numeric * 1000;
  if (normalizedSuffix === 'm' || normalizedSuffix === 'million') return numeric * 1000000;
  if (normalizedSuffix === 'b' || normalizedSuffix === 'billion') return numeric * 1000000000;
  return numeric;
};

const toSqm = (amount, unit = 'sqm') => {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const normalizedUnit = String(unit || 'sqm').toLowerCase();
  if (normalizedUnit.includes('acre')) return numeric * 4046.8564224;
  if (normalizedUnit.includes('sqft') || normalizedUnit.includes('sq ft') || normalizedUnit.includes('square feet')) return numeric * 0.092903;
  return numeric;
};

export const detectPropertyPriceFilter = (prompt = '') => {
  const text = String(prompt || '');
  const normalized = normalizeTourismText(text);
  const betweenMatch =
    text.match(new RegExp(`(?:between|from)\\s*${PROPERTY_PRICE_AMOUNT_PATTERN}\\s*(?:and|to)\\s*${PROPERTY_PRICE_AMOUNT_PATTERN}`, 'i'))
    || text.match(new RegExp(`${PROPERTY_PRICE_AMOUNT_PATTERN}\\s*(?:-|–|—|to)\\s*${PROPERTY_PRICE_AMOUNT_PATTERN}`, 'i'));
  if (betweenMatch) {
    const min = parseAmountWithSuffix(betweenMatch[1], betweenMatch[2]);
    const max = parseAmountWithSuffix(betweenMatch[3], betweenMatch[4]);
    if (min != null || max != null) return { min, max, exact: null };
  }

  const exactMatch = text.match(new RegExp(`(?:exactly|equal to|priced at exactly|asking exactly)\\s*${PROPERTY_PRICE_AMOUNT_PATTERN}`, 'i'));
  if (exactMatch) {
    const exact = parseAmountWithSuffix(exactMatch[1], exactMatch[2]);
    if (exact != null) return { min: null, max: null, exact };
  }

  const underMatch = text.match(new RegExp(`(?:under|below|less than|no more than|not more than|at most|max(?:imum)?|up to|capped at)\\s*${PROPERTY_PRICE_AMOUNT_PATTERN}`, 'i'));
  if (underMatch) {
    const max = parseAmountWithSuffix(underMatch[1], underMatch[2]);
    if (max != null) return { min: null, max, exact: null };
  }

  const overMatch = text.match(new RegExp(`(?:over|above|more than|greater than|at least|min(?:imum)?|not less than|no less than|starting at|from)\\s*${PROPERTY_PRICE_AMOUNT_PATTERN}`, 'i'));
  if (overMatch) {
    const min = parseAmountWithSuffix(overMatch[1], overMatch[2]);
    if (min != null) return { min, max: null, exact: null };
  }

  if (/\b(price|budget|cost|for sale)\b/i.test(text) || /\$/.test(text) || /\b\d{5,}\b/.test(normalized)) {
    const allNumbers = [...text.matchAll(new RegExp(PROPERTY_PRICE_AMOUNT_PATTERN, 'gi'))]
      .map((match) => parseAmountWithSuffix(match[1], match[2]))
      .filter((value) => Number.isFinite(value) && value >= 1000);
    if (allNumbers.length === 1) return { min: null, max: allNumbers[0], exact: null };
  }

  return null;
};

const detectPropertySizeFilter = (prompt = '') => {
  const text = String(prompt || '');
  const explicitUnitBetweenMatch =
    text.match(new RegExp(`(?:between|from)\\s*([\\d,.]+)\\s*(${PROPERTY_SIZE_UNIT_PATTERN})\\s*(?:and|to)\\s*([\\d,.]+)\\s*(${PROPERTY_SIZE_UNIT_PATTERN})`, 'i'))
    || text.match(new RegExp(`([\\d,.]+)\\s*(${PROPERTY_SIZE_UNIT_PATTERN})\\s*(?:-|–|—|to)\\s*([\\d,.]+)\\s*(${PROPERTY_SIZE_UNIT_PATTERN})`, 'i'));
  if (explicitUnitBetweenMatch) {
    const min = toSqm(normalizeNumericString(explicitUnitBetweenMatch[1]), explicitUnitBetweenMatch[2]);
    const max = toSqm(normalizeNumericString(explicitUnitBetweenMatch[3]), explicitUnitBetweenMatch[4]);
    if (min != null || max != null) return { min, max, exact: null };
  }

  const sharedUnitBetweenMatch = text.match(new RegExp(`(?:between|from)\\s*([\\d,.]+)\\s*(?:and|to)\\s*([\\d,.]+)\\s*(${PROPERTY_SIZE_UNIT_PATTERN})`, 'i'));
  if (sharedUnitBetweenMatch) {
    const min = toSqm(normalizeNumericString(sharedUnitBetweenMatch[1]), sharedUnitBetweenMatch[3]);
    const max = toSqm(normalizeNumericString(sharedUnitBetweenMatch[2]), sharedUnitBetweenMatch[3]);
    if (min != null || max != null) return { min, max, exact: null };
  }

  const exactMatch = text.match(new RegExp(`(?:exactly|equal to)\\s*([\\d,.]+)\\s*(${PROPERTY_SIZE_UNIT_PATTERN})`, 'i'));
  if (exactMatch) {
    const exact = toSqm(normalizeNumericString(exactMatch[1]), exactMatch[2]);
    if (exact != null) return { min: null, max: null, exact };
  }

  const underMatch = text.match(new RegExp(`(?:under|below|less than|no more than|not more than|at most|max(?:imum)?|up to|smaller than)\\s*([\\d,.]+)\\s*(${PROPERTY_SIZE_UNIT_PATTERN})`, 'i'));
  if (underMatch) {
    const max = toSqm(normalizeNumericString(underMatch[1]), underMatch[2]);
    if (max != null) return { min: null, max, exact: null };
  }

  const overMatch = text.match(new RegExp(`(?:over|above|more than|greater than|at least|min(?:imum)?|not less than|no less than|larger than|bigger than)\\s*([\\d,.]+)\\s*(${PROPERTY_SIZE_UNIT_PATTERN})`, 'i'));
  if (overMatch) {
    const min = toSqm(normalizeNumericString(overMatch[1]), overMatch[2]);
    if (min != null) return { min, max: null, exact: null };
  }

  const plainMatch = text.match(new RegExp(`([\\d,.]+)\\s*(${PROPERTY_SIZE_UNIT_PATTERN})`, 'i'));
  if (plainMatch) {
    const max = toSqm(normalizeNumericString(plainMatch[1]), plainMatch[2]);
    if (max != null) return { min: null, max, exact: null };
  }

  return null;
};

const detectPropertyRoomTypes = (prompt = '') =>
  detectMappedPropertyFilters(prompt, PROPERTY_MARKET_SPECIFIC_ROOM_TYPES);

const detectPropertyConditions = (prompt = '') =>
  detectMappedPropertyFilters(prompt, PROPERTY_MARKET_CONDITION_HINTS);

const detectPropertyZoningTypes = (prompt = '') =>
  detectMappedPropertyFilters(prompt, PROPERTY_MARKET_ZONING_HINTS);

const detectPropertyRoadAccessTypes = (prompt = '') =>
  detectMappedPropertyFilters(prompt, PROPERTY_MARKET_ROAD_ACCESS_HINTS);

const detectPropertyUtilities = (prompt = '') =>
  detectMappedPropertyFilters(prompt, PROPERTY_MARKET_UTILITY_HINTS, 'key');

const getPropertyListingSize = (listing = {}) =>
  Number(isLandSaleListing(listing) ? (listing?.lot_size_sqm || 0) : (listing?.size_sqm || listing?.lot_size_sqm || 0));

const utilityTextForListing = (listing = {}) =>
  normalizeTourismText([listing?.utilities_summary, listing?.description, listing?.neighborhood_overview].filter(Boolean).join(' '));

const propertyListingHasRequestedUtility = (listing = {}, utilityKey = '') => {
  const utilitiesText = utilityTextForListing(listing);
  if (!utilitiesText) return false;
  if (utilityKey === 'any') return true;
  const matchedDefinition = PROPERTY_MARKET_UTILITY_HINTS.find((definition) => definition.key === utilityKey);
  return Boolean(matchedDefinition?.phrases?.some((phrase) => containsTourismWholePhrase(utilitiesText, phrase)));
};

export const filterPropertyMarketListings = (listings = [], filters = {}) => {
  let filtered = (listings || []).filter((listing) => listing && listing.active !== false && isSaleMarketListing(listing));

  if (filters.propertyType === 'land') filtered = filtered.filter(isLandSaleListing);
  if (filters.propertyType === 'house') filtered = filtered.filter(isHouseSaleListing);
  if (Array.isArray(filters.roomTypes) && filters.roomTypes.length) {
    const roomTypeSet = new Set(filters.roomTypes.map(normalizeListingType));
    filtered = filtered.filter((listing) => roomTypeSet.has(normalizeListingType(listing?.room_type)));
  }
  if (Array.isArray(filters.conditions) && filters.conditions.length) {
    const conditionSet = new Set(filters.conditions.map(normalizeListingType));
    filtered = filtered.filter((listing) => conditionSet.has(normalizeListingType(listing?.property_condition)));
  }
  if (Array.isArray(filters.zoningTypes) && filters.zoningTypes.length) {
    const zoningSet = new Set(filters.zoningTypes.map(normalizeListingType));
    filtered = filtered.filter((listing) => zoningSet.has(normalizeListingType(listing?.zoning_type)));
  }
  if (Array.isArray(filters.roadAccessTypes) && filters.roadAccessTypes.length) {
    const roadAccessSet = new Set(filters.roadAccessTypes.map(normalizeListingType));
    filtered = filtered.filter((listing) => roadAccessSet.has(normalizeListingType(listing?.road_access)));
  }
  if (Array.isArray(filters.utilities) && filters.utilities.length) {
    filtered = filtered.filter((listing) => filters.utilities.every((utilityKey) => propertyListingHasRequestedUtility(listing, utilityKey)));
  }
  if (hasNumericPropertyFilter(filters.bedrooms)) {
    filtered = filtered.filter((listing) => matchesNumericPropertyFilter(listing?.bedrooms, filters.bedrooms));
  }
  if (hasNumericPropertyFilter(filters.bathrooms)) {
    filtered = filtered.filter((listing) => matchesNumericPropertyFilter(listing?.bathrooms, filters.bathrooms));
  }
  if (filters.area) filtered = filtered.filter((listing) => propertyMarketBlob(listing).includes(filters.area));
  if (hasNumericPropertyFilter(filters.price)) {
    filtered = filtered.filter((listing) => matchesNumericPropertyFilter(listing?.sale_price, filters.price));
  }
  if (hasNumericPropertyFilter(filters.size)) {
    filtered = filtered.filter((listing) => matchesNumericPropertyFilter(getPropertyListingSize(listing), filters.size));
  }

  const sort = filters.sort || 'recent';
  if (sort === 'price_asc') filtered = [...filtered].sort((a, b) => Number(a?.sale_price || 0) - Number(b?.sale_price || 0));
  else if (sort === 'price_desc') filtered = [...filtered].sort((a, b) => Number(b?.sale_price || 0) - Number(a?.sale_price || 0));
  else {
    filtered = [...filtered].sort((a, b) => {
      const aTime = new Date(a?.updated_at || a?.created_at || 0).getTime();
      const bTime = new Date(b?.updated_at || b?.created_at || 0).getTime();
      return bTime - aTime;
    });
  }

  return filtered;
};

const buildCountFilterSummary = (filter = null, singular = '') => {
  if (!hasNumericPropertyFilter(filter)) return '';
  const plural = `${singular}s`;
  if (filter?.exact != null) return `with exactly ${filter.exact} ${Number(filter.exact) === 1 ? singular : plural}`;
  if (filter?.min != null && filter?.max != null) return `with between ${filter.min} and ${filter.max} ${plural}`;
  if (filter?.min != null) return `with at least ${filter.min} ${Number(filter.min) === 1 ? singular : plural}`;
  if (filter?.max != null) return `with up to ${filter.max} ${Number(filter.max) === 1 ? singular : plural}`;
  return '';
};

const buildPriceFilterSummary = (filter = null) => {
  if (!hasNumericPropertyFilter(filter)) return '';
  if (filter?.exact != null) return `priced at ${formatListingMoney(filter.exact)}`;
  if (filter?.min != null && filter?.max != null) return `priced between ${formatListingMoney(filter.min)} and ${formatListingMoney(filter.max)}`;
  if (filter?.min != null) return `priced from ${formatListingMoney(filter.min)}`;
  if (filter?.max != null) return `priced up to ${formatListingMoney(filter.max)}`;
  return '';
};

const buildSizeFilterSummary = (filter = null) => {
  if (!hasNumericPropertyFilter(filter)) return '';
  const formatSize = (value) => Math.round(Number(value));
  if (filter?.exact != null) return `at exactly ${formatSize(filter.exact)} sqm`;
  if (filter?.min != null && filter?.max != null) return `between ${formatSize(filter.min)} and ${formatSize(filter.max)} sqm`;
  if (filter?.min != null) return `from ${formatSize(filter.min)} sqm`;
  if (filter?.max != null) return `up to ${formatSize(filter.max)} sqm`;
  return '';
};

const buildPropertyMarketSummary = (filters = {}, countryName = '') => {
  const pieces = [];
  if (filters.propertyType === 'land') pieces.push('land for sale');
  else if (filters.propertyType === 'house') pieces.push('houses for sale');
  else pieces.push('properties for sale');

  if (Array.isArray(filters.roomTypes) && filters.roomTypes.length) pieces.push(`matching ${formatNaturalList(filters.roomTypes)} listings`);
  if (filters.area) pieces.push(`in ${filters.area.replace(/\b\w/g, (match) => match.toUpperCase())}`);
  const bedroomSummary = buildCountFilterSummary(filters.bedrooms, 'bedroom');
  if (bedroomSummary) pieces.push(bedroomSummary);
  const bathroomSummary = buildCountFilterSummary(filters.bathrooms, 'bathroom');
  if (bathroomSummary) pieces.push(bathroomSummary);
  const priceSummary = buildPriceFilterSummary(filters.price);
  if (priceSummary) pieces.push(priceSummary);
  const sizeSummary = buildSizeFilterSummary(filters.size);
  if (sizeSummary) pieces.push(sizeSummary);
  if (Array.isArray(filters.conditions) && filters.conditions.length) pieces.push(`in ${formatNaturalList(filters.conditions)} condition`);
  if (Array.isArray(filters.zoningTypes) && filters.zoningTypes.length) pieces.push(`with ${formatNaturalList(filters.zoningTypes)} zoning`);
  if (Array.isArray(filters.roadAccessTypes) && filters.roadAccessTypes.length) pieces.push(`with ${formatNaturalList(filters.roadAccessTypes)} access`);
  if (Array.isArray(filters.utilities) && filters.utilities.length) {
    const utilityLabels = filters.utilities
      .map((utilityKey) => PROPERTY_MARKET_UTILITY_HINTS.find((definition) => definition.key === utilityKey)?.label || utilityKey)
      .filter(Boolean);
    if (utilityLabels.length) pieces.push(`with ${formatNaturalList(utilityLabels)}`);
  }
  if (filters.sort === 'price_asc') pieces.push('sorted by lowest price first');
  if (filters.sort === 'price_desc') pieces.push('sorted by highest price first');

  return `Here are ${pieces.join(' ')} in ${countryName}.`;
};

const AGENT_META = {
  Main: {
    label: 'ISLE',
    labelKey: 'agentGeneral',
    icon: faBook,
  },
  Tourism: {
    label: 'ISLE',
    icon: faUmbrellaBeach,
  },
  Bills: {
    label: 'ISLE',
    icon: faReceipt,
  },
};

const getAgentLabel = () => 'ISLE';
const getAgentIcon = (agent) => AGENT_META[agent]?.icon || faBook;
const formatAgentMessageContent = (_agent, value) => String(value || '');

const BAJE_UI_COPY = {
  en: {
    destination: 'Destination',
    welcomeMessage: "Welcome to {{country}}! I'm your {{helper}} helper! Ask me about beaches, food, history, festivals!",
    yourCountryGuide: 'Your {{country}} Guide',
    askAboutCountry: 'Ask me about {{country}}...',
    home: 'Home',
    profile: 'Profile',
    savedChats: 'Saved Chats',
    settings: 'Settings',
    help: 'Help',
    logout: 'Logout',
    planningVisit: 'Planning a Visit',
    iAmLocal: "I'm a local",
    skip: 'Skip',
    notifications: 'Notifications',
    showHospitalityTools: 'Show Hospitality Tools',
    chooseAgent: 'Choose agent',
    agentGeneral: 'General',
    agentHospitality: 'Hospitality',
    selectedCountryFallback: 'the selected country',
    thisCountry: 'this country',
    thisProperty: 'this property',
    areaSuffix: ' in {{area}}',
    countryScopeMismatch: "This chat is currently set to {{selectedCountry}}, so I can't answer about {{mentionedCountry}} here. Switch the flag to {{mentionedCountry}} first, then ask again.",
    discoveryBudgetResultsFound: 'Here are budget-friendly registered activities{{areaSuffix}} for {{country}}.',
    discoveryPremiumResultsFound: 'Here are premium registered activities{{areaSuffix}} for {{country}}.',
    discoveryChildFriendlyResultsFound: 'Here are child-friendly registered activities{{areaSuffix}} for {{country}}.',
    discoveryAdventureResultsFound: 'Here are adventure-focused registered activities{{areaSuffix}} for {{country}}.',
    discoveryTonightResultsFound: 'Here are registered activities that look like a good fit for tonight{{areaSuffix}} in {{country}}.',
    discoveryHalfDayResultsFound: 'Here are half-day registered activities{{areaSuffix}} for {{country}}.',
    discoveryHiddenGemsResultsFound: 'Here are registered hidden-gem style activities{{areaSuffix}} for {{country}}.',
    discoveryResultsFound: 'Here are registered activities{{areaSuffix}} for {{country}}.',
    noRegisteredActivitiesYet: "I couldn't find matching registered activities in {{country}} yet.",
    propertyResultsFound: 'Here are sale listings that match your request in {{country}}.',
    noSaleListingsYet: "I couldn't find matching sale listings in {{country}} yet.",
    landForSale: 'Land for Sale',
    housesForSale: 'Houses for Sale',
    propertiesForSale: 'Properties for Sale',
    selectListingToOpenRealtorCard: "Select a listing to open the registered realtor's WhatsApp card.",
    loadingProperties: 'Loading properties...',
    noMatchingProperties: 'No matching properties are available right now. Try adjusting the budget, area, or property type.',
    skipPropertyMarket: 'No problem. We can skip the property market for now.',
    propertyInterestTitle: 'Interest in buying a property?',
    propertyInterestBrowseDescription: 'Browse current houses and land on the market and connect with the registered realtor on WhatsApp.',
    propertyInterestLocalDescription: 'We can show what is currently on the market first, then continue with your staycation planning.',
    connectWithRealtor: 'Connect with the realtor',
    reachOutAboutProperty: 'Reach out on WhatsApp about {{property}}.',
    chatWithRealtor: 'Chat with Realtor',
    contactRealtor: 'Contact Realtor',
    interestedInProperty: "Hi, I'm interested in {{property}}. Could you share more details?",
  },
  es: {
    destination: 'Destino',
    welcomeMessage: 'Bienvenido a {{country}}. Soy tu asistente {{helper}}. Preguntame sobre playas, comida, historia y festivales.',
    yourCountryGuide: 'Tu guia de {{country}}',
    askAboutCountry: 'Preguntame sobre {{country}}...',
    home: 'Inicio',
    profile: 'Perfil',
    savedChats: 'Chats guardados',
    settings: 'Configuracion',
    help: 'Ayuda',
    logout: 'Cerrar sesion',
    planningVisit: 'Planear una visita',
    iAmLocal: 'Soy local',
    skip: 'Omitir',
    notifications: 'Notificaciones',
    showHospitalityTools: 'Mostrar herramientas de hospitalidad',
    chooseAgent: 'Elegir agente',
    agentGeneral: 'General',
    agentHospitality: 'Hospitalidad',
    selectedCountryFallback: 'el pais seleccionado',
    thisCountry: 'este pais',
    thisProperty: 'esta propiedad',
    areaSuffix: ' en {{area}}',
    countryScopeMismatch: 'Este chat esta configurado actualmente en {{selectedCountry}}, asi que no puedo responder aqui sobre {{mentionedCountry}}. Cambia la bandera a {{mentionedCountry}} primero y vuelve a preguntar.',
    discoveryBudgetResultsFound: 'Aqui tienes actividades registradas economicas{{areaSuffix}} para {{country}}.',
    discoveryPremiumResultsFound: 'Aqui tienes actividades registradas premium{{areaSuffix}} para {{country}}.',
    discoveryChildFriendlyResultsFound: 'Aqui tienes actividades registradas aptas para ninos{{areaSuffix}} para {{country}}.',
    discoveryAdventureResultsFound: 'Aqui tienes actividades registradas de aventura{{areaSuffix}} para {{country}}.',
    discoveryTonightResultsFound: 'Aqui tienes actividades registradas que parecen una buena opcion para esta noche{{areaSuffix}} en {{country}}.',
    discoveryHalfDayResultsFound: 'Aqui tienes actividades registradas de medio dia{{areaSuffix}} para {{country}}.',
    discoveryHiddenGemsResultsFound: 'Aqui tienes actividades registradas estilo joya escondida{{areaSuffix}} para {{country}}.',
    discoveryResultsFound: 'Aqui tienes actividades registradas{{areaSuffix}} para {{country}}.',
    noRegisteredActivitiesYet: 'Todavia no pude encontrar actividades registradas que coincidan en {{country}}.',
    propertyResultsFound: 'Aqui tienes anuncios de venta que coinciden con tu solicitud en {{country}}.',
    noSaleListingsYet: 'Todavia no pude encontrar anuncios de venta que coincidan en {{country}}.',
    landForSale: 'Terrenos en venta',
    housesForSale: 'Casas en venta',
    propertiesForSale: 'Propiedades en venta',
    selectListingToOpenRealtorCard: 'Selecciona una propiedad para abrir la tarjeta de WhatsApp del agente registrado.',
    loadingProperties: 'Cargando propiedades...',
    noMatchingProperties: 'No hay propiedades coincidentes disponibles en este momento. Intenta ajustar el presupuesto, la zona o el tipo de propiedad.',
    skipPropertyMarket: 'No hay problema. Podemos omitir el mercado inmobiliario por ahora.',
    propertyInterestTitle: 'Te interesa comprar una propiedad?',
    propertyInterestBrowseDescription: 'Explora las casas y los terrenos disponibles en el mercado y conecta con el agente registrado por WhatsApp.',
    propertyInterestLocalDescription: 'Primero podemos mostrarte lo que hay en el mercado y luego continuar con la planificacion de tu staycation.',
    connectWithRealtor: 'Conectar con el agente',
    reachOutAboutProperty: 'Escribe por WhatsApp sobre {{property}}.',
    chatWithRealtor: 'Chatear con agente',
    contactRealtor: 'Contactar al agente',
    interestedInProperty: 'Hola, me interesa {{property}}. Podrias compartir mas detalles?',
  },
  fr: {
    destination: 'Destination',
    welcomeMessage: 'Bienvenue a {{country}}. Je suis votre assistant {{helper}}. Demandez-moi des informations sur les plages, la cuisine, lhistoire et les festivals.',
    yourCountryGuide: 'Votre guide de {{country}}',
    askAboutCountry: 'Demandez-moi des informations sur {{country}}...',
    home: 'Accueil',
    profile: 'Profil',
    savedChats: 'Chats enregistres',
    settings: 'Parametres',
    help: 'Aide',
    logout: 'Se deconnecter',
    planningVisit: 'Planifier une visite',
    iAmLocal: 'Je suis local',
    skip: 'Passer',
    notifications: 'Notifications',
    showHospitalityTools: "Afficher les outils d'hospitalite",
    chooseAgent: 'Choisir un agent',
    agentGeneral: 'General',
    agentHospitality: 'Hospitalite',
    selectedCountryFallback: 'le pays selectionne',
    thisCountry: 'ce pays',
    thisProperty: 'ce bien',
    areaSuffix: ' a {{area}}',
    countryScopeMismatch: 'Ce chat est actuellement regle sur {{selectedCountry}}, donc je ne peux pas repondre ici au sujet de {{mentionedCountry}}. Basculez dabord le drapeau sur {{mentionedCountry}}, puis reposez votre question.',
    discoveryBudgetResultsFound: 'Voici des activites enregistrees abordables{{areaSuffix}} pour {{country}}.',
    discoveryPremiumResultsFound: 'Voici des activites enregistrees premium{{areaSuffix}} pour {{country}}.',
    discoveryChildFriendlyResultsFound: 'Voici des activites enregistrees adaptees aux enfants{{areaSuffix}} pour {{country}}.',
    discoveryAdventureResultsFound: "Voici des activites enregistrees axees sur l'aventure{{areaSuffix}} pour {{country}}.",
    discoveryTonightResultsFound: 'Voici des activites enregistrees qui semblent bien adaptees pour ce soir{{areaSuffix}} a {{country}}.',
    discoveryHalfDayResultsFound: 'Voici des activites enregistrees pour une demi-journee{{areaSuffix}} pour {{country}}.',
    discoveryHiddenGemsResultsFound: 'Voici des activites enregistrees de type joyaux caches{{areaSuffix}} pour {{country}}.',
    discoveryResultsFound: 'Voici des activites enregistrees{{areaSuffix}} pour {{country}}.',
    noRegisteredActivitiesYet: "Je n'ai pas encore trouve d'activites enregistrees correspondantes a {{country}}.",
    propertyResultsFound: 'Voici des annonces de vente qui correspondent a votre demande a {{country}}.',
    noSaleListingsYet: "Je n'ai pas encore trouve d'annonces de vente correspondantes a {{country}}.",
    landForSale: 'Terrains a vendre',
    housesForSale: 'Maisons a vendre',
    propertiesForSale: 'Biens a vendre',
    selectListingToOpenRealtorCard: "Selectionnez une annonce pour ouvrir la carte WhatsApp de l'agent immobilier enregistre.",
    loadingProperties: 'Chargement des biens...',
    noMatchingProperties: "Aucun bien correspondant n'est disponible pour le moment. Essayez d'ajuster le budget, la zone ou le type de bien.",
    skipPropertyMarket: 'Aucun probleme. Nous pouvons ignorer le marche immobilier pour le moment.',
    propertyInterestTitle: "Vous souhaitez acheter un bien ?",
    propertyInterestBrowseDescription: "Parcourez les maisons et terrains actuellement sur le marche et contactez l'agent immobilier enregistre sur WhatsApp.",
    propertyInterestLocalDescription: "Nous pouvons d'abord vous montrer ce qui est actuellement sur le marche, puis continuer la planification de votre staycation.",
    connectWithRealtor: "Contacter l'agent",
    reachOutAboutProperty: 'Envoyez un message WhatsApp a propos de {{property}}.',
    chatWithRealtor: "Discuter avec l'agent",
    contactRealtor: "Contacter l'agent",
    interestedInProperty: 'Bonjour, je suis interesse par {{property}}. Pourriez-vous partager plus de details ?',
  },
  ht: {
    destination: 'Destinasyon',
    welcomeMessage: 'Byenveni nan {{country}}. Mwen se asistan {{helper}} ou. Mande m sou plaj, manje, listwa ak festival.',
    yourCountryGuide: 'Gid ou pou {{country}}',
    askAboutCountry: 'Mande m sou {{country}}...',
    home: 'Akey',
    profile: 'Pwofil',
    savedChats: 'Konvesasyon sove',
    settings: 'Paramet',
    help: 'Ed',
    logout: 'Dekonekte',
    planningVisit: 'Planifye yon vizit',
    iAmLocal: 'Mwen se yon lokal',
    skip: 'Sote',
    notifications: 'Notifikasyon',
    showHospitalityTools: 'Montre zouti ospitalite yo',
    chooseAgent: 'Chwazi ajan',
    agentGeneral: 'Jeneral',
    agentHospitality: 'Ospitalite',
    selectedCountryFallback: 'peyi ki chwazi a',
    thisCountry: 'peyi sa a',
    thisProperty: 'pwopriyete sa a',
    areaSuffix: ' nan {{area}}',
    countryScopeMismatch: 'Chat sa a sou {{selectedCountry}} kounye a, kidonk mwen pa ka reponn sou {{mentionedCountry}} isit la. Chanje drapo a pou {{mentionedCountry}} avan epi mande anko.',
    discoveryBudgetResultsFound: 'Men aktivite anrejistre ki bon mache{{areaSuffix}} pou {{country}}.',
    discoveryPremiumResultsFound: 'Men aktivite anrejistre premium{{areaSuffix}} pou {{country}}.',
    discoveryChildFriendlyResultsFound: 'Men aktivite anrejistre ki bon pou timoun{{areaSuffix}} pou {{country}}.',
    discoveryAdventureResultsFound: 'Men aktivite anrejistre ki chita sou avanti{{areaSuffix}} pou {{country}}.',
    discoveryTonightResultsFound: 'Men aktivite anrejistre ki sanble bon pou aswe a{{areaSuffix}} nan {{country}}.',
    discoveryHalfDayResultsFound: 'Men aktivite anrejistre pou demi jounen{{areaSuffix}} pou {{country}}.',
    discoveryHiddenGemsResultsFound: 'Men aktivite anrejistre kalite hidden gem{{areaSuffix}} pou {{country}}.',
    discoveryResultsFound: 'Men aktivite anrejistre{{areaSuffix}} pou {{country}}.',
    noRegisteredActivitiesYet: 'Mwen poko jwenn aktivite anrejistre ki mache ak sa a nan {{country}}.',
    propertyResultsFound: 'Men anons vann ki mache ak sa ou mande a nan {{country}}.',
    noSaleListingsYet: 'Mwen poko jwenn anons vann ki mache ak sa a nan {{country}}.',
    landForSale: 'Te pou vann',
    housesForSale: 'Kay pou vann',
    propertiesForSale: 'Pwopriyete pou vann',
    selectListingToOpenRealtorCard: 'Chwazi yon anons pou louvri kat WhatsApp ajan imobilye ki anrejistre a.',
    loadingProperties: 'Ap chaje pwopriyete yo...',
    noMatchingProperties: 'Pa gen pwopriyete ki matche ki disponib kounye a. Eseye ajiste bidje a, zon nan, oswa kalite pwopriyete a.',
    skipPropertyMarket: 'Pa gen pwoblem. Nou ka sote mache pwopriyete a pou kounye a.',
    propertyInterestTitle: 'Ou enterese achte yon pwopriyete?',
    propertyInterestBrowseDescription: 'Gade kay ak te ki sou mache a kounye a epi konekte ak ajan imobilye ki anrejistre a sou WhatsApp.',
    propertyInterestLocalDescription: 'Nou ka montre w sa ki sou mache a anvan, epi apre sa n ap kontinye ak planifikasyon staycation ou.',
    connectWithRealtor: 'Konekte ak ajan an',
    reachOutAboutProperty: 'Ekri sou WhatsApp sou {{property}}.',
    chatWithRealtor: 'Pale ak ajan an',
    contactRealtor: 'Kontakte ajan an',
    interestedInProperty: 'Bonjou, mwen enterese nan {{property}}. Eske ou ka pataje plis detay?',
  },
  nl: {
    destination: 'Bestemming',
    welcomeMessage: 'Welkom in {{country}}. Ik ben je {{helper}} gids. Vraag me naar stranden, eten, geschiedenis en festivals.',
    yourCountryGuide: 'Jouw gids voor {{country}}',
    askAboutCountry: 'Vraag me over {{country}}...',
    home: 'Home',
    profile: 'Profiel',
    savedChats: 'Opgeslagen chats',
    settings: 'Instellingen',
    help: 'Hulp',
    logout: 'Uitloggen',
    planningVisit: 'Bezoek plannen',
    iAmLocal: 'Ik ben lokaal',
    skip: 'Overslaan',
    notifications: 'Meldingen',
    showHospitalityTools: 'Gastvrijheidstools tonen',
    chooseAgent: 'Agent kiezen',
    agentGeneral: 'Algemeen',
    agentHospitality: 'Gastvrijheid',
    selectedCountryFallback: 'het geselecteerde land',
    thisCountry: 'dit land',
    thisProperty: 'dit pand',
    areaSuffix: ' in {{area}}',
    countryScopeMismatch: 'Deze chat staat momenteel op {{selectedCountry}}, dus ik kan hier geen antwoord geven over {{mentionedCountry}}. Zet eerst de vlag op {{mentionedCountry}} en vraag het daarna opnieuw.',
    discoveryBudgetResultsFound: 'Hier zijn budgetvriendelijke geregistreerde activiteiten{{areaSuffix}} voor {{country}}.',
    discoveryPremiumResultsFound: 'Hier zijn premium geregistreerde activiteiten{{areaSuffix}} voor {{country}}.',
    discoveryChildFriendlyResultsFound: 'Hier zijn kindvriendelijke geregistreerde activiteiten{{areaSuffix}} voor {{country}}.',
    discoveryAdventureResultsFound: 'Hier zijn avontuurlijke geregistreerde activiteiten{{areaSuffix}} voor {{country}}.',
    discoveryTonightResultsFound: 'Hier zijn geregistreerde activiteiten die goed passen voor vanavond{{areaSuffix}} in {{country}}.',
    discoveryHalfDayResultsFound: 'Hier zijn geregistreerde halfdaagse activiteiten{{areaSuffix}} voor {{country}}.',
    discoveryHiddenGemsResultsFound: 'Hier zijn geregistreerde hidden-gem activiteiten{{areaSuffix}} voor {{country}}.',
    discoveryResultsFound: 'Hier zijn geregistreerde activiteiten{{areaSuffix}} voor {{country}}.',
    noRegisteredActivitiesYet: 'Ik kon nog geen passende geregistreerde activiteiten vinden in {{country}}.',
    propertyResultsFound: 'Hier zijn koopaanbiedingen die passen bij je verzoek in {{country}}.',
    noSaleListingsYet: 'Ik kon nog geen passende koopaanbiedingen vinden in {{country}}.',
    landForSale: 'Grond te koop',
    housesForSale: 'Huizen te koop',
    propertiesForSale: 'Panden te koop',
    selectListingToOpenRealtorCard: 'Selecteer een woning om de geregistreerde WhatsApp-kaart van de makelaar te openen.',
    loadingProperties: 'Panden laden...',
    noMatchingProperties: 'Er zijn nu geen passende panden beschikbaar. Probeer het budget, gebied of type pand aan te passen.',
    skipPropertyMarket: 'Geen probleem. We kunnen de vastgoedmarkt nu overslaan.',
    propertyInterestTitle: 'Interesse in het kopen van een woning?',
    propertyInterestBrowseDescription: 'Bekijk de huizen en percelen die nu op de markt zijn en neem via WhatsApp contact op met de geregistreerde makelaar.',
    propertyInterestLocalDescription: 'We kunnen eerst laten zien wat er nu op de markt is en daarna doorgaan met het plannen van je staycation.',
    connectWithRealtor: 'Contact met makelaar',
    reachOutAboutProperty: 'Stuur een WhatsApp-bericht over {{property}}.',
    chatWithRealtor: 'Chat met makelaar',
    contactRealtor: 'Contacteer makelaar',
    interestedInProperty: 'Hoi, ik ben geinteresseerd in {{property}}. Kun je meer details delen?',
  },
  pap: {
    destination: 'Destinashon',
    welcomeMessage: 'Bon bini na {{country}}. Mi ta bo ayudante {{helper}}. Puntra mi tokante playa, kuminda, historia i festival.',
    yourCountryGuide: 'Bo guia pa {{country}}',
    askAboutCountry: 'Puntra mi tokante {{country}}...',
    home: 'Kas',
    profile: 'Perfil',
    savedChats: 'Chatnan warda',
    settings: 'Ajustenan',
    help: 'Ayudo',
    logout: 'Sali for di seshon',
    planningVisit: 'Plania un bishita',
    iAmLocal: 'Mi ta lokal',
    skip: 'Laga pasa',
    notifications: 'Notifikashon',
    showHospitalityTools: 'Mustra hermentnan di ospitalidat',
    chooseAgent: 'Skohe agente',
    agentGeneral: 'General',
    agentHospitality: 'Ospitalidat',
    selectedCountryFallback: 'e pais skohe',
    thisCountry: 'e pais aki',
    thisProperty: 'e propiedad aki',
    areaSuffix: ' na {{area}}',
    countryScopeMismatch: 'E chat aki ta pone riba {{selectedCountry}} awor, asina mi no por kontesta tokante {{mentionedCountry}} aki. Kambia e bandera pa {{mentionedCountry}} prome, despues puntra atrobe.',
    discoveryBudgetResultsFound: 'Aki tin aktividatnan registra ku ta ekonomiko{{areaSuffix}} pa {{country}}.',
    discoveryPremiumResultsFound: 'Aki tin aktividatnan registra premium{{areaSuffix}} pa {{country}}.',
    discoveryChildFriendlyResultsFound: 'Aki tin aktividatnan registra amigabel ku mucha{{areaSuffix}} pa {{country}}.',
    discoveryAdventureResultsFound: 'Aki tin aktividatnan registra di aventura{{areaSuffix}} pa {{country}}.',
    discoveryTonightResultsFound: 'Aki tin aktividatnan registra ku ta parse bon pa anochi{{areaSuffix}} na {{country}}.',
    discoveryHalfDayResultsFound: 'Aki tin aktividatnan registra pa mitar dia{{areaSuffix}} pa {{country}}.',
    discoveryHiddenGemsResultsFound: 'Aki tin aktividatnan registra estilo hidden gem{{areaSuffix}} pa {{country}}.',
    discoveryResultsFound: 'Aki tin aktividatnan registra{{areaSuffix}} pa {{country}}.',
    noRegisteredActivitiesYet: 'Mi no a por haña aktividatnan registra ku ta kombina ainda na {{country}}.',
    propertyResultsFound: 'Aki tin anuncionan di benta ku ta kombina ku bo petishon na {{country}}.',
    noSaleListingsYet: 'Mi no a por haña anuncionan di benta ku ta kombina ainda na {{country}}.',
    landForSale: 'Tereno pa bende',
    housesForSale: 'Kasnan pa bende',
    propertiesForSale: 'Propiedatnan pa bende',
    selectListingToOpenRealtorCard: 'Skohe un anuncio pa habri e karchi di WhatsApp di e realtor registra.',
    loadingProperties: 'Ta karga propiedatnan...',
    noMatchingProperties: 'No tin propiedatnan ku ta kombina disponibel aworaki. Purba ahusta e presupuesto, area of tipo di propiedad.',
    skipPropertyMarket: 'No tin problema. Nos por laga e merkado di propiedat pa awor.',
    propertyInterestTitle: 'Bo tin interes pa kumpra un propiedad?',
    propertyInterestBrowseDescription: 'Mira e kasnan i terenonan ku ta riba merkado awor i konekta ku e realtor registra via WhatsApp.',
    propertyInterestLocalDescription: 'Nos por mustra bo promé kiko ta riba merkado awor, i despues sigui ku bo planifikashon di staycation.',
    connectWithRealtor: 'Konekt ku realtor',
    reachOutAboutProperty: 'Manda un WhatsApp tokante {{property}}.',
    chatWithRealtor: 'Chat ku realtor',
    contactRealtor: 'Kontakta realtor',
    interestedInProperty: 'Halo, mi ta interesa den {{property}}. Bo por komparti mas detaye?',
  },
};

const interpolateBajeText = (text, values = {}) =>
  String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => {
    const value = values[key];
    return value === undefined || value === null ? '' : String(value);
  });

const createAssistantCardMessage = (payload = {}) => ({
  id: uuidv4(),
  role: 'assistant',
  created_at: new Date().toISOString(),
  ...payload,
});

const DEFAULT_SELECTED_COUNTRY = CARIBBEAN_COUNTRIES[0] || {
  name: 'Barbados',
  key: 'barbados',
  nickname: 'Bajan',
  nationality: 'Barbadian',
  flagUrl: 'https://flagcdn.com/w320/bb.png',
};

const COUNTRY_NAME_ALIASES = [
  { canonical: 'Bermuda', aliases: ['bermuda', 'bermudian'] },
  { canonical: 'Antigua & Barbuda', aliases: ['antigua', 'antigua and barbuda', 'antigua & barbuda'] },
  { canonical: 'Trinidad & Tobago', aliases: ['trinidad', 'tobago', 'trinidad and tobago', 'trinidad & tobago'] },
  { canonical: 'Saint Lucia', aliases: ['saint lucia', 'st lucia', 'st. lucia'] },
  { canonical: 'Saint Vincent', aliases: ['saint vincent', 'st vincent', 'st. vincent', 'saint vincent and the grenadines', 'st vincent and the grenadines'] },
  { canonical: 'Saint Kitts & Nevis', aliases: ['saint kitts', 'st kitts', 'st. kitts', 'nevis', 'saint kitts and nevis', 'saint kitts & nevis'] },
  { canonical: 'Saint Martin', aliases: ['saint martin', 'st martin', 'st. martin'] },
  { canonical: 'Saint Barthelemy', aliases: ['saint barthelemy', 'st barthelemy', 'st. barthelemy', 'saint barth', 'st barth', 'st. barth'] },
  { canonical: 'US Virgin Islands', aliases: ['us virgin islands', 'u s virgin islands', 'u.s. virgin islands', 'american virgin islands'] },
  { canonical: 'British Virgin Islands', aliases: ['british virgin islands', 'bvi'] },
  { canonical: 'Turks & Caicos', aliases: ['turks and caicos', 'turks & caicos', 'turks caicos'] },
  { canonical: 'Sint Maarten', aliases: ['sint maarten', 'st maarten', 'st. maarten'] },
  { canonical: 'Sint Eustatius', aliases: ['sint eustatius', 'st eustatius', 'st. eustatius', 'statia'] },
  { canonical: 'Curacao', aliases: ['curacao', 'curaçao'] },
  { canonical: 'Dominican Republic', aliases: ['dominican republic', 'dr'] },
  { canonical: 'Puerto Rico', aliases: ['puerto rico'] },
  { canonical: 'Cayman Islands', aliases: ['cayman islands', 'cayman'] },
  { canonical: 'French Guiana', aliases: ['french guiana'] },
];

const COUNTRY_SCOPE_CATALOG = (() => {
  const catalog = new Map();
  (CARIBBEAN_COUNTRIES || []).forEach((country) => {
    const canonical = String(country?.name || '').trim();
    if (!canonical) return;
    const bucket = new Set([canonical, country?.key, country?.nickname, country?.nationality].filter(Boolean).map((value) => normalizeTourismText(value)));
    const aliasRecord = COUNTRY_NAME_ALIASES.find((entry) => normalizeTourismText(entry.canonical) === normalizeTourismText(canonical));
    (aliasRecord?.aliases || []).forEach((alias) => bucket.add(normalizeTourismText(alias)));
    catalog.set(canonical, Array.from(bucket).filter(Boolean));
  });
  return Array.from(catalog.entries()).map(([canonical, aliases]) => ({ canonical, aliases }));
})();

const detectCrossCountryMention = (prompt = '', selectedCountryName = '') => {
  const normalizedSelected = normalizeTourismText(selectedCountryName);
  const normalizedPrompt = normalizeTourismText(prompt);
  if (!normalizedPrompt || !normalizedSelected) return null;

  for (const country of COUNTRY_SCOPE_CATALOG) {
    if (normalizeTourismText(country.canonical) === normalizedSelected) continue;
    if (country.aliases.some((alias) => alias && containsTourismWholePhrase(normalizedPrompt, alias))) {
      return country.canonical;
    }
  }
  return null;
};

const resolveStoredSelectedCountry = () => {
  try {
    const raw = localStorage.getItem('selected_country');
    if (!raw) return DEFAULT_SELECTED_COUNTRY;
    const parsed = JSON.parse(raw);
    const parsedKey = String(parsed?.key || '').trim().toLowerCase();
    if (parsedKey) {
      const known = CARIBBEAN_COUNTRIES.find((country) => String(country?.key || '').trim().toLowerCase() === parsedKey);
      if (known) return known;
    }
    const parsedName = String(parsed?.name || '').trim().toLowerCase();
    if (parsedName) {
      const known = CARIBBEAN_COUNTRIES.find((country) => String(country?.name || '').trim().toLowerCase() === parsedName);
      if (known) return known;
    }
  } catch {}
  return DEFAULT_SELECTED_COUNTRY;
};

// Quick frontend match just to send a helpful activityId hint to the backend
const findBestRegisteredActivityMatch = (activities = [], prompt = '') => {
  const needle = normalizeTourismText(prompt);
  if (!needle) return null;

  const ranked = (activities || [])
    .filter((a) => a && a.active !== false)
    .map((a) => {
      const title = normalizeTourismText(a?.title || a?.name || '');
      if (!title) return { activity: a, score: 0, exact: false };

      let score = 0;
      if (needle.includes(title)) score += 120;
      if (title.includes(needle)) score += 80;

      const titleWords = title.split(' ').filter(Boolean);
      const overlap = titleWords.filter((word) => word.length > 2 && needle.includes(word)).length;
      score += overlap * 12;

      return {
        activity: a,
        score,
        exact: needle === title,
      };
    })
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  if (!best) return null;
  if (best.exact) return best;
  return best.score >= 24 ? best : null;
};

const escapeTourismRegExp = (value = '') => String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildTourismWordBoundaryRegex = (phrase = '') => {
  const normalized = normalizeTourismText(phrase);
  if (!normalized) return null;
  const pattern = normalized.split(' ').map(escapeTourismRegExp).join('\\s+');
  return new RegExp(`(^|\\s)${pattern}(?=\\s|$)`, 'i');
};

const containsTourismWholePhrase = (text = '', phrase = '') => {
  const rx = buildTourismWordBoundaryRegex(phrase);
  return rx ? rx.test(normalizeTourismText(text)) : false;
};

const normalizeCountryName = (value = '') => String(value || '').trim().toLowerCase();

const getCountryScopedActivities = (activities = [], countryName = '') => {
  const normalizedCountry = normalizeCountryName(countryName);
  return (activities || []).filter((activity) => {
    if (!activity || activity.active === false) return false;
    const activityCountry = normalizeCountryName(activity?.country);
    if (!normalizedCountry) return !!activityCountry;
    return activityCountry === normalizedCountry;
  });
};

const buildGMapsEmbedUrl = (query = '') => {
  const clean = String(query || '').trim();
  if (!clean) return null;
  return `https://www.google.com/maps?q=${encodeURIComponent(clean)}&output=embed`;
};

const extractPlaceQuery = (text = '') => {
  let cleaned = String(text || '').trim();
  cleaned = cleaned.replace(/^(hi|hello|hey|please|can\s+you|could\s+you|would\s+you|i\s+want\s+to\s+know|i\s+was\s+wondering(?:\s+if\s+you\s+could)?|do\s+you\s+know)\s+/i, '');
  cleaned = cleaned.replace(/^(tell\s+me(?:\s+about)?|what\s+are|what\s+is|what's|who\s+is|who's|where\s+are|where\s+is|where's|give\s+me(?:\s+some)?\s+info(?:rmation)?\s+on|info\s+on|information\s+on|about|show\s+me)\s+/i, '');
  return cleaned.replace(/\?+$/g, '').trim();
};

const isTourismLocationIntent = (text = '') =>
  /\b(where|location|located|address|directions?|how\s+to\s+get|how\s+do\s+i\s+get|map|near\s+me|nearest|navigate|route\s+to|take\s+me\s+to|show\s+me\s+(it|them)\s+on\s+the\s+map|show\s+on\s+map|where\s+exactly)\b/i.test(
    String(text || '')
  );

const FRONTEND_DISCOVERY_KEYWORDS = {
  LIST: ['activities in', 'things to do', 'list activities', 'give me activities', 'show activities', 'top activities', 'best activities', 'list 5', 'top 5', 'best 5', 'recommendations', 'ideas for'],
  CHILD_FRIENDLY: ['child friendly', 'kid friendly', 'kids', 'children', 'family', 'family friendly', 'for kids', 'toddler'],
  CHEAPEST: ['cheapest', 'lowest price', 'most affordable', 'least expensive'],
  BUDGET: ['cheap', 'budget', 'affordable', 'low cost', 'inexpensive', 'free', 'not expensive'],
  LUXURY: ['luxury', 'luxurious', 'vip', 'premium', 'exclusive', 'high end', 'fancy'],
  MOST_EXPENSIVE: ['most expensive', 'highest price', 'priciest', 'splurge'],
  ADVENTURE: ['adventure', 'extreme', 'jet ski', 'jetski', 'snorkel', 'dive', 'surf', 'atv', 'zipline', 'hike', 'hiking', 'safari', 'scuba', 'watersports'],
  FOOD: ['food', 'eat', 'restaurant', 'seafood', 'rum', 'foodie', 'culinary', 'grub', 'eats', 'dining', 'dinner', 'lunch', 'breakfast', 'cafe', 'street food'],
  CULTURE: ['culture', 'cultural', 'history', 'historical', 'museum', 'heritage', 'art', 'monument', 'architecture'],
  NIGHTLIFE: ['nightlife', 'party', 'club', 'bar', 'night out', 'drinks', 'pub', 'dancing', 'clubbing'],
  BEACH: ['beach', 'beaches', 'swim', 'turtle', 'catamaran', 'ocean', 'sea', 'sand', 'coast'],
  TONIGHT: ['tonight', 'this evening', 'later tonight'],
  HALF_DAY: ['half day', 'half-day', 'few hours', 'short tour'],
  HIDDEN_GEMS: ['hidden gems', 'hidden gem', 'local favorite', 'local favourites', 'off the beaten path', 'underrated', 'secret spot', 'not crowded'],
};

const tourismActivityBlob = (activity = {}) =>
  normalizeTourismText(
    [
      activity.title,
      activity.name,
      activity.category,
      activity.short_description,
      activity.meeting_point_text,
      activity.meeting_point_address,
      activity.location_name,
      Array.isArray(activity.highlights) ? activity.highlights.join(' ') : activity.highlights,
      Array.isArray(activity.what_to_bring) ? activity.what_to_bring.join(' ') : activity.what_to_bring,
      activity.difficulty,
      typeof activity.metadata === 'string' ? activity.metadata : JSON.stringify(activity.metadata || {}),
    ]
      .filter(Boolean)
      .join(' ')
  );

const detectDiscoveryIntentsFrontend = (prompt = '') => {
  const text = normalizeTourismText(prompt);
  return Object.entries(FRONTEND_DISCOVERY_KEYWORDS)
    .filter(([, words]) => words.some((word) => containsTourismWholePhrase(text, word)))
    .map(([key]) => key);
};

const looksLikeDiscoveryPromptFrontend = (prompt = '') => {
  const text = normalizeTourismText(prompt);
  const discoveryPhrases = [
    'activities', 'things to do', 'experiences', 'tours', 'adventure', 'nightlife', 'food',
    'culture', 'beach', 'hidden gem', 'family friendly', 'kid friendly', 'cheap', 'luxury',
    'best activities', 'cheapest activities', 'half day', 'tonight', 'recommendations', 'ideas for',
  ];
  return discoveryPhrases.some((phrase) => containsTourismWholePhrase(text, phrase));
};

const extractMetadataValues = (metadata) => {
  if (metadata == null) return [];
  if (typeof metadata === 'string') {
    try {
      const parsed = JSON.parse(metadata);
      return extractMetadataValues(parsed);
    } catch {
      return [metadata];
    }
  }
  if (Array.isArray(metadata)) return metadata.flatMap(extractMetadataValues);
  if (typeof metadata === 'object') return Object.values(metadata).flatMap(extractMetadataValues);
  return [String(metadata)];
};

const collectActivityAreaCandidates = (activities = [], countryName = '') => {
  const country = normalizeTourismText(countryName);
  const areaSet = new Set();
  const maybeAdd = (value) => {
    let cleaned = normalizeTourismText(value);
    if (country) {
      cleaned = cleaned.replace(new RegExp(`\\b${escapeTourismRegExp(country)}\\b`, 'g'), ' ');
    }
    cleaned = cleaned.replace(/\b(the)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned || cleaned.length < 3 || cleaned.length > 40) return;
    const wordCount = cleaned.split(' ').filter(Boolean).length;
    if (wordCount > 5) return;
    if (!/[a-z]/.test(cleaned)) return;
    areaSet.add(cleaned);
  };

  (activities || []).forEach((activity) => {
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
          .forEach(maybeAdd);
      });
  });

  return Array.from(areaSet).sort((a, b) => b.length - a.length);
};

const detectDiscoveryAreaFrontend = (prompt = '', activities = [], countryName = '') => {
  const text = normalizeTourismText(prompt);
  const areaCandidates = collectActivityAreaCandidates(activities, countryName);
  return areaCandidates.find((area) => containsTourismWholePhrase(text, area)) || null;
};

const rankDiscoveryActivitiesFrontend = (activities = [], discoveryIntents = [], discoveryArea = null, prompt = '') => {
  const text = normalizeTourismText(prompt);
  let ranked = (activities || []).filter((activity) => activity && activity.active !== false);

  if (discoveryArea) ranked = ranked.filter((activity) => tourismActivityBlob(activity).includes(discoveryArea));
  if (discoveryIntents.includes('CHILD_FRIENDLY')) ranked = ranked.filter((activity) => String(activity?.difficulty || '').toLowerCase().includes('family') || Number(activity?.min_age || 99) <= 12 || /family|kids|children|toddler/.test(tourismActivityBlob(activity)));
  if (discoveryIntents.includes('ADVENTURE')) ranked = ranked.filter((activity) => /adventure|extreme|jet ski|jetski|snorkel|dive|surf|atv|zipline|hike|safari|scuba/.test(tourismActivityBlob(activity)));
  if (discoveryIntents.includes('FOOD')) ranked = ranked.filter((activity) => /food|eat|seafood|rum|culinary|restaurant|dining|dinner|lunch|breakfast|cafe/.test(tourismActivityBlob(activity)));
  if (discoveryIntents.includes('CULTURE')) ranked = ranked.filter((activity) => /culture|history|museum|heritage|art|histor|monument|architecture/.test(tourismActivityBlob(activity)));
  if (discoveryIntents.includes('NIGHTLIFE')) ranked = ranked.filter((activity) => /night|party|club|bar|music|drinks|pub|dancing/.test(tourismActivityBlob(activity)));
  if (discoveryIntents.includes('BEACH')) ranked = ranked.filter((activity) => /beach|swim|turtle|catamaran|coast|sea|ocean|sand/.test(tourismActivityBlob(activity)));
  if (discoveryIntents.includes('TONIGHT')) ranked = ranked.filter((activity) => /night|sunset|evening/.test(tourismActivityBlob(activity)) || /pm/.test(String(activity?.start_time || '').toLowerCase()) || /^1[6-9]:|^2[0-3]:/.test(String(activity?.start_time || '').toLowerCase()));
  if (discoveryIntents.includes('HALF_DAY')) {
    ranked = ranked.filter((activity) => {
      const mins = Number(activity?.duration_minutes || 0);
      return (mins >= 120 && mins <= 360) || /half day/.test(String(activity?.duration_text || '').toLowerCase());
    });
  }
  if (discoveryIntents.includes('HIDDEN_GEMS')) ranked = ranked.filter((activity) => /hidden|local|underrated|off the beaten path|gem|secret spot/.test(tourismActivityBlob(activity)) || (Number(activity?.average_rating || 0) >= 4 && Number(activity?.review_count || 0) > 0 && Number(activity?.review_count || 0) <= 40));

  ranked = ranked.map((activity) => ({
    ...activity,
    _score:
      Number(activity?.average_rating || 0) * 10 +
      Math.min(Number(activity?.review_count || 0), 100) / 10 +
      (discoveryArea && tourismActivityBlob(activity).includes(discoveryArea) ? 25 : 0) +
      (text.includes(normalizeTourismText(activity?.title || activity?.name || '')) ? 20 : 0) +
      (discoveryIntents.includes('TONIGHT') && (/night|sunset|evening/.test(tourismActivityBlob(activity)) || /pm/.test(String(activity?.start_time || '').toLowerCase())) ? 15 : 0) +
      (discoveryIntents.includes('HIDDEN_GEMS') && (Number(activity?.review_count || 0) <= 40 || /hidden|local|underrated|gem/.test(tourismActivityBlob(activity))) ? 12 : 0),
  }));

  ranked.sort((a, b) => b._score - a._score);
  if (discoveryIntents.includes('CHEAPEST') || discoveryIntents.includes('BUDGET')) ranked.sort((a, b) => Number(a?.base_price || 0) - Number(b?.base_price || 0));
  if (discoveryIntents.includes('LUXURY') || discoveryIntents.includes('MOST_EXPENSIVE')) ranked.sort((a, b) => Number(b?.base_price || 0) - Number(a?.base_price || 0));

  return ranked.slice(0, 5).map(({ _score, ...activity }) => activity);
};

const buildDiscoverySummaryFrontend = (translate, intents = [], area = null, countryName = '') => {
  const areaLabel = area ? area.replace(/\b\w/g, (match) => match.toUpperCase()) : null;
  const areaSuffix = areaLabel ? translate('areaSuffix', { area: areaLabel }) : '';
  if (intents.includes('CHEAPEST') || intents.includes('BUDGET')) return translate('discoveryBudgetResultsFound', { areaSuffix, country: countryName });
  if (intents.includes('LUXURY') || intents.includes('MOST_EXPENSIVE')) return translate('discoveryPremiumResultsFound', { areaSuffix, country: countryName });
  if (intents.includes('CHILD_FRIENDLY')) return translate('discoveryChildFriendlyResultsFound', { areaSuffix, country: countryName });
  if (intents.includes('ADVENTURE')) return translate('discoveryAdventureResultsFound', { areaSuffix, country: countryName });
  if (intents.includes('TONIGHT')) return translate('discoveryTonightResultsFound', { areaSuffix, country: countryName });
  if (intents.includes('HALF_DAY')) return translate('discoveryHalfDayResultsFound', { areaSuffix, country: countryName });
  if (intents.includes('HIDDEN_GEMS')) return translate('discoveryHiddenGemsResultsFound', { areaSuffix, country: countryName });
  return translate('discoveryResultsFound', { areaSuffix, country: countryName });
};


// --- COMPONENT: Hotel Details Modal ---
export const HotelDetailsModal = ({ hotel, onClose }) => {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  if (!hotel) return null;

  const has = (key) => {
    if (hotel[key] === true || hotel[key] === 'true') return true;
    if (typeof hotel.amenities === 'string' && hotel.amenities.toLowerCase().includes(key)) return true;
    if (Array.isArray(hotel.amenities) && hotel.amenities.includes(key)) return true;
    return false;
  };

  const getHotelGallery = () => {
    const g = hotel.gallery_photos ?? hotel.galleryPhotos ?? hotel.gallery_images ?? hotel.gallery ?? null;
    if (!g) return [];
    if (Array.isArray(g)) return g.filter(Boolean);
    if (typeof g === 'string') return g.split(/[\n,]+/g).map((s) => s.trim()).filter(Boolean);
    return [];
  };
  const hotelGallery = getHotelGallery();

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', animation: 'fade-in 0.2s ease-out'
    }}>
      <div style={{
        backgroundColor: 'white', width: '90%', maxWidth: '600px', maxHeight: '85vh', borderRadius: '16px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden', display: 'flex', flexDirection: 'column',
        position: 'relative', animation: 'slide-up 0.3s ease-out'
      }}>
        <button onClick={onClose} style={{
          position: 'absolute', top: '12px', right: '12px', zIndex: 10, backgroundColor: 'rgba(0,0,0,0.5)',
          color: 'white', borderRadius: '50%', padding: '6px', border: 'none', cursor: 'pointer', display: 'flex',
          alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px'
        }}>
          <X size={20} />
        </button>

        <div style={{ height: '220px', backgroundColor: '#e2e8f0', width: '100%', position: 'relative' }}>
          {hotel.cover_photo ? (
            <img src={hotel.cover_photo} alt={hotel.title || hotel.name || 'Accommodation'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
              <span>No cover photo available</span>
            </div>
          )}
          <div style={{
            position: 'absolute', bottom: 0, left: 0, width: '100%', padding: '16px', paddingTop: '48px',
            background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)'
          }}>
            <h2 style={{ color: 'white', fontSize: '22px', fontWeight: 'bold', margin: 0, textShadow: '0 1px 3px rgba(0,0,0,0.3)' }}>{hotel.title || hotel.name || 'Accommodation'}</h2>
            <div style={{ color: 'rgba(255,255,255,0.9)', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
               <MapPin size={14} color="#60a5fa" />
               {hotel.neighborhood || hotel.city || hotel.country || 'Barbados'}
            </div>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '10px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px', flexWrap: 'wrap' }}>
            <span style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '4px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: 600 }}>
               💵 {hotel.price_night != null ? `${hotel.price_night} ${hotel.currency || 'USD'} / night` : (hotel.priceRange || 'Contact for price')}
            </span>
            <span style={{ backgroundColor: '#fefce8', color: '#a16207', padding: '4px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: 600 }}>
               ⭐ {hotel.review_count > 0 ? `${hotel.rating_overall} (${hotel.review_count})` : (hotel.rating || 'New')}
            </span>
          </div>

          {hotel.description && (
            <div>
              <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>About this place</h3>
              <p style={{ color: '#334155', fontSize: '14px', lineHeight: '1.5', whiteSpace: 'pre-line' }}>{hotel.description}</p>
            </div>
          )}

          <div>
            <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '8px' }}>Amenities</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '13px', color: '#475569' }}>
               {has('wifi') && <div style={{display:'flex', gap:'6px', alignItems:'center'}}><Wifi size={14} color="#94a3b8"/> Wifi</div>}
               {has('ac') && <div style={{display:'flex', gap:'6px', alignItems:'center'}}><Wind size={14} color="#94a3b8"/> A/C</div>}
               {has('pool') && <div style={{display:'flex', gap:'6px', alignItems:'center'}}><Waves size={14} color="#94a3b8"/> Pool</div>}
               {has('kitchen') && <div style={{display:'flex', gap:'6px', alignItems:'center'}}><Coffee size={14} color="#94a3b8"/> Kitchen</div>}
               {has('tv') && <div style={{display:'flex', gap:'6px', alignItems:'center'}}><Tv size={14} color="#94a3b8"/> TV</div>}
               {has('washer') && <div style={{display:'flex', gap:'6px', alignItems:'center'}}><Check size={14} color="#94a3b8"/> Washer</div>}
               {(has('free_parking') || hotel.parking_type === 'Free Parking') && <div style={{display:'flex', gap:'6px', alignItems:'center'}}><Check size={14} color="#94a3b8"/> Free Parking</div>}
            </div>
          </div>

          {hotelGallery.length > 0 && (
            <div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setIsGalleryOpen((v) => !v); }}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', fontWeight: 700, color: '#334155' }}
              >
                <span>Gallery photos</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>
                  {hotelGallery.length} {hotelGallery.length === 1 ? 'photo' : 'photos'} {isGalleryOpen ? '▲' : '▼'}
                </span>
              </button>
              {isGalleryOpen && (
                <div style={{ marginTop: 10, padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, background: 'white' }} onClick={(e) => e.stopPropagation()}>
                  <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 6 }}>
                    {hotelGallery.map((url, idx) => (
                      <a key={idx} href={url} target="_blank" rel="noreferrer" style={{ flex: '0 0 auto', width: 150, height: 105, borderRadius: 10, overflow: 'hidden', border: '1px solid #e2e8f0' }} title="Open full image" onClick={(e) => e.stopPropagation()}>
                        <img src={url} alt={`Gallery ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ marginTop: 14 }}>
            <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '8px' }}>Full details</h3>
            <div style={{ backgroundColor: '#f8fafc', padding: '12px', borderRadius: '8px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {[
                { l: 'Title', v: hotel.title || hotel.name },
                { l: 'Property type', v: hotel.property_type },
                { l: 'Max guests', v: hotel.max_guests },
                { l: 'Bedrooms', v: hotel.bedrooms },
                { l: 'Beds', v: hotel.beds },
                { l: 'Bathrooms', v: hotel.bathrooms },
                { l: 'Neighborhood', v: hotel.neighborhood },
                { l: 'Price / night', v: hotel.price_night != null ? `${hotel.price_night} ${hotel.currency || 'USD'}` : null },
              ]
                .filter((i) => i.v !== undefined && i.v !== null && String(i.v).trim() !== '')
                .map((i, idx) => (
                  <div key={idx}>
                    <span style={{ display: 'block', fontSize: '10px', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>{i.l}</span>
                    <span style={{ fontSize: '13px', fontWeight: 500, color: '#334155', wordBreak: 'break-word' }}>{String(i.v)}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
        
        <div style={{ padding: '12px', borderTop: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'flex-end' }}>
           <button onClick={onClose} style={{ padding: '8px 20px', backgroundColor: '#1e293b', color: 'white', borderRadius: '999px', border: 'none', fontWeight: 500, cursor: 'pointer', fontSize: '13px' }}>Close Details</button>
        </div>
      </div>
    </div>
  );
};

// --- COMPONENT: Activity Details Modal ---
export const ActivityDetailsModal = ({ activity, onClose }) => {
  if (!activity) return null;

  const renderList = (items, label, icon) => {
    if (!items || items.length === 0) return null;
    const list = Array.isArray(items) ? items : items.split(','); 
    return (
      <div style={{ marginTop: '12px' }}>
        <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px', display:'flex', alignItems:'center', gap:'6px' }}>
          {icon} {label}
        </h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {list.map((item, i) => (
             <span key={i} style={{ fontSize: '12px', padding: '4px 8px', backgroundColor: '#f1f5f9', color: '#475569', borderRadius: '4px' }}>
               {item.trim()}
             </span>
          ))}
        </div>
      </div>
    );
  };

  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const getActivityGallery = () => {
    const g = activity.gallery_image_urls ?? activity.gallery_photos ?? activity.galleryPhotos ?? activity.gallery_images ?? activity.gallery ?? null;
    if (!g) return [];
    if (Array.isArray(g)) return g.filter(Boolean);
    if (typeof g === 'string') return g.split(/[\n,]+/g).map((s) => s.trim()).filter(Boolean);
    return [];
  };
  const activityGallery = getActivityGallery();

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', animation: 'fade-in 0.2s ease-out'
    }}>
      <div style={{
        backgroundColor: 'white', width: '90%', maxWidth: '550px', maxHeight: '85vh', borderRadius: '16px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden', display: 'flex', flexDirection: 'column',
        position: 'relative', animation: 'slide-up 0.3s ease-out'
      }}>
        <button onClick={onClose} style={{
          position: 'absolute', top: '12px', right: '12px', zIndex: 10, backgroundColor: 'rgba(0,0,0,0.5)',
          color: 'white', borderRadius: '50%', padding: '6px', border: 'none', cursor: 'pointer', display: 'flex',
          alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px'
        }}>
          <X size={20} />
        </button>

        <div style={{ height: '200px', backgroundColor: '#e2e8f0', width: '100%', position: 'relative' }}>
          {activity.cover_image_url ? (
            <img src={activity.cover_image_url} alt={activity.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', flexDirection: 'column' }}>
              <Waves size={40} opacity={0.5} />
              <span style={{fontSize:'12px', marginTop:5}}>No image available</span>
            </div>
          )}
          <div style={{
            position: 'absolute', bottom: 0, left: 0, width: '100%', padding: '16px', paddingTop: '48px',
            background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)'
          }}>
            <h2 style={{ color: 'white', fontSize: '20px', fontWeight: 'bold', margin: 0, textShadow: '0 1px 3px rgba(0,0,0,0.3)' }}>
              {activity.title || activity.name}
            </h2>
            <div style={{ color: 'rgba(255,255,255,0.9)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
               <MapPin size={13} color="#60a5fa" />
               {activity.meeting_point_text || "Barbados"}
            </div>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px', flexWrap: 'wrap' }}>
            <span style={{ backgroundColor: '#ecfdf5', color: '#047857', padding: '4px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: 600 }}>
               💵 {activity.base_price ? `${activity.base_price} ${activity.price_currency}` : 'Free/Varies'}
            </span>
            <span style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '4px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: 600 }}>
               ⏱️ {activity.duration_text || `${activity.duration_minutes || 0} mins`}
            </span>
             <span style={{ backgroundColor: '#fff7ed', color: '#c2410c', padding: '4px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: 600 }}>
               📊 {activity.difficulty || 'All Levels'}
            </span>
          </div>

          <div style={{ marginTop: '12px' }}>
            <p style={{ color: '#334155', fontSize: '14px', lineHeight: '1.5', whiteSpace: 'pre-line' }}>
              {activity.short_description || "No description provided."}
            </p>
          </div>

          <div style={{ marginTop: 14 }}>
            <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '8px' }}>
              Full details
            </h3>

            <div style={{ backgroundColor: '#f8fafc', padding: '12px', borderRadius: '8px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {[
                { l: 'Title', v: activity.title || activity.name },
                { l: 'Category', v: activity.category },
                { l: 'Duration', v: activity.duration_text || (activity.duration_minutes ? `${activity.duration_minutes} mins` : null) },
                { l: 'Price', v: activity.base_price != null ? `${activity.base_price} ${activity.price_currency || 'USD'}` : null },
                { l: 'Meeting point', v: activity.meeting_point_text },
                { l: 'Start time', v: activity.start_time },
                { l: 'Average rating', v: activity.average_rating },
              ]
                .filter((i) => i.v !== undefined && i.v !== null && String(i.v).trim() !== '')
                .map((i, idx) => (
                  <div key={idx}>
                    <span style={{ display: 'block', fontSize: '10px', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>{i.l}</span>
                    <span style={{ fontSize: '13px', fontWeight: 500, color: '#334155', wordBreak: 'break-word' }}>{String(i.v)}</span>
                  </div>
                ))}
            </div>
          </div>

          {activityGallery.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setIsGalleryOpen((v) => !v); }}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', fontWeight: 700, color: '#334155' }}
              >
                <span>Gallery photos</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>
                  {activityGallery.length} {activityGallery.length === 1 ? 'photo' : 'photos'} {isGalleryOpen ? '▲' : '▼'}
                </span>
              </button>
              {isGalleryOpen && (
                <div style={{ marginTop: 10, padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, background: 'white' }} onClick={(e) => e.stopPropagation()}>
                  <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 6 }}>
                    {activityGallery.map((url, idx2) => (
                      <a key={idx2} href={url} target="_blank" rel="noreferrer" style={{ flex: '0 0 auto', width: 150, height: 105, borderRadius: 10, overflow: 'hidden', border: '1px solid #e2e8f0' }} title="Open full image" onClick={(e) => e.stopPropagation()}>
                        <img src={url} alt={`Gallery ${idx2 + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {renderList(activity.highlights, "Highlights", <Check size={14} />)}
          {renderList(activity.what_to_bring, "What to Bring", <Umbrella size={14} />)}
          {renderList(activity.included_items, "Included", <Coffee size={14} />)}
        </div>
        
        <div style={{ padding: '12px', borderTop: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'flex-end' }}>
           <button onClick={onClose} style={{ padding: '8px 20px', backgroundColor: '#1e293b', color: 'white', borderRadius: '999px', border: 'none', fontWeight: 500, cursor: 'pointer', fontSize: '13px' }}>Close Details</button>
        </div>
      </div>
    </div>
  );
};

export const PropertyDetailsModal = ({ listing, onClose, onContact }) => {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  if (!listing) return null;

  const isLand = isLandSaleListing(listing);
  const gallery = Array.isArray(listing?.gallery_photos)
    ? listing.gallery_photos.filter(Boolean)
    : typeof listing?.gallery_photos === 'string'
      ? listing.gallery_photos.split(/[\n,]+/g).map((value) => value.trim()).filter(Boolean)
      : [];
  const addressLabel = [listing?.address, listing?.neighborhood, listing?.city, listing?.state_province, listing?.country]
    .filter(Boolean)
    .join(', ') || getListingLocationLabel(listing);

  const detailItems = isLand
    ? [
        { label: 'Property type', value: listing?.property_type || 'Land' },
        { label: 'Room type', value: listing?.room_type },
        { label: 'Lot size', value: listing?.lot_size_sqm ? `${listing.lot_size_sqm} sqm` : null },
        { label: 'Zoning', value: listing?.zoning_type },
        { label: 'Road access', value: listing?.road_access },
        { label: 'Utilities', value: listing?.utilities_summary },
        { label: 'Address', value: addressLabel },
      ]
    : [
        { label: 'Property type', value: listing?.property_type || 'House' },
        { label: 'Room type', value: listing?.room_type },
        { label: 'Bedrooms', value: listing?.bedrooms },
        { label: 'Bathrooms', value: listing?.bathrooms },
        { label: 'Beds', value: listing?.beds },
        { label: 'Interior size', value: listing?.size_sqm ? `${listing.size_sqm} sqm` : null },
        { label: 'Lot size', value: listing?.lot_size_sqm ? `${listing.lot_size_sqm} sqm` : null },
        { label: 'House style', value: listing?.house_style },
        { label: 'Year built', value: listing?.year_built },
        { label: 'Condition', value: listing?.property_condition },
        { label: 'HOA fee', value: listing?.hoa_fee != null ? formatListingMoney(listing.hoa_fee, listing.currency || 'USD') : null },
        { label: 'Address', value: addressLabel },
      ];

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', animation: 'fade-in 0.2s ease-out'
    }}>
      <div style={{
        backgroundColor: 'white', width: '92%', maxWidth: '680px', maxHeight: '88vh', borderRadius: '16px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden', display: 'flex', flexDirection: 'column',
        position: 'relative', animation: 'slide-up 0.3s ease-out'
      }}>
        <button onClick={onClose} style={{
          position: 'absolute', top: '12px', right: '12px', zIndex: 10, backgroundColor: 'rgba(0,0,0,0.5)',
          color: 'white', borderRadius: '50%', padding: '6px', border: 'none', cursor: 'pointer', display: 'flex',
          alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px'
        }}>
          <X size={20} />
        </button>

        <div style={{ height: '240px', backgroundColor: '#e2e8f0', width: '100%', position: 'relative' }}>
          {listing?.cover_photo ? (
            <img src={listing.cover_photo} alt={listing.title || 'Property listing'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
              <span>No cover photo available</span>
            </div>
          )}
          <div style={{
            position: 'absolute', bottom: 0, left: 0, width: '100%', padding: '16px', paddingTop: '56px',
            background: 'linear-gradient(to top, rgba(0,0,0,0.82), transparent)'
          }}>
            <h2 style={{ color: 'white', fontSize: '24px', fontWeight: 'bold', margin: 0, textShadow: '0 1px 3px rgba(0,0,0,0.3)' }}>{listing?.title || (isLand ? 'Land listing' : 'House listing')}</h2>
            <div style={{ color: 'rgba(255,255,255,0.92)', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
              <MapPin size={14} color="#60a5fa" />
              {addressLabel}
            </div>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '10px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px', flexWrap: 'wrap' }}>
            <span style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '4px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: 600 }}>
              {formatListingMoney(listing?.sale_price, listing?.currency || 'USD')}
            </span>
            <span style={{ backgroundColor: '#ecfccb', color: '#3f6212', padding: '4px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: 600 }}>
              {listing?.property_type || (isLand ? 'Land' : 'House')}
            </span>
            {listing?.room_type ? (
              <span style={{ backgroundColor: '#f8fafc', color: '#475569', padding: '4px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: 600, border: '1px solid #e2e8f0' }}>
                {listing.room_type}
              </span>
            ) : null}
          </div>

          {listing?.description ? (
            <div>
              <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>About this property</h3>
              <p style={{ color: '#334155', fontSize: '14px', lineHeight: '1.6', whiteSpace: 'pre-line' }}>{listing.description}</p>
            </div>
          ) : null}

          {listing?.neighborhood_overview ? (
            <div>
              <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>Area overview</h3>
              <p style={{ color: '#334155', fontSize: '14px', lineHeight: '1.6', whiteSpace: 'pre-line' }}>{listing.neighborhood_overview}</p>
            </div>
          ) : null}

          {gallery.length > 0 ? (
            <div>
              <button
                type="button"
                onClick={() => setIsGalleryOpen((value) => !value)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', fontWeight: 700, color: '#334155' }}
              >
                <span>Photo gallery</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>
                  {gallery.length} {gallery.length === 1 ? 'photo' : 'photos'} {isGalleryOpen ? '▲' : '▼'}
                </span>
              </button>
              {isGalleryOpen ? (
                <div style={{ marginTop: 10, padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, background: 'white' }}>
                  <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 6 }}>
                    {gallery.map((url, index) => (
                      <a key={index} href={url} target="_blank" rel="noreferrer" style={{ flex: '0 0 auto', width: 180, height: 120, borderRadius: 10, overflow: 'hidden', border: '1px solid #e2e8f0' }} title="Open full image">
                        <img src={url} alt={`Property gallery ${index + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div>
            <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '8px' }}>Property details</h3>
            <div style={{ backgroundColor: '#f8fafc', padding: '12px', borderRadius: '8px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {detailItems
                .filter((item) => item.value !== undefined && item.value !== null && String(item.value).trim() !== '')
                .map((item) => (
                  <div key={item.label}>
                    <span style={{ display: 'block', fontSize: '10px', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>{item.label}</span>
                    <span style={{ fontSize: '13px', fontWeight: 500, color: '#334155', wordBreak: 'break-word' }}>{String(item.value)}</span>
                  </div>
                ))}
            </div>
          </div>

          {listing?.map_url ? (
            <a href={listing.map_url} target="_blank" rel="noreferrer" style={{ alignSelf: 'flex-start', color: '#1d4ed8', fontWeight: 700, textDecoration: 'none' }}>
              Open map location
            </a>
          ) : null}
        </div>

        <div style={{ padding: '12px', borderTop: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <button onClick={onClose} style={{ padding: '8px 20px', backgroundColor: '#ffffff', color: '#0f172a', borderRadius: '999px', border: '1px solid #cbd5e1', fontWeight: 600, cursor: 'pointer', fontSize: '13px' }}>Close</button>
          {onContact ? (
            <button onClick={() => onContact(listing)} style={{ padding: '8px 20px', backgroundColor: '#111827', color: 'white', borderRadius: '999px', border: 'none', fontWeight: 600, cursor: 'pointer', fontSize: '13px' }}>Contact Realtor</button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

// Shared Axios instance
const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || '').trim(),
  withCredentials: true,
});

const getSmartToken = () => {
  return getStoredAccessToken();
};

const parseArrayLike = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

function Baje() {
  const location = useLocation();
  const { i18n } = useTranslation();
  const messagesEndRef = useRef(null);
  const fetchingProfileRef = useRef(false);
  const fetchingFactRef = useRef(false);
  const messagesContainerRef = useRef(null);
  const tourismBarRef = useRef(null);
  const tourismButtonRef = useRef(null);
  const billsBarRef = useRef(null);
  const billsButtonRef = useRef(null);
  const billsCalibrationSeenRef = useRef(new Set());
  const agentMenuRef = useRef(null);
  const agentButtonRef = useRef(null);
  const agentRequestRef = useRef('');

  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [avatarImage, setAvatarImage] = useState(null);

  const [isAgentMenuOpen, setIsAgentMenuOpen] = useState(false);
  const [activeAgent, setActiveAgent] = useState('Main');

  const [isCountryMenuOpen, setIsCountryMenuOpen] = useState(false);

  const [isFactsCardOpen, setIsFactsCardOpen] = useState(false);
  const [isTipCardOpen, setIsTipCardOpen] = useState(false);
  const [fact, setFact] = useState({ questions: '', answers: '' });
  const [currentTip, setCurrentTip] = useState({ id: null, tip_text: '', attraction_name: '', description: '', location: '', operating_hours: '' });

  const [viewingHotel, setViewingHotel] = useState(null);
  const [viewingActivity, setViewingActivity] = useState(null);
  const [viewingPropertyListing, setViewingPropertyListing] = useState(null);

  const [notificationCount, setNotificationCount] = useState(0);
  const [showNotificationBadge, setShowNotificationBadge] = useState(false);
  const [usageStartTime, setUsageStartTime] = useState(null);
  const [selectedCountry, setSelectedCountry] = useState(() => resolveStoredSelectedCountry());
  const selectedCountryHelperLabel =
    selectedCountry?.nickname ||
    selectedCountry?.nationality ||
    selectedCountry?.name ||
    'Caribbean';
  const tourismLanguage = normalizeTourismLanguage(i18n.resolvedLanguage || i18n.language || 'en');
  const bajeText = React.useCallback(
    (key, values = {}) => {
      const template =
        BAJE_UI_COPY[tourismLanguage]?.[key] ||
        BAJE_UI_COPY.en[key] ||
        getTourismText(tourismLanguage, key, values) ||
        key;
      return interpolateBajeText(template, values);
    },
    [tourismLanguage]
  );
  const [runtimeTextMap, setRuntimeTextMap] = useState({});
  const runtimeTranslationTrackerRef = useRef({
    language: tourismLanguage,
    loaded: new Set(),
    inflight: new Set(),
  });
  useEffect(() => {
    runtimeTranslationTrackerRef.current = {
      language: tourismLanguage,
      loaded: new Set(),
      inflight: new Set(),
    };
    setRuntimeTextMap({});
  }, [tourismLanguage]);
  const ensureRuntimeTranslations = React.useCallback((values = []) => {
    const normalizedLanguage = normalizeRuntimeLanguage(tourismLanguage);
    if (normalizedLanguage === 'en') return;

    const tracker = runtimeTranslationTrackerRef.current;
    const uniqueValues = [...new Set(
      values
        .map((value) => String(value || '').trim())
        .filter(Boolean)
    )];
    const tasks = [];

    uniqueValues.forEach((rawValue) => {
      if (tracker.loaded.has(rawValue) || tracker.inflight.has(rawValue)) return;
      tracker.inflight.add(rawValue);
      tasks.push(
        translateRuntimeText(rawValue, normalizedLanguage)
          .then((translatedValue) => [rawValue, translatedValue])
          .finally(() => {
            tracker.inflight.delete(rawValue);
            tracker.loaded.add(rawValue);
          })
      );
    });

    if (!tasks.length) return;

    Promise.all(tasks)
      .then((entries) => {
        if (runtimeTranslationTrackerRef.current.language !== tourismLanguage) return;
        setRuntimeTextMap((prev) => {
          const next = { ...prev };
          entries.forEach(([rawValue, translatedValue]) => {
            next[rawValue] = translatedValue;
          });
          return next;
        });
      })
      .catch(() => {});
  }, [tourismLanguage]);
  const rt = React.useCallback(
    (value, fallback = '') => {
      const resolved = value === undefined || value === null || value === '' ? fallback : value;
      const rawValue = String(resolved || '');
      return runtimeTextMap[rawValue] || rawValue;
    },
    [runtimeTextMap]
  );
  const displayCountryName = rt(selectedCountry?.name || 'Barbados');
  const displayCountryHelperLabel = rt(selectedCountryHelperLabel);
  const getLocalizedAgentLabel = React.useCallback(
    (agent) => {
      const labelKey = AGENT_META[agent]?.labelKey || null;
      return labelKey
        ? bajeText(labelKey)
        : AGENT_META[agent]?.label || agent || bajeText('agentGeneral');
    },
    [bajeText]
  );
  const formatLocalizedAgentMessageContent = React.useCallback(
    (_agent, value) => String(value || ''),
    []
  );
  const buildTourismWelcomeMessage = React.useCallback(
    () =>
      bajeText('welcomeMessage', {
        country: displayCountryName,
        helper: displayCountryHelperLabel,
      }),
    [bajeText, displayCountryHelperLabel, displayCountryName]
  );
  const [chatSessionId, setChatSessionId] = useState(null);
  const [csrfToken, setCsrfToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [profileName, setProfileName] = useState('');
  const navigate = useNavigate();
  const createdBookingKeysRef = useRef({ accommodation: new Set(), activities: new Set() });

  const [isTourismBarOpen, setIsTourismBarOpen] = useState(false);
  const [isBillsBarOpen, setIsBillsBarOpen] = useState(false);
  const [billsBarData, setBillsBarData] = useState({
    bills: [],
    reminders: false,
    financialSummary: null,
    loading: false,
    error: '',
  });

  const updateCalibrationMessage = React.useCallback((messageId, updater) => {
    setMessages((current) => current.map((message) => message.id === messageId ? updater(message) : message));
  }, []);

  const startBillsCalibration = React.useCallback(async (message) => {
    const token = getSmartToken() || await getLiveAccessToken();
    if (!token) return updateCalibrationMessage(message.id, (current) => ({ ...current, error: 'Please sign in again.' }));
    try {
      const response = await api.post(`/api/bills/calibrations/${message.calibration.utilityType}/${message.calibration.id}/start`, {}, { headers: { Authorization: `Bearer ${token}` } });
      updateCalibrationMessage(message.id, (current) => ({ ...current, started: true, question: response.data?.data?.question, error: '' }));
    } catch (error) {
      updateCalibrationMessage(message.id, (current) => ({ ...current, error: error?.response?.data?.error || error.message || 'Unable to start this check-in.' }));
    }
  }, [updateCalibrationMessage]);

  const acknowledgeBillsCalibration = React.useCallback(async (message) => {
    const token = getSmartToken() || await getLiveAccessToken();
    if (!token) return updateCalibrationMessage(message.id, (current) => ({ ...current, error: 'Please sign in again.' }));
    try {
      await api.post(`/api/bills/calibrations/${message.calibration.utilityType}/${message.calibration.id}/acknowledge`, {}, { headers: { Authorization: `Bearer ${token}` } });
      updateCalibrationMessage(message.id, (current) => ({ ...current, complete: true, error: '' }));
    } catch (error) {
      updateCalibrationMessage(message.id, (current) => ({ ...current, error: error?.response?.data?.error || error.message || 'Unable to update this check-in.' }));
    }
  }, [updateCalibrationMessage]);

  const respondBillsCalibration = React.useCallback(async (message) => {
    const answer = String(message.draft || '').trim();
    if (!answer) return;
    const token = getSmartToken() || await getLiveAccessToken();
    if (!token) return updateCalibrationMessage(message.id, (current) => ({ ...current, error: 'Please sign in again.' }));
    updateCalibrationMessage(message.id, (current) => ({ ...current, sending: true, error: '' }));
    try {
      const response = await api.post(`/api/bills/calibrations/${message.calibration.utilityType}/${message.calibration.id}/respond`, { response: answer }, { headers: { Authorization: `Bearer ${token}` } });
      const result = response.data?.data || {};
      updateCalibrationMessage(message.id, (current) => ({
        ...current,
        sending: false,
        draft: '',
        answers: [...(current.answers || []), answer],
        question: result.question || '',
        complete: Boolean(result.complete),
        completionMessage: result.message || '',
      }));
    } catch (error) {
      updateCalibrationMessage(message.id, (current) => ({ ...current, sending: false, error: error?.response?.data?.error || error.message || 'Unable to save that answer.' }));
    }
  }, [updateCalibrationMessage]);

  const [isOnboardingActive, setIsOnboardingActive] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [onboardingData, setOnboardingData] = useState(() => createEmptyTourismOnboardingData());
  const [onboardingRowId, setOnboardingRowId] = useState(() => { try { return localStorage.getItem('tourism_onboarding_id') || null; } catch { return null; } });
  const [isCurating, setIsCurating] = useState(false);
  const [showOnlyBucketList, setShowOnlyBucketList] = useState(false);
  const [isLocalUser, setIsLocalUser] = useState(false);
  const [localStaycationAnswer, setLocalStaycationAnswer] = useState(null);
  const [whatsappPopupData, setWhatsappPopupData] = useState(null);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);


  const [propertyMarketListings, setPropertyMarketListings] = useState([]);
  const [dbActivities, setDbActivities] = useState([]);
  const [availableStayListings, setAvailableStayListings] = useState([]);
  const [availableStayListingsLoaded, setAvailableStayListingsLoaded] = useState(false);
  const runtimeTranslationCandidates = useMemo(
    () => [
      selectedCountry?.name,
      selectedCountryHelperLabel,
      'General',
      'Hospitality',
      'Details',
      'View Details',
      'Book this',
      'Add to group',
      'A Booking Card',
      'Date',
      'Time',
      'Confirm booking',
      'Interest in buying a property?',
      'Houses for Sale',
      'Land for Sale',
      'Properties for Sale',
      'Continue to Staycation',
      'Are you looking to do a staycation?',
      'Yes',
      'No',
      'Staycation Budget',
      'Trip Budget',
      'Select your budget',
      'Other',
      'Next',
      'Staycation Dates',
      'Trip Dates',
      'Start date',
      'End date',
      'End date must be after the start date.',
      'Where will you stay for your staycation in',
      'Where do you plan to stay in',
      'Choose a place to stay in',
      "I'm not sure yet",
      'Checking live accommodation availability in',
      'for your trip dates...',
      'No accommodation listings are available in',
      'for those dates right now.',
      'Ready to Confirm',
      'Chat with the accommodation provider on WhatsApp to confirm',
      'Open WhatsApp',
      'Suggest one for me',
      'Your Interests',
      'Bucket List',
      'Curating your bucket list…',
      'Yes, curate it for me!',
      'Choose my own',
      'Choose activities in',
      'Loading activities in',
      'No activities are available in',
      'right now.',
      'Untitled Activity',
      'Activity',
      'Confirm Selection',
      bajeText('loadingProperties'),
      bajeText('noMatchingProperties'),
      ...availableStayListings.flatMap((listing) => [
        listing?.title,
        listing?.room_type,
        listing?.property_type,
      ]),
      ...dbActivities.flatMap((activity) => [
        activity?.title,
        activity?.name,
        activity?.short_description,
        activity?.category,
        activity?.duration_text,
        activity?.duration,
        activity?.location_name,
        activity?.meeting_point_text,
        activity?.meeting_point_address,
      ]),
    ],
    [availableStayListings, dbActivities, selectedCountry?.name, selectedCountryHelperLabel]
  );
  useEffect(() => {
    ensureRuntimeTranslations(runtimeTranslationCandidates);
  }, [ensureRuntimeTranslations, runtimeTranslationCandidates]);
  const [activitiesLoaded, setActivitiesLoaded] = useState(false);
  const [propertyMarketLoaded, setPropertyMarketLoaded] = useState(false);
  const [pendingActivitySuggestion, setPendingActivitySuggestion] = useState(null);
  const expiredTripResetKeyRef = useRef(null);
  const restoredChatAppliedRef = useRef(false);
  const hasInvalidStayDateRange = Boolean(
    onboardingData?.startDate &&
      onboardingData?.endDate &&
      !isValidStayDateRange(onboardingData.startDate, onboardingData.endDate)
  );
  const nextAllowedEndDate = useMemo(
    () => getNextYmd(onboardingData?.startDate),
    [onboardingData?.startDate]
  );

  const handleCountrySelect = React.useCallback((country) => {
    const normalizedCountry = {
      ...country,
      nickname: country?.nickname || country?.nationality || country?.name || 'Caribbean',
    };
    setSelectedCountry(normalizedCountry);
    setInputValue('');
    try {
      localStorage.setItem('selected_country', JSON.stringify(normalizedCountry));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('selected_country', JSON.stringify(selectedCountry));
    } catch {}
  }, [selectedCountry]);

  const renderOnboardingCountryBadge = () => {
    if (!selectedCountry) return null;

    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 12,
          padding: '10px 12px',
          borderRadius: 12,
          background: 'rgba(30,144,255,0.08)',
          border: '1px solid rgba(30,144,255,0.18)',
        }}
      >
        {selectedCountry.flagUrl ? (
          <img
            src={selectedCountry.flagUrl}
            alt={displayCountryName}
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              objectFit: 'cover',
              flexShrink: 0,
            }}
          />
        ) : null}

        <div>
          <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
            {bajeText('destination')}
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
            {displayCountryName}
          </div>
        </div>
      </div>
    );
  };

  const resetTourismWelcomeConversation = React.useCallback(() => {
    const newSessionId = uuidv4();
    setChatSessionId(newSessionId);
    setMessages([{
      id: uuidv4(),
      role: 'assistant',
      content: buildTourismWelcomeMessage(),
      created_at: new Date().toISOString(),
      animated: false,
      isWelcome: true,
    }]);
  }, [buildTourismWelcomeMessage]);

  const resetTourismPlannerState = React.useCallback(({ clearStorage = true } = {}) => {
    if (clearStorage) {
      clearTourismTripClientState({ broadcast: false });
    }
    setIsOnboardingActive(false);
    setOnboardingStep(0);
    setOnboardingData(createEmptyTourismOnboardingData());
    setOnboardingRowId(null);
    setIsCurating(false);
    setShowOnlyBucketList(false);
    setIsLocalUser(false);
    setLocalStaycationAnswer(null);
    setHasCompletedOnboarding(false);
    setIsTourismBarOpen(false);
  }, []);

  const activityById = useMemo(() => {
    const m = new Map();
    (dbActivities || []).forEach((a) => { if (a?.id) m.set(a.id, a); });
    return m;
  }, [dbActivities]);

  const hasTourismConversation = useMemo(
    () =>
      messages.some((msg) =>
        msg?.type === 'onboarding' ||
        msg?.agent === 'Tourism'
      ),
    [messages]
  );

  const activeAgentLabel = getLocalizedAgentLabel(activeAgent);
  const activeAgentIcon = getAgentIcon(activeAgent);

  const [proximityToggles, setProximityToggles] = useState({});

  const hydrateOnboardingState = (rawPayload, completedHint = false) => {
    const raw = rawPayload?.onboarding || rawPayload || null;
    if (!raw || typeof raw !== 'object') return false;

    const tripEndValue =
      raw.endDate ||
      raw.end_date ||
      rawPayload?.trip?.end_date ||
      rawPayload?.trip?.endDate ||
      '';

    if (hasTourismTripEnded(tripEndValue)) {
      return false;
    }

    const onboardingIdValue =
      raw.id ||
      raw.onboarding_id ||
      raw.onboardingId ||
      raw.session_id ||
      raw.trip_id ||
      rawPayload?.onboarding_id ||
      rawPayload?.onboardingId ||
      null;

    if (onboardingIdValue) {
      setOnboardingRowId(String(onboardingIdValue));
      try {
        localStorage.setItem('tourism_onboarding_id', String(onboardingIdValue));
      } catch {
        // ignore localStorage write failures
      }
    }

    const travelerTypeValue =
      raw.travelerType ||
      raw.traveler_type ||
      rawPayload?.travelerType ||
      rawPayload?.traveler_type ||
      'tourist';

    const normalizedSelectedActivities =
      parseArrayLike(raw.selectedActivities).length > 0
        ? parseArrayLike(raw.selectedActivities)
        : parseArrayLike(raw.selected_activities);

    const normalizedState = {
      id: onboardingIdValue || null,
      onboardingId: onboardingIdValue || null,
      budget: raw.budget || '',
      startDate: raw.startDate || raw.start_date || rawPayload?.trip?.start_date || '',
      endDate: raw.endDate || raw.end_date || rawPayload?.trip?.end_date || '',
      wantReminder: Boolean(raw.wantReminder ?? raw.want_reminder),
      stayOption: raw.stayOption || raw.stay_option || '',
      stayListingId: raw.stayListingId || raw.stay_listing_id || rawPayload?.stayListingId || null,
      interests: parseArrayLike(raw.interests),
      wantBucket: Boolean(raw.wantBucket ?? raw.want_bucket ?? raw.want_bucket_list),
      selectedActivities: normalizedSelectedActivities,
      travelerType: travelerTypeValue,
    };

    setOnboardingData(normalizedState);
    setIsLocalUser(travelerTypeValue === 'local');
    setHasCompletedOnboarding(
      Boolean(
        completedHint ||
        raw.has_completed_onboarding ||
        rawPayload?.hasCompletedOnboarding ||
        rawPayload?.found
      )
    );
    setShowOnlyBucketList(Boolean(normalizedState.wantBucket && normalizedState.selectedActivities.length > 0));
    return true;
  };

  useEffect(() => {
    const handleTourismTripReset = () => {
      resetTourismPlannerState({ clearStorage: false });
      if (activeAgent === 'Tourism' || hasTourismConversation) {
        resetTourismWelcomeConversation();
      }
    };

    window.addEventListener(TOURISM_TRIP_RESET_EVENT, handleTourismTripReset);
    return () => {
      window.removeEventListener(TOURISM_TRIP_RESET_EVENT, handleTourismTripReset);
    };
  }, [activeAgent, hasTourismConversation, resetTourismPlannerState, resetTourismWelcomeConversation]);

  useEffect(() => {
    const reqId = api.interceptors.request.use(async (cfg) => {
      cfg.headers = cfg.headers || {};
      if (csrfToken) cfg.headers['X-CSRF-Token'] = csrfToken;
      cfg.headers['Accept-Language'] = tourismLanguage;
      cfg.headers['X-App-Language'] = tourismLanguage;
      const token = getSmartToken() || await getLiveAccessToken();
      if (token) cfg.headers['Authorization'] = `Bearer ${token}`;
      return cfg;
    });
    const resId = api.interceptors.response.use(
      (r) => r,
      (err) => {
        if (err?.response?.status === 401) console.warn("401 Unauthorized detected.");
        return Promise.reject(err);
      }
    );
    return () => { api.interceptors.request.eject(reqId); api.interceptors.response.eject(resId); };
  }, [csrfToken, navigate, tourismLanguage]);

  useEffect(() => {
    let cancelled = false;
    const fetchCsrfToken = async (attempt = 0) => {
      try {
        const res = await api.get('/api/csrf-token', { params: { _: Date.now() } });
        if (!res.data?.csrfToken) throw new Error('CSRF token was empty');
        if (!cancelled) setCsrfToken(res.data.csrfToken);
      } catch (err) {
        if (cancelled) return;
        if (attempt < 2) {
          window.setTimeout(() => fetchCsrfToken(attempt + 1), 500 * (attempt + 1));
          return;
        }
        setMessages((prev) => [...prev, { id: uuidv4(), role: 'assistant', content: 'Sorry, unable to initialize (CSRF). The secure server is unavailable right now. Please try again in a moment.', created_at: new Date().toISOString() }]);
      }
    };
    fetchCsrfToken();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const fetchUserProfile = async () => {
      if (!csrfToken || fetchingProfileRef.current) return;
      fetchingProfileRef.current = true;
      try {
        const res = await api.get('/api/profile');
        setUserId(res.data.id);
        setAvatarImage(res.data.avatarUrl || null);
        setProfileName(res.data.name || res.data.username || res.data.email || '');
      } catch (err) {
        if (err.response?.status === 401) navigate('/login', { replace: true });
      } finally {
        fetchingProfileRef.current = false;
      }
    };
    if (csrfToken) fetchUserProfile();
  }, [csrfToken, navigate]);

  useEffect(() => {
    let alive = true;

    const fetchTourismData = async () => {
      const token = getSmartToken() || await getLiveAccessToken();
      const country = String(selectedCountry?.name || '').trim();
      const propertyParams = {};
      if (country) {
        propertyParams.country = country;
      }
      const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

      setActivitiesLoaded(false);
      setPropertyMarketLoaded(false);

      const [activityResult, propertyResult] = await Promise.allSettled([
        api.get('/api/tourism-onboarding/public-activities', {
          params: country ? { country } : {},
          headers: authHeaders,
        }),
        api.get('/api/tourism-onboarding/property-market-listings', {
          params: propertyParams,
          headers: authHeaders,
        }),
      ]);

      if (!alive) return;

      if (activityResult.status === 'fulfilled') {
        const activities = unwrapApiArray(activityResult.value).filter((activity) => {
          if (activity?.active === false) return false;
          const activityCountry = String(activity?.country || '').trim();
          if (!country || !activityCountry) return false;
          return activityCountry.toLowerCase() === country.toLowerCase();
        });
        setDbActivities(activities);
      } else {
        console.warn('Failed to fetch activities:', activityResult.reason);
        setDbActivities([]);
      }
      setActivitiesLoaded(true);

      if (propertyResult.status === 'fulfilled') {
        const properties = unwrapApiArray(propertyResult.value).filter(
          (listing) => listing?.active !== false && isSaleMarketListing(listing)
        );
        setPropertyMarketListings(properties);
      } else {
        console.warn('Failed to fetch property market listings:', propertyResult.reason);
        setPropertyMarketListings([]);
      }
      setPropertyMarketLoaded(true);
    };

    fetchTourismData();
    return () => { alive = false; };
  }, [selectedCountry?.name, userId]); 

  useEffect(() => {
    let alive = true;

    const fetchAvailableStayListings = async () => {
      const startDate = String(onboardingData?.startDate || '').slice(0, 10);
      const endDate = String(onboardingData?.endDate || '').slice(0, 10);
      const country = String(selectedCountry?.name || '').trim() || 'Barbados';

      if (!startDate || !endDate) {
        setAvailableStayListings([]);
        setAvailableStayListingsLoaded(false);
        return;
      }

      if (!isValidStayDateRange(startDate, endDate)) {
        setAvailableStayListings([]);
        setOnboardingData((prev) => (
          prev?.stayOption === 'Not sure yet'
            ? prev
            : { ...prev, stayOption: '', stayListingId: null }
        ));
        setAvailableStayListingsLoaded(true);
        return;
      }

      const token = getSmartToken() || await getLiveAccessToken();
      if (!token) return;

      setAvailableStayListingsLoaded(false);

      try {
        const response = await api.get('/api/tourism-onboarding/available-accommodations', {
          params: {
            start_date: startDate,
            end_date: endDate,
            country,
          },
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!alive) return;

        const availableListings = unwrapApiArray(response)
          .filter((listing) => listing?.active !== false && isBookableStayListing(listing))
          .sort((a, b) => {
            const priceA = Number(a?.price_night);
            const priceB = Number(b?.price_night);
            if (Number.isFinite(priceA) && Number.isFinite(priceB)) return priceA - priceB;
            if (Number.isFinite(priceA)) return -1;
            if (Number.isFinite(priceB)) return 1;
            return String(a?.title || '').localeCompare(String(b?.title || ''));
          });

        setAvailableStayListings(availableListings);
        setOnboardingData((prev) => {
          if (prev?.stayOption === 'Not sure yet') return prev;
          if (!prev?.stayListingId) return prev;
          const stillAvailable = availableListings.some((listing) => listing?.id === prev.stayListingId);
          return stillAvailable ? prev : { ...prev, stayOption: '', stayListingId: null };
        });
      } catch (err) {
        if (!alive) return;
        console.warn('Failed to fetch available accommodations:', err);
        setAvailableStayListings([]);
        setOnboardingData((prev) => (
          prev?.stayOption === 'Not sure yet' ? prev : { ...prev, stayOption: '', stayListingId: null }
        ));
      } finally {
        if (alive) setAvailableStayListingsLoaded(true);
      }
    };

    fetchAvailableStayListings();
    return () => { alive = false; };
  }, [onboardingData?.startDate, onboardingData?.endDate, selectedCountry?.name]);

  useEffect(() => {
    const fetchOnboardingStatus = async () => {
      if (!selectedCountry.name) return;
      const token = await getLiveAccessToken();
      if (!token) {
        resetTourismPlannerState();
        return;
      }
      let loadedFromStatus = false;

      try {
        const statusRes = await api.get('/api/tourism-onboarding/status', {
          params: { country: selectedCountry.name },
          headers: { 'Authorization': `Bearer ${token}` },
        });

        loadedFromStatus = hydrateOnboardingState(
          statusRes.data?.onboarding,
          Boolean(statusRes.data?.hasCompletedOnboarding)
        );
      } catch (statusErr) {
        console.warn('Error fetching onboarding status, trying trip fallback:', statusErr);
      }

      if (!loadedFromStatus) {
        try {
          const tripRes = await api.get('/api/tourism-onboarding/trip', {
            params: { country: selectedCountry.name },
            headers: { 'Authorization': `Bearer ${token}` },
          });

          const tripPayload = Array.isArray(tripRes.data) ? (tripRes.data[0] || null) : tripRes.data;
          const tripOnboarding =
            tripPayload?.onboarding ||
            (tripPayload?.found
              ? {
                  ...tripPayload,
                  start_date: tripPayload?.trip?.start_date || tripPayload?.start_date || null,
                  end_date: tripPayload?.trip?.end_date || tripPayload?.end_date || null,
                  stayListingId: tripPayload?.stayListingId || null,
                  selectedActivities: tripPayload?.selectedActivities || [],
                  travelerType: tripPayload?.travelerType || tripPayload?.traveler_type || 'tourist',
                }
              : null);

          if (!hydrateOnboardingState(tripOnboarding, Boolean(tripPayload?.found))) {
            resetTourismPlannerState();
          }
        } catch (tripErr) {
          console.error('Error fetching onboarding trip fallback:', tripErr);
          resetTourismPlannerState();
        }
      }
    };
    fetchOnboardingStatus();
  }, [csrfToken, userId, selectedCountry.name]);

  useEffect(() => {
    if (!hasCompletedOnboarding) {
      expiredTripResetKeyRef.current = null;
      return;
    }

    const tripEnd = onboardingData?.endDate || onboardingData?.end_date || '';
    if (!hasTourismTripEnded(tripEnd)) return;

    const resetKey = `${onboardingRowId || 'tourism-trip'}:${String(tripEnd)}`;
    if (expiredTripResetKeyRef.current === resetKey) return;
    expiredTripResetKeyRef.current = resetKey;

    resetTourismPlannerState();
    resetTourismWelcomeConversation();

    (async () => {
      const token = await getLiveAccessToken();
      if (!token) return;
      try {
        await api.post('/api/tourism-onboarding/reset', {}, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (err) {
        console.warn('Failed to reset expired tourism trip:', err);
      }
    })();
  }, [
    hasCompletedOnboarding,
    onboardingData?.endDate,
    onboardingData?.end_date,
    onboardingRowId,
    selectedCountry.name,
    selectedCountry.nickname,
  ]);

  useEffect(() => {
    if (location.state?.restoredChat && !restoredChatAppliedRef.current) {
      const { id, messages } = location.state.restoredChat;
      setChatSessionId(id);
      setMessages(messages);
      restoredChatAppliedRef.current = true;
    } else {
      const newSessionId = uuidv4();
      setChatSessionId(newSessionId);
      setMessages([{ id: uuidv4(), role: 'assistant', content: buildTourismWelcomeMessage(), created_at: new Date().toISOString(), animated: false, isWelcome: true }]);
      saveChat(newSessionId, []);
    }
    setUsageStartTime(Date.now());
  }, [buildTourismWelcomeMessage, location.state, selectedCountry]);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg?.isWelcome && msg?.role === 'assistant'
          ? { ...msg, content: buildTourismWelcomeMessage() }
          : msg
      )
    );
  }, [buildTourismWelcomeMessage]);

  useEffect(() => {
    const fetchNotificationCount = async () => {
      if (!csrfToken || !userId) return;
      try {
        const res = await api.get('/api/notifications');
        const count = Array.isArray(res.data) ? res.data.length : 0;
        setNotificationCount((prev) => Math.max(prev, count));
        const cached = Number(localStorage.getItem('notificationsCount') || '0');
        if (count > cached) { localStorage.setItem('notificationsCount', String(count)); window.dispatchEvent(new Event('notifications:updated')); }
        const lastSeen = Number(localStorage.getItem('lastSeenNotificationCount') || 0);
        setShowNotificationBadge(count > lastSeen);
      } catch (err) {}
    };
    fetchNotificationCount();
  }, [csrfToken, userId]);

  useEffect(() => {
    if (messages.some((m) => m.role === 'user')) saveChat(chatSessionId, messages);
  }, [messages, chatSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (chatSessionId && usageStartTime) {
        const durationSeconds = Math.round((Date.now() - usageStartTime) / 1000);
        saveUsageTime(chatSessionId, durationSeconds);
      }
    };
  }, [chatSessionId, usageStartTime]);

  useEffect(() => {
    const a = localStorage.getItem('activeAgent');
    if (a) setActiveAgent(a);
  }, []);
  useEffect(() => { localStorage.setItem('activeAgent', activeAgent); }, [activeAgent]);

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const requestedAgent = location.state?.selectedAgent || query.get('agent');
    const requestedPrefill = location.state?.prefill || query.get('prefill') || '';
    if (!requestedAgent) return;

    const signature = `${requestedAgent}:${requestedPrefill}`;
    if (agentRequestRef.current === signature) return;
    agentRequestRef.current = signature;
    const normalizedAgent = normalizeAgent(requestedAgent);
    setActiveAgent(normalizedAgent);
    setIsBillsBarOpen(normalizedAgent === 'Bills');
    if (String(requestedPrefill).trim()) setInputValue(String(requestedPrefill).trim());
  }, [location.search, location.state]);

  useEffect(() => {
    if (!isTourismBarOpen) return undefined;

    const handleTourismOutsideClick = (event) => {
      const target = event.target;
      if (tourismBarRef.current?.contains(target)) return;
      if (tourismButtonRef.current?.contains(target)) return;
      setIsTourismBarOpen(false);
    };

    document.addEventListener('mousedown', handleTourismOutsideClick);
    document.addEventListener('touchstart', handleTourismOutsideClick);

    return () => {
      document.removeEventListener('mousedown', handleTourismOutsideClick);
      document.removeEventListener('touchstart', handleTourismOutsideClick);
    };
  }, [isTourismBarOpen]);

  useEffect(() => {
    if (!isBillsBarOpen) return undefined;

    const handleBillsOutsideClick = (event) => {
      const target = event.target;
      if (billsBarRef.current?.contains(target)) return;
      if (billsButtonRef.current?.contains(target)) return;
      setIsBillsBarOpen(false);
    };

    document.addEventListener('mousedown', handleBillsOutsideClick);
    document.addEventListener('touchstart', handleBillsOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleBillsOutsideClick);
      document.removeEventListener('touchstart', handleBillsOutsideClick);
    };
  }, [isBillsBarOpen]);

  useEffect(() => {
    if (activeAgent !== 'Bills' || !csrfToken) return undefined;
    let active = true;

    const loadBillsBarData = async () => {
      const token = getSmartToken() || await getLiveAccessToken();
      if (!token || !active) return;
      setBillsBarData((current) => ({ ...current, loading: true, error: '' }));
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [billsResponse, summaryResponse] = await Promise.all([
          api.get('/api/bills', { headers }),
          api.get('/api/bills/financial-summary', { headers }),
        ]);
        if (!active) return;
        const bills = Array.isArray(billsResponse.data?.data) ? billsResponse.data.data : [];
        setBillsBarData({
          bills,
          reminders: bills.some((bill) => Boolean(bill.reminderEnabled ?? bill.reminder_enabled)),
          financialSummary: summaryResponse.data?.data || null,
          loading: false,
          error: '',
        });
      } catch (error) {
        if (!active) return;
        setBillsBarData((current) => ({
          ...current,
          loading: false,
          error: error?.response?.data?.error || error.message || 'Unable to load Bills dashboard data.',
        }));
      }
    };

    loadBillsBarData();
    return () => { active = false; };
  }, [activeAgent, csrfToken]);

  useEffect(() => {
    if (activeAgent !== 'Bills' || !csrfToken) return undefined;
    let active = true;
    const checkForDueCalibrations = async () => {
      const token = getSmartToken() || await getLiveAccessToken();
      if (!token || !active) return;
      try {
        const response = await api.get('/api/bills/calibrations/due', { headers: { Authorization: `Bearer ${token}` } });
        const due = Array.isArray(response.data?.data) ? response.data.data : [];
        const fresh = due.filter((item) => {
          const key = `${item.utilityType}:${item.id}:${item.calibrationDueAt || ''}`;
          if (billsCalibrationSeenRef.current.has(key)) return false;
          billsCalibrationSeenRef.current.add(key);
          return true;
        });
        if (fresh.length && active) {
          setMessages((current) => [...current, ...fresh.map((calibration) => ({
            id: uuidv4(),
            role: 'assistant',
            agent: 'Bills',
            type: 'bills_calibration',
            calibration,
            created_at: new Date().toISOString(),
          }))]);
        }
      } catch (error) {
        console.warn('Unable to check Bills appliance calibrations:', error);
      }
    };
    checkForDueCalibrations();
    const timer = window.setInterval(checkForDueCalibrations, 5 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [activeAgent, csrfToken]);

  const getActiveGroupId = () => { try { const v = localStorage.getItem('activeGroupId'); if (v && v !== 'null' && v !== 'undefined') return v; } catch {} return null; };

  const addActivityToGroupDecisions = async (activity) => {
    const token = getSmartToken();
    if (!token) throw new Error('You are not signed in yet. Please sign in and try again.');
    const group_id = getActiveGroupId();
    if (!group_id) throw new Error('No group selected yet. Open Collaboration and select/create a group first.');

    const title = activity?.title || activity?.name || 'Activity';
    const loc = activity?.meeting_point_address || activity?.meeting_point_text || activity?.location || activity?.address || '';
    const notes = activity?.short_description || activity?.description || '';
    const option_payload = { source: 'activitiesprovider', activity_id: activity?.id || null, title, location: loc || null, notes: notes || null, created_at: new Date().toISOString(), _raw: activity || null };
    const defaultISO = String(onboardingData?.startDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const pickedISO = (typeof window !== 'undefined' ? window.prompt('Pick a date for this group decision (YYYY-MM-DD):', defaultISO) : defaultISO) || defaultISO;
    const startsAtISO = pickedISO ? `${pickedISO}T00:00:00.000Z` : '';
    const meta = { title, starts_at: startsAtISO, location: String(loc || ''), notes: String(notes || '') };

    const resp = await api.post('/api/tourist/group-decisions/create', { group_id, meta, option_payload, decision_date: pickedISO }, { headers: { Authorization: `Bearer ${token}` } });
    return resp?.data || null;
  };

  const saveChat = async (sessionId, chatMessages) => {
    try {
      if (!csrfToken || !userId) return;
      const token = getSmartToken() || await getLiveAccessToken();
      if (!token) return;
      const userMessage = [...chatMessages].reverse().find((m) => m.role === 'user');
      const snippet = userMessage ? userMessage.content.slice(0, 100) + '...' : 'No user messages';
      await api.post(
        '/api/chat/save',
        { sessionId, messages: chatMessages, title: `${selectedCountry.name} ISLE Chat`, snippet, userId },
        { headers: { 'X-CSRF-Token': csrfToken, Authorization: `Bearer ${token}` } }
      );
    } catch (err) {}
  };

  const saveUsageTime = async (sessionId, durationSeconds) => {
    try {
      if (!csrfToken || !userId || !sessionId || !Number.isFinite(durationSeconds) || durationSeconds <= 0) return;
      const token = getSmartToken() || await getLiveAccessToken();
      if (!token) return;
      await api.post(
        '/api/usage',
        { sessionId, durationSeconds, userId },
        { headers: { 'X-CSRF-Token': csrfToken, Authorization: `Bearer ${token}` } }
      );
    } catch (err) {}
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    // ISLE chooses an internal capability from the request; people never have to pick an agent.
    const activeAgent = pendingActivitySuggestion ? 'Tourism' : selectIsleTool(inputValue);
    setActiveAgent(activeAgent);

    const isYesIntent = (s) => isAffirmativeVoiceIntent(s);
    const isAddToGroupIntent = (s) => /add to group decisions?/i.test(String(s || ""));
    const isNoIntent = (s) => isNegativeVoiceIntent(s);

    if (activeAgent === 'Tourism' && pendingActivitySuggestion) {
      const activity = pendingActivitySuggestion;
      if (isYesIntent(inputValue)) {
        const defaultDate = (onboardingData?.startDate || new Date().toISOString().slice(0, 10));
        const defaultTime = String(activity?.start_time || "10:00").slice(0, 5) || "10:00";
        setMessages((prev) => ([...prev, { id: uuidv4(), role: 'user', content: formatLocalizedAgentMessageContent(activeAgent, inputValue), created_at: new Date().toISOString() }, { id: uuidv4(), role: 'assistant', agent: activeAgent, type: 'activity_booking_card', activity, suggested_date: defaultDate, suggested_time: defaultTime, created_at: new Date().toISOString() }]));
        setPendingActivitySuggestion(null); setInputValue(''); return;
      }
      if (isAddToGroupIntent(inputValue)) {
        try {
          await addActivityToGroupDecisions(activity);
          setMessages((prev) => ([...prev, { id: uuidv4(), role: 'user', content: formatLocalizedAgentMessageContent(activeAgent, inputValue), created_at: new Date().toISOString() }, { id: uuidv4(), role: 'assistant', agent: activeAgent, type: 'text', content: `Added **${activity?.title || 'this activity'}** to Group Decisions ✅`, created_at: new Date().toISOString() }]));
        } catch (e) {
          setMessages((prev) => ([...prev, { id: uuidv4(), role: 'user', content: formatLocalizedAgentMessageContent(activeAgent, inputValue), created_at: new Date().toISOString() }, { id: uuidv4(), role: 'assistant', agent: activeAgent, type: 'text', content: `Couldn't add to Group Decisions: ${e?.response?.data?.error || e?.message || 'Unknown error'}`, created_at: new Date().toISOString() }]));
        } finally { setPendingActivitySuggestion(null); setInputValue(''); }
        return;
      }
      if (isNoIntent(inputValue)) setPendingActivitySuggestion(null);
    }

    const userMessage = { id: uuidv4(), role: 'user', content: formatLocalizedAgentMessageContent(activeAgent, inputValue), created_at: new Date().toISOString() };
    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      const cleanRawQuery = String(inputValue || '').trim();
      const mentionedOtherCountry = detectCrossCountryMention(cleanRawQuery, selectedCountry?.name);
      if (mentionedOtherCountry) {
        setPendingActivitySuggestion(null);
        setMessages((prev) => [...prev, {
          id: uuidv4(),
          role: 'assistant',
          agent: activeAgent,
          type: 'text',
          content: bajeText('countryScopeMismatch', {
            selectedCountry: selectedCountry?.name || bajeText('selectedCountryFallback'),
            mentionedCountry: mentionedOtherCountry,
          }),
          created_at: new Date().toISOString(),
        }]);
        return;
      }
      const tourismActivities = activeAgent === 'Tourism'
        ? getCountryScopedActivities(dbActivities, selectedCountry?.name)
        : [];
      const saleListings = activeAgent === 'Tourism'
        ? (propertyMarketListings || []).filter((listing) => listing?.active !== false && isSaleMarketListing(listing))
        : [];
      const tourismDiscoveryIntents = activeAgent === 'Tourism'
        ? detectDiscoveryIntentsFrontend(cleanRawQuery)
        : [];
      const tourismDiscoveryArea = activeAgent === 'Tourism'
        ? detectDiscoveryAreaFrontend(cleanRawQuery, tourismActivities, selectedCountry?.name)
        : null;
      const tourismBestMatch = activeAgent === 'Tourism' && tourismActivities.length
        ? findBestRegisteredActivityMatch(tourismActivities, cleanRawQuery)
        : null;
      const propertyBestMatch = activeAgent === 'Tourism' && saleListings.length
        ? findBestPropertyMarketListingMatch(saleListings, cleanRawQuery)
        : null;
      const propertyFilters = {
        propertyType: detectPropertyMarketType(cleanRawQuery),
        roomTypes: detectPropertyRoomTypes(cleanRawQuery),
        area: detectPropertyAreaFilter(cleanRawQuery, saleListings, selectedCountry?.name),
        bedrooms: detectPropertyBedroomFilter(cleanRawQuery),
        bathrooms: detectPropertyBathroomFilter(cleanRawQuery),
        price: detectPropertyPriceFilter(cleanRawQuery),
        size: detectPropertySizeFilter(cleanRawQuery),
        conditions: detectPropertyConditions(cleanRawQuery),
        zoningTypes: detectPropertyZoningTypes(cleanRawQuery),
        roadAccessTypes: detectPropertyRoadAccessTypes(cleanRawQuery),
        utilities: detectPropertyUtilities(cleanRawQuery),
        sort: detectPropertySort(cleanRawQuery),
      };
      const propertyListResults = activeAgent === 'Tourism'
        ? filterPropertyMarketListings(saleListings, propertyFilters)
        : [];
      const isPropertyQuery = activeAgent === 'Tourism'
        && (looksLikePropertyMarketQuery(cleanRawQuery) || !!propertyBestMatch?.listing);
      const shouldUsePropertyListingMatch = activeAgent === 'Tourism'
        && !!propertyBestMatch?.listing
        && (
          looksLikePropertyMarketQuery(cleanRawQuery)
          || !!propertyBestMatch?.exact
          || /\b(tell me about|how much|price|cost|size|spec|specs|bedroom|bathroom|where|location|address)\b/i.test(cleanRawQuery)
        );
      const shouldHandlePropertyList = isPropertyQuery
        && isPropertyMarketListQuery(cleanRawQuery)
        && !propertyBestMatch?.listing;
      const isExplicitListStyleQuery = /\b(activities|things to do|recommend|recommendations|top|best|options|ideas|list|show)\b/i.test(cleanRawQuery);
      const shouldPreferRegisteredMatch = activeAgent === 'Tourism'
        && !!tourismBestMatch?.activity
        && !isExplicitListStyleQuery;
      const isTourismDiscoveryQuery = activeAgent === 'Tourism'
        && looksLikeDiscoveryPromptFrontend(cleanRawQuery)
        && (tourismDiscoveryIntents.length > 0 || !!tourismDiscoveryArea)
        && !shouldPreferRegisteredMatch;

      if (isTourismDiscoveryQuery) {
        const matchedActivities = rankDiscoveryActivitiesFrontend(
          tourismActivities,
          tourismDiscoveryIntents,
          tourismDiscoveryArea,
          cleanRawQuery
        );

        const discoveryMessages = [];
        const summaryText = matchedActivities.length
          ? buildDiscoverySummaryFrontend(bajeText, tourismDiscoveryIntents, tourismDiscoveryArea, selectedCountry?.name || bajeText('thisCountry'))
          : bajeText('noRegisteredActivitiesYet', { country: selectedCountry?.name || bajeText('thisCountry') });

        discoveryMessages.push({
          id: uuidv4(),
          role: 'assistant',
          agent: activeAgent,
          type: 'text',
          content: summaryText,
          created_at: new Date().toISOString(),
        });

        if (tourismDiscoveryArea) {
          discoveryMessages.push({
            id: uuidv4(),
            role: 'assistant',
            agent: activeAgent,
            type: 'map',
            mapEmbedUrl: buildGMapsEmbedUrl(`${tourismDiscoveryArea}, ${selectedCountry?.name || ''}`),
            content: '',
            created_at: new Date().toISOString(),
          });
        }

        if (matchedActivities.length) {
          discoveryMessages.push({
            id: uuidv4(),
            role: 'assistant',
            agent: activeAgent,
            type: 'activity_list_cards',
            activities: matchedActivities,
            intents: tourismDiscoveryIntents,
            area: tourismDiscoveryArea,
            created_at: new Date().toISOString(),
          });
        }

        setPendingActivitySuggestion(null);
        setMessages((prev) => [...prev, ...discoveryMessages]);
        return;
      }

      if (shouldHandlePropertyList) {
        const summaryText = propertyListResults.length
          ? bajeText('propertyResultsFound', { country: selectedCountry?.name || bajeText('thisCountry') })
          : bajeText('noSaleListingsYet', { country: selectedCountry?.name || bajeText('thisCountry') });

        const nextMessages = [{
          id: uuidv4(),
          role: 'assistant',
          agent: activeAgent,
          type: 'text',
          content: summaryText,
          created_at: new Date().toISOString(),
        }];

        if (propertyListResults.length) {
          nextMessages.push({
            id: uuidv4(),
            role: 'assistant',
            agent: activeAgent,
            type: 'property_market',
            propertyType: propertyFilters.propertyType,
            filters: propertyFilters,
            context: 'chat-query',
            created_at: new Date().toISOString(),
          });
        }

        setPendingActivitySuggestion(null);
        setMessages((prev) => [...prev, ...nextMessages]);
        return;
      }

      if (activeAgent === 'Tourism' && !tourismBestMatch?.activity && !shouldUsePropertyListingMatch && isTourismLocationIntent(cleanRawQuery)) {
        const placeQuery = extractPlaceQuery(cleanRawQuery);
        const mapQuery = [placeQuery, selectedCountry?.name].filter(Boolean).join(', ');
        setPendingActivitySuggestion(null);
        setMessages((prev) => [...prev, {
          id: uuidv4(),
          role: 'assistant',
          agent: activeAgent,
          type: 'map',
          mapEmbedUrl: buildGMapsEmbedUrl(mapQuery),
          content: '',
          created_at: new Date().toISOString(),
        }]);
        return;
      }

      const recentTourismContext = messages
        .slice(-8)
        .filter((m) => m && (m.agent === activeAgent || (activeAgent === 'Tourism' && (m.type === 'activity_list_cards' || m.type === 'activity_suggestion' || m.type === 'map' || m.type === 'map_list')) || m.role === 'user'))
        .map((m) => ({
          role: m.role,
          agent: m.agent || null,
          type: m.type || 'text',
          content: typeof m.content === 'string' ? m.content.slice(0, 2000) : '',
          activity: m.activity ? {
            id: m.activity.id || null,
            title: m.activity.title || m.activity.name || '',
            location_name: m.activity.location_name || '',
            meeting_point_text: m.activity.meeting_point_text || '',
            meeting_point_address: m.activity.meeting_point_address || '',
            category: m.activity.category || '',
          } : null,
          activities: Array.isArray(m.activities) ? m.activities.slice(0, 5).map((a) => ({
            id: a.id || null,
            title: a.title || a.name || '',
            location_name: a.location_name || '',
            meeting_point_text: a.meeting_point_text || '',
            meeting_point_address: a.meeting_point_address || '',
            category: a.category || '',
          })) : [],
          maps: Array.isArray(m.maps) ? m.maps.slice(0, 5).map((mp) => ({
            title: mp.title || '',
            subtitle: mp.subtitle || '',
            mapEmbedUrl: mp.mapEmbedUrl || null,
          })) : [],
        }));

      const res = await api.post('/ask', {
        prompt: `${selectedCountry.name} ISLE using the ${activeAgent} tool: ${cleanRawQuery}`,
        rawQuery: cleanRawQuery,
        userId,
        countryName: selectedCountry.name,
        language: tourismLanguage,
        activityId: tourismBestMatch?.activity?.id || null, // Optional hint for the backend
        propertyListingId: shouldUsePropertyListingMatch ? propertyBestMatch?.listing?.id || null : null,
        conversationContext: recentTourismContext,
      });

      const assistantMessage = {
        id: uuidv4(),
        role: 'assistant',
        agent: activeAgent,
        type: res.data.responseType || 'text',
        title: res.data.title,
        mapEmbedUrl: res.data.mapEmbedUrl || null,
        maps: Array.isArray(res.data.maps) ? res.data.maps : [],
        content: res.data.response || res.data.text || 'No response',
        created_at: new Date().toISOString(),
      };

      const nextMessages = [];
      if (assistantMessage.type === 'map' || assistantMessage.content) nextMessages.push(assistantMessage);

      if (res.data.mode === 'discovery' && assistantMessage.type !== 'map' && res.data.mapEmbedUrl) {
        nextMessages.push({
          id: uuidv4(),
          role: 'assistant',
          agent: activeAgent,
          type: 'map',
          mapEmbedUrl: res.data.mapEmbedUrl,
          content: '',
          created_at: new Date().toISOString(),
        });
      }
      
      if (res.data.mode === 'discovery' && Array.isArray(res.data.activities) && res.data.activities.length) {
        nextMessages.push({
          id: uuidv4(),
          role: 'assistant',
          agent: activeAgent,
          type: 'activity_list_cards',
          activities: res.data.activities,
          intents: Array.isArray(res.data.detectedIntents) ? res.data.detectedIntents : [],
          area: res.data.detectedArea || null,
          created_at: new Date().toISOString(),
        });
      }
      
      if (res.data.mode === 'registered_activity' && res.data.activity?.id) {
        nextMessages.push({
          id: uuidv4(),
          role: 'assistant',
          agent: activeAgent,
          type: 'activity_suggestion',
          activity: res.data.activity,
          created_at: new Date().toISOString(),
        });
        setPendingActivitySuggestion(res.data.activity);
      } else {
        setPendingActivitySuggestion(null);
      }

      setMessages((prev) => [...prev, ...nextMessages]);
    } catch (err) {
      let errorMsg = 'Sorry mon Try again later';
      if (err?.response?.data?.detail) errorMsg = `AI error: ${err.response.data.detail}`;
      else if (err?.response?.data?.error) errorMsg = err.response.data.error;
      else if (err?.message) errorMsg = `Network: ${err.message}`;

      setMessages((prev) => [...prev, { id: uuidv4(), role: 'assistant', content: errorMsg, created_at: new Date().toISOString() }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } };

  const handleLogout = () => { localStorage.removeItem('auth_token'); navigate('/login', { replace: true }); };

  const toggleNav = () => setIsNavOpen(!isNavOpen);

  const navItems = [
    { name: bajeText('home'), path: '/' },
    { name: bajeText('profile'), path: '/profile' },
    { name: bajeText('savedChats'), path: '/saved-chats' },
    { name: bajeText('settings'), path: '/settings' },
    { name: bajeText('help'), path: '/help' },
    { name: bajeText('logout'), path: '/login', onClick: (e) => { e.preventDefault(); handleLogout(); setIsNavOpen(false); } },
  ];

  const isTourism = activeAgent === 'Tourism';
  const showTourismBar = isTourism && isTourismBarOpen;
  const isBills = activeAgent === 'Bills';
  const showBillsBar = isBills && isBillsBarOpen;

  const handleShowFacts = async () => {
    if (fetchingFactRef.current || !csrfToken) return;
    fetchingFactRef.current = true;
    try {
      const res = await api.get('/api/facts', { params: { country: selectedCountry.name } });
      setFact(res.data || { questions: 'What is the capital of Barbados?', answers: 'Bridgetown' });
      setIsFactsCardOpen(true); setIsTipCardOpen(false);
    } catch {
      setFact({ questions: 'What is the capital of Barbados?', answers: 'Bridgetown' });
      setIsFactsCardOpen(true); setIsTipCardOpen(false);
    } finally { fetchingFactRef.current = false; }
  };

  const handleShowTipFromTourismBar = (tipData) => {
    if (!tipData) return;
    setCurrentTip({ id: tipData.id ?? uuidv4(), tip_text: tipData.tip_text || tipData.description || tipData.attraction_name || '', attraction_name: tipData.attraction_name || '', description: tipData.description || '', location: tipData.location || '', operating_hours: tipData.operating_hours || '' });
    setIsTipCardOpen(true); setIsFactsCardOpen(false);
  };

  const launchLocalStaycationOnboarding = () => {
    if (isOnboardingActive && onboardingStep === 1) return;
    setLocalStaycationAnswer(null);
    setIsOnboardingActive(true);
    setOnboardingStep(1);
    setMessages((prev) => [...prev, createAssistantCardMessage({ type: 'onboarding', step: 1 })]);
  };

  const openPropertyInterestCard = (context = 'browse', nextAction = null) => {
    setMessages((prev) => [...prev, createAssistantCardMessage({ type: 'property_interest', context, nextAction })]);
  };

  const openPropertyMarketCard = (propertyType, context = 'browse', nextAction = null) => {
    setMessages((prev) => [...prev, createAssistantCardMessage({ type: 'property_market', propertyType, context, nextAction })]);
  };

  const startPropertyBrowseFromWelcome = ({ isLocal = false } = {}) => {
    if (isOnboardingActive || hasCompletedOnboarding) return;
    setIsLocalUser(isLocal);
    setLocalStaycationAnswer(null);
    setShowOnlyBucketList(false);
    setOnboardingData(createEmptyTourismOnboardingData());
    setIsOnboardingActive(false);
    setOnboardingStep(0);
    openPropertyInterestCard(
      isLocal ? 'local-pre-staycation' : 'welcome-skip',
      isLocal ? 'localStaycation' : null
    );
  };

  const openListingWhatsappPopup = (listing, options = {}) => {
    if (!listing) return;
    setWhatsappPopupData({
      listing,
      title: options.title || 'Connect on WhatsApp',
      description: options.description || 'Chat directly with the registered host or realtor.',
      ctaLabel: options.ctaLabel || 'Open WhatsApp',
      message: options.message,
      imageAlt: options.imageAlt || listing?.title || 'Listing',
      startDate: options.startDate || onboardingData?.startDate || '',
      endDate: options.endDate || onboardingData?.endDate || '',
    });
  };

  const startOnboarding = (isLocal = false) => {
    if (isOnboardingActive || hasCompletedOnboarding) return;
    setIsLocalUser(isLocal); setLocalStaycationAnswer(null);
    setShowOnlyBucketList(false);
    setOnboardingData(createEmptyTourismOnboardingData());
    if (isLocal) {
      startPropertyBrowseFromWelcome({ isLocal: true });
      return;
    }
    setIsOnboardingActive(true);
    setOnboardingStep(1);
    setMessages((prev) => [...prev, createAssistantCardMessage({ type: 'onboarding', step: 1 })]);
  };

  const openGuidedFlight = () => {
    setMessages((prev) => [...prev, createAssistantCardMessage({ type: 'guided_flight' })]);
  };

  const goToOnboardingStep = (step) => {
    setOnboardingStep(step);
    setMessages((prev) => [...prev, { id: uuidv4(), role: 'assistant', type: 'onboarding', step, created_at: new Date().toISOString() }]);
  };

  const handleInterestToggle = (value) => {
    setOnboardingData((prev) => {
      const exists = prev.interests.includes(value);
      const interests = exists ? prev.interests.filter((v) => v !== value) : [...prev.interests, value];
      return { ...prev, interests };
    });
  };

  const handleActivityToggle = (activityId, activityName) => {
    setOnboardingData((prev) => {
      const currentList = prev.selectedActivities || [];
      const exists = currentList.find((a) => a.id === activityId);
      let newList;
      if (exists) newList = currentList.filter((a) => a.id !== activityId);
      else newList = [...currentList, { id: activityId, name: activityName, scheduled_date: "", scheduled_time: "" }];
      return { ...prev, selectedActivities: newList };
    });
  };

  const createAccommodationBooking = async (listingId, checkIn, checkOut) => {
    if (!listingId || !checkIn || !checkOut || !isValidStayDateRange(checkIn, checkOut)) return;
    const token = getSmartToken(); if (!token) return;
    const guestName = (profileName || '').trim() || 'Guest';
    const key = `${listingId}|${checkIn}|${checkOut}|${guestName}`;
    if (createdBookingKeysRef.current.accommodation.has(key)) return;
    createdBookingKeysRef.current.accommodation.add(key);
    try { await api.post("/api/tourism-onboarding/book-accommodation", { listingId, checkIn, checkOut, guestName, country: selectedCountry?.name || 'Barbados' }, { headers: { Authorization: `Bearer ${token}` } }); } catch (err) {}
  };

  const createActivityBooking = async (activityId, activityDate, activityTime) => {
    if (!activityId || !activityDate || !activityTime) return;
    const token = getSmartToken(); if (!token) return;
    const guestName = (profileName || '').trim() || 'Guest';
    const key = `${activityId}|${activityDate}|${activityTime}|${guestName}`;
    if (createdBookingKeysRef.current.activities.has(key)) return;
    createdBookingKeysRef.current.activities.add(key);
    try { await api.post("/api/tourism-onboarding/book-activity", { activityId, activityDate, activityTime, guestName, country: selectedCountry?.name || 'Barbados' }, { headers: { Authorization: `Bearer ${token}` } }); } catch (err) {}
  };

  const ensureOnboardingRowId = async () => {
    const currentTripEnd = onboardingData?.endDate || onboardingData?.end_date || '';
    if (!hasCompletedOnboarding || hasTourismTripEnded(currentTripEnd)) {
      try { localStorage.removeItem('tourism_onboarding_id'); } catch {}
      setOnboardingRowId(null);
      return null;
    }

    if (onboardingRowId) return onboardingRowId;
    try {
      const cached = localStorage.getItem('tourism_onboarding_id');
      if (cached) {
        setOnboardingRowId(String(cached));
        return String(cached);
      }
    } catch {}
    const token = getSmartToken(); if (!token) return null;
    try {
      const res = await api.get('/api/tourist/onboarding/mine', { params: { country: selectedCountry?.name || undefined }, headers: { Authorization: `Bearer ${token}` } });
      const activeOnboarding = res?.data?.onboarding || null;
      const activeTripEnd = activeOnboarding?.end_date || activeOnboarding?.endDate || '';
      if (!activeOnboarding || activeOnboarding?.has_completed_onboarding === false || hasTourismTripEnded(activeTripEnd)) {
        try { localStorage.removeItem('tourism_onboarding_id'); } catch {}
        setOnboardingRowId(null);
        return null;
      }
      const oid = activeOnboarding?.id || res?.data?.id || res?.data?.onboarding_id || null;
      if (oid) { setOnboardingRowId(String(oid)); try { localStorage.setItem('tourism_onboarding_id', String(oid)); } catch {} return String(oid); }
    } catch (err) {}
    return null;
  };

  const appendChatActivity = async (activity, date, time) => {
    try {
      const token = getSmartToken(); if (!token) return;
      const oid = await ensureOnboardingRowId();
      const a = activity || {};
      const item = { id: a.id || a.activity_id || a.place_id || `chat_act_${uuidv4()}`, title: a.title || a.name || 'Activity', name: a.name || a.title || 'Activity', scheduled_date: date || null, scheduled_time: time || null, duration_minutes: a.duration_minutes ?? null, duration_text: a.duration_text ?? null, base_price: a.base_price ?? null, price_currency: a.price_currency || a.currency || null, meeting_point_text: a.meeting_point_text ?? null, meeting_point_address: a.meeting_point_address ?? null, category: a.category ?? null, short_description: a.short_description ?? null, country: selectedCountry?.name || 'Barbados', source: 'booking_card', created_at: new Date().toISOString() };
      const group_id = (() => { try { return localStorage.getItem('activeGroupId'); } catch { return null; } })();
      await api.post('/api/tourist/activities-scheduled/append', { column: 'chat_activities', onboarding_id: oid || onboardingRowId || null, group_id: group_id || null, items: [item] }, { headers: { Authorization: `Bearer ${token}` } });
    } catch (err) {}
  };

  const normalizeCategory = (v) => String(v || "").trim().toLowerCase();
  const ymd = (v) => { if (!v) return ""; const s = String(v); return s.length >= 10 ? s.slice(0, 10) : s; };

  const listTripDaysInclusive = (startYMD, endYMD) => {
    const ds = new Date(`${startYMD}T00:00:00Z`); const de = new Date(`${endYMD}T00:00:00Z`);
    if (isNaN(ds) || isNaN(de) || de < ds) return [];
    const out = []; for (let dt = new Date(ds); dt <= de; dt.setUTCDate(dt.getUTCDate() + 1)) out.push(dt.toISOString().slice(0, 10));
    return out;
  };

  const shuffle = (arr) => {
    const a = [...(arr || [])]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a;
  };

  const persistOnboardingSnapshot = async (nextData) => {
    try {
      const token = getSmartToken(); if (!token) return;
      const guestName = (profileName || "").trim() || "Guest";
      await api.post("/api/tourism-onboarding/complete", { sessionId: chatSessionId, country: selectedCountry?.name || "Barbados", budget: nextData.budget, startDate: nextData.startDate ? String(nextData.startDate).slice(0, 10) : null, endDate: nextData.endDate ? String(nextData.endDate).slice(0, 10) : null, wantReminder: nextData.wantReminder, stayOption: nextData.stayOption, stayListingId: nextData.stayListingId || null, interests: nextData.interests, wantBucket: nextData.wantBucket, selectedActivities: nextData.selectedActivities, travelerType: isLocalUser ? "local" : "tourist", guestName }, { headers: { Authorization: `Bearer ${token}` } });
    } catch (e) {}
  };

  const curateBucketListNow = async () => {
    setIsCurating(true);
    try {
      const start = ymd(onboardingData.startDate); const end = ymd(onboardingData.endDate);
      const isStaycation = isLocalUser && localStaycationAnswer === true;
      const shouldUseSelectedDates = !isLocalUser || isStaycation;
      if (shouldUseSelectedDates && (!start || !end)) { alert(`Please select your ${isStaycation ? "staycation" : "trip"} dates first.`); return; }
      if (!Array.isArray(onboardingData.interests) || onboardingData.interests.length === 0) { alert("Please select at least one interest first."); return; }
      if (!activitiesLoaded) { alert("Activities are still loading. Try again in a moment."); return; }
      if (!Array.isArray(dbActivities) || dbActivities.length === 0) { alert(rt(`No activities are available in ${displayCountryName} right now.`)); return; }

      const interestSet = new Set((onboardingData.interests || []).map(normalizeCategory));
      const matchesInterest = (a) => {
        const cat = normalizeCategory(a?.category || a?.type || a?.activity_type);
        const tags = Array.isArray(a?.tags) ? a.tags.map(normalizeCategory) : typeof a?.tags === "string" ? a.tags.split(/[\n,]+/g).map(normalizeCategory) : [];
        const text = normalizeCategory(`${a?.title || a?.name || ""} ${a?.description || ""}`);
        for (const it of interestSet) { if (!it) continue; if (cat && (cat === it || cat.includes(it))) return true; if (tags.some((t) => t === it || t.includes(it))) return true; if (text.includes(it)) return true; }
        return false;
      };

      const matching = dbActivities.filter(matchesInterest);
      const nonMatching = dbActivities.filter((a) => !matching.some((m) => m.id === a.id));
      const pool = matching.length ? [...matching, ...nonMatching] : [...dbActivities];
      const picked = shuffle(pool).slice(0, 5);

      const todayYMD = new Date().toISOString().slice(0, 10);
      const localDefaultEnd = new Date(); localDefaultEnd.setUTCDate(localDefaultEnd.getUTCDate() + 14);
      const localEndYMD = localDefaultEnd.toISOString().slice(0, 10);

      const tripDays = shouldUseSelectedDates ? listTripDaysInclusive(start, end) : listTripDaysInclusive(todayYMD, localEndYMD);
      if (shouldUseSelectedDates && !tripDays.length) { alert(`Please choose a valid ${isStaycation ? "staycation" : "trip"} date range first.`); return; }
      const usedDays = new Set();
      const pickDay = () => {
        if (!tripDays.length) return shouldUseSelectedDates ? start : todayYMD;
        if (tripDays.length >= 5) { for (let tries = 0; tries < 25; tries++) { const d = tripDays[Math.floor(Math.random() * tripDays.length)]; if (!usedDays.has(d)) { usedDays.add(d); return d; } } }
        return tripDays[Math.floor(Math.random() * tripDays.length)];
      };

      const hhmm = (t, fallback = "10:00") => { const s = String(t || "").trim(); if (!s) return fallback; const parts = s.split(":"); if (parts.length >= 2) return `${String(parts[0]).padStart(2, "0")}:${String(parts[1]).padStart(2, "0")}`; return fallback; };

      const curated = picked.map((a) => ({
        id: a.id, activity_id: a.id, name: a.title || a.name || "Activity", title: a.title || a.name || "Activity", category: a.category || "Other", scheduled_date: pickDay(), scheduled_time: hhmm(a.start_time, "10:00"), cover_image_url: a.cover_image_url || a.cover_image || null, meeting_point_text: a.meeting_point_text || null, curated: true,
      }));

      const nextData = {
        ...onboardingData, wantBucket: true, selectedActivities: (() => {
          const existing = Array.isArray(onboardingData.selectedActivities) ? onboardingData.selectedActivities : [];
          const merged = [...existing]; const seen = new Set(existing.map((x) => x?.id || x?.activity_id));
          for (const c of curated) { const key = c?.id || c?.activity_id; if (!key || seen.has(key)) continue; seen.add(key); merged.push(c); } return merged;
        })(),
      };

      setOnboardingData(nextData); setShowOnlyBucketList(true);
      await persistOnboardingSnapshot(nextData);
      goToOnboardingStep(6);
    } finally { setIsCurating(false); }
  };

  const handleActivityScheduleChange = (activityId, key, value) => {
    setOnboardingData((prev) => {
      const nextList = (prev.selectedActivities || []).map((a) => a.id === activityId ? { ...a, [key]: value } : a);
      const updated = nextList.find((a) => a.id === activityId);
      if (updated?.scheduled_date && updated?.scheduled_time) createActivityBooking(activityId, updated.scheduled_date, updated.scheduled_time);
      return { ...prev, selectedActivities: nextList };
    });
  };

  const suggestStayOption = () => {
    if (!availableStayListingsLoaded) { alert('Available stays are still loading.'); return; }
    if (!Array.isArray(availableStayListings) || availableStayListings.length === 0) {
      alert('No accommodations are available for these dates right now.');
      return;
    }

    const suggested = availableStayListings[0];
    setOnboardingData((prev) => ({
      ...prev,
      stayOption: getStayListingLabel(suggested),
      stayListingId: suggested?.id || null,
    }));
    if (suggested?.id) {
      createAccommodationBooking(suggested.id, onboardingData.startDate, onboardingData.endDate);
    }
  };

  const finishOnboarding = async (wantBucketList) => {
    const updatedData = { ...onboardingData, wantBucket: wantBucketList };
    const ensureScheduledActivities = (list, startDate, endDate) => {
      const arr = Array.isArray(list) ? list : [];
      const parseYMD = (s) => { if (!s) return null; const parts = String(s).split("-"); if (parts.length !== 3) return null; const y = Number(parts[0]); const m = Number(parts[1]) - 1; const d = Number(parts[2]); if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null; return new Date(y, m, d); };
      const start = parseYMD(startDate); const end = parseYMD(endDate);
      const pickRandomYMD = () => {
        if (!start || !end || end < start) return "";
        const startMs = start.getTime(); const endMs = end.getTime(); const randMs = startMs + Math.floor(Math.random() * (endMs - startMs + 1)); const dt = new Date(randMs);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      };
      return arr.map((a) => ({ ...a, name: a.name || a.title || "", scheduled_date: a.scheduled_date || pickRandomYMD(), scheduled_time: a.scheduled_time || "10:00" }));
    };

    updatedData.selectedActivities = ensureScheduledActivities(updatedData.selectedActivities, updatedData.startDate, updatedData.endDate);
    setOnboardingData(updatedData); setIsOnboardingActive(false); setHasCompletedOnboarding(true);

    const interestsText = updatedData.interests && updatedData.interests.length ? updatedData.interests.join(', ') : 'Not specified yet';
    const activityText = updatedData.selectedActivities?.length > 0 
        ? updatedData.selectedActivities.map(a => `• ${a.name}${a.scheduled_date ? ` — ${a.scheduled_date}${a.scheduled_time ? ` ${a.scheduled_time}` : ''}` : ''}`).join('\n')
        : (wantBucketList ? '• AI will generate a bucket list for you' : '• No specific activities selected');

    const summaryText = ["Sweet! I've saved your trip profile:", `• Budget: ${updatedData.budget || 'Not specified'}`, `• Dates: ${updatedData.startDate && updatedData.endDate ? `${updatedData.startDate} → ${updatedData.endDate}` : (isLocalUser ? 'Local - N/A' : 'Not specified')}`, `• Encouragement reminders: ${updatedData.wantReminder ? 'Yes' : 'No'}`, `• Stay: ${updatedData.stayOption || (isLocalUser ? 'Local - N/A' : 'Not decided yet')}`, `• Interests: ${interestsText}`, "----------------", "**Your Activities:**", activityText].join('\n');

    setMessages((prev) => {
      const nextMessages = [...prev, createAssistantCardMessage({ content: summaryText, animated: false })];
      if (!isLocalUser) nextMessages.push(createAssistantCardMessage({ type: 'property_interest', context: 'post-visit' }));
      return nextMessages;
    });

    try {
      if (userId && chatSessionId) {
        const token = getSmartToken();
        if(!token) return;
        const guestName = (profileName || '').trim() || 'Guest';
        await api.post('/api/tourism-onboarding/complete', { sessionId: chatSessionId, country: selectedCountry.name, budget: updatedData.budget, startDate: updatedData.startDate ? String(updatedData.startDate).slice(0, 10) : null, endDate: updatedData.endDate ? String(updatedData.endDate).slice(0, 10) : null, wantReminder: updatedData.wantReminder, stayOption: updatedData.stayOption, stayListingId: updatedData.stayListingId || null, interests: updatedData.interests, wantBucket: updatedData.wantBucket, selectedActivities: updatedData.selectedActivities, travelerType: isLocalUser ? "local" : "tourist", guestName }, { headers: { 'Authorization': `Bearer ${token}` } });
      }
    } catch (err) {}
  };

  const displayCount = notificationCount > 9 ? '9+' : String(notificationCount);

  const renderMessageContent = (msg, isProximityOn = false) => {
    if (msg.type === 'guided_flight') {
      return <GuidedFlightCard onClose={() => setMessages((current) => current.filter((message) => message.id !== msg.id))} />;
    }
    if (msg.type === 'bills_calibration') {
      const item = msg.calibration || {};
      return (
        <section className="bills-calibration-message" aria-label={`${item.applianceName || 'Appliance'} money check-in`}>
          <strong className="bills-calibration-kicker">A QUICK MONEY CHECK-IN</strong>
          <h2>Hey, how's {item.applianceName || 'this appliance'} been going?</h2>
          <p>I'm checking that my estimate for your {item.billName || 'bill'} still feels right.</p>
          {!msg.started && !msg.complete && <ol>{(item.questions || []).map((question) => <li key={question}>{question}</li>)}</ol>}
          {msg.started && !msg.complete && (
            <div className="bills-calibration-conversation">
              {(msg.answers || []).map((answer, index) => <p className="answer" key={`${answer}-${index}`}>{answer}</p>)}
              <p className="question">{msg.question}</p>
              <form onSubmit={(event) => { event.preventDefault(); respondBillsCalibration(msg); }}>
                <input aria-label="Appliance check-in answer" value={msg.draft || ''} onChange={(event) => updateCalibrationMessage(msg.id, (current) => ({ ...current, draft: event.target.value }))} placeholder="Type your answer" />
                <button type="submit" disabled={msg.sending || !String(msg.draft || '').trim()}>{msg.sending ? 'Saving...' : 'Send'}</button>
              </form>
            </div>
          )}
          {msg.complete && <p className="bills-calibration-complete">{msg.completionMessage || `${item.applianceName || 'Appliance'} usage is up to date.`}</p>}
          {msg.error && <p className="bills-calibration-error">{msg.error}</p>}
          {!msg.started && !msg.complete && <div className="bills-calibration-actions"><button type="button" onClick={() => startBillsCalibration(msg)}>Yeah, let's check it</button><button type="button" onClick={() => acknowledgeBillsCalibration(msg)}>Everything's about the same</button></div>}
        </section>
      );
    }
    if (msg.type === 'activity_suggestion') {
      const a = msg.activity || {};
      return (
        <div style={{ background: '#ffffff', borderRadius: 12, padding: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.10)', maxWidth: 420 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>{a.title || a.name || 'Activity'}</div>
          {a.short_description && <div style={{ fontSize: 13, color: '#374151', marginBottom: 8 }}>{a.short_description}</div>}
          <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 10 }}>
            {a.duration_text ? `⏱️ ${a.duration_text}` : null}{a.base_price != null ? ` • 💰 ${a.base_price} ${a.price_currency || 'USD'}` : ''}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => setInputValue('Yes')} style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid #1E90FF', background: '#eff6ff', color: '#1d4ed8', fontWeight: 700, cursor: 'pointer' }}>Yes, book it</button>
            <button type="button" onClick={() => setInputValue('Add to group decisions')} style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid #d1d5db', background: '#ffffff', color: '#111827', fontWeight: 700, cursor: 'pointer' }}>Add to group decisions</button>
            <button type="button" onClick={() => setInputValue('No')} style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid #d1d5db', background: '#ffffff', color: '#111827', fontWeight: 700, cursor: 'pointer' }}>No</button>
          </div>
        </div>
      );
    }

    if (msg.type === 'activity_list_cards') {
      const acts = Array.isArray(msg.activities) ? msg.activities : [];
      return (
        <div style={{ display: 'grid', gap: 12, width: '100%', maxWidth: 560 }}>
          {acts.map((a) => {
            const defaultDate = onboardingData?.startDate || new Date().toISOString().slice(0, 10);
            const defaultTime = String(a?.start_time || '10:00').slice(0, 5) || '10:00';
            return (
              <div key={a.id || a.title} style={{ background: '#ffffff', borderRadius: 12, padding: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.10)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 800, marginBottom: 4 }}>{rt(a.title || a.name || 'Activity')}</div>
                    {a.short_description && <div style={{ fontSize: 13, color: '#374151', marginBottom: 8 }}>{rt(a.short_description)}</div>}
                  </div>
                  <button type="button" onClick={() => setViewingActivity(a)} style={{ padding: '6px 10px', borderRadius: 999, border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer', fontWeight: 700 }}>{rt('Details')}</button>
                </div>
                <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 10 }}>
                  {a.category ? `${rt(a.category)}` : rt('Activity')}{a.duration_text ? ` • ⏱️ ${rt(a.duration_text)}` : ''}{a.base_price != null ? ` • 💰 ${a.base_price} ${a.price_currency || 'USD'}` : ' • Contact for price'}{a.location_name || a.meeting_point_text || a.meeting_point_address ? ` • 📍 ${rt(a.location_name || a.meeting_point_text || a.meeting_point_address)}` : ''}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => setMessages((prev) => ([...prev, { id: uuidv4(), role: 'assistant', agent: activeAgent, type: 'activity_booking_card', activity: a, suggested_date: defaultDate, suggested_time: defaultTime, created_at: new Date().toISOString() }]))} style={{ padding: '8px 12px', borderRadius: 999, border: 'none', background: '#1E90FF', color: 'white', fontWeight: 700, cursor: 'pointer' }}>{rt('Book this')}</button>
                  <button type="button" onClick={async () => { try { await addActivityToGroupDecisions(a); setMessages((prev) => ([...prev, { id: uuidv4(), role: 'assistant', agent: activeAgent, type: 'text', content: `Added **${rt(a.title || 'this activity')}** to Group Decisions ✅`, created_at: new Date().toISOString() }])); } catch (e) { setMessages((prev) => ([...prev, { id: uuidv4(), role: 'assistant', agent: activeAgent, type: 'text', content: `Couldn't add: ${e?.response?.data?.error || e?.message || 'Error'}`, created_at: new Date().toISOString() }])); } }} style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid #d1d5db', background: '#ffffff', color: '#111827', fontWeight: 700, cursor: 'pointer' }}>{rt('Add to group')}</button>
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    if (msg.type === 'activity_booking_card') {
      const a = msg.activity || {};
      const defaultDate = msg.suggested_date || (onboardingData?.startDate || new Date().toISOString().slice(0, 10));
      const defaultTime = msg.suggested_time || "10:00";
      return (
        <div style={{ background: '#ffffff', borderRadius: 12, padding: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.10)', maxWidth: 460 }}>
          <div style={{ fontWeight: 800, marginBottom: 6 }}>{rt('A Booking Card')}</div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>{rt(a.title || a.name || 'Activity')}</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <div style={{ flex: 1, minWidth: 140 }}>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>{rt('Date')}</div>
              <input type="date" defaultValue={defaultDate} onChange={(e) => { const v = e.target.value; setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, suggested_date: v } : m)); }} style={{ width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid #d1d5db' }} />
            </div>
            <div style={{ flex: 1, minWidth: 140 }}>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>{rt('Time')}</div>
              <input type="time" defaultValue={defaultTime} onChange={(e) => { const v = e.target.value; setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, suggested_time: v } : m)); }} style={{ width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid #d1d5db' }} />
            </div>
          </div>
          <button type="button" onClick={() => { const activityId = a.id; const date = msg.suggested_date || defaultDate; const time = msg.suggested_time || defaultTime; createActivityBooking(activityId, date, time); appendChatActivity(a, date, time); setMessages((prev) => ([ ...prev, { id: uuidv4(), role: 'assistant', agent: activeAgent, type: 'text', content: `Booked **${rt(a.title || 'activity')}** for ${date} at ${time} ✅`, created_at: new Date().toISOString() } ])); }} style={{ background: '#1E90FF', color: 'white', border: 'none', borderRadius: 999, padding: '10px 14px', fontWeight: 800, cursor: 'pointer' }}>{rt('Confirm booking')}</button>
        </div>
      );
    }

    if (msg.type === 'property_interest') {
      return (
        <div style={{ background: '#ffffff', borderRadius: '12px', padding: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.10)', maxWidth: 420 }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 8 }}>{bajeText('propertyInterestTitle')}</div>
          <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, marginBottom: 12 }}>
            {msg.nextAction === 'localStaycation'
              ? bajeText('propertyInterestLocalDescription')
              : bajeText('propertyInterestBrowseDescription')}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => openPropertyMarketCard('house', msg.context, msg.nextAction)} style={{ padding: '8px 14px', borderRadius: 999, border: '1px solid #1E90FF', background: '#eff6ff', color: '#1d4ed8', fontWeight: 700, cursor: 'pointer' }}>{bajeText('housesForSale')}</button>
            <button type="button" onClick={() => openPropertyMarketCard('land', msg.context, msg.nextAction)} style={{ padding: '8px 14px', borderRadius: 999, border: '1px solid #14532d', background: '#f0fdf4', color: '#166534', fontWeight: 700, cursor: 'pointer' }}>{bajeText('landForSale')}</button>
            <button
              type="button"
              onClick={() => {
                if (msg.nextAction === 'localStaycation') launchLocalStaycationOnboarding();
                else setMessages((prev) => [...prev, createAssistantCardMessage({ content: bajeText('skipPropertyMarket') })]);
              }}
              style={{ padding: '8px 14px', borderRadius: 999, border: '1px solid #d1d5db', background: '#ffffff', color: '#111827', fontWeight: 700, cursor: 'pointer' }}
            >
              {bajeText('skip')}
            </button>
          </div>
        </div>
      );
    }

    if (msg.type === 'property_market') {
      const wantsLand = msg.propertyType === 'land';
      const wantsHouse = msg.propertyType === 'house';
      const effectiveFilters = {
        propertyType: msg.filters?.propertyType || msg.propertyType || 'all',
        roomTypes: msg.filters?.roomTypes || [],
        area: msg.filters?.area || null,
        bedrooms: msg.filters?.bedrooms || null,
        bathrooms: msg.filters?.bathrooms || null,
        price: msg.filters?.price || null,
        size: msg.filters?.size || null,
        conditions: msg.filters?.conditions || [],
        zoningTypes: msg.filters?.zoningTypes || [],
        roadAccessTypes: msg.filters?.roadAccessTypes || [],
        utilities: msg.filters?.utilities || [],
        sort: msg.filters?.sort || 'recent',
      };
      const matchingProperties = filterPropertyMarketListings(propertyMarketListings || [], effectiveFilters);

      return (
        <div style={{ background: '#ffffff', borderRadius: '12px', padding: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.10)', maxWidth: 520 }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 8 }}>{wantsLand ? bajeText('landForSale') : wantsHouse ? bajeText('housesForSale') : bajeText('propertiesForSale')}</div>
          <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, marginBottom: 12 }}>
            {bajeText('selectListingToOpenRealtorCard')}
          </div>

          <div style={{ display: 'grid', gap: 10, maxHeight: 360, overflowY: 'auto', marginBottom: msg.nextAction === 'localStaycation' ? 12 : 0 }}>
            {!propertyMarketLoaded ? (
              <div style={{ padding: 12, borderRadius: 10, background: '#f8fafc', color: '#64748b', textAlign: 'center' }}>{rt(bajeText('loadingProperties'))}</div>
            ) : matchingProperties.length === 0 ? (
              <div style={{ padding: 12, borderRadius: 10, background: '#f8fafc', color: '#64748b', textAlign: 'center' }}>{rt(bajeText('noMatchingProperties'))}</div>
            ) : (
              matchingProperties.map((listing) => {
                const featureItems = wantsLand
                  ? [
                      listing?.lot_size_sqm ? `${listing.lot_size_sqm} sqm` : null,
                      listing?.zoning_type || null,
                      listing?.road_access || null,
                    ].filter(Boolean)
                  : [
                      listing?.bedrooms ? `${listing.bedrooms} bd` : null,
                      listing?.bathrooms ? `${listing.bathrooms} ba` : null,
                      listing?.size_sqm ? `${listing.size_sqm} sqm` : null,
                    ].filter(Boolean);

                return (
                  <div key={listing.id || `${listing.title}-${listing.sale_price}`} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 10, background: '#ffffff' }}>
                    {listing?.cover_photo ? (
                      <img src={listing.cover_photo} alt={listing.title || 'Property listing'} style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 10, marginBottom: 10 }} />
                    ) : null}
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>{listing?.title || (wantsLand ? 'Land listing' : 'House listing')}</div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{getListingLocationLabel(listing)}</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginTop: 8 }}>{formatListingMoney(listing?.sale_price, listing?.currency || 'USD')}</div>
                    {featureItems.length > 0 ? (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                        {featureItems.map((item) => (
                          <span key={item} style={{ padding: '4px 8px', borderRadius: 999, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 11, color: '#334155', fontWeight: 600 }}>{item}</span>
                        ))}
                      </div>
                    ) : null}
                    {truncateListingText(listing?.description || listing?.utilities_summary || listing?.neighborhood_overview) ? (
                      <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5, marginTop: 8 }}>
                        {truncateListingText(listing?.description || listing?.utilities_summary || listing?.neighborhood_overview)}
                      </div>
                    ) : null}
                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <button
                        type="button"
                        onClick={() => setViewingPropertyListing(listing)}
                        style={{ flex: 1, padding: '10px 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontWeight: 700, cursor: 'pointer' }}
                      >
                        {rt('View Details')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openListingWhatsappPopup(listing, {
                          title: bajeText('connectWithRealtor'),
                          description: bajeText('reachOutAboutProperty', { property: listing?.title || bajeText('thisProperty') }),
                          ctaLabel: bajeText('chatWithRealtor'),
                          message: bajeText('interestedInProperty', { property: listing?.title || bajeText('thisProperty') }),
                          imageAlt: listing?.title || 'Property listing',
                        })}
                        style={{ flex: 1, padding: '10px 12px', borderRadius: 999, border: 'none', background: '#111827', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
                      >
                        {bajeText('contactRealtor')}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {msg.nextAction === 'localStaycation' ? (
            <button type="button" onClick={launchLocalStaycationOnboarding} style={{ width: '100%', padding: '10px 12px', borderRadius: 999, border: '1px solid #1E90FF', background: '#ffffff', color: '#1E90FF', fontWeight: 700, cursor: 'pointer' }}>
              Continue to Staycation
            </button>
          ) : null}
        </div>
      );
    }

    if (msg.type === 'onboarding') {
      const isCurrent = isOnboardingActive && msg.step === onboardingStep;
      const baseCardStyle = { background: '#ffffff', borderRadius: '12px', padding: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.10)', maxWidth: '100%', fontSize: '14px', color: '#111827', opacity: isCurrent ? 1 : 0.7, pointerEvents: isCurrent ? 'auto' : 'none' };

      if (msg.step === 1) {
        return (
          <div style={baseCardStyle}>
            {isLocalUser ? (
              <>
                {localStaycationAnswer === null ? (
                  <>
                    <div style={{ fontWeight: 600, marginBottom: 8 }}>{rt('Are you looking to do a staycation?')}</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" disabled={!isCurrent} onClick={() => { setLocalStaycationAnswer(true); setOnboardingData((prev) => ({ ...prev })); }} style={{ padding: '8px 16px', borderRadius: '999px', border: '1px solid #1E90FF', background: '#eff6ff', color: '#1d4ed8', fontWeight: 600, cursor: !isCurrent ? 'not-allowed' : 'pointer' }}>{rt('Yes')}</button>
                      <button type="button" disabled={!isCurrent} onClick={() => { setLocalStaycationAnswer(false); goToOnboardingStep(4); }} style={{ padding: '8px 16px', borderRadius: '999px', border: '1px solid #d1d5db', background: '#ffffff', color: '#111827', fontWeight: 600, cursor: !isCurrent ? 'not-allowed' : 'pointer' }}>{rt('No')}</button>
                    </div>
                  </>
                ) : localStaycationAnswer ? (
                  <>
                    <div style={{ fontWeight: 600, marginBottom: 8 }}>{rt('Staycation Budget')}</div>
                    <select value={onboardingData.budget} disabled={!isCurrent || isCurating} onChange={(e) => setOnboardingData((prev) => ({ ...prev, budget: e.target.value }))} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db', marginBottom: 12 }}>
                      <option value="">{rt('Select your budget')}</option><option value="$200-5000">$200–5,000</option><option value="$6000">$6,000</option><option value="$10,000">$10,000</option><option value="Other">{rt('Other')}</option>
                    </select>
                    <button type="button" disabled={!isCurrent || !onboardingData.budget} onClick={() => goToOnboardingStep(2)} style={{ background: '#1E90FF', color: 'white', border: 'none', borderRadius: '999px', padding: '8px 16px', cursor: !isCurrent || !onboardingData.budget ? 'not-allowed' : 'pointer' }}>{rt('Next')}</button>
                  </>
                ) : null}
              </>
            ) : (
              <>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>{rt('Trip Budget')}</div>
                <select value={onboardingData.budget} disabled={!isCurrent || isCurating} onChange={(e) => setOnboardingData((prev) => ({ ...prev, budget: e.target.value }))} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db', marginBottom: 12 }}>
                  <option value="">{rt('Select your budget')}</option><option value="$200-5000">$200–5,000</option><option value="$6000">$6,000</option><option value="$10,000">$10,000</option><option value="Other">{rt('Other')}</option>
                </select>
                <button type="button" disabled={!isCurrent || !onboardingData.budget} onClick={() => goToOnboardingStep(2)} style={{ background: '#1E90FF', color: 'white', border: 'none', borderRadius: '999px', padding: '8px 16px', cursor: !isCurrent || !onboardingData.budget ? 'not-allowed' : 'pointer' }}>{rt('Next')}</button>
              </>
            )}
          </div>
        );
      }

      if (msg.step === 2) {
        const isStaycation = isLocalUser && localStaycationAnswer === true;
        return (
          <div style={baseCardStyle}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{rt(isStaycation ? 'Staycation Dates' : 'Trip Dates')}</div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '120px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: 4 }}>{rt('Start date')}</label>
                <input type="date" disabled={!isCurrent} value={onboardingData.startDate} onChange={(e) => setOnboardingData((prev) => {
                  const nextStartDate = e.target.value;
                  const keepEndDate = prev?.endDate && isValidStayDateRange(nextStartDate, prev.endDate);
                  return {
                    ...prev,
                    startDate: nextStartDate,
                    endDate: keepEndDate ? prev.endDate : '',
                    stayOption: '',
                    stayListingId: null,
                  };
                })} style={{ width: '100%', padding: '6px 8px', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </div>
              <div style={{ flex: 1, minWidth: '120px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: 4 }}>{rt('End date')}</label>
                <input type="date" disabled={!isCurrent} min={nextAllowedEndDate || undefined} value={onboardingData.endDate} onChange={(e) => setOnboardingData((prev) => ({ ...prev, endDate: e.target.value, stayOption: '', stayListingId: null }))} style={{ width: '100%', padding: '6px 8px', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </div>
            </div>
            {hasInvalidStayDateRange ? (
              <div style={{ fontSize: 12, color: '#b91c1c', marginBottom: 10 }}>
                {rt('End date must be after the start date.')}
              </div>
            ) : null}
            <button type="button" disabled={!isCurrent || !onboardingData.startDate || !onboardingData.endDate || hasInvalidStayDateRange} onClick={() => goToOnboardingStep(3)} style={{ background: '#1E90FF', color: 'white', border: 'none', borderRadius: '999px', padding: '8px 16px', cursor: !isCurrent || !onboardingData.startDate || !onboardingData.endDate || hasInvalidStayDateRange ? 'not-allowed' : 'pointer' }}>{rt('Next')}</button>
          </div>
        );
      }

      if (msg.step === 3) {
        const isStaycation = isLocalUser && localStaycationAnswer === true;
        const selectedHotelObj = availableStayListings.find((listing) => onboardingData.stayOption === getStayListingLabel(listing));

        return (
          <div style={baseCardStyle}>
            {renderOnboardingCountryBadge()}
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{rt(isStaycation ? `Where will you stay for your staycation in ${displayCountryName}?` : `Where do you plan to stay in ${displayCountryName}?`)}</div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: '100%', minWidth: 0, marginBottom: 10 }}>
                <select disabled={!isCurrent || !availableStayListingsLoaded} value={onboardingData.stayOption} onChange={(e) => { const value = e.target.value; const found = availableStayListings.find((listing) => getStayListingLabel(listing) === value); setOnboardingData((prev) => ({ ...prev, stayOption: value, stayListingId: found?.id || null })); if (found?.id) { createAccommodationBooking(found.id, onboardingData.startDate, onboardingData.endDate); } }} style={{ flex: '1 1 0', width: 0, minWidth: 0, maxWidth: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                <option value="">{rt(`Choose a place to stay in ${displayCountryName}`)}</option>
                {availableStayListings.map((listing) => <option key={listing.id} value={getStayListingLabel(listing)}>{rt(listing.title || 'Accommodation')} — {getStayListingPriceLabel(listing)} — {rt(listing.room_type || listing.property_type || 'Stay')} — ⭐ {getStayListingRatingLabel(listing)}</option>)}
                <option value="Not sure yet">{rt("I'm not sure yet")}</option>
                </select>
                  {selectedHotelObj && (<button type="button" onClick={() => setViewingHotel(selectedHotelObj)} style={{ flex: '0 0 auto', background: '#F3E8FF', color: '#7E22CE', border: '1px solid #D8B4FE', borderRadius: '8px', padding: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title={rt('View Details')}><Eye size={20} /></button>)}
              </div>
              {!availableStayListingsLoaded ? (
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>{rt(`Checking live accommodation availability in ${displayCountryName} for your trip dates...`)}</div>
              ) : availableStayListings.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>{rt(`No accommodation listings are available in ${displayCountryName} for those dates right now.`)}</div>
              ) : null}
              {selectedHotelObj?.id ? (
                <div style={{ border: '1px solid #dcfce7', background: '#f0fdf4', borderRadius: 12, padding: 12, marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, color: '#14532d', marginBottom: 6 }}>{rt('Ready to Confirm')}</div>
                  <div style={{ fontSize: 13, color: '#166534', lineHeight: 1.5, marginBottom: 10 }}>
                    {rt(`Chat with the accommodation provider on WhatsApp to confirm ${rt(selectedHotelObj?.title || 'your stay')} in ${displayCountryName} for ${onboardingData.startDate || '[start date]'} to ${onboardingData.endDate || '[end date]' }.`)}
                  </div>
                  <button
                    type="button"
                    onClick={() => openListingWhatsappPopup(selectedHotelObj, {
                      title: rt('Ready to Confirm'),
                      description: rt(`Connect with the accommodation provider for ${rt(selectedHotelObj?.title || 'your selected stay')}.`),
                      ctaLabel: rt('Confirm on WhatsApp'),
                      message: rt(`Hi, I'm ready to confirm ${rt(selectedHotelObj?.title || 'this accommodation')} in ${displayCountryName} for ${onboardingData.startDate || '[start date]'} to ${onboardingData.endDate || '[end date]'}.`),
                      imageAlt: selectedHotelObj?.title || 'Accommodation listing',
                    })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 999, border: 'none', background: '#25D366', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {rt('Open WhatsApp')}
                  </button>
                </div>
              ) : null}
              <button type="button" disabled={!isCurrent || !availableStayListingsLoaded || availableStayListings.length === 0} onClick={suggestStayOption} style={{ background: 'white', border: '1px solid #1E90FF', color: '#1E90FF', borderRadius: '999px', padding: '6px 12px', fontSize: '13px', marginBottom: 8, cursor: (!isCurrent || isCurating || !availableStayListingsLoaded || availableStayListings.length === 0) ? 'not-allowed' : 'pointer' }}>{rt('Suggest one for me')}</button>
            <button type="button" disabled={!isCurrent || !onboardingData.stayOption} onClick={() => goToOnboardingStep(4)} style={{ background: '#1E90FF', color: 'white', border: 'none', borderRadius: '999px', padding: '8px 16px', cursor: !isCurrent || !onboardingData.stayOption ? 'not-allowed' : 'pointer' }}>{rt('Next')}</button>
          </div>
        );
      }

      if (msg.step === 4) {
        const interestOptions = ['Surfing', 'Partying', 'Foodie', 'Culture', 'Nature', 'Family fun', 'Other'];
        const isChecked = (val) => onboardingData.interests.includes(val);
        return (
          <div style={baseCardStyle}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{rt('Your Interests')}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: 10 }}>
              {interestOptions.map((opt) => (<button key={opt} type="button" disabled={!isCurrent} onClick={() => handleInterestToggle(opt)} style={{ padding: '6px 10px', borderRadius: '999px', border: isChecked(opt) ? '1px solid #1E90FF' : '1px solid #d1d5db', background: isChecked(opt) ? '#1E90FF' : '#ffffff', color: isChecked(opt) ? '#ffffff' : '#111827', fontSize: '13px', cursor: !isCurrent ? 'not-allowed' : 'pointer' }}>{rt(opt)}</button>))}
            </div>
            <button type="button" disabled={!isCurrent || onboardingData.interests.length === 0} onClick={() => goToOnboardingStep(5)} style={{ background: '#1E90FF', color: 'white', border: 'none', borderRadius: '999px', padding: '8px 16px', cursor: !isCurrent || onboardingData.interests.length === 0 ? 'not-allowed' : 'pointer' }}>{rt('Next')}</button>
          </div>
        );
      }

      if (msg.step === 5) {
        return (
          <div style={baseCardStyle}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{rt('Bucket List')}</div>
            <div style={{ display: 'flex', gap: '8px', flexDirection: 'column' }}>
              <button type="button" disabled={!isCurrent} onClick={() => { if (!isCurrent) return; curateBucketListNow(); }} style={{ width: '100%', background: '#1E90FF', color: 'white', border: 'none', borderRadius: '999px', padding: '10px 0', cursor: !isCurrent ? 'not-allowed' : 'pointer', fontWeight: 500 }}>{rt(isCurating ? 'Curating your bucket list…' : 'Yes, curate it for me!')}</button>
              <button type="button" disabled={!isCurrent} onClick={() => { setOnboardingData((prev) => ({ ...prev, wantBucket: false })); goToOnboardingStep(6); }} style={{ width: '100%', background: '#ffffff', color: '#1F2933', border: '1px solid #d1d5db', borderRadius: '999px', padding: '10px 0', cursor: !isCurrent ? 'not-allowed' : 'pointer', fontWeight: 500 }}>{rt('Choose my own')}</button>
            </div>
          </div>
        );
      }

      if (msg.step === 6) {
        return (
          <div style={baseCardStyle}>
            {renderOnboardingCountryBadge()}
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{rt(`Choose activities in ${displayCountryName}`)}</div>
            <div style={{ maxHeight: '250px', overflowY: 'auto', marginBottom: '16px', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px', background: '#f8fafc' }}>
              {!activitiesLoaded ? (
                <div style={{ padding: '10px', textAlign: 'center', color: '#64748b' }}>{rt(`Loading activities in ${displayCountryName}...`)}</div>
              ) : dbActivities.length === 0 ? (
                <div style={{ padding: '10px', textAlign: 'center', color: '#64748b' }}>{rt(`No activities are available in ${displayCountryName} right now.`)}</div>
              ) : (
                (showOnlyBucketList ? (onboardingData.selectedActivities || []) : dbActivities).map((rawAct) => {
                  const actId = rawAct?.id || rawAct?.activity_id || rawAct?.activityId;
                  const base = actId ? activityById.get(actId) : null;
                  const act = base ? { ...base, ...rawAct, id: actId } : rawAct;
                   const isSelected = onboardingData.selectedActivities?.some(a => a.id === act.id);
                   const selectedObj = onboardingData.selectedActivities?.find(a => a.id === act.id);
                   const activityName = rt(act.title || act.name || "Untitled Activity"); 
                   
                   return (
                     <div key={act.id} onClick={() => isCurrent && handleActivityToggle(act.id, activityName)} style={{ display: 'flex', alignItems: 'center', padding: '10px', marginBottom: '6px', borderRadius: '8px', background: 'white', border: isSelected ? '1px solid #1E90FF' : '1px solid #e2e8f0', cursor: isCurrent ? 'pointer' : 'default', transition: 'all 0.2s', position: 'relative' }}>
                        <div style={{ width: '18px', height: '18px', borderRadius: '4px', border: isSelected ? '5px solid #1E90FF' : '1px solid #cbd5e1', marginRight: '10px', flexShrink: 0, backgroundColor: isSelected ? '#1E90FF' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {isSelected && <Check size={12} color="white" />}
                        </div>
                        <div style={{ flex: 1, paddingRight: '35px' }}>
                           <div style={{ fontWeight: 600, fontSize: '13px', color: '#334155' }}>{activityName}</div>
                           <div style={{ fontSize: '11px', color: '#64748b', display:'flex', gap:'8px', marginTop:'2px' }}>
                             {(act.base_price !== undefined || act.price) && <span>💵 {act.base_price || act.price} {act.price_currency || ''}</span>}
                             {(act.duration_text || act.duration) && <span>⏱️ {rt(act.duration_text || act.duration)}</span>}
                           </div>
                        {isSelected && (
                          <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                              <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>{rt('Date')}</span>
                              <input type="date" value={selectedObj?.scheduled_date || ''} min={onboardingData.startDate || undefined} max={onboardingData.endDate || undefined} onChange={(e) => handleActivityScheduleChange(act.id, 'scheduled_date', e.target.value)} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 8px', fontSize: 12, background: '#fff' }} />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                              <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>{rt('Time')}</span>
                              <input type="time" value={selectedObj?.scheduled_time || ''} onChange={(e) => handleActivityScheduleChange(act.id, 'scheduled_time', e.target.value)} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 8px', fontSize: 12, background: '#fff' }} />
                            </div>
                          </div>
                        )}
                        </div>
                        <button type="button" onClick={(e) => { e.stopPropagation(); setViewingActivity(act); }} style={{ position: 'absolute', right: '10px', background: '#F3E8FF', color: '#7E22CE', border: '1px solid #D8B4FE', borderRadius: '6px', width: '28px', height: '28px', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5 }} title={rt('View Details')}><Eye size={16} /></button>
                     </div>
                   );
                })
              )}
            </div>
            <button type="button" disabled={!isCurrent} onClick={() => finishOnboarding(!!onboardingData.wantBucket)} style={{ width: '100%', background: '#1E90FF', color: 'white', border: 'none', borderRadius: '999px', padding: '10px 0', cursor: !isCurrent ? 'not-allowed' : 'pointer', fontWeight: 600 }}>{rt('Confirm Selection')} ({onboardingData.selectedActivities?.length || 0})</button>
          </div>
        );
      }
      return <div style={baseCardStyle}>{rt('Loading trip setup…')}</div>;
    }

    if (msg.type === 'map_list' && Array.isArray(msg.maps) && msg.maps.length) {
      return (
        <div style={{ background: '#ffffff', borderRadius: '12px', padding: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', maxWidth: '100%' }}>
          {msg.content ? <div style={{ fontSize: 14, color: '#111827', marginBottom: 10, lineHeight: 1.5 }}>{msg.content}</div> : null}
          <div style={{ display: 'grid', gap: 12 }}>
            {msg.maps.map((mapItem, idx) => (
              <div key={`${mapItem.title || 'map'}-${idx}`} style={{ border: '1px solid #e5e7eb', borderRadius: 12, overflow: 'hidden', background: '#f8fafc' }}>
                <div style={{ padding: '10px 12px', borderBottom: '1px solid #e5e7eb', background: '#ffffff' }}>
                  <div style={{ fontWeight: 800, color: '#111827' }}>{mapItem.title || `Location ${idx + 1}`}</div>
                  {mapItem.subtitle ? <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>{mapItem.subtitle}</div> : null}
                </div>
                {mapItem.mapEmbedUrl ? (
                  <iframe title={mapItem.title || `Map ${idx + 1}`} src={mapItem.mapEmbedUrl} width="100%" height="260" style={{ border: 0, display: 'block' }} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
                ) : null}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (msg.type === 'map' && msg.mapEmbedUrl) {
      return (
        <div style={{ background: '#ffffff', borderRadius: '12px', padding: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', maxWidth: '100%' }}>
          {msg.content ? <div style={{ fontSize: 14, color: '#111827', marginBottom: 10, lineHeight: 1.5 }}>{msg.content}</div> : null}
          <div style={{ borderRadius: '10px', overflow: 'hidden' }}>
            <iframe title="Map" src={msg.mapEmbedUrl} width="100%" height="320" style={{ border: 0, display: 'block' }} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </div>
        </div>
      );
    }

    if (msg.role === 'assistant' && msg.isWelcome) {
      const showPlanningButton = activeAgent === 'Tourism' && !isOnboardingActive && !hasCompletedOnboarding;
      return (
        <div>
          <div>{msg.content}</div>
          {showPlanningButton && (
            <div style={{ display: 'flex', gap: '10px', marginTop: '10px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => startOnboarding(false)} style={{ background: '#0969c7', color: 'white', border: 'none', borderRadius: '999px', padding: '8px 16px', fontSize: '14px', cursor: 'pointer' }}><FontAwesomeIcon icon={faPlane} style={{ marginRight: '8px' }} />{bajeText('planningVisit')}</button>
              <button type="button" onClick={openGuidedFlight} style={{ background: '#0f766e', color: 'white', border: 'none', borderRadius: '999px', padding: '8px 16px', fontSize: '14px', cursor: 'pointer', fontWeight: 700 }}><FontAwesomeIcon icon={faPlane} style={{ marginRight: '8px' }} />Guided Flight</button>
              <button type="button" onClick={() => startPropertyBrowseFromWelcome({ isLocal: true })} style={{ background: '#111827', color: 'white', border: 'none', borderRadius: '999px', padding: '8px 16px', fontSize: '14px', cursor: 'pointer' }}><FontAwesomeIcon icon={faMapPin} style={{ marginRight: '8px' }} />{bajeText('iAmLocal')}</button>
              <button type="button" onClick={() => startPropertyBrowseFromWelcome()} style={{ background: '#ffffff', color: '#111827', border: '1px solid #d1d5db', borderRadius: '999px', padding: '8px 16px', fontSize: '14px', cursor: 'pointer', fontWeight: 600 }}>{bajeText('skip')}</button>
            </div>
          )}
        </div>
      );
    }

    if (msg.role === 'assistant' && (msg.agent === 'Tourism' || (!msg.agent && activeAgent === 'Tourism')) && !msg.isWelcome && msg.type !== 'map' && msg.type !== 'onboarding') {
      if (!isProximityOn) return msg.content;
      return (
        <div style={{ position: 'relative' }}>
          <div style={{ visibility: 'hidden', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{msg.content}</div>
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <VariableProximity label={msg.content} className="variable-proximity-demo" fromFontVariationSettings="'wght' 400, 'opsz' 9" toFontVariationSettings="'wght' 1000, 'opsz' 40" containerRef={messagesContainerRef} radius={100} falloff="linear" />
          </div>
        </div>
      );
    }

    return msg.content;
  };

  return (
    <div className="baje-container" style={{ zIndex: 100, position: 'relative' }}>
      
      <HotelDetailsModal hotel={viewingHotel} onClose={() => setViewingHotel(null)} />
      <ActivityDetailsModal activity={viewingActivity} onClose={() => setViewingActivity(null)} />
      <PropertyDetailsModal
        listing={viewingPropertyListing}
        onClose={() => setViewingPropertyListing(null)}
        onContact={(listing) => openListingWhatsappPopup(listing, {
          title: 'Connect with the realtor',
          description: `Reach out on WhatsApp about ${listing?.title || 'this property'}.`,
          ctaLabel: 'Chat with Realtor',
          message: `Hi, I'm interested in ${listing?.title || 'this property'}. Could you share more details?`,
          imageAlt: listing?.title || 'Property listing',
        })}
      />
      {whatsappPopupData?.listing ? (
        <WhatsappPopUp
          phone={whatsappPopupData?.listing?.whatsapp_contact || whatsappPopupData?.listing?.contact_whatsapp || whatsappPopupData?.listing?.whatsappContact}
          listingId={whatsappPopupData?.listing?.id}
          startDate={whatsappPopupData?.startDate}
          endDate={whatsappPopupData?.endDate}
          image={whatsappPopupData?.listing?.cover_photo}
          imageAlt={whatsappPopupData?.imageAlt}
          title={whatsappPopupData?.title}
          description={whatsappPopupData?.description}
          ctaLabel={whatsappPopupData?.ctaLabel}
          message={whatsappPopupData?.message}
          onClose={() => setWhatsappPopupData(null)}
        />
      ) : null}

      <div className="chat-header">
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div className="ai-avatar" style={{ ...(avatarImage && { backgroundImage: `url(${avatarImage})`, backgroundColor: 'transparent' }) }}>
            {!avatarImage && 'ISLE'}
          </div>
          <div className="ai-info">
            <div className="ai-name">ISLE</div>
            <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
              <div className="ai-status" data-i18n-skip="true">{bajeText('yourCountryGuide', { country: displayCountryName })}</div>
              <CountrySelector
                selectedCountry={selectedCountry}
                setSelectedCountry={handleCountrySelect}
                isOpen={isCountryMenuOpen}
                setIsOpen={setIsCountryMenuOpen}
              />
            </div>
          </div>
        </div>

        <div className="header-buttons">
          <div className="bell-container" style={{ display: 'flex', marginRight: '8px', position: 'relative' }}>
            <button className="notification-button" onClick={() => { if (chatSessionId && usageStartTime) { saveUsageTime(chatSessionId, Math.round((Date.now() - usageStartTime) / 1000)); } localStorage.setItem('lastSeenNotificationCount', notificationCount.toString()); localStorage.setItem('notificationsCount', notificationCount.toString()); window.dispatchEvent(new Event('notifications:updated')); setShowNotificationBadge(false); navigate('/notifications'); }} style={{ borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'background 0.3s ease, color 0.3s ease', fontSize: '18px', color: 'var(--theme-text)' }} title={bajeText('notifications')}>
              <FontAwesomeIcon icon={faBell} style={{ color: 'currentColor', fontSize: '16px' }} />
            </button>
            <span className="badge" style={{ position: 'absolute', top: '-8px', right: '-12px', zIndex: 2000, backgroundColor: 'red', color: 'white', width: '20px', height: '20px', borderRadius: '50%', padding: 0, lineHeight: '20px', textAlign: 'center', fontSize: '12px', fontWeight: 'bold', display: notificationCount > 0 && showNotificationBadge ? 'flex' : 'none', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 2px white' }}>{displayCount}</span>
          </div>

          <button className={`hamburger-button ${isNavOpen ? 'active' : ''}`} onClick={toggleNav} aria-label={isNavOpen ? 'Close menu' : 'Open menu'} aria-expanded={isNavOpen}>
            <span className="hamburger-button-span"></span><span className="hamburger-button-span"></span><span className="hamburger-button-span"></span>
          </button>
        </div>
      </div>

      <div className={`nav-overlay ${isNavOpen || isCountryMenuOpen || isFactsCardOpen || isTipCardOpen ? 'active' : ''}`}>
        <div className={`nav-card ${isNavOpen ? 'nav-card-open' : ''}`}>
          <ul className="nav-list">
            {navItems.map((item) => (
              <li key={item.name} className="nav-item">
                <Link to={item.path} className="nav-item-a" onClick={(e) => { if (item.onClick) { item.onClick(e); } else { if (chatSessionId && usageStartTime) { saveUsageTime(chatSessionId, Math.round((Date.now() - usageStartTime) / 1000)); } setIsNavOpen(false); } }}>{item.name}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div ref={messagesContainerRef} className="chat-messages" style={{ marginLeft: 0, transition: 'margin-left .28s ease' }}>
        {messages.map((msg) => {
          const isAssistantTourismReply = msg.role === 'assistant' && (msg.agent === 'Tourism' || (!msg.agent && activeAgent === 'Tourism')) && !msg.isWelcome && msg.type !== 'map' && msg.type !== 'onboarding';
          const isProximityOn = !!proximityToggles[msg.id];
          return (
            <div key={msg.id} className="message-wrapper" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <div className={`message ${msg.type === 'bills_calibration' ? 'bills-calibration-wrapper' : ''} ${msg.type === 'guided_flight' ? 'guided-flight-wrapper' : ''}`} style={{ alignSelf: 'flex-start' }}>{renderMessageContent(msg, isAssistantTourismReply ? isProximityOn : false)}</div>
              {isAssistantTourismReply && (
                <button type="button" onClick={() => setProximityToggles((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))} style={{ marginTop: '4px', marginLeft: '10px', fontSize: '13px', padding: '4px 6px', borderRadius: '999px', border: '1px solid #d1d5db', background: '#ffffff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} title={isProximityOn ? 'Turn off variable proximity' : 'Turn on variable proximity'}>
                  <FontAwesomeIcon icon={faWaveSquare} style={{ fontSize: '14px', opacity: isProximityOn ? 1 : 0.6 }} />
                </button>
              )}
            </div>
          );
        })}
        {isLoading && (
          <div className="message">
            <div style={{ display: 'flex', gap: '5px' }}>
              {[0, 1, 2].map((i) => <div key={i} style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ccc', animation: 'bounce 1.4s infinite ease-in-out', animationDelay: `${i * 0.2}s` }} />)}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="facts-card" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '300px', background: '#F5F5F5', borderRadius: '10px', padding: '20px', boxShadow: '0px 5px 15px rgba(0, 0, 0, 0.5)', display: isFactsCardOpen && !isTipCardOpen ? 'block' : 'none', zIndex: 1003, color: 'black', textAlign: 'center' }}>
        <button className="facts-card-close" onClick={() => setIsFactsCardOpen(false)} style={{ position: 'absolute', top: '10px', right: '10px', background: 'transparent', border: 'none', fontSize: '16px', cursor: 'pointer', color: 'black' }}>✕</button>
        <div style={{ fontWeight: 'bold', fontSize: '16px', marginBottom: '10px' }}>Did you know?</div>
        <div style={{ fontSize: '14px', marginBottom: '8px' }}>{fact.questions}</div>
        <div style={{ color: '#008000', fontSize: '14px' }}>{fact.answers}</div>
      </div>

      {showTourismBar && (
        <div ref={tourismBarRef} style={{ position: 'absolute', top: 60, left: 0, bottom: 80, zIndex: 1001 }}>
          <button type="button" onClick={() => setIsTourismBarOpen(false)} style={{ position: 'absolute', top: 8, right: 8, width: 24, height: 24, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,0.4)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 1002 }}>✕</button>
          <ChatBarTourism visible={true} onTipGenerated={handleShowTipFromTourismBar} onboardingData={onboardingData} selectedCountry={selectedCountry} hasCompletedOnboarding={hasCompletedOnboarding} onStartOnboarding={() => startOnboarding(false)} />
        </div>
      )}

      {isTourism && !showTourismBar && (
        <button ref={tourismButtonRef} type="button" onClick={() => setIsTourismBarOpen(true)} style={{ position: 'absolute', right: '10px', bottom: '80px', width: '44px', height: '44px', borderRadius: '50%', border: '1px solid var(--theme-border)', background: 'var(--theme-surface-strong)', color: 'var(--theme-text)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 10px rgba(0, 0, 0, 0.25)', cursor: 'pointer', zIndex: 1000, transition: 'background 0.2s ease, color 0.2s ease, border-color 0.2s ease' }} title={bajeText('showHospitalityTools')}>
          <FontAwesomeIcon icon={faAddressBook} style={{ color: 'currentColor', fontSize: '18px' }} />
        </button>
      )}

      {showBillsBar && (
        <div ref={billsBarRef}>
          <button type="button" aria-label="Close Bills tools" onClick={() => setIsBillsBarOpen(false)} style={{ position: 'absolute', top: 68, left: 224, width: 24, height: 24, borderRadius: '50%', border: 'none', background: 'rgba(15,23,42,.78)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 1004 }}>✕</button>
          <ChatBarBills
            bills={billsBarData.bills}
            reminders={billsBarData.reminders}
            financialSummary={billsBarData.financialSummary}
            loading={billsBarData.loading}
            error={billsBarData.error}
            onPrompt={(prompt) => { setInputValue(prompt); setIsBillsBarOpen(false); }}
            onAddBill={() => navigate('/bills')}
          />
        </div>
      )}

      {isBills && !showBillsBar && (
        <button ref={billsButtonRef} type="button" className="bills-chat-trigger" onClick={() => setIsBillsBarOpen(true)} aria-label="Open Bills Agent tools" title="Open Bills Agent tools">
          <span aria-hidden="true">$</span>
        </button>
      )}

      <div className="input-section" style={{ display: 'flex', alignItems: 'center', padding: '15px', background: 'rgba(255, 255, 255, 0.1)', zIndex: 100, marginLeft: 0, transition: 'margin-left .28s ease' }}>
        <textarea className="input-field" rows={2} placeholder={bajeText('askAboutCountry', { country: displayCountryName })} value={inputValue} onChange={(e) => setInputValue(e.target.value)} onKeyPress={handleKeyPress} disabled={isLoading} style={{ flexGrow: 1, marginRight: '10px' }} />

        <div className='isle-tool-routing' title='ISLE automatically chooses the right tool for your request' aria-label='ISLE automatically chooses the right tool for your request' style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, marginRight: '10px', borderRadius: '50%', background: 'rgba(30, 144, 255, 0.12)', color: '#1E90FF' }}>
          <span style={{ fontSize: 12, fontWeight: 800 }}>ISLE</span>
        </div>
        <button className="submit-button" onClick={handleSendMessage} disabled={isLoading || !inputValue.trim()} style={{ background: '#1E90FF', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', cursor: 'pointer', transition: '0.3s ease' }}>
          {isLoading ? '...' : '➤'}
        </button>
      </div>

      <style>{`
        @keyframes bounce { 0%, 80%, 100% { transform: translateY(0); } 40% { transform: translateY(-6px); } }
        @keyframes slide-up { from { transform: translateY(50px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        .baje-container { position: relative; z-index: 100; }
        .chat-header { position: sticky; top: 0; z-index: 101; }
        .nav-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0); z-index: 99; transition: background 0.3s ease; visibility: hidden; }
        .nav-overlay.active { background: rgba(0, 0, 0, 0.5); visibility: visible; }
        .nav-card { position: fixed; top: 0; right: -300px; width: 250px; height: 100vh; background: rgba(0, 0, 0, 0.9); padding: 20px; transition: right 0.3s ease; z-index: 1000; visibility: hidden; border-radius: 10px; box-shadow: 0px 5px 15px rgba(0, 0, 0, 0.35); display: flex; flex-direction: column; align-items: center; }
        .nav-card.nav-card-open { right: 0; visibility: visible; }
        .nav-list { list-style: none; padding: 0; margin: 150px 0 0 0; display: flex; flex-direction: column; align-items: center; width: 100%; }
        .nav-item { margin: 15px 0; width: 100%; text-align: center; }
        .nav-item-a { color: white; text-decoration: none; font-size: 18px; transition: color 0.2s ease; display: block; padding: 10px 0; }
        .nav-item-a:hover { color: #1E90FF; }
        .hamburger-button.active .hamburger-button-span { background: white; }
        .hamburger-button.active .hamburger-button-span:nth-child(1) { position: absolute; top: 50%; transform: translate(-50%, -50%) rotate(45deg); }
        .hamburger-button.active .hamburger-button-span:nth-child(2) { opacity: 0; }
        .hamburger-button.active .hamburger-button-span:nth-child(3) { position: absolute; top: 50%; transform: translate(-50%, -50%) rotate(-45deg); }
        .notification-button:hover { background: var(--theme-accent-soft, rgba(30, 144, 255, 0.18)); color: var(--theme-text); }
        .submit-button:hover, .barbados-flag:hover { background: #1873CC; }
        .message { max-width: 70%; margin: 10px; border-radius: 5px; padding: 10px; }
        .message img { max-width: 200px; border-radius: 5px; margin: 10px; }
        .message a { color: #1E90FF; text-decoration: none; }
        .message a:hover { text-decoration: underline; }
        .bell-container { position: relative; width: 30px; height: 30px; cursor: pointer; }
        .bell-container .badge { --badge-size: 20px; --badge-font: 11px; }
        @media (max-width: 360px) { .bell-container .badge { --badge-size: 24px; --badge-font: 13px; } }
        @media (min-width: 361px) and (max-width: 450px) { .bell-container .badge { --badge-size: 22px; --badge-font: 12px; } }
        @media (min-width: 768px) { .bell-container .badge { --badge-size: 20px; --badge-font: 11px; } }
        @media only screen and (max-width: 450px) { .chat-header { padding: 10px; } .hamburger-button { margin-left: auto; } .nav-card { width: 100%; max-width: 450px; right: -450px; border-radius: 0; } .nav-card.nav-card-open { right: 0; } }
        .agent-menu { background: var(--theme-surface, rgba(10, 16, 34, 0.92)); border: 1px solid var(--theme-border, rgba(255,255,255,0.16)); border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); overflow: hidden; display: none; }
        .agent-menu.open { display: block; }
        .agent-item { display: flex; align-items: center; width: 100%; padding: 10px 15px; border: none; background: transparent; cursor: pointer; text-align: left; color: var(--theme-text, #fff); }
        .agent-item:hover { background: var(--theme-surface-strong, rgba(255,255,255,0.10)); }
        .agent-item.active { background: var(--theme-accent-soft, rgba(30, 144, 255, 0.18)); color: var(--theme-text, #fff); }
        .bills-chat-trigger { position: absolute; right: 10px; bottom: 80px; width: 46px; height: 46px; border-radius: 50%; border: 1px solid var(--theme-border); background: var(--theme-surface-strong); color: var(--theme-text); display: grid; place-items: center; box-shadow: var(--theme-shadow, 0 4px 10px rgba(0,0,0,.25)); cursor: pointer; z-index: 1000; transition: background .2s ease, color .2s ease, border-color .2s ease, transform .2s ease; }
        .bills-chat-trigger:hover { background: var(--theme-accent-soft); color: var(--theme-accent); border-color: var(--theme-accent); transform: translateY(-1px); }
        .bills-chat-trigger:focus-visible { outline: 2px solid var(--theme-accent); outline-offset: 3px; }
        .bills-chat-trigger span { font-family: Georgia,serif; font-size: 23px; font-weight: 800; line-height: 1; }
        .message.bills-calibration-wrapper { width: min(840px, calc(100% - 20px)); max-width: none; padding: 0; margin: 10px; background: transparent; border: 0; box-shadow: none; overflow: visible; }
        .message.guided-flight-wrapper { width: min(880px, calc(100% - 20px)); max-width: none; padding: 0; margin: 10px; background: transparent; border: 0; box-shadow: none; overflow: visible; }
        .bills-calibration-message { width: 100%; max-width: 100%; box-sizing: border-box; padding: 20px; border: 1px solid #ead8c7; border-radius: 18px; background: #fffaf5; color: #43372f; box-shadow: 0 10px 28px rgba(75,49,29,.10); }
        .bills-calibration-kicker { color: #8b5a2b; font-size: 11px; letter-spacing: .12em; }
        .bills-calibration-message h2 { margin: 8px 0 5px; font: 800 22px/1.2 Georgia,serif; }
        .bills-calibration-message>p { margin: 0 0 12px; }
        .bills-calibration-message ol { margin: 10px 0 17px; padding-left: 23px; }
        .bills-calibration-message li { padding: 3px 0; }
        .bills-calibration-actions { display: flex; flex-wrap: wrap; gap: 9px; }
        .bills-calibration-actions button,.bills-calibration-conversation button { border: 1px solid #dfcdbd; border-radius: 999px; padding: 10px 15px; background: #fff; color: #43372f; font-weight: 800; cursor: pointer; }
        .bills-calibration-actions button:first-child,.bills-calibration-conversation button { background: #94612f; border-color: #94612f; color: #fff; }
        .bills-calibration-conversation .question { padding: 10px 12px; border-radius: 12px; background: #f5eadf; }
        .bills-calibration-conversation .answer { margin-left: auto; width: fit-content; padding: 8px 11px; border-radius: 12px; background: #94612f; color: #fff; }
        .bills-calibration-conversation form { display: flex; gap: 8px; }
        .bills-calibration-conversation input { min-width: 0; flex: 1; border: 1px solid #dfcdbd; border-radius: 999px; padding: 10px 13px; }
        .bills-calibration-complete { padding: 11px; border-radius: 12px; background: #e8f7ef; color: #17633f; font-weight: 700; }
        .bills-calibration-error { color: #a33a2d; font-size: 12px; }
        @media only screen and (max-width: 580px) { .bills-chat-trigger { right: 12px; bottom: 76px; width: 44px; height: 44px; } .message.bills-calibration-wrapper { width: calc(100% - 12px); margin: 6px; } .bills-calibration-message { padding: 16px; } }
      `}</style>
    </div>
  );
}

export default Baje;
