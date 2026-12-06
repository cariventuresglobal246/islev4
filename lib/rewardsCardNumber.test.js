import { describe, expect, it } from 'vitest';
import { getRewardsCardNumber } from './rewardsCardNumber.js';

describe('Rewards card display number', () => {
  const userId = 'ff270358-a1da-465e-8a12-5128251426bb';
  it('is stable across requests and does not expose the auth UUID', () => {
    const number = getRewardsCardNumber(userId);
    expect(number).toMatch(/^ISLE-\d{16}$/);
    expect(number).toBe(getRewardsCardNumber(userId.toUpperCase()));
    expect(number).not.toContain(userId);
  });
  it('varies between users', () => {
    expect(getRewardsCardNumber(userId)).not.toBe(getRewardsCardNumber('a6485c74-d819-4229-adf0-d1e7bcd34343'));
  });
  it('does not create numbers for missing or invalid users', () => {
    for (const value of ['', null, 'visitor']) expect(() => getRewardsCardNumber(value)).toThrow();
  });
});
