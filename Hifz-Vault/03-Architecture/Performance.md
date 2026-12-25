---
title: "Performance"
status: documented
tags: [architecture, quality]
created: 2026-11-29
updated: 2026-12-23
---
The cost of Hifz sits in the server: every change rewrites the whole JSON store, and lookups scan arrays. The client rebuilds HTML strings, and no benchmark, profiler output or load test exists in the repository.

## Observed sizes

Measured on 2026-12-23:

| File | Bytes |
| --- | ---: |
| `app.js` | 327,723 |
| `styles.css` | 298,251 |
| `index.html` | 203,835 |
| `server.js` | 55,832 |
| `app.html` | 26,916 |
| `learning.js` | 8,724 |

The local store on the same date holds 5 users, 19 decks, 6,544 cards, 4 legacy share rows, 155 progress rows and 42 review events. Its current byte size was not measured for this note.

## Cost centres

| Operation | Cost | Evidence |
| --- | --- | --- |
| Any write | Serialises the entire database with indentation, writes `db.json.tmp`, renames it | `persist()` and `writeJson()` |
| Startup | Reads and parses the whole store into memory | `readJson()` in `server.js` |
| Deck lookup | Linear `find` over `db.decks` | `handle()`, `deckAccess()` |
| Progress lookup | Scans every progress row for one user and deck | `progressMap()`, `recordProgress()` |
| `GET /api/decks` | Serialises every card of every owned deck | `deckForClient()` |
| `GET /api/study-due` | Loops every accessible deck and every card in it | `handle()` |
| Static files | `no-cache` forces a revalidation request each time | `serveStatic()` |
| Uploads | Served immutable for a year, which is cheap | `serveStatic()` |

## Mitigations present

- Card arrays are capped at 5,000 per deck in `cleanDeck()`.
- Request bodies are capped at 4 MiB (`MAX_BODY`).
- Demo merge accepts at most 5,000 progress rows and 400 study days.
- Rate limits: study 300 per user per minute, uploads 30 per user per minute, demo reads 120 per IP per minute, demo grading 300 per IP per minute, demo merge 20 per IP per hour.
- Caddy compresses responses with `encode zstd gzip`.
- `pushDeck()` serialises saves per deck, so two quick edits cannot arrive out of order.

## Scaling limit

The design fits a class or a few hundred students, which is what `deploy/README.md` claims. A larger public site would contend on one full-file rewrite per write and on in-memory rate-limit buckets that reset when the process restarts. Moving to a real database is the documented next step in [[Tech-Debt]] and [[ADR-0002-Node-Server-with-JSON-File-Storage]].

> [!note] No benchmarks
> There is no load test, profiler report, Lighthouse score or performance budget in the repository. The cost centres above come from reading the code, not from measurement.

## Related
- [[Home]]
- [[Schema-Overview]]
- [[Overview]]
- [[Tech-Debt]]
