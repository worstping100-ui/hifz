# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Students** study assigned decks online, often on a phone over Wi-Fi. Their job is to answer prompts, see only what they have earned, and keep a consistent study habit.
- **Teachers / deck owners** build decks, group cards into folders, and keep their library current. Their job is to hand out a deck deliberately, through a backup file or an account they create.
- **Visitors** arrive on the Arabic-first public page with no account. They can read the pitch, see the plans, and enter a limited Demo Mode before signing up.

The home screen serves both audiences equally: study momentum and library management both have a primary place.

## Product Purpose

Hifz is an online flashcard library for serious study. Decks stay on the server, answers are withheld until a student commits, and spaced repetition schedules each card per account. Success is a student who returns daily and a teacher whose decks stay accurate and controlled.

## Positioning

Server-gated study is the differentiator. The client never receives a full deck unless the viewer owns it. True/false and multiple choice are graded on the server. Guest Demo Mode is enforced by the server, not by hidden buttons. Study history and review schedules are per account and follow the card key. There is no account-to-account sharing in the current app; the `shares` data is legacy.

The public page sells one thing: all chapters and past exams in one place, with a plan that fits a student's budget. Plans are priced in Libyan dinar (LYD): 10 once for a single deck, 15 per month, or 40 once for lifetime. The checkout page is a prototype with no payment processor behind it yet.

## Operating Context

- Online only. The browser needs the server for every study session. A signed-out device keeps only deck names and counts.
- One Node process with no runtime dependencies, deployable on a small VPS behind Caddy, or reached from a phone over Wi-Fi on a LAN.
- Two surfaces: the Arabic-first public page (`index.html`) and the English-first app (`app.html`) with Arabic i18n and RTL support.
- The app ships three themes: Starlight (default), Dawn and Night, with Arabic card text set in Amiri.
- Study actions: due cards, missed cards, folders, difficulty labels (Easy / Mid / Hard), list questions, images.
- The streak is a daily-study record with six stellar stages, a dated seven-day roll, and earned spare marks that protect a missed day.
- Interactive feedback is layered on top: calm synthetic sound, haptics where the device supports them, and action-specific motion.

## Capabilities and Constraints

- Preserve all current function: auth, ownership, study grading, spaced repetition, folders, import, backup, i18n, and accessible controls.
- The streak is a calm record of consistency, not heavy gamification. The six stage names and artwork are presentation only. Server day thresholds, freezes, and scoring rules stay unchanged.
- Visuals may change. Factual copy, product names, and the security model must not be invented or weakened.
- Existing data (streak history, card keys, schedules, deck formats) must keep working after any change.
- The checkout prototype must not be described as a working purchase flow.

## Brand Commitments

- Name "Hifz" with the Arabic word حفظ and a four-point gold star on the night-sky ground. `mark.svg` and `icon.svg` carry the star.
- Self-hosted type: Newsreader for display and italic asides, Hanken Grotesk for UI, Amiri for Arabic, IBM Plex Mono for data and labels. Starlight is the app default.
- The visual world is a night sky: `#0B0D1A` ground, `#FFC96B` gold, hairline rules, and a six-stage stellar life (Nebula, Protostar, Star, Giant, Pulsar, Supernova).
- Voice is plain and serious. Controls name their action. The app makes no claims about scores, rankings, or guarantees. Streak copy states the rules exactly: one unprotected miss cools one stage, enough misses scatter it back to a nebula, and the longest streak stays on the roll.

## Evidence on Hand

- `README.md`: product model, study workflow, legacy shares note, card types, known gaps.
- `DESIGN.md`: the design direction, tokens, type, layout, accessibility.
- `app.html`, `app.js`, `styles.css`, `server.js`: incumbent behavior, streak stages, home screen, card rendering, themes.
- `index.html`, `pricing.js`, `plans.js`, `checkout.html`, `checkout.js`: public page, plans and the checkout prototype.
- `learning.js`: shared FSRS-6 and queue model for browser and server.
- `feedback.js`, `sounds.js`: sound, haptics and motion layer.
- `Hifz-Vault/`: the Obsidian documentation vault covering architecture, data, security, design, operations.
- No supplied brand guidelines, photography, or customer proof. Do not fabricate any.

## Product Principles

1. Never give away an answer before the student commits to one.
2. Make the next study action obvious from any screen.
3. Treat a study streak as a quiet record of return visits, not a score to chase.
4. Keep the owner's control and the guest's read-only boundary visible and intact.
5. Work on a cheap phone connection, in both English and Arabic.
6. Say what a thing is. A prototype is called a prototype.

## Accessibility & Inclusion

- Arabic and RTL interface text must remain correct, with Latin emails unaffected.
- Keyboard access, visible focus, and labelled controls must survive the redesign.
- All themes must keep body text at 4.5:1 contrast or better.
- Sound and motion are enhancements. The app must stay usable without either.
