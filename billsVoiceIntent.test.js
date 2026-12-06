import { describe, expect, it } from 'vitest';
import { getBillVoiceView } from './billsVoiceIntent';

describe('income source voice routing', () => {
  it.each(['show me my income sources', 'Open my income sources', 'view my income source', 'SHOW   ME MY INCOME SOURCES', 'income sources'])('opens the income card for %s', (command) => {
    expect(getBillVoiceView(command)).toBe('income');
  });
  it.each([['show my bills', 'all'], ['show my water bill', 'water'], ['my savings goal', 'goal'], ['show me my wallet', null], ['show me my itinerary', null]])('preserves routing for %s', (command, view) => {
    expect(getBillVoiceView(command)).toBe(view);
  });
});
