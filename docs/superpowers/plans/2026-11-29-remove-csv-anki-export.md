# Remove CSV and Anki Export Options Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove CSV and Anki export options, their dead code, and their stale documentation from every copy in the workspace.

**Architecture:** One scripted pass over the seven `app.js` copies, five `index.html` copies, and nine documentation files. The `.deck` export, personal backup, `LETTERS` choice keys, and `parseCsv()`/`csvToPack()` import path are explicitly preserved. No server, data, CSS, Demo Mode, RTL, or mobile-shell changes.

**Tech Stack:** Vanilla browser JavaScript, LF line endings, Node assert-based self-check, in-app Chromium browser.

**Spec:** `docs/superpowers/specs/2026-11-29-remove-csv-anki-export-design.md`

## Global Constraints

- Keep `.deck` export, personal backup, and CSV/TSV import unchanged.
- Keep `const LETTERS = 'ABCDEFGH';` — study UI uses it.
- Keep `parseCsv()` and `csvToPack()` — import uses them.
- No dependencies, no server/data/study/RTL/mobile changes.
- No git repo exists in this workspace; skip commit steps.

## Review Focus

- Owner deck view: no CSV or Anki buttons, `.deck` export still rendered — pinned by the source absence assertion plus a live-app browser check.
- Archived/static copies: no `export-csv`/`export-anki` action remains — pinned by scanning all seven `app.js` files.
- Import: `csvToPack()`/`parseCsv()` still present and `node --check` clean — pinned by an explicit preservation assertion and syntax checks.
- Help text: no UI or translation still says “CSV and Anki buttons” — pinned by scanning all `app.js`/`index.html`/docs.
- Docs: no export claims remain, but CSV/TSV import docs stay — pinned by the absence assertion and a targeted preservation check.

---

### Task 1: Remove the options and their dead code everywhere

**Files:**
- Modify: `app.js`, `publish/app.js`, `netlify-static-demo/app.js`, `puplish with out accounts/app.js`, `prev-live-2026-11-08/app.js`, `prev-live-2026-11-16/app.js`, `.merge-backup/app.js`
- Modify: `index.html`, `publish/index.html`, `netlify-static-demo/index.html`, `puplish with out accounts/index.html`, `prev-live-2026-11-08/index.html`
- Modify: `README.md`, `.merge-backup/README.md`, `publish/README.md`, `puplish with out accounts/README.md`, `deploy/README.md`, `publish/deploy/README.md`, `puplish with out accounts/deploy/README.md`, `Hifz-Vault/01-Product/Features.md`, `Hifz-Vault/01-Product/User-Stories.md`

**Interfaces:**
- Consumes: existing button markup, `NEEDS_AUTH`, dispatcher cases, the CSV export section, translation dictionary, export hint, and README/vault prose.
- Produces: no `export-csv`/`export-anki` identifiers; `LETTERS`, `parseCsv()`, `csvToPack()`, `exportDeck()`, and `exportBackup()` unchanged.

- [ ] **Step 1: Write the failing assertion**

Create `C:\Users\LONGO\AppData\Local\Temp\opencode\check-csv-anki.js`. It reads the file lists above and fails if any `app.js` contains `export-csv|export-anki|deckToCsv|deckToAnki|cardFrontText|cardBackText|ankiField|csvField|A plain CSV that opens|tab-separated file Anki`, or if any checked file contains `\bCSV\s+(?:and|or)\s+Anki\b`, `\bCSV,\s*Anki\b`, `\bAnki\s+buttons\b`, or `\bAnki\s+export\b`. It also fails unless each `app.js` still contains `const LETTERS = 'ABCDEFGH';`, `function parseCsv(`, `function csvToPack(`, `function exportDeck(`, and `function exportBackup(`.

- [ ] **Step 2: Run it and verify it fails**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-csv-anki.js`
Expected: exits 1 and prints the remaining matches.

- [ ] **Step 3: Apply the scripted removal**

Create `C:\Users\LONGO\AppData\Local\Temp\opencode\remove-csv-anki.js` and run it once from the project root. For every `app.js` it must:
  - delete the single-line `actions.push(...)` entries whose `data-action` is `export-csv` or `export-anki`;
  - replace `'export-deck', 'export-csv', 'export-anki', 'import'` with `'export-deck', 'import'` in `NEEDS_AUTH`;
  - delete the `case 'export-csv':` block through the end of the `case 'export-anki':` block;
  - replace the whole `/* -------------------------------------------------------------- CSV export */` … `Anki export (.txt)` section up to the `/** Read a delimited table back in` comment with only `  const LETTERS = 'ABCDEFGH';` plus a blank line;
  - delete the four obsolete translation entries (two button titles, two toasts) where present;
  - replace the export-hint translation key/value with `Shows the .deck button for this deck. Recipients never get export controls.` and its Arabic equivalent `يعرض زر .deck لهذه الحزمة. المستلمون لا يحصلون أبداً على أدوات التصدير.`.

For every `index.html`, replace the export-hint span with the same new English key and `<strong>.deck</strong>`-only body.

For the docs, replace the CSV/Anki export sentences with `.deck`-only wording, replace the `### CSV and Anki` section with a `### CSV and TSV import` section that keeps the import bullet, and update the two vault feature/story lines to name only `.deck.json` and backup exports.

- [ ] **Step 4: Run the assertion again**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-csv-anki.js`
Expected: exits 0 with no forbidden matches and all preservation checks passing.

- [ ] **Step 5: Syntax and regression gates**

Run: `node --check` on all seven `app.js` copies, then `node --test demo-mode.test.js`, then `impeccable detect --json index.html app.js styles.css`.
Expected: all syntax checks clean, 10/10 tests pass, `[]` from impeccable.

- [ ] **Step 6: Live-app browser check**

Reload `http://127.0.0.1:8123`, open a deck page, and confirm no `CSV`/`Anki` button text remains and no new console errors appear. If no signed-in owner is available, report the owner-button visual check as not run and rely on the source assertion.
