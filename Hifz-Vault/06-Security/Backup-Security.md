---
title: "Backup Security"
status: documented
tags: [security, operations]
created: 2026-11-29
updated: 2026-12-23
---
The VPS backup is a mode-600 tarball of `db.json` and, when present, `secret.key`, with 14-day local retention.
Encryption, off-site copies and restore tests are the operator's job; uploaded images are not backed up.

## Controls in `deploy/backup.sh`

- `set -euo pipefail` and `umask 077` before any file is written.
- Refuses to run when `db.json` is missing or empty.
- UTC timestamped archive name (`flashcards-YYYYMMDDTHHMMSSZ.tar.gz`).
- Stages copies in `mktemp -d` with `install -m 600`, writes a `.part` archive, then renames it into place.
- Deletes local archives older than `KEEP_DAYS=14`.

`deploy/flashcards-backup.service` runs as a oneshot with `UMask=0077`, `Nice=10` and idle I/O. `deploy/flashcards-backup.timer` fires at 03:15 local time with `Persistent=true` and up to 15 minutes of random delay.

## What the archive contains

`db.json` and optional `secret.key`. Uploads under `data/uploads` are not included, so card images are lost after a restore that starts from an empty uploads directory.

> [!warning] Sensitive material
> `db.json` holds email addresses, scrypt hashes and every deck. `secret.key` signs all sessions. `deploy/README.md` says to encrypt archives before copying them off the VPS.

## Restore

`deploy/README.md` documents stopping the service, extracting the tarball to a temporary directory, installing `db.json` and `secret.key` with owner and mode 600, then starting the service. Restoring the matching `secret.key` keeps sessions valid. Restoring without it signs everyone out without changing passwords.

## User-level backup

`backupData()` in `app.js` downloads a plain JSON file with preferences and every deck the account owns, including full card data. `importData()` restores it into the preview server. It does not include the account row, progress, review history, images or the session key.

> [!warning] Gaps
> No encrypted export, no checksum or integrity check, no automated restore verification, and no off-site copy in code. See [[Backup-and-Restore]] and [[Data-Protection]].

## Related
- [[Home]]
- [[Backup-and-Restore]]
- [[Secrets-Management]]
- [[Data-Protection]]
