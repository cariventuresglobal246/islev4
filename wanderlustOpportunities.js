import { validLocation, distanceMeters } from './challengeRouteModel';

export const OPPORTUNITY_LABELS = { challenge: 'Challenge', loyalty: 'Loyalty Rewards', promo: 'Promo Claims', voucher: 'My vouchers', property: 'Real estate deal', stay: 'Stay', activity: 'Activity' };
const number = (value) => value === '' || value == null ? null : Number.isFinite(Number(value)) ? Number(value) : null;
const countryKey = (value) => String(value || '').trim().toLowerCase();
// Representative points used for country comparisons only, never for directions.
const comparisonPoints = {
  jamaica: [18.1, -77.3], 'saint lucia': [13.9, -61], grenada: [12.1, -61.7],
  'trinidad and tobago': [10.5, -61.3], trinidad: [10.5, -61.3],
  'saint vincent and the grenadines': [13.2, -61.2], 'saint vincent': [13.2, -61.2],
  dominica: [15.4, -61.4], 'antigua and barbuda': [17.1, -61.8], antigua: [17.1, -61.8],
  'saint kitts and nevis': [17.3, -62.7], bahamas: [25.1, -77.4],
  guyana: [6.8, -58.2], suriname: [5.8, -55.2], belize: [17.2, -88.8],
  cuba: [23.1, -82.4], haiti: [18.5, -72.3], 'dominican republic': [18.5, -69.9],
  'puerto rico': [18.4, -66.1], aruba: [12.5, -70], curaçao: [12.1, -68.9],
};
export const opportunityLocation = (item) => {
  for (const candidate of [item, ...(Array.isArray(item?.tasks) ? item.tasks : [])]) {
    const location = { latitude: number(candidate?.gps_latitude ?? candidate?.latitude), longitude: number(candidate?.gps_longitude ?? candidate?.longitude) };
    if (validLocation(location)) return location;
  }
  return null;
};
export function tripBudgetNumber(value) {
  if (typeof value === 'number') return value > 0 ? value : null;
  const amounts = String(value || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
  return amounts.length ? Math.max(...amounts) : null;
}
export const selectWanderlustTrip = (trips, country, now = Date.now()) => (trips || []).find((item) => countryKey(item.country) === countryKey(country)
  && (item.has_completed_onboarding || item.start_date || item.end_date)
  && (!item.end_date || Date.parse(`${String(item.end_date).slice(0, 10)}T23:59:59Z`) >= now));
export function savedWanderlustBudget(sources, trip) {
  const total = tripBudgetNumber(trip?.budget);
  if (!trip || total == null) return { total: null, spent: null, currency: null, reason: 'Add your trip budget in My Trip to match paid opportunities automatically.' };
  if (!Array.isArray(sources.spending) || sources.spending.length >= 10000) return { total, spent: null, currency: null, reason: 'Recorded trip spending could not be verified yet. Refresh to try again.' };
  const rows = sources.spending.filter((item) => item.trip_id === trip.id);
  const currencies = [...new Set(rows.map((item) => item.currency?.toUpperCase()).filter(Boolean))];
  const explicitCurrency = String(trip.budget).match(/\b(USD|BBD|EUR|GBP|CAD|XCD|JMD|TTD)\b/i)?.[1]?.toUpperCase();
  // My Trip uses USD for legacy budgets that have no stored currency label.
  const currency = explicitCurrency || (currencies.length === 1 ? currencies[0] : 'USD');
  if (currencies.some((value) => value !== currency) || rows.some((item) => !item.currency || number(item.amount) == null || Number(item.amount) < 0)) return { total, spent: null, currency, reason: 'Trip expenses use inconsistent currencies. Review them in My Trip before automatic price matching.' };
  return { total, spent: rows.reduce((sum, item) => sum + Number(item.amount), 0), currency, reason: '' };
}
export function activeOpportunity(item, trip, now = Date.now()) {
  const begins = item.starts_at || item.start_date;
  const ends = item.ends_at || item.end_date;
  const parse = (value, end = false) => {
    if (!value) return null;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(value);
    const stamp = Date.parse(day ? `${value}T${end ? '23:59:59' : '00:00:00'}Z` : value);
    return Number.isFinite(stamp) ? stamp : NaN;
  };
  const start = parse(begins), end = parse(ends, true);
  if ((begins && !Number.isFinite(start)) || (ends && !Number.isFinite(end))) return false;
  if (item.active === false || (end != null && end < now)) return false;
  const tripStart = parse(trip?.start_date), tripEnd = parse(trip?.end_date, true);
  if (start != null && start > (tripEnd ?? now)) return false;
  if (end != null && end < (tripStart ?? now)) return false;
  return true;
}

export function buildWanderlustOpportunities(sources, options = {}) {
  const trip = selectWanderlustTrip(sources.trips, options.country, options.now);
  const country = trip?.country || options.country;
  const listings = sources.listings || [], activities = sources.activities || [], wallet = sources.wallet;
  const candidates = [];
  const add = (record, kind, extra = {}) => {
    if (!record?.id || !activeOpportunity(record, trip, options.now)) return;
    if (kind === 'challenge' && record.status && !/^(active|published|open|ongoing|live|scheduled)$/i.test(record.status)) return;
    if (!options.compareCountries && record.country && countryKey(record.country) !== countryKey(country)) return;
    const actualLocation = opportunityLocation(record);
    const sample = !actualLocation && options.compareCountries && comparisonPoints[countryKey(record.country)];
    const location = actualLocation || (sample ? { latitude: sample[0], longitude: sample[1] } : null);
    candidates.push({ ...record, ...extra, kind, sourceId: record.id, key: `${kind}:${record.id}`, title: record.title || record.name || OPPORTUNITY_LABELS[kind], location, approximateLocation: Boolean(sample || record.gps_is_approximate), locationLabel: record.gps_location_label || null, country: record.country || country });
  };
  for (const record of [...(sources.challenges || []), ...(sources.groupChallenges || []).map((item) => ({ ...item, id: `group:${item.id}` }))]) add(record, 'challenge', { terms: 'Check entry and prize terms.' });
  for (const record of activities) add(record, 'activity', { cashCost: number(record.base_price) == null ? null : Number(record.base_price) + (number(record.service_fee) || 0), currency: record.price_currency, terms: 'Per person; confirm availability and final price.' });
  const nights = trip?.start_date && trip?.end_date ? Math.max(0, Math.round((Date.parse(trip.end_date) - Date.parse(trip.start_date)) / 86400000)) : 0;
  for (const record of listings) {
    const sale = Number(record.sale_price) > 0 || /for sale/i.test(record.property_type || '');
    if (sale) add(record, 'property', { cashCost: number(record.sale_price), currency: record.currency, purchase: true, terms: 'Asking price only; fees and due diligence are additional.' });
    else if (nights > 0 && (!record.min_stay || nights >= Number(record.min_stay)) && record.id !== trip?.stay_listing_id) add(record, 'stay', { cashCost: number(record.price_night) == null ? null : Number(record.price_night) * nights + (number(record.cleaning_fee) || 0), currency: record.currency, terms: `${nights} nights plus listed cleaning fee; confirm availability, taxes and other fees.` });
  }
  const programmes = new Map([...(wallet?.programmes || []), ...(sources.programmes || [])].map((item) => [item.id, item]));
  const providerLocations = (providerId, offerCountry) => {
    const unique = new Map();
    for (const item of [...listings, ...activities]) {
      if (!providerId || item.entity_id !== providerId) continue;
      if (offerCountry && countryKey(item.country) !== countryKey(offerCountry)) continue;
      if (!offerCountry && !options.compareCountries && countryKey(item.country) !== countryKey(country)) continue;
      const location = opportunityLocation(item);
      if (location) unique.set(`${location.latitude},${location.longitude}`, { ...location, country: item.country });
    }
    // An unambiguous existing provider location is a fallback, never a guessed redemption site.
    return unique.size === 1 ? [...unique.values()][0] : null;
  };
  const locateOffer = (record) => {
    const programme = programmes.get(record.loyalty_programme_id);
    const direct = opportunityLocation(record) || opportunityLocation(programme);
    const providerId = record.provider_entity_id || programme?.provider_entity_id;
    const profileLocation = opportunityLocation((sources.providerLocations || []).find((profile) => profile.id === providerId));
    const inherited = direct ? null : profileLocation || providerLocations(providerId, record.country);
    const location = direct || inherited;
    const profile = (sources.providerLocations || []).find((item) => item.id === providerId);
    return { ...record, ...(location ? { gps_latitude: location.latitude, gps_longitude: location.longitude } : {}),
      gps_is_approximate: direct ? Boolean(record.gps_is_approximate) : Boolean(profileLocation && profile?.gps_is_approximate),
      gps_location_label: direct ? record.gps_location_label : profileLocation ? profile?.gps_location_label : null,
      country: record.country || inherited?.country, locationSource: direct ? 'offer' : inherited ? 'provider' : null };
  };
  const offers = wallet?.offers || [];
  for (const programme of programmes.values()) {
    for (const task of programme.purchase_tasks || []) {
      const cost = number(task.item_value);
      if (!task.id || cost == null || cost <= 0) continue;
      add(locateOffer({ ...programme, id: `programme:${programme.id}:${task.id}`, title: `${programme.name}: ${task.title || 'Eligible purchase'}`, loyalty_programme_id: programme.id }), 'loyalty', {
        cashCost: cost, currency: programme.currency, requiresBudget: true,
        terms: 'Listed qualifying purchase value. Confirm programme membership, earning rules, availability and final price before buying.',
      });
    }
  }
  for (const offer of offers) {
    const required = number(offer.points_cost);
    const available = offer.loyalty_task_id ? number(offer.task_available_points) : number(wallet.balance);
    const kind = offer.kind === 'promo_code' ? 'promo' : 'loyalty';
    const pointsShortfall = required == null || available == null ? null : Math.max(0, required - available);
    const pointsTerms = required == null ? 'Check points and redemption terms.' : pointsShortfall
      ? `${pointsShortfall} more points needed to claim. Check minimum spend and eligibility.`
      : `${required} points to claim. Check minimum spend, eligibility and redemption terms.`;
    add(locateOffer(offer), kind, { pointsCost: required, pointsShortfall, terms: pointsTerms });
  }
  for (const voucher of wallet?.vouchers || []) {
    if (voucher.status !== 'issued') continue;
    const offer = offers.find((item) => item.id === voucher.offer_id) || voucher.offer;
    if (!offer) continue;
    add(locateOffer({ ...offer, id: voucher.id, title: voucher.title || offer.title }), 'voucher', { terms: 'You hold this voucher. Check validity and redemption terms before spending.' });
  }
  const savedBudget = savedWanderlustBudget(sources, trip);
  const spending = options.spending || savedBudget;
  const manualBudget = options.totalBudget !== '' && options.totalBudget != null;
  const budgetTotal = manualBudget ? number(options.totalBudget) : spending.spent != null ? spending.total : null;
  const spent = manualBudget ? 0 : number(spending.spent) || 0;
  const budgetCurrency = options.currency || spending.currency;
  const remaining = budgetTotal == null ? null : Math.max(0, budgetTotal - spent);
  const matched = candidates.filter((item) => {
    if (!item.location) return false;
    if (item.purchase) {
      const purchaseBudget = options.propertyBudget != null && options.propertyBudget !== '' ? Number(options.propertyBudget) : remaining;
      return purchaseBudget > 0 && (options.propertyCurrency || budgetCurrency) === item.currency && item.cashCost != null && item.cashCost >= 0 && item.cashCost <= purchaseBudget;
    }
    if (item.requiresBudget || ['activity', 'stay'].includes(item.kind)) return remaining != null && budgetCurrency === item.currency && item.cashCost != null && item.cashCost >= 0 && item.cashCost <= remaining;
    return true;
  });
  return { trip, remaining, totalBudget: savedBudget.total, spent: savedBudget.spent, budgetReason: savedBudget.reason, currency: budgetCurrency, candidates: matched, missingGps: candidates.filter((item) => !item.location).length, totalLocated: candidates.filter((item) => item.location).length };
}

export function nearbyWanderlustMatches(candidates, position, radius = 350) {
  return candidates.map((item) => ({ ...item, distance: distanceMeters(position, item.location) })).filter((item) => item.distance <= radius).sort((a, b) => a.distance - b.distance);
}
