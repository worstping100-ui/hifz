# Mobile design — scope and record

Status: **implemented** on the live app.

## Source

`C:\Users\LONGO\Downloads\Hifz mobile design.html` — three 390×844 frames: **Today**, **Decks**, **Streak**.

## Decisions

- The mobile skin lives on the live app (`app.html`), not in a separate prototype.
- It applies only at phone widths: the `@media (max-width: 700px)` blocks in `styles.css` (there are five). The desktop layout keeps its own rules.
- Guest Demo Mode stays intact: same server projection, lock rows, lock sheet, local progress, and sign-up path.
- Server, grading, data, study scheduling, RTL, and accessibility are unchanged.
- No new dependencies. `apple.css` refines surfaces and the floating tab bar; it does not change behavior.

## Screen mapping

| Comp screen | Live mapping |
| --- | --- |
| Today | Existing home/deck data: slim top bar, due hero, "Start studying" on real `study-all-due`, and a compact "decks with cards due" list. Counts come from the app; no placeholder numbers. |
| Decks | Existing deck register: numbered rows with Arabic titles, due flag, card count, version/Demo label, and mastery percentage. New deck and Import stay in the section head. |
| Streak | A dedicated mobile route built from existing streak data, `starStageSvg()`, and `mobileTodayStrip()`: stage, day count, week strip, next stage, spare marks, and full-roll button. |
| More | A small bottom sheet with the existing account, settings, backup, import, and language actions. Guests get Log in / Create account instead of account-only items. |

## Visual system

The committed Hifz tokens from `DESIGN.md`: near-black ground, gold action, flat surfaces, hairline rules, Newsreader/Hanken/Amiri/IBM Plex Mono.

- The phone shell has a 54px top bar, 20px side gutters, and a floating capsule tab bar (Home, Streak, Settings) with safe-area padding.
- Tap targets are at least 44px.
- The desktop hero and register become the comp's tall single-column rhythm on phones. Nothing is hidden from keyboard or screen-reader users.
- Guest controls stay visible but compact: the demo banner becomes a slim intro card, locked rows keep their icon, name, count and hint, and locked folders keep opening the existing lock sheet.
- Scrollable content reserves the tab-bar height, and the study dock owns the bottom edge in the deck view.

## Non-goals

No API or database changes, no answer leakage changes, no desktop redesign, no new static demo, no invented numbers or claims, and no changes to card-answering behavior.

## Verification

Check 390×844 guest and signed-in states in the live browser, plus 320px and desktop widths. Confirm tab routes, due session start, deck opening, streak route, More sheet, RTL text, focus visibility, and no console errors. Run `node --test demo-mode.test.js` to confirm Demo Mode behavior.

Known gap on 2026-12-23: the full `node --test` suite has 10 failures, including `ui-layout.test.js`, which still expects the app markup in `index.html` instead of `app.html`.
