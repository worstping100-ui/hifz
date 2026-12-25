---
title: "Streak System"
status: documented
tags: [design, learning-engine]
created: 2026-11-29
updated: 2026-12-23
---
The streak is a quiet record of return visits, drawn as six stages of a star's life and a dated week.
The server owns days, freezes and the count. The client supplies stage names and artwork.

## Six stages

Client definitions in `STREAK_STAGES` (`app.js`); server ranges in `STREAK_STAGES` (`server.js`):

| Stage | Day range | Name | Arabic |
| --- | --- | --- | --- |
| 1 | 1–2 | Nebula | سديم |
| 2 | 3–6 | Protostar | نجم وليد |
| 3 | 7–13 | Star | نجم |
| 4 | 14–29 | Giant | عملاق |
| 5 | 30–99 | Pulsar | نجم نابض |
| 6 | 100+ | Supernova | مستعر أعظم |

```mermaid
flowchart LR
  N[Nebula<br/>days 1-2] --> P[Protostar<br/>days 3-6]
  P --> S[Star<br/>days 7-13]
  S --> G[Giant<br/>days 14-29]
  G --> PL[Pulsar<br/>days 30-99]
  PL --> SU[Supernova<br/>days 100+]
  SU -. "one unprotected missed day" .-> G
  G -. "enough missed days" .-> N
```

The backward arrows show the documented rule that an unprotected gap cools the run and enough misses scatter it back to a nebula. See [[Streak-Data]] for the stored fields.

## Rules in code

`computeStreak()` walks backward from today, or yesterday when today is not studied yet:

- A studied or frozen day counts toward the run.
- A spare mark (freeze) covers one missed day, most recent first. It is spent when `markStudyDay()` persists it.
- An unprotected missed day drops the count one stage for each missed day before the run (`prevStageMax()`).
- Freeze cap is 3, one is earned every 7 days, and history older than 400 days is dropped. Constants: `STREAK_KEEP_DAYS`, `STREAK_FREEZE_CAP`, `STREAK_FREEZE_EVERY`.
- `markStudyDay()` runs when a study action is committed, so a day counts only after real study.

## What the client receives

`streakForClient()` returns:

- `count` and `freezes`
- `studiedToday`
- `week`: seven `{day, state}` entries, state `done`, `frozen`, `today` or `missed`
- `history`: `days`, `frozen`, per-day `activity` from review events, and `longest`

## Where it appears

- **Topbar pill**: hidden without a streak object. It shows the star outline and the count, and pulses with a toast when the stage changes up or down.
- **Study roll dialog**: the current stage hero, a month-by-month map of study days, and all six stages with day ranges.
- **Streak page**: current stage, a twelve-week heatmap, next milestone, spare marks, longest run, and the star's life line.

## Artwork

Stage art is inline SVG in `STAR_ART`, drawn by `starStageSvg()`: a dust ellipse and points for Nebula, a core with orbit rings for Protostar, the four-point star for Star, a large body with a planet for Giant, beams for Pulsar, and a burst for Supernova.
Art inherits theme tokens, so it follows Starlight, Dawn and Night. See [[Design-System]].

## Guests

A guest's streak is local to the browser: `mobileDemoStreak()` counts the studied days stored in `flashcards.demo.v1`, with no freezes and no server history.
On signup or sign-in, `POST /api/demo/merge` merges the local days into the account.

> [!warning] The static demo diverges
> The Netlify preview computes `freezes = min(3, floor(count / 7))` in its browser shim and has no stage-drop logic (`netlify-static-demo/api-shim.js`). It is a preview, not the server rule. See [[ADR-0006-Static-Netlify-Demo-with-API-Shim]].

## Related
- [[Home]]
- [[Streak-Data]]
- [[Design-System]]
- [[SRS-Algorithm]]
- [[ADR-0007-Dark-Star-Design-System]]
