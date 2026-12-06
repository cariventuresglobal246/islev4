import { isActivityBookingVoiceIntent } from './leisureVoiceIntent';

const normalize = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9\s]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const meaningfulTokens = (value) => normalize(value).split(' ').filter((token) => token.length >= 5);

export const chooseVoiceTranscript = (finalTranscript = '', previewTranscript = '') => {
  const finalText = String(finalTranscript).trim();
  const previewText = String(previewTranscript).trim();
  if (!previewText || normalize(finalText) === normalize(previewText)) {
    return { primary: finalText, alternatives: [] };
  }

  const previewTokens = meaningfulTokens(previewText);
  const finalTokens = new Set(meaningfulTokens(finalText));
  const sharedSpecificWord = previewTokens.some((token) => finalTokens.has(token));
  const previewHasBooking = isActivityBookingVoiceIntent(previewText);
  const finalHasBooking = isActivityBookingVoiceIntent(finalText);
  const previewIsComplete = normalize(previewText).split(' ').length >= 3;
  const preferPreview = previewIsComplete && sharedSpecificWord && previewHasBooking && !finalHasBooking;

  // Preserve both recognizers' words. Only prefer the live preview when it
  // retains a clear booking action that the final local model lost.
  return preferPreview
    ? { primary: previewText, alternatives: [finalText] }
    : { primary: finalText, alternatives: previewIsComplete ? [previewText] : [] };
};
