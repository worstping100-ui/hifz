---
title: "Streak Data"
status: documented
tags: [database, design]
created: 2026-11-29
updated: 2026-12-23
---
A streak is a list of local calendar days stored on the user, with spare marks earned every seven days.
The server owns the count. The client only names and draws the six star stages.

## Stored shape

`user.streak` is created at signup as `{ days: [], frozen: [], freezes: 0, nextFreezeAt: 7 }` and normalised by `userStreak()`.

| Field | Meaning |
| --- | --- |
| `days[]` | `YYYY-MM-DD` local dates on which the user studied |
| `frozen[]` | Dates covered by a spare mark |
| `freezes` | Spare marks available, capped at 3 |
| `nextFreezeAt` | Next streak count that awards a spare mark (a multiple of 7) |

## Constants

```js
STREAK_KEEP_DAYS   = 400
STREAK_FREEZE_CAP  = 3
STREAK_FREEZE_EVERY = 7
STREAK_STAGES = [
  { min: 1, max: 2 },
  { min: 3, max: 6 },
  { min: 7, max: 13 },
  { min: 14, max: 29 },
  { min: 30, max: 99 },
  { min: 100, max: Infinity },
]
```

## Algorithms

- `localDay(ts)` and `shiftDay(dayStr, n)` use a noon anchor (`T12:00:00`) so daylight-saving changes cannot shift a day.
- `computeStreak(u)` walks backward from today, or yesterday when today is not studied yet. Studied and frozen days count as a run. Freezes cover the most recent missed days first. The first unprotected gap drops the count one stage per missed day.
- `markStudyDay(u)` runs on every committed study action. It spends spare marks on missed days between the last studied day and yesterday, adds today, trims history older than 400 days, recomputes the count, then awards new spare marks while `count >= nextFreezeAt && freezes < 3`.
- `streakForClient(u)` returns `{ count, freezes, studiedToday, week, history }`, where `week` is seven `{ day, state }` entries with state `done`, `frozen`, `today` or `missed`, and `history` holds the sorted days, frozen days, per-day review activity and the longest run.

## Client stage names

The server stages are numeric ranges. The six names and their drawings live in `app.js`:

| Stage | Server range | Name | Arabic |
| --- | --- | --- | --- |
| 1 | 1-2 | Nebula | سديم |
| 2 | 3-6 | Protostar | نجم وليد |
| 3 | 7-13 | Star | نجم |
| 4 | 14-29 | Giant | عملاق |
| 5 | 30-99 | Pulsar | نجم نابض |
| 6 | 100+ | Supernova | مستعر أعظم |

See [[Streak-System]] for the learner-facing rules.

## Guests

A guest has no user row. `app.js` keeps studied days in `flashcards.demo.v1` and derives a simple count for the demo home screen. It has no freeze consumption or stage-drop logic. On signup or login those days merge into the account's streak history (see [[Guest-Mode]]).

## Snapshot 2026-12-23

4 of the 5 user rows carry a stored `streak` object. The fifth is normalised lazily on read. Counts are a dated snapshot.

## Related
- [[Home]]
- [[Users]]
- [[Streak-System]]
- [[Data-Retention]]
- [[SRS-Algorithm]]
