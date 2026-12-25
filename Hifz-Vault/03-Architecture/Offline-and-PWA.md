---
title: "Offline and PWA"
status: documented
tags: [architecture, mobile]
created: 2026-11-29
updated: 2026-12-23
---
The app has no service worker, no web app manifest file and no offline card study. It needs the server for every session; `localStorage` holds preferences, deck summaries, guest progress and a resume record, never card answers.

## What exists

| Key | Shape | Purpose |
| --- | --- | --- |
| `flashcards.v2` | `{ prefs, cache }` | Preferences and a card-free deck summary cache (`STORAGE_KEY`, `loadState()`/`saveState()`) |
| `flashcards.demo.v1` | `{ progress, days }` | Guest Demo Mode schedule and study days (`DEMO_KEY`) |
| `flashcards.resume.v1` | deck id, card keys, index, marks, streak fields | Resume an in-progress session; no card text or answers (`RESUME_KEY`, `saveStudyResume()`) |
| `flashcards.v1` | Legacy decks | Migrated once on sign-in, then removed (`LEGACY_KEY`) |

- `cache` is built by `cacheSummaries()` from deck names and counts. It contains no card text, answers, choices or study history.
- Static assets are served with `Cache-Control: no-cache`, so the browser revalidates them (`serveStatic()` in `server.js`).
- Uploaded images are served with `public, max-age=31536000, immutable`.
- `server.js` allowlists `/manifest.webmanifest` and knows the `.webmanifest` MIME type, but no manifest file exists at the repository root and no page links one.

## What does not exist

> [!note] Offline study is not implemented
> There is no service worker, no manifest file, no precache of decks or cards, no offline grading queue and no background sync. The app also cannot be installed as a PWA. This is a documented gap, not a planned feature in the code.

## On a phone with no connection

- `api()` in `app.js` rejects with `Could not reach the server` when `fetch` fails. A 502, 503 or 504 from a proxy becomes `The server is not running`.
- The locked library can still show cached deck names and counts. Cards cannot be opened or studied.
- The static Netlify demo is different: `api-shim.js` answers `/api/*` in the browser from `demo-data.js` and keeps progress under `hifz-netlify-demo-v1`. It can run offline once the browser has cached the page and data, but it is not an installed PWA and it ships full answers. See [[ADR-0006-Static-Netlify-Demo-with-API-Shim]] and [[Mobile-and-iPhone-UX]].

## Related
- [[Home]]
- [[State-Management]]
- [[Mobile-and-iPhone-UX]]
- [[Deployment]]
