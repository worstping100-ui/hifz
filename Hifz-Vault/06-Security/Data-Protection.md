---
title: "Data Protection"
status: documented
tags: [security, database]
created: 2026-11-29
updated: 2026-12-23
---
The server withholds answers from non-owners and never serves `data/` as a static path.
Protection is application-level: `db.json` is plaintext and uploads are never garbage-collected.

## Answer hiding

`cardPrompt()` in `server.js` sends only the question side:

- Always `key`, `type`, `q`, plus `difficulty`, `conceptId`, `retrieval` and `promptKind`.
- Optionally `img`, `level`, `section`, `exam`.
- `mcq` adds `choices`, never `correct`.
- `match` adds `left` and `right`, never `match`.
- `basic` list cards add `itemCount` and optional `required`, never `items`.
- Never `a` or `why` before commit.

`deckForClient()` returns full cards to the owner and prompts to a guest. `gradeCard()` grades true/false, multiple choice and match on the server.

> [!note] Owners are not a secrecy boundary
> An owner needs full cards to edit and export. Answer secrecy applies to guests and to exam use, not to the account that owns the deck.

## Guest exposure

Anonymous `GET /api/decks` lists every deck as prompts. That includes MCQ choices and both match columns, but not the correct index or the pairing. `GET /api/decks/:id/study` as a guest returns only cards inside `demoProjection()`.

## Filesystem protection

- `data/` is gitignored.
- `serveStatic()` uses an exact allowlist. Path segments are normalized before matching, so `..` cannot escape.
- Uploaded images are served only when the basename matches `/uploads/<name>.<ext>`.
- `secret.key` is created with `chmodSync(0o600)`. The systemd state directory is mode 0700. Backups use `umask 077` and mode-600 staging.

## Not protected

> [!warning] No encryption at rest
> `db.json` is plaintext JSON with emails, password hashes, decks, progress and the review log. There is no field encryption, envelope encryption or external key service.

> [!warning] Static demo publishes answers
> `netlify-static-demo/demo-data.js` is a downloadable script with full decks and answers (2,190,506 bytes). The static build cannot enforce Demo Mode. See [[Guest-Mode]] and [[ADR-0006-Static-Netlify-Demo-with-API-Shim]].

> [!warning] Uploads and review responses persist
> Nothing deletes files from `data/uploads` when a card or deck is deleted. The review log stores the student's typed response (up to 4,000 characters) and is never pruned.

## Related
- [[Home]]
- [[Threat-Model]]
- [[Input-Validation-and-XSS]]
- [[Backup-Security]]
- [[Privacy-and-Data-Policy]]
