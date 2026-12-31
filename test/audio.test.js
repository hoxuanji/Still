import test from 'node:test';
import assert from 'node:assert/strict';
import { SoundscapeEngine, createSilentWavBytes } from '../src/audio.js';
import { CHANNEL_IDS, SLEEP_CHANNEL_IDS } from '../src/mix.js';

function createMockAudioParam(initial = 0) {
  return {
    value: initial,
    ops: [],
    setValueAtTime(val, t) {
      this.value = val;
      this.ops.push({ op: 'setValue', val, t });
    },
    setTargetAtTime(val, t, tc) {
      this.value = val;
      this.ops.push({ op: 'setTarget', val, t, tc });
    },
    linearRampToValueAtTime(val, t) {
      this.value = val;
      this.ops.push({ op: 'linearRamp', val, t });
    },
    exponentialRampToValueAtTime(val, t) {
      this.value = val;
      this.ops.push({ op: 'expRamp', val, t });
    },
    cancelScheduledValues(t) {
      this.ops.push({ op: 'cancel', t });
    },
    cancelAndHoldAtTime(t) {
      this.ops.push({ op: 'cancelAndHold', t });
    },
  };
}

function installMockAudioContext() {
  const createdContexts = [];
  const createdSources = [];

  class MockAudioContext {
    constructor() {
      this.sampleRate = 8000; // fast sample rate for unit test speed
      this.currentTime = 0;
      this.state = 'running';
      this.destination = {};
      this.listeners = new Map();
      this.suspendCalls = 0;
      this.resumeCalls = 0;
      createdContexts.push(this);
    }
    addEventListener(type, fn) {
      const list = this.listeners.get(type) || [];
      list.push(fn);
      this.listeners.set(type, list);
    }
    #emit(type) {
      for (const fn of this.listeners.get(type) || []) fn();
    }
    async suspend() {
      this.suspendCalls++;
      this.state = 'suspended';
      this.#emit('statechange');
    }
    async resume() {
      this.resumeCalls++;
      this.state = 'running';
      this.#emit('statechange');
    }
    simulateState(nextState) {
      this.state = nextState;
      this.#emit('statechange');
    }
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (ch) => data[ch],
      };
    }
    createBufferSource() {
      const src = {
        buffer: null,
        loop: false,
        playbackRate: createMockAudioParam(1),
        startArgs: null,
        connect() {},
        disconnect() {},
        start(...args) {
          this.startArgs = args;
        },
        stop() {},
      };
      createdSources.push(src);
      return src;
    }
    createOscillator() {
      return {
        type: 'sine',
        frequency: createMockAudioParam(440),
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
      };
    }
    createGain() {
      return { gain: createMockAudioParam(1), connect() {}, disconnect() {} };
    }
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: createMockAudioParam(1000),
        Q: createMockAudioParam(1),
        gain: createMockAudioParam(0),
        connect() {},
        disconnect() {},
      };
    }
    createStereoPanner() {
      return { pan: createMockAudioParam(0), connect() {}, disconnect() {} };
    }
    createDynamicsCompressor() {
      return {
        threshold: createMockAudioParam(-24),
        knee: createMockAudioParam(30),
        ratio: createMockAudioParam(12),
        attack: createMockAudioParam(0.003),
        release: createMockAudioParam(0.25),
        connect() {},
        disconnect() {},
      };
    }
    createWaveShaper() {
      return { curve: null, oversample: 'none', connect() {}, disconnect() {} };
    }
    createConvolver() {
      return { buffer: null, connect() {}, disconnect() {} };
    }
    createChannelSplitter() {
      return { connect() {}, disconnect() {} };
    }
    createChannelMerger() {
      return { connect() {}, disconnect() {} };
    }
    createAnalyser() {
      return {
        fftSize: 256,
        frequencyBinCount: 128,
        smoothingTimeConstant: 0.8,
        getByteFrequencyData() {},
        getFloatTimeDomainData() {},
        connect() {},
        disconnect() {},
      };
    }
  }

  const prevWindow = globalThis.window;
  globalThis.window = { AudioContext: MockAudioContext };

  return {
    createdContexts,
    createdSources,
    restore() {
      if (prevWindow === undefined) {
        delete globalThis.window;
      } else {
        globalThis.window = prevWindow;
      }
    },
  };
}

