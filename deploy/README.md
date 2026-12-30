# Deploying Hifz

This is a small single-process Node app with a JSON store. One cheap VPS is
plenty for a class or a few hundred students. The pieces:

- **Caddy** terminates HTTPS on ports 80/443 and proxies to Node.
- **Node** (`server.js`) listens on `127.0.0.1:8123` only.
- **systemd** keeps Node running and creates `/var/lib/flashcards`.
- **db.json + secret.key** are the only state. Back both up.

The commands below are for Debian/Ubuntu. Adjust package names for other
distributions.

---

## 1. DNS

Point an `A` record (and `AAAA` if you have IPv6) at the VPS:

```
flashcards.example.com.  A  203.0.113.10
```

Wait for it to resolve before starting Caddy:

```bash
dig +short flashcards.example.com
```

Caddy needs ports 80 and 443 reachable to obtain the certificate. If you use a
CDN/Cloudflare proxy, either set the record to **DNS only** for the first
certificate issue, or use Caddy's DNS challenge plugin.

## 2. Install Node and Caddy

Node 20 or newer is required. On Ubuntu, NodeSource is the least surprising:

```bash
sudo apt update
sudo apt install -y curl ca-certificates
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node --version
```

Install Caddy from the official repository (see
<https://caddyserver.com/docs/install> for the current commands):

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
  | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
  | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
caddy version
```

## 3. Put the app on the server

From your own machine, run this from the project root and upload everything
**except** `data/`. That folder is the server's live database; copying a
development database over it would wipe real accounts.

```bash
rsync -av --delete --exclude 'data/' --exclude '.git/' ./ \
  you@203.0.113.10:/tmp/flashcards/
```

On Windows, the built-in OpenSSH client can do the same without `rsync`
(PowerShell, from the project root; this deliberately leaves `data/` behind):

```powershell
ssh you@203.0.113.10 "rm -rf /tmp/flashcards && mkdir -p /tmp/flashcards"
scp -r .\app.js .\index.html .\server.js .\styles.css .\README.md .\deploy you@203.0.113.10:/tmp/flashcards/
```

On the server:

```bash
sudo useradd --system --no-create-home --home-dir /opt/flashcards \
  --shell /usr/sbin/nologin flashcards
sudo install -d -o root -g root -m 755 /opt/flashcards
sudo cp -a /tmp/flashcards/. /opt/flashcards/
sudo chown -R root:root /opt/flashcards
sudo find /opt/flashcards -type d -exec chmod 755 {} \;
sudo find /opt/flashcards -type f -exec chmod 644 {} \;
sudo chmod 755 /opt/flashcards/deploy/backup.sh /opt/flashcards/deploy/reset-password.js
rm -rf /tmp/flashcards
```

The service user cannot write the code directory; it only writes
`/var/lib/flashcards`. The unit's `StateDirectory=flashcards` creates that
folder on first start with mode `0700`.

If `command -v node` is not `/usr/bin/node`, edit `ExecStart` in the unit.

## 4. Start the service

```bash
sudo cp /opt/flashcards/deploy/flashcards.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now flashcards
sudo systemctl status flashcards --no-pager
curl -fsS http://127.0.0.1:8123/api/health
```

Expected:

```json
{"ok":true,"users":0,"decks":0}
```

If it fails, read the journal:

```bash
journalctl -u flashcards -n 80 --no-pager
```

Common causes: the path to `node` is wrong, or the app was copied without
`server.js`/`index.html`.

## 5. Turn on HTTPS

```bash
sudo cp /opt/flashcards/deploy/Caddyfile /etc/caddy/Caddyfile
sudo sed -i 's/flashcards\.example\.com/your.domain.example/' /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Open `https://your.domain.example`. Caddy should get a certificate
automatically. Check:

```bash
curl -fsS https://your.domain.example/api/health
```

The Caddyfile pins TLS to ECDSA P-384 (`key_type p384`, CNSA floor instead of
Caddy's P-256 default), sets `TRUST_PROXY`-compatible headers, a 5 MB request
cap, `Strict-Transport-Security`, a same-origin CSP, and overwrites
`X-Forwarded-For` so a client cannot spoof the IP used for rate limiting.

If the certificate fails:

```bash
journalctl -u caddy -n 80 --no-pager
```

Usually DNS is not pointing at the VPS yet, or port 80/443 is blocked by the
cloud firewall.

## 6. Firewall

Only SSH and Caddy's ports should be public. **Never** open 8123.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

Mirror that in your VPS provider's firewall/security group. Node is bound to
`127.0.0.1` as a second line of defence, but do not rely on that alone.

## 7. Backups

The backup script snapshots `db.json` and `secret.key` into a timestamped
`.tar.gz`. Run it daily:

```bash
sudo cp /opt/flashcards/deploy/flashcards-backup.service /etc/systemd/system/
sudo cp /opt/flashcards/deploy/flashcards-backup.timer   /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now flashcards-backup.timer
sudo systemctl start flashcards-backup.service
sudo ls -lh /var/backups/flashcards
systemctl list-timers flashcards-backup.timer
```

On a brand-new install there is no `db.json` until the first account is created,
so the first manual run exits with `No database at .../db.json`. Create your own
account, then run it again. A failed timer after the store exists usually means
the data directory or permissions are wrong: do not ignore it.

`KEEP_DAYS=14` (set in the service unit) removes local archives older than two
weeks. **Copy backups off the VPS.** They contain every account, password hash,
deck and the session signing key, so encrypt them before sending them anywhere:

```bash
# Example: restic/rclone/borg to object storage, or at minimum scp to another host.
```

Test a restore before you need one.

### Restore

```bash
sudo systemctl stop flashcards
sudo rm -rf /tmp/fc-restore && sudo mkdir -p /tmp/fc-restore
sudo tar -xzf /var/backups/flashcards/flashcards-YYYYMMDDTHHMMSSZ.tar.gz \
  -C /tmp/fc-restore
sudo install -o flashcards -g flashcards -m 600 \
  /tmp/fc-restore/db.json /var/lib/flashcards/db.json
sudo install -o flashcards -g flashcards -m 600 \
  /tmp/fc-restore/secret.key /var/lib/flashcards/secret.key
sudo systemctl start flashcards
sudo rm -rf /tmp/fc-restore
```

Restoring `secret.key` keeps existing sessions valid. Restoring without it logs
everyone out but does not affect their passwords.

A restore is a snapshot, not a replay of everything after it. Before starting
the service (with it stopped), run the post-restore step to invalidate sessions
and rotate the signing key:

```bash
sudo -u flashcards node /opt/flashcards/deploy/post-restore.js --rotate-key
```

This bumps every account's `sessionVersion` and replaces `secret.key`; old
tokens stop working. It does not reset passwords. If the backup predates a
password reset or account deletion, reset or remove those accounts now (section
8). The script leaves `*.pre-restore` copies; keep them with the backup.

## 8. Password resets

There is no email flow. For a forgotten password, stop the service first so the
in-memory database cannot overwrite the change, then use the support script:

```bash
sudo systemctl stop flashcards
sudo cp /var/lib/flashcards/db.json /root/db.json.before-reset   # optional backup
read -s -p "New password: " NEWPW; echo
printf '%s' "$NEWPW" | sudo -u flashcards env DATA_DIR=/var/lib/flashcards \
  node /opt/flashcards/deploy/reset-password.js student@example.com
unset NEWPW
sudo systemctl start flashcards
```

Run it as `flashcards`, not root. A root-owned `db.json` would stop the service
from saving. The reset bumps that account's `sessionVersion`, so existing
sessions stop working when the service starts again. Rotate the session key too
if the account was compromised.

This is a manual support process, not a self-service reset. Add email delivery
and a reset-token flow before selling at any volume.

## 9. Updates

```bash
# from your machine, after editing the app
rsync -av --delete --exclude 'data/' --exclude '.git/' ./ \
  you@203.0.113.10:/tmp/flashcards/
```

```bash
# on the server
sudo rsync -a --delete --exclude 'data/' /tmp/flashcards/ /opt/flashcards/
sudo chown -R root:root /opt/flashcards
sudo find /opt/flashcards -type d -exec chmod 755 {} \;
sudo find /opt/flashcards -type f -exec chmod 644 {} \;
sudo chmod 755 /opt/flashcards/deploy/backup.sh /opt/flashcards/deploy/reset-password.js
sudo systemctl restart flashcards
curl -fsS https://your.domain.example/api/health
```

The `chmod` lines matter on every update: files copied from Windows often lose
the executable bits, and the backup unit calls `backup.sh` directly. If you
uploaded with `scp` instead of `rsync`, use the same server-side `rsync` command;
it still overwrites and prunes the code directory from the uploaded copy.

`--delete` is safe here because `data/` is excluded. Never sync your local
`data/` directory to the server.

If you change the Caddyfile:

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

## 10. Logs and health

```bash
journalctl -u flashcards -f        # app
journalctl -u caddy -f             # proxy/TLS
curl -fsS https://your.domain.example/api/health
```

The JSON store is rewritten atomically (`db.json.tmp` then rename), so normal
reads are consistent. It is still a single file: do not run two Node processes
against the same `DATA_DIR`, and do not put it on NFS.

On startup, a missing `db.json` is a fresh store. A malformed or unreadable
`db.json` stops the service instead of starting empty; restore it from a backup
rather than deleting it. Check `journalctl -u flashcards` if the service is
restarting. A `secret.key` that exists but is too short also stops startup;
restore it or delete it (which signs every account out).

## 11. Rotating the session key

Deleting `secret.key` invalidates every session at once. Do this if you think a
key leaked:

```bash
sudo systemctl stop flashcards
sudo cp /var/lib/flashcards/secret.key /root/secret.key.old   # optional
sudo rm /var/lib/flashcards/secret.key
sudo systemctl start flashcards
```

Everyone signs in again. Passwords are unchanged.

## 12. What "server-gated" does and does not mean

The server never sends answers before a student commits:

- `GET /api/decks/:id/study` returns prompts only. Multiple-choice options are
  included (the student must see them); the correct index is not. A list card
  send `itemCount`/`required`, not the items. True/false sends the statement.
  Folder labels are also sent so a recipient can study one book or unit at a
  time; a folder name never carries answer data.
- `POST .../answer` grades true/false and multiple choice on the server and only
  then returns the answer, explanation and correct index.
- `POST .../reveal` returns the answer for question/list cards; for true/false
  and multiple choice it first records a miss.
- Progress is stored per `(user, deck, card key)` and returned as `misses` even
  before a commit; that is history, not the answer.

What this does **not** do:

- A per-deck **Allow export** setting only hides the owner's `.deck`
  button. It is not DRM: the owner already has the full card data, and the
  library backup includes every deck the account owns.
- A signed-in recipient can still read each card's prompt and then call the
  study endpoints to reveal answers one card at a time, at up to 300 calls per
  minute per account. The deck is protected from bulk download and casual
  copying, not from a determined student with a script.
- Share links are single-use: the first account to claim a link gets the copy,
  and later accounts are refused. A link can still be forwarded before the
  intended student claims it, and a buyer can share login credentials. The owner
  cannot revoke one buyer separately; **Stop sharing** revokes every link and
  copy for the deck. If you need per-buyer access, add email-bound invites/grants
  and a purchase record.
- Signup and sign-in limits are per IP. A whole class behind one school NAT can
  exhaust them; raise the limits in `server.js` or create accounts before class.
- There is no self-service password reset or email verification yet. Forgotten
  passwords are a manual support process using `deploy/reset-password.js` (see
  section 8); add email delivery and a reset-token flow before selling at any
  volume.

Use HTTPS. The session cookie is only marked `Secure` when the request arrives
with `X-Forwarded-Proto: https`, which Caddy sets. Set `TRUST_PROXY=1` only when
Node is actually behind a trusted proxy; otherwise clients can spoof the header.
