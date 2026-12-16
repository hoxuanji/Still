# Contributing to Still

Thank you for your interest in contributing to **Still**!

## Design philosophy

- **Zero runtime dependencies**: Pure HTML, CSS, native ES modules, and the Web Audio API—no build step, no bundlers, no external audio files.
- **Privacy & offline first**: Everything lives locally in the browser (`localStorage` + Service Worker cache). No analytics, telemetry, or third-party requests.
- **Tactile restraint**: Every new control or visual detail should earn its space and keep the interface serene.

## Local development

Requires Node.js 20+.

```bash
npm start     # Serves at http://127.0.0.1:4173
npm run check # Syntax-checks all JS modules
npm test      # Runs the Node test suite
```

## Architecture overview

| File | Responsibility |
| --- | --- |
| `index.html` / `styles.css` | Semantic markup, accessible `<dialog>` modals, Paper/Ink/Moss themes, Zen mode |
| `src/timer.js` | Pure drift-free timestamp timer logic and formatting |
| `src/history.js` | Pure session log, 7-day rhythm aggregation, and CSV export |
| `src/mix.js` | Soundscape channel definitions, curated scenes, and `#mix=` URL hash codec |
| `src/audio.js` | Live Web Audio procedural synthesis engine with soft limiter |
| `src/icons.js` | Minimal 1.5px geometric SVG icons |
| `src/app.js` | UI wiring, persistence, keyboard shortcuts, and PWA registration |
| `sw.js` / `manifest.webmanifest` | Offline Service Worker and installable PWA metadata |
| `server.js` | Hardened zero-dependency static server for local/self-hosted use |

## Adding a new procedural soundscape

1. Register the channel metadata in `CHANNELS` inside `src/mix.js`.
2. Add a matching minimalist 20×20 SVG icon in `src/icons.js`.
3. Implement its synthesis node graph in `src/audio.js` (connect to `masterGain`, keep gain curves smooth and non-fatiguing).
4. Run `npm run check && npm test` and verify blending with existing channels in both headphones and speakers.

## Pull requests

- Keep PRs focused and small.
- Add or update unit tests in `test/` for any logic changes.
- Verify `npm run check` and `npm test` pass before opening a PR.
