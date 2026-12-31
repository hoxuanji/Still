import {
  ALL_CHANNEL_IDS,
  BINAURAL_MODES,
  DEFAULT_STUDIO,
  PULSE_MODES,
  normalizeStudio,
} from './mix.js';

const DRIFT_CONFIG = {
  rain: { periodSec: 53, phase: 0.2 },
  thunder: { periodSec: 71, phase: 1.4 },
  wind: { periodSec: 47, phase: 2.5 },
  waves: { periodSec: 67, phase: 0.9 },
  brown: { periodSec: 83, phase: 3.7 },
  hearth: { periodSec: 41, phase: 4.8 },
  drone: { periodSec: 61, phase: 1.9 },
  chimes: { periodSec: 79, phase: 5.4 },
  white: { periodSec: 89, phase: 0.6 },
  pink: { periodSec: 73, phase: 2.1 },
  womb: { periodSec: 59, phase: 3.3 },
  heartbeat: { periodSec: 97, phase: 1.1 },
  shush: { periodSec: 67, phase: 4.2 },
  fan: { periodSec: 101, phase: 2.8 },
  car: { periodSec: 83, phase: 0.4 },
  lullaby: { periodSec: 61, phase: 5.1 },
};

function applySeamlessCrossfade(samples, fadeSamples) {
  const n = samples.length;
  const fade = Math.min(fadeSamples, Math.floor(n / 4));
  const tailStart = n - fade;
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    const fadeIn = Math.sin(t * Math.PI * 0.5);
    const fadeOut = Math.cos(t * Math.PI * 0.5);
    samples[i] = samples[i] * fadeIn + samples[tailStart + i] * fadeOut;
  }
  return samples.subarray(0, tailStart);
}

function generatePinkRaw(length) {
  const out = new Float32Array(length);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  // Pre-warm IIR filter state so buffer starts at steady-state spectral balance
  for (let i = 0; i < 2048; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    b6 = white * 0.115926;
  }
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
    b6 = white * 0.115926;
  }
  return out;
}

function generateBrownRaw(length) {
  const out = new Float32Array(length);
  let last = 0;
  let dc = 0;
  // Pre-warm leaky integrator & DC blocker
  for (let i = 0; i < 2048; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.018 * white) / 1.018;
    dc = 0.9992 * dc + 0.0008 * last;
  }
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.018 * white) / 1.018;
    dc = 0.9992 * dc + 0.0008 * last;
    out[i] = (last - dc) * 2.85;
  }
  return out;
}

function generateWhiteRaw(length) {
  const out = new Float32Array(length);
  // Sum of 3 uniforms approximates silky Gaussian white noise with smoother crest factor
  for (let i = 0; i < length; i++) {
    const g = (Math.random() + Math.random() + Math.random()) * (2 / 3) - 1;
    out[i] = g * 0.72;
  }
  return out;
}

function createHeartbeatBuffer(ctx) {
  const sr = ctx.sampleRate;
  // 16 natural ~68 BPM cardiac cycles with tiny organic heart-rate variability (~14.12s seamless loop)
  const beatIntervals = [
    0.88, 0.895, 0.875, 0.885, 0.90, 0.88, 0.87, 0.89,
    0.885, 0.875, 0.895, 0.88, 0.89, 0.875, 0.885, 0.88,
  ];
  const totalSec = beatIntervals.reduce((a, b) => a + b, 0);
  const loopSamples = Math.floor(sr * totalSec);
  const buffer = ctx.createBuffer(2, loopSamples, sr);

  const addThump = (arr, startIdx, startHz, endHz, durationSec, amp) => {
    const len = Math.floor(sr * durationSec);
    const attackSamples = Math.max(1, Math.floor(sr * 0.018));
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const idx = (startIdx + i) % loopSamples;
      const t = i / len;
      const hz = startHz + (endHz - startHz) * Math.pow(t, 0.65);
      phase += (2 * Math.PI * hz) / sr;
      const attack = i < attackSamples ? 0.5 - 0.5 * Math.cos((i / attackSamples) * Math.PI) : 1;
      const decay = Math.exp(-t * 4.6);
      const body = Math.sin(phase) * 0.84 + Math.sin(phase * 2) * 0.16;
      arr[idx] += body * attack * decay * amp;
    }
  };

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    const stereoShiftSamples = ch === 1 ? Math.floor(sr * 0.0025) : 0;
    let cursorSec = 0.12;
    for (let b = 0; b < beatIntervals.length; b++) {
      const s1Start = Math.floor(cursorSec * sr) + stereoShiftSamples;
      const s2Start = Math.floor((cursorSec + 0.235) * sr) + stereoShiftSamples;
      const vel = 0.92 + ((b * 7) % 5) * 0.02;
      // S1 ("lub"): deeper, warmer primary closure
      addThump(data, s1Start, 66, 36, 0.145, 0.68 * vel);
      // S2 ("dub"): slightly tighter, softer secondary closure
      addThump(data, s2Start, 78, 46, 0.115, 0.44 * vel);
      cursorSec += beatIntervals[b];
    }
  }

  return buffer;
}

function createShushBuffer(ctx) {
  const sr = ctx.sampleRate;
  // 8 gently varied natural parent "shhh..." breaths (~19.6s seamless stereo loop)
  const breathSpecs = [
    { dur: 2.42, amp: 0.95 },
    { dur: 2.50, amp: 1.00 },
    { dur: 2.38, amp: 0.92 },
    { dur: 2.48, amp: 0.98 },
    { dur: 2.44, amp: 0.94 },
    { dur: 2.54, amp: 1.00 },
    { dur: 2.36, amp: 0.91 },
    { dur: 2.48, amp: 0.96 },
  ];
  const totalSec = breathSpecs.reduce((a, b) => a + b.dur, 0);
  const loopSamples = Math.floor(sr * totalSec);
  const fadeSamples = Math.floor(sr * 0.45);
  const totalSamples = loopSamples + fadeSamples;
  const buffer = ctx.createBuffer(2, loopSamples, sr);

  // Build smooth shared breath envelope so L/R shush stays centered & soothing
  const env = new Float32Array(totalSamples);
  let sampleCursor = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (const spec of breathSpecs) {
      const len = Math.floor(spec.dur * sr);
      for (let i = 0; i < len && sampleCursor + i < totalSamples; i++) {
        const u = i / len;
        let e = 0.08; // gentle room hush floor during breath pause (never jarring zero cut)
        if (u < 0.18) {
          // Soft cosine rise ("shh...")
          e = 0.08 + 0.92 * (0.5 - 0.5 * Math.cos((u / 0.18) * Math.PI));
        } else if (u < 0.56) {
          // Steady comforting sustain with delicate breath swell
          const s = (u - 0.18) / 0.38;
          e = 1.0 - 0.08 * s;
        } else if (u < 0.78) {
          // Smooth exhale taper
          const d = (u - 0.56) / 0.22;
          e = 0.08 + 0.84 * (0.5 + 0.5 * Math.cos(d * Math.PI));
        }
        env[sampleCursor + i] = e * spec.amp;
      }
      sampleCursor += len;
      if (sampleCursor >= totalSamples) break;
    }
    if (sampleCursor >= totalSamples) break;
  }

  for (let ch = 0; ch < 2; ch++) {
    const pink = generatePinkRaw(totalSamples);
    const white = generateWhiteRaw(totalSamples);
    const raw = new Float32Array(totalSamples);
    for (let i = 0; i < totalSamples; i++) {
      raw[i] = (pink[i] * 0.65 + white[i] * 0.42) * env[i];
    }
    buffer.getChannelData(ch).set(applySeamlessCrossfade(raw, fadeSamples));
  }

  return buffer;
}

function createSeamlessStereoBuffer(ctx, seconds, generator, fadeSec = 0.95) {
  const fadeSamples = Math.floor(ctx.sampleRate * fadeSec);
  const loopSamples = Math.floor(ctx.sampleRate * seconds);
  const totalSamples = loopSamples + fadeSamples;
  const buffer = ctx.createBuffer(2, loopSamples, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const raw = generator(totalSamples);
    const seamless = applySeamlessCrossfade(raw, fadeSamples);
    buffer.getChannelData(ch).set(seamless);
  }
  return buffer;
}

function createDropletBuffer(ctx, seconds = 19) {
  const sr = ctx.sampleRate;
  const fadeSamples = Math.floor(sr * 0.8);
  const loopSamples = Math.floor(sr * seconds);
  const totalSamples = loopSamples + fadeSamples;
  const buffer = ctx.createBuffer(2, loopSamples, sr);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(totalSamples);
    let env = 0;
    let phase = 0;
    let freq = 3200;
    for (let i = 0; i < totalSamples; i++) {
      if (Math.random() < 0.0011) {
        env = 0.14 + Math.random() * 0.3;
        freq = 2400 + Math.random() * 3400;
      }
      if (env > 0.0008) {
        phase += (2 * Math.PI * freq) / sr;
        const ping = Math.sin(phase) * 0.35 + (Math.random() * 2 - 1) * 0.65;
        raw[i] = ping * env;
        env *= 0.945;
      }
    }
    buffer.getChannelData(ch).set(applySeamlessCrossfade(raw, fadeSamples));
  }
  return buffer;
}

function createCrackleBuffer(ctx, seconds = 23) {
  const sr = ctx.sampleRate;
  const fadeSamples = Math.floor(sr * 0.8);
  const loopSamples = Math.floor(sr * seconds);
  const totalSamples = loopSamples + fadeSamples;
  const buffer = ctx.createBuffer(2, loopSamples, sr);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(totalSamples);
    let snapEnv = 0;
    let tickEnv = 0;
    for (let i = 0; i < totalSamples; i++) {
      if (Math.random() < 0.00038) {
        snapEnv = 0.3 + Math.random() * 0.65;
      }
      if (Math.random() < 0.0009) {
        tickEnv = 0.12 + Math.random() * 0.28;
      }
      const snap = snapEnv > 0.001 ? (Math.random() * 2 - 1) * snapEnv : 0;
      const tick = tickEnv > 0.001 ? (Math.random() * 2 - 1) * tickEnv : 0;
      raw[i] = snap + tick * 0.55;
      snapEnv *= 0.964;
      tickEnv *= 0.915;
    }
    buffer.getChannelData(ch).set(applySeamlessCrossfade(raw, fadeSamples));
  }
  return buffer;
}

