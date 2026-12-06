export const getBillVoiceView = (command = '') => {  const value = String(command || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (/\bincome\s+sources?\b/.test(value)) return 'income';
  if (/\b(?:grocery|groceries|shopping list|food budget)\b/.test(value) && !/\b(?:bill|purchase|purchases|supermarket|restaurant|shop|store)\b/.test(value)) return 'grocery';
  if (/\b(?:grocery bill|supermarket|restaurant|shop(?:ping)?|store purchase|food purchase)\b/.test(value)) return 'grocery_bill';
  if (/\b(?:electricity|electric|power|energy)\b[\s\S]*\b(?:bill|usage|saving|advice|household|compare|comparison|reduce|lower|help|review)\b|\b(?:bill|usage|saving|advice|household|compare|comparison|reduce|lower|help|review)\b[\s\S]*\b(?:electricity|electric|power|energy)\b/.test(value)) return 'electricity';
  if (/\b(?:water)\b[\s\S]*\b(?:bill|usage|saving|advice|intake|reduce|lower|help|review)\b|\b(?:bill|usage|saving|advice|intake|reduce|lower|help|review)\b[\s\S]*\b(?:water)\b/.test(value)) return 'water';
  if (/\b(?:gas)\b[\s\S]*\b(?:bill|usage|saving|advice|compare|comparison|efficiency|reduce|lower|help|review)\b|\b(?:bill|usage|saving|advice|compare|comparison|efficiency|reduce|lower|help|review)\b[\s\S]*\b(?:gas)\b/.test(value)) return 'gas';
  if (/\b(?:saving goal|savings goal|savings target|save for)\b/.test(value)) return 'goal';
  if (/\b(?:monthly spending budget|spending budget|budget limit|set .* budget)\b/.test(value)) return 'budget';
  if (/\b(?:add|enter|create|save)\b[\s\S]*\b(?:bill|utility|payment)\b/.test(value)) return 'add';
  if (/\b(?:usage|item contribution|appliance contribution|expense contribution)\b/.test(value)) return 'contribution';
  if (/\b(?:total|how much|sum)\b[\s\S]*\b(?:bill|bills|payments)\b/.test(value)) return 'total';
  if (/\b(?:all bills|list of bills|show bills|my bills|upcoming bills)\b/.test(value)) return 'all';
  if (/\b(?:snapshot|overview|summary)\b[\s\S]*\b(?:bill|money|finance|spending)\b/.test(value)) return 'snapshot';
  // Orb is the top layer over the same agents as /chat. Route natural  // advice requests to Bills before they reach the tourism/general assistant.
  if (/\b(?:bill|bills|utility|utilities|electricity|power|water|gas|energy|payment)\b/.test(value)    && /\b(?:advice|advise|help|review|explain|reduce|lower|save|saving|manage|concerned|problem|issue)\b/.test(value)) return 'snapshot';
  return null;};
