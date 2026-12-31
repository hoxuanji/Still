import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SLEEP_PRESETS,
  SLEEP_MIN_MINUTES,
  SLEEP_MAX_MINUTES,
  SLEEP_MIN_SECONDS,
  SLEEP_MAX_SECONDS,
  normalizeSleepFadeMinutes,
  formatSleepTime,
  createSleepTimerState,
  selectSleepPreset,
  adjustSleepMinutes,
  parseSleepTimeInput,
  setSleepDurationSeconds,
  resetSleepTimer,
  toggleSleepRunning,
  syncSleepTimer,
  getSleepDisplaySeconds,
  getSleepProgressRatio,
  getSleepFadeRatio,
} from '../src/sleep.js';

test('formatSleepTime formats MM:SS under an hour and H:MM:SS up to 12 hours', () => {
  assert.equal(formatSleepTime(0), '00:00');
  assert.equal(formatSleepTime(-10), '00:00');
  assert.equal(formatSleepTime(95), '01:35');
  assert.equal(formatSleepTime(2700), '45:00');
  assert.equal(formatSleepTime(3600), '1:00:00');
  assert.equal(formatSleepTime(3665), '1:01:05');
  assert.equal(formatSleepTime(8 * 3600), '8:00:00');
  assert.equal(formatSleepTime(12 * 3600), '12:00:00');
});

test('parseSleepTimeInput parses minutes, MM:SS, H:MM:SS, units, and clamps to 12h max', () => {
  assert.deepEqual(parseSleepTimeInput('45'), { seconds: 2700, clamped: false });
  assert.deepEqual(parseSleepTimeInput('0:02'), { seconds: 2, clamped: false });
  assert.deepEqual(parseSleepTimeInput('2:30:00'), { seconds: 9000, clamped: false });
  assert.deepEqual(parseSleepTimeInput('8h'), { seconds: 28800, clamped: false });
  assert.deepEqual(parseSleepTimeInput('3h 30m'), { seconds: 12600, clamped: false });
  assert.deepEqual(parseSleepTimeInput('20h'), { seconds: SLEEP_MAX_SECONDS, clamped: true });
  assert.equal(parseSleepTimeInput(''), null);
  assert.equal(parseSleepTimeInput('0'), null);
  assert.equal(parseSleepTimeInput('abc'), null);
});

test('continuous (All night) sleep mode tracks elapsed time indefinitely and never finishes', () => {
  let state = createSleepTimerState('continuous');
  assert.equal(state.continuous, true);
  assert.equal(getSleepDisplaySeconds(state), 0);
  assert.equal(getSleepProgressRatio(state), 0);

  // Minute nudges and custom duration edits are ignored in continuous mode
  assert.equal(adjustSleepMinutes(state, 5).durationMs, 0);
  assert.equal(setSleepDurationSeconds(state, 600).durationMs, 0);

  // Start continuous playback
  state = toggleSleepRunning(state, 10_000);
  assert.equal(state.running, true);

  // 2 hours and 15 minutes later -> still running, never finishes
  const later = syncSleepTimer(state, 10_000 + 8100_000);
  assert.equal(later.finished, false);
  assert.equal(later.state.running, true);
  assert.equal(getSleepDisplaySeconds(later.state), 8100);
  assert.equal(formatSleepTime(getSleepDisplaySeconds(later.state)), '2:15:00');
  assert.equal(getSleepFadeRatio(later.state, 5), 1);

  // Pause preserves elapsed time, resume continues from it
  const paused = toggleSleepRunning(later.state, 10_000 + 8100_000);
  assert.equal(paused.running, false);
  assert.equal(paused.elapsedMs, 8100_000);

  const resumed = toggleSleepRunning(paused, 10_000 + 8160_000);
  const afterResume = syncSleepTimer(resumed, 10_000 + 8170_000);
  assert.equal(getSleepDisplaySeconds(afterResume.state), 8110);

  // Reset returns elapsed to 0
  const reset = resetSleepTimer(afterResume.state);
  assert.equal(reset.running, false);
  assert.equal(reset.elapsedMs, 0);
});

test('timed sleep presets support up to 12h, ±5m nudges, and drift-free completion', () => {
  let state = createSleepTimerState('nap');
  assert.equal(state.durationMs, SLEEP_PRESETS.nap.minutes * 60 * 1000);

  state = adjustSleepMinutes(state, -500);
  assert.equal(state.durationMs, SLEEP_MIN_MINUTES * 60 * 1000);

  state = adjustSleepMinutes(state, 2000);
  assert.equal(state.durationMs, SLEEP_MAX_MINUTES * 60 * 1000);

  state = selectSleepPreset(state, 'overnight');
  assert.equal(state.durationMs, 480 * 60 * 1000);

  state = setSleepDurationSeconds(state, 60);
  assert.equal(state.durationMs, 60_000);
  assert.equal(setSleepDurationSeconds(state, 0.4).durationMs, SLEEP_MIN_SECONDS * 1000);

  state = toggleSleepRunning(state, 1000);
  const mid = syncSleepTimer(state, 31_000);
  assert.equal(mid.finished, false);
  assert.equal(getSleepDisplaySeconds(mid.state), 30);
  assert.equal(getSleepProgressRatio(mid.state), 0.5);

  const done = syncSleepTimer(mid.state, 61_500);
  assert.equal(done.finished, true);
  assert.equal(done.state.running, false);
  assert.equal(done.state.completedCycle, true);
  assert.equal(done.state.remainingMs, 0);
});

test('getSleepFadeRatio tapers smoothly near end and respects short-duration cap', () => {
  assert.equal(normalizeSleepFadeMinutes(5), 5);
  assert.equal(normalizeSleepFadeMinutes(99), 3);

  // 10 minute sleep timer with 3 minute fade window
  let state = setSleepDurationSeconds(createSleepTimerState('nap'), 600);
  state = toggleSleepRunning(state, 0);

  // Early in timer: full volume
  const early = syncSleepTimer(state, 120_000).state; // 8m remaining > 3m fade
  assert.equal(getSleepFadeRatio(early, 3), 1);

  // Halfway through 3m fade window (1.5m remaining): ~0.5
  const midFade = syncSleepTimer(state, 510_000).state;
  const midRatio = getSleepFadeRatio(midFade, 3);
  assert.ok(midRatio > 0.45 && midRatio < 0.55, `Expected smooth mid-fade ~0.5, got ${midRatio}`);

  // Near finish (1s remaining): tapers cleanly near floor
  const lateFade = syncSleepTimer(state, 599_000).state;
  const lateRatio = getSleepFadeRatio(lateFade, 3);
  assert.ok(lateRatio < 0.05 && lateRatio >= 0.005, `Expected gentle near-zero fade, got ${lateRatio}`);

  // Fade disabled (0m): stays at 1
  assert.equal(getSleepFadeRatio(lateFade, 0), 1);

  // Short timer (10s) with 3m fade setting caps effective fade to 35% (3.5s)
  let shortTimer = setSleepDurationSeconds(createSleepTimerState('nap'), 10);
  shortTimer = toggleSleepRunning(shortTimer, 0);
  const shortMid = syncSleepTimer(shortTimer, 5_000).state; // 5s remaining > 3.5s
  assert.equal(getSleepFadeRatio(shortMid, 3), 1);
  const shortEnd = syncSleepTimer(shortTimer, 8_250).state; // 1.75s remaining = half of 3.5s
  const shortRatio = getSleepFadeRatio(shortEnd, 3);
  assert.ok(shortRatio > 0.45 && shortRatio < 0.55, `Expected short timer mid-fade ~0.5, got ${shortRatio}`);
});
