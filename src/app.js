import {
  PRESETS,
  DEFAULT_DURATIONS,
  normalizeDurations,
  getCircadianTheme,
  isNightHours,
  formatTime,
  formatMinutesLabel,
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
} from './timer.js';
import {
  SLEEP_PRESETS,
  SLEEP_FADE_OPTIONS,
  DEFAULT_SLEEP_FADE_MINUTES,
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
} from './sleep.js';
import { BREATH_PATTERNS, getBreathFrame } from './breath.js';
import {
  sanitizeSessions,
  addSession,
  getTodayStats,
  getLast7Days,
  exportSessionsCsv,
} from './history.js';
import {
  CHANNELS,
  SLEEP_CHANNELS,
  CHANNEL_IDS,
  SLEEP_CHANNEL_IDS,
  SCENES,
  SLEEP_SCENES,
  getChannelsForMode,
  getChannelIdsForMode,
  getScenesForMode,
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
} from './mix.js';
import { CHANNEL_ICONS, ACTION_ICONS } from './icons.js';
import { SoundscapeEngine } from './audio.js';

const STORAGE_KEYS = {
  appMode: 'still.appMode',
  theme: 'still.theme',
  intention: 'still.intention',
  notes: 'still.notes',
  sessions: 'still.sessions',
  mix: 'still.mix',
  sleepMix: 'still.sleepMix',
  studio: 'still.studio',
  customScenes: 'still.customScenes',
  sleepCustomScenes: 'still.sleepCustomScenes',
  masterVolume: 'still.masterVolume',
  prefs: 'still.prefs',
  sleepPrefs: 'still.sleepPrefs',
};

const THEMES = [
  { id: 'twilight', label: 'Twilight', metaColor: '#171622' },
  { id: 'evergreen', label: 'Evergreen', metaColor: '#101b19' },
  { id: 'stone', label: 'Stone', metaColor: '#c6bdb0' },
];

const LEGACY_THEME_MAP = {
  dusk: 'twilight',
  nocturne: 'twilight',
  ink: 'twilight',
  sage: 'evergreen',
  aurora: 'evergreen',
  moss: 'evergreen',
  linen: 'stone',
  alabaster: 'stone',
  paper: 'stone',
};

const RADIUS = 103;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = 130;
const FADE_WINDOW_MS = 15000;

const els = {
  metaThemeColor: document.getElementById('meta-theme-color'),
  brandMark: document.getElementById('brand-mark'),
  modeFocusBtn: document.getElementById('mode-focus-btn'),
  modeSleepBtn: document.getElementById('mode-sleep-btn'),
  nurseryDimBtn: document.getElementById('nursery-dim-btn'),
  nurseryDimIcon: document.getElementById('nursery-dim-icon'),
  touchLockBtn: document.getElementById('touch-lock-btn'),
  touchLockIcon: document.getElementById('touch-lock-icon'),
  dialWrap: document.getElementById('dial-wrap'),
  dialTicks: document.getElementById('dial-ticks'),
  dialProgress: document.getElementById('dial-progress'),
  dialBeadHalo: document.getElementById('dial-bead-halo'),
  dialBead: document.getElementById('dial-bead'),
  timeDisplay: document.getElementById('time-display'),
  timeInput: document.getElementById('time-input'),
  statusTag: document.getElementById('status-tag'),
  toggleBtn: document.getElementById('toggle-btn'),
  toggleIcon: document.getElementById('toggle-icon'),
  toggleLabel: document.getElementById('toggle-label'),
  resetBtn: document.getElementById('reset-btn'),
  breathPatternBtn: document.getElementById('breath-pattern-btn'),
  nextCycleBtn: document.getElementById('next-cycle-btn'),
  minusMin: document.getElementById('minus-min'),
  plusMin: document.getElementById('plus-min'),
  presetButtons: Array.from(document.querySelectorAll('#focus-preset-bar .preset-btn')),
  sleepPresetButtons: Array.from(document.querySelectorAll('#sleep-preset-bar .sleep-preset-btn')),
  intentionInput: document.getElementById('intention-input'),
  intentionClear: document.getElementById('intention-clear'),
  babySafeBtn: document.getElementById('baby-safe-btn'),
  babySafeIcon: document.getElementById('baby-safe-icon'),
  sleepFadeBtn: document.getElementById('sleep-fade-btn'),
  sleepFadeLabel: document.getElementById('sleep-fade-label'),
  wakeLockBtn: document.getElementById('wake-lock-btn'),
  wakeLockLabel: document.getElementById('wake-lock-label'),
  crySootheBtn: document.getElementById('cry-soothe-btn'),
  crySootheIcon: document.getElementById('cry-soothe-icon'),
  crySootheLabel: document.getElementById('cry-soothe-label'),
  nurseryTip: document.getElementById('nursery-tip'),
  tallyBtn: document.getElementById('tally-btn'),
  tallyDots: document.getElementById('tally-dots'),
  tallyLabel: document.getElementById('tally-label'),
  zenToggle: document.getElementById('zen-toggle'),
  themeToggle: document.getElementById('theme-toggle'),
  themeLabel: document.getElementById('theme-label'),
  notesBtn: document.getElementById('notes-btn'),
  settingsBtn: document.getElementById('settings-btn'),
  mixerTitle: document.getElementById('mixer-title'),
  footNote: document.getElementById('foot-note'),
  activeBadge: document.getElementById('active-badge'),
  resumeAudioBtn: document.getElementById('resume-audio-btn'),
  masterVolume: document.getElementById('master-volume'),
  muteBtn: document.getElementById('mute-btn'),
  studioBtn: document.getElementById('studio-btn'),
  shareMixBtn: document.getElementById('share-mix-btn'),
  clearMixBtn: document.getElementById('clear-mix-btn'),
  sceneStrip: document.getElementById('scene-strip'),
  channelsHost: document.getElementById('channels'),
  studioDialog: document.getElementById('studio-dialog'),
  spectrumCanvas: document.getElementById('spectrum-canvas'),
  eqPresets: document.getElementById('eq-presets'),
  ctrlEqLow: document.getElementById('ctrl-eq-low'),
  ctrlEqMid: document.getElementById('ctrl-eq-mid'),
  ctrlEqHigh: document.getElementById('ctrl-eq-high'),
  valEqLow: document.getElementById('val-eq-low'),
  valEqMid: document.getElementById('val-eq-mid'),
  valEqHigh: document.getElementById('val-eq-high'),
  ctrlSpace: document.getElementById('ctrl-space'),
  valSpace: document.getElementById('val-space'),
  ctrlWidth: document.getElementById('ctrl-width'),
  valWidth: document.getElementById('val-width'),
  ctrlDrift: document.getElementById('ctrl-drift'),
  maskPicker: document.getElementById('mask-picker'),
  maskNote: document.getElementById('mask-note'),
  ctrlMaskLevel: document.getElementById('ctrl-mask-level'),
  valMaskLevel: document.getElementById('val-mask-level'),
  binauralPicker: document.getElementById('binaural-picker'),
  ctrlBinauralLevel: document.getElementById('ctrl-binaural-level'),
  valBinauralLevel: document.getElementById('val-binaural-level'),
  pulsePicker: document.getElementById('pulse-picker'),
  resetStudioBtn: document.getElementById('reset-studio-btn'),
  notesDialog: document.getElementById('notes-dialog'),
  notesCount: document.getElementById('notes-count'),
  notesTextarea: document.getElementById('notes-textarea'),
  copyNotesBtn: document.getElementById('copy-notes-btn'),
  exportNotesBtn: document.getElementById('export-notes-btn'),
  clearNotesBtn: document.getElementById('clear-notes-btn'),
  historyDialog: document.getElementById('history-dialog'),
  historySummary: document.getElementById('history-summary'),
  rhythmChart: document.getElementById('rhythm-chart'),
  sessionList: document.getElementById('session-list'),
  exportCsvBtn: document.getElementById('export-csv-btn'),
  clearHistoryBtn: document.getElementById('clear-history-btn'),
  settingsDialog: document.getElementById('settings-dialog'),
  chimePicker: document.getElementById('chime-picker'),
  testChimeBtn: document.getElementById('test-chime-btn'),
  prefFadeOut: document.getElementById('pref-fade-out'),
  prefAutoTheme: document.getElementById('pref-auto-theme'),
  durFocus: document.getElementById('dur-focus'),
  durDeep: document.getElementById('dur-deep'),
  durBreak: document.getElementById('dur-break'),
  prefAutoCycle: document.getElementById('pref-auto-cycle'),
  prefNotifications: document.getElementById('pref-notifications'),
  notifDesc: document.getElementById('notif-desc'),
  touchLockOverlay: document.getElementById('touch-lock-overlay'),
  lockBadgeIcon: document.getElementById('lock-badge-icon'),
  lockTimeDisplay: document.getElementById('lock-time-display'),
  lockStatusLabel: document.getElementById('lock-status-label'),
  unlockHoldBtn: document.getElementById('unlock-hold-btn'),
  unlockHoldFill: document.getElementById('unlock-hold-fill'),
  unlockHoldLabel: document.getElementById('unlock-hold-label'),
  toast: document.getElementById('toast'),
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore private-mode or quota issues
  }
}

const storedPrefs = readStorage(STORAGE_KEYS.prefs, {});
let prefs = {
  chime: 'bowl',
  fadeOut: true,
  autoTheme: false,
  autoCycle: false,
  notifications: false,
  ...storedPrefs,
  durations: normalizeDurations(storedPrefs?.durations || DEFAULT_DURATIONS),
};

const storedSleepPrefs = readStorage(STORAGE_KEYS.sleepPrefs, {});
let sleepPrefs = {
  babySafe: storedSleepPrefs?.babySafe !== undefined ? Boolean(storedSleepPrefs.babySafe) : true,
  fadeMinutes: normalizeSleepFadeMinutes(storedSleepPrefs?.fadeMinutes ?? DEFAULT_SLEEP_FADE_MINUTES),
  nurseryDim: Boolean(storedSleepPrefs?.nurseryDim),
};

const audio = new SoundscapeEngine();
let appMode = 'focus'; // 'focus' | 'sleep'
let timer = createTimerState('focus', prefs.durations);
let sleepTimer = createSleepTimerState('continuous');
let deskMode = 'timer'; // 'timer' | 'breathe' (Focus mode only)
let editingTime = false;
let timeEditInitialValue = '';
let breathPatternId = 'box';
let breathRunning = false;
let breathStartedAt = 0;
let breathPausedElapsed = 0;
let breathLastPhaseKey = null;
let breathRafId = null;

let tickerId = null;
let toastTimer = null;
let spectrumRafId = null;
let zenMode = false;
let touchLocked = false;
let unlockHoldTimerId = null;
let unlockHoldStartMs = 0;
const UNLOCK_HOLD_MS = 1000;
let wakeLockSentinel = null;
let wakeLockWanted = false;

let sessions = sanitizeSessions(readStorage(STORAGE_KEYS.sessions, []));
let customScenes = sanitizeCustomScenes(readStorage(STORAGE_KEYS.customScenes, []), CHANNEL_IDS);
let sleepCustomScenes = sanitizeCustomScenes(
  readStorage(STORAGE_KEYS.sleepCustomScenes, []),
  SLEEP_CHANNEL_IDS
);
const DEFAULT_SLEEP_MIX = SLEEP_SCENES[2].mix; // Soft white: ready for immediate 1-tap sleep playback
let focusMix = normalizeMix({}, CHANNEL_IDS);
let sleepMix = normalizeMix(DEFAULT_SLEEP_MIX, SLEEP_CHANNEL_IDS);
const rememberedLevels = {};

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-visible');
  }, 2400);
}

function setSliderFill(inputEl, pct) {
  inputEl.style.setProperty('--fill', `${Math.max(0, Math.min(100, pct))}%`);
}

function setRangeFillByMinMax(inputEl, value) {
  const min = Number(inputEl.min);
  const max = Number(inputEl.max);
  const pct = max > min ? ((Number(value) - min) / (max - min)) * 100 : 0;
  setSliderFill(inputEl, pct);
}

function formatDb(val) {
  const num = Number(val);
  if (num > 0) return `+${num} dB`;
  return `${num} dB`;
}

