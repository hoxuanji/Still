export const SLEEP_PRESETS = {
  continuous: { id: 'continuous', label: 'All night', minutes: 0, continuous: true },
  nap: { id: 'nap', label: 'Nap', minutes: 45, continuous: false },
  bedtime: { id: 'bedtime', label: 'Bedtime', minutes: 120, continuous: false },
  overnight: { id: 'overnight', label: '8h Night', minutes: 480, continuous: false },
};

export const SLEEP_MIN_MINUTES = 5;
export const SLEEP_MAX_MINUTES = 720; // 12 hours
export const SLEEP_MIN_SECONDS = 1;
export const SLEEP_MAX_SECONDS = SLEEP_MAX_MINUTES * 60;
export const SLEEP_FADE_OPTIONS = [0, 1, 3, 5, 10];
export const DEFAULT_SLEEP_FADE_MINUTES = 3;

export function normalizeSleepFadeMinutes(val) {
  const num = Number(val);
  if (SLEEP_FADE_OPTIONS.includes(num)) return num;
  return DEFAULT_SLEEP_FADE_MINUTES;
}

export function formatSleepTime(totalSeconds) {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createSleepTimerState(presetId = 'continuous') {
  const preset = SLEEP_PRESETS[presetId] || SLEEP_PRESETS.continuous;
  const durationMs = preset.continuous ? 0 : preset.minutes * 60 * 1000;
  return {
    presetId: preset.id,
    continuous: Boolean(preset.continuous),
    durationMs,
    remainingMs: durationMs,
    elapsedMs: 0,
    running: false,
    startedAt: null,
    endsAt: null,
    completedCycle: false,
  };
}

export function selectSleepPreset(state, presetId) {
  return createSleepTimerState(presetId);
}

export function adjustSleepMinutes(state, deltaMinutes) {
  if (state.running || state.continuous) return state;
  const currentMinutes = Math.round(state.durationMs / 60000);
  const nextMinutes = Math.min(
    SLEEP_MAX_MINUTES,
    Math.max(SLEEP_MIN_MINUTES, currentMinutes + deltaMinutes)
  );
  const durationMs = nextMinutes * 60 * 1000;
  return {
    ...state,
    durationMs,
    remainingMs: durationMs,
    endsAt: null,
    completedCycle: false,
  };
}

export function parseSleepTimeInput(raw) {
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
  const clamped = Math.min(SLEEP_MAX_SECONDS, Math.max(SLEEP_MIN_SECONDS, rounded));
  return {
    seconds: clamped,
    clamped: clamped !== rounded,
  };
}

export function setSleepDurationSeconds(state, totalSeconds) {
  if (state.running || state.continuous) return state;
  const num = Number(totalSeconds);
  if (!Number.isFinite(num) || num <= 0) return state;
  const clampedSeconds = Math.min(SLEEP_MAX_SECONDS, Math.max(SLEEP_MIN_SECONDS, Math.round(num)));
  const durationMs = clampedSeconds * 1000;
  return {
    ...state,
    durationMs,
    remainingMs: durationMs,
    endsAt: null,
    completedCycle: false,
  };
}

export function resetSleepTimer(state) {
  return {
    ...state,
    remainingMs: state.continuous ? 0 : state.durationMs,
    elapsedMs: 0,
    running: false,
    startedAt: null,
    endsAt: null,
    completedCycle: false,
  };
}

export function toggleSleepRunning(state, nowMs = Date.now()) {
  if (state.continuous) {
    if (state.running) {
      const elapsedMs = state.startedAt !== null ? Math.max(0, nowMs - state.startedAt) : state.elapsedMs;
      return {
        ...state,
        elapsedMs,
        running: false,
        startedAt: null,
        completedCycle: false,
      };
    }
    return {
      ...state,
      running: true,
      startedAt: nowMs - state.elapsedMs,
      completedCycle: false,
    };
  }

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

export function syncSleepTimer(state, nowMs = Date.now()) {
  if (!state.running) {
    return { state, finished: false };
  }

  if (state.continuous) {
    const elapsedMs = state.startedAt !== null ? Math.max(0, nowMs - state.startedAt) : state.elapsedMs;
    return {
      state: {
        ...state,
        elapsedMs,
      },
      finished: false,
    };
  }

  if (state.endsAt === null) {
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

export function getSleepDisplaySeconds(state) {
  if (state.continuous) {
    return Math.max(0, Math.floor(state.elapsedMs / 1000));
  }
  return Math.max(0, Math.ceil(state.remainingMs / 1000));
}

export function getSleepProgressRatio(state) {
  if (state.continuous) {
    if (!state.running && state.elapsedMs === 0) return 0;
    // Gentle 60-minute dial sweep for overnight visual calm
    return ((state.elapsedMs % 3600000) / 3600000);
  }
  if (state.durationMs <= 0) return 0;
  const elapsed = state.durationMs - state.remainingMs;
  return Math.min(1, Math.max(0, elapsed / state.durationMs));
}

export function getSleepFadeRatio(state, fadeMinutes = DEFAULT_SLEEP_FADE_MINUTES) {
  if (state.continuous || !state.running || fadeMinutes <= 0 || state.durationMs <= 0) {
    return 1;
  }
  const requestedFadeMs = fadeMinutes * 60 * 1000;
  const effectiveFadeMs = Math.min(requestedFadeMs, state.durationMs * 0.35);
  if (effectiveFadeMs <= 0 || state.remainingMs > effectiveFadeMs) {
    return 1;
  }
  const frac = Math.max(0, Math.min(1, state.remainingMs / effectiveFadeMs));
  // Smooth equal-power cosine taper down to near-silence so baby never notices a step
  const eased = 0.5 - 0.5 * Math.cos(frac * Math.PI);
  return Math.max(0.005, eased);
}
