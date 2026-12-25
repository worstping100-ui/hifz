---
title: "Content Guidelines"
status: partial
tags: [content, quality]
created: 2026-11-29
updated: 2026-12-23
---
Content rules come from server validation and the exam-data validator, not from a written style guide.
The hard rules are: answers stay hidden until commit, chapter and exam folders stay separate, and Arabic text is stored verbatim.

## Structural rules

`cleanDeck()` in `server.js` enforces the shape:

- At most 5,000 cards per deck; `q` and `a` at most 4,000 characters; `why` at most 2,000.
- At most 8 choices, 60 list items, and 8 connect pairs.
- At most 40 folders, each label at most 80 characters, de-duplicated case-insensitively.
- `level` is `easy`, `mid` or `hard`; `difficulty` is 1–5.
- `exam: true` routes a card to its paper folder and never to the chapter list.

See [[Card-Format]] for every field.

## Exam authoring rules

`exam-data/validate.cjs` checks each subject file in `exam-data/`:

- The export is a non-empty array of exam entries, each with a `year`.
- A year holds two four-digit years that are consecutive and ascending, such as `2010-2011` or `2021/2022`.
- No duplicate year entry.
- `tf` items are `[q, boolean, why]` with non-empty question and explanation.
- `mcq` items are `[q, choices, correct, why]` with exactly four distinct non-empty choices and an index from 0 to 3.
- `match` items are `[q, why, pairs]` with 2–8 complete pairs.
- Stems must be unique inside a year after normalisation (Arabic diacritics, alef forms, ة and ى are folded).

The server accepts up to eight choices, but the authored exam data is stricter and uses four.

## Answer withholding

Answers never travel before a student commits. `cardPrompt()` omits `a`, `why`, `correct`, `items` and `match`, and `gradeCard()` grades the recognition types on the server. See [[ADR-0004-Server-Side-Grading-and-Hidden-Answers]].

Two build exceptions exist: the static demo ships full answers in `demo-data.js`, and the no-account build folder `puplish with out accounts/` has no answer boundary. Neither can enforce Demo Mode.

## Arabic text

Arabic questions, answers, explanations and folder names are stored as given. The server trims and length-caps strings but never translates or reshapes them. The interface renders Arabic right-to-left with Amiri. See [[Arabic-Typography-and-RTL]].

## Gap

There is no written editorial style guide, tone rulebook, difficulty calibration method or content review workflow in the repository as of 2026-12-23. The rules above are the ones the code and validators enforce. Editorial judgement for new decks is `unknown`.

## Related
- [[Deck-Structure]]
- [[Card-Format]]
- [[How-to-Add-a-New-Deck]]
- [[Testing-Strategy]]
- [[Data-Protection]]
