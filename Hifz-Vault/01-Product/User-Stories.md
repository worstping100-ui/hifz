---
title: "User Stories"
status: documented
tags: [product]
created: 2026-11-29
updated: 2026-12-23
---
Stories below describe behaviour that ships today, derived from `PRODUCT.md`, the screens and the server routes.
They are not a backlog, and they do not cover features the code no longer has.

## Student

- As a student, I open Home and see how many cards are due and roughly how long they will take (`viewDecksHome()`: due total, `math` estimate at 20 seconds a card).
- As a student, I press **Start review** to study every due card across my decks without choosing one (`startDueStudy()`, `GET /api/study-due`).
- As a student, I study one chapter or one past exam paper without mixing the two paths (`pickerHtml()`, **By chapter** and **Past final exams**).
- As a student, I answer a true/false, multiple-choice or connect-phrases card and the server tells me whether I was right. I never see the answer first (`gradeCard()`, `cardPrompt()`).
- As a student, I type an answer, reveal the card, and then rate myself Again, Hard, Good or Easy with an interval preview (`studyRateHtml()`).
- As a student, my next review follows FSRS-6 at 90% desired retention, per account (`learning.js`, `recordProgress()`).
- As a student who reads Arabic, I get a mirrored interface and Arabic card text in Amiri (`applyLang()`, `textDir()`).
- As a student on a phone, I keep a floating bottom tab bar and 44px touch targets on coarse pointers (`apple.css`, `styles.css`).
- As a student, my streak records the days I returned and protects one missed day per spare mark (`computeStreak()`, `markStudyDay()`).
- As a student, after a 40-minute block I am offered a 5 to 10 minute break, and I can resume or exit (`BREAK_AFTER_MS`).
- As a student, I can leave a session and resume it later on the same device (`RESUME_KEY`, `loadStudyResume()`).

## Guest

- As a visitor, I can browse every deck without an account, but I can study only the Demo Mode slice (`demoProjection()`, `deckForClient()` with a null viewer).
- As a guest, my study progress is kept in this browser and merged into my account when I sign up or sign in (`flashcards.demo.v1`, `POST /api/demo/merge`).

## Teacher / deck owner

- As a teacher, I create, edit and delete decks in my account (`PUT` and `DELETE /api/decks/:id`).
- As a teacher, I organise cards into chapter folders and keep past final-exam questions in separate exam year folders (`sections`, `examSections`, `examYearList()`).
- As a teacher, I add cards of every type, with optional images, from one dialog (`app.html` card dialog, `POST /api/upload`).
- As a teacher, I use the manager page to search, filter, sort, move, relabel and bulk delete cards (`viewManage()`).
- As a teacher, I download a JSON backup of my decks and preferences and import it into another deployment (`backupData()`, `importData()`).

## Related
- [[Home]]
- [[Features]]
- [[Personas]]
- [[Roadmap]]
- [[Deck-Page]]