function createRoomImpulseBuffer(ctx, durationSeconds = 2.35) {
  const sr = ctx.sampleRate;
  const length = Math.floor(sr * durationSeconds);
  const buffer = ctx.createBuffer(2, length, sr);

  const earlyTapMs = [13, 27, 43, 64, 89];

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let lpState = 0;

    for (let i = 0; i < length; i++) {
      const rem = 1 - i / length;
      const sqrtRem = Math.sqrt(rem);
      const qrtRem = Math.sqrt(sqrtRem);
      // Fast exact rem^2.75 and rem^1.75 without expensive Math.pow in inner loop
      const decay = rem * rem * sqrtRem * qrtRem;
      const noise = Math.random() * 2 - 1;
      // Progressive HF air damping as reverb tail decays
      const alpha = 0.16 + 0.52 * rem * sqrtRem * qrtRem;
      lpState = lpState + alpha * (noise - lpState);
      out[i] = lpState * decay * 0.34;
    }

    // Subtle stereo early reflections
    earlyTapMs.forEach((ms, idx) => {
      const jitter = ch === 0 ? 0 : 2.3 * (idx + 1);
      const pos = Math.floor(((ms + jitter) / 1000) * sr);
      if (pos < length) {
        out[pos] += (idx % 2 === 0 ? 1 : -1) * (0.28 / (idx + 1));
      }
    });
  }
  return buffer;
}

function createSoftCeilingCurve(samples = 2048) {
  const curve = new Float32Array(samples);
  const knee = 0.85;
  const maxOut = 0.98;
  const headroom = maxOut - knee;
  for (let i = 0; i < samples; i++) {
    const x = (i / (samples - 1)) * 2 - 1;
    const ax = Math.abs(x);
    if (ax <= knee) {
      curve[i] = x;
    } else {
      const excess = (ax - knee) / headroom;
      curve[i] = Math.sign(x) * (knee + headroom * Math.tanh(excess));
    }
  }
  return curve;
}

const PENTATONIC_HZ = [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51];
// Warm F-major cradle pentatonic melody (lower, rounder octave for infant sleep)
const LULLABY_PHRASE_HZ = [
  349.23, 440.0, 523.25, 440.0,
  392.0, 440.0, 587.33, 523.25,
  440.0, 392.0, 349.23, 523.25,
  698.46, 587.33, 523.25, 440.0,
];