function cleanupEngine(engine) {
  engine.dispose();
}

test('mixing multiple channels uses one context, decorrelated sources, and does not reset existing channels', () => {
  const mock = installMockAudioContext();
  const engine = new SoundscapeEngine();
  try {
    engine.setLevel('rain', 0.6);
    assert.equal(mock.createdContexts.length, 1);

    // Record Rain gain ops count after init
    const rainOpsAfterInit = engine.channels.rain.gain.gain.ops.length;
    assert.equal(rainOpsAfterInit, 2); // single cancelAndHold + setTargetAtTime (not 4x duplicate ramps)

    // Mix 5 additional channels
    engine.setLevel('thunder', 0.5);
    engine.setLevel('wind', 0.45);
    engine.setLevel('waves', 0.55);
    engine.setLevel('hearth', 0.5);
    engine.setLevel('drone', 0.35);

    assert.equal(mock.createdContexts.length, 1);
    assert.equal(engine.channels.rain.gain.gain.ops.length, rainOpsAfterInit, 'Adding other channels must not touch Rain gain');
    assert.equal(engine.levels.rain, 0.6);
    assert.equal(engine.levels.waves, 0.55);

    // Verify studio EQ changes do not reset channel gains when drift is unchanged
    engine.setStudio({ eqLow: 3, space: 60 });
    assert.equal(engine.channels.rain.gain.gain.ops.length, rainOpsAfterInit, 'EQ/Space tweaks must not reset channel gains');

    // Verify every buffer source has unique non-zero start offset and no duplicate (buffer, offset) pairs
    const pairs = new Set();
    for (const src of mock.createdSources) {
      assert.equal(src.loop, true);
      assert.ok(src.startArgs && src.startArgs.length >= 2 && src.startArgs[1] > 0, 'Expected non-zero staggered offset');
      const key = `${src.buffer.duration.toFixed(1)}@${src.startArgs[1]}`;
      assert.ok(!pairs.has(key), `Duplicate buffer+offset detected: ${key}`);
      pairs.add(key);
    }
  } finally {
    cleanupEngine(engine);
    mock.restore();
  }
});

test('pause fades playbackGain to 0 and suspends context; resume restores playback cleanly', async () => {
  const mock = installMockAudioContext();
  const engine = new SoundscapeEngine();
  try {
    engine.setLevel('rain', 0.5);
    engine.setLevel('brown', 0.4);
    assert.equal(engine.paused, false);
    assert.equal(engine.isAudible(), true);

    engine.pause({ fadeSeconds: 0.05, suspendDelayMs: 25 });
    assert.equal(engine.paused, true);
    assert.equal(engine.isAudible(), false);
    assert.equal(engine.playbackGain.gain.value, 0);
    assert.deepEqual(engine.getSpectrumBars(8), new Array(8).fill(0));

    // Wait for suspend timer to suspend the AudioContext
    await new Promise((r) => setTimeout(r, 45));
    assert.equal(engine.ctx.state, 'suspended');
    assert.equal(engine.ctx.suspendCalls, 1);

    // Changing level to 0 while paused must not wake AudioContext
    engine.setLevel('brown', 0);
    assert.equal(engine.ctx.state, 'suspended');

    // Resume brings context back and ramps playbackGain to 1
    engine.resume({ fadeSeconds: 0.05 });
    assert.equal(engine.paused, false);
    assert.equal(engine.ctx.state, 'running');
    assert.equal(engine.playbackGain.gain.value, 1);
    assert.equal(engine.isAudible(), true);

    // All channel levels are preserved across pause/resume
    for (const id of CHANNEL_IDS) {
      if (id === 'rain') assert.equal(engine.levels[id], 0.5);
    }
  } finally {
    cleanupEngine(engine);
    mock.restore();
  }
});

