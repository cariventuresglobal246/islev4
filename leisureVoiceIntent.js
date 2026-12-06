const normalizeVoiceIntentText = (command = '') => String(command || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim();

const BOOKING_WORDS = /\b(?:book|booking|reserve|reservation|reservar|reserva|reservacion|reserver|reserveer|boeken|boeking|rezeve|rezervasyon)\b/;
const TRIP_WORDS = /\b(?:visit|trip|vacation|holiday|travel|stay|staycation|viaje|vacaciones|viajar|estancia|voyage|vacances|sejour|reis|vakantie|verblijf|vwayaj|vakans|sejou|biahe)\b/;
const PLANNING_WORDS = /\b(?:planning|plan|organize|organise|taking|going on|planear|organizar|preparar|organiser|preparer|plannen|regelen|planifye|planifica)\b/;

/** Shared affirmative responses for English, Spanish, French, Haitian Creole, Dutch, and Papiamento. */
export const isAffirmativeVoiceIntent = (command = '') => /^(?:yes|yeah|yep|sure|ok|okay|confirm|book it|si|claro|confirmo|confirmar|vale|de acuerdo|oui|daccord|bien sur|confirmer|dako|wi|ja|zeker|bevestig|dushi)\b/.test(normalizeVoiceIntentText(command));

/** Shared cancellation responses for English, Spanish, French, Haitian Creole, Dutch, and Papiamento. */
export const isNegativeVoiceIntent = (command = '') => /^(?:no|nah|nope|cancel|not now|cancelar|ahora no|non|annuler|pas maintenant|pa|pa kounye a|nee|niet|annuleer|awor no|kansela)\b/.test(normalizeVoiceIntentText(command));

/** A trip booking is distinct from booking an individual activity. */
export const isTripOnboardingVoiceIntent = (command = '') => {
  const value = normalizeVoiceIntentText(command);
  return (PLANNING_WORDS.test(value) && TRIP_WORDS.test(value))
    || (BOOKING_WORDS.test(value) && TRIP_WORDS.test(value))
    || /\b(?:i(?:'m| am)|we(?:'re| are))\s+(?:visiting|travelling|traveling)\b/.test(value)
    || /\b(?:quiero|vamos a|je veux|nous allons|mwen vle|mi ke)\b[\s\S]*\b(?:viaje|voyage|vwayaj|biahe)\b/.test(value);
};

/** Recognises direct activity booking requests in every supported app language. */
export const isActivityBookingVoiceIntent = (command = '') => {
  const value = normalizeVoiceIntentText(command);
  return BOOKING_WORDS.test(value) && !isTripOnboardingVoiceIntent(value);
};

const includesAny = (value, patterns) => patterns.some((pattern) => pattern.test(value));

/** Maps flexible spoken requests to one exact Leisure Dashboard component. */
export const getLeisureVoiceIntent = (command = '') => {
  // Resolve common typed/recognition variants only for routing. The original
  // command remains untouched for the transcript and confirmation UI.
  const value = normalizeVoiceIntentText(command)
    .replace(/\b(?:itenary|itinary|itenerary|itinery|itenery)\b/g, 'itinerary')
    .replace(/\bcallendar\b/g, 'calendar');
  if (!value) return null;

  if (/\b(?:wallet|my rewards card|rewards wallet|billetera|cartera|monedero|portefeuille|portemonnee|portemonnaie|portmoni)\b/.test(value)
      && /\b(?:show|open|see|view|my|me|wallet|rewards|mostrar|muestrame|abre|ver|mi|mon|voir|ouvre|toon|open|mijn|montre|mwen|mi)\b/.test(value)) return 'wallet';

  if (/\b(?:present|show|open|view|list)?\s*(?:all|every)?\s*collaborations?\b/.test(value)) return 'collaboration-all';
  if (/\b(?:add|create|make|start|set up|setup)\b[\s\S]*\bdecisions?\b/.test(value)) return 'collaboration-add-decision';
  if (/\b(?:create|make|start|set up|setup|add)\b[\s\S]*\b(?:group\s+)?challenges?\b/.test(value)) return 'collaboration-create-challenge';
  if (/\b(?:group\s+members?|members?\s+(?:of|in)\s+(?:my|our|the)\s+group)\b/.test(value)) return 'collaboration-members';
  if (/\b(?:my|our|the)\s+groups?\b|\bgroups?\s+(?:i am|i'm|we are|we're)\s+(?:travelling|traveling)\s+with\b/.test(value)) return 'collaboration-groups';
  if (/\b(?:list|show|find|open|view)\b[\s\S]*\bdecisions?\b|\bdecisions?\s+(?:to be made|for voting|list)\b/.test(value)) return 'collaboration-decisions';
  if (/\b(?:list|show|find|open|view)\b[\s\S]*\b(?:our|shared|group)\s+activities\b|\bshared activities\b/.test(value)) return 'collaboration-activities';

  if (includesAny(value, [
    /\b(?:challenges?|desafios?|defis?|uitdagingen?|defi(?:yo)?)\b/,
    /\b(?:prize|prizes|reward|rewards|leaderboard|earn points?|points|premios?|recompensas?|clasificacion|prix|recompenses?|classement|prijzen?|beloningen?|punten|pri|rekonpans|pwen)\b/,
    /\b(?:bridgetown heritage clock hunt|clock hunt)\b/,
  ])) return 'challenges';

  if (/\b(?:print|printable|download|offline)\b[\s\S]*\b(?:itinerary|trip|schedule|version)\b/.test(value)) return 'trip-download';
  if (/\b(?:how much|what have i|what did i)\b[\s\S]*\b(?:spent|spend|spending)\b|\b(?:spent|spending)\b[\s\S]*\b(?:so far|tally|transactions?|entries)\b/.test(value)) return 'trip-spending';
  if (/\b(?:budget|remaining budget|under budget|over budget|presupuesto|budg(?:et)?|bujet)\b/.test(value)) return 'trip-budget';
  if (/\b(?:accommodation|hotel|stay)\b[\s\S]*\b(?:approved|approval|status|pending|confirmed)\b/.test(value)) return 'trip-accommodation';
  if (/\b(?:itinerary|calendar|schedule|activities calendar|itinerario|calendario|programa|itineraire|planning|reisplan|agenda|vwayaj|planifikasyon|biahe)\b/.test(value)) return 'trip-calendar';
  if (/\b(?:list|show|find|open|view|all|upcoming|listar|mostrar|ver|todas?|proximas?|liste|montre|toutes?|toon|alle)\b[\s\S]*\b(?:my\s+)?(?:activities|actividades|activites|activiteiten|aktivite)\b|\b(?:activities|actividades|activites|activiteiten|aktivite)\b[\s\S]*\b(?:to do|going on|upcoming|por hacer|proximas?|a venir|binnenkort|kap vini)\b/.test(value)) return 'trip-activities';
  if (/\b(?:progress|progressing|how am i doing|how is my trip going|trip progress|progreso|avance|comment se passe|voortgang|pwogre)\b/.test(value)) return 'trip-progress';

  return null;
};

const RESPONSES = {
  'trip-progress': 'Here is your trip progress.',
  'trip-budget': 'Here is your trip budget.',
  'trip-spending': 'Here is your trip spending tally.',
  'trip-calendar': 'I will open your trip calendar. If you have not started a trip yet, I can help you plan one.',
  'trip-accommodation': 'Here is your accommodation approval status.',
  'trip-activities': 'Here are all your trip activities.',
  'trip-download': 'Here is the offline itinerary download.',
  challenges: 'Here are the current challenges and prizes available to you.',
  wallet: 'Here is your rewards wallet, with your points, vouchers and competition prizes.',
  'collaboration-groups': 'Here are the groups you are travelling with.',
  'collaboration-members': 'Here are your group members.',
  'collaboration-add-decision': 'Here is the form to add a decision for voting.',
  'collaboration-create-challenge': 'Here is the form to create a group challenge.',
  'collaboration-activities': 'Here are your group’s shared activities.',
  'collaboration-decisions': 'Here are the decisions to be made.',
  'collaboration-all': 'Here are all your collaboration tools.',
};

export const getLeisureVoiceResponse = (target) => RESPONSES[target] || '';
