# Remove File Sharing Options Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended) or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove every file-based export/import option from the Hifz UI and its dead JS, while leaving share links, email-to-account sharing, and the server untouched.

**Architecture:** The file options are plain HTML controls plus a self-contained block of client-side JS; there is no server route to change. Edit the five `index.html` files and seven `app.js` files with exact-match scripts so no other bytes move. `t()` falls back to the English key, so any reworded note must update both its English key and its Arabic value in the six dictionary copies; the seventh (`.merge-backup/app.js`) uses plain strings.

**Tech Stack:** Vanilla browser JS and HTML, LF line endings, Node assert-based source checks, in-app Chromium browser.

**Spec:** `docs/superpowers/specs/2026-11-29-remove-file-sharing-options-design.md`

## Global Constraints

- Keep share links (`Copy`, `New link`, `?share=` claim), email-to-account `Send`, `Stop sharing`, VIP, and all `/api/share*` and `/api/decks/:id/share*` server routes.
- Remove only file options: Backup, Import, Export .deck, the allow-export toggle, the import dialog, the deck-file input, and the drag-and-drop overlay.
- Keep the card-image file input (`#card-img-file`) and its handler.
- Do not rename keys that are still used, change CSS, change data fields, or touch the server.
- Preserve placeholders `{n}`, `{x}`, `{btn}` and existing number formats.
- No git repo exists; skip worktree, commit, and git-range steps. Use `.superpowers/sdd/` ledger instead.

## Review Focus

- Share link flow survives: pinned by checking `id="share-link"`, `copy-share`, `new-share`, `share-email`, `claimPendingShare` in every copy.
- The hidden deck-file input and drop overlay are gone, but the card-image input stays: pinned by exact marker checks.
- No stale “export” wording is visible in English or Arabic: pinned by exact old-string absence and new-string presence.
- Old decks with `allowExport: false` still render: pinned by removing its note branch rather than the data check elsewhere.
- All copies stay syntactically valid: pinned by `node --check` on all seven `app.js`.

---

### Task 1: Remove file-option controls and reword notes in HTML

**Files:**
- Modify: `index.html`, `publish/index.html`, `netlify-static-demo/index.html`, `puplish with out accounts/index.html`, `prev-live-2026-11-08/index.html`
- Test: `C:\Users\LONGO\AppData\Local\Temp\opencode\check-file-options-html.js` (throwaway, outside repo)

**Interfaces:**
- Consumes: exact English keys and `data-action` values in the five HTML files.
- Produces: HTML with no file-option controls; the reworded share note key `Each link works once, for the first account that claims it. Send one link to one student; if they pass it on after claiming, the next account is refused. Use New link to make a separate link for another student. Students get a read-only copy without answers, and only you can share the original.`

- [ ] **Step 1: Write the failing assertion**

Create `check-file-options-html.js`. For each of the five HTML files, fail if the text contains any of: `data-action="backup"`, `data-action="import"`, `id="import-dialog"`, `id="import-file"`, `id="drop-overlay"`, `id="deck-allow-export"`, `Allow exporting this deck`, `Shows the .deck button for this deck`, or `share or export the original`. Fail if it lacks `id="share-link"`, `data-action="copy-share"`, `data-action="new-share"`, `id="share-email"`, or `data-action="share-email"`. Require the reworded share note key above.

- [ ] **Step 2: Run it and verify it fails**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-file-options-html.js`
Expected: exits 1, listing old controls in all five files.

- [ ] **Step 3: Apply the HTML edit script**

Create and run `C:\Users\LONGO\AppData\Local\Temp\opencode\replace-file-options-html.js`. For each file:
  - Delete the topbar `<button … data-action="backup" …>` and `<button … data-action="import" …>` lines.
  - Delete the mobile More dialog's two `<button … data-account-only … data-action="backup"/"import" …>` lines.
  - Delete the entire deck-details export toggle block beginning `<!--` or `<label class="check deck-export-toggle">` and ending at its closing `</label>`; do not remove the surrounding dialog.
  - Delete the `<!-- import preview … -->` block from its comment through `</dialog>` for `id="import-dialog"`.
  - Delete `<input type="file" id="import-file" …>` and the whole `<div id="drop-overlay" …>` block.
  - In the share-note element, replace the old key and its inner text with the reworded key from Interfaces.
Write only changed files.

- [ ] **Step 4: Run the assertion again**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-file-options-html.js`
Expected: exits 0.

---

### Task 2: Remove file-option controls and dead code in JS