function buildDialTicks() {
  const ns = 'http://www.w3.org/2000/svg';
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2;
    const isMajor = i % 5 === 0;
    const inner = isMajor ? 113 : 116;
    const outer = 119.5;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', (CENTER + Math.cos(angle) * inner).toFixed(2));
    line.setAttribute('y1', (CENTER + Math.sin(angle) * inner).toFixed(2));
    line.setAttribute('x2', (CENTER + Math.cos(angle) * outer).toFixed(2));
    line.setAttribute('y2', (CENTER + Math.sin(angle) * outer).toFixed(2));
    if (isMajor) line.classList.add('is-major');
    frag.appendChild(line);
  }
  els.dialTicks.appendChild(frag);
}

function applyTheme(themeId, { persist = true } = {}) {
  const mapped = LEGACY_THEME_MAP[themeId] || themeId;
  const theme = THEMES.find((t) => t.id === mapped) || THEMES[0];
  document.documentElement.setAttribute('data-theme', theme.id);
  els.themeLabel.textContent = theme.label;
  syncMetaThemeColor(theme.metaColor);
  if (persist) {
    writeStorage(STORAGE_KEYS.theme, theme.id);
  }
}

function syncMetaThemeColor(fallbackColor = null) {
  if (!els.metaThemeColor) return;
  if (appMode === 'sleep' && sleepPrefs.nurseryDim) {
    els.metaThemeColor.setAttribute('content', '#070303');
    return;
  }
  const current = document.documentElement.getAttribute('data-theme') || 'twilight';
  const theme = THEMES.find((t) => t.id === current) || THEMES[0];
  els.metaThemeColor.setAttribute('content', fallbackColor || theme.metaColor);
}

function saveSleepPrefs() {
  writeStorage(STORAGE_KEYS.sleepPrefs, sleepPrefs);
}

function syncNurseryUI() {
  const dimActive = appMode === 'sleep' && Boolean(sleepPrefs.nurseryDim);
  document.documentElement.setAttribute('data-nursery-dim', String(dimActive));
  els.nurseryDimBtn.setAttribute('aria-pressed', String(dimActive));
  els.nurseryDimBtn.classList.toggle('is-active', dimActive);
  syncMetaThemeColor();

  els.babySafeBtn.setAttribute('aria-pressed', String(Boolean(sleepPrefs.babySafe)));
  els.babySafeBtn.classList.toggle('is-active', Boolean(sleepPrefs.babySafe));

  const fadeMins = sleepPrefs.fadeMinutes;
  els.sleepFadeLabel.textContent = fadeMins > 0 ? `Fade ${fadeMins}m` : 'Fade off';
  els.sleepFadeBtn.classList.toggle('is-active', fadeMins > 0 && !sleepTimer.continuous);
  els.sleepFadeBtn.disabled = sleepTimer.continuous;

  const wakeActive = Boolean(wakeLockSentinel);
  els.wakeLockBtn.setAttribute('aria-pressed', String(wakeActive));
  els.wakeLockBtn.classList.toggle('is-active', wakeActive);
  els.wakeLockLabel.textContent = wakeActive ? 'Awake on' : 'Keep awake';

  els.crySootheBtn.setAttribute('aria-pressed', String(Boolean(audio.crySootheEnabled)));
  els.crySootheBtn.classList.toggle('is-active', Boolean(audio.crySootheEnabled));
  els.crySootheBtn.classList.toggle('is-soothing', Boolean(audio.crySootheActive));
  els.crySootheLabel.textContent = audio.crySootheActive ? 'Soothing…' : 'Cry soothe';
}

async function acquireWakeLock({ silent = false } = {}) {
  if (!('wakeLock' in navigator) || !navigator.wakeLock?.request) {
    if (!silent) showToast('Screen Wake Lock unavailable in this browser');
    wakeLockWanted = false;
    syncNurseryUI();
    return false;
  }
  try {
    if (wakeLockSentinel) {
      await wakeLockSentinel.release().catch(() => {});
      wakeLockSentinel = null;
    }
    const sentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel = sentinel;
    sentinel.addEventListener('release', () => {
      if (wakeLockSentinel === sentinel) {
        wakeLockSentinel = null;
        syncNurseryUI();
      }
    });
    syncNurseryUI();
    return true;
  } catch {
    wakeLockWanted = false;
    syncNurseryUI();
    if (!silent) showToast('Could not keep screen awake');
    return false;
  }
}

async function releaseWakeLock() {
  if (wakeLockSentinel) {
    const prev = wakeLockSentinel;
    wakeLockSentinel = null;
    await prev.release().catch(() => {});
  }
  syncNurseryUI();
}

function updateMediaSession() {
  if (!('mediaSession' in navigator)) return;
  try {
    const isSleep = appMode === 'sleep';
    const isPlaying = isSleep
      ? sleepTimer.running || (audio.isRunning() && !audio.paused && !audio.muted)
      : timer.running || breathRunning || (audio.isRunning() && !audio.paused && !audio.muted);

    if (typeof MediaMetadata === 'function') {
      const activeScene = findMatchingSceneLabel();
      const title = isSleep
        ? activeScene
          ? `${activeScene} · Infant Sleep`
          : 'Still · Infant Sleep'
        : activeScene
          ? `${activeScene} · Focus`
          : 'Still · Focus Desk';
      const icon192 = new URL('./assets/icon-192.png', window.location.href).href;
      const icon512 = new URL('./assets/icon-512.png', window.location.href).href;
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist: isSleep ? 'Still Offline White Noise' : 'Still Soundscape Studio',
        album: isSleep ? 'Nursery Sleep Soundscape' : 'Quiet Focus Desk',
        artwork: [
          { src: icon192, sizes: '192x192', type: 'image/png' },
          { src: icon512, sizes: '512x512', type: 'image/png' },
        ],
      });
    }
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

    // Sync Lock Screen / Android Notification Shade progress with real session duration
    // (prevents showing the keep-alive WAV's 12s loop bar)
    if (typeof navigator.mediaSession.setPositionState === 'function') {
      try {
        if (isSleep && !sleepTimer.continuous && sleepTimer.durationMs > 0) {
          const duration = Math.max(1, sleepTimer.durationMs / 1000);
          const remaining = Math.max(0, Math.min(duration, sleepTimer.remainingMs / 1000));
          const position = Math.max(0, Math.min(duration, duration - remaining));
          navigator.mediaSession.setPositionState({
            duration,
            playbackRate: sleepTimer.running ? 1 : 0,
            position,
          });
        } else if (!isSleep && deskMode === 'timer' && timer.durationMs > 0) {
          const duration = Math.max(1, timer.durationMs / 1000);
          const remaining = Math.max(0, Math.min(duration, timer.remainingMs / 1000));
          const position = Math.max(0, Math.min(duration, duration - remaining));
          navigator.mediaSession.setPositionState({
            duration,
            playbackRate: timer.running ? 1 : 0,
            position,
          });
        } else {
          // Continuous "All night" stream or Breathe mode -> hide finite progress bar
          navigator.mediaSession.setPositionState();
        }
      } catch {
        // Ignore browsers with strict or partial setPositionState support
      }
    }
  } catch {
    // Ignore restricted MediaSession implementations
  }
}

function initMediaSessionHandlers() {
  if (!('mediaSession' in navigator)) return;
  const safeSet = (action, handler) => {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // Unsupported media action
    }
  };
  safeSet('play', () => {
    if (appMode === 'sleep') {
      if (!sleepTimer.running) handleToggle();
    } else if (deskMode === 'breathe') {
      if (!breathRunning) handleToggle();
    } else if (!timer.running) {
      handleToggle();
    }
  });
  safeSet('pause', () => {
    if (appMode === 'sleep') {
      if (sleepTimer.running) handleToggle();
      else audio.pause({ fadeSeconds: 0.25 });
    } else if (deskMode === 'breathe') {
      if (breathRunning) handleToggle();
    } else if (timer.running) {
      handleToggle();
    } else {
      audio.pause({ fadeSeconds: 0.14 });
    }
    updateMediaSession();
  });
  safeSet('stop', () => {
    handleReset();
    updateMediaSession();
  });
}

function updateTouchLockReadout() {
  if (!touchLocked) return;
  const secs = getSleepDisplaySeconds(sleepTimer);
  const formatted = sleepTimer.continuous && !sleepTimer.running && secs === 0
    ? '∞'
    : formatSleepTime(secs);
  els.lockTimeDisplay.textContent = formatted;
  els.lockStatusLabel.textContent = els.statusTag.textContent || 'Playing · All night';
}

function setTouchLock(locked) {
  touchLocked = Boolean(locked);
  cancelUnlockHold();
  els.touchLockOverlay.classList.toggle('is-hidden', !touchLocked);
  document.documentElement.setAttribute('data-touch-locked', String(touchLocked));
  if (touchLocked) {
    updateTouchLockReadout();
    els.unlockHoldBtn.focus();
  }
}

function cancelUnlockHold() {
  if (unlockHoldTimerId !== null) {
    cancelAnimationFrame(unlockHoldTimerId);
    unlockHoldTimerId = null;
  }
  unlockHoldStartMs = 0;
  els.unlockHoldFill.style.setProperty('--unlock-progress', '0%');
  els.unlockHoldLabel.textContent = 'Hold to unlock';
}

function startUnlockHold() {
  if (!touchLocked || unlockHoldTimerId !== null) return;
  unlockHoldStartMs = performance.now();
  els.unlockHoldLabel.textContent = 'Keep holding…';
  const tick = () => {
    if (!touchLocked || !unlockHoldStartMs) {
      cancelUnlockHold();
      return;
    }
    const elapsed = performance.now() - unlockHoldStartMs;
    const pct = Math.min(100, (elapsed / UNLOCK_HOLD_MS) * 100);
    els.unlockHoldFill.style.setProperty('--unlock-progress', `${pct.toFixed(1)}%`);
    if (elapsed >= UNLOCK_HOLD_MS) {
      setTouchLock(false);
      showToast('Screen unlocked');
      return;
    }
    unlockHoldTimerId = requestAnimationFrame(tick);
  };
  unlockHoldTimerId = requestAnimationFrame(tick);
}

function syncCircadian() {
  const now = new Date();
  audio.setCircadianNight(prefs.autoTheme && isNightHours(now));
  if (prefs.autoTheme) {
    applyTheme(getCircadianTheme(now), { persist: false });
  }
}

function cycleTheme() {
  if (appMode === 'sleep' && sleepPrefs.nurseryDim) {
    sleepPrefs.nurseryDim = false;
    saveSleepPrefs();
    syncNurseryUI();
  }
  if (prefs.autoTheme) {
    prefs.autoTheme = false;
    savePrefs();
    syncPrefsUI();
    audio.setCircadianNight(false);
  }
  const current = document.documentElement.getAttribute('data-theme') || 'twilight';
  const idx = THEMES.findIndex((t) => t.id === current);
  const next = THEMES[(idx + 1) % THEMES.length];
  applyTheme(next.id);
}

function initTheme() {
  if (prefs.autoTheme) {
    syncCircadian();
  } else {
    const saved = readStorage(STORAGE_KEYS.theme, null);
    applyTheme(saved || 'twilight');
  }
  setInterval(syncCircadian, 10 * 60 * 1000);
}

function setZenMode(enabled) {
  zenMode = Boolean(enabled);
  document.documentElement.setAttribute('data-zen', String(zenMode));
  els.zenToggle.setAttribute('aria-pressed', String(zenMode));
  els.zenToggle.classList.toggle('is-active', zenMode);
}

function setDialArc(progress, running) {
  const clamped = Math.min(1, Math.max(0, progress));
  const offset = CIRCUMFERENCE * (1 - clamped);
  els.dialProgress.style.strokeDasharray = `${CIRCUMFERENCE}`;
  els.dialProgress.style.strokeDashoffset = `${offset}`;
  els.dialProgress.classList.toggle('is-zero', clamped <= 0.0005);

  const angle = clamped * Math.PI * 2;
  const bx = (CENTER + Math.cos(angle) * RADIUS).toFixed(2);
  const by = (CENTER + Math.sin(angle) * RADIUS).toFixed(2);
  els.dialBead.setAttribute('cx', bx);
  els.dialBead.setAttribute('cy', by);
  els.dialBeadHalo.setAttribute('cx', bx);
  els.dialBeadHalo.setAttribute('cy', by);

  els.dialWrap.classList.toggle('is-running', running);
  els.brandMark.classList.toggle('is-pulsing', running);
  document.documentElement.setAttribute('data-running', String(running));
}

