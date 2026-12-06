import { pipeline } from '@huggingface/transformers';

// This app does not persist audio. Local Whisper uses temporary in-tab frames;
// the optional Web Speech live preview is browser-managed and may use its service.
const MODEL_ID = 'Xenova/whisper-tiny';
const TARGET_SAMPLE_RATE = 16_000;
const MINIMUM_AUDIO_MS = 450;
const MAX_UTTERANCE_MS = 28_000;
const END_OF_UTTERANCE_MS = 1_750;
const PRE_SPEECH_MS = 900;
const TRANSCRIBE_TIMEOUT_MS = 16_000;

let transcriberPromise = null;

const languageForWhisper = (locale = 'en-US') => {
  const language = String(locale).split(/[-_]/)[0].toLowerCase();
  return language === 'pap' ? 'es' : language;
};

const getTranscriber = () => {
  if (!transcriberPromise) {
    transcriberPromise = pipeline('automatic-speech-recognition', MODEL_ID, {
      device: navigator.gpu ? 'webgpu' : 'wasm',
    }).catch((error) => { transcriberPromise = null; throw error; });
  }
  return transcriberPromise;
};

const mergeFrames = (frames) => {
  const length = frames.reduce((total, frame) => total + frame.length, 0);
  const merged = new Float32Array(length);
  let offset = 0;
  frames.forEach((frame) => {
    merged.set(frame, offset);
    offset += frame.length;
  });
  return merged;
};

const resample = (samples, sourceRate) => {
  if (sourceRate === TARGET_SAMPLE_RATE) return samples;
  const ratio = sourceRate / TARGET_SAMPLE_RATE;
  const output = new Float32Array(Math.ceil(samples.length / ratio));
  for (let index = 0; index < output.length; index += 1) {
    const start = Math.floor(index * ratio);
    const end = Math.min(samples.length, Math.floor((index + 1) * ratio));
    let sum = 0;
    for (let sample = start; sample < end; sample += 1) sum += samples[sample] || 0;
    output[index] = sum / Math.max(1, end - start);
  }
  return output;
};

const volume = (samples) => {
  if (!samples?.length) return 0;
  return Math.sqrt(samples.reduce((sum, value) => sum + (value * value), 0) / samples.length);
};

const emitRecognitionResult = (target, transcript, confidence = 1, isFinal = true) => {
  const result = [{ transcript, confidence }];
  result.isFinal = isFinal;
  target.onresult?.({ resultIndex: 0, results: [result], previewTranscript: isFinal ? target.previewTranscript : '' });
};

const withTimeout = async (operation, milliseconds) => {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(operation),
      new Promise((_, reject) => { timer = window.setTimeout(() => reject(new Error('Transcription timed out.')), milliseconds); }),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
};

export const prepareWhisper = () => getTranscriber();

export class WhisperRecognition {
  constructor() {
    this.continuous = true;
    this.interimResults = true;
    this.lang = 'en-US';
    this.maxAlternatives = 1;
    this.onstart = null;
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
    this.onstatus = null;
    this.active = false;
    this.generation = 0;
    this.stream = null;
    this.audioContext = null;
    this.source = null;
    this.processor = null;
    this.silentGain = null;
    this.liveRecognition = null;
    this.frames = [];
    this.preSpeechFrames = [];
    this.heardSpeech = false;
    this.lastSpeechAt = 0;
    this.speechStartedAt = 0;
    this.noiseFloor = 0.001;
    this.previewTranscript = '';
  }

