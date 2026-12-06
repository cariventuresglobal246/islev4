import { describe, expect, it } from 'vitest';
import {
  AGENT_OPTIONS,
  formatAgentMessageContent,
  getAgentChatRequest,
  getAgentLabel,
  normalizeAgent,
  selectIsleTool,
} from './agentConfig.js';

describe('ISLE tool routing', () => {
  it('keeps capabilities internal as ISLE tools', () => {
    expect(AGENT_OPTIONS).toEqual([
      { id: 'Main', label: 'Everyday help' },
      { id: 'Tourism', label: 'Travel and activities' },
      { id: 'Bills', label: 'Money and bills' },
    ]);
  });

  it.each([
    ['Main', 'Main'],
    ['general', 'Main'],
    ['Tourism', 'Tourism'],
    ['leisure', 'Tourism'],
    ['hospitality', 'Tourism'],
    ['Bills', 'Bills'],
    ['bills agent', 'Bills'],
  ])('retains %s as a compatible internal tool id', (input, id) => {
    expect(normalizeAgent(input)).toBe(id);
    expect(getAgentLabel(input)).toBe('ISLE');
  });

  it.each([
    ['Review my electricity bill', 'Bills'],
    ['I want to reserve an activity in Barbados', 'Tourism'],
    ['Help me write a message', 'Main'],
  ])('selects the correct ISLE tool from %s', (request, tool) => {
    expect(selectIsleTool(request)).toBe(tool);
  });

  it('does not prefix user messages with an agent name', () => {
    expect(formatAgentMessageContent('Tourism', ' Hello ')).toBe('Hello');
  });

  it('sends a unified ISLE chat request with the typed prefill', () => {
    expect(getAgentChatRequest('Bills', ' Review my water bill. ')).toEqual({
      agent: 'ISLE',
      prefill: 'Review my water bill.',
    });
  });
});