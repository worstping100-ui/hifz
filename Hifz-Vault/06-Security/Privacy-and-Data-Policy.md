---
title: "Privacy and Data Policy"
status: documented
tags: [security, operations]
created: 2026-11-29
updated: 2026-12-23
---
The repository has no privacy policy or data-processing document; this note records what the code stores and retains.
Personal data covers email, password hashes, streak history, decks, study progress, review evidence and uploaded images.

## Data collected

| Data | Where | Purpose |
| --- | --- | --- |
| Email | `users.email` | Login identity |
| Password salt and scrypt hash | `users.salt`, `users.hash` | Authentication |
| Streak history | `users.streak.days`, `.frozen`, `.freezes` | Streak count and freezes |
| Deck content | `decks[]`, including full card text, answers and image paths | Study material |
| Progress | `progress[]` keyed by user, deck and card | Schedule |
| Review log | `reviews[]` with rating, correctness, latency, typed response, before and after state | Learning evidence |
| Uploaded images | `data/uploads/` | Card illustrations |
| Legacy share rows | `shares[]` | Historical; no current route reads them |

The local snapshot dated 2026-12-23 holds 5 users, 19 decks, 6,544 cards, 4 shares, 155 progress rows and 42 review events. Treat those counts as a dated snapshot, not constants.

## Browser storage

- `flashcards.v2`: preferences and the deck-summary cache used by the signed-out or locked library.
- `flashcards.demo.v1`: guest Demo Mode progress.
- `flashcards.resume.v1`: the last study position.
- `flashcards.v1`: the pre-account library, migrated once and then removed.
- `hifz-landing-seen`: landing-page flag.

## Retention and erasure

- Deleting a deck removes its progress rows. Editing a deck removes progress for cards that no longer exist.
- Streak history older than 400 days is trimmed.
- Review events are append-only and never pruned.
- There is no account deletion endpoint and no age-based expiry for users, decks or reviews. See [[Account-Deletion]] and [[Data-Retention]].
- Uploaded files are never deleted when their card or deck is deleted.
- VPS backups keep 14 days locally; off-site copying is manual.

## Export

Settings offers a Backup action (`backupData()` in `app.js`) that downloads owned decks and preferences as plain JSON. There is no server-side export of the account row, progress or reviews, and no way to import another account's history.

> [!warning] No published policy
> No privacy policy, consent flow, data-export request process, DPA or controller identity exists in the repository. See [[Open-Questions]].

## Related
- [[Home]]
- [[Data-Retention]]
- [[Account-Deletion]]
- [[Backup-Security]]
- [[Support-FAQ]]
