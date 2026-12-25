---
title: "Home Screen"
status: documented
tags: [design, product]
created: 2026-11-29
updated: 2026-12-23
---
Home answers one question first: what is due today. A single lit figure, one primary action and a ruled deck register follow it.
The same screen serves learners and deck owners, and changes shape for guests and signed-out visitors.

## Layout

`viewDecksHome()` in `app.js` renders the home. `apple.css` sets the frame:

- **Phone and tablet**: one column. The due panel comes first, then the deck list, two tiles per row.
- **768px and wider**: a two-column grid. Deck tiles take four columns on the left (65fr), the due panel sits on the right (35fr), and the group heading spans the top.
- **701px and wider**: the topbar becomes a fixed icon rail, so the content starts after it.

## Due panel

The default panel:

- Mono eyebrow `Due today` and a 38px outlined star.
- The due figure in Newsreader, clamped from 4.4rem to 6.4rem, tabular.
- The unit `Cards`, with an italic serif line `about N minutes`. The estimate is `max(1, round(dueTotal * 20 / 60))`, so 20 seconds per card.
- A gold meter whose width is `studied today / (studied today + due)`.
- A footer with `N studied today` and the deck count.
- A gold **Start review** button, disabled when nothing is due. With nothing due, the figure is replaced by **All done for today**.

`studiedTodayCount()` counts cards whose `lastAt` falls after local midnight.

## First-step panel

When the account has no study history and the library is not locked, the due panel is replaced by a first-step panel:

- Title: `You haven’t studied any deck yet`.
- One random non-empty deck is named.
- A primary button `Start with {name}`, with a small line `First deck · n cards`.

## Deck register

- Group heading `Decks`, with **New deck** for an owner in teacher mode and **Plans** for everyone.
- Each tile shows a subject glyph or monogram, the deck name (Arabic in Amiri), a `Demo` badge for guests, the card total and a due pill.
- The tile list is empty-state aware: `No decks yet` with a first-deck button for an owner in teacher mode when the library is empty.
- Guest and signed-out variants add one note card above the list: a demo explanation with sign-in and create-account buttons, or a sign-in explanation.

## Signed-out view

The signed-out home reads from the cached deck summaries only (`flashcards.v2`). It shows names, folder counts and due counts with a `Locked` label and a 0% mastery rule.
If the server cannot be reached, an offline note explains that the server may not be running or the device may be on another network. Cards never render from the cache.

## Streak on Home

The streak lives in the topbar pill, hidden until a streak object exists. The pill shows the star outline and the day count, pulses on a stage change, and opens the full study roll dialog.
The dated week strip and the six stages are in that dialog and on the Streak page. `DESIGN.md` describes a hero with the week beside the due figure; the shipped home keeps the week out of the due panel.

## Actions

- **Start review** opens a mixed session of every due card. See [[Study-Screen]].
- A deck tile opens the deck page. See [[Deck-Page]].
- **Plans** opens the pricing view, shared with the public page through `pricing.js`.

> [!note] No equal-card dashboard
> `DESIGN.md` rejects the cream ledger, the tick rail and a dashboard of equal feature cards. The home is a due figure plus a register, not a widget grid. See [[ADR-0007-Dark-Star-Design-System]].

## Related
- [[Home]]
- [[Design-System]]
- [[Deck-Page]]
- [[Progress-and-Stats]]
- [[Due-Today-Logic]]
- [[Streak-System]]
