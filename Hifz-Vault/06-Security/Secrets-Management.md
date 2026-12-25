---
title: "Secrets Management"
status: documented
tags: [security, operations]
created: 2026-11-29
updated: 2026-12-23
---
The only application secret is a 32-byte HMAC key in `data/secret.key`; configuration comes from environment variables.
There is no Vault, `.env` file or external key service.

## Session key

- Generated with `crypto.randomBytes(32)` on first start. The server writes it, then calls `chmodSync` with mode `0o600`.
- An existing key shorter than 32 bytes stops startup instead of being silently replaced.
- `makeSession()` and `readSession()` use it to sign and verify the `fc_sid` cookie.
- Rotating it invalidates every session. `deploy/README.md` documents deleting it as the emergency logout.
- It is included in the VPS backup tarball. See [[Backup-Security]].

## Configuration

| Variable | Secret | Source |
| --- | --- | --- |
| `PORT`, `HOST`, `DATA_DIR`, `TRUST_PROXY` | no | Process environment; the systemd unit sets them |
| `BACKUP_DIR`, `KEEP_DAYS` | no | Backup service and script |

There are no SMTP credentials, payment keys, analytics tokens or third-party API keys in the application code. Checkout is a prototype with no payment processor.

## Handling rules

- Keep `data/` and backup archives private. They contain password hashes and the session key.
- Never commit `data/`. `.gitignore` excludes it, along with `*.tmp` and `node_modules/`.
- Encrypt archives before moving them off the VPS (`deploy/README.md`).
- Run the service as the `flashcards` user. The code directory stays root-owned and read-only to it.

## Related
- [[Home]]
- [[Sessions-and-Tokens]]
- [[Backup-Security]]
- [[Environments]]
- [[Incident-Response]]