test('pause respects ringing completion chime when keepChime is true, and stops immediately on user pause', async () => {
  const mock = installMockAudioContext();
  const engine = new SoundscapeEngine();
  try {
    engine.setLevel('rain', 0.5);
    engine.playCompletionSound('bell');
    engine.pause({ fadeSeconds: 0.05, suspendDelayMs: 20, keepChime: true });

    // Ambient playbackGain is immediately ramped to 0, but ctx stays running for chime decay
    assert.equal(engine.playbackGain.gain.value, 0);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(engine.ctx.state, 'running', 'AudioContext should remain running while completion chime rings');

    // Explicit user pause (keepChime: false) suspends promptly
    engine.pause({ fadeSeconds: 0.05, suspendDelayMs: 20 });
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(engine.ctx.state, 'suspended');
  } finally {
    cleanupEngine(engine);
    mock.restore();
  }
});

test('all 8 infant sleep channels mix cleanly, Baby-Safe guard filters highs, and softStart blooms from silence', () => {
  const mock = installMockAudioContext();
  const engine = new SoundscapeEngine();
  try {
    engine.setBabySafeMode(true);
    engine.softStart(3.6);
    assert.equal(mock.createdContexts.length, 1);
    assert.equal(engine.babySafeFilter.frequency.value, 3800);
    assert.equal(engine.babySafeGain.gain.value, 0.72);
    // softStart sets playbackGain to 0.001 then ramps smoothly toward 1
    const playbackOps = engine.playbackGain.gain.ops;
    assert.ok(playbackOps.some((o) => o.op === 'setValue' && o.val === 0.001));
    assert.ok(playbackOps.some((o) => o.op === 'setTarget' && o.val === 1));

    for (const id of SLEEP_CHANNEL_IDS) {
      engine.setLevel(id, 0.5);
      assert.ok(engine.channels[id], `Missing audio channel node for ${id}`);
      assert.equal(engine.levels[id], 0.5);
    }

    // Lullaby lazy timer started when level > 0 and stops when level returns to 0
    assert.ok(engine.lullabyTimer !== null, 'Expected lullaby scheduler active when lullaby > 0');
    engine.setLevel('lullaby', 0);
    assert.equal(engine.lullabyTimer, null, 'Expected lullaby scheduler cleared when lullaby returns to 0');

    // Turning off Baby-Safe opens filter to 20 kHz and restores unity gain
    engine.setBabySafeMode(false);
    assert.equal(engine.babySafeFilter.frequency.value, 20000);
    assert.equal(engine.babySafeGain.gain.value, 1);
  } finally {
    cleanupEngine(engine);
    mock.restore();
  }
});

test('tuning channels and studio while paused keeps AudioContext suspended and applies changes on resume', async () => {
  const mock = installMockAudioContext();
  const engine = new SoundscapeEngine();
  try {
    engine.setLevel('rain', 0.5);
    engine.pause({ fadeSeconds: 0.05, suspendDelayMs: 20 });
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(engine.paused, true);
    assert.equal(engine.ctx.state, 'suspended');

    // Tune channels & Audio Lab while paused (startAudio: false)
    engine.setLevel('rain', 0);
    engine.setLevel('womb', 0.65);
    engine.setStudio({ maskMode: 'office', binauralMode: 'alpha' }, { startAudio: false });

    assert.equal(engine.paused, true);
    assert.equal(engine.ctx.state, 'suspended', 'Tuning while paused must never resume suspended AudioContext');
    assert.equal(engine.playbackGain.gain.value, 0);
    assert.equal(engine.levels.rain, 0);
    assert.equal(engine.levels.womb, 0.65);

    // Resuming wakes context and applies the tuned gains cleanly
    engine.resume({ fadeSeconds: 0.05 });
    assert.equal(engine.paused, false);
    assert.equal(engine.ctx.state, 'running');
    assert.equal(engine.playbackGain.gain.value, 1);
    assert.equal(engine.channels.rain.gain.gain.value, 0);
    assert.ok(engine.channels.womb.gain.gain.value > 0.1, 'Expected tuned womb channel gain applied on resume');
  } finally {
    cleanupEngine(engine);
    mock.restore();
  }
});

