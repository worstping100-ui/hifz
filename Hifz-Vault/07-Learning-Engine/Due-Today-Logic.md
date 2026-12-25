---
title: "Due Today Logic"
status: documented
tags: [learning-engine]
created: 2026-11-29
updated: 2026-12-23
---
A card is due when it has a schedule row whose due time has passed.
The queue studies due cards first, then scheduled cards, then new cards, with a cap of 10 new cards that switches off at 50 due.

## What counts as due

- Server, `GET /api/study-due`: a card is skipped when it has no progress row, when `due` is `null`, or when `due` is in the future.
- `deckForClient()` derives `dueCount` as the number of progress rows with `due !== null && due <= now()`. Nothing stores a due count.
- Client, `app.js`: `cardDue()` returns a finite `due` or `null`, `dueNow()` compares it with `Date.now()`, and `dueCards(deck)` filters a deck's cards.
- Legacy rows are coerced in `progressMap()`: a finite `due` is kept, a row with `misses > 0` becomes due now, and anything else becomes `null` (never studied, never due).

The home screen, deck rows and folder buttons all show the same derived counts. A signed-out view falls back to a cached `dueCount` from the last server response.

## Queue rule

`buildQueue(cards, options)` in `learning.js` splits the session into three groups:

1. **Due and lapsed**: `due <= now`. Sorted oldest due first.
2. **Scheduled**: not due, but with `lastAt` or `reps`. Shuffled when the shuffle preference is on.
3. **New**: no due date, no `lastAt`, no `reps`. Shuffled, then cut to the new limit.

Rules that follow from the code:

- The new limit is 10 by default. It is 0 when the due group reaches the backlog threshold of 50.
- Shuffling only mixes cards inside a group. A due card always precedes a scheduled card, and both precede a new card.
- `interleave()` tries to avoid two cards in a row with the same concept (`conceptId` or `section`) and the same authored difficulty.
- `orderStudyCards()` in `app.js` calls the queue with `newLimit: newLimit || 10`, `backlogThreshold: 50`, and the shuffle preference.

Two entry points use the rule differently:

- The home "Review due" session fetches `GET /api/study-due` across every deck the account can open. It gets prompts only, then calls `orderStudyCards(cards)` with no limit, so it studies at most 10 new cards.
- A deck session fetches `GET /api/decks/:id/study` and calls `orderStudyCards(cards, cards.length)`. The 10-new cap does not bite because the learner chose the deck, but the 50-due backlog still suppresses new cards.

Due-only and hard-only sessions filter before ordering. "Hard" is the authored card difficulty, not the FSRS memory difficulty.

## Requeue on a miss

`requeueMissed()` inserts a missed card at `index + 1 + min(3, remaining)`. A miss comes back a few cards later in the same session, so the "Card a of b" denominator can grow while the session runs.

## The 40-minute break

`BREAK_AFTER_MS = 40 * 60 * 1000` in `app.js`. `advance()` checks the running study timer and, once per session, shows the break view: "Take a 5–10 minute break", a note that sleep matters more than one extra marathon session, and two buttons, "Resume study" and "Exit".

The break is a suggestion, not a lockout. Nothing is disabled, and the learner can resume at once. The timer is per sitting and resets when the study session ends.

## Related
- [[Home]]
- [[SRS-Algorithm]]
- [[Progress-and-Stats]]
- [[Study-Modes]]
- [[Study-Screen]]
