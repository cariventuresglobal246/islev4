import { describe, expect, it, vi } from 'vitest';
import { lookupRewardClaims, approveRewardClaim } from './rewardApprovals.js';

vi.mock('./operatorAccess.js', () => ({ resolveOperatorActor: vi.fn(async () => ({ entityId: 'operator-1' })) }));
const card = 'ISLE-0123456789012345';
const clientFor = ({ session = false, registered = true } = {}) => ({ query: vi.fn(async (sql) => {
  if (sql.includes('select s.id,s.user_id')) return { rows: session ? [{ id: 'session', user_id: 'member' }] : [], rowCount: session ? 1 : 0 };
  if (sql.includes('select 1 from tourism_entities.wallet_card_registry')) return { rows: registered ? [{}] : [], rowCount: registered ? 1 : 0 };
  if (sql.includes('wallet_redemptions')) return { rows: [{ id: 'claim', type: 'voucher' }] };
  return { rows: [] };
}) });

describe('reward card approval consent', () => {
  it('distinguishes an unrecognized OCR number from missing consent', async () => {
    await expect(lookupRewardClaims(clientFor({ registered: false }), 'operator', card)).rejects.toMatchObject({ status: 404, code: 'CARD_NOT_FOUND' });
    await expect(lookupRewardClaims(clientFor(), 'operator', card)).rejects.toMatchObject({ status: 404, code: 'APPROVAL_SESSION_REQUIRED' });
  });
  it('rejects missing, expired or already consumed approval codes', async () => {
    const client = clientFor();
    await expect(lookupRewardClaims(client, 'operator', 'A'.repeat(32))).rejects.toMatchObject({ code: 'APPROVAL_SESSION_REQUIRED' });
    expect(client.query.mock.calls[0][0]).toContain('s.used_at is null and s.expires_at>now()');
    expect(client.query).toHaveBeenCalledTimes(1);
  });
  it('allows claim lookup for a card only with active consent', async () => {
    const client = clientFor({ session: true });
    expect(await lookupRewardClaims(client, 'operator', card)).toEqual([{ id: 'claim', type: 'voucher' }]);
    expect(client.query.mock.calls[1][0]).toContain('o.provider_entity_id=$2');
  });
  it('never attempts to consume a reward without active consent', async () => {
    const client = clientFor();
    await expect(approveRewardClaim(client, 'operator', { identifier: card, type: 'voucher', claimId: '00000000-0000-4000-8000-000000000001' })).rejects.toMatchObject({ code: 'APPROVAL_SESSION_REQUIRED' });
    expect(client.query.mock.calls[0][0]).toContain('for update of s');
    expect(client.query.mock.calls.some(([sql]) => sql.startsWith('update'))).toBe(false);
  });
});
