import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHANNELS,
  SLEEP_CHANNELS,
  CHANNEL_IDS,
  SLEEP_CHANNEL_IDS,
  SCENES,
  SLEEP_SCENES,
  EQ_PRESETS,
  MASK_MODES,
  BINAURAL_MODES,
  PULSE_MODES,
  DEFAULT_STUDIO,
  normalizeStudio,
  isStudioModified,
  createEmptyMix,
  normalizeMix,
  hasActiveAudio,
  countActiveChannels,
  encodeMixHash,
  decodeMixHash,
  decodeSleepMixHash,
  sanitizeCustomScenes,
} from '../src/mix.js';
import { CHANNEL_ICONS, ACTION_ICONS } from '../src/icons.js';

test('all 8 channels have icons, action icons exist, and scenes reference valid channels', () => {
  assert.equal(CHANNELS.length, 8);
  for (const ch of CHANNELS) {
    assert.ok(CHANNEL_ICONS[ch.id], `Missing SVG icon for channel ${ch.id}`);
  }
  assert.ok(ACTION_ICONS.play && ACTION_ICONS.pause && ACTION_ICONS.volumeOn && ACTION_ICONS.volumeOff);
  for (const scene of SCENES) {
    for (const [id, val] of Object.entries(scene.mix)) {
      assert.ok(CHANNEL_IDS.includes(id), `Scene ${scene.id} references unknown channel ${id}`);
      assert.ok(val >= 0 && val <= 100);
    }
  }
});

test('normalizeMix clamps levels and tracks active count', () => {
  const mix = normalizeMix({ rain: 140, brown: -10, waves: 42.6, unknown: 50 });
  assert.equal(mix.rain, 100);
  assert.equal(mix.brown, 0);
  assert.equal(mix.waves, 43);
  assert.equal(mix.unknown, undefined);
  assert.equal(hasActiveAudio(mix), true);
  assert.equal(countActiveChannels(mix), 2);
  assert.equal(hasActiveAudio(createEmptyMix()), false);
});

test('normalizeStudio clamps EQ, space, width, drift, masking, binaural, and pulse modes safely', () => {
  assert.equal(isStudioModified(DEFAULT_STUDIO), false);
  assert.ok(EQ_PRESETS.some((p) => p.id === 'night'));
  assert.ok(MASK_MODES.length === 4 && BINAURAL_MODES.length === 5 && PULSE_MODES.length === 3);

  const normalized = normalizeStudio({
    eqLow: 99,
    eqMid: -99,
    eqHigh: 2.3,
    space: 150,
    width: -20,
    drift: true,
    maskMode: 'invalid',
    maskLevel: 120,
    binauralMode: 'alpha',
    binauralLevel: 40,
    pulseMode: 'beta',
  });

  assert.equal(normalized.eqLow, 8);
  assert.equal(normalized.eqMid, -6);
  assert.equal(normalized.eqHigh, 2.5);
  assert.equal(normalized.space, 100);
  assert.equal(normalized.width, 0);
  assert.equal(normalized.drift, true);
  assert.equal(normalized.maskMode, 'off');
  assert.equal(normalized.maskLevel, 100);
  assert.equal(normalized.binauralMode, 'alpha');
  assert.equal(normalized.binauralLevel, 40);
  assert.equal(normalized.pulseMode, 'beta');
  assert.equal(isStudioModified(normalized), true);
  assert.equal(hasActiveAudio(createEmptyMix(), normalized), true);
});

test('sanitizeCustomScenes enforces max 4 clean scenes', () => {
  const cleaned = sanitizeCustomScenes([
    null,
    { id: 'c1', label: '  Late Night  ', mix: { rain: 60, drone: 30 } },
    { id: 'c2', label: 'A', mix: {} },
    { id: 'c3', label: 'B', mix: {} },
    { id: 'c4', label: 'C', mix: {} },
    { id: 'c5', label: 'D', mix: {} },
  ]);
  assert.equal(cleaned.length, 4);
  assert.equal(cleaned[0].label, 'Late Night');
  assert.equal(cleaned[0].mix.rain, 60);
});

test('encodeMixHash and decodeMixHash round-trip cleanly and reject invalid hashes', () => {
  const hash = encodeMixHash({ rain: 52, thunder: 35, chimes: 22 });
  assert.equal(hash, '#mix=rain:52,thunder:35,chimes:22');

  const decoded = decodeMixHash(hash);
  assert.equal(decoded.rain, 52);
  assert.equal(decoded.thunder, 35);
  assert.equal(decoded.chimes, 22);
  assert.equal(decoded.waves, 0);

  assert.equal(encodeMixHash(createEmptyMix()), '');
  assert.equal(decodeMixHash(''), null);
  assert.equal(decodeMixHash('#other=123'), null);
  assert.equal(decodeMixHash('#mix=fake:50,bad'), null);
});

test('all 8 infant sleep channels have icons, sleep scenes are valid, and #sleep= hashes round-trip', () => {
  assert.equal(SLEEP_CHANNELS.length, 8);
  for (const ch of SLEEP_CHANNELS) {
    assert.ok(CHANNEL_ICONS[ch.id], `Missing SVG icon for sleep channel ${ch.id}`);
  }
  assert.ok(ACTION_ICONS.lock && ACTION_ICONS.moon && ACTION_ICONS.shield && ACTION_ICONS.mic);

  for (const scene of SLEEP_SCENES) {
    for (const [id, val] of Object.entries(scene.mix)) {
      assert.ok(SLEEP_CHANNEL_IDS.includes(id), `Sleep scene ${scene.id} references unknown channel ${id}`);
      assert.ok(val >= 0 && val <= 100);
    }
  }

  const sleepHash = encodeMixHash({ womb: 56, heartbeat: 38, shush: 20 }, 'sleep');
  assert.equal(sleepHash, '#sleep=womb:56,heartbeat:38,shush:20');
  assert.equal(decodeMixHash(sleepHash), null);

  const decoded = decodeSleepMixHash(sleepHash);
  assert.equal(decoded.womb, 56);
  assert.equal(decoded.heartbeat, 38);
  assert.equal(decoded.shush, 20);
  assert.equal(decoded.white, 0);
  assert.equal(decodeSleepMixHash('#mix=rain:50'), null);
  assert.equal(decodeSleepMixHash('#sleep=rain:50'), null);

  const customSleep = sanitizeCustomScenes(
    [{ id: 's1', label: '3 AM Calm', mix: { womb: 60, rain: 40 } }],
    SLEEP_CHANNEL_IDS
  );
  assert.equal(customSleep[0].mix.womb, 60);
  assert.equal(customSleep[0].mix.rain, undefined);
});
