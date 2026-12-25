---
title: "Security Checklist"
status: documented
tags: [security, quality]
created: 2026-11-29
updated: 2026-12-23
---
A source-verified checklist of controls that exist and controls that are missing.
Use it before exposing a new deployment or after changing auth, upload or static-file code.

## Implemented

- [x] scrypt password hashing with a 16-byte random salt and `timingSafeEqual` comparison (`server.js`)
- [x] HMAC-signed stateless sessions with a 30-day expiry
- [x] `HttpOnly`, `SameSite=Lax` cookie, `Secure` when the request reports HTTPS
- [x] 32-byte session key, `chmodSync(0o600)`, startup refusal on a short key
- [x] Same error for a bad email and a bad password on login
- [x] Rate limits: signup 10 per IP per hour, login 20 per IP per 15 minutes, study 300 per user per minute, upload 30 per user per minute, demo reads 120 per IP per minute, demo grading 300 per IP per minute, demo merge 20 per IP per hour
- [x] Owner-only deck access through `deckAccess()`
- [x] Answers withheld by `cardPrompt()`; server-side grading for true/false, multiple choice and match
- [x] 4 MiB JSON body cap
- [x] Email pattern that rejects HTML characters and a 254-character cap
- [x] Static allowlist and `..` segment normalization; uploads matched by basename
- [x] Upload magic-byte check, 2 MB decoded cap, random UUID names, SVG refused; legacy SVG served with a sandboxing CSP
- [x] `nosniff`, `DENY` and `no-referrer` on every server response; Caddy adds TLS, HSTS and CSP
- [x] Loopback-only Node binding in the systemd unit; firewall guidance allows only 22, 80 and 443
- [x] Atomic `db.json` writes; `umask 077` backups; 14-day local retention
- [x] systemd hardening: `NoNewPrivileges`, `PrivateTmp`, `ProtectSystem=strict`, `ProtectHome`, `RestrictSUIDSGID`, `LockPersonality`, address-family restriction

## Missing or partial

- [ ] No session revocation, rotation or device tracking
- [ ] No MFA, email verification, or account lockout beyond the IP bucket
- [ ] No self-service password reset; the operator reset does not revoke sessions
- [ ] No account deletion or erasure workflow
- [ ] No CSRF token or `Origin` validation; `SameSite=Lax` is the only control
- [ ] No rate limits on deck writes, `/api/me`, `/api/health`, logout or signed-in reads
- [ ] In-memory rate-limit buckets reset on restart
- [ ] No encryption at rest for `db.json`
- [ ] No image dimension limit (magic bytes are checked)
- [ ] No request logging, audit trail, alerting or error tracking
- [ ] Backups exclude `uploads/`; no automated restore verification
- [ ] CSP blocks externally hosted card images that the server accepts
- [ ] Static demo publishes all answers
- [ ] Signup reveals whether an email is registered
- [ ] Uploaded files are never deleted
- [ ] No privacy policy

> [!note] Current product state
> There is no sharing feature in the current app. `db.shares` is legacy data with no live route, so share-link controls are neither implemented nor missing today.

## Related
- [[Home]]
- [[Threat-Model]]
- [[Incident-Response]]
- [[Known-Bugs]]
