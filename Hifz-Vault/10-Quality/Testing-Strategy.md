---
title: "Testing Strategy"
status: documented
tags: [quality]
created: 2026-11-29
updated: 2026-12-23
---
Tests use Node's built-in runner (`node --test`). There is no CI, and the suite is red.
On 2026-12-23 it runs 121 tests: 111 pass and 10 fail.

## Test inventory

Nineteen root test files plus one browser script:

- `cards-text.test.js`, `checkout.test.js`, `deck-icon.test.js`, `demo-mode.test.js`
- `digits.test.js`, `due-exit.test.js`, `feedback.test.js`
- `learning-cards-source.test.js`, `learning-cards.test.js`, `learning-client.test.js`, `learning-server.test.js`, `learning.test.js`
- `motion.test.js`, `real-site.test.js`, `resume-study.test.js`, `role-mode.test.js`
- `study-sound.test.js`, `ui-layout.test.js`, `xss.test.js`
- `tmp/search-test.js` (CDP browser flow, not a unit test)

Several tests exercise `server.js` on an ephemeral port with a temporary `DATA_DIR`, or read the shipped HTML, CSS and JS as text. `xss.test.js` covers email rejection, upload magic bytes, SVG refusal, response headers and Arabic text round-trips.

## Recorded result

`node --test` on 2026-12-23: 121 tests, 111 pass, 10 fail. Failures are in `feedback.test.js`, `learning-cards-source.test.js`, `learning-client.test.js`, `tmp/search-test.js` and `ui-layout.test.js`.

Main causes visible in the files:

- `ui-layout.test.js` and `learning-client.test.js` read `index.html` as the app shell. The app markup moved to `app.html`.
- `feedback.test.js` checks feedback asset order in `index.html`, which is now the marketing page, and is written as a plain assert script.
- `learning-cards-source.test.js` pins 5,480 source cards.
- `tmp/search-test.js` needs a running server and a CDP browser session (`tmp/cdp.js` drives headless Edge).

A re-run during this documentation pass reported 11 failures, adding `learning-cards.test.js`, which pins an exact sentence in `Hifz-learning-evidence-report.md`. Treat the count as a baseline, not a fixed number.

## The npm script

`package.json` defines `test` as `echo "Error: no test specified" && exit 1`. It is a stub. Run `node --test` directly, or pass file names to run a subset.

## Ad-hoc verification scripts

Root scripts `verify-bio.cjs`, `verify-decks.cjs`, `verify-eng.cjs`, `verify-exams.cjs`, `verify-isl.cjs`, `verify-lang.cjs`, `verify-lit.cjs` and `exam-data/validate.cjs` check real data.

- They set `process.exitCode = 1` on a failed check.
- Several read `data/db.json` and `data/secret.key`, forge a signed `fc_sid` for an owner account, and call a live server at `127.0.0.1:8123` (`verify-decks.cjs`).
- `exam-data/validate.cjs` validates the per-subject exam data files and needs no server.

## Manual checks

- `node --check app.js` and `node --check server.js`.
- Browser QA across signed-out demo, signed-in home, deck picker, study card, streak dialog and settings.
- Themes gold/light/midnight, English and Arabic/RTL, keyboard focus and mobile width.
- No console errors.

## What does not exist

> [!warning] No CI, coverage or lint gate
> No `.github` workflow, coverage report, lint configuration or automated release gate. A red suite can ship because nothing blocks it. See [[Release-Checklist]] and [[Known-Bugs]].

## Related
- [[Home]]
- [[Known-Bugs]]
- [[Release-Checklist]]
- [[Tech-Debt]]
