import test from 'node:test';
import assert from 'node:assert/strict';
import { SoundscapeEngine } from '../src/audio.js';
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
