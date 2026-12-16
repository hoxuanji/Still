# Security Policy

## Scope & Privacy Model

**Still** is a 100% client-side, offline-first static web application. It has no backend database, no user accounts, no third-party analytics, and no external network requests after loading.

- Preferences, focus history, soundscape mixes, and scratchpad notes are stored strictly inside your browser's `localStorage`.
- Optional **Adaptive Noise Masking** reads local microphone RMS volume solely inside the browser's `AudioContext` (never connected to speaker output, never recorded, and never transmitted).
- The bundled `server.js` is intended for local or lightweight static hosting and enforces an explicit public-asset allowlist.

## Supported Versions

Security fixes are applied to the latest commit on the `main` branch.

| Version | Supported |
| --- | --- |
| `main` / `1.x` | Yes |

## Reporting a Vulnerability

If you discover a security or privacy issue (for example, an XSS vector via URL hash parsing, Service Worker cache issue, or static server path-handling bug in `server.js`), **please do not open a public GitHub issue**.

Instead, report it privately via **GitHub Private Vulnerability Reporting** under the **Security → Advisories** tab on [github.com/hoxuanji/Still](https://github.com/hoxuanji/Still/security/advisories).

Please include:
- A clear description of the issue and its potential impact
- Steps to reproduce (browser/Node version and exact payload or request)
- A suggested fix if you have one

We aim to acknowledge reports within 72 hours and publish a fix promptly once verified.
