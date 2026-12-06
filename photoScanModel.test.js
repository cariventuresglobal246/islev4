import { describe, it, expect } from 'vitest';
import { extractCardNumber } from './photoScanModel';
describe('card photo parsing', () => {
  it('preserves leading zeros and reads formatted card text', () => {
    expect(extractCardNumber('MEMBER NUMBER\nISLE 0123 4567 8901 2345\nSTANDARD')).toBe('ISLE-0123456789012345');
  });
  it('does not guess missing or ambiguous digits', () => {
    expect(() => extractCardNumber('ISLE O123 4567 8901 2345')).toThrow();
    expect(() => extractCardNumber('ISLE 0123456789012345\nISLE 9876543210987654')).toThrow();
  });
});
