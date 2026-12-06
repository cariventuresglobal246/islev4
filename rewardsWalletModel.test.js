import { describe, expect, it } from 'vitest';
import { formatRewardsCardNumber, getMembershipLabel, getRewardProgress, getTierProgress, safeOperatorLogo } from './rewardsWalletModel';

describe('Rewards wallet card data', () => {
  it('formats a real member number and never invents a number when absent', () => {
    expect(formatRewardsCardNumber('ISLE-0142739865014830')).toBe('ISLE 0142 7398 6501 4830');
    expect(formatRewardsCardNumber(null)).toBe('—');
    expect(formatRewardsCardNumber('invalid')).toBe('—');
  });
  it('supports all three membership labels without inventing premium status', () => {
    expect(['standard', 'VIP', 'exclusive', 'unknown', null].map(getMembershipLabel)).toEqual(['Standard', 'VIP', 'Exclusive', 'Standard', 'Standard']);
  });
  it('shows progress toward the closest unearned reward', () => {
    const progress = getRewardProgress([{ id: 'a', points_cost: 100 }, { id: 'b', points_cost: 500 }], 250);
    expect(progress).toMatchObject({ offer: { id: 'b' }, target: 500, remaining: 250, percent: 50 });
  });
  it('caps progress when a reward is affordable and handles empty offers', () => {
    expect(getRewardProgress([{ points_cost: 100 }], 150)).toMatchObject({ percent: 100, remaining: 0 });
    expect(getRewardProgress([], 900)).toBeNull();
  });
  it('shows membership progress only for a configured next tier', () => {
    expect(getTierProgress({ tier: 'standard' }, 10000)).toBeNull();
    expect(getTierProgress({ next_tier: 'vip', next_tier_points: 1000 }, 250)).toMatchObject({ label: 'VIP', percent: 25 });
  });
  it('only uses HTTPS or local logo URLs', () => {
    expect(safeOperatorLogo('https://example.com/logo.png')).toBe('https://example.com/logo.png');
    expect(safeOperatorLogo('/logo.png')).toBe('/logo.png');
    for (const value of ['javascript:alert(1)', '//example.com/logo.png', 'http://example.com/logo.png', null]) expect(safeOperatorLogo(value)).toBe('');
  });
});
