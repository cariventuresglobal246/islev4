import { prepareWhisper, WhisperRecognition } from './WhisperRecognition';
import { getLiveAccessToken, refreshAccessToken } from './authToken';

export const isMetaSite = () => typeof window !== 'undefined' && (window.location.hostname === 'isleai-meta-spark.cariventuresglobal246.workers.dev' || import.meta.env.VITE_SPEECH_PROVIDER === 'meta');

export function encodeVoiceWav(samples) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset, text) => [...text].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  write(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); write(8, 'WAVE'); write(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, 'data'); view.setUint32(40, samples.length * 2, true);
  samples.forEach((value, index) => { const sample = Math.max(-1, Math.min(1, value)); view.setInt16(44 + index * 2, sample < 0 ? sample * 32768 : sample * 32767, true); });
  return new Blob([buffer], { type: 'audio/wav' });
}

export class MuseVoiceRecognition extends WhisperRecognition {
  constructor() {
    super();
    this.enableLivePreview = false;
    this.transcriptionTimeout = 25000;
    this.transcribeSamples = async (samples) => {
      const audio = encodeVoiceWav(samples);
      this.voiceRequest = new AbortController();
      const signal = this.voiceRequest.signal;
      const token = await getLiveAccessToken();
      if (!token) throw new Error('Please sign in to use voice input.');
      const send = (accessToken) => fetch('/api/voice/transcribe', { method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'audio/wav' }, body: audio, signal });
      let response = await send(token);
      if (response.status === 401) { const fresh = await refreshAccessToken(); if (fresh) response = await send(fresh); }
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Muse Voice transcription failed.');
      return { text: result.text || '' };
    };
  }
  abort() { this.voiceRequest?.abort(); super.abort(); }
}

export const SpeechRecognition = isMetaSite() ? MuseVoiceRecognition : WhisperRecognition;
export const prepareSpeechRecognition = () => isMetaSite() ? Promise.resolve() : prepareWhisper();
