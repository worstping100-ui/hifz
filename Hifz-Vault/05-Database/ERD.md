---
title: "ERD"
status: documented
tags: [database]
created: 2026-11-29
updated: 2026-12-23
---
Five top-level arrays form a small graph centred on users and decks. Cards are embedded, and progress and review rows join deck and card by string key.
The JSON file enforces no referential integrity. Relations are resolved in application code.

```mermaid
erDiagram
  USERS {
    string id PK
    string email UK
    string salt
    string hash
    number createdAt
    object streak
  }
  DECKS {
    string id PK
    string ownerId FK
    string title
    string subject
    string author
    string description
    number deckVersion
    string price
    string changes
    boolean allowExport
    array sections
    array examSections
    array cards
    array sharedWith "legacy"
    number updatedAt
  }
  CARDS {
    string key PK
    string type
    string q
    string a
    string why
    string img
    string level
    number difficulty
    string section
    boolean exam
    array choices
    number correct
    array items
    number required
    array left
    array right
    array match
  }
  SHARES {
    string code PK
    string deckId FK
    string ownerId FK
    string createdAt
    string claimedBy FK
  }
  PROGRESS {
    string userId FK
    string deckId FK
    string key FK
    number misses
    number due
    number interval
    number reps
    number lastAt
    number stability
    number difficulty
    string model
    string lastRating
  }
  REVIEWS {
    string userId FK
    string deckId FK
    string key FK
    number at
    string rating
    boolean correct
    number latencyMs
    number elapsedDays
    string response
    string model
    object before
    object after
  }

  USERS ||--o{ DECKS : "ownerId"
  USERS ||--o{ PROGRESS : "userId"
  USERS ||--o{ REVIEWS : "userId"
  USERS ||--o{ SHARES : "legacy owner or claimer"
  DECKS ||--o{ CARDS : "cards[] embedded"
  DECKS ||--o{ PROGRESS : "deckId"
  DECKS ||--o{ REVIEWS : "deckId"
  DECKS ||--o{ SHARES : "legacy deckId"
  CARDS ||--o{ PROGRESS : "key"
  CARDS ||--o{ REVIEWS : "key"
```

## Integrity rules enforced in code

- `deckAccess()` allows a deck only when `deck.ownerId === user.id`. There is no recipient access today.
- `pruneDeckProgress()` deletes progress rows when their deck is deleted.
- `pruneMissingCards()` deletes progress rows whose card key vanished in a deck edit.
- Card keys must match `/^[\w-]{1,64}$/` or the server replaces them with a fresh `uid()`.
- `progress` rows behave as if `(userId, deckId, key)` were unique, but nothing enforces it. `recordProgress()` updates the first match and `mergeProgressState()` avoids a second row on a demo merge.
- `reviews` is append-only. Nothing deletes a review event.

> [!warning] No database constraints
> A hand-edited `db.json` can break every relation above. Treat `data/` as private and change it only through the app or the documented scripts. See [[Backup-Security]].

## Related
- [[Home]]
- [[Schema-Overview]]
- [[Users]]
- [[Decks]]
- [[Cards]]
- [[Shares]]
- [[Progress]]
