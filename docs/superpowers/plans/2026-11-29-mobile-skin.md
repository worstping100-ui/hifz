# Mobile Skin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the supplied 390×844 mobile comp to the live Hifz app on phone widths without changing desktop, server, data, grading, guest locks, RTL, or study behavior.

**Architecture:** Keep one app and one stylesheet. Add a phone-only shell (`index.html` + `styles.css`) and small route/action hooks (`app.js`). Reuse existing view builders, streak data, star art, week rail, and deck rows; do not duplicate data or answers.

**Tech Stack:** Plain HTML, CSS, vanilla browser JavaScript, Node built-in tests, in-app Chromium browser.

**Spec:** `MOBILE-DESIGN.md`

## Global Constraints

- Phone breakpoint is exactly `max-width: 700px`; all new shell rules live inside that query.
- Desktop layout, server code, database, grading, scheduling, demo projection, and answer handling are unchanged.
- Guest Demo Mode stays fully enforced by the server; mobile-only code never requests or renders locked content.
- Use existing Hifz tokens and fonts; no dependencies and no hosted font stylesheet.
- Touch targets carrying an action are at least 44px; page uses `viewport-fit=cover` and safe-area padding.
- Arabic/RTL, keyboard focus, dialogs, and screen-reader semantics keep working.
- Real counts only; no sample numbers from the comp.
- No git repo exists in this workspace; skip commit steps.

## Review Focus

- Guest deep links and locked folders: mobile navigation must still open the existing lock sheet and never expose answers — pinned by existing `demo-mode.test.js` plus browser check of a locked folder in Task 5.
- 320px narrow screens: bottom nav must not overlap content or cause horizontal scroll — pinned by browser geometry assertion in Task 5.
- Arabic language: deck names and nav labels must stay readable in RTL — pinned by browser DOM/lang check in Task 5.
- Desktop: the mobile shell must be absent above 700px — pinned by browser visibility assertion in Task 5.
- Streak for guests: no server streak should be invented; show local demo days and sign-up path — pinned by source assertion in Task 1 and browser check in Task 5.

---

### Task 1: Mobile shell markup and static regression test

**Files:**
- Modify: `index.html` (after `<main id="app">`, before `<footer>`)
- Modify: `app.js` (`I18N_AR` shell keys near line 248)
- Test: `mobile-ui.test.js` (new)

**Interfaces:**
- Consumes: existing `data-action` dispatcher in `app.js`.
- Produces: `nav.mobile-nav` with buttons `data-action="mobile-today|mobile-decks|mobile-streak|mobile-more"`; `dialog#mobile-more-dialog` with existing action names; Arabic keys for `Today`, `Decks`, `Streak`, `More`.

- [ ] **Step 1: Write the failing static test**

Create `mobile-ui.test.js` using `node:test`, `node:assert/strict`, and `node:fs`. Assert that:
  - `index.html` contains `class="mobile-nav"`, all four `data-action="mobile-*"` values, and `id="mobile-more-dialog"`.
  - `app.js` contains `case 'mobile-today':`, `case 'mobile-decks':`, `case 'mobile-streak':`, and `case 'mobile-more':`.
  - `app.js` contains `route.name === 'streak'` and `function viewStreak`.
  - `styles.css` contains `@media (max-width: 700px)` and `.mobile-nav`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test mobile-ui.test.js`
Expected: FAIL because the shell does not exist yet.

- [ ] **Step 3: Add the markup and translation keys**

In `index.html`, add one `<nav class="mobile-nav" aria-label="Main">` with four `<button type="button">` controls. Each button has an inline decorative SVG, a visible label from the comp (`Today`, `Decks`, `Streak`, `More`), `data-i18n="<label>"`, and its `mobile-*` action. Add `dialog#mobile-more-dialog.mobile-more-sheet` containing a heading and buttons for `Settings`, `Backup`, `Import`, `Log in`, `Create account`, `Sign out`, and `Close`, each reusing existing actions (`settings`, `backup`, `import`, `sign-in`, `sign-up`, `sign-out`, `close-mobile-more`). Mark account-only buttons with `data-account-only` and sign-in buttons with `data-guest-only` so `updateAccountUI()` can hide them as it already does for other controls.

