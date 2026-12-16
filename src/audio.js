import { BINAURAL_MODES, CHANNEL_IDS, DEFAULT_STUDIO, PULSE_MODES, normalizeStudio } from './mix.js';

const DRIFT_CONFIG = {
  rain: { periodSec: 53, phase: 0.2 },
  thunder: { periodSec: 71, phase: 1.4 },
  wind: { periodSec: 47, phase: 2.5 },
  waves: { periodSec: 67, phase: 0.9 },
  brown: { periodSec: 83, phase: 3.7 },
  hearth: { periodSec: 41, phase: 4.8 },
  drone: { periodSec: 61, phase: 1.9 },
  chimes: { periodSec: 79, phase: 5.4 },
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
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.018 * white) / 1.018;
    out[i] = last * 2.85;
  }
  return out;
}

function createSeamlessStereoBuffer(ctx, seconds, generator) {
  const fadeSamples = Math.floor(ctx.sampleRate * 0.65);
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

function createDropletBuffer(ctx, seconds = 11) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let env = 0;
    let phase = 0;
    let freq = 3200;
    for (let i = 0; i < length; i++) {
      if (Math.random() < 0.0011) {
        env = 0.14 + Math.random() * 0.3;
        freq = 2400 + Math.random() * 3400;
      }
      if (env > 0.0008) {
        phase += (2 * Math.PI * freq) / ctx.sampleRate;
        const ping = Math.sin(phase) * 0.35 + (Math.random() * 2 - 1) * 0.65;
        out[i] = ping * env;
        env *= 0.945;
      } else {
        out[i] = 0;
      }
    }
  }
  return buffer;
}

function createCrackleBuffer(ctx, seconds = 13) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let snapEnv = 0;
    let tickEnv = 0;
    for (let i = 0; i < length; i++) {
      if (Math.random() < 0.00038) {
        snapEnv = 0.3 + Math.random() * 0.65;
      }
      if (Math.random() < 0.0009) {
        tickEnv = 0.12 + Math.random() * 0.28;
      }
      const snap = snapEnv > 0.001 ? (Math.random() * 2 - 1) * snapEnv : 0;
      const tick = tickEnv > 0.001 ? (Math.random() * 2 - 1) * tickEnv : 0;
      out[i] = snap + tick * 0.55;
      snapEnv *= 0.964;
      tickEnv *= 0.915;
    }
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
      const progress = i / length;
      const decay = Math.pow(1 - progress, 2.75);
      const noise = Math.random() * 2 - 1;
      // Progressive HF air damping as reverb tail decays
      const alpha = 0.16 + 0.52 * Math.pow(1 - progress, 1.8);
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

const PENTATONIC_HZ = [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51];

