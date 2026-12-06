// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pipeline } from '@huggingface/transformers';

vi.mock('@huggingface/transformers', () => ({ pipeline: vi.fn() }));

describe('WhisperRecognition final transcript timing', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.resetModules(); vi.mocked(pipeline).mockReset(); });
  afterEach(() => { vi.useRealTimers(); });

  const createRecognition = (Recognition, previewTranscript = '') => {
    const recognition = new Recognition();
    recognition.active = true;
    recognition.heardSpeech = true;
    recognition.frames = [new Float32Array(16_000)];
    recognition.audioContext = { sampleRate: 16_000, close: vi.fn() };
    recognition.previewTranscript = previewTranscript;
    recognition.onresult = vi.fn();
    recognition.onerror = vi.fn();
    recognition.onend = vi.fn();
    return recognition;
  };

  it('uses the local Whisper result when it finishes promptly', async () => {
    vi.mocked(pipeline).mockResolvedValue(vi.fn().mockResolvedValue({ text: 'Book Harrison Cave' }));
    const { WhisperRecognition } = await import('./WhisperRecognition');
    const recognition = createRecognition(WhisperRecognition, 'Visit Harrison Cave');

    await recognition.stop();

    expect(recognition.onresult).toHaveBeenCalledTimes(1);
    expect(recognition.onresult.mock.calls[0][0].results[0][0].transcript).toBe('Book Harrison Cave');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits for Whisper instead of treating a browser caption as final at eight seconds', async () => {
    let finishLoading;
    const transcriber = vi.fn().mockResolvedValue({ text: 'Book Harrison Cave' });
    vi.mocked(pipeline).mockImplementation(() => new Promise((resolve) => { finishLoading = resolve; }));
    const { WhisperRecognition } = await import('./WhisperRecognition');
    const recognition = createRecognition(WhisperRecognition, 'Visit Harrison Cave');

    const transcription = recognition.stop();
    await vi.advanceTimersByTimeAsync(8_000);
    expect(recognition.onresult).not.toHaveBeenCalled();

    finishLoading(transcriber);
    await transcription;
    expect(recognition.onresult.mock.calls[0][0].results[0][0].transcript).toBe('Book Harrison Cave');
    expect(recognition.onerror).not.toHaveBeenCalled();
  });

  it('reports a timeout rather than submitting uncertain preview words', async () => {
    let finishLoading;
    const transcriber = vi.fn();
    vi.mocked(pipeline).mockImplementation(() => new Promise((resolve) => { finishLoading = resolve; }));
    const { WhisperRecognition } = await import('./WhisperRecognition');
    const recognition = createRecognition(WhisperRecognition, 'Visit Harrison Cave');

    const transcription = recognition.stop();
    await vi.advanceTimersByTimeAsync(16_000);
    await transcription;
    expect(recognition.onresult).not.toHaveBeenCalled();
    expect(recognition.onerror).toHaveBeenCalledWith(expect.objectContaining({ error: 'transcription-failed' }));
    expect(recognition.onend).toHaveBeenCalledTimes(1);

    finishLoading(transcriber);
    await Promise.resolve();
    await Promise.resolve();
    expect(transcriber).not.toHaveBeenCalled();
  });
});
