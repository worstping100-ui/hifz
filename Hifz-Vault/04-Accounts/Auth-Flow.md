---
title: "Auth Flow"
status: documented
tags: [accounts, security]
created: 2026-11-29
updated: 2026-12-23
---
Authentication is a signed cookie issued on signup or login and checked on every request.
No session row exists in the database, so logout only clears the browser cookie.

## Sequence

```mermaid
sequenceDiagram
  actor U as Student
  participant C as app.js
  participant S as server.js
  participant K as data/secret.key
  participant D as data/db.json

  U->>C: Enter email + password
  C->>S: POST /api/signup or /api/login
  S->>S: Validate input, rate limit by IP
  S->>D: Find or create user (scrypt salt + hash)
  S->>K: HMAC-SHA256(userId.expiry)
  S-->>C: 200/201 {user} + Set-Cookie fc_sid
  C->>S: GET /api/decks (cookie attached)
  S->>K: Verify HMAC, expiry, user exists
  S->>D: Read the user's owned decks
  S-->>C: {decks}
  U->>C: Click Log out
  C->>S: POST /api/logout
  S-->>C: Set-Cookie fc_sid=; Max-Age=0
```

## Exact mechanics

- Cookie name `fc_sid`; `SESSION_DAYS = 30`; `Max-Age=2592000` (`server.js`).
- Token format: `userId + '.' + expiry + '.' + base64url(HMAC_SHA256(secret, payload))` (`makeSession()`).
- `readSession()` checks three parts, the HMAC length, compares with `timingSafeEqual`, rejects an expired timestamp, and loads the user from `db.users`.
- `setCookie()` adds `Secure` when `x-forwarded-proto` starts with `https` or the socket is encrypted.
- `parseCookies()` decodes each value with `decodeURIComponent` and keeps the raw value if decoding fails, so a corrupt cookie is simply a signed-out visitor.
- `secret.key` is 32 random bytes written with mode `0600` on first start. An existing key shorter than 32 bytes stops startup.

> [!warning] Stateless sessions cannot be revoked one at a time
> A replayed token stays valid until expiry. `deploy/reset-password.js` states that a password change does not invalidate sessions. Deleting `secret.key` signs every account out. See [[Sessions-and-Tokens]].

## Related
- [[Home]]
- [[Sign-up-and-Login]]
- [[Sessions-and-Tokens]]
- [[Guest-Mode]]
- [[Password-Reset]]
