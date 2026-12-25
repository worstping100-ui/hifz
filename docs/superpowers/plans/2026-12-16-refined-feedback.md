# Refined Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the universal press/ripple/chime layer with action-specific motion recipes and a calm sound palette.

**Architecture:** One delegated layer resolves each control to a recipe name. CSS owns each recipe's keyframes; `feedback.js` owns classification, timing, async outcomes and haptics; `sounds.js` owns the four warm sounds. No `app.js` edits.

**Tech Stack:** Plain JavaScript, CSS keyframes, Web Audio API, existing Node static servers.

**Spec:** `docs/superpowers/specs/2026-12-16-interactive-feedback-refined-design.md`

## Global Constraints

- Assets must stay identical in root, `publish/`, `puplish with out accounts/`, `netlify-static-demo/`.
- Load `feedback.css` after `styles.css`; load `sounds.js` then `feedback.js` before `app.js`.
- Master volume `0.32`; click pitch jitter `±0.03`.
- No ripple, no particles, no floating check, no zero-offset glow, no one-sided accent bar.
- No 0.9 press; compact press `.985`, large surfaces `.995` or border only.
- Reduced motion removes movement, keeps static state marks, sound and haptics.
- RTL is native; no physical left/right positioning.
- No git repo: skip commits, record verification commands in the SDD ledger.

## Review Focus

- Every action resolves to a recipe; no action silently falls back to `tap`.
- Trigger destroyed by re-render: sound/haptic still fire, no paint on a dead node.
- Reduced motion: save/error/toggle marks remain legible without movement.
- Rapid repeated clicks: recipe classes restart cleanly, no stuck state.
- 390px topbar: only sound/haptics controls, bottom nav stays four items.

---

### Task 1: Sound palette

**Files:**
- Modify: `sounds.js`
- Test: `feedback.test.js`

**Interfaces:**
- Produces: `FeedbackSounds.play(name)` for `tick`, `success`, `error`, `toggleOn`, `toggleOff`; `volume` defaults to `0.32`.

- [ ] **Step 1: Add failing assertions** for `volume: 0.32`, no `noise(`, no `sawtooth`, and all five sound names.
- [ ] **Step 2: Run `node feedback.test.js`**; expect failures on the old volume and old waveforms.
- [ ] **Step 3: Replace envelopes** with 440→330Hz tick, 523/784Hz success, 160→110Hz error, 620/470Hz toggles; compressor threshold `-22`, ratio `4`.
- [ ] **Step 4: Run `node --check sounds.js` and the test**; expect PASS.
- [ ] **Step 5: Verify in browser** that console prints `[feedback:sound] play tick|success|error|toggleOn|toggleOff`.

### Task 2: Recipe engine

**Files:**
- Modify: `feedback.js`
- Test: `feedback.test.js`

**Interfaces:**
- Produces: `recipeFor(src, el): string`; `runRecipe(el, recipe, kind)`; `successFx(el, recipe)`; `errorFx(el, recipe)`.
- Consumes: Task 1 sound names.

- [ ] **Step 1: Add failing coverage assertions** that every danger action maps to `delete`, every copy action to `copy`, every grade action to `grade`, and that `ripple|particle|float-check` are absent from the JS.
- [ ] **Step 2: Add the recipe tables** `ACTION_RECIPES`, `DANGER_ACTIONS`, `GRADE_ACTIONS`, `COPY_ACTIONS`, `NAV_SELECTOR`, and `recipeFor()`.
- [ ] **Step 3: Replace press logic** with one `.fx-run-<recipe>` class, `fx-run-ms` timeout cleanup, `data-fx` override and `data-fx="none"`.
- [ ] **Step 4: Replace outcome logic** with `successFx(el, recipe)` adding `.fx-done` only for `save`/`copy`, and `errorFx(el)` adding `.fx-error`.
- [ ] **Step 5: Keep fetch loading** with a 12px inline ring; settle concurrent writes once.
- [ ] **Step 6: Run syntax and tests**; expect PASS.

### Task 3: Motion CSS

**Files:**
- Modify: `feedback.css`
- Test: browser visual check

- [ ] **Step 1: Remove** `.fx-pressed`, `.fx-spring`, `.fx-ripple`, `.fx-particles`, `.fx-float-check`, `.fx-success`, `.fx-danger` and their keyframes.
- [ ] **Step 2: Add tokens** `--fx-fast: 90ms`, `--fx-base: 160ms`, `--fx-slow: 260ms`, press `.985`, nudge `2px`.
- [ ] **Step 3: Add recipe classes** `fx-run-tap|surface|expand|add|save|copy|share|delete|nav|toggle|grade|next|edit|clear|auth|reveal|lock|close|remove`, using transform/opacity/filter/border only.
- [ ] **Step 4: Add state marks** `.fx-done` (SVG check inserted by JS), `.fx-error` full red border + tint, no one-sided bar.
- [ ] **Step 5: Hover** border/background only; no element translation.
- [ ] **Step 6: Reduced motion** no transforms or keyframes; static marks stay.
- [ ] **Step 7: Inspect** the rendered press states at desktop and 390px.

### Task 4: Sync and verify

**Files:**
- Copy: `feedback.css`, `feedback.js`, `sounds.js` to three shipped copies.
- Modify: `feedback.test.js`, SDD ledger.

- [ ] **Step 1: Run** `node --check` on all three scripts and `node feedback.test.js`.
- [ ] **Step 2: Copy assets** to `publish`, `puplish with out accounts`, `netlify-static-demo`; compare SHA256.
- [ ] **Step 3: Reload live** `http://127.0.0.1:8123`; verify assets 200.
- [ ] **Step 4: Exercise** open, add, save, copy, delete, grade, toggle, nav, edit, clear, auth, reveal, lock at desktop and 390px.
- [ ] **Step 5: Probe reduced motion** and confirm no transform animations but static marks remain.
- [ ] **Step 6: Capture screenshots** of representative recipes and record console lines in the ledger.
