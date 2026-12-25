# Library Command Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved Library Command layout with a slim desktop sidebar, four direct mobile tabs, a deck-first desktop workspace, and appearance-first settings.

**Architecture:** Reuse the existing routes, actions, deck data, streak markup, and theme controls. Restructure the signed-in home into a library grid, extend the current shell with a desktop icon rail, and replace the mobile More sheet with direct Settings and account access. Add one dependency-free static UI test plus real-browser responsive checks.

**Tech Stack:** Plain HTML, CSS, JavaScript, Node 20+ built-in test runner, existing Impeccable browser capture tools.

**Spec:** `docs/superpowers/specs/2026-12-15-library-command-design.md`

## Global Constraints

- Modify only root `index.html`, `app.js`, `styles.css`, and `ui-layout.test.js`.
- No dependencies, API changes, database changes, grading changes, scheduling changes, sharing changes, or deck-format changes.
- Preserve English/Arabic copy, RTL behavior, Starlight/Dawn/Night themes, guest access, account access, keyboard navigation, and visible focus.
- Do not add the mockup's Import button; no current root-app import handler exists.
- The workspace is not a git repository: do not initialize git or create commits as part of this work.

## Review Focus

- Signed-out and guest users must retain sign-in/sign-up access after More disappears; Task 1 static checks and Task 4 browser checks cover this.
- Today and Decks share the decks route, so their selected tab must not become ambiguous; Task 1 pins explicit `homeTab` state transitions.
- Arabic must mirror alignment without moving the fixed navigation over content; Task 2 CSS uses logical properties and Task 4 checks RTL at desktop and phone widths.
- Empty libraries and zero-due accounts must keep a useful, disabled or empty next-session state; Task 2 tests the existing zero-due branch and Task 4 inspects it.
- Study and deck-dock states must not be obscured by bottom navigation; Task 4 checks 320px and 390px widths as well as desktop.

---

### Task 1: Responsive navigation shell

**Files:**
- Modify: `index.html:17-71`
- Modify: `app.js:1197-1227,3381-3400,4468-4621`
- Modify: `styles.css:224-337,2532-2677`
- Test: `ui-layout.test.js`

**Interfaces:**
- Consumes: existing `route`, `render()`, `settings`, `mobile-today`, `mobile-decks`, and `mobile-streak` actions.
- Produces: `homeTab` with values `today` or `decks`; `setNavActive(name)` accepting `today`, `decks`, `streak`, or `settings`; `.desktop-nav` and four direct `.mobile-nav` buttons.

- [ ] **Step 1: Write the failing static UI test**

Create `ui-layout.test.js` using `node:test`, `node:assert/strict`, and `node:fs`. Assert:
- `.desktop-nav` contains Today, Decks, Streak, and Settings actions with accessible names.
- The fourth mobile tab is `data-action="settings"`; no `mobile-more` tab remains.
- `app.js` defines `homeTab`, assigns it in Today/Decks actions, and maps Settings to `setNavActive('settings')`.
- The obsolete More dialog and `mobile-more` action are removed.

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test ui-layout.test.js`
Expected: FAIL because the desktop rail, direct Settings tab, and `homeTab` do not exist.

- [ ] **Step 3: Implement the shell**

In `index.html`, add the slim desktop icon navigation using existing SVG star/home/decks/settings shapes. Replace mobile More with Settings. Remove the More dialog. Keep account and settings controls labelled with existing i18n attributes.
In `app.js`, add `homeTab = 'today'`; set it in Today/Decks actions; rename `setMobileNavActive` to `setNavActive`; update both navigations and route mapping. Remove obsolete More-dialog references and actions.
In `styles.css`, use a fixed logical-start 72px rail above 700px and retain the current top bar and fixed four-tab bar at 700px and below. Keep 44px minimum targets and visible focus.

- [ ] **Step 4: Run focused checks**

Run: `node --test ui-layout.test.js`
Expected: PASS.
Run: `node --check app.js`
Expected: exit 0.

### Task 2: Deck-first library workspace

**Files:**
- Modify: `app.js:1951-2063,2147-2178`
- Modify: `styles.css:395-460,1678-1816,2537-2677`
- Test: `ui-layout.test.js`

**Interfaces:**
- Consumes: `dueCards(deck)`, `totalCards()`, `userStreak()`, existing `todaySheet`, deck rows, and `homeTab` from Task 1.
- Produces: `.library-head`, `.library-summary`, `.library-workspace`, `.library-main`, and `.next-session` on the signed-in home.

- [ ] **Step 1: Add failing structure and zero-due assertions**

Extend `ui-layout.test.js` to assert that `viewDecks()` emits the five classes above, calculates decks with due work from `dueCards`, keeps the existing zero-due `Nothing is due right now` branch, and disables `study-all-due` at zero due. Assert no new `data-action="import"` control is introduced.

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test ui-layout.test.js`
Expected: FAIL on the missing library workspace structure.

