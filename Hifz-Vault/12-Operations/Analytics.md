---
title: "Analytics"
status: documented
tags: [operations]
created: 2026-11-29
updated: 2026-12-23
---
Analytics is local only. The app sends no usage data to an analytics vendor or an analytics backend.
Product signals are the records the Hifz server already keeps, plus a browser event hook that stays on the device.

## What exists

- `GET /api/health` returns `{ ok: true, users: N, decks: N }` from the live counts.
- `db.json` holds accounts, decks, progress rows, review events and streak days. `db.reviews` records each committed answer with its rating, latency and the schedule before and after.
- `demoEvent()` in `app.js` dispatches a `hifz:demo` CustomEvent and writes a `console.debug` line for demo actions such as `demo_started`, `demo_card_studied`, `locked_item_tapped` and `demo_banner_cta_clicked`. It makes no network request.
- The app renders its own numbers in the browser: due counts, mastery, the session summary, the streak week and the heatmap.
- `index.html` and `app.html` load only first-party scripts. There is no Google Analytics, Plausible, Matomo, PostHog, Sentry or tag manager.

## What does not exist

There is no analytics dashboard, no aggregation job, no cohort or retention report, no funnel, and no third-party telemetry. Reading the data means querying `db.json` or the review log by hand.

## Privacy effect

No study data leaves the Hifz server and the learner's browser. The review log stays in the same JSON store as the account data. See [[Privacy-and-Data-Policy]].

## Related
- [[Monitoring-and-Logging]]
- [[Progress-and-Stats]]
- [[Cost]]
- [[Privacy-and-Data-Policy]]
