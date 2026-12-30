#!/usr/bin/env node
/*
 * Reset one account's password directly in db.json.
 *
 * This is a support tool, not an HTTP endpoint. Stop the service first: the
 * running server keeps the database in memory and will overwrite your change
 * the next time it saves. Run it as the service user so db.json stays owned by
 * the account the service runs as.
 *
 *   sudo systemctl stop flashcards
 *   read -s -p "New password: " NEWPW; echo
 *   printf '%s' "$NEWPW" | sudo -u flashcards DATA_DIR=/var/lib/flashcards \
 *     node /opt/flashcards/deploy/reset-password.js student@example.com
 *   unset NEWPW
 *   sudo systemctl start flashcards
 *
 * Resetting the password bumps the account's sessionVersion, so every existing
 * session for that account is invalidated on the next start. Rotate secret.key
 * to invalidate sessions for all accounts at once.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dataDir = process.env.DATA_DIR || '/var/lib/flashcards';
const dbFile = path.join(dataDir, 'db.json');
const email = String(process.argv[2] || '').trim().toLowerCase();

if (!email) {
  console.error('Usage: DATA_DIR=/var/lib/flashcards node deploy/reset-password.js EMAIL < new-password');
  process.exit(2);
}

let db;
try {
  db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
} catch (e) {
  console.error('Could not read ' + dbFile + ': ' + e.message);
  console.error('Stop the service first, and check DATA_DIR.');
  process.exit(1);
}

const users = Array.isArray(db.users) ? db.users : [];
const user = users.find((u) => u.email === email);
if (!user) {
  console.error('No account for ' + email);
  process.exit(1);
}

let password;
try {
  password = fs.readFileSync(0, 'utf8').replace(/\r?\n$/, '');
} catch (e) {
  console.error('Could not read the new password from stdin: ' + e.message);
  process.exit(1);
}

if (password.length < 8 || password.length > 200) {
  console.error('Password must be 8 to 200 characters.');
  process.exit(1);
}

// Match server.js: scryptSync(password, salt, 64), salt is 16 random bytes hex.
const salt = crypto.randomBytes(16).toString('hex');
user.salt = salt;
user.hash = crypto.scryptSync(password, salt, 64).toString('hex');
const currentVersion = Number.isInteger(user.sessionVersion) && user.sessionVersion >= 0
  ? user.sessionVersion
  : 0;
user.sessionVersion = currentVersion + 1;

const tmp = dbFile + '.tmp';
try {
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, dbFile);
} catch (e) {
  try { fs.unlinkSync(tmp); } catch (ignored) { /* nothing to clean up */ }
  console.error('Could not write ' + dbFile + ': ' + e.message);
  process.exit(1);
}

console.log('Password reset for ' + email + '.');
console.log('Start the service again. Existing sessions for this account are invalidated.');
