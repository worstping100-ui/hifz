---
title: "Vision"
status: documented
tags: [product]
created: 2026-11-29
updated: 2026-12-23
---
Hifz is a server-backed flashcard library for serious study, where answers stay withheld until the student commits.
Success is a student who returns daily and a teacher whose decks stay accurate and under their control.

## Product purpose

From `PRODUCT.md`: decks stay on the server, answers are withheld until a student commits, and spaced repetition schedules each card per account.
The public page sells one thing: all chapters and past exams in one place, with a plan that fits a student's budget.

## Positioning

Server-gated study is the differentiator:

- The client never receives a full deck unless the viewer owns it.
- True/false, multiple choice and connect phrases are graded on the server.
- Study history and review schedules are per account and follow the card key.
- Visitors can try a bounded Demo Mode before signing up.
- Decks are owned per account. The current app has no sharing feature.

## Design idea: Night Observatory

The interface is a night-sky almanac: a sky you read, not a dashboard you stare at. Dates, counts and stages are exact records.

1. **One light source.** Gold marks live state and the one primary action. Everything else is starlight ink on indigo.
2. **The sky is data.** A stage, a roll or a due count is a dated observation. If a star is drawn, it stands for a number.
3. **Almanac grammar.** Uppercase mono eyebrows, hairline rules, tabular numbers, catalog-style deck numbers, equal margins.
4. **Read, do not decorate.** Each screen answers one question: what is due, what is next, what changed.
5. **Arabic is first-class.** Amiri for Arabic, mirrored layout, Latin emails LTR, larger Arabic with looser leading.
6. **Calm mechanics.** Short, interruptible motion, off under `prefers-reduced-motion`.
7. **Two surfaces, one idea.** The Arabic-first public page and the English-first app share the star, gold and night ground while keeping separate palettes.

See [[Design-System]] for the tokens and [[Motion-and-Animation]] for the motion rules.

## Product principles

1. Never give away an answer before the student commits to one.
2. Make the next study action obvious from any screen.
3. Treat a study streak as a quiet record of return visits, not a score to chase.
4. Keep the teacher's control and the student's read-only boundary visible and intact.
5. Work on a cheap phone connection, in both English and Arabic.
6. Say what a thing is. A prototype is called a prototype.

## Operating context

- Online only. Every study session needs the server. A signed-out device keeps deck names and counts only.
- One Node process with no runtime dependencies, deployable on a small VPS behind Caddy or reachable on a LAN.
- App themes: Starlight (default), Dawn, Night. Arabic card text sets in Amiri.
- The streak has six stellar stages, a dated week and earned spare marks. See [[Streak-System]].

## Brand commitments

`PRODUCT.md` fixes the name Hifz with حفظ, a four-point gold star on the night-sky ground, and self-hosted type: Newsreader, Hanken Grotesk, Amiri and IBM Plex Mono.

## Related
- [[Home]]
- [[Features]]
- [[Personas]]
- [[Design-System]]
- [[Roadmap]]