- [ ] **Step 3: Implement the library composition**

In `viewDecks()`, add a visible Your library heading with real deck/card counts and the existing New deck action. Add the summary strip for due cards, decks needing review, and streak days, with Arabic translations. Place the ruled deck register in `.library-main` and the existing due/streak content in `.next-session`.
Keep all deck-row actions and counts unchanged. Style the desktop grid as `minmax(0, 1fr)` plus a 260–300px study panel. Stack the study panel before the deck register on phone, retain the existing mobile due list, and use logical margins/borders for RTL. Preserve the existing guest and locked views rather than forcing them into the signed-in panel.

- [ ] **Step 4: Run focused checks**

Run: `node --test ui-layout.test.js`
Expected: PASS.
Run: `node --check app.js`
Expected: exit 0.

### Task 3: Appearance-first settings and account access

**Files:**
- Modify: `app.js:3345-3379`
- Modify: `styles.css:1927-1950,2537-2677`
- Test: `ui-layout.test.js`

**Interfaces:**
- Consumes: existing `THEMES`, `state.prefs.theme`, `lang()`, `session.user`, `session.online`, `set-theme`, `set-lang`, `sign-in`, `sign-up`, and `sign-out` actions.
- Produces: `.theme-choice` radio buttons with theme swatches and an account section below Appearance and Language.

- [ ] **Step 1: Add failing settings assertions**

Extend `ui-layout.test.js` to assert that theme controls use `.theme-choice`, include all `gold`, `light`, and `midnight` values, retain `role="radio"` and `aria-checked`, and provide account actions without changing the existing language actions.

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test ui-layout.test.js`
Expected: FAIL because `.theme-choice` and settings account access do not exist.

- [ ] **Step 3: Implement settings**

Render Appearance first with three selectable theme rows, small visual swatches, a consistent SVG selected mark, and the existing theme values/actions. Render Language second with the existing English/Arabic behavior. Add Account last: signed-in email plus Sign out, or the existing Sign in/Create account actions for visitors; show the existing offline state when appropriate. Do not add new preferences.

- [ ] **Step 4: Run focused checks**

Run: `node --test ui-layout.test.js`
Expected: PASS.
Run: `node --check app.js`
Expected: exit 0.

### Task 4: Full verification and visual inspection

**Files:**
- Verify: `index.html`, `app.js`, `styles.css`, `ui-layout.test.js`
- Capture: `.impeccable/review/desktop.png` and `.impeccable/review/mobile.png`

**Interfaces:**
- Consumes: all prior tasks.

- [ ] **Step 1: Run all automated checks**

Run: `node --check app.js`
Run: `node --test ui-layout.test.js demo-mode.test.js xss.test.js`
Expected: exit 0 with zero failed tests.

- [ ] **Step 2: Inspect live states**

Start the root server with an isolated temporary `DATA_DIR`. In the browser check guest, signed-in starter/empty states, deck view, study view, Settings, every theme, English and Arabic. Check 1440×900, 768×1024, 390×844, and 320px for overflow, covered controls, active tabs, visible focus, and working sign-in/sign-up/theme/language actions.

- [ ] **Step 3: Capture and review**

Use the Impeccable capture tooling for desktop and mobile screenshots. Open both PNGs and compare them with `.impeccable/mocks/decision/library-command.html`: deck library leads, next session remains visible on desktop, four mobile tabs remain reachable, and Appearance leads Settings. Fix material mismatches and repeat the affected checks once.

- [ ] **Step 4: Report the result**

List changed files, automated test totals, inspected viewports/states, screenshot paths, and any remaining limitation. Do not claim app-store/device testing or deployment verification that was not performed.
