---
title: "State Management"
status: documented
tags: [architecture, learning-engine]
created: 2026-11-29
updated: 2026-12-23
---
The server is the source of truth for decks and study progress. The browser keeps preferences, a card-free summary cache, guest demo progress, a resume record and one active session; there is no state library or reactive store.

## Persistent client state

All keys are defined at the top of `app.js`.

| Key | Content | Written by |
| --- | --- | --- |
| `flashcards.v2` | `{ prefs, cache }` | `saveState()` |
| `flashcards.demo.v1` | `{ progress, days }` for guests | `saveDemo()` |
| `flashcards.resume.v1` | In-progress session, card keys only | `saveStudyResume()` |
| `flashcards.v1` | Legacy deck store, migrated once | `migrateLegacyDecks()` |

- `prefs` defaults to `{ shuffle: true, lang: 'en', theme: 'gold', role: 'student' }`.
- `cache` holds deck summaries built by `cacheSummaries()`: names and counts, no card text, answers or history.
- The resume record holds `deckId`, `deckName`, `scope`, `section`, `index`, `cards` (keys), `known`, `missed`, `marks`, `reviews`, `streak`, `bestStreak` and `breakShown`. It never holds card text or answers.

## In-memory state

- `state = loadState()`, with `state.decks` always re-fetched from the server.
- `session = { user, online, checked }`.
- `route = { name, deckId }`, starting at `{ name: 'decks', deckId: null }`.
- `study`, the active session, plus `manage`, `pushChains` and other view locals.

`render()` switches on `route.name`: `decks`, `deck`, `manage`, `study`, `streak`, `settings`, `landing` or `subscribe`. It rebuilds the HTML string inside `#app` and then updates the nav, due button and footer.

## Recomputed vs stored

Due counts, missed counts and mastery figures are recomputed from the loaded cards on each render. After a grade, `applyProgress()` patches `misses`, `due`, `interval` and `reps` onto the in-memory card. Study history is not kept on the device.

## Synchronisation

- `api()` uses `fetch` with `credentials: 'same-origin'` and JSON bodies.
- `pullDecks()` runs on boot, and again on focus when the signed-in identity changed or the server was previously unreachable.
- `pushDeck()` keeps one promise chain per deck in `pushChains`, so two quick edits arrive in order.
- `recheckServer()` is bound to `focus` and `visibilitychange`. It checks `/api/me`. If the signed-in identity changed, it drops the study session and returns home. If the server is unreachable, it marks the session offline and the library locks.

> [!warning] No conflict resolution
> Beyond serialising saves per deck, there is no merge strategy. Two devices editing the same deck can overwrite each other. See [[Multi-device-Sync]].

## Diagram

```mermaid
flowchart LR
  S[Server db.json] -->|GET /api/me, /api/decks| M[In-memory state.decks]
  M --> R[render]
  M --> L[localStorage:<br/>prefs + summary cache]
  G[Guest progress] --> D[localStorage:<br/>flashcards.demo.v1]
  U[User action] --> A[api fetch]
  A --> S
  S --> P[Study response:<br/>FSRS + streak]
  P --> M
  D -->|merge on signup or login| S
```

## Related
- [[Home]]
- [[Offline-and-PWA]]
- [[Multi-device-Sync]]
- [[Progress-and-Stats]]
- [[SRS-Algorithm]]
- [[Guest-Mode]]
