---
title: "Backup and Restore"
status: documented
tags: [database, security, operations]
created: 2026-11-29
updated: 2026-12-23
---
Backups exist at two levels: a JSON export downloaded from Settings, and the VPS tarball of `db.json` plus `secret.key`.
Uploaded card images are in neither backup unless an operator copies them separately.

## User-facing export

`backupData()` in `app.js` downloads `hifz-preview-backup-YYYY-MM-DD.json`:

```json
{
  "format": "flashcards.backup",
  "version": 1,
  "exportedAt": "2026-12-23T12:00:00.000Z",
  "note": "Hifz preview backup. Restores only into the preview server.",
  "prefs": { "shuffle": true, "lang": "en", "theme": "gold", "role": "student" },
  "decks": []
}
```

It exports whatever is loaded in `state.decks`: for a signed-in user, their own decks; for a guest, the demo deck list with prompt-only cards. Each deck is written with `toServer()` and tagged `flashcards.deck` version 1. Restore is the Import flow: `importData(file)` accepts the backup, a deck array, `{ deck }` or one deck object, and re-creates each deck under a fresh id. See [[Import-Format]].

## VPS filesystem backup

`deploy/backup.sh` runs from `flashcards-backup.timer`:

- Defaults: `DATA_DIR=/var/lib/flashcards`, `BACKUP_DIR=/var/backups/flashcards`, `KEEP_DAYS=14`.
- `set -euo pipefail` and `umask 077`.
- It refuses to run when `db.json` is missing or empty.
- It stamps the archive in UTC, stages `db.json` and `secret.key` with mode `600`, writes a `.part` tarball, then renames it to `flashcards-<stamp>.tar.gz`.
- It deletes local archives older than `KEEP_DAYS`.

> [!warning] Uploads are not backed up
> The script copies only `db.json` and `secret.key`. Card images under `DATA_DIR/uploads` need a separate copy, and an off-site copy is the operator's job. See [[Backup-Security]].

## Restore

From `deploy/README.md`:

1. Stop the service.
2. Extract the tarball.
3. Install `db.json` and `secret.key` as the service user with mode `600`.
4. Start the service.

Restoring `secret.key` keeps existing sessions valid. Restoring `db.json` without it signs every account out, because all cookies become unverifiable.

## Verification

The deploy guide says to test a restore before you need one. It documents no automated restore test.

## Related
- [[Home]]
- [[Import-Format]]
- [[Data-Retention]]
- [[Backup-Security]]
- [[Deployment]]
- [[Secrets-Management]]