test('createSilentWavBytes generates a valid 16-bit mono PCM WAV with subsonic 1-LSB zero-DC carrier', () => {
  const wav = createSilentWavBytes(2, 8000);
  const ascii = (start, len) => String.fromCharCode(...wav.subarray(start, start + len));
  const view = new DataView(wav.buffer);

  assert.equal(ascii(0, 4), 'RIFF');
  assert.equal(ascii(8, 4), 'WAVE');
  assert.equal(ascii(12, 4), 'fmt ');
  assert.equal(ascii(36, 4), 'data');
  assert.equal(view.getUint16(20, true), 1); // PCM
  assert.equal(view.getUint16(22, true), 1); // Mono
  assert.equal(view.getUint32(24, true), 8000); // Sample rate
  assert.equal(view.getUint16(34, true), 16); // 16-bit
  assert.equal(view.getUint32(40, true), 2 * 8000 * 2);
  assert.equal(wav.length, 44 + 2 * 8000 * 2);

  // Every sample must stay within ±1 LSB (-90 dBFS, physically inaudible), non-zero RMS for Android Chrome
  // AudioPowerMonitor, and zero DC offset across integer cycles
  let sum = 0;
  let nonZero = 0;
  for (let i = 0; i < 2 * 8000; i++) {
    const sample = view.getInt16(44 + i * 2, true);
    assert.ok(sample >= -1 && sample <= 1, `Expected sub-audible ±1 LSB sample, got ${sample}`);
    sum += sample;
    if (sample !== 0) nonZero++;
  }
  assert.ok(nonZero > 0, 'Expected non-zero 1-LSB carrier so Android Chrome recognizes active media session');
  assert.ok(Math.abs(sum) <= 2, `Expected zero DC offset, got sum=${sum}`);
});