In `I18N_AR`, add translations: `Today`: `اليوم`, `Decks`: `الحزم`, `Streak`: `السلسلة`, `More`: `المزيد`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test mobile-ui.test.js`
Expected: PASS.

### Task 2: Route and navigation actions

**Files:**
- Modify: `app.js` (dispatcher near line 4641; `render()` near line 3441; `updateAccountUI()`)

**Interfaces:**
- Consumes: `nav.mobile-nav`, `dialog#mobile-more-dialog` from Task 1; existing `route`, `study`, `render()`, `openStreakDialog()`.
- Produces: `setMobileNavActive(name)` called by `render()`; route name `streak`; action `close-mobile-more`.

- [ ] **Step 1: Add the route branch**

In `render()`, add `else if (route.name === 'streak') app.innerHTML = viewStreak();` before the settings branch. Do not alter other branches.

- [ ] **Step 2: Add dispatcher cases**

In the `data-action` switch, add:
  - `mobile-today`: set `study = null`, `route = { name: 'decks', deckId: null }`, call `render()`.
  - `mobile-decks`: same route as Today but scroll the deck register into view by calling `document.querySelector('.home-decks-head, .demo-banner')?.scrollIntoView({ block: 'start' })` after `render()`.
  - `mobile-streak`: set `route = { name: 'streak', deckId: null }`, call `render()`.
  - `mobile-more`: call `mobileMoreDialog.showModal()`.
  - `close-mobile-more`: call `mobileMoreDialog.close()`.

- [ ] **Step 3: Keep the active tab and account state in sync**

Add `setMobileNavActive(name)` that toggles `aria-current="page"` and a `.on` class on the four nav buttons. Call it once at the end of `render()` with `route.name === 'streak' ? 'streak' : 'decks'`. Extend `updateAccountUI()` to toggle `hidden` on `[data-account-only]` and `[data-guest-only]` inside `#mobile-more-dialog` using the same signed-in/guest checks already used for `#account-btn`.

- [ ] **Step 4: Verify syntax and existing behavior**

Run: `node --check app.js && node --test mobile-ui.test.js demo-mode.test.js`
Expected: both test files pass; no syntax error.

### Task 3: Mobile Today and Streak views

**Files:**
- Modify: `app.js` (add `viewStreak()` next to `viewDecks()` around line 2159; adjust `viewDemo()` around line 2174; add `mobileTodayStrip()` helper)

**Interfaces:**
- Consumes: `userStreak()`, `streakStage()`, `nextStreakStage()`, `starStageSvg()`, `weekRailHtml()`, `demoState.days`, `dueCards()`, `t()`.
- Produces: `viewStreak()` returning a `<section class="view mobile-streak-view">`; `mobileTodayStrip()` returning a compact due list for the home screen.

- [ ] **Step 1: Add the streak view**

Implement `function viewStreak()` with the same data flow as the desktop `todaySheet`: stage/key, `stage.name`, `streak.count`, `stage.desc`, `weekRailHtml(streak, false)`, next stage, spare marks, and a `data-action="streak"` button labelled `View full roll`. For guests, replace the server streak with a copy showing `demoState.days.length` local study days and a `data-action="sign-up"` button labelled `Create account`; do not call `userStreak()` as if it had data.

- [ ] **Step 2: Add the Today due strip**

Implement `mobileTodayStrip()` to return only decks with `dueCards(d).length > 0`, capped at three rows, each a `data-action="open-deck"` row with the deck name and `● {n} due`. For guests, use the demo card list and `dueNow` exactly as `demoBanner()` does. If there are no due cards, return an empty string.

Insert the strip after `todaySheet` in `viewDecks()` and after `demoBanner()` in `viewDemo()`, wrapped in `<div class="mobile-today-strip">`. Do not change desktop markup content, only add this wrapper.

- [ ] **Step 3: Verify syntax**

Run: `node --check app.js`
Expected: no output.

### Task 4: Phone-only CSS skin

**Files:**
- Modify: `styles.css` (append a clearly named `mobile shell` block after the existing touch rules near line 1674)

