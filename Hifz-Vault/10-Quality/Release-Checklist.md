---
title: "Release Checklist"
status: documented
tags: [quality, operations]
created: 2026-11-29
updated: 2026-12-23
---
A release checklist for the current layout: `index.html` is the public page, `app.html` is the app and `checkout.html` is the checkout prototype.
Use it with [[Security-Checklist]] before exposing a new deployment.

## Code and syntax

- [ ] `node --check app.js` and `node --check server.js` pass.
- [ ] Root `app.js`, `app.html`, `index.html`, `styles.css` and `server.js` are the authoritative versions; copies in `publish/`, `netlify-static-demo/` and `prev-live-*` may lag.
- [ ] No temporary QA routes, test accounts or debug data remain.
- [ ] `node --test` has been run and its result read. The 2026-12-23 baseline is 121 tests, 111 pass, 10 fail, and `npm test` is a stub. There is no green gate.
- [ ] Any failure in a changed area is fixed or recorded in [[Known-Bugs]].

## Data

- [ ] `verify-*.cjs` scripts and `exam-data/validate.cjs` pass against a live server with local `data/db.json`.
- [ ] Deck and card counts match expectations. The 2026-12-23 snapshot has 19 decks and 6,544 cards; treat it as dated, not fixed.
- [ ] Exam cards remain in their matching paper folder.
- [ ] `data/` is excluded from uploads: `.gitignore` and `rsync --exclude 'data/'`.
- [ ] On a fresh install, seed `db.json`, `secret.key` and `uploads/` into `/var/lib/flashcards` and give them to the `flashcards` user.

## Deployment

- [ ] Caddy domain and DNS are correct; ports 80 and 443 are reachable.
- [ ] Firewall allows only 22, 80 and 443. Never 8123.
- [ ] `flashcards.service` sets `HOST=127.0.0.1`, `PORT=8123`, `DATA_DIR=/var/lib/flashcards` and `TRUST_PROXY=1`.
- [ ] `flashcards-backup.timer` is enabled and an encrypted off-site copy of archives is arranged.
- [ ] `GET /api/health` returns the expected user and deck counts.
- [ ] Font endpoints return 200 with `font/woff2`.

## Browser smoke test

- [ ] Public page loads at `/` and links to `app.html?enter=1`.
- [ ] Signed-out demo library, signed-in home, deck picker, study card, streak dialog and settings.
- [ ] Themes: gold (Starlight, default), light (Dawn) and midnight (Night).
- [ ] English and Arabic/RTL; Latin emails stay LTR.
- [ ] Keyboard focus and mobile width.
- [ ] No console errors.
- [ ] If checkout changed: prices in LYD from `plans.js`, and remember it has no payment processor.

## Related
- [[Home]]
- [[Deployment]]
- [[Testing-Strategy]]
- [[Security-Checklist]]
- [[Known-Bugs]]
