export const PRESETS = {
  focus: { id: 'focus', label: 'Focus', minutes: 25, countsTowardTally: true },
  deep: { id: 'deep', label: 'Deep', minutes: 50, countsTowardTally: true },
  break: { id: 'break', label: 'Break', minutes: 5, countsTowardTally: false },
};

export const MIN_MINUTES = 1;
export const MAX_MINUTES = 120;

export function formatTime(totalSeconds) {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMinutesLabel(totalMinutes) {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

export function getDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createTimerState(presetId = 'focus') {
  const preset = PRESETS[presetId] || PRESETS.focus;
  const durationMs = preset.minutes * 60 * 1000;
  return {
    presetId: preset.id,
    durationMs,
    remainingMs: durationMs,
    running: false,
    endsAt: null,
    completedCycle: false,
  };
}

export function selectPreset(state, presetId) {
  const preset = PRESETS[presetId] || PRESETS.focus;
  const durationMs = preset.minutes * 60 * 1000;
  return {
    ...state,
    presetId: preset.id,
    durationMs,
    remainingMs: durationMs,
    running: false,
    endsAt: null,
    completedCycle: false,
  };
}

export function adjustMinutes(state, deltaMinutes) {
  if (state.running) return state;
  const currentMinutes = Math.round(state.durationMs / 60000);
  const nextMinutes = Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, currentMinutes + deltaMinutes));
  const durationMs = nextMinutes * 60 * 1000;
  return {
    ...state,
    durationMs,
    remainingMs: durationMs,
    endsAt: null,
    completedCycle: false,
  };
}

export function resetTimer(state) {
  return {
    ...state,
    remainingMs: state.durationMs,
    running: false,
    endsAt: null,
    completedCycle: false,
  };
}

export function toggleRunning(state, nowMs = Date.now()) {
  if (state.running) {
    const remainingMs = state.endsAt !== null ? Math.max(0, state.endsAt - nowMs) : state.remainingMs;
    return {
      ...state,
      remainingMs,
      running: false,
      endsAt: null,
      completedCycle: false,
    };
  }

  const baseRemaining = state.remainingMs <= 0 ? state.durationMs : state.remainingMs;
  return {
    ...state,
    remainingMs: baseRemaining,
    running: true,
    endsAt: nowMs + baseRemaining,
    completedCycle: false,
  };
}

export function syncTimer(state, nowMs = Date.now()) {
  if (!state.running || state.endsAt === null) {
    return { state, finished: false };
  }

  const remainingMs = state.endsAt - nowMs;
  if (remainingMs <= 0) {
    return {
      state: {
        ...state,
        remainingMs: 0,
        running: false,
        endsAt: null,
        completedCycle: true,
      },
      finished: true,
    };
  }

  return {
    state: {
      ...state,
      remainingMs,
    },
    finished: false,
  };
}

export function getNextPresetId(currentPresetId) {
  return currentPresetId === 'break' ? 'focus' : 'break';
}

export function getRemainingSeconds(state) {
  return Math.max(0, Math.ceil(state.remainingMs / 1000));
}

export function getProgressRatio(state) {
  if (state.durationMs <= 0) return 0;
  const elapsed = state.durationMs - state.remainingMs;
  return Math.min(1, Math.max(0, elapsed / state.durationMs));
}
