// ISLE has one conversation. These internal tools are selected from the visitor's request,
// never presented as separate assistants.
export const ISLE_TOOL_OPTIONS = Object.freeze([
  Object.freeze({ id: 'Main', label: 'Everyday help' }),
  Object.freeze({ id: 'Tourism', label: 'Travel and activities' }),
  Object.freeze({ id: 'Bills', label: 'Money and bills' }),
]);

// Kept for existing internal integrations while the UI uses ISLE_TOOL_OPTIONS semantics.
export const AGENT_OPTIONS = ISLE_TOOL_OPTIONS;

const TOOL_IDS = new Set(ISLE_TOOL_OPTIONS.map(({ id }) => id));

export const normalizeAgent = (value) => {
  const requested = String(value || '').trim();
  if (TOOL_IDS.has(requested)) return requested;

  const normalized = requested.toLowerCase();
  if (normalized === 'general' || normalized === 'main' || normalized === 'isle') return 'Main';
  if (normalized === 'leisure' || normalized === 'tourism' || normalized === 'hospitality' || normalized === 'travel') return 'Tourism';
  if (normalized === 'bills' || normalized === 'bills agent' || normalized === 'money') return 'Bills';
  return 'Main';
};

export const selectIsleTool = (request = '') => {
  const text = String(request || '').toLowerCase();
  if (/\b(?:bill|bills|utility|utilities|electricity|power|water|gas|budget|spending|expense|expenses|saving|savings|income|payment|payments|contribution)\b/.test(text)) return 'Bills';
  if (/\b(?:trip|travel|tourism|tourist|hotel|accommodation|stay|flight|beach|restaurant|activity|activities|tour|excursion|attraction|itinerary|route|directions|book|reserve|reservation|vacation|holiday)\b/.test(text)) return 'Tourism';
  return 'Main';
};

export const getAgentLabel = () => 'ISLE';

export const formatAgentMessageContent = (_agent, value) => String(value || '').trim();

export const getAgentChatRequest = (_agent, prefill = '') => ({
  agent: 'ISLE',
  prefill: String(prefill || '').trim(),
});