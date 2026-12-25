---
title: "Tech Stack"
status: documented
tags: [architecture, tech-stack]
created: 2026-11-29
updated: 2026-12-23
---
Hifz is one Node process with zero runtime dependencies, serving a vanilla HTML, CSS and JavaScript client.
`package.json` now exists for Astryx and StyleX design tooling, but the app server never loads it.

## Runtime

| Layer | Choice | Evidence |
| --- | --- | --- |
| Server | Node.js built-ins `http`, `fs`, `path`, `crypto`, plus `./learning.js` | `server.js` requires |
| Documented minimum | Node 20 or newer | `README.md`, `deploy/README.md` |
| Observed local version | v24.21.0 | local runtime, 2026-12-23 |
| Client | HTML + CSS + plain JavaScript, no framework | `app.html`, `index.html`, `app.js` |
| Learning model | FSRS-6 in `learning.js`, shared by server and browser | `learning.js` |
| Persistence | One JSON file `db.json` plus `secret.key` | `server.js`, `data/` |

## Surfaces and scripts

- **Public page** `index.html`: Arabic-first, `dir="rtl"`, mostly inline style, links `pricing.css`, loads `digits.js`, `plans.js`, `pricing.js`. It links to `app.html?enter=1`.
- **App** `app.html`: loads `styles.css`, `feedback.css`, `apple.css`, `pricing.css`, then `digits.js`, `learning.js`, `sounds.js`, `feedback.js`, `pricing.js`, `plans.js`, `app.js`.
- **Checkout** `checkout.html`: `dir="rtl"` with `data-theme="gold"`, loads `styles.css`, `checkout.css`, `digits.js`, `plans.js`, `checkout.js`. Prototype only.
- **Server** `server.js`: starts with `node server.js` or `npm start`; the health check is `/api/health`.

There is no bundler, no build step, no TypeScript, no client router and no component framework in the running app. The UI is HTML strings rendered into `#app` by `render()` in `app.js`.

## Design tooling

`package.json` (name `default-project`) lists `@astryxdesign/cli`, `@astryxdesign/core`, `@astryxdesign/theme-neutral` and `@stylexjs/stylex` for the design system and the marketing page. `node_modules/` and `package-lock.json` exist locally, and `node_modules/` is gitignored. The `start` script is `node server.js`; the `test` script is still a stub.

## Styling and type

- App themes are `data-theme` values `gold` (Starlight, default), `light` (Dawn) and `midnight` (Night), named in `THEMES` in `app.js` and defined as tokens in `styles.css`.
- The public page has its own theme key `hifz-theme` (`light` or `dark`) and its own palette. It is a separate surface, not the app theme.
- Fonts are self-hosted in `fonts/`: Newsreader, Hanken Grotesk, Amiri and IBM Plex Mono. See [[Arabic-Typography-and-RTL]] and [[Design-System]].

## Tests

The suite uses Node's built-in runner: `node --test`. On 2026-12-23 it reports 121 tests, 111 pass and 10 fail. The failing files are `feedback.test.js`, `learning-cards-source.test.js`, `learning-client.test.js`, `tmp/search-test.js` and `ui-layout.test.js`. The suite is not green. See [[Testing-Strategy]].

## Hosting

- Primary: VPS with Caddy and systemd, Node bound to `127.0.0.1:8123` (`deploy/`).
- Static preview: `netlify-static-demo/` with an in-browser API shim.
- Local phone testing: `HOST=0.0.0.0` over plain HTTP on the LAN.

See [[Deployment]], [[Environments]] and [[ADR-0001-Vanilla-Frontend-and-No-Build-Step]].

## Related
- [[Home]]
- [[Overview]]
- [[Folder-Structure]]
- [[Performance]]
- [[ADR-0002-Node-Server-with-JSON-File-Storage]]
