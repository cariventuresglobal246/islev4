export function extractCardNumber(text) {
  const numbers = [...String(text || '').matchAll(/(?:ISLE[\s:-]*)?((?:\d[\s-]*){16})(?!\d)/gi)]
    .map((match) => match[1].replace(/\D/g, '')).filter((value) => value.length === 16);
  const unique = [...new Set(numbers)];
  if (unique.length !== 1) throw new Error('Could not read one complete card number. Take a clear close-up or use the backup code.');
  return `ISLE-${unique[0]}`;
}
