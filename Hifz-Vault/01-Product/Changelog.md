---
title: "Changelog"
status: partial
tags: [product, quality]
created: 2026-11-29
updated: 2026-12-23
---
The repository has no root `CHANGELOG.md`, no release tags and no dated release log.
This note records what can be dated from files on disk today. It does not reconstruct a release history.

## What exists

| Evidence | What it records |
| --- | --- |
| Git | Branch `main`, one commit (`bedb1ea Initial commit: Hifz app + landing page`). Many working files are untracked, so their history is not in git. |
| `package.json` | `version` `1.0.0`. `start` runs `node server.js`. `test` is an unset stub. |
| `DESIGN.md` | `version: 2` of the design document. This is not a product release version. |
| `publish/PUBLISH-NOTES.md` | Notes for a packaged build: seeded `data/`, VPS seeding steps, and verification results. That build reports 14 decks and 5,533 cards. |
| `puplish with out accounts/START-HERE.md` | A no-account viewing build with one demo identity. |
| `netlify-static-demo/README-NETLIFY.md` | A static preview where the answers are public. |
| `prev-live-2026-11-08/`, `prev-live-2026-11-16/` | Older snapshots of app files, kept outside the live tree. |

## Current shape (2026-12-23)

- App: `app.html` with `app.js`, `styles.css`, `apple.css`, `feedback.css`, `pricing.css`.
- Server: `server.js`, one Node process, no runtime dependencies.
- Public page: `index.html`, Arabic-first and RTL.
- Checkout: `checkout.html`, a prototype with no payment processor.
- Learning: FSRS-6 in `learning.js`, used by both the server and the client.

## Dated external snapshot

The local data store holds a dated state, not a release. On 2026-12-23 `data/db.json` holds 5 users, 19 decks, 6,544 cards, 4 legacy share rows, 155 progress rows and 42 review events. Treat the counts as a snapshot.

## Gaps

> [!todo] No release log
> TODO: not implemented / unknown. There are no per-release version numbers, release dates, authored entries or tags. What changed between the `prev-live-*` snapshots and today is unknown without diffing them, which this note does not do.

## Related
- [[Home]]
- [[Roadmap]]
- [[Release-Checklist]]
- [[Folder-Structure]]
- [[Recent-Changes]]
