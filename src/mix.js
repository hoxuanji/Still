export const CHANNELS = [
  { id: 'rain', label: 'Rain', hint: 'Soft stereo rainfall', defaultPct: 48 },
  { id: 'thunder', label: 'Thunder', hint: 'Distant low storm swells', defaultPct: 35 },
  { id: 'wind', label: 'Wind', hint: 'Gentle pine breeze', defaultPct: 36 },
  { id: 'waves', label: 'Waves', hint: 'Rhythmic ocean surf', defaultPct: 44 },
  { id: 'brown', label: 'Brown', hint: 'Deep velvety focus noise', defaultPct: 38 },
  { id: 'hearth', label: 'Hearth', hint: 'Warm crackle & embers', defaultPct: 40 },
  { id: 'drone', label: 'Hum', hint: 'Warm harmonic fifth pad', defaultPct: 28 },
  { id: 'chimes', label: 'Chimes', hint: 'Delicate pentatonic bells', defaultPct: 32 },
];

export const CHANNEL_IDS = CHANNELS.map((c) => c.id);

export const SCENES = [
  {
    id: 'rainy-desk',
    label: 'Rainy desk',
    mix: { rain: 52, brown: 24, drone: 16, hearth: 14 },
  },
  {
    id: 'storm-cabin',
    label: 'Storm cabin',
    mix: { rain: 48, thunder: 38, hearth: 44, wind: 16 },
  },
  {
    id: 'coastal-morning',
    label: 'Coastal',
    mix: { waves: 56, wind: 28, chimes: 26 },
  },
  {
    id: 'deep-orbit',
    label: 'Deep focus',
    mix: { brown: 52, drone: 28, wind: 14 },
  },
];

export const EQ_PRESETS = [
  { id: 'flat', label: 'Flat', eqLow: 0, eqMid: 0, eqHigh: 0 },
  { id: 'warm', label: 'Warm', eqLow: 3.5, eqMid: -1, eqHigh: -2.5 },
  { id: 'air', label: 'Air', eqLow: -1, eqMid: 0.5, eqHigh: 3.5 },
  { id: 'studio', label: 'Studio', eqLow: 1.5, eqMid: -2, eqHigh: 2 },
  { id: 'night', label: 'Night', eqLow: 3, eqMid: -1.5, eqHigh: -4.5 },
];

export const MASK_MODES = [
  { id: 'off', label: 'Off' },
  { id: 'office', label: 'Office' },
  { id: 'cabin', label: 'Cabin' },
  { id: 'adaptive', label: 'Adaptive' },
];

export const BINAURAL_MODES = [
  { id: 'off', label: 'Off', hz: 0 },
  { id: 'theta', label: '6 Hz', hz: 6 },
  { id: 'alpha', label: '10 Hz', hz: 10 },
  { id: 'beta', label: '14 Hz', hz: 14 },
  { id: 'gamma', label: '40 Hz', hz: 40 },
];

export const PULSE_MODES = [
  { id: 'off', label: 'Off', hz: 0 },
  { id: 'alpha', label: '10 Hz', hz: 10 },
  { id: 'beta', label: '14 Hz', hz: 14 },
];

export const DEFAULT_STUDIO = {
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  space: 28,
  width: 110,
  drift: false,
  maskMode: 'off',
  maskLevel: 35,
  binauralMode: 'off',
  binauralLevel: 25,
  pulseMode: 'off',
};

