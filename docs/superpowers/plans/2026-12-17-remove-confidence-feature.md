# Remove Confidence Feature Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove student confidence reporting from Hifz without changing retrieval, grading, scheduling, latency tracking, or historical review rows.

**Architecture:** Remove confidence from client rendering and request metadata, then stop accepting or storing it for new server reviews. Keep `reviewMetadata()` as latency-only metadata, retain existing summary metrics except High-confidence misses, and update current documentation without rewriting historical superpowers records.

**Tech Stack:** Node.js 20+, vanilla HTML/CSS/JavaScript, `node:test`, `node:assert/strict`.

**Spec:** `docs/superpowers/specs/2026-12-17-remove-confidence-feature-design.md`

## Global Constraints

- Keep retrieval-time tracking and average retrieval-time summary.
- Keep FSRS grading, correctness, response latency, answer secrecy, schedules, and existing account data unchanged.
- Do not delete or rewrite historical `db.reviews` rows.
- Do not change archived copies under `prev-live-*` or `.merge-backup`.
- Root runtime is authoritative. Distribution copies without this feature need no confidence edits.
- Workspace is not a Git repository, so commit steps are unavailable. Use test checkpoints instead.

## Review Focus

- Students using Arabic RTL must see no removed-control spacing, labels, or focus artifacts.
- Basic, true/false, multiple-choice, matching, guest, and signed-in sessions must work without confidence input.
- New review rows must omit confidence while preserving rating, correctness, and latency.
- Existing review rows containing confidence must remain untouched and readable.
- Retrieval latency must still reach the server and appear in session summaries.

---

### Task 1: Remove confidence UI and client state

**Files:**
- Modify: `learning-client.test.js:8-80`
- Modify: `app.js:522-525, 541, 2974-3032, 3192-3198, 3522-3568, 4012, 4083, 4109, 5594-5604`
- Modify: `styles.css:3082-3111`

**Interfaces:**
- Consumes: Existing study card rendering and `study` session state.
- Produces: `reviewMetadata()` returns `{ latencyMs }` only. `recordStudyEvent()` stores `key`, `rating`, `correct`, and `latencyMs` only.

- [ ] **Step 1: Replace confidence-positive client test with removal regression test**

Update `learning-client.test.js` to read `styles.css` and assert:

```js
test('response latency is captured without confidence controls', () => {
  assert.doesNotMatch(app, /function confidenceBlock\(/);
  assert.doesNotMatch(app, /data-action="study-confidence"/);
  assert.doesNotMatch(app, /study\.confidence/);
  assert.doesNotMatch(styles, /study-confidence|confidence-btn/);
  assert.match(app, /study\.cardStartedAt = Date\.now\(\)/);
  assert.match(app, /function reviewMetadata\(/);
  assert.match(app, /latencyMs/);
});
```

- [ ] **Step 2: Run client test and verify failure**

Run: `node --test learning-client.test.js`

Expected: FAIL because confidence UI, state, and styles still exist.

- [ ] **Step 3: Remove client rendering, state, translations, and summary metric**

In `app.js`:

- Delete `Confidence before answering`, `Unsure`, `Some idea`, `Sure`, and `High-confidence misses` translations.
- Change `reviewMetadata()` to return only `latencyMs`; keep `firstAttemptLatencyMs` calculation unchanged.
- Remove `confidence` from `recordStudyEvent()` review objects.
- Delete `confidenceBlock()` and its call inside `viewStudy()`.
- Delete `highConfidenceMisses` calculation and summary stat.
- Delete `confidence` from both study-state initializers and `prepareCard()` reset.
- Delete `study-confidence` click-handler case.

In `styles.css`, delete `.study-confidence`, `.study-confidence-options`, `.confidence-btn`, and their mobile rules. Keep unrelated learning-science styles.

- [ ] **Step 4: Run client test and verify pass**

Run: `node --test learning-client.test.js`

Expected: PASS with latency and grading coverage intact.

### Task 2: Stop storing confidence in new reviews

**Files:**
- Modify: `learning-server.test.js:96-180`
- Modify: `server.js:114-116, 707-709, 755-799`

**Interfaces:**
- Consumes: Request metadata from Task 1's latency-only `reviewMetadata()`.
- Produces: `recordProgress(userId, deckId, card, rating, meta)` stores `latencyMs` but no `confidence` property in new `db.reviews` rows.

