import { describe, expect, it } from 'vitest';
import { canonicalOrbPath } from './orbRoute';

describe('orb navigation by domain', () => {
  it('uses /orb-avatar for isleai.net and its www host', () => {
    expect(canonicalOrbPath('isleai.net')).toBe('/orb-avatar');
    expect(canonicalOrbPath('www.isleai.net')).toBe('/orb-avatar');
  });

  it('keeps /chat on isleai.org and local development', () => {
    expect(canonicalOrbPath('isleai.org')).toBe('/chat');
    expect(canonicalOrbPath('localhost')).toBe('/chat');
  });
});
