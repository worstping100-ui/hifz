# Remove deck-page metadata line — short design

## Intent
Remove the line directly under every deck name when a deck is opened. It currently shows card counts, lesson/folder count, hard count, subject, author, and version. The user wants only the deck title there.

## Goals
- Deck view header shows the deck name; the metadata `.sub` line is gone in all seven `app.js` copies.
- Deck description and “What’s new in vN” notes remain if present.
- Home/deck-list counts and study-dock counts remain unchanged.

## Non-goals / anti-goals
- No CSS-only hiding: the text should not remain in the DOM or accessibility tree.
- No change to server, data, Demo Mode projection/grading, study flow, RTL, mobile shell, or deck-list rows.
- Do not remove the description line or the changes note.

## Constraints
- `viewDeck()` builds the metadata line as a `<div class="sub">` immediately after `<h1>${esc(deck.name)}</h1>` in each `app.js` copy.
- In the live app, `countText` and `hardNow` are used only by that line inside `viewDeck()`, so they become dead and must be removed there. `countText` in the deck-list view is a different declaration and stays.
- In `.merge-backup`, `hardNow` and `missedNow` are used by study buttons, so they stay.

## Approaches considered
1. **Delete the markup plus dead locals** — chosen. Smallest complete change; no hidden DOM text.
2. Hide with CSS — rejected: leaves the text exposed to screen readers and keeps dead markup.

## Verification
- Source assertion: no deck-header metadata line in any of the seven `app.js` copies; description/changes-note markup preserved.
- `node --check` on all seven copies.
- `node --test demo-mode.test.js` 10/10 and `impeccable detect --json` clean.
- Browser: open a deck at desktop and 390px; only the title appears above the description (when present), no metadata line, no new console errors.