function setToggleButton(iconKey, label) {
  if (els.toggleIcon.dataset.icon !== iconKey) {
    els.toggleIcon.dataset.icon = iconKey;
    els.toggleIcon.innerHTML = ACTION_ICONS[iconKey] || '';
  }
  if (els.toggleLabel.textContent !== label) {
    els.toggleLabel.textContent = label;
  }
}

/* Dial-Native Breathing Mode */
function stopBreathLoop() {
  if (breathRafId !== null) {
    cancelAnimationFrame(breathRafId);
    breathRafId = null;
  }
}

function renderBreathFrame(frame = null) {
  const pattern = BREATH_PATTERNS[breathPatternId] || BREATH_PATTERNS.box;
  els.breathPatternBtn.textContent = pattern.label;
  els.breathPatternBtn.classList.remove('is-hidden');
  els.resetBtn.classList.add('is-hidden');
  els.nextCycleBtn.classList.add('is-hidden');
  els.minusMin.disabled = true;
  els.plusMin.disabled = true;
  els.timeDisplay.classList.remove('is-editable');
  els.timeDisplay.setAttribute('aria-disabled', 'true');
  els.timeDisplay.tabIndex = -1;
  els.timeDisplay.title = '';

  els.presetButtons.forEach((btn) => {
    const active = btn.dataset.preset === 'breathe';
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if (breathRunning && frame) {
    els.dialWrap.style.setProperty('--breath-scale', frame.scale.toFixed(4));
    els.timeDisplay.textContent = frame.phaseLabel;
    els.statusTag.textContent = `${frame.secondsLeft}s`;
    setDialArc(frame.phaseProgress, true);
    setToggleButton('pause', 'Pause');
    document.title = `${frame.phaseLabel} · Still`;
  } else {
    const isBreathPaused = breathPausedElapsed > 0;
    els.dialWrap.style.setProperty('--breath-scale', '1');
    els.timeDisplay.textContent = pattern.name;
    els.statusTag.textContent = isBreathPaused ? 'Paused' : pattern.label;
    setDialArc(0, false);
    setToggleButton('play', isBreathPaused ? 'Resume' : 'Start');
    document.title = 'Breathe · Still';
  }
}

function runBreathLoop() {
  stopBreathLoop();
  const step = () => {
    if (deskMode !== 'breathe' || !breathRunning) {
      stopBreathLoop();
      return;
    }
    const elapsed = performance.now() - breathStartedAt;
    const frame = getBreathFrame(elapsed, breathPatternId);
    if (frame.phaseKey !== breathLastPhaseKey) {
      breathLastPhaseKey = frame.phaseKey;
      audio.playBreathCue(frame.phaseKey);
    }
    renderBreathFrame(frame);
    breathRafId = requestAnimationFrame(step);
  };
  breathRafId = requestAnimationFrame(step);
}

function enterBreatheMode() {
  closeTimeEditor();
  stopLoop();
  if (timer.running) {
    timer = toggleRunning(timer, Date.now());
    audio.pause({ fadeSeconds: 0.14 });
  }
  audio.setSessionFade(1, 0.4);
  deskMode = 'breathe';
  breathRunning = false;
  breathPausedElapsed = 0;
  breathLastPhaseKey = null;
  document.documentElement.setAttribute('data-mode', 'breathe');
  renderBreathFrame(null);
  updateMixerChrome();
}

function exitBreatheMode() {
  stopBreathLoop();
  breathRunning = false;
  breathPausedElapsed = 0;
  breathLastPhaseKey = null;
  deskMode = 'timer';
  document.documentElement.setAttribute('data-mode', 'timer');
  els.dialWrap.style.setProperty('--breath-scale', '1');
  els.breathPatternBtn.classList.add('is-hidden');
  els.resetBtn.classList.remove('is-hidden');
}

function toggleBreathRunning() {
  if (breathRunning) {
    breathPausedElapsed = performance.now() - breathStartedAt;
    breathRunning = false;
    stopBreathLoop();
    audio.pause({ fadeSeconds: 0.14 });
    renderBreathFrame(null);
  } else {
    breathRunning = true;
    breathStartedAt = performance.now() - breathPausedElapsed;
    breathLastPhaseKey = null;
    audio.resume({ fadeSeconds: 0.28 });
    unlockAudioIfNeeded();
    audio.setSessionFade(1, 0.4);
    runBreathLoop();
  }
  updateMixerChrome();
}

/* Session Tally & Focus Rhythm */
function renderTally() {
  const stats = getTodayStats(sessions);
  const maxDots = 4;
  const filled = Math.min(maxDots, stats.count);
  els.tallyDots.innerHTML = '';
  for (let i = 0; i < maxDots; i++) {
    const dot = document.createElement('span');
    dot.className = i < filled ? 'tally-dot' : 'tally-dot is-empty';
    els.tallyDots.appendChild(dot);
  }
  els.tallyLabel.textContent =
    stats.totalMinutes > 0
      ? `${stats.count} · ${formatMinutesLabel(stats.totalMinutes)}`
      : `${stats.count} today`;
}

function renderHistoryDialog() {
  const stats = getTodayStats(sessions);
  els.historySummary.textContent = `${stats.count} ${stats.count === 1 ? 'session' : 'sessions'} · ${formatMinutesLabel(stats.totalMinutes)} today`;

  const days = getLast7Days(sessions);
  const maxMins = Math.max(25, ...days.map((d) => d.minutes));
  els.rhythmChart.innerHTML = '';

  days.forEach((day) => {
    const col = document.createElement('div');
    col.className = day.isToday ? 'rhythm-col is-today' : 'rhythm-col';
    col.title = `${day.date}: ${day.count} sessions (${formatMinutesLabel(day.minutes)})`;

    const minsLabel = document.createElement('span');
    minsLabel.className = 'rhythm-mins';
    minsLabel.textContent = day.minutes > 0 ? formatMinutesLabel(day.minutes) : '';

    const track = document.createElement('div');
    track.className = 'rhythm-bar-track';

    const bar = document.createElement('div');
    bar.className = day.minutes > 0 ? 'rhythm-bar has-value' : 'rhythm-bar';
    const pct = day.minutes > 0 ? Math.max(14, Math.round((day.minutes / maxMins) * 100)) : 6;
    bar.style.height = `${pct}%`;

    const label = document.createElement('span');
    label.className = 'rhythm-day';
    label.textContent = day.label;

    track.appendChild(bar);
    col.append(minsLabel, track, label);
    els.rhythmChart.appendChild(col);
  });

  els.sessionList.innerHTML = '';
  if (stats.sessions.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'session-empty';
    empty.textContent = 'No completed focus sessions yet today.';
    els.sessionList.appendChild(empty);
    return;
  }

  stats.sessions.forEach((entry) => {
    const li = document.createElement('li');
    li.className = 'session-item';

    const main = document.createElement('span');
    main.className = 'session-item-main';
    main.textContent = entry.intention || `${PRESETS[entry.presetId]?.label || 'Focus'} session`;

    const timeStr = new Date(entry.completedAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const meta = document.createElement('span');
    meta.className = 'session-item-meta';
    meta.textContent = `${entry.minutes}m · ${timeStr}`;

    li.append(main, meta);
    els.sessionList.appendChild(li);
  });
}

/* Inline Timer Typing */
function isSessionPaused() {
  if (appMode === 'sleep') {
    if (sleepTimer.continuous) {
      return !sleepTimer.running && sleepTimer.elapsedMs > 0;
    }
    return (
      !sleepTimer.running &&
      (sleepTimer.completedCycle || sleepTimer.remainingMs < sleepTimer.durationMs)
    );
  }
  if (deskMode === 'breathe') {
    return !breathRunning && breathPausedElapsed > 0;
  }
  return !timer.running && (timer.completedCycle || timer.remainingMs < timer.durationMs);
}

function isInActiveSessionFade() {
  if (audio.hasHardwareFade) return true;
  if (appMode === 'sleep') {
    return Boolean(
      sleepTimer.running &&
      !sleepTimer.continuous &&
      getSleepFadeRatio(sleepTimer, sleepPrefs.fadeMinutes) < 0.999
    );
  }
  return Boolean(
    deskMode === 'timer' &&
    timer.running &&
    prefs.fadeOut &&
    timer.durationMs > FADE_WINDOW_MS &&
    timer.remainingMs <= FADE_WINDOW_MS
  );
}

function openTimeEditor() {
  if (editingTime) return;
  if (appMode === 'sleep') {
    if (sleepTimer.continuous || sleepTimer.running) return;
    editingTime = true;
    const displaySecs = sleepTimer.completedCycle
      ? Math.round(sleepTimer.durationMs / 1000)
      : getSleepDisplaySeconds(sleepTimer);
    timeEditInitialValue = formatSleepTime(displaySecs);
    els.timeInput.value = timeEditInitialValue;
    els.timeInput.placeholder = '45:00';
    els.timeDisplay.classList.add('is-hidden');
    els.timeInput.classList.remove('is-hidden');
    els.timeInput.focus();
    els.timeInput.select();
    return;
  }
  if (deskMode !== 'timer' || timer.running) return;
  editingTime = true;
  const displaySecs = timer.completedCycle
    ? Math.round(timer.durationMs / 1000)
    : getRemainingSeconds(timer);
  timeEditInitialValue = formatTime(displaySecs);
  els.timeInput.value = timeEditInitialValue;
  els.timeInput.placeholder = '25:00';
  els.timeDisplay.classList.add('is-hidden');
  els.timeInput.classList.remove('is-hidden');
  els.timeInput.focus();
  els.timeInput.select();
}

function closeTimeEditor({ restoreFocus = false } = {}) {
  if (!editingTime) return;
  editingTime = false;
  els.timeInput.classList.add('is-hidden');
  els.timeDisplay.classList.remove('is-hidden');
  if (restoreFocus) {
    els.timeDisplay.focus();
  }
}

function commitTimeEditor({ restoreFocus = false } = {}) {
  if (!editingTime) return;
  const raw = els.timeInput.value.trim();
  const initial = timeEditInitialValue;
  closeTimeEditor({ restoreFocus });

  if (!raw || raw === initial) {
    renderActiveDial();
    return;
  }

  if (appMode === 'sleep') {
    const parsed = parseSleepTimeInput(raw);
    if (!parsed) {
      showToast('Type duration (e.g. 45, 2h, or 8:00:00)');
      renderActiveDial();
      return;
    }
    sleepTimer = setSleepDurationSeconds(sleepTimer, parsed.seconds);
    renderActiveDial();
    const label = formatSleepTime(parsed.seconds);
    showToast(parsed.clamped ? `Sleep timer clamped to ${label}` : `Sleep timer set to ${label}`);
    return;
  }

  const parsed = parseTimeInput(raw);
  if (!parsed) {
    showToast('Type minutes (e.g. 25) or MM:SS (e.g. 15:30)');
    renderActiveDial();
    return;
  }

  timer = setDurationSeconds(timer, parsed.seconds);
  renderActiveDial();
  const label = formatTime(parsed.seconds);
  showToast(parsed.clamped ? `Timer clamped to ${label}` : `Timer set to ${label}`);
}

function renderActiveDial() {
  if (appMode === 'sleep') {
    renderSleepTimer();
  } else {
    renderTimer();
  }
}

function renderSleepTimer() {
  els.breathPatternBtn.classList.add('is-hidden');
  els.nextCycleBtn.classList.add('is-hidden');
  els.resetBtn.classList.remove('is-hidden');
  document.documentElement.setAttribute('data-mode', 'timer');
  els.dialWrap.style.setProperty('--breath-scale', '1');

  const secs = getSleepDisplaySeconds(sleepTimer);
  const showInfinity = sleepTimer.continuous && !sleepTimer.running && secs === 0;
  const formatted = showInfinity ? '∞' : formatSleepTime(secs);

  els.timeDisplay.textContent = formatted;
  els.timeDisplay.classList.toggle('is-infinity', showInfinity);
  els.timeDisplay.classList.toggle('is-long-time', !showInfinity && formatted.length >= 7);

  const editable = !sleepTimer.continuous && !sleepTimer.running;
  els.timeDisplay.classList.toggle('is-editable', editable);
  els.timeDisplay.setAttribute('aria-disabled', String(!editable));
  els.timeDisplay.tabIndex = editable ? 0 : -1;
  els.timeDisplay.setAttribute(
    'aria-label',
    sleepTimer.continuous
      ? `Continuous sleep playback, elapsed ${showInfinity ? '00:00' : formatted}`
      : editable
        ? `Edit sleep timer duration, currently ${formatted}`
        : `Sleep time remaining ${formatted}`
  );
  els.timeDisplay.title = editable ? 'Click to type sleep timer (e.g. 90, 3h, or 8:00:00)' : '';

  const progress = getSleepProgressRatio(sleepTimer);
  setDialArc(progress, sleepTimer.running);

  const isPausedMidway = sleepTimer.continuous
    ? !sleepTimer.running && sleepTimer.elapsedMs > 0
    : !sleepTimer.running && !sleepTimer.completedCycle && sleepTimer.remainingMs < sleepTimer.durationMs;
  const isUntouched = sleepTimer.continuous
    ? !sleepTimer.running && sleepTimer.elapsedMs === 0
    : !sleepTimer.running && !sleepTimer.completedCycle && sleepTimer.remainingMs === sleepTimer.durationMs;

  if (sleepTimer.running) {
    setToggleButton('pause', 'Pause');
  } else if (sleepTimer.completedCycle) {
    setToggleButton('restart', 'Restart');
  } else {
    setToggleButton('play', isPausedMidway ? 'Resume' : 'Start');
  }

  els.resetBtn.classList.toggle('is-idle', isUntouched);

  const inSleepFade = isInActiveSessionFade();
  if (sleepTimer.continuous) {
    if (sleepTimer.running) {
      els.statusTag.textContent = 'All night · ∞';
    } else if (isPausedMidway) {
      els.statusTag.textContent = 'Paused';
    } else {
      els.statusTag.textContent = 'All night';
    }
  } else if (sleepTimer.running && sleepTimer.endsAt !== null) {
    if (inSleepFade) {
      els.statusTag.textContent = 'Fading out';
    } else {
      const endStr = new Date(sleepTimer.endsAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      els.statusTag.textContent = `Fades ${endStr}`;
    }
  } else if (sleepTimer.completedCycle) {
    els.statusTag.textContent = 'Faded out';
  } else if (isPausedMidway) {
    els.statusTag.textContent = 'Paused';
  } else {
    els.statusTag.textContent = 'No chime';
  }

  els.minusMin.textContent = '−5';
  els.plusMin.textContent = '+5';
  els.minusMin.setAttribute('aria-label', 'Subtract 5 minutes');
  els.plusMin.setAttribute('aria-label', 'Add 5 minutes');
  els.minusMin.disabled = sleepTimer.running || sleepTimer.continuous;
  els.plusMin.disabled = sleepTimer.running || sleepTimer.continuous;

  els.sleepPresetButtons.forEach((btn) => {
    const active = btn.dataset.sleepPreset === sleepTimer.presetId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  syncNurseryUI();
  updateTouchLockReadout();

  if (sleepTimer.running) {
    document.title = sleepTimer.continuous ? `Sleep ${formatted} · Still` : `${formatted} Sleep · Still`;
  } else if (sleepTimer.completedCycle) {
    document.title = 'Asleep · Still';
  } else {
    document.title = 'Sleep · Still';
  }
}

function renderTimer() {
  if (deskMode === 'breathe') {
    els.timeDisplay.classList.remove('is-long-time', 'is-infinity');
    renderBreathFrame(null);
    return;
  }

  els.breathPatternBtn.classList.add('is-hidden');
  els.resetBtn.classList.remove('is-hidden');
  els.timeDisplay.classList.remove('is-long-time', 'is-infinity');

  const secs = getRemainingSeconds(timer);
  const formatted = formatTime(secs);
  els.timeDisplay.textContent = formatted;

  const editable = !timer.running;
  els.timeDisplay.classList.toggle('is-editable', editable);
  els.timeDisplay.setAttribute('aria-disabled', String(!editable));
  els.timeDisplay.tabIndex = editable ? 0 : -1;
  els.timeDisplay.setAttribute(
    'aria-label',
    editable ? `Edit timer duration, currently ${formatted}` : `Time remaining ${formatted}`
  );
  els.timeDisplay.title = editable ? 'Click to type timer (e.g. 45 or 15:30)' : '';

  const progress = getProgressRatio(timer);
  setDialArc(progress, timer.running);

  const isPausedMidway = !timer.running && !timer.completedCycle && timer.remainingMs < timer.durationMs;
  const isUntouched = !timer.running && !timer.completedCycle && timer.remainingMs === timer.durationMs;

  if (timer.running) {
    setToggleButton('pause', 'Pause');
  } else if (timer.completedCycle) {
    setToggleButton('restart', 'Restart');
  } else {
    setToggleButton('play', isPausedMidway ? 'Resume' : 'Start');
  }

  els.resetBtn.classList.toggle('is-idle', isUntouched);

  if (timer.running && timer.endsAt !== null) {
    const endStr = new Date(timer.endsAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    els.statusTag.textContent = `Ends ${endStr}`;
  } else if (timer.completedCycle) {
    els.statusTag.textContent = 'Complete';
  } else if (isPausedMidway) {
    els.statusTag.textContent = 'Paused';
  } else {
    els.statusTag.textContent = 'Ready';
  }

  const nextId = getNextPresetId(timer.presetId);
  els.nextCycleBtn.textContent = `Start ${PRESETS[nextId].label.toLowerCase()}`;
  els.nextCycleBtn.classList.toggle('is-hidden', !timer.completedCycle);

  els.minusMin.textContent = '−1';
  els.plusMin.textContent = '+1';
  els.minusMin.setAttribute('aria-label', 'Subtract 1 minute');
  els.plusMin.setAttribute('aria-label', 'Add 1 minute');
  els.minusMin.disabled = timer.running;
  els.plusMin.disabled = timer.running;

  els.presetButtons.forEach((btn) => {
    const active = btn.dataset.preset === timer.presetId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if (timer.running) {
    document.title = `${formatted} · Still`;
  } else if (timer.completedCycle) {
    document.title = 'Done · Still';
  } else {
    document.title = 'Still — Quiet Focus Desk';
  }
}

function maybeNotify(title, body) {
  if (!prefs.notifications) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, icon: './assets/icon.svg' });
  } catch {
    // Ignore notification restrictions
  }
}

function stopLoop() {
  if (tickerId !== null) {
    clearInterval(tickerId);
    tickerId = null;
  }
}

function handleCompletion(completedState) {
  stopLoop();
  audio.playCompletionSound(prefs.chime);
  if (prefs.autoCycle) {
    if (prefs.fadeOut) {
      audio.setSessionFade(0.08, 0.55);
    }
  } else {
    audio.pause({ fadeSeconds: 0.45, keepChime: true });
    audio.setSessionFade(1, 0.2);
  }

  const preset = PRESETS[completedState.presetId] || PRESETS.focus;
  if (preset.countsTowardTally) {
    const mins = Math.max(1, Math.round(completedState.durationMs / 60000));
    sessions = addSession(sessions, {
      presetId: completedState.presetId,
      minutes: mins,
      intention: els.intentionInput.value,
    });
    writeStorage(STORAGE_KEYS.sessions, sessions);
    renderTally();
    showToast(`${preset.label} complete · ${mins}m logged`);
    maybeNotify('Focus session complete', els.intentionInput.value || `${mins}m focus logged in Still.`);
  } else {
    showToast('Break finished — ready to focus');
    maybeNotify('Break complete', 'Ready for your next focus block.');
  }

  if (prefs.autoCycle) {
    const nextId = getNextPresetId(completedState.presetId);
    timer = selectPreset(completedState, nextId, prefs.durations);
    timer = toggleRunning(timer, Date.now());
    setTimeout(() => {
      if (timer.running) {
        audio.resume({ fadeSeconds: 0.6 });
        audio.setSessionFade(1, 1.4);
      }
    }, 2200);
    startLoop();
  }
  updateMixerChrome();
}

function handleSleepCompletion() {
  stopLoop();
  // Never play a completion chime or log to Focus history in Infant Sleep mode
  audio.pause({ fadeSeconds: 0.65, keepChime: false });
  audio.setSessionFade(1, 0.25);
  releaseWakeLock();
  showToast('Sleep timer faded out silently');
  updateMixerChrome();
  updateMediaSession();
}

function syncScheduledSleepFade() {
  if (
    appMode === 'sleep' &&
    sleepTimer.running &&
    !sleepTimer.continuous &&
    sleepTimer.endsAt !== null &&
    audio.ctx &&
    !audio.paused
  ) {
    const remainingMs = Math.max(0, sleepTimer.endsAt - Date.now());
    const fadeWindowMs =
      sleepPrefs.fadeMinutes > 0
        ? Math.min(sleepPrefs.fadeMinutes * 60000, sleepTimer.durationMs * 0.5)
        : 0;
    audio.scheduleSleepFade({ remainingMs, fadeWindowMs });
  } else {
    audio.clearScheduledFade({ restoreUnity: false });
  }
}

function syncLoop() {
  if (appMode === 'sleep') {
    const { state, finished } = syncSleepTimer(sleepTimer, Date.now());
    sleepTimer = state;

    if (!finished && sleepTimer.running && !audio.hasHardwareFade) {
      if (!sleepTimer.continuous && sleepTimer.endsAt !== null && audio.ctx && !audio.paused) {
        syncScheduledSleepFade();
      } else {
        const fadeRatio = getSleepFadeRatio(sleepTimer, sleepPrefs.fadeMinutes);
        if (fadeRatio < 0.999) {
          audio.setSessionFade(fadeRatio, 0.75);
        } else if (audio.sessionFadeLevel < 0.99) {
          audio.setSessionFade(1, 0.55);
        }
      }
    }

    if (finished) {
      handleSleepCompletion();
    }
    renderSleepTimer();
    return;
  }

  const { state, finished } = syncTimer(timer, Date.now());
  timer = state;

  if (!finished && timer.running) {
    if (prefs.fadeOut && timer.remainingMs <= FADE_WINDOW_MS && timer.durationMs > FADE_WINDOW_MS) {
      const fadeRatio = Math.max(0.08, timer.remainingMs / FADE_WINDOW_MS);
      audio.setSessionFade(fadeRatio, 0.45);
    } else if (audio.sessionFadeLevel < 0.99) {
      audio.setSessionFade(1, 0.5);
    }
  }

  if (finished) {
    handleCompletion(state);
  }
  renderTimer();
}

function startLoop() {
  stopLoop();
  tickerId = setInterval(syncLoop, 250);
}

function handleToggle() {
  if (appMode === 'sleep') {
    if (editingTime) {
      commitTimeEditor();
    }
    const starting = !sleepTimer.running;
    sleepTimer = toggleSleepRunning(sleepTimer, Date.now());
    if (sleepTimer.running) {
      const mix = getCurrentMixPct();
      const anyAudio = hasActiveAudio(mix, audio.studio, SLEEP_CHANNEL_IDS);
      audio.setBabySafeMode(Boolean(sleepPrefs.babySafe));
      if (anyAudio) {
        const fromSilence = audio.paused || !audio.isRunning();
        if (sleepPrefs.babySafe && fromSilence) {
          audio.softStart(3.6);
        } else {
          audio.resume({ fadeSeconds: sleepPrefs.babySafe ? 1.2 : 0.35 });
          audio.ensureContext();
        }
        if (audio.muted) toggleMute();
      } else if (starting) {
        showToast('Pick a sleep soundscape below');
      }
      if (sleepTimer.continuous) {
        audio.setSessionFade(1, 0.55);
      } else {
        syncScheduledSleepFade();
      }
      startLoop();
      if (wakeLockWanted) acquireWakeLock({ silent: true });
    } else {
      stopLoop();
      audio.pause({ fadeSeconds: 0.32 });
      releaseWakeLock();
    }
    renderSleepTimer();
    updateMixerChrome();
    updateMediaSession();
    return;
  }

  if (deskMode === 'breathe') {
    toggleBreathRunning();
    updateMediaSession();
    return;
  }
  if (editingTime) {
    commitTimeEditor();
  }
  timer = toggleRunning(timer, Date.now());
  if (timer.running) {
    audio.resume({ fadeSeconds: 0.28 });
    unlockAudioIfNeeded();
    audio.setSessionFade(1, 0.55);
    startLoop();
  } else {
    stopLoop();
    audio.pause({ fadeSeconds: 0.14 });
  }
  renderTimer();
  updateMixerChrome();
  updateMediaSession();
}

function handleReset() {
  if (appMode === 'sleep') {
    closeTimeEditor();
    stopLoop();
    sleepTimer = resetSleepTimer(sleepTimer);
    audio.pause({ fadeSeconds: 0.24 });
    audio.setSessionFade(1, 0.2);
    releaseWakeLock();
    renderSleepTimer();
    updateMixerChrome();
    updateMediaSession();
    return;
  }

  if (deskMode === 'breathe') return;
  closeTimeEditor();
  stopLoop();
  timer = resetTimer(timer);
  audio.pause({ fadeSeconds: 0.14 });
  audio.setSessionFade(1, 0.2);
  renderTimer();
  updateMixerChrome();
  updateMediaSession();
}

function handlePresetSelect(presetId) {
  closeTimeEditor();
  if (presetId === 'breathe') {
    enterBreatheMode();
    return;
  }
  const wasRunning = timer.running || breathRunning;
  if (deskMode === 'breathe') {
    exitBreatheMode();
  }
  stopLoop();
  if (wasRunning) {
    audio.pause({ fadeSeconds: 0.14 });
  }
  audio.setSessionFade(1, 0.4);
  timer = selectPreset(timer, presetId, prefs.durations);
  renderTimer();
  updateMixerChrome();
  updateMediaSession();
}

function handleSleepPresetSelect(presetId) {
  closeTimeEditor();
  const wasRunning = sleepTimer.running;
  stopLoop();
  if (wasRunning) {
    audio.pause({ fadeSeconds: 0.24 });
    releaseWakeLock();
  }
  audio.setSessionFade(1, 0.4);
  sleepTimer = selectSleepPreset(sleepTimer, presetId);
  renderSleepTimer();
  updateMixerChrome();
  updateMediaSession();
}

/* Soundscape Mixer & Scenes (Mode-Aware: Focus vs Infant Sleep) */
const channelControls = new Map();
const sceneButtons = new Map();

function getActiveChannels() {
  return getChannelsForMode(appMode);
}

function getActiveChannelIds() {
  return getChannelIdsForMode(appMode);
}

function getActiveScenes() {
  return getScenesForMode(appMode);
}

function getActiveCustomScenes() {
  return appMode === 'sleep' ? sleepCustomScenes : customScenes;
}

function setActiveCustomScenes(list) {
  if (appMode === 'sleep') {
    sleepCustomScenes = list;
    writeStorage(STORAGE_KEYS.sleepCustomScenes, sleepCustomScenes);
  } else {
    customScenes = list;
    writeStorage(STORAGE_KEYS.customScenes, customScenes);
  }
}

function getActiveMixStore() {
  return appMode === 'sleep' ? sleepMix : focusMix;
}

function setActiveMixStore(mix) {
  if (appMode === 'sleep') {
    sleepMix = normalizeMix(mix, SLEEP_CHANNEL_IDS);
  } else {
    focusMix = normalizeMix(mix, CHANNEL_IDS);
  }
}

function getCurrentMixPct() {
  const ids = getActiveChannelIds();
  const mix = createEmptyMix(ids);
  for (const id of ids) {
    mix[id] = Math.round((audio.levels[id] || 0) * 100);
  }
  return mix;
}

function findMatchingSceneLabel() {
  const mix = getCurrentMixPct();
  const channels = getActiveChannels();
  for (const [, entry] of sceneButtons) {
    if (channels.every((c) => mix[c.id] === entry.mix[c.id])) {
      return entry.label;
    }
  }
  return null;
}

function syncAudioLevelsForActiveMode({ wakeContext = false } = {}) {
  const inactiveIds = appMode === 'sleep' ? CHANNEL_IDS : SLEEP_CHANNEL_IDS;
  const activeIds = getActiveChannelIds();
  const activeMix = getActiveMixStore();

  for (const id of inactiveIds) {
    if (audio.ctx) {
      audio.setLevel(id, 0);
    } else {
      audio.levels[id] = 0;
    }
  }

  for (const id of activeIds) {
    const level = (activeMix[id] || 0) / 100;
    if (wakeContext) {
      audio.setLevel(id, level);
    } else {
      audio.levels[id] = level;
      if (audio.ctx && audio.channels[id]) {
        audio.setLevel(id, level);
      }
    }
  }
}

function renderScenes() {
  els.sceneStrip.innerHTML = '';
  sceneButtons.clear();

  const activeChannels = getActiveChannels();
  const activeIds = getActiveChannelIds();
  const builtInScenes = getActiveScenes();
  const modeCustomScenes = getActiveCustomScenes();

  const allScenes = [
    ...builtInScenes.map((s) => ({ ...s, isCustom: false })),
    ...modeCustomScenes.map((s) => ({ ...s, isCustom: true })),
  ];

  allScenes.forEach((scene) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scene-chip';
    btn.textContent = scene.label;

    btn.addEventListener('click', () => {
      const currentMix = getCurrentMixPct();
      const targetMix = normalizeMix(scene.mix, activeIds);
      const alreadyMatches = activeChannels.every((c) => currentMix[c.id] === targetMix[c.id]);
      const paused = isSessionPaused();
      const fromSilence = audio.paused || !audio.isRunning();
      if (appMode === 'sleep') {
        audio.setBabySafeMode(Boolean(sleepPrefs.babySafe));
      }
      if (!paused) {
        if (audio.paused) {
          audio.resume({
            fadeSeconds: appMode === 'sleep' && sleepPrefs.babySafe ? 1.4 : 0.22,
            fromZero: appMode === 'sleep' && sleepPrefs.babySafe && fromSilence,
          });
        }
        if (!isInActiveSessionFade()) audio.setSessionFade(1, 0.45);
        if (alreadyMatches && audio.isRunning() && !audio.muted) {
          return;
        }
      }
      applyMix(scene.mix, { startAudio: !paused });
      showToast(paused ? `${scene.label} · press Resume to play` : scene.label);
    });

    if (scene.isCustom) {
      const del = document.createElement('span');
      del.className = 'scene-chip-del';
      del.textContent = '×';
      del.title = `Remove ${scene.label}`;
      del.addEventListener('click', (event) => {
        event.stopPropagation();
        setActiveCustomScenes(getActiveCustomScenes().filter((c) => c.id !== scene.id));
        renderScenes();
        updateMixerChrome();
      });
      btn.appendChild(del);
    }

    els.sceneStrip.appendChild(btn);
    sceneButtons.set(scene.id, {
      btn,
      label: scene.label,
      mix: normalizeMix(scene.mix, activeIds),
    });
  });

  if (modeCustomScenes.length < 4) {
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'scene-chip scene-chip-save';
    saveBtn.textContent = '+ Save';
    saveBtn.title = 'Save current soundscape mix';
    saveBtn.addEventListener('click', () => {
      const mix = getCurrentMixPct();
      if (countActiveChannels(mix, activeIds) === 0) {
        showToast('Blend at least one channel first');
        return;
      }
      const existing = getActiveCustomScenes();
      const usedNums = new Set(
        existing
          .map((c) => /^Custom\s+(\d+)$/.exec(c.label))
          .filter(Boolean)
          .map((m) => Number(m[1]))
      );
      let nextNum = 1;
      while (usedNums.has(nextNum)) nextNum++;
      const entry = {
        id: `custom-${Date.now()}`,
        label: `Custom ${nextNum}`,
        mix,
      };
      setActiveCustomScenes([...existing, entry].slice(0, 4));
      renderScenes();
      updateMixerChrome();
      showToast(`Saved ${entry.label}`);
    });
    els.sceneStrip.appendChild(saveBtn);
  }
}

function updateMixerChrome() {
  const activeChannels = getActiveChannels();
  const activeIds = getActiveChannelIds();
  const mix = getCurrentMixPct();
  const count = countActiveChannels(mix, activeIds);
  const anyAudio = hasActiveAudio(mix, audio.studio, activeIds);

  els.activeBadge.textContent = String(count);
  els.activeBadge.classList.toggle('is-hidden', count === 0);

  els.shareMixBtn.classList.toggle('is-quiet', count === 0);
  els.clearMixBtn.classList.toggle('is-quiet', !anyAudio);
  els.studioBtn.classList.toggle('is-active', isStudioModified(audio.studio));

  const needsUnlock = anyAudio && !audio.isRunning() && !audio.muted && !audio.paused;
  els.resumeAudioBtn.classList.toggle('is-hidden', !needsUnlock);
  document.documentElement.setAttribute('data-audio-paused', String(audio.paused));

  for (const [, entry] of sceneButtons) {
    const matches = activeChannels.every((c) => mix[c.id] === entry.mix[c.id]);
    entry.btn.classList.toggle('is-active', matches);
  }
}

function saveMix({ preserveHash = false } = {}) {
  const current = getCurrentMixPct();
  setActiveMixStore(current);
  writeStorage(appMode === 'sleep' ? STORAGE_KEYS.sleepMix : STORAGE_KEYS.mix, current);
  if (
    !preserveHash &&
    (window.location.hash.startsWith('#mix=') || window.location.hash.startsWith('#sleep='))
  ) {
    window.history.replaceState(null, '', window.location.pathname);
  }
}

function syncChannelUI(id, pct) {
  const ctrl = channelControls.get(id);
  if (!ctrl) return;
  ctrl.slider.value = String(pct);
  setSliderFill(ctrl.slider, pct);
  ctrl.val.textContent = `${pct}%`;
  ctrl.card.classList.toggle('is-on', pct > 0);
}

function applyMix(rawMix, { startAudio = true, preserveHash = false } = {}) {
  const activeChannels = getActiveChannels();
  const activeIds = getActiveChannelIds();
  const mix = normalizeMix(rawMix, activeIds);
  const canStartAudio = startAudio && !isSessionPaused();
  const fromSilence = audio.paused || !audio.isRunning();
  if (canStartAudio && hasActiveAudio(mix, audio.studio, activeIds) && audio.paused) {
    audio.resume({
      fadeSeconds: appMode === 'sleep' && sleepPrefs.babySafe ? 1.4 : 0.22,
      fromZero: appMode === 'sleep' && sleepPrefs.babySafe && fromSilence,
    });
  }
  for (const ch of activeChannels) {
    const pct = mix[ch.id];
    if (pct > 0) rememberedLevels[ch.id] = pct;
    if (canStartAudio || audio.paused) {
      audio.setLevel(ch.id, pct / 100);
    } else {
      audio.levels[ch.id] = pct / 100;
    }
    syncChannelUI(ch.id, pct);
  }
  if (canStartAudio && audio.muted && hasActiveAudio(mix, audio.studio, activeIds)) {
    toggleMute();
  }
  saveMix({ preserveHash });
  updateMixerChrome();
  updateMediaSession();
}

function unlockAudioIfNeeded() {
  const activeIds = getActiveChannelIds();
  const mix = getCurrentMixPct();
  if (hasActiveAudio(mix, audio.studio, activeIds) && (!audio.isRunning() || audio.paused)) {
    audio.resume({ fadeSeconds: appMode === 'sleep' && sleepPrefs.babySafe ? 1.4 : 0.22 });
    audio.ensureContext();
    setTimeout(updateMixerChrome, 60);
  }
}

function renderMuteIcon() {
  els.muteBtn.innerHTML = audio.muted ? ACTION_ICONS.volumeOff : ACTION_ICONS.volumeOn;
  els.muteBtn.setAttribute('aria-pressed', String(audio.muted));
  els.muteBtn.classList.toggle('is-active', audio.muted);
  document.documentElement.setAttribute('data-muted', String(audio.muted));
}

function renderChannelGrid() {
  els.channelsHost.innerHTML = '';
  channelControls.clear();

  const activeChannels = getActiveChannels();
  const activeMix = getActiveMixStore();

  activeChannels.forEach((ch) => {
    const pct = activeMix[ch.id] || 0;
    rememberedLevels[ch.id] = pct > 0 ? pct : ch.defaultPct;

    const card = document.createElement('div');
    card.className = pct > 0 ? 'channel is-on' : 'channel';

    const row = document.createElement('div');
    row.className = 'channel-row';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'channel-toggle';
    toggle.title = `${ch.hint} — click to toggle`;

    const icon = document.createElement('span');
    icon.className = 'channel-icon';
    icon.innerHTML = CHANNEL_ICONS[ch.id] || '';

    const label = document.createElement('span');
    label.textContent = ch.label;
    toggle.append(icon, label);

    const meta = document.createElement('span');
    meta.className = 'channel-meta';

    const wave = document.createElement('span');
    wave.className = 'channel-wave';
    wave.setAttribute('aria-hidden', 'true');
    wave.innerHTML = '<span></span><span></span><span></span>';

    const val = document.createElement('span');
    val.className = 'channel-val';
    val.textContent = `${pct}%`;

    meta.append(wave, val);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(pct);
    slider.className = 'channel-slider';
    slider.setAttribute('aria-label', `${ch.label} volume`);
    setSliderFill(slider, pct);

    slider.addEventListener('input', () => {
      const next = Number(slider.value);
      const paused = isSessionPaused();
      if (next > 0) {
        rememberedLevels[ch.id] = next;
        if (appMode === 'sleep') audio.setBabySafeMode(Boolean(sleepPrefs.babySafe));
        if (!paused) {
          if (audio.paused) {
            audio.resume({ fadeSeconds: appMode === 'sleep' && sleepPrefs.babySafe ? 0.9 : 0.2 });
          }
          if (audio.muted) toggleMute();
          if (!isInActiveSessionFade()) audio.setSessionFade(1, 0.35);
        }
      }
      audio.setLevel(ch.id, next / 100, { triggerImmediateChime: !paused });
      syncChannelUI(ch.id, next);
      saveMix();
      updateMixerChrome();
      updateMediaSession();
    });

    toggle.addEventListener('click', () => {
      const current = Number(slider.value);
      const next = current > 0 ? 0 : rememberedLevels[ch.id] || ch.defaultPct;
      const paused = isSessionPaused();
      if (next > 0) {
        if (appMode === 'sleep') audio.setBabySafeMode(Boolean(sleepPrefs.babySafe));
        if (!paused) {
          if (audio.paused) {
            audio.resume({ fadeSeconds: appMode === 'sleep' && sleepPrefs.babySafe ? 0.9 : 0.2 });
          }
          if (audio.muted) toggleMute();
          if (!isInActiveSessionFade()) audio.setSessionFade(1, 0.35);
        }
      }
      audio.setLevel(ch.id, next / 100, { triggerImmediateChime: !paused });
      syncChannelUI(ch.id, next);
      saveMix();
      updateMixerChrome();
      updateMediaSession();
    });

    row.append(toggle, meta);
    card.append(row, slider);
    els.channelsHost.appendChild(card);
    channelControls.set(ch.id, { card, slider, val });
  });
}

function setAppMode(nextMode, { persist = true, silent = false } = {}) {
  const normalized = nextMode === 'sleep' ? 'sleep' : 'focus';
  if (normalized === appMode) return;

  closeTimeEditor();
  stopLoop();
  stopBreathLoop();

  if (appMode === 'focus') {
    if (timer.running) timer = toggleRunning(timer, Date.now());
    if (breathRunning) {
      breathPausedElapsed = performance.now() - breathStartedAt;
      breathRunning = false;
    }
  } else {
    if (sleepTimer.running) sleepTimer = toggleSleepRunning(sleepTimer, Date.now());
    audio.stopCrySoothe();
    releaseWakeLock();
    if (touchLocked) setTouchLock(false);
  }

  audio.pause({ fadeSeconds: 0.16 });
  audio.setSessionFade(1, 0.2);

  appMode = normalized;
  document.documentElement.setAttribute('data-app-mode', appMode);
  els.modeFocusBtn.classList.toggle('is-active', appMode === 'focus');
  els.modeFocusBtn.setAttribute('aria-selected', String(appMode === 'focus'));
  els.modeSleepBtn.classList.toggle('is-active', appMode === 'sleep');
  els.modeSleepBtn.setAttribute('aria-selected', String(appMode === 'sleep'));

  audio.setBabySafeMode(appMode === 'sleep' && Boolean(sleepPrefs.babySafe));
  els.mixerTitle.textContent = appMode === 'sleep' ? 'Infant Soundscape' : 'Soundscape';
  els.footNote.textContent =
    appMode === 'sleep' ? 'Offline · Ad-Free White Noise' : 'Offline · Pure Web Audio';

  if (appMode === 'focus' && deskMode === 'breathe') {
    document.documentElement.setAttribute('data-mode', 'breathe');
  } else {
    document.documentElement.setAttribute('data-mode', 'timer');
  }

  syncAudioLevelsForActiveMode({ wakeContext: false });
  renderScenes();
  renderChannelGrid();
  renderActiveDial();
  syncNurseryUI();
  updateMixerChrome();
  updateMediaSession();

  if (persist) {
    writeStorage(STORAGE_KEYS.appMode, appMode);
  }
  if (!silent) {
    showToast(appMode === 'sleep' ? 'Infant Sleep mode' : 'Focus Desk mode');
  }
}

function initMixer() {
  const hashSleepMix = decodeSleepMixHash(window.location.hash);
  const hashFocusMix = decodeMixHash(window.location.hash);

  const savedFocusRaw = readStorage(STORAGE_KEYS.mix, {});
  focusMix = normalizeMix(hashFocusMix || savedFocusRaw, CHANNEL_IDS);

  const savedSleepRaw = readStorage(STORAGE_KEYS.sleepMix, null);
  sleepMix = normalizeMix(
    hashSleepMix || (savedSleepRaw !== null ? savedSleepRaw : DEFAULT_SLEEP_MIX),
    SLEEP_CHANNEL_IDS
  );

  const savedAppMode = readStorage(STORAGE_KEYS.appMode, 'focus');
  if (hashSleepMix) {
    appMode = 'sleep';
  } else if (hashFocusMix) {
    appMode = 'focus';
  } else {
    appMode = savedAppMode === 'sleep' ? 'sleep' : 'focus';
  }

  document.documentElement.setAttribute('data-app-mode', appMode);
  els.modeFocusBtn.classList.toggle('is-active', appMode === 'focus');
  els.modeFocusBtn.setAttribute('aria-selected', String(appMode === 'focus'));
  els.modeSleepBtn.classList.toggle('is-active', appMode === 'sleep');
  els.modeSleepBtn.setAttribute('aria-selected', String(appMode === 'sleep'));
  els.mixerTitle.textContent = appMode === 'sleep' ? 'Infant Soundscape' : 'Soundscape';
  els.footNote.textContent =
    appMode === 'sleep' ? 'Offline · Ad-Free White Noise' : 'Offline · Pure Web Audio';
  audio.setBabySafeMode(appMode === 'sleep' && Boolean(sleepPrefs.babySafe));

  const savedMaster = Number(readStorage(STORAGE_KEYS.masterVolume, 85));
  const masterPct = Number.isFinite(savedMaster) ? Math.max(0, Math.min(100, Math.round(savedMaster))) : 85;
  audio.setMasterVolume(masterPct / 100);
  els.masterVolume.value = String(masterPct);
  setSliderFill(els.masterVolume, masterPct);

  els.nurseryDimIcon.innerHTML = ACTION_ICONS.moon;
  els.touchLockIcon.innerHTML = ACTION_ICONS.lock;
  els.lockBadgeIcon.innerHTML = ACTION_ICONS.lock;
  els.babySafeIcon.innerHTML = ACTION_ICONS.shield;
  els.crySootheIcon.innerHTML = ACTION_ICONS.mic;

  renderMuteIcon();
  syncAudioLevelsForActiveMode({ wakeContext: false });
  renderScenes();
  renderChannelGrid();
  syncNurseryUI();

  if (hashSleepMix) {
    saveMix({ preserveHash: true });
    showToast('Loaded shared sleep mix');
  } else if (hashFocusMix) {
    saveMix({ preserveHash: true });
    showToast('Loaded shared mix');
  }
  updateMixerChrome();
  updateMediaSession();
}

function toggleMute() {
  audio.setMuted(!audio.muted);
  renderMuteIcon();
  updateMixerChrome();
}

/* Audiophile Audio Lab (EQ, Space, Width, Drift, Noise Mask, Binaural, Pulse, Spectrum) */
function saveStudio() {
  writeStorage(STORAGE_KEYS.studio, audio.studio);
}

function syncStudioUI() {
  const s = audio.studio;

  els.ctrlEqLow.value = String(s.eqLow);
  els.ctrlEqMid.value = String(s.eqMid);
  els.ctrlEqHigh.value = String(s.eqHigh);
  els.valEqLow.textContent = formatDb(s.eqLow);
  els.valEqMid.textContent = formatDb(s.eqMid);
  els.valEqHigh.textContent = formatDb(s.eqHigh);
  setRangeFillByMinMax(els.ctrlEqLow, s.eqLow);
  setRangeFillByMinMax(els.ctrlEqMid, s.eqMid);
  setRangeFillByMinMax(els.ctrlEqHigh, s.eqHigh);

  els.ctrlSpace.value = String(s.space);
  els.valSpace.textContent = `${s.space}%`;
  setRangeFillByMinMax(els.ctrlSpace, s.space);

  els.ctrlWidth.value = String(s.width);
  els.valWidth.textContent = `${s.width}%`;
  setRangeFillByMinMax(els.ctrlWidth, s.width);

  els.ctrlDrift.checked = Boolean(s.drift);

  els.ctrlMaskLevel.value = String(s.maskLevel);
  els.valMaskLevel.textContent = `${s.maskLevel}%`;
  setRangeFillByMinMax(els.ctrlMaskLevel, s.maskLevel);

  els.ctrlBinauralLevel.value = String(s.binauralLevel);
  els.valBinauralLevel.textContent = `${s.binauralLevel}%`;
  setRangeFillByMinMax(els.ctrlBinauralLevel, s.binauralLevel);

  els.eqPresets.querySelectorAll('.eq-chip').forEach((btn) => {
    const preset = EQ_PRESETS.find((p) => p.id === btn.dataset.eq);
    const matches =
      preset && preset.eqLow === s.eqLow && preset.eqMid === s.eqMid && preset.eqHigh === s.eqHigh;
    btn.classList.toggle('is-active', Boolean(matches));
  });

  els.maskPicker.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mask === s.maskMode);
  });

  els.binauralPicker.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.binaural === s.binauralMode);
  });

  els.pulsePicker.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.pulse === s.pulseMode);
  });

  if (s.maskMode === 'adaptive') {
    els.maskNote.textContent = 'Adaptive mic active · local RMS only, never recorded';
  } else if (s.maskMode === 'office') {
    els.maskNote.textContent = 'Speech-band masking · pair with headphone ANC';
  } else if (s.maskMode === 'cabin') {
    els.maskNote.textContent = 'Low-rumble masking · pair with headphone ANC';
  } else {
    els.maskNote.textContent = 'Psychoacoustic floor · pair with headphone ANC';
  }

  updateMixerChrome();
}

