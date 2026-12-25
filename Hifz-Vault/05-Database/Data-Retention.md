---
title: "Data Retention"
status: documented
tags: [database, security]
created: 2026-11-29
updated: 2026-12-23
---
Progress rows are removed when their deck or card disappears, and streak history is trimmed to 400 days.
There is no age-based deletion of study history, no upload cleanup and no account erasure flow.

## Automatic deletion

| Data | Trigger | Code |
| --- | --- | --- |
| All progress for a deck | Owner deletes the deck | `pruneDeckProgress()` in `server.js` |
| Progress for removed cards | Any deck `PUT` | `pruneMissingCards()` in `server.js` |
| Streak days older than 400 days | Every `markStudyDay()` | cutoff and filter in `server.js` |
| Demo days beyond 400 on merge | `POST /api/demo/merge` | slice in `server.js` |
| Local backup archives older than `KEEP_DAYS` (default 14) | Daily backup job | `deploy/backup.sh` |

## What is kept

- Progress rows have no time-based expiry. A card studied once can keep its schedule indefinitely.
- Review events in `reviews[]` are append-only. No route prunes them, not even deck deletion.
- Uploaded images in `DATA_DIR/uploads` are never deleted by application code.
- Legacy `shares[]` rows are never read or deleted by current code.
- Ad-hoc `.bak` and `db.backup-*` files in `data/` are not managed by the app.
- Accounts have no deletion endpoint. Only decks can be deleted. See [[Account-Deletion]].

> [!warning] Erasure policy is unknown
> No GDPR-style erasure flow exists, and no retention period is defined for accounts or review events. See [[Privacy-and-Data-Policy]] and [[Open-Questions]].

## Related
- [[Home]]
- [[Progress]]
- [[Streak-Data]]
- [[Privacy-and-Data-Policy]]
- [[Backup-and-Restore]]