function clamp(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function normalizeStudio(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const maskIds = new Set(MASK_MODES.map((m) => m.id));
  const binauralIds = new Set(BINAURAL_MODES.map((m) => m.id));
  const pulseIds = new Set(PULSE_MODES.map((m) => m.id));

  return {
    eqLow: Math.round(clamp(src.eqLow, -8, 8, DEFAULT_STUDIO.eqLow) * 2) / 2,
    eqMid: Math.round(clamp(src.eqMid, -6, 6, DEFAULT_STUDIO.eqMid) * 2) / 2,
    eqHigh: Math.round(clamp(src.eqHigh, -10, 6, DEFAULT_STUDIO.eqHigh) * 2) / 2,
    space: Math.round(clamp(src.space, 0, 100, DEFAULT_STUDIO.space)),
    width: Math.round(clamp(src.width, 0, 150, DEFAULT_STUDIO.width)),
    drift: Boolean(src.drift),
    maskMode: maskIds.has(src.maskMode) ? src.maskMode : DEFAULT_STUDIO.maskMode,
    maskLevel: Math.round(clamp(src.maskLevel, 0, 100, DEFAULT_STUDIO.maskLevel)),
    binauralMode: binauralIds.has(src.binauralMode) ? src.binauralMode : DEFAULT_STUDIO.binauralMode,
    binauralLevel: Math.round(clamp(src.binauralLevel, 0, 100, DEFAULT_STUDIO.binauralLevel)),
    pulseMode: pulseIds.has(src.pulseMode) ? src.pulseMode : DEFAULT_STUDIO.pulseMode,
  };
}

export function isStudioModified(studio) {
  const s = normalizeStudio(studio);
  return (
    s.eqLow !== DEFAULT_STUDIO.eqLow ||
    s.eqMid !== DEFAULT_STUDIO.eqMid ||
    s.eqHigh !== DEFAULT_STUDIO.eqHigh ||
    s.space !== DEFAULT_STUDIO.space ||
    s.width !== DEFAULT_STUDIO.width ||
    s.drift !== DEFAULT_STUDIO.drift ||
    s.maskMode !== 'off' ||
    s.binauralMode !== 'off' ||
    s.pulseMode !== 'off'
  );
}

export function createEmptyMix() {
  const mix = {};
  for (const id of CHANNEL_IDS) {
    mix[id] = 0;
  }
  return mix;
}

export function normalizeMix(partial = {}) {
  const out = createEmptyMix();
  if (!partial || typeof partial !== 'object') return out;
  for (const id of CHANNEL_IDS) {
    const raw = Number(partial[id]);
    if (Number.isFinite(raw)) {
      out[id] = Math.max(0, Math.min(100, Math.round(raw)));
    }
  }
  return out;
}

export function hasActiveAudio(mix, studio = null) {
  const anyChannel = CHANNEL_IDS.some((id) => (Number(mix?.[id]) || 0) > 0);
  if (anyChannel) return true;
  if (!studio) return false;
  const s = normalizeStudio(studio);
  return (s.maskMode !== 'off' && s.maskLevel > 0) || (s.binauralMode !== 'off' && s.binauralLevel > 0);
}

export function countActiveChannels(mix) {
  return CHANNEL_IDS.reduce((acc, id) => acc + ((Number(mix?.[id]) || 0) > 0 ? 1 : 0), 0);
}

export function encodeMixHash(mix) {
  const normalized = normalizeMix(mix);
  const parts = CHANNEL_IDS.filter((id) => normalized[id] > 0).map((id) => `${id}:${normalized[id]}`);
  return parts.length > 0 ? `#mix=${parts.join(',')}` : '';
}

export function decodeMixHash(hash) {
  if (typeof hash !== 'string') return null;
  const cleaned = hash.replace(/^#/, '');
  if (!cleaned.startsWith('mix=')) return null;
  const body = cleaned.slice(4).split('&')[0];
  if (!body) return null;

  const mix = createEmptyMix();
  let parsedAny = false;
  for (const token of body.split(',')) {
    const [rawId, rawVal] = token.split(':');
    const id = rawId?.trim();
    if (!CHANNEL_IDS.includes(id)) continue;
    const val = Number(rawVal);
    if (!Number.isFinite(val)) continue;
    mix[id] = Math.max(0, Math.min(100, Math.round(val)));
    parsedAny = true;
  }

  return parsedAny ? mix : null;
}

export function sanitizeCustomScenes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object' && typeof item.label === 'string')
    .map((item, idx) => ({
      id: typeof item.id === 'string' ? item.id : `custom-${idx}`,
      label: item.label.trim().slice(0, 22) || `Mix ${idx + 1}`,
      mix: normalizeMix(item.mix),
    }))
    .slice(0, 4);
}
