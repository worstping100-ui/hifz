---
title: "ADR-0007: Dark Star Design System"
status: documented
tags: [decision, design]
created: 2026-11-29
updated: 2026-12-23
---
Hifz uses a sharpened night-sky design idea: one gold light source on an indigo ground, with data drawn as dated sky records.
The direction is called Night Observatory. It keeps the brand commitments and replaces the looser "dark star" mood with rules a builder can apply.

## Context

The brand commitments are fixed: the name Hifz / حفظ, a four-point gold star, a night-sky ground, and self-hosted type. Two surfaces share the idea:

- The public page is Arabic-first with `dir="rtl"`, keyed on `hifz-theme` (`light`/`dark`). Its palettes are separate from the app's: light ground `#f5f4ef`, dark ground `#0a0c1c`, gold `#f4b942`.
- The app is English-first, with an Arabic translation. It uses `data-theme`: `gold` (Starlight, default), `light` (Dawn) and `midnight` (Night). Starlight is ground `#0B0D1A`, surface `#111424`, ink `#E9ECF5`, muted `#9AA1B8`, gold `#FFC96B`.
- The type faces are Newsreader for display, Hanken Grotesk for UI, Amiri for Arabic and IBM Plex Mono for data, all self-hosted in `fonts/`.

The earlier direction established the night palette and the six-stage stellar streak. It did not say how to compose a screen, so pages could drift toward decoration.

## Decision

Adopt Night Observatory as the design system:

- **One light source.** Gold marks live state and the one primary action. Everything else is starlight ink on indigo.
- **The sky is data.** Stars, stages, rolls and counts are dated records, not decoration. No glow blobs, no gradients faking depth, no confetti.
- **Almanac grammar.** Uppercase mono eyebrows, hairline rules, tabular numbers, catalog-style deck numbers, date-first labels, generous margins, equal edges.
- **Read, do not decorate.** Each screen answers one question: what is due, what is next, what changed.
- **Arabic is first-class.** Amiri for Arabic, RTL mirrored layout, Latin emails kept LTR, larger Arabic size with looser leading.
- **Calm mechanics.** Slow orbital motion, interruptible, with `prefers-reduced-motion` honoured.
- **Two surfaces, one idea.** The Arabic-first public page and the English-first app share the star, gold and night ground even while their exact palettes differ.

The six streak stages stay client-side names and artwork, mapped onto the server's numeric ranges: Nebula (1–2), Protostar (3–6), Star (7–13), Giant (14–29), Pulsar (30–99), Supernova (100+).

## Consequences

Positive: a coherent identity across a marketing page and a working app, a clear role for gold, strong Arabic typography, and a streak that reads as a record rather than a score. Screens have a testable composition rule: if an element is not data, a live state or the primary action, it should not glow.

Negative: two palettes must be kept in step, one for the public page and one for the app. The stage names live only in the client while the server keeps numeric ranges, so the two can drift. The app has no component library, so the system lives in CSS tokens and conventions rather than enforced components. The repository carries Astryx component tooling for design and marketing work, but the app itself is hand-built.

## Alternatives considered

No record of rejected visual directions exists in the repository. `unknown`.

## Related
- [[Design-System]]
- [[Streak-System]]
- [[Arabic-Typography-and-RTL]]
- [[Motion-and-Animation]]
- [[Home-Screen]]
