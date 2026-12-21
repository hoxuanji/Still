import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS,
  MIN_MINUTES,
  MAX_MINUTES,
  MIN_SECONDS,
  MAX_SECONDS,
  normalizeDurations,
  getCircadianTheme,
  isNightHours,
  formatTime,
  formatMinutesLabel,
  getDateKey,
  createTimerState,
  selectPreset,
  adjustMinutes,
  parseTimeInput,
  setDurationSeconds,
  resetTimer,
  toggleRunning,
  syncTimer,
  getNextPresetId,
  getRemainingSeconds,
  getProgressRatio,
} from '../src/timer.js';

test('formatTime formats seconds as MM:SS and clamps negatives', () => {
  assert.equal(formatTime(1500), '25:00');
  assert.equal(formatTime(65), '01:05');
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(-12), '00:00');
});

test('formatMinutesLabel formats short and hour-long durations cleanly', () => {
  assert.equal(formatMinutesLabel(0), '0m');
  assert.equal(formatMinutesLabel(45), '45m');
  assert.equal(formatMinutesLabel(60), '1h');
  assert.equal(formatMinutesLabel(95), '1h 35m');
});

test('getDateKey returns YYYY-MM-DD', () => {
  const sample = new Date(2026, 11, 16);
  assert.equal(getDateKey(sample), '2026-12-16');
});

test('preset selection and minute adjustment respect bounds', () => {
  let state = createTimerState('focus');
  assert.equal(state.durationMs, PRESETS.focus.minutes * 60 * 1000);

  state = selectPreset(state, 'break');
  assert.equal(state.presetId, 'break');
  assert.equal(state.durationMs, 5 * 60 * 1000);

  state = adjustMinutes(state, -10);
  assert.equal(state.durationMs, MIN_MINUTES * 60 * 1000);

  state = adjustMinutes(state, 500);
  assert.equal(state.durationMs, MAX_MINUTES * 60 * 1000);
});

test('adjustMinutes is ignored while timer is running', () => {
  let state = createTimerState('focus');
  state = toggleRunning(state, 1000);
  const unchanged = adjustMinutes(state, 5);
  assert.equal(unchanged.durationMs, state.durationMs);
});

test('syncTimer is drift-free across throttled jumps and completes cleanly', () => {
  let state = createTimerState('break');
  state = adjustMinutes(state, -4); // 1 minute = 60_000ms
  state = toggleRunning(state, 10_000);
  assert.equal(state.running, true);
  assert.equal(state.endsAt, 70_000);

  // Jump 45 seconds forward (simulating background tab throttling)
  const mid = syncTimer(state, 55_000);
  assert.equal(mid.finished, false);
  assert.equal(getRemainingSeconds(mid.state), 15);
  assert.equal(getProgressRatio(mid.state), 0.75);

  // Pause and resume 10 seconds later
  const paused = toggleRunning(mid.state, 55_000);
  assert.equal(paused.running, false);
  assert.equal(paused.remainingMs, 15_000);

  const resumed = toggleRunning(paused, 65_000);
  assert.equal(resumed.endsAt, 80_000);

  // Finish
  const done = syncTimer(resumed, 80_500);
  assert.equal(done.finished, true);
  assert.equal(done.state.remainingMs, 0);
  assert.equal(done.state.running, false);
  assert.equal(done.state.completedCycle, true);

  // Restarting from completed state restores full duration
  const restarted = toggleRunning(done.state, 90_000);
  assert.equal(restarted.running, true);
  assert.equal(restarted.remainingMs, state.durationMs);
});

test('resetTimer and getNextPresetId behave predictably', () => {
  let state = createTimerState('deep');
  state = toggleRunning(state, 1000);
  state = syncTimer(state, 61_000).state;
  state = resetTimer(state);
  assert.equal(state.running, false);
  assert.equal(state.remainingMs, state.durationMs);
  assert.equal(getProgressRatio(state), 0);

  assert.equal(getNextPresetId('focus'), 'break');
  assert.equal(getNextPresetId('deep'), 'break');
  assert.equal(getNextPresetId('break'), 'focus');
});

