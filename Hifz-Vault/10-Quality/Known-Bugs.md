---
title: "Known Bugs"
status: partial
tags: [quality, security]
created: 2026-11-29
updated: 2026-12-23
---
No bug tracker exists; this note lists defects verified in the current source and test run.
The test suite is red, so several items are recorded as failing tests rather than fixed code.

## Test suite

On 2026-12-23, `node --test` runs 121 tests: 111 pass and 10 fail. The failing files are `feedback.test.js`, `learning-cards-source.test.js`, `learning-client.test.js`, `tmp/search-test.js` and `ui-layout.test.js`.

- `ui-layout.test.js` reads `index.html` and expects the app markup there. `index.html` is now the public marketing page; the app is `app.html`.
- `learning-client.test.js` also reads `index.html` as the app shell.
- `feedback.test.js` is a plain assert script, not a `node:test` file. It checks script and stylesheet order in each shipped `index.html` and expects feedback assets that the marketing page does not load.
- `learning-cards-source.test.js` pins the source library to 5,480 cards and expects an audit report with the same total.
- `tmp/search-test.js` is a CDP browser script that needs a server at `http://127.0.0.1:8124` and a browser debugging endpoint (`tmp/cdp.js` drives headless Edge). It cannot pass in a plain test run.
- A re-run during this documentation pass reported 11 failures, adding `learning-cards.test.js`, which pins an exact sentence in `Hifz-learning-evidence-report.md`. The exact count is not stable across runs.
- `package.json` has a stub `test` script (`echo "Error: no test specified" && exit 1`), so `npm test` never runs the suite.

## Confirmed code defects

| Issue | Evidence | Impact |
| --- | --- | --- |
| CSP blocks external card images the server accepts | `cleanDeck()` accepts `https://`; Caddy CSP is `img-src 'self' data:` | External images fail in production |
| Backup omits uploads | `deploy/backup.sh` stages only `db.json` and `secret.key` | Card images are lost after a restore |
| Uploads are never deleted | No unlink in `server.js`; deck deletion prunes progress only | Disk use grows without bound |
| JSON `null` body returns 500 | `readBody()` resolves `null`; routes read `body.email` | Unhandled TypeError instead of a 400 |
| Static demo exposes answers | `netlify-static-demo/demo-data.js` contains full decks | Public preview cannot be used for exams |
| Netlify README understates demo size | `README-NETLIFY.md` says 1.48 MB; `demo-data.js` is 2,190,506 bytes | Documentation drift |

## Documented product gaps (not bugs)

- No self-service password reset or email verification (`deploy/README.md`, [[Roadmap]]).
- No purchase records; checkout is a prototype with no payment processor.
- The JSON store is a single file rewritten on every grade.
- There is no sharing feature today. `db.shares` is legacy data.

> [!note] No tracker
> No issue database, severity field, reproduction record or fix status exists. The list above is a point-in-time audit.

## Related
- [[Home]]
- [[Tech-Debt]]
- [[Security-Checklist]]
- [[Testing-Strategy]]
- [[Release-Checklist]]
