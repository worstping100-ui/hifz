# Hifz Science-Based Learning Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade Hifz's 5,480-card library and study loop with evidence-based retrieval, FSRS-6 scheduling, calibrated grading, mixed practice, and a separate learning-science guide without losing data or leaking answers.

**Architecture:** Add one zero-dependency FSRS-6/queue module shared by Node and browser. Server owns account review state and append-only review events; browser handles the same model for guest progress. Enrich cards through a deterministic, idempotent audit that preserves content and keys, then migrate matching runtime metadata with backups.

**Tech Stack:** Node 20 built-ins, vanilla JavaScript, HTML, CSS, `node:test`, JSON deck files.

**Spec:** `docs/superpowers/specs/2026-12-17-science-learning-loop-design.md`

## Global Constraints

- Preserve answer secrecy, ownership, sharing, card keys, schedules, streak history, Arabic/RTL, and existing card content.
- No runtime dependencies and no online model training.
- Every authored card gets integer `difficulty` 1–5, `conceptId`, `retrieval`, and `promptKind`.
- FSRS-6 uses the official 21 defaults and desired retention `0.90`; legacy fields remain readable.
- “Perfect” means zero verified correctness/security/data-loss/acceptance failures, not guaranteed learning outcomes.

## Review Focus

- Empty typed answers must not count as retrieval; explicit “I don’t know” remains possible — Task 3 test.
- Auto-graded wrong answers must never become Hard/Good/Easy through client metadata — Task 2 test.
- Runtime migration must leave users, shares, progress, questions, answers, and keys byte-equivalent — Task 4 test.
- Review state must remain finite at same-day, minimum-stability, maximum-interval, and invalid-input boundaries — Task 1 test.
- Interleaving must never move a new card ahead of a due card or exceed the new-card cap — Task 1 test.
- Confidence may diagnose calibration but must not change correctness or replace Again — Task 2 test.

---

### Task 1: Shared FSRS-6 scheduler and study queue

**Files:**
- Create: `learning.js`
- Create: `learning.test.js`

**Interfaces:**
- Produces: `RATING`, `FSRS6_DEFAULT_PARAMETERS`, `initialMemoryState(rating)`, `nextMemoryState(previous, rating, elapsedDays)`, `intervalForRetention(state, retention)`, `nextReview(previous, rating, at, options)`, `migrateLegacyState(legacy, card, at)`, `buildQueue(cards, options)`.
- State shape: `{ misses, due, interval, reps, lastAt, stability, difficulty, model }`.
- Consumed by Tasks 2 and 3.

- [ ] **Step 1: Write failing scheduler tests**
  Cover initial ratings 1–4, known-state success/failure, same-day reviews, late reviews, desired retention, clamping, legacy migration, and queue due-first/new-cap/concept-mixing invariants.
- [ ] **Step 2: Run tests and confirm failure**
  Run `node --test learning.test.js`; expect module-not-found failure.
- [ ] **Step 3: Implement `learning.js`**
  Use UMD export (`module.exports` and `window.HifzLearning`), exact FSRS-6 equations/defaults from the design report, and deterministic queue sorting with optional shuffle injection.
- [ ] **Step 4: Run tests and confirm pass**
  Run `node --test learning.test.js`; expect all scheduler and queue tests green.

### Task 2: Server scheduling, review events, and safe metadata

**Files:**
- Modify: `server.js`
- Create: `learning-server.test.js`

**Interfaces:**
- Consumes Task 1 scheduler.
- `recordProgress(userId, deckId, card, rating, meta)` returns the Task 1 state.
- Review body metadata: `rating`, `confidence` 1–3, `latencyMs`; server derives elapsed time and correctness.
- `db.reviews` entries: `{ userId, deckId, key, at, rating, correct, confidence, latencyMs, elapsedDays, model, before, after }`.
- Prompt metadata adds only safe fields: `difficulty`, `conceptId`, `retrieval`, `promptKind`.

- [ ] **Step 1: Write failing server tests**
  Use a temporary `DATA_DIR` and HTTP endpoints. Assert no answers before commit; Again/Hard/Good/Easy persistence; auto-grade override resistance; confidence/latency logging; finite schedule state; legacy progress compatibility.
- [ ] **Step 2: Run tests and confirm failure**
  Run `node --test learning-server.test.js`; expect missing rating/review-log/metadata behavior.
- [ ] **Step 3: Integrate scheduler into `server.js`**
  Initialize `db.reviews`, normalize new card fields, preserve legacy `level`, migrate state lazily, validate ratings, append review events, and return safe schedule fields. Map auto-graded wrong to Again and correct to Good regardless of requested rating.
- [ ] **Step 4: Run server and existing tests**
  Run `node --test learning-server.test.js learning.test.js demo-mode.test.js xss.test.js ui-layout.test.js`; expect green.

### Task 3: Retrieval-first client, four grades, confidence, and sessions

**Files:**
- Modify: `index.html`
- Modify: `app.js`
- Modify: `styles.css`
- Create: `learning-client.test.js`

**Interfaces:**
- Consumes `window.HifzLearning.nextReview` and `.buildQueue`.
- Grade buttons emit `again | hard | good | easy`.
- Study state adds `confidence`, `cardStartedAt`, `reviews`, and `onBreak`.

