---
title: "SRS Algorithm"
status: documented
tags: [learning-engine, algorithm, database]
created: 2026-11-29
updated: 2026-12-23
---
Hifz schedules reviews with FSRS-6 at a 0.90 desired retention, using the 21 official default parameters.
Each grade updates memory stability and difficulty, and the next interval comes from the forgetting curve.

## Where the model lives

`learning.js` is a dependency-free module published as `HifzLearning`. `server.js` requires it, and `app.js` loads it in the browser, so the server and the client run the same math. The server owns the schedule of a signed-in account. The client uses the same functions for the interval previews on the rating tiles and for guest progress in Demo Mode.

## Memory state per card

`db.progress` holds one row per `(userId, deckId, key)`. A row carries:

| Field | Meaning |
| --- | --- |
| `stability` | FSRS memory stability in days, clamped to 0.0001–36500 |
| `difficulty` | FSRS memory difficulty, 1–10 |
| `interval` | Whole days until the next review |
| `due` | Epoch ms when the card is next due; `0` means due now |
| `reps` | Consecutive correct answers; reset on a miss |
| `misses` | Misses since the last correct answer |
| `lastAt` | Epoch ms of the last review |
| `lastRating` | `again`, `hard`, `good` or `easy` |
| `model` | `fsrs-6` on new rows; `legacy` for older rows |

Card difficulty is authored 1–5 on the card itself (`cleanDeck()` clamps it). It is separate from FSRS memory difficulty. `progressMap()` sends the schedule difficulty to the client as `memoryDifficulty`.

## Ratings

`RATING = { again: 1, hard: 2, good: 3, easy: 4 }`. The study screen shows four tiles, Again, Hard, Good and Easy, each with an interval preview (`studyRateHtml()`, `intervalHint()`). Keys 1–4 pick a tile.

- Auto-graded cards (`tf`, `mcq`, `match`) map a wrong answer to `again` and a correct answer to `good` in `gradeCard()`. The server decides, not the browser.
- Self-graded `basic` and list cards send the chosen rating through `mark`.
- "I don't know" always maps to `again`.

## How the next interval is computed

`nextReview(previous, rating, at, options)` in `learning.js`:

1. Elapsed days come from `lastAt`, or from `interval` when an old row has no `lastAt`.
2. A card with no memory state gets `initialMemoryState(grade)`: stability `w[grade-1]`, initial difficulty `w[4] - exp(w[5] * (grade - 1)) + 1` clamped to 1–10.
3. An existing card gets `nextMemoryState()`, which computes retrievability from the forgetting curve, then a stability update for same-day review, a lapse, or a successful review, each with its own weights. Difficulty moves toward the grade and is damped by the mean reversion weight `w[7]`.
4. `intervalForRetention(memory, desiredRetention)` turns stability into days:

```
decay  = -w[20]
factor = 0.9^(1/decay) - 1
R(t)   = (1 + factor * t / stability)^decay
I      = stability / factor * (desiredRetention^(1/decay) - 1)
```

At the 0.90 target the interval equals stability, rounded, with a minimum of one day.

5. A correct answer (`grade > 1`) sets `due = now + interval * DAY`. `again` sets `interval = 0` and `due = now`.

`server.js` calls it with `{ desiredRetention: 0.9 }` in `recordProgress()`. The client passes the same option in `intervalHint()` and `demoNextState()`. `DAY` is 86400000 ms.

## Evidence

- `db.progress` holds the current schedule.
- `db.reviews` is append-only. `recordProgress()` writes one event per committed answer with `rating`, `correct`, `latencyMs` (capped at one hour), `elapsedDays`, the typed `response` (up to 4000 chars), `model`, and the full `before` and `after` states. The review log is the learning evidence; the schedule is the current state.
- `migrateLegacyState()` converts old rows: a legacy `interval` or `reps` seeds stability, and the authored difficulty seeds memory difficulty as twice its value, clamped 1–10.

## Gaps

There is no per-user parameter fitting and no retention setting in the interface. Every learner uses the official defaults at 0.90. `status: documented` covers what the code does, not a validated learning outcome.

## Related
- [[Spaced-Repetition-Data]]
- [[Progress]]
- [[Due-Today-Logic]]
- [[Progress-and-Stats]]
- [[Study-Modes]]
- [[ADR-0004-Server-Side-Grading-and-Hidden-Answers]]
