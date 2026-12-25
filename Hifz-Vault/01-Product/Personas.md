---
title: "Personas"
status: documented
tags: [product]
created: 2026-11-29
updated: 2026-12-23
---
Three audiences meet one product: students who study decks, teachers who build and maintain them, and visitors who try the demo first.
These are role descriptions from `PRODUCT.md` and the shipped screens, not researched personas.

## Student

- Studies decks in their account, often on a phone.
- Job: answer prompts, see only what they have earned, and keep a consistent daily habit.
- Needs: an obvious next action, a due-only session, readable Arabic, keyboard access.
- Sees: due figure with a time estimate, deck register, chapter and exam picker, one card at a time, a session summary. See [[Home-Screen]] and [[Study-Screen]].

## Teacher / deck owner

- Builds decks, groups cards into chapter folders and exam year folders, and keeps the library current.
- Job: keep content accurate and organised, and control what leaves the account.
- Needs: fast card entry, bulk edits, clear exam separation, a reliable backup.
- Sees: full cards, the manage page, folder controls, deck metadata, the streak of their own account. See [[Deck-Page]].

The teacher role is a client-side mode (`prefs.role`). Any signed-in account owns decks, and ownership is what the server checks.

## Visitor / guest

- Arrives on the Arabic-first public page with no account (`index.html`).
- Can browse every deck and study the Demo Mode slice: the first two chapters and the newest past exam, unless a deck narrows or widens its slice.
- Progress stays in the browser under `flashcards.demo.v1` and can be merged into an account later. See [[Guest-Mode]].

## Shared audience constraint

`PRODUCT.md` states that the home screen serves students and teachers equally: study momentum and library management both have a place.

> [!note] No researched personas
> TODO: not implemented / unknown. The repository has no interviews, survey results or named personas. These are role descriptions.

## Related
- [[Home]]
- [[Vision]]
- [[User-Stories]]
- [[Roles-and-Permissions]]
- [[Guest-Mode]]