export function createSilentWavBytes(durationSec = 12, sampleRate = 8000) {
  const safeRate = Math.max(8000, Math.round(Number(sampleRate) || 8000));
  const wholeSec = Math.max(1, Math.round(Number(durationSec) || 12));
  const numSamples = wholeSec * safeRate;
  const dataSize = numSamples * 2; // 16-bit mono PCM
  const buffer = new Uint8Array(44 + dataSize);
  const view = new DataView(buffer.buffer);

  const writeAscii = (offset, text) => {
    for (let i = 0; i < text.length; i++) {
      buffer[offset + i] = text.charCodeAt(i);
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, safeRate, true);
  view.setUint32(28, safeRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  // Subsonic 1 Hz, 1-LSB (-93 dBFS) zero-DC carrier: physically inaudible on every
  // speaker/DAC (below 20 Hz and thermal noise floor), yet non-zero so Android Chrome's
  // AudioPowerMonitor holds AUDIOFOCUS_GAIN + Foreground Media Service overnight.
  const twoPiOverRate = (2 * Math.PI) / safeRate;
  for (let i = 0; i < numSamples; i++) {
    const sample = Math.round(Math.sin(i * twoPiOverRate)); // strictly -1, 0, or +1
    view.setInt16(44 + i * 2, sample, true);
  }

  return buffer;
}

export class SoundscapeEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.channels = {};
    this.levels = {};
    for (const id of ALL_CHANNEL_IDS) {
      this.levels[id] = 0;
    }
    this.studio = normalizeStudio(DEFAULT_STUDIO);
    this.masterVolume = 0.85;
    this.muted = false;
    this.paused = false;
    this.onStateChange = null;
    this.onExternalPause = null;
    this.suspendTimer = null;
    this.chimeEndAtMs = 0;
    this.keepAliveAudio = null;
    this.keepAliveUrl = null;
    this.keepAliveInternalOp = false;
    this.keepAliveHasPlayed = false;
    this.wasInterrupted = false;
    this.hasHardwareFade = false;
    this.scheduledFade = null;

    // Mastering nodes
    this.playbackGain = null;
    this.sessionFadeGain = null;
    this.sessionFadeLevel = 1;
    this.babySafeEnabled = false;
    this.babySafeFilter = null;
    this.babySafeGain = null;
    this.cryBoostGain = null;
    this.crySootheEnabled = false;
    this.crySootheActive = false;
    this.crySootheStream = null;
    this.crySootheAnalyser = null;
    this.crySootheInterval = null;
    this.crySootheHoldUntilMs = 0;
    this.onCrySootheChange = null;
    this.lastDriftEnabled = null;
    this.reverbSend = null;
    this.reverbReturn = null;
    this.sideGainPos = null;
    this.sideGainNeg = null;
    this.eqLow = null;
    this.eqMid = null;
    this.eqHigh = null;
    this.pulseGain = null;
    this.pulseLfo = null;
    this.pulseDepth = null;
    this.droneFilter = null;
    this.nightWarmth = false;

    // Psychoacoustic Noise Masking nodes
    this.maskGain = null;
    this.maskHP = null;
    this.maskLP = null;
    this.maskContour = null;
    this.adaptiveStream = null;
    this.adaptiveAnalyser = null;
    this.adaptiveInterval = null;
    this.adaptiveBoost = 1;

    // Binaural Beats nodes
    this.binauralGain = null;
    this.binauralRightOsc = null;
    this.binauralCarrierHz = 192;

    // Schedulers
    this.chimeTimer = null;
    this.lullabyTimer = null;
    this.lullabyStep = 0;
    this.thunderTimer = null;
    this.driftTimer = null;
    this.driftStartMs = Date.now();
    this.thunderSwellGain = null;
    this.thunderPanner = null;
    this.freqData = null;
  }

  isRunning() {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  isAudible() {
    return Boolean(this.ctx && this.ctx.state === 'running' && !this.paused && !this.muted);
  }

  hasActiveSound() {
    for (const id of ALL_CHANNEL_IDS) {
      if ((this.levels[id] || 0) > 0) return true;
    }
    return this.studio.maskMode !== 'off' || this.studio.binauralMode !== 'off';
  }

  #isOfflineContext(ctx = this.ctx) {
    return Boolean(ctx && typeof ctx.startRendering === 'function');
  }

  #needsResume(ctx = this.ctx) {
    return Boolean(ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted'));
  }

  #configureAudioSession() {
    try {
      const nav = globalThis.navigator;
      if (nav && nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore browsers without AudioSession API
    }
  }

  #ensureKeepAliveAudio() {
    if (this.keepAliveAudio) return this.keepAliveAudio;
    if (this.#isOfflineContext(this.ctx)) return null;

    const AudioCtor = (typeof window !== 'undefined' && window.Audio) || globalThis.Audio;
    const BlobCtor = (typeof window !== 'undefined' && window.Blob) || globalThis.Blob;
    const UrlApi = (typeof window !== 'undefined' && window.URL) || globalThis.URL;
    if (!AudioCtor || !BlobCtor || !UrlApi || typeof UrlApi.createObjectURL !== 'function') {
      return null;
    }

    try {
      const bytes = createSilentWavBytes(12, 8000);
      const blob = new BlobCtor([bytes], { type: 'audio/wav' });
      const url = UrlApi.createObjectURL(blob);
      const el = new AudioCtor(url);
      el.loop = true;
      el.preload = 'auto';
      el.muted = false;
      el.volume = 1;
      if ('playsInline' in el) el.playsInline = true;
      if (typeof el.setAttribute === 'function') {
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
      }
      if (typeof el.addEventListener === 'function') {
        el.addEventListener('playing', () => {
          this.keepAliveHasPlayed = true;
        });
        el.addEventListener('play', () => {
          if (!this.keepAliveInternalOp && !this.paused && !this.muted) {
            this.recoverIfNeeded();
          }
        });
        el.addEventListener('pause', () => {
          if (
            !this.keepAliveInternalOp &&
            this.keepAliveHasPlayed &&
            !this.paused &&
            this.ctx?.state !== 'interrupted'
          ) {
            if (typeof this.onExternalPause === 'function') {
              this.onExternalPause();
            } else {
              this.pause({ fadeSeconds: 0.14 });
            }
          }
        });
      }
      this.keepAliveUrl = url;
      this.keepAliveAudio = el;
      return el;
    } catch {
      return null;
    }
  }

  #startKeepAlive() {
    if (this.paused || this.muted || this.#isOfflineContext(this.ctx)) return;
    this.#configureAudioSession();
    const el = this.#ensureKeepAliveAudio();
    if (!el || typeof el.play !== 'function') return;
    if (el.paused === false) return;
    this.keepAliveInternalOp = true;
    try {
      const res = el.play();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Ignore autoplay or restricted media playback errors
    } finally {
      this.keepAliveInternalOp = false;
    }
  }

  #stopKeepAlive() {
    if (!this.keepAliveAudio) return;
    this.keepAliveInternalOp = true;
    try {
      if (typeof this.keepAliveAudio.pause === 'function') {
        this.keepAliveAudio.pause();
      }
    } catch {
      // Ignore pause errors
    } finally {
      this.keepAliveInternalOp = false;
    }
  }

  #releaseKeepAlive() {
    this.#stopKeepAlive();
    this.keepAliveHasPlayed = false;
    if (this.keepAliveAudio) {
      try {
        this.keepAliveAudio.src = '';
      } catch {
        // Ignore
      }
      this.keepAliveAudio = null;
    }
    if (this.keepAliveUrl) {
      const UrlApi = (typeof window !== 'undefined' && window.URL) || globalThis.URL;
      try {
        if (UrlApi && typeof UrlApi.revokeObjectURL === 'function') {
          UrlApi.revokeObjectURL(this.keepAliveUrl);
        }
      } catch {
        // Ignore
      }
      this.keepAliveUrl = null;
    }
  }

  recoverIfNeeded() {
    if (!this.ctx || this.paused || this.muted || !this.hasActiveSound()) {
      return false;
    }
    this.#configureAudioSession();
    if (this.#needsResume(this.ctx)) {
      this.ctx.resume().catch(() => {});
    }
    this.#startKeepAlive();
    return true;
  }

  #notifyStateChange() {
    if (typeof this.onStateChange === 'function') {
      this.onStateChange();
    }
  }

  #clearSuspendTimer() {
    if (this.suspendTimer !== null) {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
  }

  #scheduleSuspendAfter(delayMs) {
    this.#clearSuspendTimer();
    this.suspendTimer = setTimeout(() => {
      this.suspendTimer = null;
      if (this.paused && this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }, Math.max(0, delayMs));
  }

  #rampParam(param, target, timeConstant = 0.04, now = this.ctx?.currentTime ?? 0) {
    if (!param) return;
    if (typeof param.cancelAndHoldAtTime === 'function') {
      try {
        param.cancelAndHoldAtTime(now);
      } catch {
        param.cancelScheduledValues(now);
        param.setValueAtTime(param.value, now);
      }
    } else {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
    }
    param.setTargetAtTime(target, now, Math.max(0.008, timeConstant));
  }

  pause({ fadeSeconds = 0.12, suspendDelayMs = 220, keepChime = false } = {}) {
    this.paused = true;
    this.wasInterrupted = false;
    this.clearScheduledFade();
    this.#clearSuspendTimer();
    this.#stopKeepAlive();
    if (this.ctx && this.playbackGain) {
      const now = this.ctx.currentTime;
      this.#rampParam(this.playbackGain.gain, 0, Math.max(0.015, fadeSeconds / 4), now);
      const chimeRemainingMs = keepChime ? Math.max(0, this.chimeEndAtMs - Date.now()) : 0;
      this.#scheduleSuspendAfter(Math.max(suspendDelayMs, chimeRemainingMs));
    }
    this.#notifyStateChange();
  }

  resume({ fadeSeconds = 0.22, fromZero = false } = {}) {
    this.paused = false;
    this.wasInterrupted = false;
    this.#clearSuspendTimer();
    this.#configureAudioSession();
    if (this.ctx) {
      if (this.#needsResume(this.ctx)) {
        this.ctx.resume().catch(() => {});
      }
      if (!this.muted) {
        this.#startKeepAlive();
      }
      for (const id of ALL_CHANNEL_IDS) {
        this.#applyChannelGain(id, this.levels[id] || 0, 0.08);
      }
      this.#applyStudioToNodes(0.08, { syncDrift: false });
      if ((this.levels.lullaby || 0) > 0.01 && !this.lullabyTimer) {
        this.#scheduleLullabyLoop();
      }
      if (this.playbackGain) {
        const now = this.ctx.currentTime;
        if (fromZero) {
          this.playbackGain.gain.cancelScheduledValues(now);
          this.playbackGain.gain.setValueAtTime(0.001, now);
        }
        this.#rampParam(this.playbackGain.gain, 1, Math.max(0.02, fadeSeconds / 3), now);
      }
    }
    this.#notifyStateChange();
  }

  softStart(fadeSeconds = 3.6) {
    this.paused = false;
    this.wasInterrupted = false;
    this.#clearSuspendTimer();
    this.#configureAudioSession();
    const ctx = this.ensureContext();
    if (ctx) {
      for (const id of ALL_CHANNEL_IDS) {
        this.#applyChannelGain(id, this.levels[id] || 0, 0.08);
      }
      this.#applyStudioToNodes(0.08, { syncDrift: false });
      if ((this.levels.lullaby || 0) > 0.01 && !this.lullabyTimer) {
        this.#scheduleLullabyLoop();
      }
      if (this.playbackGain) {
        const now = ctx.currentTime;
        this.playbackGain.gain.cancelScheduledValues(now);
        this.playbackGain.gain.setValueAtTime(0.001, now);
        this.#rampParam(this.playbackGain.gain, 1, Math.max(0.05, fadeSeconds / 3), now);
      }
    }
    this.#notifyStateChange();
  }

  ensureContext({ allowWhilePaused = false } = {}) {
    if (!this.paused || allowWhilePaused) {
      this.#configureAudioSession();
    }
    if (this.ctx) {
      if (this.#needsResume(this.ctx) && (!this.paused || allowWhilePaused)) {
        this.ctx.resume().catch(() => {});
      }
      if (!this.paused && !this.muted) {
        this.#startKeepAlive();
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    // Prefer 'playback' latencyHint for power-efficient, glitch-free overnight Android/iOS playback
    let ctx;
    try {
      ctx = new AudioCtx({ latencyHint: 'playback' });
    } catch {
      ctx = new AudioCtx();
    }
    if (typeof ctx.addEventListener === 'function') {
      ctx.addEventListener('statechange', () => {
        if (ctx.state === 'interrupted' && !this.paused) {
          this.wasInterrupted = true;
        } else if (ctx.state === 'suspended' && this.wasInterrupted && !this.paused) {
          this.wasInterrupted = false;
          this.#configureAudioSession();
          ctx.resume().catch(() => {});
          if (!this.muted) this.#startKeepAlive();
        } else if (ctx.state === 'running') {
          this.wasInterrupted = false;
        }
        this.#notifyStateChange();
      });
    }
    if (this.#needsResume(ctx) && (!this.paused || allowWhilePaused)) {
      ctx.resume().catch(() => {});
    }

    // Output mastering chain: [EQ] -> [Fade] -> [Playback Gate] -> [Master Gain] -> [Limiter] -> [Soft Ceiling] -> [Analyser] -> Destination
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;
    this.freqData = new Uint8Array(analyser.frequencyBinCount);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 10;
    limiter.ratio.value = 14;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.14;

    const softCeiling = ctx.createWaveShaper();
    softCeiling.curve = createSoftCeilingCurve(2048);
    softCeiling.oversample = 'none';

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : this.masterVolume;

    const playbackGain = ctx.createGain();
    playbackGain.gain.value = this.paused ? 0 : 1;
    playbackGain.connect(masterGain);

    const sessionFadeGain = ctx.createGain();
    sessionFadeGain.gain.value = this.sessionFadeLevel;
    sessionFadeGain.connect(playbackGain);

    // Baby-Safe Audio Guard (warm high-cut + gentle output ceiling, transparent in Focus mode)
    const babySafeFilter = ctx.createBiquadFilter();
    babySafeFilter.type = 'lowpass';
    babySafeFilter.frequency.value = this.babySafeEnabled ? 3800 : 20000;
    babySafeFilter.Q.value = 0.6;

    const babySafeGain = ctx.createGain();
    babySafeGain.gain.value = this.babySafeEnabled ? 0.72 : 1;

    const cryBoostGain = ctx.createGain();
    cryBoostGain.gain.value = 1;

    babySafeFilter.connect(babySafeGain);
    babySafeGain.connect(cryBoostGain);
    cryBoostGain.connect(sessionFadeGain);

    masterGain.connect(limiter);
    limiter.connect(softCeiling);
    softCeiling.connect(analyser);
    analyser.connect(ctx.destination);

    // 3-Band Mastering EQ -> Speaker Focus Pulse -> Baby-Safe Guard -> Session Fade -> Master
    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 120;

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1100;
    eqMid.Q.value = 0.72;

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 5200;

    const pulseGain = ctx.createGain();
    pulseGain.gain.value = 1;

    const pulseLfo = ctx.createOscillator();
    pulseLfo.type = 'sine';
    pulseLfo.frequency.value = 10;

    const pulseDepth = ctx.createGain();
    pulseDepth.gain.value = 0;

    pulseLfo.connect(pulseDepth);
    pulseDepth.connect(pulseGain.gain);
    pulseLfo.start();

    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(pulseGain);
    pulseGain.connect(babySafeFilter);

    // Mid-Side (M/S) Stereo Width Matrix -> EQ
    const widthInput = ctx.createGain();
    const splitter = ctx.createChannelSplitter(2);
    const merger = ctx.createChannelMerger(2);

    const midSum = ctx.createGain();
    const sideSum = ctx.createGain();

    const lToMid = ctx.createGain();
    lToMid.gain.value = 0.5;
    const rToMid = ctx.createGain();
    rToMid.gain.value = 0.5;

    const lToSide = ctx.createGain();
    lToSide.gain.value = 0.5;
    const rToSide = ctx.createGain();
    rToSide.gain.value = -0.5;

    const sideGainPos = ctx.createGain();
    sideGainPos.gain.value = this.studio.width / 100;
    const sideGainNeg = ctx.createGain();
    sideGainNeg.gain.value = -(this.studio.width / 100);

    widthInput.connect(splitter);
    splitter.connect(lToMid, 0);
    splitter.connect(rToMid, 1);
    lToMid.connect(midSum);
    rToMid.connect(midSum);

    splitter.connect(lToSide, 0);
    splitter.connect(rToSide, 1);
    lToSide.connect(sideSum);
    rToSide.connect(sideSum);

    midSum.connect(merger, 0, 0);
    midSum.connect(merger, 0, 1);

    sideSum.connect(sideGainPos);
    sideGainPos.connect(merger, 0, 0);

    sideSum.connect(sideGainNeg);
    sideGainNeg.connect(merger, 0, 1);

    merger.connect(eqLow);

    // Acoustic Space (Convolution Reverb) Bus -> widthInput
    const dryBus = ctx.createGain();
    dryBus.connect(widthInput);

    const reverbSend = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = createRoomImpulseBuffer(ctx, 2.35);

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0;

    reverbSend.connect(convolver);
    convolver.connect(reverbReturn);
    reverbReturn.connect(widthInput);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.playbackGain = playbackGain;
    this.sessionFadeGain = sessionFadeGain;
    this.babySafeFilter = babySafeFilter;
    this.babySafeGain = babySafeGain;
    this.cryBoostGain = cryBoostGain;
    this.analyser = analyser;
    this.reverbSend = reverbSend;
    this.reverbReturn = reverbReturn;
    this.sideGainPos = sideGainPos;
    this.sideGainNeg = sideGainNeg;
    this.eqLow = eqLow;
    this.eqMid = eqMid;
    this.eqHigh = eqHigh;
    this.pulseGain = pulseGain;
    this.pulseLfo = pulseLfo;
    this.pulseDepth = pulseDepth;

    // Decorrelated, co-prime seamless stereo noise pools so mixed channels never phase-lock or loop-align
    const pinkA = createSeamlessStereoBuffer(ctx, 13, generatePinkRaw, 0.85);
    const pinkB = createSeamlessStereoBuffer(ctx, 17, generatePinkRaw, 0.95);
    const brownA = createSeamlessStereoBuffer(ctx, 11, generateBrownRaw, 0.95);
    const brownB = createSeamlessStereoBuffer(ctx, 19, generateBrownRaw, 1.05);
    const whiteA = createSeamlessStereoBuffer(ctx, 15, generateWhiteRaw, 0.9);

    // Focus soundscape channels (8)
    this.#initRain(ctx, dryBus, reverbSend, pinkA, pinkB);
    this.#initThunder(ctx, dryBus, reverbSend, brownA, brownB);
    this.#initWind(ctx, dryBus, reverbSend, pinkB, pinkA);
    this.#initWaves(ctx, dryBus, reverbSend, pinkA, brownB);
    this.#initBrown(ctx, dryBus, brownA);
    this.#initHearth(ctx, dryBus, reverbSend, pinkB, brownB);
    this.#initDrone(ctx, dryBus, reverbSend);
    this.#initChimes(ctx, dryBus, reverbSend);

    // Infant Sleep soundscape channels (8)
    this.#initWhite(ctx, dryBus, reverbSend, whiteA);
    this.#initPink(ctx, dryBus, reverbSend, pinkB);
    this.#initWomb(ctx, dryBus, reverbSend, brownB, pinkA);
    this.#initHeartbeat(ctx, dryBus, reverbSend);
    this.#initShush(ctx, dryBus, reverbSend);
    this.#initFan(ctx, dryBus, reverbSend, pinkA, brownA);
    this.#initCar(ctx, dryBus, reverbSend, brownA, pinkB, whiteA);
    this.#initLullaby(ctx, dryBus, reverbSend);

    this.#initNoiseMask(ctx, eqLow, pinkA, brownA);
    this.#initBinaural(ctx, sessionFadeGain);

    for (const id of ALL_CHANNEL_IDS) {
      this.#applyChannelGain(id, this.levels[id] || 0, 0.04);
    }
    this.#applyStudioToNodes(0.04, { syncDrift: false });
    this.lastDriftEnabled = Boolean(this.studio.drift);
    this.#syncDriftLoop({ applyStaticGains: false });

    this.#scheduleThunderLoop();
    this.#scheduleChimeLoop();
    if (this.levels.lullaby > 0.01) {
      this.#scheduleLullabyLoop();
    }
    if (!this.paused && !this.muted) {
      this.#startKeepAlive();
    }

    return ctx;
  }

  #initRain(ctx, dryBus, reverbSend, pinkBufA, pinkBufB) {
    // Layer 1: Wide rainfall wash
    const wash = ctx.createBufferSource();
    wash.buffer = pinkBufA;
    wash.loop = true;
    wash.playbackRate.value = 1.0;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 340;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3300;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 460;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);

    // Layer 2: Soft foliage/roof patter (independent pool + micro-detuned rate so never loop-aligned)
    const patter = ctx.createBufferSource();
    patter.buffer = pinkBufB;
    patter.loop = true;
    patter.playbackRate.value = 0.967;

    const patterBP = ctx.createBiquadFilter();
    patterBP.type = 'bandpass';
    patterBP.frequency.value = 1450;
    patterBP.Q.value = 0.65;

    const patterGain = ctx.createGain();
    patterGain.gain.value = 0.34;

    // Layer 3: Seamless stereo micro-droplets
    const drops = ctx.createBufferSource();
    drops.buffer = createDropletBuffer(ctx, 13);
    drops.loop = true;
    drops.playbackRate.value = 1.013;

    const dropFilter = ctx.createBiquadFilter();
    dropFilter.type = 'bandpass';
    dropFilter.frequency.value = 4100;
    dropFilter.Q.value = 0.7;

    const dropGain = ctx.createGain();
    dropGain.gain.value = 0.22;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.42;

    wash.connect(hp);
    hp.connect(lp);
    lp.connect(gain);

    patter.connect(patterBP);
    patterBP.connect(patterGain);
    patterGain.connect(gain);

    drops.connect(dropFilter);
    dropFilter.connect(dropGain);
    dropGain.connect(gain);

    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    wash.start(0, 0.7);
    patter.start(0, 6.4);
    drops.start(0, 2.1);
    lfo.start();
    this.channels.rain = { gain, maxGain: 0.46 };
  }

  #initThunder(ctx, dryBus, reverbSend, brownBufA, brownBufB) {
    const bedSrc = ctx.createBufferSource();
    bedSrc.buffer = brownBufA;
    bedSrc.loop = true;
    bedSrc.playbackRate.value = 0.981;

    const bedLP = ctx.createBiquadFilter();
    bedLP.type = 'lowpass';
    bedLP.frequency.value = 92;

    const bedGain = ctx.createGain();
    bedGain.gain.value = 0.2;

    const swellSrc = ctx.createBufferSource();
    swellSrc.buffer = brownBufB;
    swellSrc.loop = true;
    swellSrc.playbackRate.value = 1.019;

    const swellLP = ctx.createBiquadFilter();
    swellLP.type = 'lowpass';
    swellLP.frequency.value = 165;

    const swellGain = ctx.createGain();
    swellGain.gain.value = 0.06;
    this.thunderSwellGain = swellGain;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.75;

    bedSrc.connect(bedLP);
    bedLP.connect(bedGain);
    bedGain.connect(gain);

    swellSrc.connect(swellLP);
    swellLP.connect(swellGain);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = 0;
      swellGain.connect(panner);
      panner.connect(gain);
      this.thunderPanner = panner;
    } else {
      swellGain.connect(gain);
    }

    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    bedSrc.start(0, 1.3);
    swellSrc.start(0, 8.9);
    this.channels.thunder = { gain, maxGain: 0.65 };
  }

  #scheduleThunderLoop(minDelayMs = 6000) {
    if (this.thunderTimer) clearTimeout(this.thunderTimer);
    const delayMs = minDelayMs + Math.random() * 8500;
    this.thunderTimer = setTimeout(() => {
      let nextMinDelayMs = 6000;
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        !this.paused &&
        this.levels.thunder > 0.01 &&
        !this.muted
      ) {
        const now = this.ctx.currentTime;
        const peak = 0.42 + Math.random() * 0.48;
        const attack = 0.65 + Math.random() * 1.05;
        const midEcho = peak * (0.45 + Math.random() * 0.25);
        const decay = 3.1 + Math.random() * 2.6;
        const totalSwellSec = attack + 1.1 + decay;
        nextMinDelayMs = Math.ceil(totalSwellSec * 1000) + 2800;

        if (this.thunderPanner) {
          this.#rampParam(this.thunderPanner.pan, (Math.random() - 0.5) * 0.75, 0.4, now);
        }

        const g = this.thunderSwellGain.gain;
        if (typeof g.cancelAndHoldAtTime === 'function') {
          try {
            g.cancelAndHoldAtTime(now);
          } catch {
            g.cancelScheduledValues(now);
          }
        } else {
          g.cancelScheduledValues(now);
        }
        g.setValueAtTime(Math.max(0.055, g.value), now);
        g.linearRampToValueAtTime(peak, now + attack);
        g.linearRampToValueAtTime(midEcho, now + attack + 1.1);
        g.exponentialRampToValueAtTime(0.055, now + totalSwellSec);
      }
      this.#scheduleThunderLoop(nextMinDelayMs);
    }, delayMs);
  }

  #initWind(ctx, dryBus, reverbSend, pinkBufPrimary, pinkBufSecondary) {
    const gain = ctx.createGain();
    gain.gain.value = 0;

    // Dual stereo-panned resonant wind voices with distinct pools, offsets, & prime LFO rates
    const specs = [
      { buf: pinkBufPrimary, offset: 3.7, rate: 1.023, baseFreq: 420, q: 2.3, lfoA: 0.053, ampA: 170, lfoB: 0.097, ampB: 85, pan: -0.45 },
      { buf: pinkBufSecondary, offset: 9.2, rate: 0.953, baseFreq: 540, q: 2.6, lfoA: 0.067, ampA: 195, lfoB: 0.119, ampB: 90, pan: 0.45 },
    ];

    specs.forEach((s) => {
      const src = ctx.createBufferSource();
      src.buffer = s.buf;
      src.loop = true;
      src.playbackRate.value = s.rate;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = s.baseFreq;
      bp.Q.value = s.q;

      const lfo1 = ctx.createOscillator();
      lfo1.frequency.value = s.lfoA;
      const g1 = ctx.createGain();
      g1.gain.value = s.ampA;
      lfo1.connect(g1);
      g1.connect(bp.frequency);

      const lfo2 = ctx.createOscillator();
      lfo2.frequency.value = s.lfoB;
      const g2 = ctx.createGain();
      g2.gain.value = s.ampB;
      lfo2.connect(g2);
      g2.connect(bp.frequency);

      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 0.58;

      src.connect(bp);
      bp.connect(voiceGain);

      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = s.pan;
        voiceGain.connect(panner);
        panner.connect(gain);
      } else {
        voiceGain.connect(gain);
      }

      src.start(0, s.offset);
      lfo1.start();
      lfo2.start();
    });

    // Subtle pine-needle high air whisper
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = pinkBufPrimary;
    airSrc.loop = true;
    airSrc.playbackRate.value = 0.989;
    const airHP = ctx.createBiquadFilter();
    airHP.type = 'highpass';
    airHP.frequency.value = 2600;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.09;
    airSrc.connect(airHP);
    airHP.connect(airGain);
    airGain.connect(gain);
    airSrc.start(0, 14.1);

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.48;

    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);
    this.channels.wind = { gain, maxGain: 0.44 };
  }

  #initWaves(ctx, dryBus, reverbSend, pinkBuf, brownBuf) {
    // Phase 1: Deep rolling swell
    const bodySrc = ctx.createBufferSource();
    bodySrc.buffer = brownBuf;
    bodySrc.loop = true;
    bodySrc.playbackRate.value = 0.973;

    const surfSrc = ctx.createBufferSource();
    surfSrc.buffer = pinkBuf;
    surfSrc.loop = true;
    surfSrc.playbackRate.value = 1.031;

    const swellFilter = ctx.createBiquadFilter();
    swellFilter.type = 'lowpass';
    swellFilter.frequency.value = 640;

    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.62;
    const surfGain = ctx.createGain();
    surfGain.gain.value = 0.42;

    const swellEnv = ctx.createGain();
    swellEnv.gain.value = 0.56;

    // Phase 2: Receding shoreline foam hiss
    const foamSrc = ctx.createBufferSource();
    foamSrc.buffer = pinkBuf;
    foamSrc.loop = true;
    foamSrc.playbackRate.value = 0.941;

    const foamBP = ctx.createBiquadFilter();
    foamBP.type = 'bandpass';
    foamBP.frequency.value = 2400;
    foamBP.Q.value = 0.55;

    const foamEnv = ctx.createGain();
    foamEnv.gain.value = 0.14;

    const tideFreqHz = 0.108; // ~9.25s natural ocean cadence
    const tideLfo = ctx.createOscillator();
    tideLfo.frequency.value = tideFreqHz;

    const tideAmp = ctx.createGain();
    tideAmp.gain.value = 0.36;
    tideLfo.connect(tideAmp);
    tideAmp.connect(swellEnv.gain);

    const tideFilterMod = ctx.createGain();
    tideFilterMod.gain.value = 460;
    tideLfo.connect(tideFilterMod);
    tideFilterMod.connect(swellFilter.frequency);

    // Inverted gentle foam pull-back
    const foamMod = ctx.createGain();
    foamMod.gain.value = -0.11;
    tideLfo.connect(foamMod);
    foamMod.connect(foamEnv.gain);

    const gain = ctx.createGain();
    gain.gain.value = 0;

    bodySrc.connect(bodyGain);
    bodyGain.connect(swellFilter);
    surfSrc.connect(surfGain);
    surfGain.connect(swellFilter);
    swellFilter.connect(swellEnv);
    swellEnv.connect(gain);

    foamSrc.connect(foamBP);
    foamBP.connect(foamEnv);
    foamEnv.connect(gain);

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.35;

    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    bodySrc.start(0, 4.6);
    surfSrc.start(0, 11.3);
    foamSrc.start(0, 5.2);
    tideLfo.start();
    this.channels.waves = { gain, maxGain: 0.5 };
  }

  #initBrown(ctx, dryBus, brownBuf) {
    const src = ctx.createBufferSource();
    src.buffer = brownBuf;
    src.loop = true;
    src.playbackRate.value = 1.007;

    // Sub-sonic rumble guard so headphone drivers stay clean & tight
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 28;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 240;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(dryBus);

    src.start(0, 7.4);
    this.channels.brown = { gain, maxGain: 0.56 };
  }

  #initHearth(ctx, dryBus, reverbSend, pinkBuf, brownBuf) {
    // Layer 1: Seamless stereo wood crackle & ember ticks
    const crackleSrc = ctx.createBufferSource();
    crackleSrc.buffer = createCrackleBuffer(ctx, 17);
    crackleSrc.loop = true;
    crackleSrc.playbackRate.value = 0.991;

    const crackleBP = ctx.createBiquadFilter();
    crackleBP.type = 'bandpass';
    crackleBP.frequency.value = 2400;
    crackleBP.Q.value = 0.75;

    // Layer 2: Warm firebox rumble with subtle flicker
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = brownBuf;
    rumbleSrc.loop = true;
    rumbleSrc.playbackRate.value = 1.029;

    const rumbleLP = ctx.createBiquadFilter();
    rumbleLP.type = 'lowpass';
    rumbleLP.frequency.value = 125;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.34;

    // Layer 3: Gentle mid-warm flame flutter
    const flameSrc = ctx.createBufferSource();
    flameSrc.buffer = pinkBuf;
    flameSrc.loop = true;
    flameSrc.playbackRate.value = 1.037;

    const flameBP = ctx.createBiquadFilter();
    flameBP.type = 'bandpass';
    flameBP.frequency.value = 390;
    flameBP.Q.value = 1.2;

    const flameGain = ctx.createGain();
    flameGain.gain.value = 0.14;

    const flicker = ctx.createOscillator();
    flicker.frequency.value = 0.42;
    const flickerGain = ctx.createGain();
    flickerGain.gain.value = 0.05;
    flicker.connect(flickerGain);
    flickerGain.connect(flameGain.gain);

    const gain = ctx.createGain();
    gain.gain.value = 0;

    crackleSrc.connect(crackleBP);
    crackleBP.connect(gain);

    rumbleSrc.connect(rumbleLP);
    rumbleLP.connect(rumbleGain);
    rumbleGain.connect(gain);

    flameSrc.connect(flameBP);
    flameBP.connect(flameGain);
    flameGain.connect(gain);

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.36;

    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    crackleSrc.start(0, 3.3);
    rumbleSrc.start(0, 13.8);
    flameSrc.start(0, 11.8);
    flicker.start();
    this.channels.hearth = { gain, maxGain: 0.48 };
  }

  #initDrone(ctx, dryBus, reverbSend) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.nightWarmth ? 310 : 410;
    this.droneFilter = filter;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    // Warm A2 open fifth + gentle ninth stereo chorus pad
    const voices = [
      { freq: 110.0, type: 'sine', amp: 0.38, pan: -0.32 },
      { freq: 110.32, type: 'sine', amp: 0.32, pan: 0.32 },
      { freq: 164.81, type: 'triangle', amp: 0.16, pan: -0.18 },
      { freq: 220.38, type: 'sine', amp: 0.15, pan: 0.22 },
      { freq: 246.94, type: 'sine', amp: 0.06, pan: 0.0 },
    ];

    voices.forEach(({ freq, type, amp, pan }) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;

      const vGain = ctx.createGain();
      vGain.gain.value = amp;

      osc.connect(vGain);
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        vGain.connect(panner);
        panner.connect(filter);
      } else {
        vGain.connect(filter);
      }
      osc.start();
    });

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.068;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.85;

    filter.connect(gain);
    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);
    this.channels.drone = { gain, maxGain: 0.23 };
  }

  #initChimes(ctx, dryBus, reverbSend) {
    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.95;

    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);
    this.channels.chimes = { gain, maxGain: 0.33 };
  }

  #initWhite(ctx, dryBus, reverbSend, whiteBuf) {
    const src = ctx.createBufferSource();
    src.buffer = whiteBuf;
    src.loop = true;
    src.playbackRate.value = 1.003;

    // Silky broadband static: remove sub rumble & harsh ultra-high digital sibilance
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 55;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6200;
    lp.Q.value = 0.55;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.12;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    src.start(0, 1.7);
    this.channels.white = { gain, maxGain: 0.34 };
  }

  #initPink(ctx, dryBus, reverbSend, pinkBuf) {
    const src = ctx.createBufferSource();
    src.buffer = pinkBuf;
    src.loop = true;
    src.playbackRate.value = 0.977;

    // Warm 1/f nursery masking blanket
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 42;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3800;
    lp.Q.value = 0.55;

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowshelf';
    warmth.frequency.value = 220;
    warmth.gain.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.18;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(warmth);
    warmth.connect(gain);
    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    src.start(0, 2.9);
    this.channels.pink = { gain, maxGain: 0.46 };
  }

  #initWomb(ctx, dryBus, reverbSend, brownBuf, pinkBuf) {
    // Layer 1: Deep muffled placental blood-flow whoosh
    const deepSrc = ctx.createBufferSource();
    deepSrc.buffer = brownBuf;
    deepSrc.loop = true;
    deepSrc.playbackRate.value = 0.961;

    const deepHP = ctx.createBiquadFilter();
    deepHP.type = 'highpass';
    deepHP.frequency.value = 28;

    const deepLP = ctx.createBiquadFilter();
    deepLP.type = 'lowpass';
    deepLP.frequency.value = 155;
    deepLP.Q.value = 0.85;

    // Slow maternal breathing tilt on filter cutoff
    const breathLfo = ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = 0.18;
    const breathDepth = ctx.createGain();
    breathDepth.gain.value = 32;
    breathLfo.connect(breathDepth);
    breathDepth.connect(deepLP.frequency);

    // Subtle ~68 BPM vascular whoosh pulse
    const pulseEnv = ctx.createGain();
    pulseEnv.gain.value = 0.78;
    const pulseLfo = ctx.createOscillator();
    pulseLfo.type = 'sine';
    pulseLfo.frequency.value = 1.13;
    const pulseAmp = ctx.createGain();
    pulseAmp.gain.value = 0.14;
    pulseLfo.connect(pulseAmp);
    pulseAmp.connect(pulseEnv.gain);

    // Layer 2: Soft amniotic mid-low hush
    const hushSrc = ctx.createBufferSource();
    hushSrc.buffer = pinkBuf;
    hushSrc.loop = true;
    hushSrc.playbackRate.value = 0.947;

    const hushBP = ctx.createBiquadFilter();
    hushBP.type = 'bandpass';
    hushBP.frequency.value = 210;
    hushBP.Q.value = 0.8;

    const hushGain = ctx.createGain();
    hushGain.gain.value = 0.26;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.22;

    deepSrc.connect(deepHP);
    deepHP.connect(deepLP);
    deepLP.connect(pulseEnv);
    pulseEnv.connect(gain);

    hushSrc.connect(hushBP);
    hushBP.connect(hushGain);
    hushGain.connect(gain);

    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    deepSrc.start(0, 1.9);
    hushSrc.start(0, 3.4);
    breathLfo.start();
    pulseLfo.start();
    this.channels.womb = { gain, maxGain: 0.62 };
  }

  #initHeartbeat(ctx, dryBus, reverbSend) {
    // Pure sample-accurate looped ~68 BPM maternal lub-dub (zero JS timer jitter on lock screen)
    const src = ctx.createBufferSource();
    src.buffer = createHeartbeatBuffer(ctx);
    src.loop = true;
    src.playbackRate.value = 1.0;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 165;
    lp.Q.value = 0.7;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 26;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.28;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    src.start(0, 0.35);
    this.channels.heartbeat = { gain, maxGain: 0.68 };
  }

  #initShush(ctx, dryBus, reverbSend) {
    // Pure sample-accurate looped 8-breath parent "shhh..." cadence (immune to mobile timer throttling)
    const src = ctx.createBufferSource();
    src.buffer = createShushBuffer(ctx);
    src.loop = true;
    src.playbackRate.value = 1.0;

    // 3-formant human "shhh" vocal cavity shaping
    const mainFormant = ctx.createBiquadFilter();
    mainFormant.type = 'bandpass';
    mainFormant.frequency.value = 1650;
    mainFormant.Q.value = 1.15;
    const mainGain = ctx.createGain();
    mainGain.gain.value = 0.85;

    const airFormant = ctx.createBiquadFilter();
    airFormant.type = 'bandpass';
    airFormant.frequency.value = 2850;
    airFormant.Q.value = 0.95;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.42;

    const bodyFormant = ctx.createBiquadFilter();
    bodyFormant.type = 'bandpass';
    bodyFormant.frequency.value = 620;
    bodyFormant.Q.value = 0.9;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.38;

    const masterLP = ctx.createBiquadFilter();
    masterLP.type = 'lowpass';
    masterLP.frequency.value = 4200;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.32;

    src.connect(mainFormant);
    mainFormant.connect(mainGain);
    mainGain.connect(masterLP);

    src.connect(airFormant);
    airFormant.connect(airGain);
    airGain.connect(masterLP);

    src.connect(bodyFormant);
    bodyFormant.connect(bodyGain);
    bodyGain.connect(masterLP);

    masterLP.connect(gain);
    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    src.start(0, 0.65);
    this.channels.shush = { gain, maxGain: 0.56 };
  }

  #initFan(ctx, dryBus, reverbSend, pinkBuf, brownBuf) {
    // Layer 1: Steady bedroom box fan airflow
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = pinkBuf;
    airSrc.loop = true;
    airSrc.playbackRate.value = 0.983;

    const airHP = ctx.createBiquadFilter();
    airHP.type = 'highpass';
    airHP.frequency.value = 90;

    const airLP = ctx.createBiquadFilter();
    airLP.type = 'lowpass';
    airLP.frequency.value = 1350;
    airLP.Q.value = 0.6;

    const airEnv = ctx.createGain();
    airEnv.gain.value = 0.72;

    // Very subtle fan blade passing modulation so airflow feels alive, not static
    const bladeLfo = ctx.createOscillator();
    bladeLfo.type = 'sine';
    bladeLfo.frequency.value = 14.5;
    const bladeDepth = ctx.createGain();
    bladeDepth.gain.value = 0.025;
    bladeLfo.connect(bladeDepth);
    bladeDepth.connect(airEnv.gain);

    // Layer 2: Cozy motor cabinet hum
    const motorSrc = ctx.createBufferSource();
    motorSrc.buffer = brownBuf;
    motorSrc.loop = true;
    motorSrc.playbackRate.value = 0.991;

    const motorBP = ctx.createBiquadFilter();
    motorBP.type = 'bandpass';
    motorBP.frequency.value = 115;
    motorBP.Q.value = 1.1;

    const motorGain = ctx.createGain();
    motorGain.gain.value = 0.48;

    const humOsc = ctx.createOscillator();
    humOsc.type = 'sine';
    humOsc.frequency.value = 118;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.024;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.18;

    airSrc.connect(airHP);
    airHP.connect(airLP);
    airLP.connect(airEnv);
    airEnv.connect(gain);

    motorSrc.connect(motorBP);
    motorBP.connect(motorGain);
    motorGain.connect(gain);

    humOsc.connect(humGain);
    humGain.connect(gain);

    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    airSrc.start(0, 4.9);
    motorSrc.start(0, 3.8);
    bladeLfo.start();
    humOsc.start();
    this.channels.fan = { gain, maxGain: 0.52 };
  }

  #initCar(ctx, dryBus, reverbSend, brownBuf, pinkBuf, whiteBuf) {
    // Layer 1: Smooth night cabin engine & suspension rumble
    const cabinSrc = ctx.createBufferSource();
    cabinSrc.buffer = brownBuf;
    cabinSrc.loop = true;
    cabinSrc.playbackRate.value = 0.957;

    const cabinHP = ctx.createBiquadFilter();
    cabinHP.type = 'highpass';
    cabinHP.frequency.value = 30;

    const cabinLP = ctx.createBiquadFilter();
    cabinLP.type = 'lowpass';
    cabinLP.frequency.value = 145;
    cabinLP.Q.value = 0.8;

    const cabinGain = ctx.createGain();
    cabinGain.gain.value = 0.78;

    // Layer 2: Velvety tire-on-asphalt highway wash with gentle road sway
    const roadSrc = ctx.createBufferSource();
    roadSrc.buffer = pinkBuf;
    roadSrc.loop = true;
    roadSrc.playbackRate.value = 1.011;

    const roadBP = ctx.createBiquadFilter();
    roadBP.type = 'bandpass';
    roadBP.frequency.value = 420;
    roadBP.Q.value = 0.65;

    const roadGain = ctx.createGain();
    roadGain.gain.value = 0.36;

    const swayA = ctx.createOscillator();
    swayA.frequency.value = 0.13;
    const swayAGain = ctx.createGain();
    swayAGain.gain.value = 55;
    swayA.connect(swayAGain);
    swayAGain.connect(roadBP.frequency);

    const swayB = ctx.createOscillator();
    swayB.frequency.value = 0.071;
    const swayBGain = ctx.createGain();
    swayBGain.gain.value = 32;
    swayB.connect(swayBGain);
    swayBGain.connect(roadBP.frequency);

    // Layer 3: Subtle window air seal whisper
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = whiteBuf;
    airSrc.loop = true;
    airSrc.playbackRate.value = 0.971;

    const airBP = ctx.createBiquadFilter();
    airBP.type = 'bandpass';
    airBP.frequency.value = 1150;
    airBP.Q.value = 0.9;

    const airGain = ctx.createGain();
    airGain.gain.value = 0.055;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.15;

    cabinSrc.connect(cabinHP);
    cabinHP.connect(cabinLP);
    cabinLP.connect(cabinGain);
    cabinGain.connect(gain);

    roadSrc.connect(roadBP);
    roadBP.connect(roadGain);
    roadGain.connect(gain);

    airSrc.connect(airBP);
    airBP.connect(airGain);
    airGain.connect(gain);

    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);

    cabinSrc.start(0, 5.1);
    roadSrc.start(0, 8.2);
    airSrc.start(0, 7.3);
    swayA.start();
    swayB.start();
    this.channels.car = { gain, maxGain: 0.58 };
  }

  #initLullaby(ctx, dryBus, reverbSend) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    lp.Q.value = 0.6;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.88;

    lp.connect(gain);
    gain.connect(dryBus);
    gain.connect(sendGain);
    sendGain.connect(reverbSend);
    this.channels.lullaby = { gain, input: lp, maxGain: 0.30 };
  }

  #initNoiseMask(ctx, eqLow, pinkBuf, brownBuf) {
    const pinkSrc = ctx.createBufferSource();
    pinkSrc.buffer = pinkBuf;
    pinkSrc.loop = true;

    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = brownBuf;
    brownSrc.loop = true;

    const pinkG = ctx.createGain();
    pinkG.gain.value = 0.55;
    const brownG = ctx.createGain();
    brownG.gain.value = 0.45;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 110;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;

    const contour = ctx.createBiquadFilter();
    contour.type = 'peaking';
    contour.frequency.value = 900;
    contour.Q.value = 0.65;
    contour.gain.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    pinkSrc.connect(pinkG);
    pinkG.connect(hp);
    brownSrc.connect(brownG);
    brownG.connect(hp);
    hp.connect(lp);
    lp.connect(contour);
    contour.connect(gain);
    gain.connect(eqLow);

    pinkSrc.playbackRate.value = 0.959;
    brownSrc.playbackRate.value = 1.017;
    pinkSrc.start(0, 8.7);
    brownSrc.start(0, 6.9);

    this.maskHP = hp;
    this.maskLP = lp;
    this.maskContour = contour;
    this.maskGain = gain;
  }

  #initBinaural(ctx, masterGain) {
    // Pure phase-locked L/R stereo sine pair — bypasses reverb & width matrix
    const leftOsc = ctx.createOscillator();
    leftOsc.type = 'sine';
    leftOsc.frequency.value = this.binauralCarrierHz;

    const rightOsc = ctx.createOscillator();
    rightOsc.type = 'sine';
    rightOsc.frequency.value = this.binauralCarrierHz;

    const merger = ctx.createChannelMerger(2);
    const gain = ctx.createGain();
    gain.gain.value = 0;

    leftOsc.connect(merger, 0, 0);
    rightOsc.connect(merger, 0, 1);
    merger.connect(gain);
    gain.connect(masterGain);

    leftOsc.start();
    rightOsc.start();

    this.binauralRightOsc = rightOsc;
    this.binauralGain = gain;
  }

  #triggerAmbientChime() {
    if (!this.ctx || !this.channels.chimes) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const baseFreq = PENTATONIC_HZ[Math.floor(Math.random() * PENTATONIC_HZ.length)];
    const panVal = (Math.random() - 0.5) * 0.88;
    const velocity = 0.65 + Math.random() * 0.35;
    const dest = this.channels.chimes.gain;

    let target = dest;
    let panner = null;
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.value = panVal;
      panner.connect(dest);
      target = panner;
    }

    const partials = [
      { mult: 1.0, amp: 0.34 * velocity, decay: 3.8 + Math.random() * 1.4 },
      { mult: 2.003, amp: 0.1 * velocity, decay: 2.3 },
      { mult: 2.998, amp: 0.035 * velocity, decay: 1.4 },
    ];

    let remaining = partials.length;
    partials.forEach(({ mult, amp, decay }) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * mult, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(amp, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(g);
      g.connect(target);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
          remaining--;
          if (remaining === 0 && panner) panner.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      };
      osc.start(now);
      osc.stop(now + decay + 0.08);
    });
  }

  #scheduleChimeLoop() {
    if (this.chimeTimer) clearTimeout(this.chimeTimer);
    const delayMs = 2800 + Math.random() * 4600;
    this.chimeTimer = setTimeout(() => {
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        !this.paused &&
        this.levels.chimes > 0.01 &&
        !this.muted
      ) {
        this.#triggerAmbientChime();
      }
      this.#scheduleChimeLoop();
    }, delayMs);
  }

  #triggerLullabyNote() {
    if (!this.ctx || !this.channels.lullaby) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const idx = this.lullabyStep % LULLABY_PHRASE_HZ.length;
    this.lullabyStep++;
    const baseFreq = LULLABY_PHRASE_HZ[idx];
    const panVal = Math.sin(idx * 0.9) * 0.28;
    const velocity = 0.72 + Math.random() * 0.2;
    const dest = this.channels.lullaby.input || this.channels.lullaby.gain;

    let target = dest;
    let panner = null;
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.value = panVal;
      panner.connect(dest);
      target = panner;
    }

    // Felt-hammer celesta / warm cradle music box partials
    const partials = [
      { mult: 1.0, amp: 0.34 * velocity, decay: 3.4 },
      { mult: 2.0, amp: 0.075 * velocity, decay: 1.9 },
      { mult: 0.5, amp: 0.055 * velocity, decay: 2.6 },
    ];

    let remaining = partials.length;
    partials.forEach(({ mult, amp, decay }) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * mult, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(amp, now + 0.032);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(g);
      g.connect(target);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
          remaining--;
          if (remaining === 0 && panner) panner.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      };
      osc.start(now);
      osc.stop(now + decay + 0.08);
    });
  }

  #clearLullabyLoop() {
    if (this.lullabyTimer) {
      clearTimeout(this.lullabyTimer);
      this.lullabyTimer = null;
    }
  }

  #scheduleLullabyLoop() {
    this.#clearLullabyLoop();
    if ((this.levels.lullaby || 0) <= 0.01) return;
    const isPhraseEnd = this.lullabyStep > 0 && this.lullabyStep % 4 === 0;
    const delayMs = isPhraseEnd ? 2800 + Math.random() * 900 : 1450 + Math.random() * 550;
    this.lullabyTimer = setTimeout(() => {
      this.lullabyTimer = null;
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        !this.paused &&
        this.levels.lullaby > 0.01 &&
        !this.muted
      ) {
        this.#triggerLullabyNote();
      }
      if ((this.levels.lullaby || 0) > 0.01) {
        this.#scheduleLullabyLoop();
      }
    }, delayMs);
  }

  #getDriftMultiplier(id) {
    if (!this.studio.drift) return 1;
    const cfg = DRIFT_CONFIG[id];
    if (!cfg) return 1;
    const elapsedSec = (Date.now() - this.driftStartMs) / 1000;
    const wave = Math.sin((elapsedSec / cfg.periodSec) * Math.PI * 2 + cfg.phase);
    return 1 + wave * 0.18;
  }

  #syncDriftLoop({ applyStaticGains = true } = {}) {
    if (this.driftTimer) {
      clearInterval(this.driftTimer);
      this.driftTimer = null;
    }
    if (!this.studio.drift) {
      if (applyStaticGains) {
        for (const id of ALL_CHANNEL_IDS) {
          this.#applyChannelGain(id, this.levels[id] || 0, 0.45);
        }
      }
      return;
    }
    this.driftTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.paused || this.muted) return;
      for (const id of ALL_CHANNEL_IDS) {
        if ((this.levels[id] || 0) > 0) {
          this.#applyChannelGain(id, this.levels[id], 0.9);
        }
      }
    }, 400);
  }

  #applyChannelGain(id, normalizedLevel, rampSeconds = 0.14) {
    const ch = this.channels[id];
    if (!ch || !this.ctx) return;
    const now = this.ctx.currentTime;
    const driftMult = this.#getDriftMultiplier(id);
    const target = Math.pow(Math.max(0, Math.min(1, normalizedLevel)), 1.45) * ch.maxGain * driftMult;
    this.#rampParam(ch.gain.gain, target, rampSeconds / 3, now);
  }

  #applyStudioToNodes(ramp = 0.08, { syncDrift = true } = {}) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const s = this.studio;

    // 3-band EQ
    this.#rampParam(this.eqLow.gain, s.eqLow, ramp, now);
    this.#rampParam(this.eqMid.gain, s.eqMid, ramp, now);
    this.#rampParam(this.eqHigh.gain, s.eqHigh, ramp, now);

    // Acoustic Space (Convolution wet return)
    const wet = Math.pow(s.space / 100, 1.35) * 0.62;
    this.#rampParam(this.reverbReturn.gain, wet, ramp, now);

    // Mid-Side Stereo Width
    const w = s.width / 100;
    this.#rampParam(this.sideGainPos.gain, w, ramp, now);
    this.#rampParam(this.sideGainNeg.gain, -w, ramp, now);

    // Psychoacoustic Noise Masking
    if (s.maskMode === 'cabin') {
      this.#rampParam(this.maskHP.frequency, 32, ramp, now);
      this.#rampParam(this.maskLP.frequency, 360, ramp, now);
      this.#rampParam(this.maskContour.frequency, 95, ramp, now);
      this.#rampParam(this.maskContour.Q, 0.7, ramp, now);
      this.#rampParam(this.maskContour.gain, 3.0, ramp, now);
    } else {
      // Office & Adaptive share smooth speech-band psychoacoustic contour
      this.#rampParam(this.maskHP.frequency, 110, ramp, now);
      this.#rampParam(this.maskLP.frequency, 2400, ramp, now);
      this.#rampParam(this.maskContour.frequency, 900, ramp, now);
      this.#rampParam(this.maskContour.Q, 0.65, ramp, now);
      this.#rampParam(this.maskContour.gain, 3.2, ramp, now);
    }

    const boost = s.maskMode === 'adaptive' ? this.adaptiveBoost : 1;
    const maskTarget =
      s.maskMode === 'off' ? 0 : Math.pow(s.maskLevel / 100, 1.4) * 0.34 * boost;
    this.#rampParam(this.maskGain.gain, maskTarget, s.maskMode === 'adaptive' ? 0.35 : ramp, now);

    // Pure Binaural Focus Beats
    const bMode = BINAURAL_MODES.find((m) => m.id === s.binauralMode) || BINAURAL_MODES[0];
    this.#rampParam(this.binauralRightOsc.frequency, this.binauralCarrierHz + bMode.hz, 0.05, now);
    const binauralTarget =
      bMode.hz === 0 ? 0 : Math.pow(s.binauralLevel / 100, 1.5) * 0.095;
    this.#rampParam(this.binauralGain.gain, binauralTarget, ramp, now);

    // Speaker-friendly rhythmic Focus Pulse (subtle AM entrainment)
    const pMode = PULSE_MODES.find((m) => m.id === s.pulseMode) || PULSE_MODES[0];
    if (pMode.hz > 0) {
      this.#rampParam(this.pulseLfo.frequency, pMode.hz, 0.05, now);
      this.#rampParam(this.pulseGain.gain, 0.935, ramp, now);
      this.#rampParam(this.pulseDepth.gain, 0.065, ramp, now);
    } else {
      this.#rampParam(this.pulseGain.gain, 1, ramp, now);
      this.#rampParam(this.pulseDepth.gain, 0, ramp, now);
    }

    if (syncDrift && this.lastDriftEnabled !== Boolean(s.drift)) {
      this.lastDriftEnabled = Boolean(s.drift);
      this.#syncDriftLoop();
    }
  }

  setSessionFade(level, rampSeconds = 0.6) {
    this.hasHardwareFade = false;
    this.scheduledFade = null;
    this.sessionFadeLevel = Math.max(0, Math.min(1, Number(level)));
    if (!this.ctx || !this.sessionFadeGain) return;
    const now = this.ctx.currentTime;
    this.#rampParam(this.sessionFadeGain.gain, this.sessionFadeLevel, Math.max(0.03, rampSeconds / 3), now);
  }

  scheduleSleepFade({ remainingMs, fadeWindowMs = 0 } = {}) {
    if (!this.ctx || !this.sessionFadeGain) return false;
    const remSec = Math.max(0, Number(remainingMs) / 1000);
    if (!Number.isFinite(remSec) || remSec <= 0) {
      this.setSessionFade(0, 0.15);
      return true;
    }

    const fadeSec = Math.max(0, Math.min(remSec, Number(fadeWindowMs) / 1000));
    const now = this.ctx.currentTime;
    const endSec = now + remSec;
    const fadeStartSec = Math.max(now, endSec - fadeSec);
    const param = this.sessionFadeGain.gain;

    if (typeof param.cancelAndHoldAtTime === 'function') {
      try {
        param.cancelAndHoldAtTime(now);
      } catch {
        param.cancelScheduledValues(now);
        param.setValueAtTime(param.value, now);
      }
    } else {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
    }

    if (fadeSec > 0.05) {
      const alreadyInFade = fadeStartSec <= now + 0.02;
      const startVal = alreadyInFade
        ? 0.5 * (1 + Math.cos(Math.PI * Math.max(0, Math.min(1, 1 - remSec / fadeSec))))
        : 1;
      if (!alreadyInFade) {
        param.setValueAtTime(1, now);
        param.setValueAtTime(1, fadeStartSec);
      } else {
        param.setValueAtTime(startVal, now);
      }

      const steps = 16;
      const spanSec = endSec - fadeStartSec;
      for (let i = 1; i <= steps; i++) {
        const frac = i / steps;
        const tAt = fadeStartSec + spanSec * frac;
        const val = i === steps ? 0 : startVal * 0.5 * (1 + Math.cos(Math.PI * frac));
        param.linearRampToValueAtTime(val, tAt);
      }
    } else {
      const clickFreeStart = Math.max(now, endSec - 0.12);
      param.setValueAtTime(1, now);
      if (clickFreeStart > now + 0.01) {
        param.setValueAtTime(1, clickFreeStart);
      }
      param.linearRampToValueAtTime(0, endSec);
    }

    this.hasHardwareFade = true;
    this.scheduledFade = {
      endsAtMs: Date.now() + remSec * 1000,
      fadeWindowMs: fadeSec * 1000,
    };
    return true;
  }

  clearScheduledFade({ restoreUnity = false, rampSeconds = 0.25 } = {}) {
    this.hasHardwareFade = false;
    this.scheduledFade = null;
    if (!this.ctx || !this.sessionFadeGain) {
      if (restoreUnity) this.sessionFadeLevel = 1;
      return;
    }
    const now = this.ctx.currentTime;
    const param = this.sessionFadeGain.gain;
    if (typeof param.cancelAndHoldAtTime === 'function') {
      try {
        param.cancelAndHoldAtTime(now);
      } catch {
        param.cancelScheduledValues(now);
        param.setValueAtTime(param.value, now);
      }
    } else {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
    }
    if (restoreUnity) {
      this.sessionFadeLevel = 1;
      this.#rampParam(param, 1, Math.max(0.03, rampSeconds / 3), now);
    }
  }

  setBabySafeMode(enabled) {
    this.babySafeEnabled = Boolean(enabled);
    if (!this.ctx || !this.babySafeFilter || !this.babySafeGain) return;
    const now = this.ctx.currentTime;
    this.#rampParam(this.babySafeFilter.frequency, this.babySafeEnabled ? 3800 : 20000, 0.12, now);
    this.#rampParam(this.babySafeGain.gain, this.babySafeEnabled ? 0.72 : 1, 0.12, now);
  }

  async enableCrySoothe() {
    this.stopCrySoothe();
    this.stopAdaptiveMask();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { ok: false, reason: 'Microphone API unavailable in this browser' };
    }
    try {
      const ctx = this.ensureContext();
      if (!ctx) return { ok: false, reason: 'AudioContext unavailable' };

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const micSource = ctx.createMediaStreamSource(stream);
      const meter = ctx.createAnalyser();
      meter.fftSize = 512;
      // Isolated local RMS meter: NEVER routed to speakers, NEVER recorded
      micSource.connect(meter);

      const timeBuf = new Float32Array(meter.fftSize);
      this.crySootheStream = stream;
      this.crySootheAnalyser = meter;
      this.crySootheEnabled = true;
      this.crySootheActive = false;
      this.crySootheHoldUntilMs = 0;

      this.crySootheInterval = setInterval(() => {
        if (!this.crySootheAnalyser || !this.crySootheEnabled || this.paused) return;
        this.crySootheAnalyser.getFloatTimeDomainData(timeBuf);
        let sumSq = 0;
        for (let i = 0; i < timeBuf.length; i++) {
          sumSq += timeBuf[i] * timeBuf[i];
        }
        const rms = Math.sqrt(sumSq / timeBuf.length);
        const nowMs = Date.now();
        if (rms > 0.045) {
          this.crySootheHoldUntilMs = nowMs + 35000;
        }
        const shouldBoost = nowMs < this.crySootheHoldUntilMs;
        if (shouldBoost !== this.crySootheActive) {
          this.crySootheActive = shouldBoost;
          if (this.ctx && this.cryBoostGain) {
            this.#rampParam(
              this.cryBoostGain.gain,
              shouldBoost ? 1.28 : 1.0,
              shouldBoost ? 0.65 : 3.2,
              this.ctx.currentTime
            );
          }
          if (typeof this.onCrySootheChange === 'function') {
            this.onCrySootheChange(shouldBoost);
          }
        }
      }, 300);

      return { ok: true };
    } catch {
      return { ok: false, reason: 'Microphone permission denied' };
    }
  }

  stopCrySoothe() {
    if (this.crySootheInterval) {
      clearInterval(this.crySootheInterval);
      this.crySootheInterval = null;
    }
    if (this.crySootheStream) {
      this.crySootheStream.getTracks().forEach((track) => track.stop());
      this.crySootheStream = null;
    }
    this.crySootheAnalyser = null;
    this.crySootheEnabled = false;
    const wasActive = this.crySootheActive;
    this.crySootheActive = false;
    this.crySootheHoldUntilMs = 0;
    if (this.ctx && this.cryBoostGain) {
      this.#rampParam(this.cryBoostGain.gain, 1.0, 0.35, this.ctx.currentTime);
    }
    if (wasActive && typeof this.onCrySootheChange === 'function') {
      this.onCrySootheChange(false);
    }
  }

  setCircadianNight(isNight) {
    this.nightWarmth = Boolean(isNight);
    if (!this.ctx || !this.droneFilter) return;
    const now = this.ctx.currentTime;
    this.#rampParam(this.droneFilter.frequency, this.nightWarmth ? 310 : 410, 0.8, now);
  }

  playBreathCue(phaseKey) {
    if (this.muted || this.paused || (phaseKey !== 'inhale' && phaseKey !== 'exhale')) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const startHz = phaseKey === 'inhale' ? 246.94 : 329.63;
    const endHz = phaseKey === 'inhale' ? 329.63 : 220.0;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + 0.9);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.055, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);

    osc.connect(g);
    g.connect(this.playbackGain || this.masterGain);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
    };
    osc.start(now);
    osc.stop(now + 1.1);
  }

  async enableAdaptiveMask() {
    this.stopAdaptiveMask();
    this.stopCrySoothe();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { ok: false, reason: 'Microphone API unavailable in this browser' };
    }
    try {
      const ctx = this.ensureContext();
      if (!ctx) return { ok: false, reason: 'AudioContext unavailable' };

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const micSource = ctx.createMediaStreamSource(stream);
      const meter = ctx.createAnalyser();
      meter.fftSize = 512;
      // Isolated meter: NEVER connected to speakers (zero feedback, zero recording)
      micSource.connect(meter);

      const timeBuf = new Float32Array(meter.fftSize);
      this.adaptiveStream = stream;
      this.adaptiveAnalyser = meter;

      this.adaptiveInterval = setInterval(() => {
        if (!this.adaptiveAnalyser || this.studio.maskMode !== 'adaptive' || this.paused) return;
        this.adaptiveAnalyser.getFloatTimeDomainData(timeBuf);
        let sumSq = 0;
        for (let i = 0; i < timeBuf.length; i++) {
          sumSq += timeBuf[i] * timeBuf[i];
        }
        const rms = Math.sqrt(sumSq / timeBuf.length);
        // Smooth ambient scaling: quiet room (~0.005) -> 0.55x, noisy room (~0.08+) -> 1.4x
        const normalized = Math.min(1, Math.max(0, (rms - 0.004) / 0.07));
        this.adaptiveBoost = 0.55 + normalized * 0.85;
        this.#applyStudioToNodes(0.35, { syncDrift: false });
      }, 280);

      return { ok: true };
    } catch {
      return { ok: false, reason: 'Microphone permission denied' };
    }
  }

  stopAdaptiveMask() {
    if (this.adaptiveInterval) {
      clearInterval(this.adaptiveInterval);
      this.adaptiveInterval = null;
    }
    if (this.adaptiveStream) {
      this.adaptiveStream.getTracks().forEach((track) => track.stop());
      this.adaptiveStream = null;
    }
    this.adaptiveAnalyser = null;
    this.adaptiveBoost = 1;
  }

  setStudio(partial, { startAudio = false } = {}) {
    this.studio = normalizeStudio({ ...this.studio, ...partial });
    if (this.studio.maskMode !== 'adaptive') {
      this.stopAdaptiveMask();
    }
    const needsContext =
      startAudio ||
      (this.studio.maskMode !== 'off' && this.studio.maskLevel > 0) ||
      (this.studio.binauralMode !== 'off' && this.studio.binauralLevel > 0);
    if (startAudio && this.paused) {
      this.resume();
    }
    const createdNow = needsContext && !this.paused && !this.ctx;
    if ((createdNow || startAudio) && !this.paused) {
      this.ensureContext();
    }
    if (!createdNow) {
      this.#applyStudioToNodes();
    }
  }

  getSpectrumBars(barCount = 24) {
    const out = new Array(barCount).fill(0);
    if (!this.analyser || !this.freqData || !this.isRunning() || this.paused || this.muted) {
      return out;
    }
    this.analyser.getByteFrequencyData(this.freqData);
    const maxBin = this.freqData.length - 1;
    for (let i = 0; i < barCount; i++) {
      // Logarithmic perceptual frequency mapping
      const start = Math.floor(Math.pow(maxBin, i / barCount));
      const end = Math.max(start + 1, Math.floor(Math.pow(maxBin, (i + 1) / barCount)));
      let sum = 0;
      let n = 0;
      for (let b = Math.min(start, maxBin); b <= Math.min(end, maxBin); b++) {
        sum += this.freqData[b];
        n++;
      }
      out[i] = n > 0 ? sum / (n * 255) : 0;
    }
    return out;
  }

  setLevel(id, normalizedLevel, { triggerImmediateChime = false } = {}) {
    const clamped = Math.max(0, Math.min(1, normalizedLevel));
    const prev = this.levels[id] || 0;
    this.levels[id] = clamped;
    const createdNow = clamped > 0 && !this.paused && !this.ctx;
    if (clamped > 0 && !this.paused) {
      this.ensureContext();
    }
    if (!createdNow) {
      this.#applyChannelGain(id, clamped);
    }

    if (id === 'chimes' && triggerImmediateChime && prev === 0 && clamped > 0 && !this.muted && !this.paused) {
      setTimeout(() => {
        if (this.levels.chimes > 0 && !this.muted && !this.paused) {
          this.#triggerAmbientChime();
        }
      }, 80);
    }
    if (id === 'lullaby') {
      if (clamped > 0.01 && this.ctx) {
        if (!this.lullabyTimer) this.#scheduleLullabyLoop();
        if (triggerImmediateChime && prev === 0 && !this.muted && !this.paused) {
          setTimeout(() => {
            if (this.levels.lullaby > 0 && !this.muted && !this.paused) {
              this.#triggerLullabyNote();
            }
          }, 80);
        }
      } else if (clamped <= 0.01) {
        this.#clearLullabyLoop();
      }
    }
  }

  dispose() {
    if (this.thunderTimer) {
      clearTimeout(this.thunderTimer);
      this.thunderTimer = null;
    }
    if (this.chimeTimer) {
      clearTimeout(this.chimeTimer);
      this.chimeTimer = null;
    }
    this.#clearLullabyLoop();
    if (this.driftTimer) {
      clearInterval(this.driftTimer);
      this.driftTimer = null;
    }
    this.clearScheduledFade();
    this.#clearSuspendTimer();
    this.#releaseKeepAlive();
    this.stopAdaptiveMask();
    this.stopCrySoothe();
  }

  setMasterVolume(normalizedLevel) {
    this.masterVolume = Math.max(0, Math.min(1, normalizedLevel));
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.#rampParam(this.masterGain.gain, this.masterVolume, 0.04, now);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.#stopKeepAlive();
    } else if (!this.paused && this.ctx && this.hasActiveSound()) {
      this.#startKeepAlive();
    }
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.#rampParam(this.masterGain.gain, this.muted ? 0 : this.masterVolume, 0.05, now);
  }

  playCompletionSound(style = 'bowl') {
    if (style === 'off' || this.muted) return;
    const ctx = this.ensureContext({ allowWhilePaused: true });
    if (!ctx) return;

    const now = ctx.currentTime;
    const durationMs = style === 'bell' ? 2900 : 3600;
    this.chimeEndAtMs = Math.max(this.chimeEndAtMs, Date.now() + durationMs);
    if (this.paused) {
      this.#scheduleSuspendAfter(durationMs);
    }

    if (style === 'bell') {
      const notes = [
        { freq: 523.25, delay: 0, decay: 1.8 },
        { freq: 783.99, delay: 0.24, decay: 2.5 },
      ];
      notes.forEach(({ freq, delay, decay }) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + delay);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + delay);
        g.gain.exponentialRampToValueAtTime(0.24, now + delay + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + delay + decay);

        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now + delay);
        osc.stop(now + delay + decay + 0.06);
      });
      return;
    }

    const partials = [
      { freq: 528, amp: 0.22, decay: 3.4 },
      { freq: 530.4, amp: 0.12, decay: 3.0 },
      { freq: 792, amp: 0.08, decay: 2.3 },
      { freq: 1056, amp: 0.035, decay: 1.6 },
    ];

    partials.forEach(({ freq, amp, decay }) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + decay + 0.06);
    });
  }
}
