#!/usr/bin/env bash
#
# Snapshot the JSON store and the session signing key.
#
# Run as root (the systemd unit does by default): /var/lib/flashcards is 0700
# for the service user, and backups contain password hashes and the session key,
# so they must not be world-readable. Copy them off the VPS as well.
#
# Usage:
#   sudo DATA_DIR=/var/lib/flashcards BACKUP_DIR=/var/backups/flashcards \
#        /opt/flashcards/deploy/backup.sh
#
# KEEP_DAYS controls local retention. Off-site retention is up to you.

set -euo pipefail

DATA_DIR="${DATA_DIR:-/var/lib/flashcards}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/flashcards}"
KEEP_DAYS="${KEEP_DAYS:-14}"

umask 077
mkdir -p "$BACKUP_DIR"

if [[ ! -s "$DATA_DIR/db.json" ]]; then
	echo "No database at $DATA_DIR/db.json; nothing to back up." >&2
	exit 1
fi

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
stage="$(mktemp -d)"
part="$BACKUP_DIR/.flashcards-$stamp.tar.gz.part"
out="$BACKUP_DIR/flashcards-$stamp.tar.gz"

cleanup() {
	rm -rf "$stage"
	rm -f "$part"
}
trap cleanup EXIT

# db.json is replaced atomically by the server, so a copy is a consistent
# snapshot even while the service is running. Back up secret.key too: without
# it every existing session is invalidated on restore.
install -m 600 "$DATA_DIR/db.json" "$stage/db.json"
if [[ -f "$DATA_DIR/secret.key" ]]; then
	install -m 600 "$DATA_DIR/secret.key" "$stage/secret.key"
fi

tar -czf "$part" -C "$stage" .
mv "$part" "$out"

find "$BACKUP_DIR" -maxdepth 1 -type f -name 'flashcards-*.tar.gz' \
	-mtime "+$KEEP_DAYS" -delete

echo "Wrote $out"
