---
title: "Threat Model"
status: documented
tags: [security]
created: 2026-11-29
updated: 2026-12-23
---
The main assets are account credentials, hidden answers and the single JSON store; the main threats are stolen cookies, client-side answer leakage and whole-file data loss.
There is no formal threat-model document in the repository, so this note is derived from the controls and gaps in code.

## Assets and trust boundaries

| Asset | Where | Boundary |
| --- | --- | --- |
| Password salt and scrypt hash | `users[]` in `db.json` | Never sent to the client |
| Card answers, MCQ correct index, match mapping | `decks[].cards` | `cardPrompt()` hides them from guests |
| Session signing key | `data/secret.key`, mode 0600 | Server only |
| Whole user and study data | `data/db.json` | `data/` is gitignored and never served |
| Uploaded images | `data/uploads/` | Served only by basename match |

```mermaid
flowchart LR
  I[Internet] --> C[Caddy TLS + CSP]
  C --> N[Node server]
  N --> A[Auth + ownership checks]
  A --> D[(db.json)]
  N --> U[(uploads/)]
  O[Owner browser] -->|full cards including answers| N
  G[Guest browser] -->|demo prompts only| N
```

## Threats observed in code

| Threat | Mitigation present | Gap |
| --- | --- | --- |
| Stolen cookie | HttpOnly, SameSite=Lax, HMAC, expiry | No revocation or rotation; 30-day life |
| Account enumeration | Same login error for bad email and password | Signup returns `409 That email is already registered` |
| Brute force | Signup 10/h/IP, login 20/15min/IP | In-memory buckets reset on restart; no per-account lockout |
| Answer peeking by guest | `cardPrompt()` omits answers; grading on the server | Static demo publishes all answers |
| XSS through card text | `esc()` escapes `& < > " '` | `t()` does not escape; CSP exists only behind Caddy |
| Path traversal | Static allowlist and upload basename regex | None found |
| Malicious upload | Magic-byte check, 2 MB cap, random name, SVG refused | No image dimension limit |
| CSRF | SameSite=Lax | No token or Origin check; no JSON content-type requirement |
| Data loss | Atomic writes and a daily tarball | Backup excludes `uploads/`; off-site copy is manual |
| Privacy erasure | Deck deletion cascades progress | No account deletion; reviews are never pruned |
| Local data exposure | `data/` is gitignored | `db.json` is plaintext, and many `.bak` copies sit on disk |

> [!warning] Static demo breaks answer secrecy
> `netlify-static-demo/demo-data.js` contains every answer and is public. See [[ADR-0006-Static-Netlify-Demo-with-API-Shim]].

> [!note] No sharing boundary today
> `deckAccess()` is owner-only and the server has no share route. Legacy `shares[]` rows are not exposed.

## Related
- [[Home]]
- [[Security-Checklist]]
- [[Data-Protection]]
- [[API-Security-and-Rate-Limiting]]
- [[Incident-Response]]
