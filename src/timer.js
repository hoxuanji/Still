export const PRESETS = {
  focus: { id: 'focus', label: 'Focus', minutes: 25, countsTowardTally: true },
  deep: { id: 'deep', label: 'Deep', minutes: 50, countsTowardTally: true },
  break: { id: 'break', label: 'Break', minutes: 5, countsTowardTally: false },
};

export const DEFAULT_DURATIONS = {
  focus: PRESETS.focus.minutes,
  deep: PRESETS.deep.minutes,
  break: PRESETS.break.minutes,
};

export const MIN_MINUTES = 1;
export const MAX_MINUTES = 120;
export const MIN_SECONDS = 1;
export const MAX_SECONDS = MAX_MINUTES * 60;

export function normalizeDurations(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const clampMins = (val, fallback) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(num)));
  };
  return {
    focus: clampMins(src.focus, DEFAULT_DURATIONS.focus),
    deep: clampMins(src.deep, DEFAULT_DURATIONS.deep),
    break: clampMins(src.break, DEFAULT_DURATIONS.break),
  };
}

export function getPresetMinutes(presetId, durations = DEFAULT_DURATIONS) {
  const preset = PRESETS[presetId] || PRESETS.focus;
  const normalized = normalizeDurations(durations);
  return normalized[preset.id] || preset.minutes;
}

export function getCircadianTheme(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 7 && hour < 16) return 'stone';
  if (hour >= 16 && hour < 20) return 'evergreen';
  return 'twilight';
}

export function isNightHours(date = new Date()) {
  const hour = date.getHours();
  return hour >= 20 || hour < 7;
}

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

export function createTimerState(presetId = 'focus', durations = DEFAULT_DURATIONS) {
  const preset = PRESETS[presetId] || PRESETS.focus;
  const durationMs = getPresetMinutes(preset.id, durations) * 60 * 1000;
  return {
    presetId: preset.id,
    durationMs,
    remainingMs: durationMs,
    running: false,
    endsAt: null,
    completedCycle: false,
  };
}

export function selectPreset(state, presetId, durations = DEFAULT_DURATIONS) {
  const preset = PRESETS[presetId] || PRESETS.focus;
  const durationMs = getPresetMinutes(preset.id, durations) * 60 * 1000;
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

export function parseTimeInput(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const text = String(raw).trim().toLowerCase();
  if (!text) return null;

  let totalSeconds = null;

  if (text.includes(':')) {
    const parts = text.split(':').map((p) => p.trim());
    if (parts.length === 2) {
      const mins = parts[0] === '' ? 0 : Number(parts[0]);
      const secs = parts[1] === '' ? 0 : Number(parts[1]);
      if (
        Number.isFinite(mins) &&
        Number.isFinite(secs) &&
        mins >= 0 &&
        secs >= 0 &&
        /^\d*$/.test(parts[0]) &&
        /^\d+$/.test(parts[1])
      ) {
        totalSeconds = mins * 60 + secs;
      }
    } else if (parts.length === 3) {
      const hrs = parts[0] === '' ? 0 : Number(parts[0]);
      const mins = parts[1] === '' ? 0 : Number(parts[1]);
      const secs = parts[2] === '' ? 0 : Number(parts[2]);
      if (
        Number.isFinite(hrs) &&
        Number.isFinite(mins) &&
        Number.isFinite(secs) &&
        hrs >= 0 &&
        mins >= 0 &&
        secs >= 0 &&
        /^\d*$/.test(parts[0]) &&
        /^\d+$/.test(parts[1]) &&
        /^\d+$/.test(parts[2])
      ) {
        totalSeconds = hrs * 3600 + mins * 60 + secs;
      }
    }
  } else if (/[hms]/.test(text)) {
    const unitRe = /^(\d+(?:\.\d+)?\s*h)?\s*(\d+(?:\.\d+)?\s*m)?\s*(\d+(?:\.\d+)?\s*s)?$/;
    const match = text.match(unitRe);
    if (match && (match[1] || match[2] || match[3])) {
      const hrs = match[1] ? parseFloat(match[1]) : 0;
      const mins = match[2] ? parseFloat(match[2]) : 0;
      const secs = match[3] ? parseFloat(match[3]) : 0;
      if (Number.isFinite(hrs) && Number.isFinite(mins) && Number.isFinite(secs)) {
        totalSeconds = Math.round(hrs * 3600 + mins * 60 + secs);
      }
    }
  } else if (/^\d+(?:\.\d+)?$/.test(text)) {
    const mins = Number(text);
    if (Number.isFinite(mins)) {
      totalSeconds = Math.round(mins * 60);
    }
  }

  if (totalSeconds === null || !Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return null;
  }

  const rounded = Math.round(totalSeconds);
  const clamped = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, rounded));
  return {
    seconds: clamped,
    clamped: clamped !== rounded,
  };
}

export function setDurationSeconds(state, totalSeconds) {
  if (state.running) return state;
  const num = Number(totalSeconds);
  if (!Number.isFinite(num) || num <= 0) return state;
  const clampedSeconds = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(num)));
  const durationMs = clampedSeconds * 1000;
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
