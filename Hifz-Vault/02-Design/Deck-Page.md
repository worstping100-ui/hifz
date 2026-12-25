---
title: "Deck Page"
status: documented
tags: [design, content]
created: 2026-11-29
updated: 2026-12-23
---
The deck page is one sheet: a numbered hero, a studied figure, one study call to action, and a picker split into chapters and past final exams.
Owners see full cards and management controls. Guests see prompts, locked folders and a demo note.

## Sheet structure

`viewDeck()` in `app.js` renders the sheet, and `apple.css` and `styles.css` lay it out:

- **Navigation**: a back button to the deck list and the star mark.
- **Hero**: mono eyebrow `Deck`, the deck name (Arabic tagged with `textDir()`), description, and a changes note when `deckVersion > 1`.
- **Overview**: the studied percentage with an Arabic percent sign, then Due, Chapters and Exam years. A meter and a footer line repeat the counts.
- **Call to action**: **Resume study** when a saved session exists, **Start studying**, and **Study due (n)** when anything is due.
- **Tools**: **Manage cards**, **Edit details**, **Delete deck** for an owner in teacher mode. A guest sees **Create account**.
- **Picker**: the chapter and exam list with a fixed study dock.
- **Review schedule**: a collapsible example timeline (day one, day three, one week, three weeks).
- **Manage block**: folder panels and the entry to the full manager.

## Chapter and exam split

- Cards carry an `exam` flag. The picker has two tabs, **By chapter** and **Past final exams** (`pickPath`).
- Chapter groups come from `deckSections()`, which folds in non-exam card labels.
- Exam groups come from `examYearList()`: declared `examSections` plus any year label on an exam card.
- The two paths never mix in one session. See [[ADR-0005-Exam-Folder-Separation]].

## Picker and dock

- Each row shows a checkbox, the folder name, `studied / total`, a hard-card count, a progress bar, the due count, a **Study** button and, for owners, **Manage**.
- Switches filter the whole path: **Shuffle** and **Hard cards only**.
- **Select all** toggles every group on the path.
- The dock stays fixed at the bottom. It shows `n cards selected` and a **Start studying** button, and it is disabled until a selection survives the hard filter.
- A spring-bob on the dock follows sheet scroll velocity, and it is skipped when motion is reduced.

## Owner and guest

`deckForClient()` decides what travels:

- Owner: full card objects.
- Guest: `cardPrompt()` objects only, filtered to the Demo Mode slice. No answers, correct index, match map or list items.

Guests also get `deck.demo` with unlocked and locked chapter and exam names plus card counts. Locked folders stay visible, with a lock icon and a count, and they can be opened only into a sign-up prompt.
A guest's schedule is kept in the browser under `flashcards.demo.v1`.

## New and edit deck

The deck dialog in `app.html` collects name, subject, author, description, folders (one per line), version, price and what is new.
Saving sends `PUT /api/decks/:id`, where `cleanDeck()` normalises every field and caps lengths. Removing a folder line clears the label from its cards but keeps the cards.

## Manager page

`viewManage()` is a full-page scope over the deck. It offers search, type and difficulty filters, sorting (newest, A to Z, hardest, due), a paged list, per-row move selects and a bulk bar for move, level and delete.
It is open to owners in teacher mode only.

## Related
- [[Home]]
- [[Home-Screen]]
- [[Deck-Structure]]
- [[Study-Screen]]
- [[Roles-and-Permissions]]
- [[ADR-0005-Exam-Folder-Separation]]
