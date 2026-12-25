---
title: "Multi-device Sync"
status: documented
tags: [accounts, architecture]
created: 2026-11-29
updated: 2026-12-23
---
The server is the source of truth for decks, progress, review events and streak.
The browser keeps preferences, a card-free summary cache and guest demo progress, so a second device sees changes at the next pull, not instantly.

## What syncs

| Data | Where it lives | Syncs across devices |
| --- | --- | --- |
| Decks and cards | `db.decks` | Yes, by whole-deck `PUT` |
| Study schedule | `db.progress` | Yes, per account |
| Review events | `db.reviews` | Yes, append-only |
| Streak history | `user.streak` | Yes, on every committed study action |
| Preferences, theme, language, Student/Teacher switch | `localStorage` `flashcards.v2` | No |
| Summary cache for the signed-out library | `flashcards.v2` | No |
| Guest demo progress | `flashcards.demo.v1` | No, merged once into an account |

## Pull and push

```mermaid
sequenceDiagram
  participant A as Device A
  participant S as Server (db.json)
  participant B as Device B

  A->>S: PUT /api/decks/:id (serialised by pushChains)
  S-->>A: {deck}
  B->>S: GET /api/decks on focus or visibility change
  S-->>B: Latest decks
  B->>S: Study grade POST
  S->>S: recordProgress for B's user
  Note over A,B: No merge of simultaneous deck edits
```

- `pullDecks()` runs at boot, after sign-in and from `recheckServer()` on window focus or visibility change. It replaces `state.decks` with the server list.
- `pushDeck()` serialises `PUT` calls per deck through `pushChains`. The chain is per browser tab, not global.
- `recheckServer()` also clears the active study session and returns home when the signed-in identity changes.
- Grades on one device appear on another after the other device pulls, because progress and streak are stored per account.

## Limitations

> [!warning] Last writer wins
> The server stores no revision or ETag for a deck and does not compare the incoming copy with the stored one. Two devices editing the same deck can overwrite each other. There is no field-level merge, no conflict prompt and no realtime channel.

- Legacy decks from `flashcards.v1` are pushed into the account on first sign-in by `migrateLegacyDecks()`.
- Guest demo progress is device-local. It is merged once after signup or login (see [[Guest-Mode]]).
- The static Netlify demo keeps progress in its own browser storage and never syncs it.

## Related
- [[Home]]
- [[Auth-Flow]]
- [[State-Management]]
- [[Guest-Mode]]
- [[Backup-and-Restore]]
- [[Offline-and-PWA]]
