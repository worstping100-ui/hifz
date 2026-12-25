# Replace Arabic Due Word Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace every Arabic UI form of “due” with «للمراجعة» across all six app.js copies without changing keys, styling, data, or number formatting.

**Architecture:** The UI language lives in an English-key → Arabic-value dictionary inside each `app.js`. Replace only the Arabic values by exact English key, leaving all keys and placeholders untouched. Card content and backups contain unrelated Arabic words from the same root and are explicitly out of scope.

**Tech Stack:** Vanilla browser JavaScript, LF line endings, Node assert-based source check, in-app Chromium browser.

**Spec:** `docs/superpowers/specs/2026-11-29-replace-arabic-due-word-design.md`

## Global Constraints

- Change only Arabic UI strings; never rename keys, variables, CSS classes, database fields, or routes.
- Preserve placeholders `{n}`, `{x}`, `{btn}` and existing digit formatting exactly.
- Leave English source text untouched.
- Do not edit lesson/card content in `data/`, `data/backups/`, `decks/`, `exam-data/`, `isl-data/`, `tmp/`, or the `.merge-backup` copy.
- No git repo exists in this workspace; skip worktree, commit, and git-range steps.

## Review Focus

- Every old UI form is gone while lesson content stays — pinned by a UI-file sweep limited to six `app.js`, five `index.html`, `styles.css`, and `server.js`.
- The duplicated key `Nothing is due right now` is replaced in both places in each copy — pinned by an exact expected count of 2.
- Older copies that lack `Due first` / `Due now` are not broken by absent keys — pinned by tolerant replace logic plus the sweep.
- Longer text does not wrap or overflow the deck badge, home header, or 390px mobile Today badge — pinned by browser measurement.
- Translation placeholders and Western digits survive — pinned by exact expected Arabic literals.

---

### Task 1: Rewrite the Arabic dictionary values

**Files:**
- Modify: `app.js`, `publish/app.js`, `netlify-static-demo/app.js`, `puplish with out accounts/app.js`, `prev-live-2026-11-08/app.js`, `prev-live-2026-11-16/app.js`
- Test: `C:\Users\LONGO\AppData\Local\Temp\opencode\check-arabic-due.js` (throwaway, outside repo)

**Interfaces:**
- Consumes: exact English dictionary keys listed in the spec’s Approved wording table.
- Produces: each matching Arabic value replaced by the spec’s literal; no other bytes changed.

- [ ] **Step 1: Write the failing assertion**

Create `C:\Users\LONGO\AppData\Local\Temp\opencode\check-arabic-due.js`. It must:
  - Define the 15 `[englishKey, newArabicValue]` pairs from the spec as literals.
  - For each of the six `app.js` files, require every mapped key to appear as `"<key>": "<newArabicValue>"`; require `Nothing is due right now` to appear exactly twice and each other mapped key at least once when present.
  - Fail if any of those keys still has an old Arabic value containing `ستحق`.
  - Fail if any of the six `app.js`, five `index.html`, `styles.css`, or `server.js` files contains `/ستحق/` in UI text.

- [ ] **Step 2: Run it and verify it fails**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-arabic-due.js`
Expected: exits 1 and lists old Arabic values in all six copies.

- [ ] **Step 3: Apply the scripted value replacement**

Create and run `C:\Users\LONGO\AppData\Local\Temp\opencode\replace-arabic-due.js`. For each of the six `app.js` files and each mapping, replace every exact `"<key>": "<oldArabicValue>"` occurrence with `"<key>": "<newArabicValue>"`; tolerate keys absent from older copies. Write only changed files.

Old values to replace:
  - `"{n} due": "{n} مستحقة"` → `"{n} due": "{n} للمراجعة"`
  - `"Due {n}": "مستحقة: {n}"` → `"Due {n}": "للمراجعة: {n}"`
  - `"Study due ({n})": "ادرس المستحقة ({n})"` → `"Study due ({n})": "ادرس ما للمراجعة ({n})"`
  - `"Study due": "ادرس المستحقة"` → `"Study due": "ادرس ما للمراجعة"`
  - `"Due first": "المستحقة أولاً"` → `"Due first": "للمراجعة أولاً"`
  - `"· due only": "· المستحقة فقط"` → `"· due only": "· للمراجعة فقط"`
  - `"Missed cards are due again right away — {btn} brings them back until you get them right.": "البطاقات المخطوءة تستحق فوراً — {btn} يعيدها حتى تصيبها."` → `"...": "البطاقات المخطوءة تعود للمراجعة فوراً — {btn} يعيدها حتى تصيبها."`
  - `"due": "مستحقة"` → `"due": "للمراجعة"`
  - `"Nothing is due right now": "لا شيء مستحق الآن"` → `"Nothing is due right now": "لا شيء للمراجعة الآن"`
  - `"Nothing is due in {x} right now": "لا شيء مستحق في {x} الآن"` → `"Nothing is due in {x} right now": "لا شيء للمراجعة في {x} الآن"`
  - `"Decks with cards due": "حزم ببطاقات مستحقة"` → `"Decks with cards due": "حزم ببطاقات للمراجعة"`
  - `"Due now": "المستحق الآن"` → `"Due now": "للمراجعة الآن"`
  - `"Welcome back · Due today": "مرحباً بعودتك · مستحق اليوم"` → `"Welcome back · Due today": "مرحباً بعودتك · للمراجعة اليوم"`
  - `"DUE TODAY": "مستحق اليوم"` → `"DUE TODAY": "للمراجعة اليوم"`
  - `"Due today": "مستحق اليوم"` → `"Due today": "للمراجعة اليوم"`

- [ ] **Step 4: Run the assertion again**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-arabic-due.js`
Expected: exits 0 with all mapped values present and no old UI form left.

- [ ] **Step 5: Syntax and regression gates**

Run `node --check` on all six `app.js` copies, then `node --test demo-mode.test.js`, then `impeccable detect --json index.html app.js styles.css`.
Expected: syntax clean, 10/10 tests pass, `[]` from impeccable.

- [ ] **Step 6: Arabic browser and 390px layout check**

Reload `http://127.0.0.1:8123`, set `flashcards.v2` so `prefs.lang = 'ar'`, and reload. Confirm the deck badge reads `N للمراجعة`, the home header reads `مرحباً بعودتك · للمراجعة اليوم`, and no visible UI text contains `ستحق`. In a 390px iframe, open the Today sheet and confirm each `.mobile-today-row .row-due` stays on one line (`getClientRects().length === 1`) and does not overflow its row (`scrollWidth <= clientWidth`). Record any overflow rather than changing CSS.

- [ ] **Step 7: Produce the review list**

Print every changed file and line number with the new Arabic value from the six `app.js` copies so the user can review it. Leave lesson/card data untouched.
