---
title: "Password Reset"
status: documented
tags: [accounts, security, operations]
created: 2026-11-29
updated: 2026-12-23
---
There is no self-service password reset. An operator changes a password with a local script on the server.
The reset does not invalidate existing sessions.

## The script

`deploy/reset-password.js`:

- Takes the account email as `argv[2]` and reads the new password from stdin.
- Accepts 8 to 200 characters, the same range as signup.
- Writes a fresh 16-byte hex salt and `scryptSync(password, salt, 64)` hash, matching `hashPassword()` in `server.js`.
- Writes `db.json.tmp` with mode `0600`, then renames it over `db.json`.
- Defaults `DATA_DIR` to `/var/lib/flashcards`.

## Procedure

1. Stop the service. The running server holds the database in memory and would overwrite the edit on its next save.
2. Run the script as the service user with the same `DATA_DIR` the server uses.
3. Start the service again.

`deploy/README.md` documents this as a manual support process. It also recommends rotating the session key when an account may be compromised.

> [!warning] Sessions survive a password change
> The script's header and final output say this explicitly. A stolen cookie remains usable until its 30-day expiry. Delete `secret.key` to sign every account out (see [[Sessions-and-Tokens]]).

## What does not exist

> [!todo] No reset flow
> No reset-request endpoint, reset token, expiry, email delivery or SMTP configuration exists. The support policy for forgotten passwords is a manual script, and the policy for a fully locked-out user is unknown. See [[Support-FAQ]] and [[Open-Questions]].

## Related
- [[Home]]
- [[Password-Handling]]
- [[Auth-Security]]
- [[Sessions-and-Tokens]]
- [[Support-FAQ]]
- [[Deployment]]
