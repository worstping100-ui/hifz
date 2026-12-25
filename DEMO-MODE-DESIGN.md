# Demo Mode — design record

Status: **implemented** in `server.js` and `app.js`. Manual checks: `DEMO-MODE-TESTS.md`. Automated check: `demo-mode.test.js`.

## Intent

Let a visitor with no account see every deck, study a small real slice (first two chapters plus the newest past exam), save progress locally, and carry it into an account later. The server stays the authority for answers and for which cards are unlockable. The browser stores only the guest's own schedule and streak.

## Goals

- All decks visible to guests, including locked ones with name, count and hint.
- Study limited to the first two chapters in `deckSectionList()` order and the newest past exam. Unlock fewer when a deck has fewer.
- No locked card prompt, answer, choice, pair, or list item in any guest response.
- Guest due, study, shuffle and study-all use only unlocked cards.
- Local guest progress (due dates, intervals, reps, misses) and streak days.
- Merge into a new or existing account without duplicate rows or lost progress.
- Rate-limited guest content endpoints. Import off. Backup and export limited to guest data.
- Existing themes, Arabic typography and RTL, mobile-first layout, accessible dialogs.
- Six analytics events, emitted locally. No analytics backend exists.

## Non-goals

- Editing the static Netlify/no-account builds. They ship `demo-data.js` with full answers and have no server, so enforcement there is impossible. They are listed in the limitations instead.
- Offline card content. The app has no service worker and card prompts come from the server. Guest progress survives offline; studying does not.
- Anonymous server-side accounts or persistent guest rows in `db.json`.

## Constraints found in the code

- Deck and study endpoints call `requireUser()`.
- `deckForClient()` already uses `cardPrompt()` for non-owners, so guest answers reuse that boundary.
- `cleanDeck()` drops unknown fields, so `demo` and `demoFree` must be explicitly validated or a sync erases them.
- `deckSectionList()` gives real chapter order. `cleanSectionList()` gives exam order. Exam cards carry `exam: true`.
- `rateLimited()` exists and keys on user or client IP.
- Progress and streak are server-owned for accounts. Guests need a client mirror of the schedule model.
- The signed-out home already had `viewLocked()`. The guest view extends it rather than replacing it.

## Approaches considered

1. **Server-authoritative guest projection (chosen).** Add one commented config object and pure helpers in `server.js`; allow guest reads with filtered prompts; add guest grading routes that never persist; add one authenticated merge route. Keeps signed-in paths untouched and matches the existing owner/non-owner answer boundary. Cost: the guest schedule is applied in the client because there is no guest row on the server.
2. **Ephemeral guest account.** Create a real user row and cookie per visitor, reuse all progress and streak code, then reassign rows on signup. Simpler grading, but writes anonymous data into `db.json`, needs expiry and cleanup, and conflicts with local guest progress.
3. **Client-only gating.** Cheapest, but deep links and direct API calls expose locked cards. Rejected because the requirement is server enforcement.

## The design

### Config and projection

- In `server.js`, near the constants, one commented `DEMO` object: `chapters: 2`, `pastExams: 1`, `maxDeckChapters: 20`, `maxDeckExams: 20`. Per-deck `demo: { chapters, exams }` and per-card `demoFree` are clamped to those bounds.
- `cleanDeck()` preserves `demo` (clamped integers) and card `demoFree: true`.
- `demoProjection(deck)` returns the unlocked chapters, unlocked exams, locked chapters, locked exams, card keys and counts.
  - Chapters come from `deckSectionList(deck)`, then any `demoFree` section.
  - Exams come from `cleanSectionList(deck.examSections)` plus exam-card labels, sorted by the leading four-digit year descending. Non-year labels keep declared order, newest last.
  - A deck with fewer than the limit unlocks all it has.
- `deckForClient()` gains a guest mode: `viewer === null` means prompts only, filtered to the projected card keys, with `demo` metadata attached. Signed-in callers keep the exact current payload.

### Endpoints

- Guests may call `GET /api/decks` and `GET /api/decks/:id/study`. Both return only projected cards and metadata. Signed-in behavior is unchanged.
- `POST /api/demo/decks/:id/study/:key/(reveal|answer|mark)` for guests. It reuses the server grading logic but returns no persisted schedule. The client applies the local schedule. Rate limited by IP.
- `POST /api/demo/merge` requires a session. Body: local progress rows and streak days. It validates deck and card keys against the projected unlocked set, upserts by `(userId, deckId, key)`, chooses the more advanced state per key, unions streak days, recomputes the streak, and returns counts. No duplicate `db.progress` rows.

### Client

- `app.js`: `session.guest` is true when checked and no user. Guest boot calls the public deck endpoint and stores local progress in `flashcards.demo.v1`: `{ progress: { deckId: { key: state } }, days: [] }`.
- Home: a slim banner with Create account and Log in. Deck rows show lock labels for locked content. The deck view shows locked chapter and exam rows with lock icon, name, count and hint; tapping opens the lock sheet. Counts read "X of Y chapters, A of B exams unlocked".
- Study: guest card selection uses only server-projected cards. Each committed action calls the demo grading route, then applies the same schedule locally. The session ends on the end-of-demo screen with a streak note and signup call to action.
- Merge: after signup or login, post the local demo state to `/api/demo/merge`, clear it on success, then continue the normal `afterSignIn()` flow. Login mid-session, logout, and cleared storage are handled by re-reading guest state. Chapter reorder is handled by a fresh server projection.
- Import and Backup: guest Import is disabled with an explanation. Guest Backup downloads only the prompt-only deck list the guest can already see, plus preferences; it never contains answers. Guest progress stays in `flashcards.demo.v1`.
- Analytics: one `demoEvent(name, props)` helper emits `hifz:demo` CustomEvents plus `console.debug`. No network call because no analytics endpoint exists. Events: `demo_started`, `demo_card_studied`, `locked_item_tapped`, `demo_banner_cta_clicked`, `signup_from_demo`, `demo_progress_merged`. No deck IDs, card keys, answers or email in props.
- i18n: exact English-source keys in `I18N_AR`; static strings in `app.html` get `data-i18n*` attributes. CSS uses existing tokens and the `.locked-note` / `.pill.locked` patterns plus small `.demo-*` classes.

### Files changed

`server.js`, `app.js`, `app.html`, `styles.css`, `README.md`, `DEMO-MODE-TESTS.md`, `demo-mode.test.js`.

## Verification

- Signed-in flows are exercised unchanged: decks, study, grade, backup, import, progress, streak.
- Guest API responses are inspected for banned fields (`a`, `why`, `correct`, `match`, `items`) and for locked card keys.
- Deep links to locked sections return no study cards.
- Rate-limit responses use the existing 429 shape.
- Merge is run twice to prove idempotence and no duplicate progress rows.

## Open call

Static Netlify/no-account builds are out of scope and are listed as not enforceable. Exam recency uses the leading year label where present. Otherwise it keeps declared order with the last item considered newest.
