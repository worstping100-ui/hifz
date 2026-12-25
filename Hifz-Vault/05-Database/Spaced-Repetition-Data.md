---
title: "Spaced Repetition Data"
status: documented
tags: [database, learning-engine]
created: 2026-11-29
updated: 2026-12-23
---
SRS state lives in `progress[]` rows keyed by user, deck and card key, and is written on every committed grade.
The server is authoritative. The client patches its in-memory copy from each response.

## Row lifecycle

1. The first committed grade creates a row from `Learning.nextReview()`, with FSRS memory state plus `misses`, `reps`, `interval`, `due`, `lastAt` and `lastRating`.
2. `recordProgress()` updates the row, appends one event to `db.reviews`, and calls `persist()`, a whole-file atomic rewrite.
3. Deck edits prune rows for removed cards. Deck deletion prunes every row for that deck.

## Fields and schedule

The model is FSRS-6 with the 21 official default parameters and desired retention 0.90 (`learning.js`, used by both `server.js` and `app.js`).

| Outcome | `misses` | `reps` | `interval` | `due` |
| --- | --- | --- | --- | --- |
| Correct (`hard`, `good`, `easy`) | `0` | `+1` | FSRS interval for the target retention, at least 1 day | `now + interval * 864e5` |
| Miss (`again`) | `+1` | `0` | `0` | `now` |

Auto-graded cards map a wrong answer to `again` and a correct answer to `good`. The four manual ratings are Again, Hard, Good and Easy, with interval previews in the study screen.

Card difficulty is authored 1 to 5. FSRS memory difficulty is a separate 1 to 10 value stored on the progress row as `difficulty` and sent to the client as `memoryDifficulty`.

## Review events

`recordProgress()` appends to `reviews[]`:

`userId`, `deckId`, `key`, `at`, `rating` (name), `correct`, `latencyMs` (clamped to one hour), `elapsedDays`, `response` (first 4,000 chars), `model: 'fsrs-6'`, `before` and `after` (the full state objects).

The log is append-only. Nothing prunes it, and older rows may carry a `confidence` value that the current code never writes.

## How the client uses it

- `GET /api/decks/:id/study` merges schedule fields into each card prompt.
- `GET /api/study-due` returns only rows where `due !== null && due <= now()`, across every deck the account owns.
- `applyProgress()` patches `misses`, `due`, `interval`, `reps`, `lastAt`, `stability`, `memoryDifficulty`, `model` and `lastRating` on the in-memory card after each grade.
- The study resume key stores card keys and session counters, never card text.
- Guests run the same FSRS-6 function locally with retention 0.90 (see [[Guest-Mode]]).

## Snapshot 2026-12-23

155 progress rows and 42 review events in the local `db.json`. 35 progress rows carry FSRS fields; 120 are legacy rows that migrate on their next review. Counts are a dated snapshot.

> [!warning] Whole-file writes under load
> Every grade rewrites `db.json` in full. See [[Performance]] and [[ADR-0002-Node-Server-with-JSON-File-Storage]].

## Related
- [[Home]]
- [[Progress]]
- [[SRS-Algorithm]]
- [[Due-Today-Logic]]
- [[Streak-Data]]