**Interfaces:**
- Consumes: existing tokens, `.topbar`, `.brand`, `.streak-pill`, `.today-sheet`, `.deck-row`, `.demo-banner`, `.roll-rail`, `.star-art`, `.dialog`.
- Produces: phone-only classes `.mobile-nav`, `.mobile-more-sheet`, `.mobile-today-strip`, `.mobile-streak-view`.

- [ ] **Step 1: Add the shell rules inside `@media (max-width: 700px)`**

Set:
  - `.topbar` to 54px min-height, 20px side padding, `border-bottom: 1px solid var(--rule)`, no `topbar-actions`.
  - `.brand-ar` to 24px, `.brand-name` to 11px, `.brand-mark` to 20px, `.streak-pill` to 16px.
  - `.app` to 20px side padding and `padding-bottom: calc(96px + env(safe-area-inset-bottom))`.
  - `.footer` visually hidden with the existing `.sr-only` pattern (keeps screen-reader text).
  - `.mobile-nav` fixed bottom, full width, `display: grid` 4 columns, background `var(--bg)`, top hairline, `padding-bottom: env(safe-area-inset-bottom)`, min-height 84px, `z-index: 30`; buttons min-height 56px, icon 20px, label 11px; `.on` uses gold.
  - `.mobile-today-strip` as a ruled list with 44px rows, gold dot for due.
  - `.mobile-streak-view` with a large centered `.star-art` (120px), week rail, and stacked copy/actions.
  - `.demo-banner` as a single compact card; locked rows retain existing text and icons.
  - `.mobile-more-sheet` bottom-aligned sheet with full-width buttons and ≥44px targets.

Do not add any selectors outside the media query except the initial `.mobile-nav { display: none; }` and `.mobile-today-strip { display: none; }` defaults needed to keep phone-only markup off desktop.

- [ ] **Step 2: Check the stylesheet parses**

Run: `node --check styles.css`
Expected: no output (or note that Node cannot parse CSS; then rely on browser console in Task 5).

### Task 5: Browser verification and final tests

**Files:**
- Read only: `index.html`, `app.js`, `styles.css`, `MOBILE-DESIGN.md`

**Interfaces:**
- Consumes: running server at `http://127.0.0.1:8123`; browser tab from this session.
- Produces: verified guest + signed-in mobile states, or a short list of fixes applied.

- [ ] **Step 1: Open the live app at phone size**

Open `http://127.0.0.1:8123` in the browser tab. Set viewport to 390×844 if the browser tool supports it; otherwise inspect layout at the default tab size and use `evaluate()` to assert computed styles and geometry. Reload once.

- [ ] **Step 2: Assert shell and guest behavior**

Use `evaluate()` to assert:
  - `.mobile-nav` is visible with 4 buttons.
  - `document.documentElement.scrollWidth <= window.innerWidth + 1` at 390px and again after setting width to 320px.
  - Guest banner is present and its text includes `Guest demo`.
  - Clicking a locked deck row keeps the app on the deck page and opens `#demo-dialog`, not study.
  - Clicking `Streak` shows `.mobile-streak-view` with local demo days and a `Create account` action.
  - If an account is available, sign in and repeat the shell/due/deck assertions. If no credentials exist, report the signed-in browser pass as not run rather than creating test data in the live database.

- [ ] **Step 3: Assert desktop is unchanged**

Set viewport to 1280×800 and assert `getComputedStyle(document.querySelector('.mobile-nav')).display === 'none'` and `.topbar-actions` is visible. Restore 390px.

- [ ] **Step 4: Assert RTL and console health**

Set `localStorage['flashcards.v2']` language to Arabic through the app’s language action (or evaluate the existing preference shape) and reload. Assert `html[dir="rtl"]` and that Arabic deck names render with `.row-name-ar`. Read browser console errors and assert none.

- [ ] **Step 5: Run all tests**

Run: `node --test demo-mode.test.js mobile-ui.test.js`
Expected: all tests pass. Then reload the app once more and leave the browser on the mobile Today view.

- [ ] **Step 6: Design detector**

Run: `& 'C:\Users\LONGO\Documents\Default Project\.opencode\skills\impeccable\scripts\impeccable.cmd' detect --json index.html app.js styles.css`
Expected: no mechanical findings on shipped files; fix only reported findings, then rerun once.
