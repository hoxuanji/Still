const SVG_ATTRS =
  'viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

export const CHANNEL_ICONS = {
  rain: `<svg ${SVG_ATTRS}><path d="M5.5 11.5a3.5 3.5 0 0 1 .4-6.98 4.5 4.5 0 0 1 8.6 1.28A2.8 2.8 0 0 1 14.7 11.5H5.5Z"/><path d="M7 14.5l-.8 2"/><path d="M10.5 14.5l-.8 2"/><path d="M14 14.5l-.8 2"/></svg>`,
  thunder: `<svg ${SVG_ATTRS}><path d="M5.5 11a3.5 3.5 0 0 1 .4-6.98 4.5 4.5 0 0 1 8.6 1.28A2.8 2.8 0 0 1 14.7 11H13"/><path d="M10.8 10.5L8.2 14h2.5l-1.3 3.5 3.4-4.5h-2.4l1.1-2.5Z"/></svg>`,
  wind: `<svg ${SVG_ATTRS}><path d="M3 8h9.2a2.2 2.2 0 1 0-2.1-2.8"/><path d="M3 11.5h12a2.2 2.2 0 1 1-2.1 2.8"/><path d="M3 15h5.5"/></svg>`,
  waves: `<svg ${SVG_ATTRS}><path d="M2.5 8.5c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 1.5.8 1.5.8"/><path d="M2.5 13c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 1.5.8 1.5.8"/></svg>`,
  brown: `<svg ${SVG_ATTRS}><path d="M3 10h2l1.5-4 2 8 2-10 2 11 1.8-5H17"/></svg>`,
  hearth: `<svg ${SVG_ATTRS}><path d="M10.2 3.2c.6 2.3-1.6 3.6-1.6 5.5 0 1 .7 1.7 1.5 1.7 1.2 0 1.8-1 1.6-2.4 1.8 1.2 3 3.1 3 5.2a4.7 4.7 0 0 1-9.4 0c0-2.6 1.6-4.5 3.2-6.1.9-.9 1.5-2.1 1.7-3.9Z"/></svg>`,
  drone: `<svg ${SVG_ATTRS}><circle cx="10" cy="10" r="2.2"/><circle cx="10" cy="10" r="5.2" opacity="0.65"/><circle cx="10" cy="10" r="8" opacity="0.35"/></svg>`,
  chimes: `<svg ${SVG_ATTRS}><path d="M4 5h12"/><path d="M6.5 5v7.5"/><path d="M10 5v10"/><path d="M13.5 5v6"/><circle cx="10" cy="16.2" r="1"/></svg>`,
  // Infant Sleep Channels
  white: `<svg ${SVG_ATTRS}><path d="M3 10h1.5M6.5 6.5v7M9.2 4.5v11M12 7.2v5.6M14.7 5.5v9M17 10h.5"/></svg>`,
  pink: `<svg ${SVG_ATTRS}><path d="M3 12.5c2-4.5 4.2-6.5 7-4.2s4.6 3.2 7-1.8"/><path d="M3 15c2.4-2.2 4.6-2.2 7 0s4.6 2.2 7 0" opacity="0.55"/></svg>`,
  womb: `<svg ${SVG_ATTRS}><path d="M10 3.2a6.8 6.8 0 1 0 6.8 6.8A6.8 6.8 0 0 0 10 3.2Z"/><path d="M10 6.2a3.8 3.8 0 1 0 3.8 3.8" opacity="0.65"/><circle cx="10" cy="10" r="1.4"/></svg>`,
  heartbeat: `<svg ${SVG_ATTRS}><path d="M10 16.2s-5.8-3.6-5.8-7.6A3.3 3.3 0 0 1 10 6.3a3.3 3.3 0 0 1 5.8 2.3c0 4-5.8 7.6-5.8 7.6Z"/><path d="M6.5 10.2h2l1-2 1.3 3.6 1-1.6h1.7"/></svg>`,
  shush: `<svg ${SVG_ATTRS}><path d="M4.5 10h2.5"/><path d="M9.2 7.4a3.6 3.6 0 0 1 0 5.2"/><path d="M12.2 5.2a6.6 6.6 0 0 1 0 9.6"/><path d="M15.2 3.8a9 9 0 0 1 0 12.4" opacity="0.5"/></svg>`,
  fan: `<svg ${SVG_ATTRS}><circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="1.5"/><path d="M10 8.5c0-2.5 2.4-4 3.4-2.2"/><path d="M11.3 10.8c2.2 1.2 2.2 4 0 4"/><path d="M8.7 10.8c-2.2 1.2-4.6-.2-3.4-2"/></svg>`,
  car: `<svg ${SVG_ATTRS}><path d="M3.5 12.5v-2l1.8-3.3A1.5 1.5 0 0 1 6.6 6.4h6.8a1.5 1.5 0 0 1 1.3.8l1.8 3.3v2a1 1 0 0 1-1 1h-.8"/><path d="M4.5 13.5h-.9a.8.8 0 0 1-.1 0"/><path d="M7.8 13.5h4.4"/><circle cx="6.2" cy="13.5" r="1.5"/><circle cx="13.8" cy="13.5" r="1.5"/><path d="M4 10.2h12" opacity="0.55"/></svg>`,
  lullaby: `<svg ${SVG_ATTRS}><path d="M14.8 12.4A5.8 5.8 0 0 1 7.6 5.2a5.8 5.8 0 1 0 7.2 7.2Z"/><path d="M14.5 4.2v2.6M13.2 5.5h2.6"/></svg>`,
};

export const ACTION_ICONS = {
  play: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.6 3.1a.7.7 0 0 1 1.05-.6l7.2 4.9a.7.7 0 0 1 0 1.16l-7.2 4.9a.7.7 0 0 1-1.05-.58V3.1Z"/></svg>`,
  pause: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.8" width="3.2" height="10.4" rx="1"/><rect x="9.3" y="2.8" width="3.2" height="10.4" rx="1"/></svg>`,
  restart: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8a4.8 4.8 0 1 0 1.3-3.3"/><path d="M3.2 2.9v2.4h2.4"/></svg>`,
  volumeOn: `<svg ${SVG_ATTRS}><path d="M3.5 8v4h3l4 3V5l-4 3h-3Z"/><path d="M13.5 7.5a3.5 3.5 0 0 1 0 5"/><path d="M15.8 5.5a6.4 6.4 0 0 1 0 9"/></svg>`,
  volumeOff: `<svg ${SVG_ATTRS}><path d="M3.5 8v4h3l4 3V5l-4 3h-3Z"/><path d="M13.5 8l4 4M17.5 8l-4 4"/></svg>`,
  lock: `<svg ${SVG_ATTRS}><rect x="4.5" y="9" width="11" height="7.5" rx="2"/><path d="M7 9V6.8a3 3 0 0 1 6 0V9"/></svg>`,
  moon: `<svg ${SVG_ATTRS}><path d="M15.2 12.2A6.2 6.2 0 0 1 7.8 4.8a6.2 6.2 0 1 0 7.4 7.4Z"/></svg>`,
  shield: `<svg ${SVG_ATTRS}><path d="M10 3.2 4.5 5.4v4.4c0 3.4 2.4 5.8 5.5 7 3.1-1.2 5.5-3.6 5.5-7V5.4L10 3.2Z"/><path d="m7.6 10 1.6 1.6 3.3-3.4"/></svg>`,
  mic: `<svg ${SVG_ATTRS}><rect x="7.5" y="3.5" width="5" height="8.5" rx="2.5"/><path d="M5 10a5 5 0 0 0 10 0M10 15v2.2"/></svg>`,
};