function initStudio() {
  const saved = normalizeStudio(readStorage(STORAGE_KEYS.studio, DEFAULT_STUDIO));
  if (saved.maskMode === 'adaptive') {
    saved.maskMode = 'office';
  }
  audio.studio = saved;

  EQ_PRESETS.forEach((preset) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'eq-chip';
    btn.dataset.eq = preset.id;
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      audio.setStudio({ eqLow: preset.eqLow, eqMid: preset.eqMid, eqHigh: preset.eqHigh });
      saveStudio();
      syncStudioUI();
    });
    els.eqPresets.appendChild(btn);
  });

  MASK_MODES.forEach((mode) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn';
    btn.dataset.mask = mode.id;
    btn.textContent = mode.label;
    btn.addEventListener('click', async () => {
      const canStart = !isSessionPaused();
      if (mode.id === 'adaptive') {
        audio.setStudio({ maskMode: 'adaptive' }, { startAudio: canStart });
        const result = await audio.enableAdaptiveMask();
        if (!result.ok) {
          audio.setStudio({ maskMode: 'office' }, { startAudio: canStart });
          showToast(`${result.reason} — using Office mask`);
        } else {
          showToast(canStart ? 'Adaptive room masking active' : 'Adaptive masking ready · press Resume to play');
        }
      } else {
        audio.setStudio({ maskMode: mode.id }, { startAudio: canStart && mode.id !== 'off' });
      }
      saveStudio();
      syncStudioUI();
    });
    els.maskPicker.appendChild(btn);
  });

  BINAURAL_MODES.forEach((mode) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn';
    btn.dataset.binaural = mode.id;
    btn.textContent = mode.label;
    btn.addEventListener('click', () => {
      audio.setStudio({ binauralMode: mode.id }, { startAudio: !isSessionPaused() && mode.id !== 'off' });
      saveStudio();
      syncStudioUI();
    });
    els.binauralPicker.appendChild(btn);
  });

  PULSE_MODES.forEach((mode) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn';
    btn.dataset.pulse = mode.id;
    btn.textContent = mode.label;
    btn.addEventListener('click', () => {
      audio.setStudio({ pulseMode: mode.id });
      saveStudio();
      syncStudioUI();
    });
    els.pulsePicker.appendChild(btn);
  });

  const bindStudioRange = (el, key, startAudio = false) => {
    el.addEventListener('input', () => {
      audio.setStudio({ [key]: Number(el.value) }, { startAudio: startAudio && !isSessionPaused() });
      saveStudio();
      syncStudioUI();
    });
  };

  bindStudioRange(els.ctrlEqLow, 'eqLow');
  bindStudioRange(els.ctrlEqMid, 'eqMid');
  bindStudioRange(els.ctrlEqHigh, 'eqHigh');
  bindStudioRange(els.ctrlSpace, 'space');
  bindStudioRange(els.ctrlWidth, 'width');
  bindStudioRange(els.ctrlMaskLevel, 'maskLevel', true);
  bindStudioRange(els.ctrlBinauralLevel, 'binauralLevel', true);

  els.ctrlDrift.addEventListener('change', () => {
    audio.setStudio({ drift: els.ctrlDrift.checked });
    saveStudio();
    syncStudioUI();
  });

  els.resetStudioBtn.addEventListener('click', () => {
    audio.setStudio(DEFAULT_STUDIO);
    saveStudio();
    syncStudioUI();
    showToast('Audio tuning reset');
  });

  syncStudioUI();
}

