import test from 'node:test';
import assert from 'node:assert/strict';
import { BREATH_PATTERNS, getPatternCycleMs, getBreathFrame } from '../src/breath.js';

test('getPatternCycleMs computes exact totals for Box and Calm patterns', () => {
  assert.equal(getPatternCycleMs('box'), 16_000);
  assert.equal(getPatternCycleMs('calm'), 19_000);
  assert.equal(BREATH_PATTERNS.box.phases.length, 4);
  assert.equal(BREATH_PATTERNS.calm.phases.length, 3);
});

test('getBreathFrame transitions smoothly across inhale, hold, exhale, and rollover', () => {
  const start = getBreathFrame(0, 'box');
  assert.equal(start.phaseKey, 'inhale');
  assert.equal(start.secondsLeft, 4);
  assert.ok(start.scale >= 0.9 && start.scale <= 0.92);

  const midInhale = getBreathFrame(2000, 'box');
  assert.equal(midInhale.phaseKey, 'inhale');
  assert.equal(midInhale.secondsLeft, 2);
  assert.ok(midInhale.scale > start.scale);

  const hold = getBreathFrame(5000, 'box');
  assert.equal(hold.phaseKey, 'hold-in');
  assert.equal(hold.secondsLeft, 3);
  assert.equal(hold.scale, 1.07);

  const exhale = getBreathFrame(10_000, 'box');
  assert.equal(exhale.phaseKey, 'exhale');
  assert.equal(exhale.secondsLeft, 2);
  assert.ok(exhale.scale < 1.07 && exhale.scale > 0.91);

  const nextCycle = getBreathFrame(16_500, 'box');
  assert.equal(nextCycle.cycleIndex, 1);
  assert.equal(nextCycle.phaseKey, 'inhale');
});

test('getBreathFrame handles 4-7-8 Calm timing accurately', () => {
  const hold = getBreathFrame(8000, 'calm');
  assert.equal(hold.phaseKey, 'hold-in');
  assert.equal(hold.secondsLeft, 3);

  const exhale = getBreathFrame(15_000, 'calm');
  assert.equal(exhale.phaseKey, 'exhale');
  assert.equal(exhale.secondsLeft, 4);
});