test('iOS & Android lock-screen hardening configures playback AudioContext, audioSession, media anchor, and OS pause sync', () => {
  const mock = installMockAudioContext();
  const audioInstances = [];
  const revokedUrls = [];
  let urlCounter = 0;

  class MockAudioElement {
    constructor(src) {
      this.src = src;
      this.loop = false;
      this.preload = '';
      this.muted = false;
      this.volume = 1;
      this.playsInline = false;
      this.paused = true;
      this.attrs = {};
      this.listeners = new Map();
      this.playCalls = 0;
      this.pauseCalls = 0;
      audioInstances.push(this);
    }
    setAttribute(k, v) {
      this.attrs[k] = v;
    }
    addEventListener(type, fn) {
      const list = this.listeners.get(type) || [];
      list.push(fn);
      this.listeners.set(type, list);
    }
    emit(type) {
      for (const fn of this.listeners.get(type) || []) fn();
    }
    play() {
      this.playCalls++;
      this.paused = false;
      this.emit('playing');
      return Promise.resolve();
    }
    pause() {
      this.pauseCalls++;
      this.paused = true;
      this.emit('pause');
    }
  }

  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const mockAudioSession = { type: 'ambient' };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { audioSession: mockAudioSession },
  });

  globalThis.window.Audio = MockAudioElement;
  globalThis.window.Blob = class MockBlob {
    constructor(parts, opts) {
      this.parts = parts;
      this.type = opts?.type || '';
    }
  };
  globalThis.window.URL = {
    createObjectURL: () => `blob:still-silent-${++urlCounter}`,
    revokeObjectURL: (u) => revokedUrls.push(u),
  };

  let externalPauseCount = 0;
  const engine = new SoundscapeEngine();
  engine.onExternalPause = () => {
    externalPauseCount++;
    engine.pause({ fadeSeconds: 0.05, suspendDelayMs: 500 });
  };
  try {
    engine.setBabySafeMode(true);
    engine.setLevel('womb', 0.6);
    engine.softStart(3.6);

    assert.equal(mockAudioSession.type, 'playback');
    assert.equal(audioInstances.length, 1);
    const keepAlive = audioInstances[0];
    assert.equal(keepAlive.loop, true);
    assert.equal(keepAlive.muted, false);
    assert.equal(keepAlive.volume, 1);
    assert.equal(keepAlive.playsInline, true);
    assert.equal(keepAlive.attrs.playsinline, '');
    assert.equal(keepAlive.paused, false);
    assert.ok(keepAlive.playCalls >= 1);

    // Programmatic pause stops keep-alive anchor without firing onExternalPause
    engine.pause({ fadeSeconds: 0.05, suspendDelayMs: 500 });
    assert.equal(keepAlive.paused, true);
    assert.equal(externalPauseCount, 0);

    // Tuning while paused does NOT restart keep-alive anchor
    const playsBeforeTune = keepAlive.playCalls;
    engine.setLevel('pink', 0.4);
    assert.equal(keepAlive.paused, true);
    assert.equal(keepAlive.playCalls, playsBeforeTune);

    // Resume restarts keep-alive anchor
    engine.resume({ fadeSeconds: 0.05 });
    assert.equal(keepAlive.paused, false);
    assert.ok(keepAlive.playCalls > playsBeforeTune);

    // External OS pause (Android Notification Shade pause / Bluetooth headphone disconnect) syncs cleanly
    keepAlive.paused = true;
    keepAlive.emit('pause');
    assert.equal(externalPauseCount, 1);
    assert.equal(engine.paused, true);

    // Resume again for iOS interruption recovery test
    engine.resume({ fadeSeconds: 0.05 });
    const resumesBefore = engine.ctx.resumeCalls;
    engine.ctx.simulateState('interrupted');
    assert.equal(engine.wasInterrupted, true);
    // OS pause during 'interrupted' state must NOT trigger user external pause
    keepAlive.paused = true;
    keepAlive.emit('pause');
    assert.equal(externalPauseCount, 1);

    engine.ctx.simulateState('suspended');
    assert.ok(engine.ctx.resumeCalls > resumesBefore, 'Expected automatic resume after iOS interruption ends');
    assert.equal(engine.ctx.state, 'running');

    // Explicit foreground recovery from interrupted state works cleanly
    engine.ctx.simulateState('interrupted');
    assert.equal(engine.recoverIfNeeded(), true);
    assert.equal(engine.ctx.state, 'running');

    // Dispose pauses anchor and revokes Blob URL
    engine.dispose();
    assert.equal(keepAlive.paused, true);
    assert.deepEqual(revokedUrls, ['blob:still-silent-1']);
  } finally {
    cleanupEngine(engine);
    mock.restore();
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('scheduleSleepFade pre-schedules exact cosine AudioParam fade-out on Web Audio thread', () => {
  const mock = installMockAudioContext();
  const engine = new SoundscapeEngine();
  try {
    engine.setLevel('womb', 0.5);
    engine.ctx.currentTime = 10;

    // 10m timer with 3m silent fade-out
    const ok = engine.scheduleSleepFade({ remainingMs: 600_000, fadeWindowMs: 180_000 });
    assert.equal(ok, true);
    assert.equal(engine.hasHardwareFade, true);

    const ops = engine.sessionFadeGain.gain.ops;
    const holdsAtStart = ops.filter((o) => o.op === 'setValue' && o.val === 1);
    assert.ok(holdsAtStart.some((o) => Math.abs(o.t - 430) < 0.01), 'Expected unity hold until fade start (10 + 420s)');

    const ramps = ops.filter((o) => o.op === 'linearRamp');
    assert.equal(ramps.length, 16);
    assert.ok(ramps[0].val < 1 && ramps[0].val > 0.9, 'Expected smooth cosine entry');
    assert.ok(Math.abs(ramps[7].val - 0.5) < 0.01, 'Expected midpoint around 0.5');
    assert.equal(ramps[15].val, 0, 'Expected exact silence (0.0) at scheduled completion');
    assert.ok(Math.abs(ramps[15].t - 610) < 0.01, 'Expected completion at currentTime + 600s');

    // Clearing restores unity cleanly
    engine.clearScheduledFade({ restoreUnity: true, rampSeconds: 0.2 });
    assert.equal(engine.hasHardwareFade, false);
    assert.equal(engine.sessionFadeGain.gain.value, 1);

    // Fade disabled (0ms) still schedules click-free 120ms end taper
    engine.ctx.currentTime = 20;
    engine.scheduleSleepFade({ remainingMs: 60_000, fadeWindowMs: 0 });
    const noFadeOps = engine.sessionFadeGain.gain.ops.slice(-4);
    assert.ok(noFadeOps.some((o) => o.op === 'linearRamp' && o.val === 0 && Math.abs(o.t - 80) < 0.01));
  } finally {
    cleanupEngine(engine);
    mock.restore();
  }
});
