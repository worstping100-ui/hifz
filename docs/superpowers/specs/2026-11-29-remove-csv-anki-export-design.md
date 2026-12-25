# Remove CSV and Anki export options — short design

## Intent
Owners currently see three export buttons on a deck: `.deck`, **CSV**, and **Anki**. Remove the CSV and Anki options everywhere in the workspace, including archived/static copies, and remove the code and documentation that exist only to support them.

## Goals
- No UI affordance labelled CSV or Anki export in any shipped copy.
- No `export-csv` / `export-anki` actions, dispatcher cases, auth entries, or export-only helper functions left in any `app.js`.
- No help text, translation string, or README/vault doc still promising a CSV or Anki **export**.
- `.deck` export, personal backup, and CSV/TSV **import** stay exactly as they are.

## Non-goals / anti-goals
- No change to server, data, grading, Demo Mode, study flow, RTL, mobile shell, or CSS.
- No removal of `parseCsv()` / `csvToPack()` — they power CSV/TSV import.
- No removal of `LETTERS` — study UI uses it for choice keys.
- No creation of replacement export formats.

## Scope
- `app.js`: root plus `publish/`, `netlify-static-demo/`, `puplish with out accounts/`, `prev-live-2026-11-08/`, `prev-live-2026-11-16/`, `.merge-backup/`.
- `index.html`: root plus `publish/`, `netlify-static-demo/`, `puplish with out accounts/`, `prev-live-2026-11-08/` (the other two copies have no `index.html`).
- Docs: root `README.md`, `.merge-backup/README.md`, `publish/README.md`, `puplish with out accounts/README.md`, `deploy/README.md`, `publish/deploy/README.md`, `puplish with out accounts/deploy/README.md`, and the `Hifz-Vault` feature/user-story/import docs that describe these exports.

## Approaches considered
1. **Remove options plus dead code and stale docs** — chosen. One scripted pass over the known files, then per-copy syntax checks and a workspace-wide absence assertion.
2. Hide buttons only — rejected: leaves unreachable exporters and false documentation.

## How it will be built
- Delete the two `actions.push(...)` lines that render the CSV/Anki buttons.
- Remove `'export-csv', 'export-anki'` from `NEEDS_AUTH` and delete their two dispatcher cases.
- Delete the CSV/Anki export section between the `CSV export` header and the `Read a delimited table back in` comment, keeping only `const LETTERS = 'ABCDEFGH';`.
- Remove the now-unused translation entries for button titles and toasts; change the “Allow export” hint to mention only `.deck` in both `app.js` dictionaries and `index.html`.
- Update docs to describe `.deck` export and CSV/TSV import only.

## Verification
- RED first: workspace-wide grep assertion finds the old actions/docs; GREEN after: zero matches for `export-csv|export-anki|deckToCsv|deckToAnki|CSV and Anki buttons|Anki export is a tab-separated`.
- `node --check` on all seven `app.js` copies.
- Browser check on the live app: deck view still renders `.deck` export path for owners (source-asserted if no account is available), no new console errors, Demo Mode tests still 10/10.
