---
title: "Progress"
status: documented
tags: [database, learning-engine]
created: 2026-11-29
updated: 2026-12-23
---
One `progress[]` row is the spaced-repetition state for one card, for one user, in one deck.
Rows are created on the first committed study action and deleted when their deck or card disappears.

## Fields

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `userId` | string | none | to `users.id` |
| `deckId` | string | none | to `decks.id` |
| `key` | string | none | to `deck.cards[].key` |
| `misses` | number | `0` | Misses since the last correct answer |
| `due` | number ms or `null` | `null` | Next review time. `progressMap()` coerces a legacy row with no `due` to `0` when `misses > 0`, else `null` |
| `interval` | number days | `0` | Days until the next review after a correct answer |
| `reps` | number | `0` | Consecutive correct answers since the last miss |
| `lastAt` | number ms | `Date.now()` | Set on every grade |
| `stability` | number days | none on legacy rows | FSRS memory stability |
| `difficulty` | number | none on legacy rows | FSRS memory difficulty, 1 to 10, separate from the card's authored `difficulty` |
| `model` | string | `'fsrs-6'` when written | `progressMap()` reports `'legacy'` for a row without it |
| `lastRating` | string or null | none | `again`, `hard`, `good` or `easy` |

`recordProgress()` in `server.js` finds the row by the `(userId, deckId, key)` triple, migrates legacy state with `Learning.migrateLegacyState()`, computes `Learning.nextReview()`, writes the row and appends a review event.

## Lookups

No explicit index exists. The code uses `findIndex` on the triple, `filter` for due and missed counts, and `filter` for pruning.
Nothing enforces uniqueness, but the application behaves as if the triple were unique and the demo merge keeps it that way.

## Relations

- `userId` to `users.id`
- `deckId` to `decks.id`
- `key` to the embedded card key

## Snapshot 2026-12-23

155 rows. All carry `userId`, `deckId`, `key`, `misses`, `due`, `interval`, `reps` and `lastAt`. 35 carry the FSRS fields `stability`, `difficulty`, `model` and `lastRating`; the rest are legacy rows that migrate on their next review. Counts are a dated snapshot.

Illustrative row shape (values are placeholders):

```json
{
  "userId": "<user-id>",
  "deckId": "<deck-id>",
  "key": "<card-key>",
  "misses": 0,
  "due": 1793837635821,
  "interval": 3,
  "reps": 2,
  "lastAt": 1793578035821,
  "stability": 3.42,
  "difficulty": 5.1,
  "model": "fsrs-6",
  "lastRating": "good"
}
```

## Derived values

- `missedCount` counts rows with `misses > 0`.
- `dueCount` counts rows with `due !== null && due <= now()`.
- `hardCount` is separate: it counts cards whose authored difficulty is 4 or 5.
- The client recomputes its own due counts from the card fields instead of copying the server's counters.

## Related
- [[Home]]
- [[Spaced-Repetition-Data]]
- [[SRS-Algorithm]]
- [[Data-Retention]]
- [[Schema-Overview]]
