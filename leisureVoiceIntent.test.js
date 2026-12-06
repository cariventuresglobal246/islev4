import { describe, expect, it } from 'vitest';
import { getLeisureVoiceIntent, isActivityBookingVoiceIntent, isAffirmativeVoiceIntent, isNegativeVoiceIntent, isTripOnboardingVoiceIntent } from './leisureVoiceIntent';

describe('getLeisureVoiceIntent', () => {
  it.each([
    ['why how am i progressing in my trip', 'trip-progress'],
    ['how is my budget looking this trip', 'trip-budget'],
    ['How much have I spent so far?', 'trip-spending'],
    ['show me my activities calendar', 'trip-calendar'],
    ['show me my itinerary', 'trip-calendar'],
    ['show me my itenary', 'trip-calendar'],
    ['Show me my itinary', 'trip-calendar'],
    ['open my itenerary', 'trip-calendar'],
    ['show my itinery', 'trip-calendar'],
    ['show me my itenery', 'trip-calendar'],
    ['show me my trip callendar', 'trip-calendar'],
    ['show all my upcoming activities', 'trip-activities'],
    ['I want a printable version of my itinerary', 'trip-download'],
    ['download my itenary', 'trip-download'],
    ['my accommodation was approved yet', 'trip-accommodation'],
    ['any challenges going on', 'challenges'],
    ['show me my wallet', 'wallet'],
    ['open my rewards card', 'wallet'],
    ['muéstrame mi billetera', 'wallet'],
    ['I want to do the Bridgetown Heritage Clock Hunt', 'challenges'],
    ['show the list of my groups I am travelling with', 'collaboration-groups'],
    ['show me my group members', 'collaboration-members'],
    ['I want to add a decision for voting', 'collaboration-add-decision'],
    ['I want to create a challenge', 'collaboration-create-challenge'],
    ['list all our activities', 'collaboration-activities'],
    ['list all decisions to be made', 'collaboration-decisions'],
    ['present all collaborations', 'collaboration-all'],
  ])('routes %s to %s', (prompt, expected) => {
    expect(getLeisureVoiceIntent(prompt)).toBe(expected);
  });

  it('does not take over unrelated tourism questions', () => {
    expect(getLeisureVoiceIntent('what is the weather in Barbados')).toBeNull();
  });
});

describe('multilingual interactive intents', () => {
  it.each([
    ['quiero reservar Harrison\'s Cave'],
    ['je veux reserver Harrison\'s Cave'],
    ['mwen vle rezeve Harrison\'s Cave'],
    ['ik wil Harrison\'s Cave boeken'],
    ['mi ke reserva Harrison\'s Cave'],
  ])('opens the activity-booking flow for %s', (prompt) => {
    expect(isActivityBookingVoiceIntent(prompt)).toBe(true);
  });

  it.each([
    ['quiero reservar mi viaje'],
    ['je veux reserver mon voyage'],
    ['mwen vle rezeve yon vwayaj'],
    ['ik wil mijn reis boeken'],
    ['mi ke reserva mi biahe'],
  ])('keeps a trip booking in the trip-planning flow for %s', (prompt) => {
    expect(isTripOnboardingVoiceIntent(prompt)).toBe(true);
    expect(isActivityBookingVoiceIntent(prompt)).toBe(false);
  });

  it.each([
    ['quiero ver mi itinerario', 'trip-calendar'],
    ['quiero ver mis actividades', 'trip-activities'],
    ['muestrame los desafios', 'challenges'],
    ['montre mon itineraire', 'trip-calendar'],
    ['toon mijn reisplan', 'trip-calendar'],
    ['montre m planifikasyon vwayaj mwen', 'trip-calendar'],
  ])('routes %s to %s', (prompt, expected) => {
    expect(getLeisureVoiceIntent(prompt)).toBe(expected);
  });

  it.each(['yes', 'si', 'oui', 'wi', 'ja', 'dushi'])('accepts %s as a confirmation', (answer) => {
    expect(isAffirmativeVoiceIntent(answer)).toBe(true);
  });

  it.each(['no', 'ahora no', 'non', 'pa', 'nee', 'kansela'])('accepts %s as a cancellation', (answer) => {
    expect(isNegativeVoiceIntent(answer)).toBe(true);
  });
});
