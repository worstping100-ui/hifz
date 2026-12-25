---
title: "Features"
status: documented
tags: [product]
created: 2026-11-29
updated: 2026-12-23
---
Hifz is a server-backed flashcard library: accounts own decks, study is graded on the server, and FSRS-6 schedules each card per account.
This list covers only behaviour present in `app.html`, `app.js`, `server.js` and `learning.js` today.

## Learner features

| Feature | Evidence |
| --- | --- |
| Home with a due figure, time estimate and deck register | `viewDecksHome()` in `app.js`; `.due-hero` in `apple.css` |
| One-tap review of every due card across decks | `startDueStudy()`, `GET /api/study-due` |
| Chapter and past-exam picker with a fixed study dock | `pickerHtml()`, `pickDockHtml()` |
| Four card types (question, true/false, multiple choice, connect phrases) plus list questions | `CARD_TYPES` in `app.js`; `cleanDeck()` in `server.js` |
| Server-side grading for true/false, multiple choice and connect phrases | `gradeCard()` |
| Answers withheld until the student commits | `cardPrompt()`; `POST .../study/:key/(reveal|answer|mark)` |
| FSRS-6 scheduling at 90% desired retention | `learning.js`; `recordProgress()` |
| Four ratings with interval previews: Again, Hard, Good, Easy | `studyRateHtml()`, `intervalHint()` |
| Missed cards return later in the same session | `requeueMissed()` |
| 40-minute block offers a 5 to 10 minute break | `BREAK_AFTER_MS`, `viewStudyBreak()` |
| Six-stage streak with freezes and a dated week | `computeStreak()`, `streakForClient()`; [[Streak-System]] |
| English and Arabic UI with RTL | `I18N_AR`, `applyLang()`; [[Arabic-Typography-and-RTL]] |
| Three themes: Starlight, Dawn, Night | `THEMES` in `app.js`; `styles.css` |
| Keyboard study controls and visible focus | keydown handler in `app.js`; [[Study-Screen]] |
| Guest Demo Mode with local progress | `DEMO`, `demoProjection()`, `flashcards.demo.v1` |

## Deck owner features

| Feature | Evidence |
| --- | --- |
| Create, edit and delete own decks | `PUT` and `DELETE /api/decks/:id` |
| Chapter folders and exam year folders | `sections`, `examSections`, `pickerHtml()` |
| Card editor for all four types, images included | dialogs in `app.html`; `POST /api/upload` |
| Full-page card manager with search, filters, sorting, bulk move, level and delete | `viewManage()` |
| Per-deck metadata: subject, author, description, version, price, changes | deck dialog in `app.html`; `cleanDeck()` |
| Library backup as a JSON download | `backupData()` |
| Import from a backup or deck file | `importData()` |
| Client-side role switch between student and teacher | `prefs.role`, `isTeacher()` |

## Access model

- Signup creates an account and one starter deck (`starterDeck()`).
- `GET /api/decks` returns only decks owned by the signed-in account.
- Guests with a live server get every deck as prompts, limited to the Demo Mode slice.
- The role switch is a client preference. Ownership is enforced by the server.

## Legacy: sharing

The current app has no sharing control and `server.js` has no share route. The local store still holds a `shares` array, with 4 rows in the 2026-12-23 snapshot, and older builds kept in `prev-live-*` and `publish/` contain share-link UI. That data may still exist, but it is legacy. See [[Shares]].

`allowExport` is still carried through the deck model, but no control in `app.html` or `app.js` reads it today. There is no per-deck export button. The export that exists is the whole-library JSON backup.

## Not present

> [!todo] Known gaps
> TODO: not implemented / unknown. No self-service password reset, no email verification, no account deletion, no admin panel, no purchase records, no offline or PWA study, no statistics beyond the streak heatmap and the session score grid, and no HTTP import or export endpoints. See [[Roadmap]].

## Related
- [[Home]]
- [[Vision]]
- [[User-Stories]]
- [[Roadmap]]
- [[Study-Modes]]
- [[Guest-Mode]]
