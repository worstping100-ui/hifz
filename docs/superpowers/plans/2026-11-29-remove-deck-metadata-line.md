# Remove Deck Metadata Line Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the metadata line under the deck name on every deck page in all seven `app.js` copies.

**Architecture:** Delete the single `<div class="sub">` immediately after the deck `<h1>` in `viewDeck()`, plus locals used only by it (`countText` in root, `hardNow` in root and five static/prev copies). `.merge-backup` keeps `hardNow` because its study buttons use it. No CSS, server, data, Demo Mode, study-flow, RTL, or mobile-shell changes.

**Tech Stack:** Vanilla browser JavaScript, LF line endings, Node assert-based self-check, in-app Chromium browser.

**Spec:** `docs/superpowers/specs/2026-11-29-remove-deck-metadata-line-design.md`

## Global Constraints

- Keep the deck `<h1>`, description `.sub.deck-desc`, and `.changes-note`.
- Keep home/deck-list counts and study-dock counts unchanged.
- Keep `const n = deck.cards.length;` — used by panel/dock/picker logic.
- Keep `hardNow` in `.merge-backup` — its study buttons use it.
- No dependencies; no git repo exists in this workspace, so skip commit steps.

## Review Focus

- Deck header: title only, plus optional description/changes note — pinned by the source assertion and browser check.
- Dead locals: no orphan `countText`/`hardNow` declarations — pinned by per-file assertions.
- Other counts: home rows and study dock still render — pinned by preserving their source and a browser check.
- All seven copies: consistent removal — pinned by scanning every `app.js`.
- No JS error path from the splice — pinned by `node --check` on all seven copies.

---

### Task 1: Delete the deck metadata line

**Files:**
- Modify: `app.js`, `publish/app.js`, `netlify-static-demo/app.js`, `puplish with out accounts/app.js`, `prev-live-2026-11-08/app.js`, `prev-live-2026-11-16/app.js`, `.merge-backup/app.js`

**Interfaces:**
- Consumes: the metadata `<div class="sub">` after `<h1>${esc(deck.name)}</h1>` in `viewDeck()`.
- Produces: no metadata line in any copy; `n`, description markup, and changes note preserved.

- [ ] **Step 1: Write the failing assertion**

Create `C:\Users\LONGO\AppData\Local\Temp\opencode\check-deck-meta.js`. It must fail if any of the seven `app.js` files still matches `<h1>\$\{esc\(deck\.name\)\}</h1>\s*<div class="sub">`. It must fail if root `app.js` still contains `const countText = isGuest()`, or if root plus the five static/prev copies still contain `const hardNow = deck.cards.filter((c) => c.level === 'hard');`. It must also require every copy to retain `<h1>${esc(deck.name)}</h1>`, `class="sub deck-desc"`, and `changes-note`, and require `.merge-backup/app.js` to retain `const hardNow`.

- [ ] **Step 2: Run it and verify it fails**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-deck-meta.js`
Expected: exits 1 and lists the remaining metadata blocks.

- [ ] **Step 3: Apply the scripted removal**

Create `C:\Users\LONGO\AppData\Local\Temp\opencode\remove-deck-meta.js` and run it once from the project root. For all seven `app.js` files, delete the metadata `<div class="sub">` block immediately after the deck `<h1>`, leaving the `<h1>` line in place. In root `app.js`, delete the three-line `const countText = isGuest() && …` declaration. In root plus `publish/`, `netlify-static-demo/`, `puplish with out accounts/`, `prev-live-2026-11-08/`, and `prev-live-2026-11-16/`, delete the single `const hardNow = deck.cards.filter((c) => c.level === 'hard');` line. Do not touch `.merge-backup/app.js`’s `hardNow`.

- [ ] **Step 4: Run the assertion again**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-deck-meta.js`
Expected: exits 0 with all preservation checks passing.

- [ ] **Step 5: Syntax and regression gates**

Run `node --check` on all seven copies, then `node --test demo-mode.test.js`, then `impeccable detect --json index.html app.js styles.css`.
Expected: all syntax checks clean, 10/10 tests pass, `[]` from impeccable.

- [ ] **Step 6: Browser check**

Reload `http://127.0.0.1:8123`, open a deck at desktop width and again in a 390px frame. Confirm the deck header shows no count/lesson/subject/author/version line, the description and study picker are still present, and no new console errors appeared.
