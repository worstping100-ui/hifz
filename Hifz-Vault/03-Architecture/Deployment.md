---
title: "Deployment"
status: documented
tags: [architecture, operations, deployment]
created: 2026-11-29
updated: 2026-12-23
---
Production is one VPS where Caddy terminates HTTPS and proxies to a loopback-only Node process under systemd. A daily systemd timer snapshots the JSON store and the session signing key.

## Topology

```mermaid
graph LR
  U[Student browser] -->|HTTPS 443| C[Caddy 2]
  C -->|127.0.0.1:8123| N[node /opt/flashcards/server.js]
  N --> S[/var/lib/flashcards<br/>db.json + secret.key + uploads/]
  T["flashcards-backup.timer<br/>03:15 daily"] --> B[deploy/backup.sh]
  B --> S
  B --> R[/var/backups/flashcards<br/>14-day retention/]
```

`deploy/README.md` states the design: Caddy owns ports 80 and 443, Node listens on `127.0.0.1` only, systemd owns the process and `/var/lib/flashcards`, and the only state is `db.json` plus `secret.key`.

## Caddy

From `deploy/Caddyfile`:

- Site name is the placeholder `flashcards.example.com`; replace it with the real domain.
- `encode zstd gzip`.
- `request_body` is capped at 5 MB, above the app's 4 MiB JSON body limit.
- Headers: `-Server`, HSTS `max-age=31536000`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
- CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`.
- `reverse_proxy 127.0.0.1:8123` with `header_up X-Forwarded-For {remote_host}`, so a client-supplied value cannot survive when `TRUST_PROXY=1`.

DNS needs an `A` record for the domain, optionally `AAAA`, and open ports 80 and 443 for certificate issuance. With Cloudflare proxying, use DNS-only until the certificate exists or add a DNS-challenge plugin.

> [!warning] Never open port 8123
> Only SSH, 80/tcp and 443/tcp should be public. Exposing 8123 bypasses Caddy's TLS and headers.

## systemd

`deploy/flashcards.service`:

- Runs as user and group `flashcards`, `WorkingDirectory=/opt/flashcards`.
- Sets `HOST=127.0.0.1`, `PORT=8123`, `DATA_DIR=/var/lib/flashcards`, `TRUST_PROXY=1`.
- `ExecStart=/usr/bin/node /opt/flashcards/server.js`, `Restart=on-failure`, `RestartSec=3`, `TimeoutStopSec=10`.
- `StateDirectory=flashcards`, `StateDirectoryMode=0700`, `UMask=0077`.
- Hardening: `NoNewPrivileges`, `PrivateTmp`, `ProtectSystem=strict`, `ProtectHome`, `ProtectKernelTunables`, `ProtectKernelModules`, `ProtectControlGroups`, `RestrictSUIDSGID`, `LockPersonality`, `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX`.

The install steps make the code root-owned (755 directories, 644 files). `/var/lib/flashcards` is the only writable path.

## Backup

- `flashcards-backup.service`: oneshot, `DATA_DIR=/var/lib/flashcards`, `BACKUP_DIR=/var/backups/flashcards`, `KEEP_DAYS=14`, `UMask=0077`, `Nice=10`, idle I/O class.
- `flashcards-backup.timer`: `OnCalendar=*-*-* 03:15:00`, `Persistent=true`, `RandomizedDelaySec=15m`.
- `backup.sh`: `set -euo pipefail`, `umask 077`, refuses a missing or empty `db.json`, stamps UTC time, stages in `mktemp -d`, copies `db.json` and `secret.key` with mode 600, writes a `.tar.gz` through a `.part` file then renames it, deletes archives older than `KEEP_DAYS`, and cleans up with a `trap`.

Copying backups off the VPS and encrypting them is the operator's job. They contain every account, password hash, deck and the session key. Restore steps are in `deploy/README.md`; see [[Backup-and-Restore]].

## Install and update

`deploy/README.md` describes Debian/Ubuntu:

1. Point DNS at the VPS.
2. Install Node 20 or newer and Caddy.
3. Upload the project root with `rsync -av --delete --exclude 'data/' --exclude '.git/'`, or use the PowerShell fallback.
4. Install to `/opt/flashcards`, owned by root, with `backup.sh` and `reset-password.js` executable.
5. Copy the unit, then `systemctl enable --now flashcards`.
6. Copy the Caddyfile, validate it, reload Caddy.
7. Open only SSH, 80 and 443 in the firewall.
8. Install the backup units and enable the timer.

> [!warning] The PowerShell upload example is incomplete
> The `scp` line in `deploy/README.md` copies only `app.js`, `index.html`, `server.js`, `styles.css`, `README.md` and `deploy`. The app now also needs `app.html`, `learning.js`, `plans.js`, the remaining client scripts and styles, fonts and marks. Use the `rsync` command, or extend the file list, or the server will start without the app shell and its assets.

Updates repeat the upload, the ownership and mode fixes, then `systemctl restart flashcards` and a health check. `--delete` is safe only because `data/` is excluded.

## Static Netlify preview

`netlify-static-demo/`:

- `netlify.toml` sets `publish = "."` and an empty build command.
- `_redirects` sends everything to `/index.html` with status 200.
- `index.html` loads `demo-data.js`, `api-shim.js`, `sounds.js`, `feedback.js` and `app.js`.
- `api-shim.js` keeps progress and streak in `localStorage` under `hifz-netlify-demo-v1`; uploads, signup and login are rejected.

Drag the folder to Netlify Drop, or serve it locally with any static server.

> [!warning] Public answers
> `demo-data.js` contains card answers and is downloadable. Use this build only as a public preview. See [[ADR-0006-Static-Netlify-Demo-with-API-Shim]].

## Password reset

There is no email flow. Stop the service, then run `deploy/reset-password.js` as the `flashcards` user with the new password on stdin:

```bash
sudo systemctl stop flashcards
read -s -p "New password: " NEWPW; echo
printf '%s' "$NEWPW" | sudo -u flashcards env DATA_DIR=/var/lib/flashcards \
  node /opt/flashcards/deploy/reset-password.js student@example.com
unset NEWPW
sudo systemctl start flashcards
```

Existing sessions are stateless and survive a password change; rotate `secret.key` too if the account was compromised. See [[Password-Handling]].

## Health check

```bash
curl -fsS http://127.0.0.1:8123/api/health
curl -fsS https://your.domain.example/api/health
```

Both return JSON shaped like `{"ok":true,"users":12,"decks":9}`. Logs are `journalctl -u flashcards` and `journalctl -u caddy`.

> [!note] Scope
> This note describes what the files in `deploy/` install. The current state of any live VPS is not visible from this repository.

## Related
- [[Home]]
- [[Environments]]
- [[Monitoring-and-Logging]]
- [[Backup-Security]]
- [[Tech-Stack]]
