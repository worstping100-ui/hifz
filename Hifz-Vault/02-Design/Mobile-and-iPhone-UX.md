---
title: "Mobile and iPhone UX"
status: documented
tags: [design, mobile, architecture]
created: 2026-11-29
updated: 2026-12-23
---
The phone is the primary study device: a single column, a floating tab bar and 44px targets on touch screens.
There is no installed app and no offline study path, so an iPhone needs a connection to the server.

## Shell and navigation

- `app.html` sets `viewport-fit=cover`, and the layout uses `env(safe-area-inset-bottom)` so the tab bar clears the home indicator.
- Below 701px the topbar is sticky at the top and the tab bar is a floating capsule, centred at the bottom with three tabs: Home, Streak, Settings.
- At 701px and wider the topbar becomes a fixed 72px icon rail and the tab bar is replaced by the rail.
- The tab bar hides while a deck or study sheet is open (`body.sheet-open`).

## Breakpoints observed

| Width | Effect | Source |
| --- | --- | --- |
| ≤700px | compact topbar, 44px account and theme buttons, deck and study sheet inset by 14px | `apple.css`, `styles.css` |
| ≤560px | picker rows wrap; the selection controls move below the row | `apple.css` |
| ≤430px | app inline padding drops to 16px; single-column streak rules | `apple.css` |
| ≤360px | smaller due figure, narrower tabs, the due button loses its label | `apple.css`, `styles.css` |
| ≥701px | fixed icon rail, wider home | `apple.css`, `styles.css` |
| ≥768px | home becomes the two-column grid | `apple.css` |

The study measure stays a single centred column.

## Touch

- `@media (pointer: coarse)` raises buttons, fields, tabs, picker controls and menu rows to a 44px minimum in both `styles.css` and `apple.css`.
- `@media (hover: none)` removes hover-only affordances and keeps pressed states.
- Active states use a small scale press (`transform: scale(.985)` on the home call to action, `.94` on tabs), both disabled under reduced motion.

## iPhone constraints

- The product brief describes students on a phone, often over Wi-Fi. The server must be reachable for every study action.
- No service worker and no manifest file exist on disk, so there is no installable PWA and no offline study. `manifest.webmanifest` is listed in the static allowlist but the file is absent. See [[Offline-and-PWA]].
- When the server is unreachable, `api()` reports `Could not reach the server`, or `The server is not running` on a 502, 503 or 504. Cached deck names and counts can still render, but cards cannot be studied.
- The static Netlify preview needs no server and keeps progress in `localStorage`, but it publishes the answers and is not an installed app. See [[ADR-0006-Static-Netlify-Demo-with-API-Shim]].
- Arabic and RTL mirror the whole UI, so the phone layout follows the same direction rules as desktop. See [[Arabic-Typography-and-RTL]].

> [!todo] No device testing record
> TODO: not implemented / unknown. The repository has no iPhone device matrix, Safari-specific test notes or touch-gesture audit. The release checklist records only a generic mobile-width smoke test.

## Related
- [[Home]]
- [[Design-System]]
- [[Accessibility]]
- [[Offline-and-PWA]]
- [[Release-Checklist]]
- [[Guest-Mode]]
