# Hifz

Online flashcard app with accounts, folders, server-graded study, and FSRS-6 spaced repetition. One Node process with no runtime dependencies.

## Features

- Email/password accounts with `scrypt` hashes and 30-day signed session cookies
- Decks and folders with question/answer, true/false, multiple-choice, and match cards
- Answers withheld until the student commits; objective cards graded on the server
- FSRS-6 scheduling at 90% target retention with per-account history
- Guest Demo Mode enforced by the server
- Library backup and import, Arabic-first landing page, Arabic/English UI, and dark and light themes
- Installable PWA with an offline shell for the unlocked guest demo slice

## Run locally

Node 20 or newer.

```bash
node server.js
```

Open <http://127.0.0.1:8123>. The public page is `/`, the app is `/app.html`, and the checkout prototype is `/checkout`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind address |
| `PORT` | `8123` | HTTP port |
| `DATA_DIR` | `./data` | Runtime store: `db.json`, `secret.key`, uploads, backups |
| `TRUST_PROXY` | unset | Set to `1` only behind a trusted reverse proxy |

`DATA_DIR` is gitignored and never served over HTTP. Never commit it.

## Deploy

Production files live in `deploy/`: the `Caddyfile`, systemd units for the app and daily backups, `backup.sh`, `reset-password.js`, `post-restore.js`, and `secure-data-perms.ps1`.

1. Run Node on `127.0.0.1:8123` with `DATA_DIR=/var/lib/flashcards` and `TRUST_PROXY=1`.
2. Terminate HTTPS with Caddy and allow only ports 22, 80, and 443.
3. Back up `db.json` and `secret.key` daily and copy backups off the server.
4. After restoring a backup, stop the service and run `deploy/post-restore.js --rotate-key` before starting it.

For a manual password reset, stop the service and run `deploy/reset-password.js EMAIL` with the new password on stdin.

## Notes

- Checkout is a prototype with no payment processor.
- There is no self-service password reset, email verification, or account-to-account deck sharing.
- Deck files and backups contain full cards and answers. Treat them as sensitive.
- The JSON store fits a class or small deployment. Move to SQLite or Postgres for larger scale.
