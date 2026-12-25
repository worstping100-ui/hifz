---
title: "ADR-0005: Exam Folder Separation"
status: documented
tags: [decision, content]
created: 2026-11-29
updated: 2026-12-23
---
Past final-exam questions live in `examSections` with `exam: true`, separate from chapter folders.
A card belongs to one paper, so chapter study cannot silently mix years.

## Context

- `cleanDeck()` keeps `exam: true` on a card and stores its paper name in `section`.
- `deckSectionList()` builds the chapter list and excludes exam cards.
- `cleanSectionList()` cleans the declared exam folders separately.
- Both lists are capped at 40 names and de-duplicated case-insensitively.
- The Demo Mode projection treats exams as their own slice and orders them newest year first.
- Real exports show the split. `كيمياء.deck` has 7 chapter folders and 9 exam folders, including `2010-2011` and `دور التاني 2021/2022`.

## Decision

Keep two folder lists on a deck. Chapter cards use a chapter label. Exam cards set `exam: true` and use the paper name. The study screen filters by one folder at a time, and an empty selection means all cards.

## Consequences

Positive: a learner can study one chapter or one year's paper, and a paper never leaks into chapter counts or the chapter picker.

Negative: authors must set both the flag and the paper name, or the card lands in chapters. Two lists need to stay in step when a deck is edited. Connect cards are limited to 8 pairs, so larger exam questions must be split.

## Alternatives considered

No record of a flat card list without exam labels being evaluated exists in the repository. `unknown`.

## Related
- [[Decks-and-Cards-Model]]
- [[Deck-Page]]
- [[Deck-Structure]]
- [[Arabic-Deck-Map]]