test('normalizeDurations and custom preset durations clamp safely', () => {
  const custom = normalizeDurations({ focus: 45, deep: 90, break: 200 });
  assert.deepEqual(custom, { focus: 45, deep: 90, break: MAX_MINUTES });

  let state = createTimerState('focus', custom);
  assert.equal(state.durationMs, 45 * 60 * 1000);

  state = selectPreset(state, 'deep', custom);
  assert.equal(state.durationMs, 90 * 60 * 1000);
});

test('getCircadianTheme and isNightHours follow time of day cleanly', () => {
  assert.equal(getCircadianTheme(new Date(2026, 11, 16, 10, 0)), 'stone');
  assert.equal(getCircadianTheme(new Date(2026, 11, 16, 17, 30)), 'evergreen');
  assert.equal(getCircadianTheme(new Date(2026, 11, 16, 22, 0)), 'twilight');
  assert.equal(getCircadianTheme(new Date(2026, 11, 16, 3, 0)), 'twilight');
  assert.equal(isNightHours(new Date(2026, 11, 16, 12, 0)), false);
  assert.equal(isNightHours(new Date(2026, 11, 16, 23, 0)), true);
});

test('parseTimeInput parses minutes, decimals, MM:SS, H:MM:SS, and unit suffixes cleanly', () => {
  assert.deepEqual(parseTimeInput('25'), { seconds: 1500, clamped: false });
  assert.deepEqual(parseTimeInput('1.5'), { seconds: 90, clamped: false });
  assert.deepEqual(parseTimeInput('15:30'), { seconds: 930, clamped: false });
  assert.deepEqual(parseTimeInput('0:45'), { seconds: 45, clamped: false });
  assert.deepEqual(parseTimeInput(':30'), { seconds: 30, clamped: false });
  assert.deepEqual(parseTimeInput('1:30:00'), { seconds: 5400, clamped: false });
  assert.deepEqual(parseTimeInput('1:05:30'), { seconds: 3930, clamped: false });
  assert.deepEqual(parseTimeInput('45m'), { seconds: 2700, clamped: false });
  assert.deepEqual(parseTimeInput('90s'), { seconds: 90, clamped: false });
  assert.deepEqual(parseTimeInput('1h'), { seconds: 3600, clamped: false });
  assert.deepEqual(parseTimeInput('1h 15m'), { seconds: 4500, clamped: false });
  assert.deepEqual(parseTimeInput('2m 30s'), { seconds: 150, clamped: false });
  assert.deepEqual(parseTimeInput('200'), { seconds: MAX_SECONDS, clamped: true });

  assert.equal(parseTimeInput(''), null);
  assert.equal(parseTimeInput('0'), null);
  assert.equal(parseTimeInput('0:00'), null);
  assert.equal(parseTimeInput('abc'), null);
  assert.equal(parseTimeInput('-5'), null);
  assert.equal(parseTimeInput('15:'), null);
  assert.equal(parseTimeInput(null), null);
});

test('setDurationSeconds sets custom timer durations and respects running guard and bounds', () => {
  let state = createTimerState('focus');
  state = setDurationSeconds(state, 930);
  assert.equal(state.durationMs, 930_000);
  assert.equal(state.remainingMs, 930_000);
  assert.equal(formatTime(getRemainingSeconds(state)), '15:30');

  // Clamps to MAX_SECONDS and MIN_SECONDS
  assert.equal(setDurationSeconds(state, 99999).durationMs, MAX_SECONDS * 1000);
  assert.equal(setDurationSeconds(state, 0.4).durationMs, MIN_SECONDS * 1000);

  // Ignores invalid values
  assert.equal(setDurationSeconds(state, 0).durationMs, 930_000);
  assert.equal(setDurationSeconds(state, -10).durationMs, 930_000);

  // Ignored while running
  const running = toggleRunning(state, 1000);
  assert.equal(setDurationSeconds(running, 300).durationMs, 930_000);
});
