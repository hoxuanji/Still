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
};

export const ACTION_ICONS = {
  play: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.6 3.1a.7.7 0 0 1 1.05-.6l7.2 4.9a.7.7 0 0 1 0 1.16l-7.2 4.9a.7.7 0 0 1-1.05-.58V3.1Z"/></svg>`,
  pause: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.8" width="3.2" height="10.4" rx="1"/><rect x="9.3" y="2.8" width="3.2" height="10.4" rx="1"/></svg>`,
  restart: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8a4.8 4.8 0 1 0 1.3-3.3"/><path d="M3.2 2.9v2.4h2.4"/></svg>`,
  volumeOn: `<svg ${SVG_ATTRS}><path d="M3.5 8v4h3l4 3V5l-4 3h-3Z"/><path d="M13.5 7.5a3.5 3.5 0 0 1 0 5"/><path d="M15.8 5.5a6.4 6.4 0 0 1 0 9"/></svg>`,
  volumeOff: `<svg ${SVG_ATTRS}><path d="M3.5 8v4h3l4 3V5l-4 3h-3Z"/><path d="M13.5 8l4 4M17.5 8l-4 4"/></svg>`,
};
