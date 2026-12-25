# Hifz science-based learning loop — design

**Date:** 2026-12-17  
**Status:** implementation call made by builder; user explicitly requested no questions.

## Intent

Upgrade the existing Hifz study loop and all 5,480 authored cards so learning depends on retrieval, corrective feedback, expanding review, calibrated grading, mixed practice, and honest progress rather than card volume. Preserve server-gated answers, ownership, sharing, Arabic/RTL, existing card keys, schedules, and deck content.

## Scope

- Root online app: `index.html`, `app.js`, `styles.css`, `server.js`.
- Authored source decks: `decks/*.deck`.
- Runtime metadata migration in `data/db.json`, with backup and key-based matching only.
- Separate owner-facing learning-science guide, not linked into the student app.
- Automated audit report and repeatable verification.

Static demo mirrors and unrelated historical copies are not source of truth.

## Approaches considered

1. **Rewrite every question and answer manually.** Rejected: 5,480 cards, unverifiable factual changes, broken keys, and high risk of corrupting Arabic content.
2. **Only change the scheduler.** Rejected: leaves optional retrieval, weak grading, three-level labels, and thin session guidance intact.
3. **Preserve content; enrich every card and rebuild the loop around it.** Chosen: deterministic card audit plus FSRS-6 scheduling, required retrieval, four-grade self-rating, confidence/latency logs, concept mixing, break/backlog guidance, and a separate explanation page.

## Non-negotiable constraints

- Never reveal answers, correct indexes, list items, aliases, or rubrics before commit.
- Never discard progress, streak history, card keys, shares, or existing user decks.
- Do not invent subject facts. Existing `q`, `a`, `choices`, and `why` remain unless a clear metadata repair is required.
- Do not claim scientific perfection or guaranteed retention. “Perfect” becomes measurable acceptance checks and iterative audits.
- Keep zero runtime dependencies and one Node process.

## Card model

Every card receives:

- `difficulty`: integer 1–5, derived from existing level and cognitive demand, then clamped and audited.
- `conceptId`: stable topic key derived from deck and section for interleaving.
- `retrieval`: `recall`, `recognition`, or `discrimination`.
- `promptKind`: `fact`, `explanation`, `application`, `procedure`, or `list`.
- Existing `why`: preserved. UI supplies a self-explanation prompt when no authored explanation exists.

Legacy `level` remains for import/export compatibility. New numeric difficulty is canonical.

## Study loop

1. Show prompt and difficulty; answer stays hidden.
2. Require typed recall or explicit “I don’t know.” MCQ/TF/match still commit by choice.
3. Record optional pre-answer confidence (1–3) and response latency.
4. Reveal canonical answer and authored explanation.
5. Show a focused self-explanation prompt when useful.
6. Basic/list cards use Again / Hard / Good / Easy. Wrong answers cannot be marked Easy.
7. Auto-graded cards map wrong to Again and correct to Good; confidence remains diagnostic.
8. A miss returns a few cards later for repair, never counted as durable mastery.
9. Session summary reports first-attempt accuracy, high-confidence misses, response time, and delayed scheduling—not “mastery forever.”

## Scheduler

Use FSRS-6 inference with official 21 default parameters and desired retention 0.90.

- Shared zero-dependency module works in Node and browser.
- Server owns account scheduling and appends review events.
- Existing ladder state migrates by key to stability/difficulty without deleting legacy fields.
- Demo uses the same module locally.
- Again/Hard/Good/Easy map to ratings 1/2/3/4.
- Auto-graded correct maps to Good; incorrect maps to Again.
- Review log stores model version, rating, correctness, confidence, latency, elapsed days, and before/after state.

FSRS-7, online optimization, HLR, MEMORIZE, and per-user model training are excluded: excessive complexity and weak added value for this app.

## Queue and session policy

- Due/lapsed cards first.
- New cards enter only after due work and are capped per session/day.
- Backlog mode stops new cards and caps catch-up work.
- Concept-aware mixing avoids immediate same-concept runs while preserving prerequisites.
- Difficulty varies across the queue; no artificial 1–5 quota.
- A 40-minute focused block suggests a 5–10 minute break; it does not lock the learner out.
- Existing streak and grace rules remain secondary to learning.

## Separate guide

Create `Hifz-learning-techniques.html` outside the app navigation. It explains implemented techniques, evidence strength, why each choice was made, limitations, formulas at a high level, and verification results. It is not a marketing page and makes no guarantee of perfection.

## Acceptance checks

- All 5,480 cards have valid integer difficulty 1–5, conceptId, retrieval, and promptKind.
- Both low and high difficulty values occur; distribution is reported per deck.
- All existing card keys and answer content survive.
- Scheduler fixtures cover new cards, four grades, failure, same-day review, late review, bounds, migration, and desired retention.
- Server tests prove answer secrecy before commit and rating/confidence/latency persistence after commit.
- Client tests prove required retrieval, four-grade semantics, queue due-first/interleaving, break guidance, and summary metrics.
- Existing test suite passes or is updated only where the requested behavior intentionally changes.
- Final audit runs until zero correctness, security, data-loss, or acceptance failures remain; unresolved factual ambiguities are reported rather than hidden.
