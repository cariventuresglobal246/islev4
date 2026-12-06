import { describe, expect, it } from 'vitest';
import { buildWanderlustOpportunities, nearbyWanderlustMatches, opportunityLocation, savedWanderlustBudget } from './wanderlustOpportunities';

const gps = { latitude: 13.1, longitude: -59.6 };
const sources = () => ({
  trips: [{ id: 'trip', country: 'Barbados', has_completed_onboarding: true, budget: 'USD 1000', start_date: '2026-11-04', end_date: '2026-11-08' }],
  listings: [{ id: 'hotel', entity_id: 'hotel-owner', title: 'Hotel', country: 'Barbados', ...gps, price_night: 50, currency: 'USD' }, { id: 'house', title: 'House', country: 'Barbados', ...gps, sale_price: 200000, currency: 'USD' }],
  activities: [{ id: 'tour', title: 'Tour', ...gps, country: 'Barbados', base_price: 100, price_currency: 'USD' }, { id: 'expensive', title: 'Expensive', ...gps, country: 'Barbados', base_price: 999, price_currency: 'USD' }],
  challenges: [{ id: 'challenge', title: 'Challenge', country: 'Barbados', ...gps }],
  wallet: { balance: 100, offers: [{ id: 'reward', title: 'Reward', country: 'Barbados', points_cost: 50, provider_entity_id: 'hotel-owner' }, { id: 'promo', title: 'Promo', kind: 'promo_code', country: 'Barbados', points_cost: 0, ...gps }, { id: 'unaffordable', title: 'Too many points', points_cost: 1000, ...gps }], vouchers: [{ id: 'voucher', offer_id: 'reward', title: 'My voucher', status: 'issued' }, { id: 'used', offer_id: 'reward', status: 'used' }] },
});
const options = { country: 'Barbados', now: Date.parse('2026-11-04'), spending: { total: 1000, spent: 700, currency: 'USD' } };
describe('Wanderlust opportunity matching', () => {
  it('labels country reference points as approximate and includes distant matches', () => {
    const data = sources();
    data.challenges.push({ id: 'jamaica', title: 'Jamaica challenge', country: 'Jamaica', status: 'Live' });
    const result = buildWanderlustOpportunities(data, { ...options, compareCountries: true });
    const matches = nearbyWanderlustMatches(result.candidates, gps, Infinity);
    expect(matches.find((item) => item.sourceId === 'jamaica')).toMatchObject({ approximateLocation: true, distance: expect.any(Number) });
    expect(matches[0].approximateLocation).toBe(false);
  });
  it('derives the budget automatically from the saved trip and only that trip’s spending', () => {
    const data = sources();
    data.spending = [{ trip_id: 'trip', amount: '650', currency: 'USD' }, { trip_id: 'other-trip', amount: '9999', currency: 'USD' }];
    const result = buildWanderlustOpportunities(data, { country: 'Barbados', now: options.now });
    expect(result.remaining).toBe(350);
    expect(result.candidates.some((item) => item.sourceId === 'tour')).toBe(true);
    expect(result.candidates.some((item) => item.kind === 'stay')).toBe(true);
    data.listings.find((item) => item.id === 'house').sale_price = 300;
    expect(buildWanderlustOpportunities(data, { country: 'Barbados', now: options.now }).candidates.some((item) => item.kind === 'property')).toBe(true);
    data.spending.push({ trip_id: 'trip', amount: '5', currency: 'BBD' });
    expect(savedWanderlustBudget(data, data.trips[0]).spent).toBe(null);
  });
  it('includes published Live challenges but excludes drafts regardless of letter case', () => {
    const data = sources(); data.challenges = [{ ...data.challenges[0], status: 'Live' }, { ...data.challenges[0], id: 'draft', status: 'Draft' }];
    const result = buildWanderlustOpportunities(data, options);
    expect(result.candidates.some((item) => item.sourceId === 'challenge')).toBe(true);
    expect(result.candidates.some((item) => item.sourceId === 'draft')).toBe(false);
  });
  it('matches rewards, promos and owned vouchers with verified provider locations', () => {
    const result = buildWanderlustOpportunities(sources(), options);
    expect(result.candidates.map((item) => item.kind)).toEqual(expect.arrayContaining(['loyalty', 'promo', 'voucher', 'challenge', 'stay', 'activity']));
    expect(result.candidates.find((item) => item.kind === 'loyalty')).toMatchObject({ location: gps, locationSource: 'provider' });
    expect(result.candidates.some((item) => item.sourceId === 'used')).toBe(false);
    expect(result.candidates.find((item) => item.sourceId === 'unaffordable')).toMatchObject({ pointsShortfall: 900 });
    expect(result.remaining).toBe(300);
    expect(result.candidates.some((item) => item.sourceId === 'expensive')).toBe(false);
  });
  it('marks provider area points as approximate across rewards, promos and vouchers', () => {
    const data = sources();
    data.providerLocations = [{ id: 'hotel-owner', gps_latitude: 13.18, gps_longitude: -59.63, gps_is_approximate: true, gps_location_label: 'Holetown area, Barbados' }];
    data.listings = [];
    const result = buildWanderlustOpportunities(data, options);
    for (const kind of ['loyalty', 'voucher']) {
      expect(result.candidates.find((item) => item.kind === kind)).toMatchObject({ approximateLocation: true, locationLabel: 'Holetown area, Barbados', locationSource: 'provider' });
    }
    expect(result.candidates.find((item) => item.kind === 'promo').approximateLocation).toBe(false);
  });
  it('uses the entire stay cost and separates property-purchase budgets', () => {
    const result = buildWanderlustOpportunities(sources(), options);
    expect(result.candidates.find((item) => item.kind === 'stay').cashCost).toBe(200);
    expect(result.candidates.some((item) => item.kind === 'property')).toBe(false);
    expect(buildWanderlustOpportunities(sources(), { ...options, propertyBudget: 250000, propertyCurrency: 'USD' }).candidates.some((item) => item.kind === 'property')).toBe(true);
  });
  it('includes loyalty programme purchases only when their listed value fits the budget', () => {
    const data = sources();
    data.programmes = [{ id: 'programme', provider_entity_id: 'hotel-owner', name: 'Dining rewards', currency: 'USD', purchase_tasks: [{ id: 'meal', title: 'Lunch', item_value: 40 }, { id: 'large', title: 'Large event', item_value: 600 }] }];
    const result = buildWanderlustOpportunities(data, options);
    expect(result.candidates.find((item) => item.sourceId === 'programme:programme:meal')).toMatchObject({ cashCost: 40, requiresBudget: true });
    expect(result.candidates.some((item) => item.sourceId === 'programme:programme:large')).toBe(false);
    expect(buildWanderlustOpportunities(data, { country: 'Barbados' }).candidates.some((item) => item.requiresBudget)).toBe(false);
  });
  it('never treats mixed currencies, unknown spending or missing prices as affordable', () => {
    const data = sources(); data.activities[0].price_currency = 'BBD';
    expect(buildWanderlustOpportunities(data, options).candidates.some((item) => item.sourceId === 'tour')).toBe(false);
    expect(buildWanderlustOpportunities(data, { country: 'Barbados' }).candidates.some((item) => ['activity', 'stay'].includes(item.kind))).toBe(false);
    delete data.activities[1].base_price;
    expect(buildWanderlustOpportunities(data, options).candidates.some((item) => item.sourceId === 'expensive')).toBe(false);
  });
  it('excludes expired, wrong-country, ambiguous and missing GPS opportunities', () => {
    const data = sources();
    data.wallet.offers[1].ends_at = '2026-11-01';
    data.wallet.offers[0].country = 'Jamaica';
    data.challenges.push({ id: 'no-gps', title: 'Missing' });
    const result = buildWanderlustOpportunities(data, options);
    expect(result.candidates.some((item) => item.sourceId === 'promo' || item.sourceId === 'reward' || item.sourceId === 'no-gps')).toBe(false);
    expect(result.missingGps).toBeGreaterThan(0);
    const ambiguous = sources(); ambiguous.listings.push({ ...ambiguous.listings[0], id: 'second', latitude: 13.2 });
    expect(buildWanderlustOpportunities(ambiguous, options).candidates.some((item) => item.sourceId === 'reward')).toBe(false);
    expect(opportunityLocation({ latitude: '', longitude: '' })).toBe(null);
    expect(opportunityLocation({ latitude: 91, longitude: 0 })).toBe(null);
  });
  it('matches only within the proximity radius and honors an explicit available-budget override', () => {
    const result = buildWanderlustOpportunities(sources(), { ...options, totalBudget: 100, currency: 'USD' });
    expect(result.remaining).toBe(100);
    expect(result.candidates.some((item) => item.kind === 'stay')).toBe(false);
    expect(nearbyWanderlustMatches(result.candidates, gps).length).toBe(result.candidates.length);
    expect(nearbyWanderlustMatches(result.candidates, { latitude: 13.5, longitude: -59.6 })).toHaveLength(0);
  });
});
