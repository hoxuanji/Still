# Accessibility Statement

## Commitment

**Still** is built to be calm, keyboard-first, and usable without visual or sensory overload. We aim to follow **WCAG 2.1 Level AA** guidelines across color contrast, keyboard navigation, semantic structure, and motion sensitivity, and we treat accessibility barriers as high-priority issues.

## Built-in Accessibility Features

- **Keyboard & focus**: Every control is reachable via keyboard with clear `:focus-visible` outlines, native `<dialog>` focus management (`Esc` to close), and single-key shortcuts (`Space`, `1/2/3`, `R`, `E`, `N`, `B`, `M`, `Z`, `T`, `?`) that automatically yield while typing in text inputs or the Scratchpad.
- **Screen readers & semantics**: Semantic HTML landmarks (`<main>`, `<header>`, `<nav>`, `<section>`, `<footer>`), descriptive labels on sliders and icon buttons (`aria-label`, `aria-pressed`, `role="tablist"`, `aria-selected`), polite status announcements (`role="status"`, `aria-live="polite"`) for toasts, and `aria-live="off"` on the second-by-second countdown so screen readers are not flooded.
- **Visual & sensory comfort**: Three low-glare, high-contrast themes (**Twilight**, **Evergreen**, **Stone**) avoiding harsh pure-white/pure-black halation, tabular numerals (`tabular-nums`) for stable countdown rendering, and full `prefers-reduced-motion: reduce` support disabling transitions and animations.
- **Non-audio cues**: Session completion is communicated visually via dial state, browser tab title (`Done · Still`), toast messages, and optional desktop notifications; completion chimes can be set to **Off**.

## Supported Environments

- **Browsers**: Current evergreen versions of **Chrome**, **Safari** (macOS & iOS), **Edge**, and **Firefox** supporting ES Modules, native `<dialog>`, Web Audio API, and Service Workers.
- **Local static server & tests**: Node.js `>= 20`.

## Known Limitations

- **Single-key shortcuts**: Single-character shortcuts (`E`, `B`, `N`, `Z`, `T`, `M`, `R`) cannot yet be disabled or remapped for users relying on voice control or single-key assistive tools.
- **Breathe mode announcements**: The dial-native breathing pacer provides visual scaling and optional soft harmonic cues, but does not yet announce phase changes via an `aria-live` region.
- **Forced Colors (`forced-colors: active`)**: Custom SVG progress rings and styled range sliders have not yet been audited under Windows High Contrast mode.
- **Audio autoplay & hardware ANC**: Browsers require a user gesture to unlock Web Audio after reload. Browsers also cannot toggle headphone hardware ANC directly; optional **Adaptive** noise masking requires local microphone permission on HTTPS or `localhost`.
- **Decorative spectrum canvas**: The Audio Lab spectrum visualizer is decorative (`aria-hidden="true"`).

## Reporting Accessibility Barriers

If you encounter an accessibility barrier—or have ideas to make **Still** work better with your assistive technology—please reach out:

- Open an issue at [github.com/hoxuanji/Still/issues/new/choose](https://github.com/hoxuanji/Still/issues/new/choose) (please note your browser, OS, and any assistive technology used).
- Or start a thread in [GitHub Discussions](https://github.com/hoxuanji/Still/discussions).

Both accessibility reports and pull requests are warmly welcomed.