function stopSpectrum() {
  if (spectrumRafId !== null) {
    cancelAnimationFrame(spectrumRafId);
    spectrumRafId = null;
  }
}

function startSpectrum() {
  stopSpectrum();
  const canvas = els.spectrumCanvas;
  const ctx2d = canvas.getContext('2d');
  if (!ctx2d) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(260, Math.round(rect.width || 420));
  const h = Math.max(36, Math.round(rect.height || 44));
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx2d.scale(dpr, dpr);

  const barCount = 32;

  const draw = () => {
    if (!els.studioDialog.open) {
      stopSpectrum();
      return;
    }

    const styles = getComputedStyle(document.documentElement);
    const accentA = styles.getPropertyValue('--accent-a').trim() || '#eb9e8e';
    const accentB = styles.getPropertyValue('--accent-b').trim() || '#cf6c78';
    const track = styles.getPropertyValue('--track').trim() || 'rgba(255,255,255,0.1)';

    const grad = ctx2d.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, accentA);
    grad.addColorStop(1, accentB);

    ctx2d.clearRect(0, 0, w, h);

    const bars = audio.getSpectrumBars(barCount);
    const padX = 12;
    const usableW = w - padX * 2;
    const gap = 4;
    const barW = Math.max(2, (usableW - gap * (barCount - 1)) / barCount);

    for (let i = 0; i < barCount; i++) {
      const mag = bars[i];
      const barH = Math.max(2.5, mag * (h - 14));
      const x = padX + i * (barW + gap);
      const y = (h - barH) * 0.5;
      ctx2d.fillStyle = mag > 0.02 ? grad : track;
      ctx2d.beginPath();
      if (typeof ctx2d.roundRect === 'function') {
        ctx2d.roundRect(x, y, barW, barH, barW * 0.5);
      } else {
        ctx2d.rect(x, y, barW, barH);
      }
      ctx2d.fill();
    }

    spectrumRafId = requestAnimationFrame(draw);
  };

  spectrumRafId = requestAnimationFrame(draw);
}

