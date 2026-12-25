---
title: "How to Add a New Deck"
status: documented
tags: [content, howto]
created: 2026-11-29
updated: 2026-12-23
---
There are three paths into the library: build a deck in the app, import a JSON pack, or author content with the repository scripts.
Every path ends at `PUT /api/decks/:id`, where `cleanDeck()` normalises and validates the deck.

## Path 1: build it in the app

1. Open `app.html` and sign in. The new-deck dialog collects name, subject, author, description, folders, version, price, release note and `allowExport` (see the deck dialog in `app.html`).
2. Add cards with the card editor. Pick a type (question and answer, true/false, multiple choice, connect phrases), a folder, an optional difficulty, and tick "Last year's exam question" for a past paper.
3. Create chapter folders or exam-year folders from the deck screen. Names are trimmed to 80 characters, whitespace-collapsed, de-duplicated case-insensitively and capped at 40.
4. Save. The client sends the deck to `PUT /api/decks/:id`. The route creates the deck when the id is new and updates it when the caller owns it.

A new account starts with one small starter deck, `Sample · Spanish Basics`, created by `starterDeck()`.

## Path 2: import JSON

- Settings → Import reads the hidden file input in `app.html`, which accepts `.json` only.
- `importData()` parses the file and accepts a single deck, a bare array of decks, `{ decks: [...] }`, or `{ deck: {...} }`.
- Import needs a signed-in account. Each deck is pushed to the server with `PUT /api/decks/:id`.
- The Settings backup is a JSON library file with a `decks` array, and import reads that array back. Preferences in the file are not restored by import.

## Path 3: author with scripts

- Exam data lives in `exam-data/<subject>.cjs`, one file per subject, and is checked by `node exam-data/validate.cjs`.
- Merge scripts at the repository root fold content into decks, for example `merge-exams.cjs`, `merge-isl-exams.cjs`, `merge-chem-2122.cjs`, `merge-stats-chapters.cjs`, `merge-bio-exam.cjs` and the newer subject merges such as `merge-philosophy-deck.cjs`.
- `decks/*.deck` are `flashcards.deck` version 1 exports. They are the authored content, not the live store.

## Before you finish

```mermaid
flowchart LR
  A[Author cards] --> B[exam-data/validate.cjs]
  B --> C[Merge into a .deck]
  C --> D[Import or PUT to server]
  D --> E[verify-decks / verify-exams / verify-subject]
  E --> F[Check chapter vs exam folders]
  F --> G[Release checklist]
```

Run `node verify-decks.cjs`, `node verify-exams.cjs` and the subject script against the server, then the browser smoke test in [[Release-Checklist]].

The test suite is not green. On 2026-12-23 `node --test` ran 121 tests: 111 passed and 10 failed. Never report it as passing without running it.

## Related
- [[Deck-Structure]]
- [[Card-Format]]
- [[Import-Format]]
- [[Content-Guidelines]]
- [[Release-Checklist]]
