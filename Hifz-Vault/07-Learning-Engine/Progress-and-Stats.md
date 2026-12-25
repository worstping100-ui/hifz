---
title: "Progress and Stats"
status: documented
tags: [learning-engine, design]
created: 2026-11-29
updated: 2026-12-23
---
Progress appears as due counts, mastery percentages, a star rail and a twelve-week heatmap, all computed in the browser from card fields.
The end-of-session summary reports first-attempt recall, known and missed counts, and average retrieval time.

## Client counters

| Signal | Formula | Code |
| --- | --- | --- |
| Due in a deck | `cards.filter(dueNow).length` | `dueCards()`, `deckSummary()`, `deckAppleStats()` |
| Mastery in the deck summary | `cards.filter(reps > 0 && misses === 0).length / cards.length` | `deckSummary()` |
| Progress in a deck row | `cards.filter(reps > 0).length / total` | `deckAppleStats()` |
| Studied today | Cards whose `lastAt` falls after the start of today | `studiedTodayCount()` |
| Study rail | One star per unique card up to 24; a percent bar after that | `studyProgressHtml()` |
| Session recall | `round(known / (known + missed) * 100)` | `viewSummary()` |
| Average retrieval time | Mean of the recorded `latencyMs`, in seconds | `viewSummary()` |
| Streak week | Seven day cells: `done`, `frozen`, `missed`, `today` | `streakForClient()`, `app.js` |
| Heatmap | Twelve weeks of cells, intensity from review events per day | `heatmapHtml()` |

The study summary also lists every missed card with its answer, a miss pill and a schedule pill, and offers "Study missed again", "Study all again" or "Study folder again", and "Back to deck".

## Server counters

`deckForClient()` returns `missedCount`, `dueCount` and `hardCount`. `streakForClient()` returns the streak count, available freezes, the past week, and history (`days`, `frozen`, `activity` per day, `longest` run). The client recomputes deck counts from the card fields it receives (`fromServer()`), so displayed numbers follow the cards, not a stale cached count.

## No charts

There is no chart library and no statistics dashboard. The visuals are an HTML heatmap grid, CSS-width bars and inline SVG stars. The numbers are plain counters in the page.

## What is not measured

There is no cohort, retention or revenue reporting. The `db.reviews` log holds the raw evidence, but no code aggregates it beyond the per-day heatmap. See [[Analytics]].

## Related
- [[Home]]
- [[Due-Today-Logic]]
- [[SRS-Algorithm]]
- [[Home-Screen]]
- [[Study-Screen]]
- [[Streak-System]]
