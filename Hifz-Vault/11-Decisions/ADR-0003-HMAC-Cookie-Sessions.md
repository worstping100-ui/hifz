---
title: "ADR-0003: HMAC Cookie Sessions"
status: documented
tags: [decision, accounts, security]
created: 2026-11-29
updated: 2026-12-23
---
Authentication uses a 30-day HMAC-signed cookie with no server-side session record.
This removes a session table from the JSON store but makes individual revocation impossible.

## Context

- The cookie is `fc_sid`. Its value is `userId.expiry.base64url(HMAC_SHA256(secret, payload))`.
- `secret.key` is 32 random bytes, created on first run with mode 0600.
- The cookie is `HttpOnly` and `SameSite=Lax`, with a 30-day lifetime. It is marked `Secure` when the request arrives with `X-Forwarded-Proto: https`, which Caddy sets.
- Every protected request verifies the structure, the signature, the expiry and that the user still exists.
- `deploy/README.md` documents key rotation as the way to sign everyone out.

## Decision

Keep sessions stateless. Store no session rows. Sign the cookie with `secret.key` and verify it on every request, including a constant-time comparison of the signature with `crypto.timingSafeEqual`.

## Consequences

Positive: no session table, no cleanup job, cheap verification, and the cookie survives a server restart as long as the key does.

Negative: a stolen cookie stays valid until expiry, a password change does not revoke it, there is no device list, and the only global revocation is deleting `secret.key`, which signs every account out. See [[Sessions-and-Tokens]].

## Alternatives considered

No record of server-side sessions or OAuth being evaluated exists in the repository. `unknown`.

## Related
- [[Auth-Flow]]
- [[Sessions-and-Tokens]]
- [[Auth-Security]]
- [[Secrets-Management]]
