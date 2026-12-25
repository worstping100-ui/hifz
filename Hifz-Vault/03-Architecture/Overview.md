---
title: "Architecture Overview"
status: documented
tags: [architecture]
created: 2026-11-29
updated: 2026-12-23
---
Hifz is one Node process serving three surfaces: the Arabic-first public page, the app, and a checkout prototype.
The browser is vanilla JavaScript, the server owns accounts and grading, and one JSON file holds the app state.

## Surfaces

| Path | File | Role |
| --- | --- | --- |
| `/` | `index.html` | Arabic-first public page, `dir="rtl"`: landing plus pricing |
| `/app.html` | `app.html` + `app.js` | The flashcard app: library, editor, study, settings |
| `/checkout` | `checkout.html` + `checkout.js` | Checkout prototype, no payment processor |

`server.js` serves these from an explicit static allowlist (`STATIC_FILES`, `serveStatic()`). `/` maps to `index.html`, `/checkout` and `/checkout/` map to `checkout.html`. Nothing under `data/` is ever served.

## System diagram

```mermaid
graph TB
  subgraph Browser
    PUB[index.html<br/>public page + pricing]
    APP[app.html + app.js<br/>library, editor, study]
    PAY[checkout.html + checkout.js<br/>prototype]
  end

  subgraph Server[Node 127.0.0.1:8123]
    HTTP[http.createServer]
    HANDLE[handle<br/>API routes + static]
    AUTH[fc_sid HMAC cookie]
    GRADE[gradeCard<br/>server-side grading]
    SRS[recordProgress + streak]
    FILES[STATIC_FILES allowlist<br/>+ uploads]
  end

  subgraph Storage
    DB[(data/db.json<br/>users decks progress reviews)]
    KEY[(data/secret.key<br/>32-byte HMAC)]
    UP[(data/uploads/)]
  end

  Caddy[Caddy 2<br/>TLS, headers, CSP] --> HTTP
  PUB --> Caddy
  APP --> Caddy
  PAY --> Caddy
  HTTP --> HANDLE
  HANDLE --> AUTH
  HANDLE --> GRADE
  HANDLE --> SRS
  HANDLE --> FILES
  AUTH --> KEY
  SRS --> DB
  HANDLE --> DB
  FILES --> UP
```

## Request lifecycle

1. `http.createServer` receives the request and sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: no-referrer`.
2. The URL is parsed, cookies are read, and `readSession()` verifies the signed `fc_sid` token.
3. `handle()` dispatches on method and exact path: API routes first, then static files for `GET` and `HEAD`.
4. Mutating routes call `persist()`, which writes `db.json.tmp` and renames it over `db.json`.
5. `send()` and `fail()` return JSON with `Cache-Control: no-store`.

## Boundaries

| Boundary | Enforcement |
| --- | --- |
| Deck ownership | `deckAccess()`: the viewer must own the deck |
| Answer secrecy | `cardPrompt()` sends prompts, MCQ options, match columns and list counts, never answers, correct indexes, pairings or list items |
| Grading | `gradeCard()` on the server for true/false, multiple choice and match |
| Guest slice | `DEMO`, `demoConfig()` and `demoProjection()` |
| Rate limits | in-memory buckets in `rateLimited()` |
| Static files | exact allowlist in `STATIC_FILES` |
| TLS and headers | Caddy (`deploy/Caddyfile`) |

## Current shape

- Accounts are the access control. There is no sharing feature in the current app code; `db.shares` is legacy data with no live route.
- A visitor without an account studies the Demo Mode slice: the first chapters and newest past exam per deck, graded on the server, with the schedule kept in the browser.
- The store is loaded whole into memory at startup. `deploy/README.md` says not to run two Node processes against the same `DATA_DIR`.

## Related
- [[Home]]
- [[Tech-Stack]]
- [[Folder-Structure]]
- [[Endpoints]]
- [[Deployment]]
- [[State-Management]]
