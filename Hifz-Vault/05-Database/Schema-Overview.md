---
title: "Schema Overview"
status: documented
tags: [database]
created: 2026-11-29
updated: 2026-12-23
---
The application state is one JSON file with five top-level arrays: `users`, `decks`, `shares`, `progress` and `reviews`.
Writes replace the whole file atomically. There is no SQL database, no index and no migration framework.

## Storage mechanics

- `DATA_DIR` defaults to `./data` and can be overridden by environment variable. `DB_FILE` is `data/db.json`, the signing key is `data/secret.key`, uploads go to `data/uploads/`.
- `readJson(file, fallback)` returns the fallback only when the file is missing (`ENOENT`). Unreadable or invalid JSON throws, and the server refuses to start rather than start with an empty store.
- `writeJson(file, value)` writes `file + '.tmp'` and renames it over the target, an atomic replace.
- The root value must be an object, not an array.
- `users`, `decks`, `progress` and `reviews` must be arrays when present, and missing ones default to `[]`. `shares` is not checked at startup.
- `persist()` writes the entire database after every mutation.

## Collections

| Collection | One row is | Primary lookup | Snapshot 2026-12-23 |
| --- | --- | --- | --- |
| [[Users]] | an account with scrypt credential and streak history | `id`, `email` | 5 rows |
| [[Decks]] | an owned deck with embedded cards | `id`, `ownerId` | 19 rows |
| [[Cards]] | embedded inside `decks[].cards` | `key` within a deck | 6,544 cards |
| [[Shares]] | legacy single-use share code | `code`, `deckId` | 4 rows |
| [[Progress]] | SRS state for one `(user, deck, card)` | `(userId, deckId, key)` | 155 rows |
| `reviews[]` | one graded answer event with before/after state | `(userId, deckId, key, at)` | 42 rows |

Counts are a dated snapshot of the local `data/db.json`, not constants.

> [!note] Cards are nested
> There is no top-level `cards` array. The [[Cards]] note documents the embedded document shape.

> [!note] Shares are legacy
> `shares[]` survives from older builds. The current server has no share route and never reads it. See [[Shares]].

## Relations

```mermaid
erDiagram
  USERS ||--o{ DECKS : owns
  USERS ||--o{ PROGRESS : studies
  USERS ||--o{ REVIEWS : answers
  DECKS ||--o{ PROGRESS : "keyed by card key"
  DECKS ||--o{ REVIEWS : "keyed by card key"
  USERS ||--o{ SHARES : "legacy owner or claimer"
  DECKS ||--o{ SHARES : "legacy deck"
```

Full detail in [[ERD]]. Access control is resolved by `deckAccess()` in `server.js`, which allows only the deck owner.

## Indexes and performance

> [!warning] Linear scans only
> No explicit index exists. Every lookup is `find`, `findIndex`, `filter` or `some` over the arrays, and every grade rewrites the whole file. With 6,544 cards and a growing cohort this is the first scaling limit. See [[Performance]] and [[ADR-0002-Node-Server-with-JSON-File-Storage]].

## Related
- [[Home]]
- [[ERD]]
- [[Decks-and-Cards-Model]]
- [[Data-Retention]]
- [[Migrations]]
