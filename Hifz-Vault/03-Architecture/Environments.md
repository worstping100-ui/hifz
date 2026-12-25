---
title: "Environments"
status: documented
tags: [architecture, operations]
created: 2026-11-29
updated: 2026-12-23
---
Hifz is configured by environment variables read at startup, with defaults fixed inside `server.js`. There is no `.env` loader and no separate development or production config file in the repository.

## Configuration surface

| Variable | Default | Read by | Effect |
| --- | --- | --- | --- |
| `HOST` | `127.0.0.1` | `server.js` | Bind address |
| `PORT` | `8123` | `server.js` | Listen port |
| `DATA_DIR` | `./data` (`ROOT/data`) | `server.js`, `backup.sh`, `reset-password.js` | Location of `db.json`, `secret.key` and `uploads/` |
| `TRUST_PROXY` | unset; only the exact value `1` enables it | `server.js` | Treat the first `X-Forwarded-For` value as the client IP |
| `BACKUP_DIR` | `/var/backups/flashcards` | `backup.sh` | Archive destination |
| `KEEP_DAYS` | `14` | `backup.sh` | Local backup retention |

The session cookie is `fc_sid`: `HttpOnly`, `SameSite=Lax`, 30 days, signed with `data/secret.key`. It gains `Secure` when the request arrived over HTTPS, either directly or through `X-Forwarded-Proto: https`. The maximum request body is 4 MiB. See [[Sessions-and-Tokens]] and [[API-Security-and-Rate-Limiting]].

## Environment matrix

| Environment | How it runs | Data location |
| --- | --- | --- |
| Local development | `node server.js` or `npm start` | `./data` |
| LAN phone test | `HOST=0.0.0.0 node server.js`, a firewall rule, then `http://<LAN-IP>:8123` | `./data` |
| Production VPS | systemd `flashcards.service` behind Caddy | `/var/lib/flashcards` |
| Backup job | `flashcards-backup.timer` runs `backup.sh` | Reads `/var/lib/flashcards`, writes `/var/backups/flashcards` |
| Password reset | `deploy/reset-password.js` as the service user, service stopped | `/var/lib/flashcards` |
| Static preview | No server, no environment variables; browser storage only | `hifz-netlify-demo-v1` in `localStorage` |

Alternate copies (`publish/`, `puplish with out accounts/`, `prev-live-*`) have their own settings and were not audited for this note.

> [!warning] LAN testing is plain HTTP
> `HOST=0.0.0.0` exposes the session cookie without encryption. Use throwaway test accounts, not real passwords.

> [!note] Missing configuration
> No `.env`, `.env.example`, Docker, Kubernetes or staging configuration exists at the repository root. Production is the systemd unit in `deploy/`.

## Related
- [[Home]]
- [[Deployment]]
- [[Folder-Structure]]
- [[Monitoring-and-Logging]]