export class SoundscapeEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.channels = {};
    this.levels = {};
    for (const id of CHANNEL_IDS) {
      this.levels[id] = 0;
    }
    this.studio = normalizeStudio(DEFAULT_STUDIO);
    this.masterVolume = 0.85;
    this.muted = false;

    // Mastering nodes
    this.sessionFadeGain = null;
    this.sessionFadeLevel = 1;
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

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();

    // Output mastering chain: [EQ] -> [Master Gain] -> [Soft Limiter] -> [Analyser] -> Destination
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;
    this.freqData = new Uint8Array(analyser.frequencyBinCount);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 16;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.16;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : this.masterVolume;

    const sessionFadeGain = ctx.createGain();
    sessionFadeGain.gain.value = this.sessionFadeLevel;
    sessionFadeGain.connect(masterGain);

    masterGain.connect(limiter);
    limiter.connect(analyser);
    analyser.connect(ctx.destination);

    // 3-Band Mastering EQ -> Speaker Focus Pulse -> Session Fade -> Master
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
    pulseGain.connect(sessionFadeGain);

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
    this.sessionFadeGain = sessionFadeGain;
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

    // Seamless prime-length stereo noise pools
    const pink11 = createSeamlessStereoBuffer(ctx, 11, generatePinkRaw);
    const brown13 = createSeamlessStereoBuffer(ctx, 13, generateBrownRaw);

    this.#initRain(ctx, dryBus, reverbSend, pink11);
    this.#initThunder(ctx, dryBus, reverbSend, brown13);
    this.#initWind(ctx, dryBus, reverbSend, pink11);
    this.#initWaves(ctx, dryBus, reverbSend, pink11, brown13);
    this.#initBrown(ctx, dryBus, brown13);
    this.#initHearth(ctx, dryBus, reverbSend, pink11, brown13);
    this.#initDrone(ctx, dryBus, reverbSend);
    this.#initChimes(ctx, dryBus, reverbSend);
    this.#initNoiseMask(ctx, eqLow, pink11, brown13);
    this.#initBinaural(ctx, sessionFadeGain);

    for (const id of CHANNEL_IDS) {
      this.#applyChannelGain(id, this.levels[id] || 0, 0.04);
    }
    this.#applyStudioToNodes(0.04);

    this.#scheduleThunderLoop();
    this.#scheduleChimeLoop();
    this.#syncDriftLoop();

    return ctx;
  }

  #initRain(ctx, dryBus, reverbSend, pinkBuf) {
    // Layer 1: Wide rainfall wash
    const wash = ctx.createBufferSource();
    wash.buffer = pinkBuf;
    wash.loop = true;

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

    // Layer 2: Soft foliage/roof patter (offset start so decorrelated from wash)
    const patter = ctx.createBufferSource();
    patter.buffer = pinkBuf;
    patter.loop = true;

    const patterBP = ctx.createBiquadFilter();
    patterBP.type = 'bandpass';
    patterBP.frequency.value = 1450;
    patterBP.Q.value = 0.65;

    const patterGain = ctx.createGain();
    patterGain.gain.value = 0.34;

    // Layer 3: Stereo micro-droplets
    const drops = ctx.createBufferSource();
    drops.buffer = createDropletBuffer(ctx, 11);
    drops.loop = true;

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

    wash.start(0, 0);
    patter.start(0, 4.3);
    drops.start();
    lfo.start();
    this.channels.rain = { gain, maxGain: 0.46 };
  }

  #initThunder(ctx, dryBus, reverbSend, brownBuf) {
    const bedSrc = ctx.createBufferSource();
    bedSrc.buffer = brownBuf;
    bedSrc.loop = true;

    const bedLP = ctx.createBiquadFilter();
    bedLP.type = 'lowpass';
    bedLP.frequency.value = 92;

    const bedGain = ctx.createGain();
    bedGain.gain.value = 0.2;

    const swellSrc = ctx.createBufferSource();
    swellSrc.buffer = brownBuf;
    swellSrc.loop = true;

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

    bedSrc.start(0, 0);
    swellSrc.start(0, 5.7);
    this.channels.thunder = { gain, maxGain: 0.65 };
  }

  #scheduleThunderLoop() {
    if (this.thunderTimer) clearTimeout(this.thunderTimer);
    const delayMs = 6000 + Math.random() * 8500;
    this.thunderTimer = setTimeout(() => {
      if (this.ctx && this.ctx.state === 'running' && this.levels.thunder > 0.01 && !this.muted) {
        const now = this.ctx.currentTime;
        const peak = 0.42 + Math.random() * 0.48;
        const attack = 0.65 + Math.random() * 1.05;
        const midEcho = peak * (0.45 + Math.random() * 0.25);
        const decay = 3.1 + Math.random() * 2.6;

        if (this.thunderPanner) {
          this.thunderPanner.pan.setTargetAtTime((Math.random() - 0.5) * 0.75, now, 0.4);
        }

        const g = this.thunderSwellGain.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.05, g.value), now);
        g.linearRampToValueAtTime(peak, now + attack);
        g.linearRampToValueAtTime(midEcho, now + attack + 1.1);
        g.exponentialRampToValueAtTime(0.055, now + attack + 1.1 + decay);
      }
      this.#scheduleThunderLoop();
    }, delayMs);
  }

  #initWind(ctx, dryBus, reverbSend, pinkBuf) {
    const gain = ctx.createGain();
    gain.gain.value = 0;

    // Dual stereo-panned resonant wind voices with prime LFO rates
    const specs = [
      { offset: 0, baseFreq: 420, q: 2.3, lfoA: 0.053, ampA: 170, lfoB: 0.097, ampB: 85, pan: -0.45 },
      { offset: 5.1, baseFreq: 540, q: 2.6, lfoA: 0.067, ampA: 195, lfoB: 0.119, ampB: 90, pan: 0.45 },
    ];

    specs.forEach((s) => {
      const src = ctx.createBufferSource();
      src.buffer = pinkBuf;
      src.loop = true;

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
    airSrc.buffer = pinkBuf;
    airSrc.loop = true;
    const airHP = ctx.createBiquadFilter();
    airHP.type = 'highpass';
    airHP.frequency.value = 2600;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.09;
    airSrc.connect(airHP);
    airHP.connect(airGain);
    airGain.connect(gain);
    airSrc.start(0, 2.4);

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

    const surfSrc = ctx.createBufferSource();
    surfSrc.buffer = pinkBuf;
    surfSrc.loop = true;

    const swellFilter = ctx.createBiquadFilter();
    swellFilter.type = 'lowpass';
    swellFilter.frequency.value = 640;

    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.62;
    const surfGain = ctx.createGain();
    surfGain.gain.value = 0.42;

    const swellEnv = ctx.createGain();
    swellEnv.gain.value = 0.56;

    // Phase 2: Receding shoreline foam hiss (phase-delayed by 0.22 cycle)
    const foamSrc = ctx.createBufferSource();
    foamSrc.buffer = pinkBuf;
    foamSrc.loop = true;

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

    bodySrc.start(0, 0);
    surfSrc.start(0, 3.1);
    foamSrc.start(0, 7.2);
    tideLfo.start();
    this.channels.waves = { gain, maxGain: 0.5 };
  }

  #initBrown(ctx, dryBus, brownBuf) {
    const src = ctx.createBufferSource();
    src.buffer = brownBuf;
    src.loop = true;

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

    src.start(0, 1.9);
    this.channels.brown = { gain, maxGain: 0.56 };
  }

  #initHearth(ctx, dryBus, reverbSend, pinkBuf, brownBuf) {
    // Layer 1: Stereo wood crackle & ember ticks
    const crackleSrc = ctx.createBufferSource();
    crackleSrc.buffer = createCrackleBuffer(ctx, 13);
    crackleSrc.loop = true;

    const crackleBP = ctx.createBiquadFilter();
    crackleBP.type = 'bandpass';
    crackleBP.frequency.value = 2400;
    crackleBP.Q.value = 0.75;

    // Layer 2: Warm firebox rumble with subtle flicker
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = brownBuf;
    rumbleSrc.loop = true;

    const rumbleLP = ctx.createBiquadFilter();
    rumbleLP.type = 'lowpass';
    rumbleLP.frequency.value = 125;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.34;

    // Layer 3: Gentle mid-warm flame flutter
    const flameSrc = ctx.createBufferSource();
    flameSrc.buffer = pinkBuf;
    flameSrc.loop = true;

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

    crackleSrc.start();
    rumbleSrc.start(0, 6.2);
    flameSrc.start(0, 8.5);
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

    pinkSrc.start(0, 6.7);
    brownSrc.start(0, 9.1);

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
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = panVal;
      panner.connect(dest);
      target = panner;
    }

    const partials = [
      { mult: 1.0, amp: 0.34 * velocity, decay: 3.8 + Math.random() * 1.4 },
      { mult: 2.003, amp: 0.1 * velocity, decay: 2.3 },
      { mult: 2.998, amp: 0.035 * velocity, decay: 1.4 },
    ];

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
      osc.start(now);
      osc.stop(now + decay + 0.08);
    });
  }

  #scheduleChimeLoop() {
    if (this.chimeTimer) clearTimeout(this.chimeTimer);
    const delayMs = 2800 + Math.random() * 4600;
    this.chimeTimer = setTimeout(() => {
      if (this.ctx && this.ctx.state === 'running' && this.levels.chimes > 0.01 && !this.muted) {
        this.#triggerAmbientChime();
      }
      this.#scheduleChimeLoop();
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

  #syncDriftLoop() {
    if (this.driftTimer) {
      clearInterval(this.driftTimer);
      this.driftTimer = null;
    }
    if (!this.studio.drift) {
      for (const id of CHANNEL_IDS) {
        this.#applyChannelGain(id, this.levels[id] || 0, 0.45);
      }
      return;
    }
    this.driftTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      for (const id of CHANNEL_IDS) {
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
    ch.gain.gain.cancelScheduledValues(now);
    ch.gain.gain.setTargetAtTime(target, now, rampSeconds / 3);
  }

  #applyStudioToNodes(ramp = 0.08) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const s = this.studio;

    // 3-band EQ
    this.eqLow.gain.setTargetAtTime(s.eqLow, now, ramp);
    this.eqMid.gain.setTargetAtTime(s.eqMid, now, ramp);
    this.eqHigh.gain.setTargetAtTime(s.eqHigh, now, ramp);

    // Acoustic Space (Convolution wet return)
    const wet = Math.pow(s.space / 100, 1.35) * 0.62;
    this.reverbReturn.gain.setTargetAtTime(wet, now, ramp);

    // Mid-Side Stereo Width
    const w = s.width / 100;
    this.sideGainPos.gain.setTargetAtTime(w, now, ramp);
    this.sideGainNeg.gain.setTargetAtTime(-w, now, ramp);

    // Psychoacoustic Noise Masking
    if (s.maskMode === 'cabin') {
      this.maskHP.frequency.setTargetAtTime(32, now, ramp);
      this.maskLP.frequency.setTargetAtTime(360, now, ramp);
      this.maskContour.frequency.setTargetAtTime(95, now, ramp);
      this.maskContour.Q.setTargetAtTime(0.7, now, ramp);
      this.maskContour.gain.setTargetAtTime(3.0, now, ramp);
    } else {
      // Office & Adaptive share smooth speech-band psychoacoustic contour
      this.maskHP.frequency.setTargetAtTime(110, now, ramp);
      this.maskLP.frequency.setTargetAtTime(2400, now, ramp);
      this.maskContour.frequency.setTargetAtTime(900, now, ramp);
      this.maskContour.Q.setTargetAtTime(0.65, now, ramp);
      this.maskContour.gain.setTargetAtTime(3.2, now, ramp);
    }

    const boost = s.maskMode === 'adaptive' ? this.adaptiveBoost : 1;
    const maskTarget =
      s.maskMode === 'off' ? 0 : Math.pow(s.maskLevel / 100, 1.4) * 0.34 * boost;
    this.maskGain.gain.setTargetAtTime(maskTarget, now, s.maskMode === 'adaptive' ? 0.35 : ramp);

    // Pure Binaural Focus Beats
    const bMode = BINAURAL_MODES.find((m) => m.id === s.binauralMode) || BINAURAL_MODES[0];
    this.binauralRightOsc.frequency.setTargetAtTime(this.binauralCarrierHz + bMode.hz, now, 0.05);
    const binauralTarget =
      bMode.hz === 0 ? 0 : Math.pow(s.binauralLevel / 100, 1.5) * 0.095;
    this.binauralGain.gain.setTargetAtTime(binauralTarget, now, ramp);

    // Speaker-friendly rhythmic Focus Pulse (subtle AM entrainment)
    const pMode = PULSE_MODES.find((m) => m.id === s.pulseMode) || PULSE_MODES[0];
    if (pMode.hz > 0) {
      this.pulseLfo.frequency.setTargetAtTime(pMode.hz, now, 0.05);
      this.pulseGain.gain.setTargetAtTime(0.935, now, ramp);
      this.pulseDepth.gain.setTargetAtTime(0.065, now, ramp);
    } else {
      this.pulseGain.gain.setTargetAtTime(1, now, ramp);
      this.pulseDepth.gain.setTargetAtTime(0, now, ramp);
    }

    this.#syncDriftLoop();
  }

  setSessionFade(level, rampSeconds = 0.6) {
    this.sessionFadeLevel = Math.max(0, Math.min(1, Number(level)));
    if (!this.ctx || !this.sessionFadeGain) return;
    const now = this.ctx.currentTime;
    this.sessionFadeGain.gain.cancelScheduledValues(now);
    this.sessionFadeGain.gain.setTargetAtTime(this.sessionFadeLevel, now, Math.max(0.03, rampSeconds / 3));
  }

  setCircadianNight(isNight) {
    this.nightWarmth = Boolean(isNight);
    if (!this.ctx || !this.droneFilter) return;
    const now = this.ctx.currentTime;
    this.droneFilter.frequency.setTargetAtTime(this.nightWarmth ? 310 : 410, now, 0.8);
  }

  playBreathCue(phaseKey) {
    if (this.muted || (phaseKey !== 'inhale' && phaseKey !== 'exhale')) return;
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
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.1);
  }

  async enableAdaptiveMask() {
    this.stopAdaptiveMask();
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
        if (!this.adaptiveAnalyser || this.studio.maskMode !== 'adaptive') return;
        this.adaptiveAnalyser.getFloatTimeDomainData(timeBuf);
        let sumSq = 0;
        for (let i = 0; i < timeBuf.length; i++) {
          sumSq += timeBuf[i] * timeBuf[i];
        }
        const rms = Math.sqrt(sumSq / timeBuf.length);
        // Smooth ambient scaling: quiet room (~0.005) -> 0.55x, noisy room (~0.08+) -> 1.4x
        const normalized = Math.min(1, Math.max(0, (rms - 0.004) / 0.07));
        this.adaptiveBoost = 0.55 + normalized * 0.85;
        this.#applyStudioToNodes(0.35);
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
    if (needsContext && !this.ctx) {
      this.ensureContext();
    }
    this.#applyStudioToNodes();
  }

  getSpectrumBars(barCount = 24) {
    const out = new Array(barCount).fill(0);
    if (!this.analyser || !this.freqData || !this.isRunning() || this.muted) {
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
    if (clamped > 0) {
      this.ensureContext();
    }
    this.#applyChannelGain(id, clamped);

    if (id === 'chimes' && triggerImmediateChime && prev === 0 && clamped > 0 && !this.muted) {
      setTimeout(() => this.#triggerAmbientChime(), 80);
    }
  }

  setMasterVolume(normalizedLevel) {
    this.masterVolume = Math.max(0, Math.min(1, normalizedLevel));
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.04);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.05);
  }

  playCompletionSound(style = 'bowl') {
    if (style === 'off' || this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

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
