---
title: "Incident Response"
status: documented
tags: [security, operations]
created: 2026-11-29
updated: 2026-12-23
---
There is no written incident-response runbook in the repository; this note lists the recovery levers that exist.
They are session-key rotation, backup restore, manual password reset and redeployment.

## Available levers

| Incident | Lever | Effect |
| --- | --- | --- |
| Suspected session theft | Stop the service, delete `data/secret.key`, start it again | Every session is invalid; users sign in again |
| Compromised password | `deploy/reset-password.js` with the service stopped | Changes the hash; existing sessions stay valid, so rotate the key too |
| Corrupt `db.json` | Restore the latest tarball | Loses changes after the backup point |
| Bad deployment | Restore the previous code snapshot and restart | `prev-live-*` folders are old snapshots, not managed releases |
| Abusive traffic | Firewall or Caddy; in-memory buckets reset on restart | No persistent ban list |
| Public demo answers | Remove the static site or redeploy without `demo-data.js` | Answers were public from the first deploy |

## Evidence sources

- `journalctl -u flashcards -f` and `journalctl -u caddy -f` (`deploy/README.md`).
- `data/server.out.log` holds the two startup lines; `data/server.err.log` is empty in the local snapshot.
- `GET /api/health` returns `{ ok, users, decks }` counts.
- `db.json` keeps append-only review events, but there is no request log.

> [!warning] Limited forensics
> No audit trail, structured logs, alerting or request ids. An incident cannot be reconstructed from the running app alone.

## Recovery sequence

```mermaid
flowchart TD
  A[Suspect incident] --> B[Stop service]
  B --> C{Root cause known?}
  C -- credential --> D[reset-password.js]
  C -- data corruption --> E[Restore tarball]
  C -- session theft --> F[Rotate secret.key]
  D --> F
  E --> G[Start service]
  F --> G
  G --> H[Check /api/health and sign in manually]
```

## Related
- [[Home]]
- [[Security-Checklist]]
- [[Secrets-Management]]
- [[Backup-and-Restore]]
- [[Monitoring-and-Logging]]
