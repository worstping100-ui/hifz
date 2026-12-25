---
title: "Password Handling"
status: documented
tags: [security, accounts]
created: 2026-11-29
updated: 2026-12-23
---
Passwords are hashed with Node's scrypt and a fresh 16-byte salt; plaintext never leaves the signup or login request.
There is no complexity policy beyond length, and no self-service reset.

## Hashing

`hashPassword(password, salt)` in `server.js`:

```js
const hash = crypto.scryptSync(password, useSalt, 64).toString('hex');
```

- Salt: `crypto.randomBytes(16).toString('hex')` on signup.
- Stored as `user.salt` and `user.hash`. `publicUser()` returns only id, email and streak.
- `verifyPassword()` compares with `crypto.timingSafeEqual` after a length check.
- Node defaults are used for scrypt N/r/p; no cost parameters are passed.

## Validation

| Stage | Rule |
| --- | --- |
| Signup | 8 to 200 characters |
| Login | Compare against the stored hash; no length check |
| Operator reset | 8 to 200 characters (`deploy/reset-password.js`) |

## Operator reset

`deploy/reset-password.js` reads the new password from stdin, writes a new salt and hash, writes `db.json.tmp` with mode 600 and renames it. Stop the service first: the running server keeps the database in memory and would overwrite the change. The script does not invalidate sessions. See [[Password-Reset]].

> [!warning] Missing controls
> No strength meter, breached-password check, per-account rate limit, MFA or forced rotation. The login bucket is per IP, not per account.

## Related
- [[Home]]
- [[Users]]
- [[Password-Reset]]
- [[Auth-Security]]
- [[Secrets-Management]]
