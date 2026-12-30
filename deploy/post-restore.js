#!/usr/bin/env node
'use strict';

/**
 * Post-restore step for the Hifz backup/restore runbook.
 *
 * Restoring an old db.json/secret.key snapshot can reintroduce sessions and
 * passwords that were revoked or changed after the snapshot. This script
 * invalidates every session by bumping each account's sessionVersion, and can
 * also rotate the signing key. It cannot reset passwords; if the backup predates
 * a password reset, the affected account must be reset/removed by an operator.
 *
 * Run it with the server stopped, then start it:
 *   node deploy/post-restore.js --rotate-key
 *
 * Backups of the previous db.json/secret.key are written next to them as
 * *.pre-restore before anything changes.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const args = process.argv.slice(2);
let dbPath = path.join('data', 'db.json');
let secretPath = path.join('data', 'secret.key');
let rotateKey = false;

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--db') dbPath = args[++i];
  else if (arg === '--secret') secretPath = args[++i];
  else if (arg === '--rotate-key') rotateKey = true;
  else if (arg === '--help' || arg === '-h') {
    console.log('Usage: node deploy/post-restore.js [--db data/db.json] [--secret data/secret.key] [--rotate-key]');
    process.exit(0);
  } else {
    console.error('Unknown argument: ' + arg);
    process.exit(1);
  }
}

if (!fs.existsSync(dbPath)) {
  console.error('Database not found: ' + dbPath);
  process.exit(1);
}

let db;
try {
  db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
} catch (e) {
  console.error('Could not read ' + dbPath + ': ' + e.message);
  process.exit(1);
}
if (!db || typeof db !== 'object' || !Array.isArray(db.users)) {
  console.error(dbPath + ' is not a Hifz database (missing users array).');
  process.exit(1);
}

const dbBackup = dbPath + '.pre-restore';
fs.copyFileSync(dbPath, dbBackup);
fs.chmodSync(dbBackup, 0o600);

let rotatedSecret = null;
if (rotateKey) {
  if (!fs.existsSync(secretPath)) {
    console.error('Secret key not found: ' + secretPath);
    process.exit(1);
  }
  const oldSecret = fs.readFileSync(secretPath);
  if (oldSecret.length < 32) {
    console.error('secret.key is too short; refusing to rotate it.');
    process.exit(1);
  }
  rotatedSecret = crypto.randomBytes(32);
  const secretBackup = secretPath + '.pre-restore';
  fs.copyFileSync(secretPath, secretBackup);
  fs.chmodSync(secretBackup, 0o600);
}

for (const user of db.users) {
  if (!user || typeof user !== 'object') continue;
  const current = Number.isFinite(user.sessionVersion) ? user.sessionVersion : 0;
  user.sessionVersion = current + 1;
}

const tmpDb = dbPath + '.tmp';
fs.writeFileSync(tmpDb, JSON.stringify(db, null, 2));
fs.renameSync(tmpDb, dbPath);
fs.chmodSync(dbPath, 0o600);

if (rotatedSecret) {
  const tmpSecret = secretPath + '.tmp';
  fs.writeFileSync(tmpSecret, rotatedSecret);
  fs.renameSync(tmpSecret, secretPath);
  fs.chmodSync(secretPath, 0o600);
}

console.log('Post-restore step complete. Server stopped?');
console.log('Bumped sessionVersion for ' + db.users.length + ' account(s); every existing session is now invalid.');
if (rotatedSecret) {
  console.log('Rotated the signing key. Restart the server to load it.');
} else {
  console.log('Restart the server so it re-reads the bumped session versions.');
}
console.log('This does not reset passwords. If the backup predates a password reset or account deletion, handle those accounts now.');
console.log('Backups: ' + dbBackup + (rotatedSecret ? ', ' + secretPath + '.pre-restore' : ''));