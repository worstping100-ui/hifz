---
title: "Deck Structure"
status: documented
tags: [content, database]
created: 2026-11-29
updated: 2026-12-23
---
A deck is a titled collection of up to 5,000 cards with optional chapter folders and separate past-exam folders.
`cleanDeck()` in `server.js` owns the shape, and the client's deck editor writes to it through `PUT /api/decks/:id`.

## Hierarchy

```mermaid
graph TD
  D["Deck: title, subject, author, version"] --> S["sections: chapter folders"]
  D --> E["examSections: past-paper folders"]
  D --> C["cards[] (max 5,000)"]
  C -->|"exam: true, section = paper"| E
  C -->|"section = chapter"| S
  C --> P["progress keyed by (user, deck, key)"]
```

## Deck fields

| Field | Rule |
| --- | --- |
| `title` | At most 200 characters, default "Untitled deck" |
| `subject` | At most 80 characters |
| `author` | At most 120 characters |
| `description` | At most 1,000 characters |
| `deckVersion` | Integer, at least 1 |
| `price` | Free text, at most 40 characters |
| `changes` | Release note, at most 2,000 characters |
| `allowExport` | Boolean, default true; a per-deck flag, not a security boundary |
| `sections` | Chapter folder list, at most 40 |
| `examSections` | Exam folder list, at most 40 |
| `cards` | At most 5,000 |
| `demo` | Optional `{ chapters, exams }` slice for Demo Mode |

## Folder rules

- `deckSectionList()` folds the `sections` array and the labels of non-exam cards into one ordered list. Exam card labels are excluded.
- `cleanSectionList()` cleans the declared exam folders separately.
- Names are whitespace-collapsed, trimmed to 80 characters, de-duplicated case-insensitively, and capped at `MAX_SECTIONS = 40`.
- A card belongs to at most one folder. No label means unfiled. An empty folder selection in the study screen means all cards (`inSection()` treats an empty section as a match).
- `exam: true` plus a paper name in `section` puts a card under a past exam. Chapter study never mixes those cards in.

## Authored exports

`decks/` holds 16 `.deck` files, all declaring `format: "flashcards.deck"` and `version: 1`. Each one carries a title, chapter folders, exam folders and its cards. They are the authored content, not the live server store. Section names are Arabic for most decks, and the file titles are Arabic even when the subject is English, as in `انجليزي.deck`.

The live store is separate. The local `data/db.json` snapshot on 2026-12-23 held 19 decks and 6,544 cards. Treat those totals as a dated snapshot, not constants.

## Related
- [[Decks-and-Cards-Model]]
- [[Decks]]
- [[Card-Format]]
- [[Arabic-Deck-Map]]
- [[ADR-0005-Exam-Folder-Separation]]
