---
title: "Guest Mode"
status: documented
tags: [accounts, demo]
created: 2026-11-29
updated: 2026-12-23
---
A visitor with a live server and no account is in Demo Mode: every deck is browsable, and only the demo slice is studyable.
Guest progress stays in this browser under `flashcards.demo.v1` and is merged into an account on signup or login.

## Who is a guest

`isGuest()` in `app.js` is true only when the server check finished, the server is reachable, and there is no signed-in user.
A dead server or a `file://` page is the locked library instead: it can show deck names and counts from the `flashcards.v2` cache, but it cannot study.

## What the server sends a guest

- `GET /api/decks` with no session returns `{ demo: true, decks }`. Every deck is listed through `deckForClient(deck, null)` with the demo projection applied.
- `GET /api/decks/:id/study` with no session returns the deck header and prompt-only cards from the unlocked slice.
- Prompts carry `key`, `type`, `q`, optional `img`, `level`, authored `difficulty`, `conceptId`, `retrieval`, `promptKind`, `section` and `exam`. Multiple choice sends `choices`, match sends `left` and `right`, and a list card sends `itemCount` and `required`.
- Answers, `correct`, `match` and list items are not sent before the student commits.

## The demo slice

`DEMO = { chapters: 2, pastExams: 1, maxDeckChapters: 20, maxDeckExams: 20 }` at the top of `server.js`.

- `demoProjection()` takes chapters in `deckSectionList()` order and exam papers newest year first (`examYearRank()`).
- A deck can narrow the slice with `demo: { chapters, exams }`; `demoLimit()` clamps each value to the global maximum.
- A card with `demoFree: true` unlocks its whole chapter.
- Unfiled cards unlock only when the chapter limit is above the number of declared chapters.
- Locked chapters and exams are returned with card counts, so the app can show what is behind the lock without sending its content.

## Grading and the local schedule

- `POST /api/demo/decks/:id/study/:key/(reveal|answer|mark)` grades through the same `gradeCard()` as a signed-in study action. A signed-in user gets `403 Demo mode is only for visitors`.
- The response carries no schedule or streak. The server comment says the visitor's browser owns both.
- `app.js` keeps `{ progress: { deckId: { key: state } }, days: [] }` in `flashcards.demo.v1`. `demoNextState()` runs FSRS-6 through `HifzLearning.nextReview()` with desired retention 0.90 and records the local day.

## Merging into an account

On a successful signup or login, `mergeDemoProgress(wasGuest)` posts the local rows and days to `POST /api/demo/merge`.

- The route requires a session and is limited to 20 merges per IP per hour.
- Each row must name a deck and card that exist and fall inside that deck's demo projection; anything else is skipped.
- `mergeProgressState()` keeps whichever row ranks further by `reps`, `interval`, `due`, `lastAt`, so a merge never lowers a schedule and never creates a duplicate row.
- Up to 400 `YYYY-MM-DD` days are added to the user's streak history.
- The reply is `{ merged, skipped, streak }`. The browser clears `flashcards.demo.v1` only after a successful reply; on failure it keeps the rows for a retry.

## Rate limits

| Action | Key | Limit |
| --- | --- | --- |
| Demo deck and study reads | IP | 120 per minute |
| Demo grading | IP | 300 per minute |
| Demo merge | IP | 20 per hour |

> [!warning] Static and no-account builds cannot enforce Demo Mode
> `netlify-static-demo/` and `puplish with out accounts/` ship full answers in their data files. Treat them as previews only. See [[ADR-0006-Static-Netlify-Demo-with-API-Shim]].

## Related
- [[Home]]
- [[Auth-Flow]]
- [[Sign-up-and-Login]]
- [[Spaced-Repetition-Data]]
- [[Deployment]]
- [[ADR-0006-Static-Netlify-Demo-with-API-Shim]]
