---
title: "Study Modes"
status: documented
tags: [learning-engine, design]
created: 2026-11-29
updated: 2026-12-23
---
Study runs on four card types: basic, true/false, multiple choice and connect phrases.
Basic and list cards are self-graded, the other three are graded on the server, and every committed answer feeds the FSRS-6 schedule.

## Card types

`CARD_TYPES = ['basic', 'tf', 'mcq', 'match']` and `TYPE_LABEL = { basic: 'Question', tf: 'True / false', mcq: 'Multiple choice', match: 'Connect phrases' }` in `app.js`. `MAX_MATCH_PAIRS` is 8. The server accepts the same four types in `cleanDeck()` and falls back to `basic` for an unknown type.

A list question is a `basic` card with `items[]`, not a fifth type. An image is an optional `img` field on any type.

| Mode | Front | Grading | Server operation |
| --- | --- | --- | --- |
| Basic | Question | Self-graded with a rating | `reveal`, then `mark` |
| List | Question plus item count | Self-graded, loose item check | `reveal`, then `mark` |
| True / false | Statement | Server compares the boolean | `answer` |
| Multiple choice | Question plus choices | Server compares the index | `answer` |
| Connect phrases | Two columns | Server checks the full pairing | `answer` |

## The answer boundary

`cardPrompt()` in `server.js` sends only question-side data: `key`, `type`, `q`, optional `img`, `level`, `difficulty`, `conceptId`, `retrieval`, `promptKind`, `section`, `exam`, `choices` for multiple choice, both columns for connect phrases, and `itemCount` plus `required` for a list. It never sends `a`, `why`, `correct`, `match` or `items`.

`gradeCard()` handles the three operations:

- `reveal` on a graded card returns the answer and records a miss as `again`.
- `reveal` on a basic or list card returns the answer, explanation, items and required count without scheduling anything.
- `answer` grades true/false, multiple choice and connect phrases. A wrong answer maps to `again`, a correct one to `good`.
- `mark` accepts the learner's rating for self-graded cards. The server trusts the browser here; see [[ADR-0004-Server-Side-Grading-and-Hidden-Answers]].

Owners of a deck hold the full cards for editing and export. The study view still renders the answer only after the reveal or answer response.

## Rating tiles

After revealing a basic or list card, the study screen shows four tiles: Again (Missed it), Hard (Shaky), Good (Got it) and Easy (Effortless), each with an FSRS interval preview. Keys 1–4 pick one. The `again` preview reads "now". If the learner pressed "I don't know", only Again remains.

## Mode details

**True / false.** Buttons "True" and "False", keys 1 and 2 before reveal, and an "I don't know" option. The result shows Correct or Not quite, the answer, the optional explanation, and a next action.

**Multiple choice.** Options are shuffled per card per session (`optionOrder()`). Displayed keys are letters from `ABCDEFGH`, while the hidden value is the original stored index sent to the server. When the correct option lands in the first slot, it is swapped with a random later slot, so the answer is not always first. Keys 1–4 choose displayed slots.

**Connect phrases.** The author gives 2–8 pairs. `cleanDeck()` rejects incomplete pairs, duplicate phrases in one column, and a mapping that is not a permutation. On save the right column is shuffled and the hidden `match` array is remapped. The board numbers the left column and letters the right. Picking a right phrase moves it from any earlier row. Grading needs every pair correct; the result shows per-row marks and the correct connections.

**Lists.** Expected items are one per line; `a | b` gives accepted alternatives. `checkList()` matches each typed fragment once, and `listItemMatches()` is deliberately forgiving: it ignores case and punctuation, treats plural endings as equal, accepts containment, and accepts a word overlap of at least 70 percent. The result names the items found and the items still needed.

## Keyboard map

Active only in the study route with no dialog open:

| Key | Action |
| --- | --- |
| `Escape` | Exit study |
| `1` / `2` before reveal (true/false) | True / False |
| `1`–`4` before reveal (multiple choice) | Choose the displayed slot |
| `Enter` in the answer box | Reveal; list cards need `Ctrl`/`Cmd`+`Enter` |
| `1`–`4` after reveal (basic/list) | Again / Hard / Good / Easy |
| `Enter` after reveal (basic) | Grade Good |
| `Enter` or `Space` after a graded answer | Next card |

## Guests

In Demo Mode the server still grades answers and decides correctness, but the visitor's schedule stays in the browser under `flashcards.demo.v1`. The static Netlify build ships full answers and cannot enforce this boundary.

## Related
- [[Study-Screen]]
- [[Card-Format]]
- [[Due-Today-Logic]]
- [[SRS-Algorithm]]
- [[Guest-Mode]]
- [[Accessibility]]
