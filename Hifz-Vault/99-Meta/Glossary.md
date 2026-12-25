---
title: "Glossary"
status: documented
tags: [meta]
created: 2026-11-29
updated: 2026-12-23
---
Terms used across this vault, with the code symbol or source file that defines them.
Meanings follow the implementation, not generic flashcard vocabulary.

## Product and learning

| Term | Meaning | Source |
| --- | --- | --- |
| **Deck** | Owned deck document: metadata plus an ordered array of cards | [[Decks]] |
| **Card** | One of four types: `basic` (default), `tf`, `mcq` or `match` | [[Cards]] |
| **List card** | `basic` card with `items[]` and an optional `required` count; `a` is kept as the joined list for exports and previews | [[Card-Format]] |
| **Section** | Chapter folder label on a card; grouping ignores case, and `''` means unfiled. Capped at `MAX_SECTIONS` (40) | [[Deck-Structure]] |
| **Exam section** | Past-paper label (`exam:true`); kept out of chapter folders | [[ADR-0005-Exam-Folder-Separation]] |
| **Prompt kind** | `fact`, `explanation`, `application`, `procedure` or `list` (`promptKind`) | [[Card-Format]] |
| **Retrieval** | `recall`, `recognition` or `discrimination`; the card type supplies a default | [[Study-Modes]] |
| **Concept id** | Grouping key used to interleave study; defaults to `<deck title>::<section>` | [[Decks-and-Cards-Model]] |
| **Authored difficulty** | Card field 1-5. When absent it comes from `level`: easy 1, mid 3, hard 5 | [[Cards]] |
| **Memory difficulty** | FSRS state 1-10, stored as `progress.difficulty` and sent to clients as `memoryDifficulty` | [[Spaced-Repetition-Data]] |
| **FSRS-6** | The scheduling model: 21 default parameters, 0.90 desired retention | [[SRS-Algorithm]] |
| **Stability** | FSRS memory strength in days; the next interval is derived from it and the retention target | [[SRS-Algorithm]] |
| **Rating** | `again`, `hard`, `good` or `easy`. A wrong auto-graded answer maps to again, a correct one to good | [[SRS-Algorithm]] |
| **Due** | `progress.due !== null && progress.due <= now()` | [[Due-Today-Logic]] |
| **Interval** | Days until the next review after a correct answer; 0 after a miss | [[Progress]] |
| **Reps / misses** | `reps` counts consecutive correct answers; a miss resets it and raises `misses` | [[Progress]] |
| **Reveal** | Separate study operation that returns the answer. For `tf`/`mcq`/`match` it commits a miss; a `basic` reveal does not schedule until self-grading | [[Endpoints]] |
| **Self-graded** | `basic`/list cards where the client sends `known` or a rating; no answer is checked on the server | [[ADR-0004-Server-Side-Grading-and-Hidden-Answers]] |
| **Study queue** | `buildQueue()` order: due cards, then scheduled, then new cards. New cards cap at 10 and stop when 50+ are due | [[Study-Modes]] |
| **Break prompt** | After 40 minutes in one session the app suggests a 5-10 minute break. A Resume button continues, so it never locks the learner out | [[Study-Screen]] |
| **Streak** | Consecutive studied local days. The server computes the count and freezes; the client names the stage | [[Streak-System]], [[Streak-Data]] |
| **Freeze** | Protects one missed day. Cap 3, one earned every 7 days, and history older than 400 days is dropped | [[Streak-Data]] |
| **Streak stage** | Six lengths (1-2, 3-6, 7-13, 14-29, 30-99, 100+), named in the client: Nebula, Protostar, Star, Giant, Pulsar, Supernova | [[Streak-System]] |

## Accounts and access

