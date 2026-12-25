---
title: "API Endpoints"
status: partial
tags: [api, security]
created: 2026-11-29
updated: 2026-12-23
---
The API is a flat set of JSON routes in `server.js`, dispatched by method and exact path inside `handle()`. Success bodies are JSON with `Cache-Control: no-store`; errors are `{"error":"<message>"}`.

## Conventions

- Bodies are JSON, read by `readBody()`. An empty body becomes `{}`; invalid JSON returns `400 Invalid JSON`; more than 4 MiB returns `413 Payload too large`.
- Deck ids and card keys in paths match `/^[\w-]{1,64}$/`.
- `publicUser` is `{id, email, streak}`. The streak object carries `count`, `freezes`, `studiedToday`, a seven-day `week` and a `history` block.
- `deckForClient()` shapes a deck for the viewer. A guest (`viewer === null`) gets prompts only, inside the Demo Mode slice.
- `cardPrompt()` sends `key`, `type`, `q`, plus `img`, `level`, `difficulty`, `conceptId`, `retrieval`, `promptKind`, `section`, `exam`, MCQ `choices`, match `left`/`right` and list `itemCount`/`required`. Answers, correct indexes, pairings and list items stay on the server.
- The server sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: no-referrer` on every response.
- Unknown routes return JSON `404 {"error":"Not found"}` for non-GET methods. A `GET` or `HEAD` request that matches no API route falls through to the static handler, which returns plain text `Not found` when the path is not allowlisted.

## Auth and account routes

| Method + path | Auth | Request | Response | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/health` | no | none | `200 {ok:true, users, decks}` | none |
| `POST /api/signup` | no | `{email, password}` | `201 {user}` plus `fc_sid` cookie; creates a starter deck | `429 Too many attempts, try later`; `400 Enter a valid email address`, `Email is too long`, `Password must be at least 8 characters`, `Password is too long`; `409 That email is already registered` |
| `POST /api/login` | no | `{email, password}` | `200 {user}` plus cookie | `429 Too many attempts, try later`; `401 Email or password is incorrect` |
| `POST /api/logout` | no | none | `200 {ok:true}`, cookie cleared | none |
| `GET /api/me` | yes | none | `200 {user}` | `401 Not signed in` |

Rate limits: signup 10 per IP per hour, login 20 per IP per 15 minutes.

## Deck routes

| Method + path | Auth | Request | Response | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/decks` | no | none | Signed in: `200 {decks}` for owned decks. Guest: `200 {demo:true, decks}` with prompt-only projections of every deck | none; guest reads are limited to 120 per IP per minute (`429 Slow down a little and try again`) |
| `PUT /api/decks/:id` | yes | Deck fields and `cards[]` through `cleanDeck()` | `200 {deck}`. Upserts by id and prunes progress for removed cards | `401 Not signed in`; `403 Only the deck owner can change it` |
| `DELETE /api/decks/:id` | yes | none | `200 {ok:true}`; an unknown id is also `200` | `401`; `403 Not allowed` |

`cleanDeck()` caps a deck at 5,000 cards and 40 sections, and trims every text field.

## Study routes

| Method + path | Auth | Request | Response | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/study-due` | yes | none | `200 {cards}` with prompt, schedule fields and `deckId`/`deckName` for every due card in owned decks | `401` |
| `GET /api/decks/:id/study` | optional | none | Guest: `200 {demo:true, deck, cards}` for the Demo Mode slice. Signed in: `200 {deck, cards}` with prompts and progress | `404 Deck not found` (missing or not owned); guest reads limited to 120 per IP per minute |
| `POST /api/decks/:id/study/:key/reveal` | yes | body ignored | Basic/list: `200 {a, why, items, required}` with no schedule write. TF/MCQ/match: records a miss as `again` and returns the answer, `correctIndex`/`correctMap` and schedule fields | `400 This card is self-graded`; `401`; `404 Deck not found`/`Card not found`; `429 Slow down a little and try again` |
| `POST /api/decks/:id/study/:key/answer` | yes | `{value}`: boolean or string for true/false, integer for MCQ, map for match | `200 {correct, a, why, correctIndex, correctMap, results}` plus schedule and streak fields | `400 This card is self-graded`; `401`; `404`; `429` |
| `POST /api/decks/:id/study/:key/mark` | yes | `{known}` (anything except literal `false` counts as known), or `{rating}`, or `{dontKnow:true}` | `200 {known}` plus schedule and streak fields | `401`; `404`; `429` |

Study POSTs share a limit of 300 per user per minute. A committed action also marks the day for the streak. Grading is `gradeCard()` on the server: wrong answers map to `again`, correct recognition answers map to `good`.

## Demo routes

| Method + path | Auth | Request | Response | Errors |
| --- | --- | --- | --- | --- |
| `POST /api/demo/decks/:id/study/:key/(reveal|answer|mark)` | visitors only | Same bodies as the study routes | `200` with the graded result. No streak or schedule is written; the browser keeps both | `403 Demo mode is only for visitors` when signed in; `404` for a deck or a card outside the projection; `429` (300 per IP per minute) |
| `POST /api/demo/merge` | yes | `{progress:[rows], days:[YYYY-MM-DD]}` | `200 {merged, skipped, streak}`. Rows outside the demo projection are skipped | `401`; `429` (20 per IP per hour) |

`progress` is capped at 5,000 rows and `days` at 400 entries.

## Upload

| Method + path | Auth | Request | Response | Errors |
| --- | --- | --- | --- | --- |
| `POST /api/upload` | yes | `{image:"data:image/<jpeg|jpg|png|gif|webp>;base64,..."}` | `201 {url:"/uploads/<id>.<ext>"}` | `401`; `400 Invalid image data` or `Image data is empty`; `413 Image too large (max 2 MB)`; `429 Too many uploads, try again in a minute` |

The bytes must match the claimed image type (`imageBytesMatch()`). Uploads are limited to 30 per user per minute.

## Static files

| Method + path | Auth | Response |
| --- | --- | --- |
| `GET`/`HEAD /` | no | `index.html`, the public page |
| `GET`/`HEAD /app.html` | no | `app.html`, the app |
| `GET`/`HEAD /checkout` or `/checkout/` | no | `checkout.html` |
| `GET`/`HEAD /uploads/<file>` | no | Uploaded image, cached for one year; SVG is served with a sandbox CSP |
| `GET`/`HEAD <allowlisted file>` | no | The file, with `Cache-Control: no-cache` |

`STATIC_FILES` is an explicit allowlist. `data/` is never served.

## Gaps

- There is no `GET /api/decks/:id`. `server.js` handles only `PUT` and `DELETE` on that path; a `GET` falls through to the static handler and returns a plain-text 404.
- There is no sharing route in the current app. `db.shares` is legacy data. `deploy/README.md` and release copies still describe share links, but the root server cannot mint or claim one.
- No HTTP import, export, backup, standalone streak, account deletion, password reset, share listing or admin endpoint exists. Password reset is the offline script `deploy/reset-password.js`.

## Related
- [[Home]]
- [[Overview]]
- [[API-Security-and-Rate-Limiting]]
- [[Auth-Flow]]
- [[Study-Modes]]
- [[SRS-Algorithm]]
