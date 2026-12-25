---
title: "ADR-0002: Node Server with JSON File Storage"
status: documented
tags: [decision, architecture, database]
created: 2026-11-29
updated: 2026-12-23
---
All application state lives in one JSON file, written atomically by a single Node process behind Caddy.
This favours operational simplicity over database features and write concurrency.

## Context

- `server.js` runs one process with Node built-ins only.
- `db.json` holds five top-level arrays: `users`, `decks`, `shares`, `progress`, `reviews`. `shares` is legacy data from a removed sharing feature; the live app has no share route.
- `progress` holds the current FSRS schedule per card and account. `reviews` is an append-only learning log.
- `writeJson()` writes to `db.json.tmp` and renames it over the old file, so a reader never sees a half-written store.
- `secret.key` sits beside the store and signs session cookies.
- `deploy/README.md` states that two Node processes must not share one `DATA_DIR`, and that the directory must not live on NFS.

## Decision

Use `DATA_DIR/db.json` as the only database, with uploaded images in `DATA_DIR/uploads`. Keep one writer process. Treat the file as the unit of backup and restore.

## Consequences

Positive: no database server, one-file backups, human-readable data, atomic replacement, and a restore that is a file copy.

Negative: every write serialises and rewrites the whole store, lookups are linear scans, there are no indexes, no transactions beyond the file replace, and the app cannot scale across processes. A large deck library makes each grade more expensive. See [[Performance]].

## Alternatives considered

No record of an SQLite or Postgres evaluation exists in the repository. `unknown`.

## Related
- [[Schema-Overview]]
- [[Backup-and-Restore]]
- [[Deployment]]
- [[ADR-0001-Vanilla-Frontend-and-No-Build-Step]]