function openStudioDialog() {
  syncStudioUI();
  els.studioDialog.showModal();
  startSpectrum();
}

/* Hidden Scratchpad (N) */
function updateNotesMeta() {
  const text = els.notesTextarea.value.trim();
  const words = text ? text.split(/\s+/).length : 0;
  els.notesCount.textContent = `${words} ${words === 1 ? 'word' : 'words'} · saved locally`;
  els.notesBtn.classList.toggle('has-notes', text.length > 0);
}

function initNotes() {
  els.notesTextarea.value = readStorage(STORAGE_KEYS.notes, '');
  updateNotesMeta();

  els.notesTextarea.addEventListener('input', () => {
    writeStorage(STORAGE_KEYS.notes, els.notesTextarea.value);
    updateNotesMeta();
  });

  els.copyNotesBtn.addEventListener('click', async () => {
    const text = els.notesTextarea.value.trim();
    if (!text) {
      showToast('Scratchpad is empty');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied scratchpad');
    } catch {
      showToast('Could not access clipboard');
    }
  });

  els.exportNotesBtn.addEventListener('click', () => {
    const text = els.notesTextarea.value.trim();
    if (!text) {
      showToast('Scratchpad is empty');
      return;
    }
    const blob = new Blob([`${text}\n`], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'still-scratchpad.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported still-scratchpad.md');
  });

  els.clearNotesBtn.addEventListener('click', () => {
    els.notesTextarea.value = '';
    writeStorage(STORAGE_KEYS.notes, '');
    updateNotesMeta();
    showToast('Scratchpad cleared');
  });
}

