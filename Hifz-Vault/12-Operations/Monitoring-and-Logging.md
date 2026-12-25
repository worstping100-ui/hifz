---
title: "Monitoring and Logging"
status: documented
tags: [operations]
created: 2026-11-29
updated: 2026-12-23
---
Observability is limited to a health endpoint, two startup log lines and the systemd and Caddy journals.
There is no request logging, metrics, alerting or error tracking in the application code.

## What exists

| Source | Detail |
| --- | --- |
| `GET /api/health` | `200 {ok:true,users:N,decks:N}` from live counts |
| Server stdout | Two lines at startup: `Hifz server on http://HOST:PORT` and `Data file: <path>` |
| Server stderr | Uncaught startup failures only, such as a corrupt `db.json` or a short `secret.key` |
| systemd | `journalctl -u flashcards -f` |
| Caddy | `journalctl -u caddy -f` for proxy and TLS |
| Backups | `flashcards-backup.timer` runs daily at 03:15 with a 15-minute randomised delay and `Persistent=true` |
| Client console | Warnings when localStorage cannot be read or written |

API errors are returned to the caller as JSON (`{ error: ... }`) with a status code. They are not written to a log file by the server.

## What does not exist

No access log, no structured application log, no request ids, no metrics endpoint, no uptime check, no alerting and no error tracker. A failure is noticed by a user, by `journalctl`, or by the health endpoint returning an error. See [[Incident-Response]].

## Failure behaviour worth knowing

- A malformed `db.json` stops the service instead of starting empty.
- A `secret.key` that exists but is shorter than 32 bytes also stops startup.
- A missing `db.json` is treated as a first run.
- `deploy/README.md` lists these cases and says to restore from backup, not to delete the store.

## Related
- [[Deployment]]
- [[Environments]]
- [[Incident-Response]]
- [[Analytics]]
