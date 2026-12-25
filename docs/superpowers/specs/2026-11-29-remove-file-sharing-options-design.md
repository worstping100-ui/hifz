# Remove file-based sharing options — short design

## Intent
The user wants decks shared only through the app's account system: the Share dialog's one-use link and its email-to-account Send path both stay. File-based routes — exporting a deck or library and importing a file — should be gone. This is a follow-up to the earlier CSV/Anki export removal and uses the same approach: remove the options and their dead code, in every app copy.

## Goals
- Remove all visible file options: topbar **Backup** and **Import**, the mobile More dialog's Backup/Import, the deck page's **Export .deck**, the Edit details **Allow exporting** toggle, and the empty-library Import buttons.
- Remove the import dialog, hidden deck-file input, and drag-and-drop import overlay from the HTML.
- Remove the now-unused JS behind those controls: export/backup/pack/CSV/import helpers, import listeners, drag handlers, action cases, and auth-list entries.
- Reword the sharing notes that still promise export so English and Arabic describe only what remains.
- Apply to the live app and all app copies carrying those options.

## Non-goals / anti-goals
- Do not change share links, Copy, New link, Stop sharing, the email-to-account Send path, VIP onward sharing, or the server's share endpoints.
- Do not change the card-image file input — it is not a deck-file option.
- Do not change stored deck fields (`allowExport`, `shared`, `shareCode`) or migrate data; old fields may stay, unused.
- Do not change study flow, grading, demo mode, RTL, styling, or the number formats.
- Do not remove the Arabic UI translations wholesale; only stale export wording in visible notes is reworded.

## Constraints
- English keys, placeholders (`{n}`, `{x}`, `{btn}`), CSS classes, and routes that are still used stay as they are.
- The Share dialog's link path calls `POST /api/decks/:id/share` when opened; that call stays.
- `t()` falls back to the English key when no Arabic translation exists, so any reworded note needs a matching entry in each copy's dictionary.
- No git repo exists; changes are tracked in `.superpowers/sdd/` ledgers, not commits.

## Approaches
1. **Remove options plus dead code** — chosen. Matches the earlier CSV/Anki removal, leaves no reachable file path in the UI or JS, and keeps the server untouched.
2. Hide the buttons only — rejected: leaves import/export code reachable from stale handlers and keeps misleading notes in the source.

## Reworded notes
- Share dialog owner note: drop “or export the original”.
- Shared-deck note: drop “Only the deck owner can share or export this deck, so the export buttons are hidden here”; replace with the existing owner-only sharing sentence.
- Owned-deck note: drop the “only you can export it” clause and the “Export is turned off” note entirely.

## Verification
- Source assertion: no file-option controls, dialogs, or handlers remain in any app copy; share-link and email Send controls are still present; the HTML has no deck-file input or drop overlay.
- `node --check` on every changed `app.js`; `node --test demo-mode.test.js`; `impeccable detect --json`.
- Browser: desktop and 390px — deck page shows Share (and no Export), topbar has no Backup/Import, Share dialog still shows link row and email row.
