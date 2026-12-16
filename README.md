<p align="center">
  <img src="./assets/og-card.svg" alt="Still — Quiet Focus Desk" width="760" />
</p>

<h1 align="center">Still</h1>

<p align="center">
  <strong>A minimal, offline-first focus timer and audiophile procedural Web Audio soundscape studio.</strong><br />
  Zero dependencies · Zero external audio files · Zero tracking · Installable PWA
</p>

---

## Why Still?

Most focus timers either drown you in dashboards or stream megabytes of looped MP3s behind a login wall. **Still** is a quiet digital instrument—open it, set one intention, sculpt a live-synthesized soundscape, and work.

## Features

- **Precision drift-free dial**: Timestamp-synced countdown (`Focus` 25m, `Deep` 50m, `Break` 5m, `±1m` tuning) with a 60-tick bezel, live **`Ends HH:MM`** indicator, browser tab title countdown, and optional **Auto-advance**.
- **8 mastering-grade procedural soundscapes**: Seamless prime-length crossfaded stereo synthesis routed through a soft limiter—zero MP3 downloads, zero audible loop seams:
  - **Rain** — 3-layer stereo wash, foliage patter, and micro-droplets
  - **Thunder** — distant stereo-panned multi-stage storm swells
  - **Wind** — dual-voice stereo pine breeze with incommensurate LFOs
  - **Waves** — two-phase ocean swell & receding shoreline foam
  - **Brown** — sub-guarded velvety focus noise
  - **Hearth** — firebox rumble, flame flutter, and dual-band stereo wood crackle
  - **Hum** — stereo detuned harmonic fifth + ninth chorus pad
  - **Chimes** — generative inharmonic pentatonic bells
- **Audiophile Audio Lab (`E`)**:
  - **Real-time hairline spectrum meter** (`AnalyserNode`)
  - **3-Band Mastering EQ** (Low 120 Hz, Mid 1.1 kHz, High 5.2 kHz + *Flat*, *Warm*, *Air*, *Studio* presets)
  - **Acoustic Space** — procedural stereo convolution reverb (`ConvolverNode`) with early reflections & HF air damping
  - **Mid-Side (M/S) Stereo Width** — `0%` mono to `150%` enveloping stage
  - **Psychoacoustic Noise Masking** — *Office* (speech-band contour), *Cabin* (low-rumble contour), and opt-in local-only *Adaptive* room-floor leveling *(note: browsers cannot control headphone hardware ANC directly; enable hardware ANC on your headphones and pair it with Still's masking floor)*
  - **Pure Binaural Focus Beats** — phase-locked L/R stereo sines (`6 Hz`, `10 Hz`, `14 Hz`, `40 Hz`) bypassing reverb & width for clean ear separation
- **Curated & custom scenes**: Built-in scenes (*Rainy desk*, *Storm cabin*, *Coastal*, *Deep focus*), `+ Save` custom presets, and shareable `#mix=...` URLs.
- **Three atmospheric gradient themes (`T`)**: **Nocturne** (midnight obsidian & champagne-coral), **Alabaster** (warm porcelain & sienna), and **Aurora** (deep fjord & jade).
- **Zen mode (`Z`) & Focus rhythm**: Distraction-free Zen canvas, 7-day activity chart, daily session log, CSV export, and offline PWA support.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Start / Pause |
| `R` | Reset timer |
| `1` / `2` / `3` | Focus / Deep / Break |
| `E` | Open Audio Lab (EQ, Space, Masking, Binaural) |
| `M` | Mute / Unmute |
| `Z` | Toggle Zen mode |
| `T` | Cycle Nocturne / Alabaster / Aurora theme |
| `?` | Open Preferences & shortcuts |
| `Esc` | Close modal, blur input, or exit Zen |

## Run locally

Requires Node.js 20+ (only for the tiny local static server and test runner; the app itself is pure static files).

```bash
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173).

## Deploy anywhere

Because **Still** has no build step and no runtime dependencies, deploy the repository root directly to GitHub Pages, Netlify, Vercel, Cloudflare Pages, or self-host via `PORT=8080 HOST=0.0.0.0 npm start`.

## Verify & test

```bash
npm run check # Syntax check all ES modules
npm test      # Run unit, UI integrity, and server tests
```

## Privacy

All preferences, soundscape mixes, studio tuning, intentions, and session logs remain strictly inside your browser's `localStorage`. Adaptive noise masking reads local RMS only and never records or transmits audio.

## License

[MIT](./LICENSE)
