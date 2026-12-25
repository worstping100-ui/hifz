---
title: "API Security and Rate Limiting"
status: documented
tags: [security, api]
created: 2026-11-29
updated: 2026-12-23
---
Eight request classes are rate limited in process memory; every other route is unlimited.
Access is per request: `requireUser()` establishes identity and `deckAccess()` requires deck ownership.

## Rate limits

`rateLimited()` in `server.js` keeps fixed windows in a `buckets` Map. The key is either the client IP or the user id, depending on the route.

| Key | Limit | Window | Route |
| --- | --- | --- | --- |
| `signup:<ip>` | 10 | 60 minutes | `POST /api/signup` |
| `login:<ip>` | 20 | 15 minutes | `POST /api/login` |
| `demo:decks:<ip>` | 120 | 1 minute | `GET /api/decks` as a guest |
| `demo:study:<ip>` | 120 | 1 minute | `GET /api/decks/:id/study` as a guest |
| `study:<userId>` | 300 | 1 minute | `POST /api/decks/:id/study/:key/(reveal\|answer\|mark)` |
| `demo:grade:<ip>` | 300 | 1 minute | `POST /api/demo/decks/:id/study/:key/(reveal\|answer\|mark)` |
| `demo:merge:<ip>` | 20 | 60 minutes | `POST /api/demo/merge` |
| `upload:<userId>` | 30 | 1 minute | `POST /api/upload` |

- A window starts at the first request and is replaced only when the next request for that key arrives after expiry. There is no cleanup timer.
- All buckets are lost on restart. Two Node processes must not share one `DATA_DIR` (`deploy/README.md`).
- `demo:merge` is keyed by IP even though the route requires a signed-in user.
- No limit covers `GET /api/health`, `GET /api/me`, `POST /api/logout`, signed-in deck reads, `GET /api/study-due`, `PUT` or `DELETE /api/decks/:id`, or static files.
- The study limit bounds load, not secrecy: an owner already receives full cards from `GET /api/decks`.

## Access control

- `requireUser()` returns `401 Not signed in` for protected routes.
- `deckAccess()` allows only `deck.ownerId === user.id`. The current server has no share route and no `sharedWith` recipient path. `db.shares` is legacy data.
- A non-owner gets `403` on deck writes and `404 Deck not found` on study reads.
- Guest demo reads are open only without a session. Demo grading returns `403` when a session exists.
- Answers stay on the server until commit: `cardPrompt()` sends choices, match columns or item counts, never `a`, `correct`, `match` or `items`. See [[Data-Protection]].

## Request body limits

`readBody()` in `server.js` caps every JSON body at 4 MiB (`MAX_BODY`). An empty body becomes `{}`, invalid JSON returns `400 Invalid JSON`, and an oversized body returns `413 Payload too large`. The image inside `POST /api/upload` is capped separately at 2 MB after base64 decoding.

## Headers and transport

- Every server response sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: no-referrer`.
- JSON responses use `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`.
- `deploy/Caddyfile` adds HSTS, a same-origin CSP, a 5 MB request cap, and overwrites `X-Forwarded-For` with the real peer address.
- The server sends no CORS headers. The client calls the same origin with cookies.

> [!warning] No CSRF token or Origin check
> `SameSite=Lax` on the session cookie is the only CSRF control. The server does not check `Origin` and does not require a JSON content type. See [[Threat-Model]].

## Related
- [[Home]]
- [[Endpoints]]
- [[Auth-Security]]
- [[Security-Checklist]]