function openNotesDialog() {
  updateNotesMeta();
  els.notesDialog.showModal();
  els.notesTextarea.focus();
}

async function copyShareMixLink() {
  const hash = encodeMixHash(getCurrentMixPct(), appMode);
  if (!hash) {
    showToast('Blend at least one soundscape first');
    return;
  }
  const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
  window.history.replaceState(null, '', hash);

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      showToast(appMode === 'sleep' ? 'Sleep mix link copied' : 'Mix link copied');
      return;
    }
  } catch {
    // Fall through to URL bar notice
  }
  showToast('Mix URL updated');
}

function updateIntentionClearBtn() {
  els.intentionClear.classList.toggle('is-hidden', els.intentionInput.value.trim().length === 0);
}

function syncPrefsUI() {
  els.chimePicker.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.chime === prefs.chime);
  });
  els.prefFadeOut.checked = Boolean(prefs.fadeOut);
  els.prefAutoTheme.checked = Boolean(prefs.autoTheme);
  els.prefAutoCycle.checked = Boolean(prefs.autoCycle);
  els.prefNotifications.checked = Boolean(prefs.notifications);

  els.durFocus.value = String(prefs.durations.focus);
  els.durDeep.value = String(prefs.durations.deep);
  els.durBreak.value = String(prefs.durations.break);

  if (typeof Notification === 'undefined') {
    els.prefNotifications.disabled = true;
    els.notifDesc.textContent = 'Unavailable in this browser';
  } else if (Notification.permission === 'denied') {
    els.notifDesc.textContent = 'Blocked in browser settings';
  } else {
    els.notifDesc.textContent = 'Alert when complete in another tab';
  }
}

function savePrefs() {
  writeStorage(STORAGE_KEYS.prefs, prefs);
}

function handleDurationChange() {
  prefs.durations = normalizeDurations({
    focus: els.durFocus.value,
    deep: els.durDeep.value,
    break: els.durBreak.value,
  });
  savePrefs();
  syncPrefsUI();

  if (deskMode === 'timer' && !timer.running && !timer.completedCycle && timer.remainingMs === timer.durationMs) {
    timer = selectPreset(timer, timer.presetId, prefs.durations);
    renderTimer();
  }
}

function exportCsvDownload() {
  if (sessions.length === 0) {
    showToast('No sessions to export yet');
    return;
  }
  const csv = exportSessionsCsv(sessions);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'still-focus-log.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('Exported CSV');
}

function bindDialogBackdropClose(dialogEl) {
  dialogEl.addEventListener('click', (event) => {
    if (event.target === dialogEl) {
      dialogEl.close();
    }
  });
}

function isTextEntryElement(el) {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (el.type || 'text').toLowerCase();
    return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset'].includes(type);
  }
  return false;
}

