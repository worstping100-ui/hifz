# Non-owner Manage cards removal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the read-only “Manage cards” disclosure from deck pages for anyone who does not own the deck.

**Architecture:** Edit only `viewDeck()` in `app.js`. The owner branch stays exactly as-is; the non-owner branch and its now-dead `flatList` builder are deleted. No server, data, router, or CSS changes.

**Tech Stack:** Vanilla browser JavaScript, Node syntax check, in-app Chromium browser.

**Spec:** `docs/superpowers/specs/2026-11-29-non-owner-manage-cards-design.md`

## Global Constraints

- Non-owner means the server projection has `readOnly: true`; guests are also non-owners.
- Keep every existing owner control: manager entry, folder Manage buttons, add/edit/delete card, edit details.
- Keep all dispatcher guards and server owner checks untouched.
- No dependencies, no server/data/study/RTL/mobile-shell changes.
- No git repo exists in this workspace; skip commit steps.

## Review Focus

- Guest deck page: no `details.manage-cards` and no “Manage cards” text — pinned by Task 1 browser assertion.
- Shared-deck recipient: same absence — pinned by the same guest assertion, which is the same `readOnly` path the server sends.
- Owner deck page: manager entry still present — pinned by Task 1 owner-path assertion if an account is available; otherwise report not run.
- Empty non-owner deck: no empty-state panel left behind — pinned by the source check that `flatList` is gone.
- `open-manage` deep action: still refused for non-owners — unchanged code, re-pinned by `demo-mode.test.js`.

---

### Task 1: Delete the non-owner panel

**Files:**
- Modify: `app.js` (`viewDeck()` near lines 2470 and 2667-2684)

**Interfaces:**
- Consumes: `canEdit(deck)`, `deck.cards`, `row` builder inside `viewDeck()`.
- Produces: `manage` markup in `viewDeck()` for owners only; no `flatList` identifier remains.

- [ ] **Step 1: Write the failing browser assertion**

In the live app tab, evaluate this against a guest deck page (open the first deck):

```js
const d = document.querySelector('.deck-view');
({ hasPanel: !!d?.querySelector('details.manage-cards'),
   hasLabel: /Manage cards/.test(d?.innerText || ''),
   hasFlatList: !!d?.querySelector('.card-list') })
```

Expected RED: `hasPanel === true`, `hasLabel === true`, at least one `.card-list`.

- [ ] **Step 2: Run the assertion to verify it fails**

Run the evaluation above.
Expected: FAIL on `hasPanel` / `hasLabel`.

- [ ] **Step 3: Delete the branch and its dead builder**

In `viewDeck()`, remove the `flatList` constant (used only by the deleted branch). Replace the `const manage = editable ? <owner panel> : <read-only details panel>` expression with the owner panel alone. Leave the owner markup byte-for-byte the same.

- [ ] **Step 4: Run the assertion again**

Re-open a guest deck page and run the Step 1 evaluation.
Expected: `hasPanel === false`, `hasLabel === false`, `.card-list` count unchanged for folder panels.

- [ ] **Step 5: Verify owner path and regressions**

Run: `node --check app.js && node --test demo-mode.test.js`
Expected: no syntax error; 10/10 tests pass.
If an account is available, open an owned deck and assert the manager entry (`[data-action="open-manage"]`) is still present. If not, report that browser pass as not run.
