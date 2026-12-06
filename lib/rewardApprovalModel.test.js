import { describe, expect, it } from 'vitest';
import { approvalIdentifier, hashApprovalCode } from './rewardApprovalModel.js';
describe('approval identifier validation', () => {
  it('accepts only complete card identifiers', () => {
    expect(approvalIdentifier('ISLE 0123 4567 8901 2345')).toEqual({ card: 'ISLE-0123456789012345' });
    expect(() => approvalIdentifier('0123456789012345')).toThrow();
    expect(() => approvalIdentifier('ISLE-012345678901234')).toThrow();
  });
  it('hashes one-use backup codes and never accepts weak codes', () => {
    expect(approvalIdentifier('12345678-90abcdef-12345678-90abcdef')).toEqual({ hash: hashApprovalCode('1234567890ABCDEF1234567890ABCDEF') });
    expect(() => approvalIdentifier('123456')).toThrow();
  });
});