  async start() {
    if (this.active) return;
    const generation = ++this.generation;
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      this.onerror?.({ error: 'whisper-unavailable', message: 'Audio capture is not supported in this browser.' });
      this.onend?.();
      return;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      if (generation !== this.generation) {
        this.stream.getTracks().forEach((track) => track.stop());
        this.stream = null;
        return;
      }
      this.audioContext = new AudioContext();
      this.source = this.audioContext.createMediaStreamSource(this.stream);
      this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);
      this.silentGain = this.audioContext.createGain();
      this.silentGain.gain.value = 0;
      this.frames = [];
      this.preSpeechFrames = [];
      this.heardSpeech = false;
      this.lastSpeechAt = 0;
      this.speechStartedAt = 0;
      this.noiseFloor = 0.001;
      this.previewTranscript = '';
      this.active = true;
      this.processor.onaudioprocess = ({ inputBuffer }) => {
        if (!this.active) return;
        const frame = new Float32Array(inputBuffer.getChannelData(0));
        const now = Date.now();
        const level = volume(frame);
        const frameMs = (frame.length / (this.audioContext?.sampleRate || TARGET_SAMPLE_RATE)) * 1_000;

        if (!this.heardSpeech) {
          // Learn the room's current noise floor before speech begins. The
          // threshold adapts to a quiet hotel room or a noisy street alike.

          this.preSpeechFrames.push(frame);
          let retainedMs = this.preSpeechFrames.length * frameMs;
          while (retainedMs > PRE_SPEECH_MS && this.preSpeechFrames.length > 1) {
            const discarded = this.preSpeechFrames.shift();
            discarded?.fill(0);
            retainedMs -= frameMs;
          }
          const speechThreshold = Math.max(0.0025, this.noiseFloor * 3.25);
          if (level >= speechThreshold) {
            this.heardSpeech = true;
            this.lastSpeechAt = now;
            this.speechStartedAt = now;
            this.frames = this.preSpeechFrames;
            this.preSpeechFrames = [];
            this.onstatus?.({ state: 'hearing' });
          } else {
            this.noiseFloor = (this.noiseFloor * 0.9) + (level * 0.1);
          }
          return;
        }

        this.frames.push(frame);
        const speechThreshold = Math.max(0.0025, this.noiseFloor * 2.4);
        if (level >= speechThreshold) this.lastSpeechAt = now;
        const utteranceDuration = now - this.speechStartedAt;
        if (
          (utteranceDuration >= MINIMUM_AUDIO_MS && now - this.lastSpeechAt >= END_OF_UTTERANCE_MS)
          || utteranceDuration >= MAX_UTTERANCE_MS
        ) this.stop();
      };
      this.source.connect(this.processor);
      this.processor.connect(this.silentGain);
      this.silentGain.connect(this.audioContext.destination);
      if (this.audioContext.state === 'suspended') await this.audioContext.resume();
      if (generation !== this.generation) { this.cleanup(); return; }
      if (this.audioContext.state !== 'running') throw new Error('The browser did not activate the microphone audio stream.');
      if (this.enableLivePreview !== false) this.startLivePreview();
      this.onstart?.();
      this.onstatus?.({ state: 'listening' });
      // The local model handles its frames in-tab. Browser live captions are
      // managed by Web Speech and may use a provider service.
      if (!this.transcribeSamples) getTranscriber().catch(() => {});
    } catch (error) {
      this.cleanup();
      if (generation !== this.generation) return;
      this.onerror?.({ error: 'whisper-unavailable', message: error?.message || 'Microphone access is unavailable.' });
      this.onend?.();
    }
  }

  startLivePreview() {
    const BrowserRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!BrowserRecognition) return;
    try {
      const recognition = new BrowserRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = this.lang;
      recognition.onresult = (event) => {
        if (!this.active) return;
        const fragments = [];
        for (let index = 0; index < event.results.length; index += 1) {
          const next = event.results[index]?.[0]?.transcript?.trim();
          if (next) fragments.push(next);
        }
        const transcript = fragments.join(' ').replace(/\s+/g, ' ').trim();
        if (!transcript) return;
        // Keep the longest live caption because later events can contain only
        // a trailing word rather than the entire utterance.
        if (transcript.length >= this.previewTranscript.length) this.previewTranscript = transcript;
        emitRecognitionResult(this, transcript, 0.6, false);
      };
      recognition.onerror = () => {};
      recognition.start();
      this.liveRecognition = recognition;
    } catch {
      // Local Whisper still works when browser live captions are unavailable.
    }
  }

  async stop() {
    if (!this.active) return;
    const sampleRate = this.audioContext?.sampleRate || TARGET_SAMPLE_RATE;
    const frames = this.frames;
    const hadSpeech = this.heardSpeech;
    const generation = this.generation;
    this.active = false;
    this.cleanup({ keepFrames: true });

    let samples = null;
    let merged = null;
    let inferenceAllowed = true;
    try {
      merged = mergeFrames(frames);
      samples = resample(merged, sampleRate);
      if (samples !== merged) merged.fill(0);
      frames.forEach((frame) => frame.fill(0));
      this.frames = [];
      this.preSpeechFrames.forEach((frame) => frame.fill(0));
      this.preSpeechFrames = [];
      if (!hadSpeech || samples.length < (TARGET_SAMPLE_RATE * MINIMUM_AUDIO_MS) / 1_000) return;

      this.onstatus?.({ state: 'transcribing' });
      const output = await withTimeout(async () => {
        if (this.transcribeSamples) return this.transcribeSamples(samples, this.lang);
        const transcriber = await getTranscriber();
        if (generation !== this.generation || !inferenceAllowed) return null;
        return transcriber(samples, {
          language: languageForWhisper(this.lang),
          task: 'transcribe',
        });
      }, this.transcriptionTimeout || TRANSCRIBE_TIMEOUT_MS);
      if (generation !== this.generation) return;
      const transcript = String(output?.text || '').trim();
      if (transcript) emitRecognitionResult(this, transcript, 1, true);
      else this.onerror?.({ error: 'transcription-failed', message: 'I could not transcribe that accurately. Please try again or type your request.' });
    } catch (error) {
      if (generation !== this.generation) return;
      // Never submit the less accurate browser preview as if Whisper confirmed it.
      this.onerror?.({ error: 'transcription-failed', message: 'I could not transcribe that accurately. Please try again or type your request.', cause: error });
    } finally {
      inferenceAllowed = false;
      samples?.fill(0);
      merged?.fill(0);
      if (generation === this.generation) {
        this.previewTranscript = '';
        this.onstatus?.({ state: 'idle' });
        this.onend?.();
      }
    }
  }

  abort() {
    this.generation += 1;
    this.active = false;
    this.cleanup();
    this.onstatus?.({ state: 'idle' });
    this.onend?.();
  }

  cleanup({ keepFrames = false } = {}) {
    this.liveRecognition?.stop?.();
    this.liveRecognition = null;
    this.processor?.disconnect();
    this.silentGain?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    this.audioContext?.close?.();
    if (!keepFrames) {
      this.frames.forEach((frame) => frame.fill(0));
      this.preSpeechFrames.forEach((frame) => frame.fill(0));
      this.frames = [];
      this.preSpeechFrames = [];
    }
    this.processor = null;
    this.silentGain = null;
    this.source = null;
    this.stream = null;
    this.audioContext = null;
  }
}
