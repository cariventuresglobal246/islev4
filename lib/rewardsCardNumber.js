import { createHash } from 'node:crypto';

// Stable display reference for the authenticated user's rewards card.
// This is not a payment number or a credential; redemption still requires JWT auth.
export function getRewardsCardNumber(userId) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(userId || ''))) {
    throw new Error('A verified user ID is required for a rewards card number.');
  }
  const digest = createHash('sha256').update(`isle-rewards-card:v1:${userId.toLowerCase()}`).digest('hex');
  const number = (BigInt(`0x${digest.slice(0, 24)}`) % 10n ** 16n).toString().padStart(16, '0');
  return `ISLE-${number}`;
}
