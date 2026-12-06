import { describe, expect, it } from 'vitest';
import { chooseVoiceTranscript } from './voiceTranscriptChoice';

describe('voice transcript choice', () => {
  it('keeps the Spanish booking intent when Whisper drops it', () => {
    expect(chooseVoiceTranscript(
      "Y no ves el baruna visita, Harrison's Game.",
      'quiero reservar una visita a Harrison skate',
    )).toEqual({
      primary: 'quiero reservar una visita a Harrison skate',
      alternatives: ["Y no ves el baruna visita, Harrison's Game."],
    });
  });

  it('keeps the local result when the live preview is only partial', () => {
    expect(chooseVoiceTranscript('Quiero reservar Harrison’s Cave', 'Harrison'))
      .toEqual({ primary: 'Quiero reservar Harrison’s Cave', alternatives: [] });
  });

  it('shows a complete disagreeing preview without silently replacing a valid final booking', () => {
    expect(chooseVoiceTranscript('Book Harrison’s Cave', 'Visit Harrison Cave'))
      .toEqual({ primary: 'Book Harrison’s Cave', alternatives: ['Visit Harrison Cave'] });
  });
});