- [ ] **Step 1: Write failing client contract tests**
  Assert `learning.js` loads before `app.js`; blank recall needs explicit don't-know; pre-answer confidence exists; basic/list reveal shows four grades with Again/Hard/Good/Easy semantics; latency and confidence are posted; queue uses shared builder; 40-minute break and calibration summary exist; numeric 1–5 difficulty editor exists for all card types.
- [ ] **Step 2: Run tests and confirm failure**
  Run `node --test learning-client.test.js`; expect missing behavior.
- [ ] **Step 3: Implement study and editor changes**
  Preserve current rendering style and answer gating. Require typed recall or explicit don't-know; collect optional confidence and latency; use four-grade self-rating; auto-grade stays server-authoritative; use shared FSRS demo scheduler and concept queue; add break and summary metrics; expose numeric difficulty in editor and card pills.
- [ ] **Step 4: Style and accessibility pass**
  Reuse existing buttons/pills/cards, visible focus, 44px primary targets, RTL text, reduced motion, and current themes. Add no decorative gamification.
- [ ] **Step 5: Run client and regression tests**
  Run `node --test learning-client.test.js learning.test.js learning-server.test.js demo-mode.test.js feedback.test.js ui-layout.test.js xss.test.js`; expect green.

### Task 4: Enrich all cards and migrate runtime metadata safely

**Files:**
- Create: `audit-learning-cards.cjs`
- Create: `verify-learning-cards.cjs`
- Create: `learning-cards.test.js`
- Generate: `docs/card-learning-audit.json`
- Generate: `docs/card-learning-audit.md`
- Modify: `decks/*.deck`
- Modify with backup: `data/db.json`

**Interfaces:**
- `audit-learning-cards.cjs` supports source-only default and `--runtime` opt-in.
- Enrichment is idempotent and preserves `key`, `q`, `a`, `choices`, `why`, `level`, and section fields.
- Difficulty uses existing level plus card-type and cognitive-demand adjustments, clamped 1–5.

- [ ] **Step 1: Write failing audit tests**
  Use representative basic/TF/MCQ/list/match Arabic and English cards. Assert required metadata, bounds, idempotence, content preservation, distribution reporting, and runtime immutability outside matched metadata.
- [ ] **Step 2: Run tests and confirm failure**
  Run `node --test learning-cards.test.js`; expect missing audit module.
- [ ] **Step 3: Implement audit and verifier**
  Add stable concept IDs, retrieval/prompt classification, difficulty derivation, quality flags without factual invention, backups, JSON/Markdown reports, and strict whole-library assertions.
- [ ] **Step 4: Enrich and verify source decks**
  Run `node audit-learning-cards.cjs && node verify-learning-cards.cjs`; expect exactly 5,480 enriched cards, valid 1–5 values, no missing keys/content, and a second idempotent pass.
- [ ] **Step 5: Migrate runtime metadata**
  Back up `data/db.json`, run `node audit-learning-cards.cjs --runtime`, then compare users/shares/progress and all card content/keys against the backup. Expect differences only in deck/card learning metadata and reports.

### Task 5: Separate learning-science guide and documentation

**Files:**
- Create: `Hifz-learning-techniques.html`
- Modify: `README.md`
- Modify: `docs/card-learning-audit.md`

**Interfaces:**
- Standalone owner guide; no app navigation or server allowlist addition.

- [ ] **Step 1: Write guide contract checks**
  Add checks to `learning-cards.test.js` for standalone HTML, technique explanations, evidence labels, scheduler description, card-audit totals, limitations, and no claim of guaranteed perfection.
- [ ] **Step 2: Implement guide**
  Explain retrieval, corrective feedback, FSRS-6, four grades, confidence, interleaving, self-explanation, difficulty 1–5, backlog/new-card policy, breaks, sleep, metrics, and what remains uncertain. Use a readable standalone design with no app dependency.
- [ ] **Step 3: Update operating documentation**
  Document new state, review events, deck metadata, migration, tests, and honest evidence limits in `README.md`.
- [ ] **Step 4: Run guide and data checks**
  Run `node --test learning-cards.test.js && node verify-learning-cards.cjs`; expect green.

### Task 6: Full verification and iteration

**Files:**
- Modify only files implicated by failures.

- [ ] **Step 1: Run full automated verification**
  Run all root `*.test.js`, all deck verifier scripts that do not require unavailable services, `node --check` on changed JS, source card audit, idempotence, and runtime preservation checks. Expect zero failures.
- [ ] **Step 2: Exercise live study flows**
  Start with temporary data. Test owner and recipient basic/TF/MCQ/match sessions, blank answer, don't-know, four grades, confidence, latency, due scheduling, guest merge, reload persistence, and answer secrecy in a real browser or HTTP harness.
- [ ] **Step 3: Review with fresh eyes**
  Use a code reviewer for security/data-loss/scheduler errors and repair every verified finding. Repeat Step 1 after repairs.
- [ ] **Step 4: Record final evidence**
  Update `docs/card-learning-audit.md` and the standalone guide with exact test totals and remaining factual/content-review limits. Do not claim scientific perfection or universal learning superiority.