- [ ] **Step 1: Update server regression test**

In `learning-server.test.js`, remove confidence values from request payloads. Rename the metadata test to cover FSRS state and latency metadata. Assert the persisted review omits confidence:

```js
assert.equal(Object.hasOwn(review, 'confidence'), false);
assert.equal(review.latencyMs, 3456);
```

Keep existing correctness, scheduling, explicit don't-know, and auto-grading assertions.

- [ ] **Step 2: Run server test and verify failure**

Run: `node --test learning-server.test.js`

Expected: FAIL because server still writes `confidence` into new review rows.

- [ ] **Step 3: Remove server confidence handling**

In `server.js`:

- Update review-log comment to say events preserve first-attempt rating and response time.
- Remove confidence mention from auto-grading comment.
- Delete confidence parsing from `recordProgress()`.
- Omit `confidence` from newly appended `db.reviews` objects.

Do not read, migrate, delete, or rewrite existing `db.reviews` rows.

- [ ] **Step 4: Run server test and verify pass**

Run: `node --test learning-server.test.js`

Expected: PASS with latency, correctness, and scheduling preserved.

### Task 3: Align current documentation and guide

**Files:**
- Modify: `learning-cards.test.js:81-93`
- Modify: `README.md:300-325`
- Modify: `Hifz-learning-techniques.html:92-242`
- Modify: `.impeccable/surfaces/hifz-learning-techniques.md:18-20`

**Interfaces:**
- Consumes: Final client and server behavior from Tasks 1-2.
- Produces: Current README, owner guide, and guide brief describe behavior without confidence controls or metrics.

- [ ] **Step 1: Update guide regression test**

In `learning-cards.test.js`, remove `Confidence` from required guide needles. Add:

```js
assert.ok(!guide.includes('Confidence calibration'));
assert.ok(!guide.includes('High-confidence misses'));
```

Keep all other guide-content assertions.

- [ ] **Step 2: Run guide test and verify failure**

Run: `node --test learning-cards.test.js`

Expected: FAIL because guide still claims confidence collection and metrics.

- [ ] **Step 3: Remove stale current-feature claims**

In `README.md`:

- Remove optional confidence recording text.
- Remove confidence from new `db.reviews` field list.
- Change summary description to first-attempt recall and average retrieval time.

In `Hifz-learning-techniques.html`:

- Remove confidence from retrieval-step copy.
- Delete Confidence calibration table row.
- Remove confidence-overrides-correctness sentence.
- Remove confidence from `db.reviews` field list.
- Remove High-confidence misses and confidence calibration from metrics copy.

In `.impeccable/surfaces/hifz-learning-techniques.md`, change first-viewport copy to describe typed retrieval without confidence.

Do not edit historical files under `docs/superpowers/specs/` or `docs/superpowers/plans/` from earlier features.

- [ ] **Step 4: Run guide test and verify pass**

Run: `node --test learning-cards.test.js`

Expected: PASS.

### Task 4: Verify complete removal

**Files:**
- Verify: `app.js`, `styles.css`, `server.js`, `README.md`, `Hifz-learning-techniques.html`, `learning-client.test.js`, `learning-server.test.js`, `learning-cards.test.js`

**Interfaces:**
- Consumes: All completed tasks.
- Produces: Verification evidence for feature removal and preserved study behavior.

- [ ] **Step 1: Run focused feature tests**

Run: `node --test learning-client.test.js learning-server.test.js learning-cards.test.js`

Expected: PASS, zero failures.

- [ ] **Step 2: Run full root suite**

Run: `node --test`

Expected: PASS, zero failures.

- [ ] **Step 3: Run JavaScript syntax checks**

Run: `node --check app.js` and `node --check server.js`

Expected: both commands exit 0.

- [ ] **Step 4: Audit runtime references**

Run a case-insensitive regex search limited to `app.js`, `styles.css`, and `server.js` for `\b(confidence|study-confidence|High-confidence misses|Unsure|Some idea|Sure)\b`.

Expected: no runtime matches. Confidence wording may remain only in regression assertions proving absence and in historical design/research documents.

- [ ] **Step 5: Review changed-file diff**

Because workspace is not a Git repository, inspect exact changed sections in the eight files above. Confirm no grading, scheduling, answer-secrecy, latency, Arabic, or data-migration behavior changed beyond approved scope.
