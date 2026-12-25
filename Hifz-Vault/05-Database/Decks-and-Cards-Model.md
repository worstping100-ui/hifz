---
title: "Decks and Cards Model"
status: documented
tags: [database, content]
created: 2026-11-29
updated: 2026-12-23
---
A deck owns an ordered array of up to 5,000 cards. Chapters and past exams are labels on those cards, not separate entities.
The server normalises every write, so stored decks have a known shape.

## Hierarchy

```mermaid
graph TD
  D[Deck] --> S1[sections: chapter names]
  D --> E1[examSections: past-paper names]
  D --> C[cards array]
  C -->|section label, exam false| S1
  C -->|section label, exam true| E1
  C --> P[progress rows keyed by card key]
```

- `deckSectionList()` folds card `section` values into `sections` and excludes exam cards.
- `examSections` is a separate cleaned list.
- A card with `exam: true` belongs to a past final exam. Its `section` is the paper name, never a chapter name. See [[Arabic-Deck-Map]] and [[Deck-Structure]].

## Section semantics

| `section` value | Meaning |
| --- | --- |
| absent | Unfiled card, or "All folders" in the client scope filters |
| non-empty string | That chapter folder or exam paper |

Empty labels are dropped by `cleanSection()`, so a stored empty string does not survive a write.

## Normalisation on save

`cleanDeck()` is the single gate for `PUT /api/decks/:id`:

1. Slice cards to 5,000.
2. Validate or regenerate `key`.
3. Whitelist `type`; unknown types become `basic`.
4. Trim text fields to their caps.
5. Validate `img`, `level`, `difficulty`, `section`, `exam`, `demoFree`.
6. Fill `conceptId`, `retrieval` and `promptKind` defaults.
7. Apply per-type rules (`items`, `choices`/`correct`, `left`/`right`/`match`).
8. Shuffle match columns and remap the hidden pairing.
9. Rebuild `sections`, clean `examSections`, set `allowExport` and keep an optional `demo` config.

The route then sets `updatedAt` and prunes progress for removed cards.

## What reaches the browser

- Owner: full card objects, for editing and export.
- Guest: `cardPrompt()` objects only, filtered to the demo projection.
- Signed-in non-owner: no access. The study routes return `404 Deck not found`, and a write returns `403`.

Progress fields (`misses`, `due`, `interval`, `reps`, `lastAt`, `stability`, `memoryDifficulty`, `model`, `lastRating`) are overlaid on each card for the signed-in account.

> [!warning] Owner answers are in the browser
> An owner receives full cards and can read every answer in the page state. The hidden-answer design protects guests and exam takers, not the deck author. See [[Threat-Model]].

## Related
- [[Home]]
- [[Decks]]
- [[Cards]]
- [[Deck-Structure]]
- [[Import-Format]]
