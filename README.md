<p align="center">
  <img src="./assets/og-card.svg" alt="Still — Quiet Focus Desk" width="760" />
</p>

<h1 align="center">Still</h1>

<p align="center">
  <strong>A minimal, offline-first focus timer and procedural Web Audio white noise &amp; infant sleep studio.</strong><br />
  Zero ads · Zero dependencies · Zero external audio files · Zero tracking · Installable PWA
</p>

<p align="center">
  <a href="https://github.com/hoxuanji/Still/actions/workflows/ci.yml"><img src="https://github.com/hoxuanji/Still/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
  <a href="https://hoxuanji.github.io/Still/"><img src="https://img.shields.io/badge/demo-live%20app-eb9e8e.svg" alt="Live Demo" /></a>
</p>

---

## Why Still?

Most focus timers either drown you in dashboards or stream megabytes of looped MP3s behind a login wall. **Still** is a quiet digital instrument—open it, set one intention, sculpt a live-synthesized soundscape, and work.

## Features

- **Precision drift-free dial & breathing pacer**: Timestamp-synced countdown (`Focus`, `Deep`, `Break` with customizable default durations + `±1m` tuning), live **`Ends HH:MM`** indicator, optional **15s smooth session fade-out**, **Auto-advance**, and a dial-native **Breathe** mode (`4–4–4–4` Box & `4–7–8` Calm).
- **Infant Sleep White Noise Studio (`S`)**: Built to replace ad-riddled 10-hour YouTube baby sleep videos with an offline, screen-friendly nursery sound machine:
  - **8 newborn-tailored procedural soundscapes**:
    - **White** — silky Gaussian broadband sleep static with gentle high-end smoothing
    - **Pink** — balanced 1/f warm nursery blanket that masks sudden household sounds
    - **Womb** — deep muffled placental whoosh with gentle vascular cadence & maternal breathing
    - **Heart** — sample-accurate ~68 BPM maternal lub-dub (runs smoothly on the audio thread with zero timer jitter)
    - **Shush** — natural 8-breath parent "shhh…" vocal formant cadence
    - **Fan** — steady bedroom box fan airflow & warm motor hum
    - **Car Ride** — smooth night highway cabin rumble & subtle road sway
    - **Lullaby** — soft felt-hammer celesta pentatonic cradle melody
  - **One-tap infant scenes**: *Womb & heart*, *Shush & calm*, *Soft white*, *Night drive*, and *Lullaby*, plus up to 4 custom Sleep mixes and shareable `#sleep=...` links
  - **All-night continuous (`∞`) & long sleep timers (`Nap 45m`, `Bedtime 2h`, `8h Night`, up to `12h`)**: Tracks elapsed sleep duration in continuous mode, fades out silently over 1–10 minutes on timed presets with **zero wake-up chimes**, and keeps your Focus history clean
  - **Baby-Safe Audio Guard**: Enabled by default in Sleep mode—applies a warm 3.8 kHz high-cut filter, soft output ceiling, and gentle 3.6s fade-in so sound never startles sensitive infant ears
  - **3 AM Nursery Ergonomics**: Warm deep-red **Nursery Dim (`D`)** zero-blue-light mode, accidental-touch **Screen Lock (`L`)** with press-and-hold unlock, **Keep awake** Screen Wake Lock, **Media Session** lock-screen controls, and opt-in local-only **Cry Soothe** (softly swells sound via local mic RMS without ever recording)
