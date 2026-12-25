---
title: "ADR-0004: Server-Side Grading and Hidden Answers"
status: documented
tags: [decision, security, learning-engine]
created: 2026-11-29
updated: 2026-12-23
---
Graded cards are scored on the server, and answer fields are stripped from prompts sent to non-owners.
This is the product's stated differentiator and protects exam questions from casual inspection.

## Context

- `cardPrompt()` in `server.js` sends only question-side data. It never sends `a`, `why`, `correct`, `match` or `items`.
- `gradeCard()` grades true/false, multiple choice and connect phrases. `reveal`, `answer` and `mark` are separate operations.
- Multiple-choice options are shown before the answer, so they travel. The correct index does not.
- Both columns of a connect card travel. The pairing does not.
- A list card sends `itemCount` and `required`, never the items.
- Owners hold full cards for editing and export. The study view shows the answer only after the server responds.
- There is no sharing feature in the current app. `db.shares` is legacy data. Guests see prompts for the unlocked Demo Mode slice only.

## Decision

Send only question-side data before the student commits. Grade recognition cards on the server. Shuffle multiple-choice options per session, and shuffle the right column of connect cards on save with a remapped hidden `match` array. Keep the FSRS write on the server for signed-in accounts.

## Consequences

Positive: a guest cannot read answers in page state or network responses before committing, and a connect answer cannot be read off column position.

Negative: self-graded basic and list cards trust the browser's `known` flag, the static Netlify build publishes every answer, and a signed-in user who can open a deck can script the study endpoints card by card at 300 calls per minute. The boundary protects against bulk download and casual copying, not a determined script. See [[Data-Protection]] and [[ADR-0006-Static-Netlify-Demo-with-API-Shim]].

## Alternatives considered

No record of client-side grading being evaluated exists in the repository. `unknown`.

## Related
- [[Study-Modes]]
- [[SRS-Algorithm]]
- [[Data-Protection]]
- [[Guest-Mode]]