**Files:**
- Modify: `app.js`, `publish/app.js`, `netlify-static-demo/app.js`, `puplish with out accounts/app.js`, `prev-live-2026-11-08/app.js`, `prev-live-2026-11-16/app.js`, `.merge-backup/app.js`
- Test: `C:\Users\LONGO\AppData\Local\Temp\opencode\check-file-options-js.js` (throwaway, outside repo)

**Interfaces:**
- Consumes: exact function/action names from the seven `app.js` files.
- Produces: no file-option code paths; share-link and email sharing still wired.

- [ ] **Step 1: Write the failing assertion**

Create `check-file-options-js.js`. For each of the seven files, fail if the text contains any of: `data-action="export-deck"`, `data-action="backup"`, `data-action="import"`, `deck-allow-export`, `importDialog`, `dropOverlay`, `exportDeck(`, `exportBackup(`, `runImport(`, `handleFile(`, `deckToPack(`, `csvToPack(`, `parseCsv(`, `readPacks(`, `packPreviewHtml(`, `openImportPreview(`, `findExisting(`, `pendingImport`, `canExport`, `exportBlocked`, `DECK_FORMAT`, `slugify(`, `download(`, `'export-deck'`, `'backup'`, `'import'`, `'confirm-import'`, `'replace-import'`, `'close-import-dialog'`, `share or export the original`, `share or export this deck`, `only you can export it`, `Export is turned off for this deck`. Fail if it lacks `data-action="share"`, `data-action="share-email"`, `data-action="new-share"`, `shareByEmail`, `copyShareLink`, or `claimPendingShare`. For the six dictionary copies, require the new share-note key and its Arabic value `…- وأنت وحدك تستطيع مشاركة الأصل.` and require `"Only the deck creator can share it": "مالك الحزمة وحده يستطيع مشاركتها"`.

- [ ] **Step 2: Run it and verify it fails**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-file-options-js.js`
Expected: exits 1, listing the old markers in every copy.

- [ ] **Step 3: Apply the JS edit script**

Create and run `C:\Users\LONGO\AppData\Local\Temp\opencode\replace-file-options-js.js`. For each file:
  - Remove the deck-page `Export .deck` button block and the empty-library `Import` buttons.
  - Remove the `canExport` / `exportBlocked` definitions and the `allowExport` read/write lines in the deck-dialog handlers; keep every other deck field.
  - Remove export/backup/import helper functions and listeners: `download`, `slugify`, `exportBlocked`, `exportDeck`, `parseCsv`, `csvToPack`, `exportBackup`, `packPreviewHtml`, `openImportPreview`, `runImport`, `handleFile`, the `#import-file` change listener, and the whole drag-and-drop block through the Escape handler. Keep the `#card-img-file` listener untouched.
  - Remove `DECK_FORMAT`, `DECK_FORMAT_VERSION`, and `pendingImport` declarations.
  - Remove the file-option cases from the action switch and from `NEEDS_AUTH` / `GUEST_OK`; keep `share`, `new-share`, `stop-sharing`, `share-email`, `copy-share`, and `close-share`.
  - Rewrite access notes: replace `t('Only the deck owner can share or export this deck, so the export buttons are hidden here.')` with `t('Only the deck creator can share it')` (plain `Only the deck owner can share this deck.` in `.merge-backup/app.js`); delete the `allowExport === false` note block; drop the `, and only you can export it.` clause and end the note with `.`.
  - In the dictionary copies, replace the share-note key/value with the reworded pair from Task 1.
Write only changed files.

- [ ] **Step 4: Run the assertion again**

Run: `node C:\Users\LONGO\AppData\Local\Temp\opencode\check-file-options-js.js`
Expected: exits 0.

- [ ] **Step 5: Syntax and regression gates**

Run `node --check` on all seven `app.js`, then `node --test demo-mode.test.js`, then `npx impeccable detect --json index.html app.js styles.css`.
Expected: no syntax errors, 10/10 tests pass, `[]` from impeccable.

---

### Task 3: Browser check and change report

**Files:**
- Read: `http://127.0.0.1:8123`, `index.html`, `app.js`, all copies.

**Interfaces:**
- Consumes: the edited live app.
- Produces: measured checks and the final changed-file/line list.

- [ ] **Step 1: Desktop and 390px check**

Reload `http://127.0.0.1:8123`. Confirm the topbar has no Backup/Import and the deck page has Share but no Export .deck or allow-export toggle. Open Share: both the link row and the email row are present. In a 390px iframe, repeat and confirm no wrapping or horizontal overflow. Restore the browser language and remove the iframe after checking.

- [ ] **Step 2: Produce the review list**

Print every changed file and line number from the five HTML and seven JS files so the user can review the diff. Leave lesson/card data and the server untouched.
