export const BREATH_PATTERNS = {
  box: {
    id: 'box',
    label: '4–4–4–4',
    name: 'Box',
    phases: [
      { key: 'inhale', label: 'Inhale', seconds: 4, fromScale: 0.91, toScale: 1.07 },
      { key: 'hold-in', label: 'Hold', seconds: 4, fromScale: 1.07, toScale: 1.07 },
      { key: 'exhale', label: 'Exhale', seconds: 4, fromScale: 1.07, toScale: 0.91 },
      { key: 'hold-out', label: 'Hold', seconds: 4, fromScale: 0.91, toScale: 0.91 },
    ],
  },
  calm: {
    id: 'calm',
    label: '4–7–8',
    name: 'Calm',
    phases: [
      { key: 'inhale', label: 'Inhale', seconds: 4, fromScale: 0.91, toScale: 1.07 },
      { key: 'hold-in', label: 'Hold', seconds: 7, fromScale: 1.07, toScale: 1.07 },
      { key: 'exhale', label: 'Exhale', seconds: 8, fromScale: 1.07, toScale: 0.91 },
    ],
  },
};

function easeInOutSine(t) {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export function getPatternCycleMs(patternId = 'box') {
  const pattern = BREATH_PATTERNS[patternId] || BREATH_PATTERNS.box;
  return pattern.phases.reduce((sum, p) => sum + p.seconds * 1000, 0);
}

export function getBreathFrame(elapsedMs, patternId = 'box') {
  const pattern = BREATH_PATTERNS[patternId] || BREATH_PATTERNS.box;
  const totalMs = getPatternCycleMs(pattern.id);
  const clampedElapsed = Math.max(0, Number(elapsedMs) || 0);
  const cycleIndex = Math.floor(clampedElapsed / totalMs);
  let cursor = clampedElapsed % totalMs;

  for (let i = 0; i < pattern.phases.length; i++) {
    const phase = pattern.phases[i];
    const phaseMs = phase.seconds * 1000;
    if (cursor < phaseMs || i === pattern.phases.length - 1) {
      const rawProgress = Math.min(1, Math.max(0, cursor / phaseMs));
      const eased = easeInOutSine(rawProgress);
      const scale = phase.fromScale + (phase.toScale - phase.fromScale) * eased;
      const secondsLeft = Math.max(1, Math.ceil((phaseMs - cursor) / 1000));
      return {
        patternId: pattern.id,
        phaseIndex: i,
        phaseKey: phase.key,
        phaseLabel: phase.label,
        secondsLeft,
        phaseProgress: rawProgress,
        cycleProgress: (clampedElapsed % totalMs) / totalMs,
        scale,
        cycleIndex,
      };
    }
    cursor -= phaseMs;
  }

  return {
    patternId: pattern.id,
    phaseIndex: 0,
    phaseKey: 'inhale',
    phaseLabel: 'Inhale',
    secondsLeft: pattern.phases[0].seconds,
    phaseProgress: 0,
    cycleProgress: 0,
    scale: 0.91,
    cycleIndex: 0,
  };
}
