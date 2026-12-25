---
title: "Home"
status: documented
tags: [dashboard, moc, dataview]
created: 2026-11-29
updated: 2026-12-23
---
The map of this vault: what Hifz is, where each subsystem is documented, and which notes to read first.
Current as of 2026-12-23. `documented` means read in source, `partial` means a marked gap remains, and every gap is listed in [[Open-Questions]].

> [!warning] Documentation, not the app
> This vault describes the code at `C:\Users\LONGO\Documents\Default Project`. It is not the application. Facts come from `server.js`, `app.js`, `app.html`, `index.html`, `styles.css`, `learning.js`, `plans.js`, `checkout.js` and `deploy/`.

## At a glance

| Question | Answer | Note |
| --- | --- | --- |
| What is Hifz? | A server-gated flashcard library for serious study. Decks live on the server, and answers stay there until a student commits. | [[Vision]] |
| Which file is the app? | `app.html` is the app shell. `index.html` is the Arabic-first public page, and `checkout.html` is the checkout prototype. | [[Folder-Structure]] |
| What does it run on? | One Node process (`server.js`) with no runtime dependencies, a JSON store, and vanilla client code. | [[Tech-Stack]] |
| How is grading done? | On the server for true/false, multiple choice and match; question and list cards are self-graded. | [[SRS-Algorithm]], [[ADR-0004-Server-Side-Grading-and-Hidden-Answers]] |
| How are accounts handled? | scrypt password hashes and a 30-day signed `fc_sid` cookie; there is no session table. | [[Auth-Flow]] |
| How is data stored? | Five top-level arrays in `data/db.json` (`users`, `decks`, `shares`, `progress`, `reviews`), written atomically as a whole file. | [[Schema-Overview]] |
| How is review scheduled? | FSRS-6 with the 21 default parameters at 0.90 desired retention (`learning.js`). | [[SRS-Algorithm]] |
| What can a guest do? | Browse every deck and study the demo slice: 2 chapters and the newest past exam by default. Progress stays in the browser. | [[Guest-Mode]] |
| Is sharing available? | No. The current `server.js` has no share route and `app.html` has no Share control; `db.shares` is legacy data. | [[Shares]] |
| Is there a PWA or offline study? | No. The app is online-only and needs the server for every session. | [[Offline-and-PWA]] |
| Is the static demo safe for real decks? | No. `netlify-static-demo/` and `puplish with out accounts/` ship full answers. | [[ADR-0006-Static-Netlify-Demo-with-API-Shim]] |
| What do plans cost? | `single` 10 LYD once, `month` 15 LYD per month, `lifetime` 40 LYD once. Checkout is a prototype with no payment processor. | `plans.js` |
| What is the test state? | 121 tests, 111 pass, 10 fail on 2026-12-23. The suite is not green. | [[Testing-Strategy]] |

## Start here

1. What Hifz is for: [[Vision]] and [[Features]].
2. How the system fits together: [[Overview]] and [[Tech-Stack]].
3. How data is shaped: [[Schema-Overview]] and [[Decks-and-Cards-Model]].
4. How study works: [[SRS-Algorithm]] and [[Due-Today-Logic]].
5. What is still weak: [[Testing-Strategy]], [[Known-Bugs]] and [[Tech-Debt]].

## Areas

- **00 - Dashboard:** [[Home]], [[Open-Questions]], [[Notes-by-Status]], [[TODOs]], [[Recent-Changes]]
- **01 - Product:** [[Vision]], [[Features]], [[User-Stories]], [[Personas]], [[Roadmap]], [[Changelog]]
- **02 - Design:** [[Design-System]], [[Arabic-Typography-and-RTL]], [[Home-Screen]], [[Deck-Page]], [[Study-Screen]], [[Streak-System]], [[Motion-and-Animation]], [[Accessibility]], [[Mobile-and-iPhone-UX]]
- **03 - Architecture:** [[Overview]], [[Tech-Stack]], [[Folder-Structure]], [[State-Management]], [[Offline-and-PWA]], [[Deployment]], [[Environments]], [[Performance]]
- **04 - Accounts:** [[Auth-Flow]], [[Sign-up-and-Login]], [[Password-Reset]], [[Sessions-and-Tokens]], [[Roles-and-Permissions]], [[Guest-Mode]], [[Account-Deletion]], [[Multi-device-Sync]]
- **05 - Database:** [[Schema-Overview]], [[ERD]], [[Users]], [[Decks]], [[Cards]], [[Shares]], [[Progress]], [[Decks-and-Cards-Model]], [[Spaced-Repetition-Data]], [[Streak-Data]], [[Migrations]], [[Backup-and-Restore]], [[Import-Format]], [[Data-Retention]]
- **06 - Security:** [[Threat-Model]], [[Auth-Security]], [[Password-Handling]], [[Data-Protection]], [[Input-Validation-and-XSS]], [[API-Security-and-Rate-Limiting]], [[Secrets-Management]], [[Privacy-and-Data-Policy]], [[Backup-Security]], [[Security-Checklist]], [[Incident-Response]]
- **07 - Learning engine:** [[SRS-Algorithm]], [[Study-Modes]], [[Due-Today-Logic]], [[Progress-and-Stats]]
- **08 - Content:** [[Deck-Structure]], [[Arabic-Deck-Map]], [[Card-Format]], [[Content-Guidelines]], [[How-to-Add-a-New-Deck]]
- **09 - API:** [[Endpoints]]
- **10 - Quality:** [[Testing-Strategy]], [[Known-Bugs]], [[Tech-Debt]], [[Release-Checklist]]
- **11 - Decisions:** [[ADR-0001-Vanilla-Frontend-and-No-Build-Step]] through [[ADR-0007-Dark-Star-Design-System]]
- **12 - Operations:** [[Monitoring-and-Logging]], [[Analytics]], [[Cost]], [[Support-FAQ]]
- **99 - Meta:** [[Glossary]], [[Naming-Conventions]], [[Templates]], [[Obsidian-Recommendations]], [[Contributing-to-this-Vault]]

## Vault health

```dataview
TABLE length(rows) AS "Notes"
FROM "Hifz-Vault"
WHERE file.folder
GROUP BY file.folder
SORT file.folder ASC
```

```dataview
TABLE status AS "Status", file.folder AS "Area"
FROM "Hifz-Vault"
WHERE status AND status != "documented"
SORT file.folder ASC, file.name ASC
```

## Reading conventions

- A note opens with a two-line summary, then details, then a `## Related` section.
- `status` is `documented` or `partial`. Gaps use the exact string `TODO: not implemented / unknown` and are collected in [[Open-Questions]].
- Code references name the file and the symbol, never a line number.
- Arabic text is preserved exactly; see [[Arabic-Typography-and-RTL]] for direction rules.
- Diagrams use Mermaid; dashboards use Dataview. See [[Obsidian-Recommendations]].

## Related
- [[Open-Questions]]
- [[Notes-by-Status]]
- [[TODOs]]
- [[Recent-Changes]]
- [[Contributing-to-this-Vault]]
