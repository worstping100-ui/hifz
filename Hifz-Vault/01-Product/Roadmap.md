---
title: "Roadmap"
status: partial
tags: [product, planning]
created: 2026-11-29
updated: 2026-12-23
---
No dated roadmap exists in the repository. This note lists only gaps that the source code confirms.
Items are candidates for planning, not commitments.

## Confirmed gaps

| Item | Evidence |
| --- | --- |
| Payment processor and purchase records | `checkout.js` is a prototype; `plans.js` holds prices only |
| Self-service password reset | Only the operator script `deploy/reset-password.js` exists |
| Email verification or email delivery | No email code in the repository |
| Account deletion and erasure | No endpoint in `server.js` |
| Offline study and PWA install | No service worker or manifest file on disk. `manifest.webmanifest` is in the static allowlist but no such file exists. |
| Statistics beyond the heatmap and the session score grid | `viewStreak()`, `viewSummary()` |
| Conflict detection for concurrent deck edits | `PUT /api/decks/:id` replaces the deck with no version check |
| Server-side session revocation | Sessions are signed cookies with an expiry and no server-side list |
| CSRF tokens | None. The session cookie is `SameSite=Lax`. |
| Backup of uploaded images | `deploy/backup.sh` archives `db.json` and `secret.key` only |
| Rate limits on deck writes | Study, auth, demo and upload routes are limited; `PUT` and `DELETE /api/decks/:id` are not |

## Legacy areas

- Sharing: the current app has no share control and the server has no share route. `db.shares` is legacy data. Whether sharing returns is unknown. See [[Shares]].
- Per-deck export: `allowExport` is still carried in the deck model, but no UI reads it. The working export is the whole-library JSON backup. See [[Features]].

## Explicit constraints

`PRODUCT.md` requires preserving current function and keeping the streak as presentation only. Server day thresholds, freezes, grading and the deck data format must not change for a visual redesign. The checkout must not be described as a working purchase flow.

> [!warning] Not a schedule
> TODO: not implemented / unknown. There are no dates, owners, priorities or milestone definitions in the repository.

## Related
- [[Home]]
- [[Features]]
- [[Known-Bugs]]
- [[Tech-Debt]]
- [[Release-Checklist]]