| Term | Meaning | Source |
| --- | --- | --- |
| **Account** | Email, scrypt salt and hash, and streak history. Email is the login name and is stored in plain text | [[Users]] |
| **Owner** | The account where `deck.ownerId === user.id`; only it can open, change, back up or delete the deck (`deckAccess()`) | [[Roles-and-Permissions]] |
| **Guest** | A visitor with no session. It sees every deck but studies only the Demo Mode slice, and its progress stays in the browser | [[Guest-Mode]] |
| **Demo slice** | By default the first 2 chapters and the newest past exam of each deck. A deck can narrow it with `demo: { chapters, exams }`; global caps are 20 and 20 | [[Guest-Mode]] |
| **Demo projection** | `demoProjection()`: the unlocked card keys plus locked chapter and exam counts | [[Guest-Mode]] |
| **`demoFree`** | Card flag that unlocks its whole chapter in Demo Mode | [[Guest-Mode]] |
| **`publicUser`** | The only user fields sent to a client: `{id, email, streak}` | [[Users]] |
| **`fc_sid`** | Session cookie holding `userId.expiry.HMAC`, signed with `data/secret.key`, 30 days, `HttpOnly`, `SameSite=Lax` | [[Sessions-and-Tokens]] |
| **Role** | Client preference `student` or `teacher`. It changes the UI only; the server has no role field | [[Roles-and-Permissions]] |
| **Allow export** | Deck flag, normalised as `allowExport` (default true) and returned to the owner. The current client stores it but has no per-deck export control to hide; the settings backup exports every owned deck | [[Decks-and-Cards-Model]] |

## Storage and code

| Term | Meaning | Source |
| --- | --- | --- |
| **`db.json`** | The JSON store with five top-level arrays (see below), rewritten as one file | [[Schema-Overview]] |
| **`persist()`** | Atomic whole-file write through `db.json.tmp` and rename | [[ADR-0002-Node-Server-with-JSON-File-Storage]] |
| **`cleanDeck()`** | Normalisation gate for every deck PUT: 5,000 card cap, type fallback, key regex, field length caps | [[Decks-and-Cards-Model]] |
| **`cardPrompt()`** | Question-only projection sent to non-owners and guests | [[Data-Protection]] |
| **`deckForClient()`** | Full cards for the owner, prompts for everyone else, plus card, due, missed and hard counts | [[Endpoints]] |
| **Stored arrays** | `users`, `decks`, `shares`, `progress`, `reviews`. The current server initialises four of the five and leaves `shares` untouched | [[Schema-Overview]] |
| **`shares`** | Legacy array from earlier sharing builds (4 rows in the local snapshot). There is no live share route | [[Shares]] |
| **`flashcards.v2`** | localStorage key holding `{prefs, cache}`: settings plus deck names and counts, never card text | [[State-Management]] |
| **`flashcards.demo.v1`** | localStorage key holding guest `{progress, days}` for Demo Mode | [[Guest-Mode]] |
| **`flashcards.resume.v1`** | localStorage key holding an interrupted session: card keys and index only | [[State-Management]] |
| **`hifz-theme`** | localStorage key for the public page and checkout theme (`light`/`dark`) | [[Design-System]] |
| **`hifz-netlify-demo-v1`** | localStorage key for the static demo build's progress | [[ADR-0006-Static-Netlify-Demo-with-API-Shim]] |
| **`STATIC_FILES`** | Explicit allowlist of files the server may send; `data/` is never served | [[Deployment]] |
| **`DEMO`** | Server constant `{ chapters: 2, pastExams: 1, maxDeckChapters: 20, maxDeckExams: 20 }` | [[Guest-Mode]] |
| **Rate-limit bucket** | In-memory `Map` entry keyed by route plus IP or user id; resets when the process restarts | [[API-Security-and-Rate-Limiting]] |

## Vault terms

| Term | Meaning | Source |
| --- | --- | --- |
| **MOC** | Map of Content, the [[Home]] navigation hub | [[Contributing-to-this-Vault]] |
| **documented / partial** | Frontmatter verification statuses | [[Notes-by-Status]] |
| **TODO marker** | Exact string `TODO: not implemented / unknown` | [[TODOs]] |

## Related
- [[Home]]
- [[Naming-Conventions]]
- [[Templates]]
- [[Contributing-to-this-Vault]]
