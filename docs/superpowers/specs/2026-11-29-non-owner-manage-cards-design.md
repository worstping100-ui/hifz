# Non-owner Manage cards removal — short design

## Intent
Non-owners currently see a read-only `<details>` disclosure labelled “Manage cards” on a deck page. It cannot edit anything and duplicates the prompts already shown in the folder panels. Remove it.

## Goals
- Signed-in recipients of shared decks and guests see no “Manage cards” control or read-only card list.
- Owners keep the full manager, folder Manage buttons, and card edit controls exactly as today.

## Non-goals / anti-goals
- No server, API, data, grading, study, demo-projection, RTL, or mobile-shell changes.
- Do not relabel the panel; do not add a browse-only replacement.
- Do not weaken the existing server-side owner checks.

## Constraints
- `server.js` already projects `readOnly: true` for non-owners; `app.js` gates every real edit action on `canEdit()`/`isOwner()`, and `open-manage` already refuses non-owners.
- Only the read-only branch in `viewDeck()` (`app.js`) still exposes the label.

## Approaches considered
1. **Delete the non-owner branch and its unused `flatList` builder** — chosen. Smallest complete change, one function, no new abstraction.
2. Add a `canManage()` helper and gate on it — rejected: duplicates `isOwner`/`canEdit` and adds indirection without changing behavior.

## How it will be built
- In `viewDeck()`, replace the `editable ? owner panel : read-only details panel` expression with the owner panel only.
- Remove the `flatList` constant, which exists solely for the deleted branch.
- Leave the owner panel, folder panels, access notes, and every dispatcher guard untouched.

## Left to the builder
- Add a small static/behavior test that fails before the change and passes after: non-owner deck render contains no `Manage cards` disclosure.
- Re-run the existing Demo Mode tests and a browser check on a shared deck (or a guest deck, which is also non-owner) to confirm no regression.

## Verification
- Node syntax check on `app.js`.
- Existing `node --test demo-mode.test.js`.
- Browser: guest deck page has no `details.manage-cards` and no `Manage cards` summary; owner deck page still has the manager entry.