- **8 mastering-grade focus soundscapes**: Seamless prime-length crossfaded stereo synthesis routed through a soft limiter—zero MP3 downloads, zero audible loop seams:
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
  - **3-Band Mastering EQ** (Low 120 Hz, Mid 1.1 kHz, High 5.2 kHz + *Flat*, *Warm*, *Air*, *Studio*, and *Night* low-volume voicing)
  - **Acoustic Space & Organic Drift** — procedural stereo convolution reverb (`ConvolverNode`), Mid-Side stereo width (`0–150%`), and non-repeating prime-period **Organic Drift** auto-meander
  - **Psychoacoustic Noise Masking** — *Office* (speech-band contour), *Cabin* (low-rumble contour), and opt-in local-only *Adaptive* room-floor leveling *(browsers cannot control headphone hardware ANC directly; pair hardware ANC with Still's masking floor)*
  - **Binaural Beats & Speaker Focus Pulse** — phase-locked L/R stereo sines (`6/10/14/40 Hz`) for headphones plus gentle rhythmic AM **Focus Pulse** (`10/14 Hz`) that works on desktop speakers
- **Hidden Scratchpad (`N`)**: Single-key distraction-free local Markdown scratchpad with word count, copy, and `.md` export.
- **Curated & custom scenes**: Built-in scenes (*Rainy desk*, *Storm cabin*, *Coastal*, *Deep focus*), `+ Save` custom presets, and shareable `#mix=...` URLs.
- **Three low-glare, high-contrast themes (`T`) + Circadian mode**: **Twilight**, **Evergreen**, and **Stone**, plus opt-in **Circadian auto-theme** that flows by hour and warms the nocturnal drone.
- **Zen mode (`Z`) & Focus rhythm**: Distraction-free Zen canvas, 7-day activity chart, daily session log, CSV export, and offline PWA support.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Start / Pause |
| `R` | Reset timer |
| `1` / `2` / `3` | Focus / Deep / Break (or Sleep presets `1`–`4`) |
| `S` | Switch Focus Desk / Infant Sleep mode |
| `D` / `L` | Nursery night dim / Touch lock (in Sleep mode) |
| `E` | Open Audio Lab (EQ, Space, Drift, Masking, Binaural, Pulse) |
| `N` | Open distraction-free Scratchpad |
| `B` | Toggle dial-native Breathe pacer |
| `M` | Mute / Unmute |
| `Z` | Toggle Zen mode |
| `T` | Cycle Twilight / Evergreen / Stone theme |
| `?` | Open Preferences & shortcuts |
| `Esc` | Close modal, blur input, or exit Zen |

## Run locally

Requires Node.js 20+ (only for the tiny local static server and test runner; the app itself is pure static files).

```bash
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173).

## Deploy anywhere (Mobile, iPad, Desktop)

Because **Still** has no build step and no runtime dependencies, you can publish it over HTTPS (required for offline PWA install, Screen Wake Lock, and lock-screen controls on mobile/iPad/desktop):

- **GitHub Pages (automated)**: Push to `main`—[`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) runs tests and deploys the static PWA automatically once **Settings → Pages → Source: GitHub Actions** is enabled.
- **Cloudflare Pages / Netlify**: Connect the repository with build command empty and publish directory `.` (uses [`_headers`](./_headers) for strict security headers).
- **Vercel**: Import the repository or run `npx vercel --prod` (uses [`vercel.json`](./vercel.json)).
- **Self-host**: `PORT=8080 HOST=0.0.0.0 npm start` behind any HTTPS reverse proxy.

### Install on any device (works 100% offline)

- **iPhone / iPad (Safari)**: Open the live URL → tap **Share** → **Add to Home Screen**.
- **Android (Chrome)**: Open the live URL → tap **Install app** (or `⋮` → **Add to Home screen**).
- **Desktop (Chrome / Edge / Safari)**: Click the **Install** icon in the address bar (or Safari **File → Add to Dock**).

## Verify & test

```bash
npm run check # Syntax check all ES modules
npm test      # Run unit, UI integrity, and server tests
```

## Privacy

All preferences, soundscape mixes, studio tuning, intentions, and session logs remain strictly inside your browser's `localStorage`. Adaptive noise masking reads local RMS only and never records or transmits audio.

## Community & Ideas

Ideas, new procedural soundscapes, theme refinements, and bug fixes are warmly welcomed!

- **Pitch an idea or soundscape:** Open an [Idea / Soundscape issue](https://github.com/hoxuanji/Still/issues/new/choose) or start a thread in [GitHub Discussions](https://github.com/hoxuanji/Still/discussions).
- **Contribute code:** Read [CONTRIBUTING.md](./CONTRIBUTING.md) for our architecture map and 3-step guide to adding a new Web Audio soundscape.
- **Community & safety:** Please review our [Code of Conduct](./CODE_OF_CONDUCT.md), [Accessibility Statement](./ACCESSIBILITY.md), [Security Policy](./SECURITY.md), and [Changelog](./CHANGELOG.md).

## License

[MIT](./LICENSE)
