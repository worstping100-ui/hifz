---
title: "Study Screen"
status: documented
tags: [design, learning-engine]
created: 2026-11-29
updated: 2026-12-23
---
The study view keeps one card in a 720px measure: a meta line, a prompt, a commit step, then the answer and a rating.
Answers appear only after the student commits, and true/false, multiple choice and connect phrases are graded on the server.

## Structure

`viewStudy()` in `app.js`, styled by `styles.css` and `apple.css`:

- **Top line**: exit with a direction-aware arrow, `card n / total`, a `mm:ss` session timer, and a star button back to Home.
- **Meta line**: card type, `List · name N` for list cards, `Level n/5`, the folder name, and a scope suffix: `· due only`, `· hard only`, `· exam` or both.
- **Progress**: one small star per unique card when the session has 24 cards or fewer, each lit or dimmed by result. Longer sessions get a slim progress bar.
- **Flip scene**: a front face with the prompt and input, and a back face with the answer, revealed by the flip.

## Card presentation

| Type | Interaction | Source |
| --- | --- | --- |
| `basic` | Type an answer (optional), reveal, compare, then rate Again, Hard, Good or Easy | `answerBlock()`, `revealBlock()`, `studyRateHtml()` |
| list | Type items one per line or comma-separated, check the list, see each expected item marked | `listRevealBlock()`, `checkList()` |
| `tf` | Choose True or False before seeing anything; the server grades | `choiceBlock()`, `gradeCard()` |
| `mcq` | Choose one of up to four shown options, shuffled per card per session | `optionOrder()`, `gradeCard()` |
| `match` | Tap a left phrase, then its right partner, then check | `matchBlock()`, `matchResultBlock()` |

The multiple-choice order is chosen per card per session. When the client knows the correct index, a correct answer that would land in the first slot is swapped out, so the right answer is never presented first. Guest prompts carry no correct index (`correct: null`), so their order is plain random.

## Answer boundary

The study list arrives as prompts only. A reveal or answer call returns `a`, `why`, `correctIndex`, `correctMap` or per-pair results after the commit.
A committed answer or rating also returns the updated schedule: `misses`, `due`, `interval`, `reps`, `stability`, `memoryDifficulty` and `lastRating`.

## Rating and scheduling

After a self-graded card, four tiles offer Again (`Missed it`), Hard (`Shaky`), Good (`Got it`) and Easy (`Effortless`), each with an FSRS interval preview from `intervalHint()`.
If the student chose **I don’t know**, only Again is offered.
A missed card is re-inserted after `min(3, remaining)` cards in the same session (`requeueMissed()`). On the last card the gap is 0, so it returns immediately.
The session rail dims a missed card and lights a correct one. A run of 3, 5 or 8 correct answers raises a toast.

## Keyboard map

| Key | Action |
| --- | --- |
| `1` / `2` (before reveal, true/false) | choose True / False |
| `1`–`4` (before reveal, multiple choice) | choose the shown option slot |
| `Enter` (typing) | reveal. On a list, `Ctrl` or `Cmd` + `Enter` |
| `1`–`4` (after reveal, basic) | Again, Hard, Good, Easy |
| `Enter` (after reveal, graded types) | next card |
| `Escape` | exit study |

The card, deck, auth and account dialogs suppress these shortcuts. The streak dialog is not in that guard. See [[Accessibility]].

## Break prompt

After 40 minutes of focused study (`BREAK_AFTER_MS`), the next card advance shows a break screen that suggests 5 to 10 minutes away. **Resume study** continues and **Exit** leaves. It never locks the learner out.

## Session end

`viewSummary()` shows:

- First-attempt recall percentage, with got-it and missed counts.
- Average retrieval time in seconds, from recorded latencies.
- A note on what happens next: FSRS-6 at 90% retention for correct cards, or missed cards due again right away.
- A review list of missed cards with type, level, folder, miss and schedule pills.
- Actions: **Study missed again**, **Study all again** or **Study folder again**, and **Back to deck**.

## Resume and connection

- A session is saved per deck in `localStorage` (`flashcards.resume.v1`). The deck page offers **Resume study** with the saved card position.
- `startStudy()` refuses without a signed-in account or a guest session, and refuses when the server is offline. There is no offline study path. See [[Offline-and-PWA]].

## Related
- [[Home]]
- [[Study-Modes]]
- [[Deck-Page]]
- [[SRS-Algorithm]]
- [[Progress-and-Stats]]
- [[ADR-0004-Server-Side-Grading-and-Hidden-Answers]]
