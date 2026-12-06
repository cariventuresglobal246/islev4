// @vitest-environment jsdom
import { Blob as NodeBlob } from 'node:buffer';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('@huggingface/transformers', () => ({ pipeline: vi.fn() }));
vi.mock('./authToken', () => ({ getLiveAccessToken: async () => 'user-token', refreshAccessToken: vi.fn() }));
afterEach(() => vi.unstubAllGlobals());
it('encodes PCM with the exact WAV format required by Muse Voice', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  const { encodeVoiceWav } = await import('./speechRecognition');
  const wav = encodeVoiceWav(new Float32Array([-1, 0, 1]));
  const bytes = await wav.arrayBuffer(); const view = new DataView(bytes);
  expect(view.getUint16(22, true)).toBe(1); expect(view.getUint32(24, true)).toBe(16000);
  expect(view.getUint16(34, true)).toBe(16); expect(view.getInt16(44, true)).toBe(-32768);
  expect(view.getInt16(48, true)).toBe(32767);
});
it('sends audio to the authenticated Worker rather than a browser speech service', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ text: 'Show my vouchers' }) }));
  const { MuseVoiceRecognition } = await import('./speechRecognition');
  const recognition = new MuseVoiceRecognition();
  expect(recognition.enableLivePreview).toBe(false);
  expect(await recognition.transcribeSamples(new Float32Array(1600))).toEqual({ text: 'Show my vouchers' });
  expect(fetch).toHaveBeenCalledWith('/api/voice/transcribe', expect.objectContaining({ method: 'POST', headers: { Authorization: 'Bearer user-token', 'Content-Type': 'audio/wav' } }));
});
