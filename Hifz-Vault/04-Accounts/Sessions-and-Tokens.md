---
title: "Sessions and Tokens"
status: documented
tags: [accounts, security]
created: 2026-11-29
updated: 2026-12-23
---
Sessions are HMAC-signed cookies with no server-side session table, so revoking one token is not possible.
The cookie is `HttpOnly` and `SameSite=Lax`, and `Secure` is added when the request arrives over HTTPS.

## Token format

```
fc_sid = <userId>.<expiryMs>.<base64url(HMAC_SHA256(secret, "<userId>.<expiryMs>"))>
```

- `SESSION_DAYS = 30` in `server.js`; the cookie uses `Max-Age=2592000`.
- `secret` is 32 random bytes from `data/secret.key`, created with mode `0600`.
- `makeSession()` signs the payload. `readSession()` checks the three parts, the signature length, `timingSafeEqual`, the expiry and that the user still exists.
- Cookie attributes: `Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`. There is no `Domain`, no `Expires` and no `__Host-` prefix.
- `Secure` is appended when `x-forwarded-proto` is `https` or the socket is encrypted.

## Lifecycle

| Event | Effect |
| --- | --- |
| Signup or login | New token issued and cookie set |
| Each request | Token verified, user loaded from `db.json` |
| `POST /api/logout` | Cookie cleared in the browser; a copied token stays valid |
| Password reset | Token unchanged (`deploy/reset-password.js`) |
| `secret.key` deleted or replaced | Every token invalidated |
| 30 days | Expiry checked on every request |

Each sign-in creates its own token, so one account can have many valid tokens, one per browser or device. There is no device list and no way to cancel one of them.

> [!warning] No revocation list, rotation or token binding
> There is no session store, no per-user revocation, no rotating token and no device tracking. See [[Auth-Security]] and [[Threat-Model]].

> [!note] Secure flag detection
> `server.js` trusts `x-forwarded-proto` even when `TRUST_PROXY` is off. A direct HTTP client can therefore force `Secure` on its own cookie. The documented mitigation is to bind Node to loopback behind Caddy.

## Related
- [[Home]]
- [[Auth-Flow]]
- [[Password-Reset]]
- [[Secrets-Management]]
- [[API-Security-and-Rate-Limiting]]
- [[ADR-0003-HMAC-Cookie-Sessions]]
