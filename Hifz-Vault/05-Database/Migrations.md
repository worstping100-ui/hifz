---
title: "Migrations"
status: documented
tags: [database]
created: 2026-11-29
updated: 2026-12-23
---
There is no versioned database migration framework. Compatibility is handled by lazy normalisation in code.
The only explicit migrations move pre-account browser decks and guest demo progress into an account.

## Server-side normalisation

| Area | Behaviour |
| --- | --- |
| Missing collections | `users`, `decks`, `progress` and `reviews` default to `[]` at startup. `shares` is left untouched |
| Corrupt store | Invalid JSON or a wrong top-level shape throws and the server refuses to start. It never silently resets |
| Legacy progress | `progressMap()` maps a missing `due` to `0` when `misses > 0`, else `null`. The next review runs `Learning.migrateLegacyState()` |
| Legacy streak | `userStreak()` fills missing `days`, `frozen`, `freezes` and `nextFreezeAt` |
| Deck shape | Every `PUT` runs `cleanDeck()`, which rewrites the deck into the current shape |
| Cards | `cleanDeck()` regenerates an invalid key, fills `difficulty`, `conceptId`, `retrieval` and `promptKind`, and reshuffles match columns |

## Client-side migration

- `flashcards.v2` (`STORAGE_KEY`) holds preferences and a card-free summary cache. `flashcards.v1` (`LEGACY_KEY`) held whole decks.
- On sign-in, `migrateLegacyDecks()` reads the v1 decks and pushes them into the account. It removes `flashcards.v1` only after every deck has been pushed.
- After a guest signs up or logs in, `mergeDemoProgress()` posts the local `flashcards.demo.v1` rows and days to `/api/demo/merge`. Local guest state is cleared only on success.
- `flashcards.resume.v1` holds a study resume: deck id, card keys and counters, never card text.

## Operational schema changes

Manual password reset (`deploy/reset-password.js`) rewrites `salt` and `hash` atomically with mode `0600`. Restoring `secret.key` preserves sessions; deleting it signs everyone out. See [[Password-Handling]].

> [!todo] No migration tool
> There are no numbered migrations, no schema version field in `db.json`, and no rollback command. A schema change is either hand-written or absorbed by the normalisation paths above.

## Related
- [[Home]]
- [[Schema-Overview]]
- [[State-Management]]
- [[Backup-and-Restore]]
- [[Data-Retention]]