function bindEvents() {
  els.modeFocusBtn.addEventListener('click', () => setAppMode('focus'));
  els.modeSleepBtn.addEventListener('click', () => setAppMode('sleep'));

  els.nurseryDimBtn.addEventListener('click', () => {
    sleepPrefs.nurseryDim = !sleepPrefs.nurseryDim;
    saveSleepPrefs();
    syncNurseryUI();
    showToast(sleepPrefs.nurseryDim ? 'Nursery night dim active' : 'Nursery night dim off');
  });

  els.touchLockBtn.addEventListener('click', () => {
    setTouchLock(true);
  });

  els.unlockHoldBtn.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    startUnlockHold();
  });
  els.unlockHoldBtn.addEventListener('pointerup', cancelUnlockHold);
  els.unlockHoldBtn.addEventListener('pointercancel', cancelUnlockHold);
  els.unlockHoldBtn.addEventListener('pointerleave', cancelUnlockHold);
  els.unlockHoldBtn.addEventListener('keydown', (event) => {
    if ((event.code === 'Space' || event.key === 'Enter') && !event.repeat) {
      event.preventDefault();
      startUnlockHold();
    }
  });
  els.unlockHoldBtn.addEventListener('keyup', (event) => {
    if (event.code === 'Space' || event.key === 'Enter') {
      cancelUnlockHold();
    }
  });

  els.babySafeBtn.addEventListener('click', () => {
    sleepPrefs.babySafe = !sleepPrefs.babySafe;
    saveSleepPrefs();
    audio.setBabySafeMode(appMode === 'sleep' && Boolean(sleepPrefs.babySafe));
    syncNurseryUI();
    showToast(
      sleepPrefs.babySafe
        ? 'Baby-safe guard on · warm 3.8 kHz ceiling'
        : 'Baby-safe guard off · full audio range'
    );
  });

  els.sleepFadeBtn.addEventListener('click', () => {
    if (sleepTimer.continuous) return;
    const idx = SLEEP_FADE_OPTIONS.indexOf(sleepPrefs.fadeMinutes);
    sleepPrefs.fadeMinutes = SLEEP_FADE_OPTIONS[(idx + 1) % SLEEP_FADE_OPTIONS.length];
    saveSleepPrefs();
    syncScheduledSleepFade();
    syncNurseryUI();
    showToast(
      sleepPrefs.fadeMinutes > 0
        ? `Silent sleep fade-out: ${sleepPrefs.fadeMinutes}m`
        : 'Sleep fade-out off'
    );
  });

  els.wakeLockBtn.addEventListener('click', async () => {
    if (wakeLockSentinel || wakeLockWanted) {
      wakeLockWanted = false;
      await releaseWakeLock();
      showToast('Screen wake lock released');
    } else {
      wakeLockWanted = true;
      const ok = await acquireWakeLock();
      if (ok) showToast('Keeping screen awake for sleep');
    }
  });

  els.crySootheBtn.addEventListener('click', async () => {
    if (audio.crySootheEnabled) {
      audio.stopCrySoothe();
      syncNurseryUI();
      showToast('Cry soothe off');
      return;
    }
    const result = await audio.enableCrySoothe();
    syncNurseryUI();
    if (!result.ok) {
      showToast(`${result.reason}`);
    } else {
      showToast('Cry soothe active · local RMS only, never recorded');
    }
  });

  els.timeDisplay.addEventListener('click', openTimeEditor);
  els.timeInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      commitTimeEditor({ restoreFocus: true });
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeTimeEditor({ restoreFocus: true });
      renderActiveDial();
    }
  });
  els.timeInput.addEventListener('blur', () => {
    if (editingTime) commitTimeEditor();
  });

  els.toggleBtn.addEventListener('click', handleToggle);
  els.resetBtn.addEventListener('click', handleReset);
  els.breathPatternBtn.addEventListener('click', () => {
    breathPatternId = breathPatternId === 'box' ? 'calm' : 'box';
    breathPausedElapsed = 0;
    breathLastPhaseKey = null;
    if (breathRunning) {
      breathStartedAt = performance.now();
    } else {
      renderBreathFrame(null);
    }
    showToast(`Breathing: ${BREATH_PATTERNS[breathPatternId].label}`);
  });

  els.nextCycleBtn.addEventListener('click', () => {
    const nextId = getNextPresetId(timer.presetId);
    handlePresetSelect(nextId);
    handleToggle();
  });

  els.minusMin.addEventListener('click', () => {
    if (appMode === 'sleep') {
      closeTimeEditor();
      sleepTimer = adjustSleepMinutes(sleepTimer, -5);
      renderSleepTimer();
      return;
    }
    if (deskMode !== 'timer') return;
    closeTimeEditor();
    timer = adjustMinutes(timer, -1);
    renderTimer();
  });
  els.plusMin.addEventListener('click', () => {
    if (appMode === 'sleep') {
      closeTimeEditor();
      sleepTimer = adjustSleepMinutes(sleepTimer, 5);
      renderSleepTimer();
      return;
    }
    if (deskMode !== 'timer') return;
    closeTimeEditor();
    timer = adjustMinutes(timer, 1);
    renderTimer();
  });

  els.presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => handlePresetSelect(btn.dataset.preset));
  });
  els.sleepPresetButtons.forEach((btn) => {
    btn.addEventListener('click', () => handleSleepPresetSelect(btn.dataset.sleepPreset));
  });

  els.intentionInput.value = readStorage(STORAGE_KEYS.intention, '');
  updateIntentionClearBtn();
  els.intentionInput.addEventListener('input', () => {
    writeStorage(STORAGE_KEYS.intention, els.intentionInput.value);
    updateIntentionClearBtn();
  });
  els.intentionClear.addEventListener('click', () => {
    els.intentionInput.value = '';
    writeStorage(STORAGE_KEYS.intention, '');
    updateIntentionClearBtn();
    els.intentionInput.focus();
  });

  els.themeToggle.addEventListener('click', cycleTheme);
  els.zenToggle.addEventListener('click', () => setZenMode(!zenMode));
  els.studioBtn.addEventListener('click', openStudioDialog);
  els.studioDialog.addEventListener('close', stopSpectrum);
  els.notesBtn.addEventListener('click', openNotesDialog);

  els.tallyBtn.addEventListener('click', () => {
    renderHistoryDialog();
    els.historyDialog.showModal();
  });

  els.settingsBtn.addEventListener('click', () => {
    syncPrefsUI();
    els.settingsDialog.showModal();
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeDialog)?.close();
    });
  });

  bindDialogBackdropClose(els.studioDialog);
  bindDialogBackdropClose(els.notesDialog);
  bindDialogBackdropClose(els.historyDialog);
  bindDialogBackdropClose(els.settingsDialog);

  els.exportCsvBtn.addEventListener('click', exportCsvDownload);
  els.clearHistoryBtn.addEventListener('click', () => {
    sessions = [];
    writeStorage(STORAGE_KEYS.sessions, sessions);
    renderTally();
    renderHistoryDialog();
    showToast('History cleared');
  });

  els.chimePicker.addEventListener('click', (event) => {
    const btn = event.target.closest('.seg-btn');
    if (!btn) return;
    prefs.chime = btn.dataset.chime;
    savePrefs();
    syncPrefsUI();
  });

  els.testChimeBtn.addEventListener('click', () => {
    if (audio.muted) {
      showToast('Unmute to preview chime');
      return;
    }
    audio.playCompletionSound(prefs.chime === 'off' ? 'bowl' : prefs.chime);
  });

  els.prefFadeOut.addEventListener('change', () => {
    prefs.fadeOut = els.prefFadeOut.checked;
    if (!prefs.fadeOut) audio.setSessionFade(1, 0.4);
    savePrefs();
  });

  els.prefAutoTheme.addEventListener('change', () => {
    prefs.autoTheme = els.prefAutoTheme.checked;
    savePrefs();
    if (prefs.autoTheme) {
      syncCircadian();
      showToast('Circadian theme active');
    } else {
      audio.setCircadianNight(false);
    }
  });

  els.durFocus.addEventListener('change', handleDurationChange);
  els.durDeep.addEventListener('change', handleDurationChange);
  els.durBreak.addEventListener('change', handleDurationChange);

  els.prefAutoCycle.addEventListener('change', () => {
    prefs.autoCycle = els.prefAutoCycle.checked;
    savePrefs();
  });

  els.prefNotifications.addEventListener('change', async () => {
    if (!els.prefNotifications.checked) {
      prefs.notifications = false;
      savePrefs();
      return;
    }
    if (typeof Notification === 'undefined') return;
    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    prefs.notifications = perm === 'granted';
    savePrefs();
    syncPrefsUI();
    if (perm !== 'granted') {
      showToast('Notification permission denied');
    }
  });

  els.masterVolume.addEventListener('input', () => {
    const pct = Number(els.masterVolume.value);
    if (!isInActiveSessionFade()) audio.setSessionFade(1, 0.35);
    audio.setMasterVolume(pct / 100);
    setSliderFill(els.masterVolume, pct);
    writeStorage(STORAGE_KEYS.masterVolume, pct);
    if (audio.muted && pct > 0) {
      toggleMute();
    }
  });

  els.muteBtn.addEventListener('click', toggleMute);
  els.shareMixBtn.addEventListener('click', copyShareMixLink);
  els.clearMixBtn.addEventListener('click', () => {
    const activeIds = getActiveChannelIds();
    if (!hasActiveAudio(getCurrentMixPct(), audio.studio, activeIds)) return;
    applyMix(createEmptyMix(activeIds), { startAudio: false });
    for (const id of activeIds) {
      audio.setLevel(id, 0);
    }
    if (audio.studio.maskMode !== 'off' || audio.studio.binauralMode !== 'off') {
      audio.setStudio({ maskMode: 'off', binauralMode: 'off' });
      saveStudio();
      syncStudioUI();
    }
    audio.pause({ fadeSeconds: 0.14 });
    window.history.replaceState(null, '', window.location.pathname);
    updateMixerChrome();
    updateMediaSession();
    showToast('Soundscape cleared');
  });

  els.resumeAudioBtn.addEventListener('click', () => {
    if (!isInActiveSessionFade()) audio.setSessionFade(1, 0.4);
    audio.resume({ fadeSeconds: appMode === 'sleep' && sleepPrefs.babySafe ? 1.4 : 0.25 });
    audio.ensureContext();
    if (appMode === 'sleep' && sleepTimer.running && !sleepTimer.continuous) {
      syncScheduledSleepFade();
    }
    setTimeout(updateMixerChrome, 60);
    showToast('Soundscape resumed');
  });

  const handleForegroundRecovery = () => {
    if (document.hidden) return;
    if (appMode === 'sleep') {
      if (sleepTimer.running) {
        syncLoop();
      }
      if (sleepTimer.running || (!audio.paused && audio.hasActiveSound())) {
        audio.recoverIfNeeded();
        if (sleepTimer.running && !sleepTimer.continuous) {
          syncScheduledSleepFade();
        }
        updateMediaSession();
      }
      if (wakeLockWanted && !wakeLockSentinel) {
        acquireWakeLock({ silent: true });
      }
    } else {
      if (timer.running) {
        syncLoop();
      }
      if (timer.running || (!audio.paused && audio.hasActiveSound())) {
        audio.recoverIfNeeded();
        updateMediaSession();
      }
    }
  };

  document.addEventListener('visibilitychange', handleForegroundRecovery);
  document.addEventListener('resume', handleForegroundRecovery);
  window.addEventListener('pageshow', handleForegroundRecovery);

  window.addEventListener('hashchange', () => {
    const hashSleepMix = decodeSleepMixHash(window.location.hash);
    if (hashSleepMix) {
      if (appMode !== 'sleep') setAppMode('sleep', { silent: true });
      applyMix(hashSleepMix, { startAudio: audio.isRunning() && !audio.paused, preserveHash: true });
      showToast('Loaded shared sleep mix');
      return;
    }
    const hashMix = decodeMixHash(window.location.hash);
    if (hashMix) {
      if (appMode !== 'focus') setAppMode('focus', { silent: true });
      applyMix(hashMix, { startAudio: audio.isRunning() && !audio.paused, preserveHash: true });
      showToast('Loaded shared mix');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (touchLocked) {
      // Block accidental keyboard actions while Nursery Touch Lock is engaged
      if (event.target !== els.unlockHoldBtn) {
        event.preventDefault();
      }
      return;
    }

    if (isTextEntryElement(event.target)) {
      if (event.key === 'Escape') {
        if (els.notesDialog.open) {
          els.notesDialog.close();
        } else {
          event.target.blur();
        }
      }
      return;
    }

    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }

    if (
      els.studioDialog.open ||
      els.notesDialog.open ||
      els.historyDialog.open ||
      els.settingsDialog.open
    ) {
      return;
    }

    if (event.code === 'Space') {
      if (
        event.target?.tagName === 'INPUT' &&
        (event.target.type === 'checkbox' || event.target.type === 'radio')
      ) {
        return;
      }
      event.preventDefault();
      handleToggle();
    } else if (event.key === 's' || event.key === 'S') {
      setAppMode(appMode === 'sleep' ? 'focus' : 'sleep');
    } else if (event.key === 'd' || event.key === 'D') {
      if (appMode === 'sleep') {
        sleepPrefs.nurseryDim = !sleepPrefs.nurseryDim;
        saveSleepPrefs();
        syncNurseryUI();
        showToast(sleepPrefs.nurseryDim ? 'Nursery night dim active' : 'Nursery night dim off');
      }
    } else if (event.key === 'l' || event.key === 'L') {
      if (appMode === 'sleep') {
        setTouchLock(true);
      }
    } else if (event.key === 'r' || event.key === 'R') {
      handleReset();
    } else if (event.key === 'm' || event.key === 'M') {
      toggleMute();
    } else if (event.key === 'e' || event.key === 'E') {
      openStudioDialog();
    } else if (event.key === 'n' || event.key === 'N') {
      if (appMode === 'focus') {
        event.preventDefault();
        openNotesDialog();
      }
    } else if (event.key === 'b' || event.key === 'B') {
      if (appMode === 'focus') {
        if (deskMode === 'breathe') {
          handlePresetSelect(timer.presetId);
        } else {
          enterBreatheMode();
        }
      }
    } else if (event.key === 't' || event.key === 'T') {
      cycleTheme();
    } else if (event.key === 'z' || event.key === 'Z') {
      setZenMode(!zenMode);
    } else if (event.key === '1') {
      if (appMode === 'sleep') handleSleepPresetSelect('continuous');
      else handlePresetSelect('focus');
    } else if (event.key === '2') {
      if (appMode === 'sleep') handleSleepPresetSelect('nap');
      else handlePresetSelect('deep');
    } else if (event.key === '3') {
      if (appMode === 'sleep') handleSleepPresetSelect('bedtime');
      else handlePresetSelect('break');
    } else if (event.key === '4') {
      if (appMode === 'sleep') handleSleepPresetSelect('overnight');
    } else if (event.key === '?') {
      syncPrefsUI();
      els.settingsDialog.showModal();
    } else if (event.key === 'Escape' && zenMode) {
      setZenMode(false);
    }
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  }
}

audio.onStateChange = updateMixerChrome;
audio.onCrySootheChange = syncNurseryUI;
audio.onExternalPause = () => {
  if (appMode === 'sleep') {
    if (sleepTimer.running) handleToggle();
    else audio.pause({ fadeSeconds: 0.2 });
  } else if (deskMode === 'breathe') {
    if (breathRunning) handleToggle();
  } else if (timer.running) {
    handleToggle();
  } else {
    audio.pause({ fadeSeconds: 0.14 });
  }
  updateMixerChrome();
  updateMediaSession();
};

buildDialTicks();
initTheme();
initStudio();
initMixer();
initNotes();
renderTally();
renderActiveDial();
syncPrefsUI();
initMediaSessionHandlers();
bindEvents();
registerServiceWorker();
