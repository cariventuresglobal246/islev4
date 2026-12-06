import { createHash } from 'node:crypto';
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function approvalIdentifier(value) {
  const raw = String(value || '').trim().toUpperCase();
  const compact = raw.replace(/[\s-]/g, '');
  if (/^ISLE\d{16}$/.test(compact)) return { card: `ISLE-${compact.slice(4)}` };
  if (/^[A-F0-9]{32}$/.test(compact)) return { hash: hashApprovalCode(compact) };
  throw new Error('Use a complete ISLE card number or the generated backup approval code.');
}
export function hashApprovalCode(value) {
  return createHash('sha256').update(value).digest('hex');
}
