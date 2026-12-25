---
title: "Auth Security"
status: documented
tags: [security, accounts]
created: 2026-11-29
updated: 2026-12-23
---
Authentication uses scrypt hashes and HMAC-signed stateless cookies, with IP rate limits on signup and login.
There is no revocation, rotation, second factor or self-service reset.

## Controls present

| Control | Implementation |
| --- | --- |
| Password hashing | `hashPassword()` uses `crypto.scryptSync(password, salt, 64)` with a 16-byte random hex salt |
| Comparison | `verifyPassword()` uses `crypto.timingSafeEqual` after a length check |
| Session token | `makeSession()` signs `<userId>.<expiry>` with HMAC-SHA256; `readSession()` checks the signature, the expiry and that the user still exists |
| Cookie | `fc_sid`, `Path=/`, `HttpOnly`, `SameSite=Lax`, `Max-Age` 30 days, `Secure` only when the request reports HTTPS |
| Signing key | 32 random bytes in `data/secret.key`; a file shorter than 32 bytes stops startup |
| Rate limits | Signup 10 per IP per hour; login 20 per IP per 15 minutes |
| Login errors | One message, `Email or password is incorrect`, for both unknown email and wrong password |

## Details that matter

- `setCookie()` marks the cookie `Secure` when `X-Forwarded-Proto: https` arrives or the socket is encrypted. Caddy sets that header in the documented deployment.
- `clientIp()` trusts `X-Forwarded-For` only when `TRUST_PROXY=1`. Caddy overwrites the header, so a client cannot choose its rate-limit key there.
- Sessions are stateless. A password change or reset does not invalidate them. Only removing `secret.key` signs everyone out.
- Signup validates email with `EMAIL_RE`, which rejects whitespace and HTML characters, and caps it at 254 characters. Passwords must be 8 to 200 characters. Login does not re-check length.
- Signup returns `409 That email is already registered`, so signup reveals whether an address has an account even though login does not.

## Gaps

> [!warning] No revocation, rotation or second factor
> No session store, per-device revocation, MFA, email verification, login alerts, breached-password check, or account lockout beyond the IP bucket.

## Related
- [[Home]]
- [[Auth-Flow]]
- [[Password-Handling]]
- [[Sessions-and-Tokens]]
- [[API-Security-and-Rate-Limiting]]
- [[Threat-Model]]
- [[Security-Checklist]]
