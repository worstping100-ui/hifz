'use strict';

/*
 * Hifz server — zero dependencies, Node built-ins only.
 *
 *   node server.js                 → http://127.0.0.1:8123
 *   PORT=8080 HOST=0.0.0.0 node server.js
 *
 * Adds accounts on top of the local-first app:
 *   - decks live on the server, owned by the account that created them
 *   - only the owner can open, change, export or delete a deck
 *
 * localStorage on the client stays as the offline working copy.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Learning = require('./learning.js');

const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SECRET_FILE = path.join(DATA_DIR, 'secret.key');

const PORT = Number(process.env.PORT || 8123);
const HOST = process.env.HOST || '127.0.0.1';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const COOKIE = 'fc_sid';
const SESSION_DAYS = 30;
const MAX_BODY = 4 * 1024 * 1024;

function positiveEnvInt(name, fallback) {
  const value = parseInt(process.env[name], 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const LIMITS = {
  decksPerUser: positiveEnvInt('MAX_DECKS_PER_USER', 100),
  cardsPerUser: positiveEnvInt('MAX_CARDS_PER_USER', 20000),
  userStorageBytes: positiveEnvInt('MAX_USER_STORAGE_BYTES', 16 * 1024 * 1024),
  deckWritesPerMin: positiveEnvInt('MAX_DECK_WRITES_PER_MIN', 120),
  uploadBytes: positiveEnvInt('MAX_UPLOAD_BYTES', 2 * 1024 * 1024),
  uploadUserBytes: positiveEnvInt('MAX_UPLOAD_USER_BYTES', 20 * 1024 * 1024),
  uploadTotalBytes: positiveEnvInt('MAX_UPLOAD_TOTAL_BYTES', 200 * 1024 * 1024),
  uploadsPerUser: positiveEnvInt('MAX_UPLOADS_PER_USER', 250),
  exportMaxBytes: positiveEnvInt('MAX_EXPORT_BYTES', 40 * 1024 * 1024),
  readsPerMin: positiveEnvInt('MAX_READS_PER_MIN', 120),
  studyDuePage: positiveEnvInt('MAX_STUDY_DUE_PAGE', 5000),
};

const REVIEW_RETENTION_DAYS = positiveEnvInt('REVIEW_RETENTION_DAYS', 180);
const MAX_REVIEWS = positiveEnvInt('MAX_REVIEWS', 50000);
const MAX_IMAGE_DIMENSION = positiveEnvInt('MAX_IMAGE_DIMENSION', 4096);
const MAX_IMAGE_PIXELS = positiveEnvInt('MAX_IMAGE_PIXELS', 16 * 1024 * 1024);

const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
function safeKey(value) {
  const key = String(value == null ? '' : value);
  return /^[\w-]{1,64}$/.test(key) && !RESERVED_KEYS.has(key) &&
    !Object.prototype.hasOwnProperty.call(Object.prototype, key);
}

// Demo Mode: visitors without an account see every deck, but may study only
// this slice. A deck can narrow it with `demo: { chapters, exams }`; a card
// with `demoFree: true` unlocks its whole chapter (sections are plain strings).
const DEMO = {
  chapters: 2,
  pastExams: 1,
  maxDeckChapters: 20,
  maxDeckExams: 20,
};

/* ------------------------------------------------------------------ store */

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

let uploadTotalBytes = 0;
try {
  for (const name of fs.readdirSync(UPLOAD_DIR)) {
    try {
      const stat = fs.statSync(path.join(UPLOAD_DIR, name));
      if (stat.isFile()) uploadTotalBytes += stat.size;
    } catch (e) { /* ignore a file that vanished during scan */ }
  }
} catch (e) { /* upload dir was just created */ }

function readJson(file, fallback) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (e) {
    // A missing file is a first run. Anything else (permissions, a directory,
    // a disk error) must stop startup rather than start with an empty store.
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    throw new Error(
      'Could not parse ' + file + ': ' + e.message +
      '. Restore it from a backup; refusing to start with an empty store.'
    );
  }
}

function writeJson(file, value) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

let secret;
if (fs.existsSync(SECRET_FILE)) {
  secret = fs.readFileSync(SECRET_FILE);
  if (secret.length < 32) {
    throw new Error(
      'secret.key is missing or too short. Restore it from a backup, or delete it ' +
      'to generate a new one (this signs every account out).'
    );
  }
} else {
  secret = crypto.randomBytes(32);
  fs.writeFileSync(SECRET_FILE, secret);
  fs.chmodSync(SECRET_FILE, 0o600);
}

const db = readJson(DB_FILE, { users: [], decks: [] });
if (!db || typeof db !== 'object' || Array.isArray(db)) {
  throw new Error('db.json is not a flashcards store. Restore it from a backup.');
}
// Older stores may lack these arrays; a field that exists but has the wrong
// shape is a corrupt store, not something to silently discard.
['users', 'decks', 'progress', 'reviews', 'uploads'].forEach((key) => {
  if (db[key] !== undefined && !Array.isArray(db[key])) {
    throw new Error('db.json has an invalid "' + key + '" field. Restore it from a backup.');
  }
});
if (!Array.isArray(db.users)) db.users = [];
if (!Array.isArray(db.decks)) db.decks = [];
// Per-account study history: { userId, deckId, key, misses, lastAt, due, interval, reps }
//   misses   how often the card was missed since it was last got right
//   due      when the card is next due for review (ms epoch; 0 = due now)
//   interval gap in days until the next review after a correct answer
//   reps     consecutive correct answers since the last miss
// Older stores have records without the schedule fields; those are treated as
// due immediately when they carry misses, and as never-studied otherwise.
if (!Array.isArray(db.progress)) db.progress = [];
// Append-only learning evidence. Account schedules remain in db.progress;
// these events preserve first-attempt rating and response time.
if (!Array.isArray(db.reviews)) db.reviews = [];
if (!Array.isArray(db.uploads)) db.uploads = [];
// Uploads that nothing references are garbage; give unattached uploads a day
// to be linked to a card before reaping them.
const ORPHAN_UPLOAD_GRACE_MS = 24 * 60 * 60 * 1000;
function pruneReviewsIfNeeded() {
  if (!Array.isArray(db.reviews) || db.reviews.length === 0) return false;
  const cutoff = now() - REVIEW_RETENTION_DAYS * 864e5;
  const oldest = db.reviews[0].at;
  if (db.reviews.length <= MAX_REVIEWS && Number.isFinite(oldest) && oldest >= cutoff) return false;
  const before = db.reviews.length;
  db.reviews = db.reviews
    .filter((r) => r && Number.isFinite(r.at) && r.at >= cutoff)
    .sort((a, b) => a.at - b.at)
    .slice(-MAX_REVIEWS);
  return db.reviews.length !== before;
}

function hardenDataPermissions() {
  const targets = [
    [DATA_DIR, 0o700],
    [DB_FILE, 0o600],
    [SECRET_FILE, 0o600],
    [UPLOAD_DIR, 0o700],
  ];
  for (const [file, mode] of targets) {
    try { fs.chmodSync(file, mode); } catch (e) {
      if (e.code !== 'ENOENT' && e.code !== 'EPERM' && e.code !== 'EINVAL' && e.code !== 'EACCES') throw e;
    }
  }
}

const persist = () => {
  pruneReviewsIfNeeded();
  writeJson(DB_FILE, db);
  try { fs.chmodSync(DB_FILE, 0o600); } catch (e) { /* Windows or a read-only mount */ }
};

/* --------------------------------------------------------------- helpers */

const uid = () => crypto.randomUUID();
const now = () => Date.now();

pruneReviewsIfNeeded();
hardenDataPermissions();
pruneOrphanUploads(ORPHAN_UPLOAD_GRACE_MS);

const publicUser = (u) => ({ id: u.id, email: u.email, streak: streakForClient(u) });

/** The caller's own data, with image bytes embedded. No hashes, sessions, or other users. */
function accountExport(user) {
  const decks = db.decks.filter((d) => d.ownerId === user.id);
  const progress = db.progress.filter((p) => p.userId === user.id);
  const reviews = db.reviews.filter((r) => r.userId === user.id);
  const uploads = db.uploads.filter((u) => u && u.userId === user.id);
  const files = {};
  let bytes = 0;
  let truncated = false;
  for (const item of uploads) {
    if (!item || !item.name) continue;
    try {
      const buf = fs.readFileSync(path.join(UPLOAD_DIR, item.name));
      if (bytes + buf.length > LIMITS.exportMaxBytes) {
        truncated = true;
        break;
      }
      files[item.name] = buf.toString('base64');
      bytes += buf.length;
    } catch (e) {
      // A missing file stays listed in uploads but is not in files.
    }
  }
  return {
    format: 'hifz-account-export',
    version: 1,
    exportedAt: new Date().toISOString(),
    user: publicUser(user),
    decks: decks.map((d) => Object.assign({}, d, {
      cards: Array.isArray(d.cards) ? d.cards : [],
    })),
    progress,
    reviews,
    uploads: uploads.map((u) => ({ name: u.name, size: u.size, at: u.at })),
    files,
    truncated,
  };
}

function hashPassword(password, salt) {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { salt: useSalt, hash: hash };
}

const DUMMY_PASSWORD = hashPassword('dummy-password-for-timing');

function verifyPassword(password, salt, expectedHex) {
  const attempt = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (expected.length !== attempt.length) return false;
  return crypto.timingSafeEqual(expected, attempt);
}

const sign = (value) => crypto.createHmac('sha256', secret).update(value).digest('base64url');
const sessionVersion = (u) => (u && Number.isInteger(u.sessionVersion) && u.sessionVersion >= 0
  ? u.sessionVersion
  : 0);

function makeSession(user) {
  const userId = user.id;
  const exp = now() + SESSION_DAYS * 864e5;
  const payload = userId + '.' + exp;
  return payload + '.' + sign(userId + '.' + sessionVersion(user) + '.' + exp);
}

function readSession(token) {
  if (!token) return null;
  const parts = String(token).split('.');
  if (parts.length !== 3) return null;
  const [userId, exp, sig] = parts;
  if (!userId || !exp) return null;
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  const expected = sign(userId + '.' + sessionVersion(user) + '.' + exp);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  if (!Number.isFinite(Number(exp)) || Number(exp) < now()) return null;
  return user;
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie;
  if (!header) return out;
  header.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i < 0) return;
    const name = part.slice(0, i).trim();
    const raw = part.slice(i + 1).trim();
    try { out[name] = decodeURIComponent(raw); }
    catch (e) { out[name] = raw; }  // a corrupt cookie is just a signed-out visitor
  });
  return out;
}

function setCookie(res, value, maxAgeSeconds, req) {
  const bits = [COOKIE + '=' + value, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (maxAgeSeconds === 0) bits.push('Max-Age=0');
  else if (maxAgeSeconds) bits.push('Max-Age=' + maxAgeSeconds);
  // Behind Caddy/nginx the browser talks HTTPS even though Node sees http, so
  // mark the session cookie Secure whenever the original request was secure.
  const forwarded = req && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  if (forwarded === 'https' || (req && req.socket && req.socket.encrypted)) bits.push('Secure');
  res.setHeader('Set-Cookie', bits.join('; '));
}

/** The browser's IP, respecting a reverse proxy only when explicitly trusted. */
function clientIp(req) {
  if (TRUST_PROXY) {
    // Proxies append the address they saw, so the last entry is the one our
    // own proxy added. Earlier entries are attacker-controlled header text.
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress || 'unknown';
}

/** Browser state-changing calls must be same-origin JSON. */
function sameOriginRequest(req) {
  if (String(req.headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  let parsed;
  try { parsed = new URL(origin); } catch (e) { return false; }
  const host = String(req.headers.host || '').toLowerCase();
  if (!host || parsed.host.toLowerCase() !== host) return false;
  // TLS-terminating proxies send https here; match setCookie's behavior.
  const forwarded = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const proto = forwarded || (req.socket && req.socket.encrypted ? 'https' : 'http');
  return parsed.protocol === proto + ':';
}

function uploadUsage(userId) {
  let bytes = 0;
  let count = 0;
  for (const item of db.uploads) {
    if (!item || item.userId !== userId) continue;
    bytes += Number(item.size) || 0;
    count += 1;
  }
  return { bytes: bytes, count: count };
}

function send(res, status, data, extraHeaders) {
  const body = JSON.stringify(data);
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  }, extraHeaders || {}));
  res.end(body);
}

function fail(res, status, message) {
  send(res, status, { error: message });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let done = false;
    const chunks = [];
    const fail = (err) => {
      if (done) return;
      done = true;
      reject(err);
    };
    req.on('data', (chunk) => {
      if (done) return;
      size += chunk.length;
      if (size > MAX_BODY) {
        chunks.length = 0;
        fail(Object.assign(new Error('Payload too large'), { status: 413 }));
        return; // keep draining so the client can read the 413 response
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (done) return;
      done = true;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
          return;
        }
        resolve(parsed);
      } catch (e) { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); }
    });
    req.on('error', (err) => fail(err));
  });
}

/* --------------------------------------------------------- rate limiting */

const buckets = new Map();
const MAX_RATE_BUCKETS = 10000;

function rateLimited(key, limit, windowMs) {
  const t = now();
  if (buckets.size > MAX_RATE_BUCKETS) {
    for (const [k, entry] of buckets) {
      if (entry.reset < t) buckets.delete(k);
    }
    // Expiry is the normal path; the bound only matters if keys churn faster
    // than windows close. Oldest insertion is the cheapest thing to drop.
    while (buckets.size > MAX_RATE_BUCKETS) {
      buckets.delete(buckets.keys().next().value);
    }
  }
  const entry = buckets.get(key);
  if (!entry || entry.reset < t) {
    buckets.set(key, { count: 1, reset: t + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

/* Account-scoped login throttling. Per-IP limits stop one source; this stops
 * many IPs guessing one account. It is in memory and resets on restart. */
const loginFailures = new Map();
const LOGIN_MAX_FAILURES = 10;
const LOGIN_FAILURE_WINDOW = 15 * 60 * 1000;
const MAX_LOGIN_KEYS = 10000;

function loginThrottled(email) {
  const entry = loginFailures.get(email);
  if (!entry) return false;
  if (entry.reset < now()) {
    loginFailures.delete(email);
    return false;
  }
  return entry.count >= LOGIN_MAX_FAILURES;
}

function noteLoginFailure(email) {
  const t = now();
  if (loginFailures.size > MAX_LOGIN_KEYS) {
    for (const [key, entry] of loginFailures) {
      if (entry.reset < t) loginFailures.delete(key);
    }
    while (loginFailures.size > MAX_LOGIN_KEYS) {
      loginFailures.delete(loginFailures.keys().next().value);
    }
  }
  const entry = loginFailures.get(email);
  if (!entry || entry.reset < t) {
    loginFailures.set(email, { count: 1, reset: t + LOGIN_FAILURE_WINDOW });
  } else {
    entry.count += 1;
  }
}

function clearLoginFailures(email) {
  loginFailures.delete(email);
}

/* ------------------------------------------------------------ validation */

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

const IMAGE_MAGIC = {
  jpg: [0xff, 0xd8, 0xff],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  gif: [0x47, 0x49, 0x46, 0x38],
};

/** The bytes must match the claimed image type; a MIME prefix alone can lie. */
function imageBytesMatch(ext, buf) {
  if (ext === 'webp') {
    return buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' &&
      buf.toString('latin1', 8, 12) === 'WEBP';
  }
  const magic = IMAGE_MAGIC[ext];
  return !!magic && magic.every((byte, i) => buf[i] === byte);
}

function readUint16(buf, offset, little) {
  return little ? buf.readUInt16LE(offset) : buf.readUInt16BE(offset);
}

function readUint32(buf, offset, little) {
  return little ? buf.readUInt32LE(offset) : buf.readUInt32BE(offset);
}

function readUint24LE(buf, offset) {
  return buf[offset] + buf[offset + 1] * 256 + buf[offset + 2] * 65536;
}

/**
 * Read the pixel dimensions from an image header so a tiny file cannot demand
 * a huge allocation when a browser decodes it. Returns null when the header is
 * missing or not a layout this app accepts. Uploads fail closed.
 */
function imageDimensions(buf, ext) {
  if (ext === 'png') {
    if (buf.length < 24 || buf.toString('latin1', 12, 16) !== 'IHDR') return null;
    return { width: readUint32(buf, 16, false), height: readUint32(buf, 20, false) };
  }
  if (ext === 'gif') {
    if (buf.length < 10) return null;
    return { width: readUint16(buf, 6, true), height: readUint16(buf, 8, true) };
  }
  if (ext === 'jpeg') {
    let off = 2;
    while (off + 1 < buf.length) {
      if (buf[off] !== 0xFF) { off += 1; continue; }
      while (off < buf.length && buf[off] === 0xFF) off += 1;
      const marker = buf[off];
      off += 1;
      if (marker === 0xD8 || marker === 0xD9) continue;
      if (marker >= 0xD0 && marker <= 0xD7 || marker === 0x01) continue;
      if (marker === 0xDA) return null; // start of scan, no SOF here
      if (off + 2 > buf.length) return null;
      const segLen = readUint16(buf, off, false);
      if (segLen < 2) return null;
      const isSof = marker >= 0xC0 && marker <= 0xCF &&
        marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC;
      if (isSof) {
        if (off + 7 > buf.length) return null;
        return {
          width: readUint16(buf, off + 5, false),
          height: readUint16(buf, off + 3, false),
        };
      }
      off += segLen;
    }
    return null;
  }
  if (ext === 'webp') {
    if (buf.toString('latin1', 0, 4) !== 'RIFF' ||
        buf.toString('latin1', 8, 12) !== 'WEBP') return null;
    let off = 12;
    let width = 0;
    let height = 0;
    let found = false;
    while (off + 8 <= buf.length) {
      const fourcc = buf.toString('latin1', off, off + 4);
      const size = readUint32(buf, off + 4, true);
      const data = off + 8;
      if (data + size > buf.length) return null;
      if (fourcc === 'VP8X') {
        if (size < 10) return null;
        // A canvas can be smaller than a frame (or a later frame can be
        // larger); use the largest declared dimension so a small header
        // cannot hide a large allocation.
        width = Math.max(width, readUint24LE(buf, data + 4) + 1);
        height = Math.max(height, readUint24LE(buf, data + 7) + 1);
        found = true;
      } else if (fourcc === 'VP8L') {
        if (size < 8 || buf[data] !== 0x2f) return null;
        const bits = readUint32(buf, data + 1, true);
        width = Math.max(width, (bits & 0x3fff) + 1);
        height = Math.max(height, ((bits >>> 14) & 0x3fff) + 1);
        found = true;
      } else if (fourcc === 'VP8 ') {
        // Keyframe frame header: start code, then a 3-byte tag with the
        // 14-bit dimensions. Reject if the shape is not what we expect.
        if (size < 9 || buf.readUInt16LE(data + 2) !== 0x9d01 || buf[data + 4] !== 0x2a) return null;
        width = Math.max(width, readUint16(buf, data + 5, true) & 0x3fff);
        height = Math.max(height, readUint16(buf, data + 7, true) & 0x3fff);
        found = true;
      }
      off = data + size + (size % 2);
    }
    return found ? { width, height } : null;
  }
  return null;
}

const MAX_SECTIONS = 40;

/** One normalised section label, or '' when there is nothing usable. */
function cleanSection(value) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

/**
 * A deck's ordered section list, de-duplicated case-insensitively. Card labels
 * are folded in so a deck shared or synced by an older build still groups.
 */
function deckSectionList(deck) {
  const out = [];
  const add = (value) => {
    const name = cleanSection(value);
    if (!name) return;
    if (out.some((x) => x.toLowerCase() === name.toLowerCase())) return;
    if (out.length >= MAX_SECTIONS) return;
    out.push(name);
  };
  const sections = deck && Array.isArray(deck.sections) ? deck.sections : [];
  const cards = deck && Array.isArray(deck.cards) ? deck.cards : [];
  sections.forEach(add);
  // Exam cards live under the "Past final exams" path, not in the chapter
  // list, so their section labels are not folded into the sections.
  cards.forEach((c) => {
    if (c && !c.exam) add(c.section);
  });
  return out;
}

/** Dedupe and clean a list of section names, capped like deckSectionList. */
function cleanSectionList(values) {
  const out = [];
  (Array.isArray(values) ? values : []).forEach((value) => {
    const name = cleanSection(value);
    if (!name) return;
    if (out.some((x) => x.toLowerCase() === name.toLowerCase())) return;
    if (out.length >= MAX_SECTIONS) return;
    out.push(name);
  });
  return out;
}

/** One non-negative integer limit, falling back to the global demo default. */
function demoLimit(value, fallback, max) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
}

function demoConfig(deck) {
  const raw = deck && deck.demo && typeof deck.demo === 'object' ? deck.demo : {};
  return {
    chapters: demoLimit(raw.chapters, DEMO.chapters, DEMO.maxDeckChapters),
    exams: demoLimit(raw.exams, DEMO.pastExams, DEMO.maxDeckExams),
  };
}

/** Highest leading year wins; labels without a year keep declared order. */
function examYearRank(name) {
  const m = String(name).match(/(?:19|20)\d{2}/);
  return m ? parseInt(m[0], 10) : -1;
}

/** Same year order: general, inside, outside, second attempt. */
function examAttemptRank(name) {
  const text = String(name);
  if (/ثاني|تاني/.test(text)) return 3;
  if (/داخل/.test(text)) return 1;
  if (/خارج/.test(text)) return 2;
  return 0;
}

/**
 * The slice a visitor may study. Chapters follow deckSectionList order; exams
 * are newest year first. `demoFree` on a card unlocks its whole chapter.
 */
function demoProjection(deck) {
  const cards = Array.isArray(deck && deck.cards) ? deck.cards : [];
  const cfg = demoConfig(deck);
  const declaredChapters = deckSectionList(deck);
  const examNames = cleanSectionList(
    (Array.isArray(deck.examSections) ? deck.examSections : []).concat(
      cards.filter((c) => c && c.exam && c.section).map((c) => c.section)
    )
  );
  const exams = examNames.slice().sort((a, b) => {
    const ra = examYearRank(a);
    const rb = examYearRank(b);
    if (ra !== rb) return rb - ra;
    const aa = examAttemptRank(a);
    const ab = examAttemptRank(b);
    if (aa !== ab) return aa - ab;
    // Unknown labels have no year: the last declared one is the newest.
    return examNames.indexOf(b) - examNames.indexOf(a);
  });
  const freeChapters = new Set(
    cards.filter((c) => c && c.demoFree && c.section)
      .map((c) => cleanSection(c.section).toLowerCase())
  );
  const chapters = declaredChapters.filter((name, i) =>
    i < cfg.chapters || freeChapters.has(name.toLowerCase()));
  const chapterSet = new Set(chapters.map((x) => x.toLowerCase()));
  const examSet = new Set(exams.slice(0, cfg.exams).map((x) => x.toLowerCase()));

  const cardKeys = new Set();
  const keyCounts = new Map();
  const lockedChapters = new Map();
  const lockedExams = new Map();
  for (const c of cards) {
    if (!c) continue;
    if (c.key != null) keyCounts.set(c.key, (keyCounts.get(c.key) || 0) + 1);
    const section = cleanSection(c.section);
    if (c.exam) {
      if (examSet.has(section.toLowerCase())) cardKeys.add(c.key);
      else if (section) lockedExams.set(section, (lockedExams.get(section) || 0) + 1);
      continue;
    }
    if (section && chapterSet.has(section.toLowerCase())) cardKeys.add(c.key);
    // Unfiled cards are a loose group at the end; unlock them only with room.
    else if (!section && cfg.chapters > declaredChapters.length) cardKeys.add(c.key);
    else if (section) lockedChapters.set(section, (lockedChapters.get(section) || 0) + 1);
  }
  // A duplicated key makes a locked and an unlocked card indistinguishable.
  // Refuse to unlock any key that appears more than once.
  for (const [key, count] of keyCounts) {
    if (count > 1) cardKeys.delete(key);
  }

  return {
    chapters: chapters,
    exams: exams.slice(0, cfg.exams),
    lockedChapters: declaredChapters
      .filter((x) => !chapterSet.has(x.toLowerCase()))
      .map((name) => ({ name: name, cardCount: lockedChapters.get(name) || 0 })),
    lockedExams: exams.slice(cfg.exams)
      .map((name) => ({ name: name, cardCount: lockedExams.get(name) || 0 })),
    cardKeys: cardKeys,
    config: cfg,
    totalCards: cards.length,
    totalChapters: declaredChapters.length,
    totalExams: exams.length,
  };
}

/** Merge a demo row field-wise, keeping the largest schedule value per field. */
function mergeProgressState(existing, incoming) {
  if (!existing) return incoming;
  const fields = ['misses', 'due', 'interval', 'reps', 'lastAt'];
  const num = (v) => (Number.isFinite(v) ? v : 0);
  const merged = Object.assign({}, existing, incoming);
  let changed = false;
  for (const field of fields) {
    const a = num(existing[field]);
    const best = Math.max(a, num(incoming[field]));
    if (best !== a) {
      merged[field] = best;
      changed = true;
    } else if (merged[field] !== existing[field]) {
      // The incoming object overwrote an equal/absent field; restore the
      // existing value so the merged row keeps the higher reps/interval.
      merged[field] = existing[field];
    }
  }
  return changed ? merged : existing;
}

/** A row with FSRS state is real review progress; demo/local rows have counters only. */
function hasFsrs(row) {
  return row && (row.stability !== undefined || row.difficulty !== undefined || row.lastRating !== undefined);
}

const MAX_MATCH_PAIRS = 8;

/**
 * Read a "connect the phrases" card into two columns plus the hidden mapping.
 * Accepts the stored shape ({ left, right, match }) and the authored shorthand
 * ({ pairs: [{ l, r }] }), so an imported pack can use either.
 *
 * `match[i]` is the index in `right` that belongs to `left[i]`. It is a
 * permutation and is never sent to a recipient: the columns are shuffled on
 * save so the pairing cannot be read off the two lists.
 */
function matchColumns(raw) {
  const clean = (v) => String(v == null ? '' : v).trim().slice(0, 500);
  let left = Array.isArray(raw.left) ? raw.left.map(clean) : null;
  let right = Array.isArray(raw.right) ? raw.right.map(clean) : null;
  let match = Array.isArray(raw.match) ? raw.match.map((x) => parseInt(x, 10)) : null;

  if (!left || !right) {
    const pairs = Array.isArray(raw.pairs) ? raw.pairs : [];
    left = [];
    right = [];
    match = [];
    pairs.forEach((p) => {
      const l = clean(p && (p.l != null ? p.l : p.left));
      const r = clean(p && (p.r != null ? p.r : p.right));
      if (!l || !r) return;
      left.push(l);
      right.push(r);
      match.push(right.length - 1);
    });
  }

  const n = left.length;
  if (n < 2 || n > MAX_MATCH_PAIRS) return null;
  if (right.length !== n) return null;
  if (left.some((x) => !x) || right.some((x) => !x)) return null;
  const unique = (arr) => new Set(arr.map((x) => x.toLowerCase())).size === arr.length;
  if (!unique(left) || !unique(right)) return null;
  if (!match || match.length !== n) return null;
  const seen = new Set();
  for (const v of match) {
    if (!Number.isInteger(v) || v < 0 || v >= n || seen.has(v)) return null;
    seen.add(v);
  }
  return { left: left, right: right, match: match };
}

/** A random permutation of 0..n-1, used to shuffle a match card's columns. */
function shuffledIndexes(n) {
  const pool = [];
  const out = [];
  for (let i = 0; i < n; i += 1) pool.push(i);
  while (pool.length) {
    out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return out;
}

const DECK_TRACKS = ['science', 'literary', 'both'];
function cleanTrack(value) {
  return DECK_TRACKS.includes(value) ? value : 'both';
}

function cleanDeck(input) {
  const src = input || {};
  const seenKeys = new Set();
  const cards = (Array.isArray(src.cards) ? src.cards : []).slice(0, 5000).map((c) => {
    const raw = c || {};
    // Card types: basic (default), tf, mcq, or match. Unknown types fall back to
    // basic so a malformed card can never break study.
    const type = ['basic', 'tf', 'mcq', 'match'].indexOf(raw.type) !== -1 ? raw.type : 'basic';
    const proposedKey = String(raw.key || '');
    let key = safeKey(proposedKey) ? proposedKey : uid();
    if (seenKeys.has(key)) {
      if (safeKey(proposedKey)) {
        throw Object.assign(new Error('Duplicate card key'), { status: 400, expose: true });
      }
      while (seenKeys.has(key)) key = uid();
    }
    seenKeys.add(key);
    const card = {
      // A stable key lets study history follow a card through edits. The client
      // proposes one; anything malformed gets a fresh server-side id.
      key: key,
      type: type,
      q: String((raw.q != null ? raw.q : '') || '').slice(0, 4000),
      a: String((raw.a != null ? raw.a : '') || '').slice(0, 4000),
      why: String((raw.why != null ? raw.why : '') || '').slice(0, 2000),
    };
    // Marks explanations written by the audit script so they can be reviewed.
    if (raw.explanationSource === 'ai') card.explanationSource = 'ai';
    // Image URL: either an uploaded path (/uploads/...) or an external URL.
    const img = String((raw.img != null ? raw.img : '') || '').slice(0, 2000);
    if (img && (/^\/uploads\/[\w-]+\.(jpg|jpeg|png|gif|webp|svg)$/i.test(img) || /^https?:\/\//i.test(img))) {
      card.img = img;
    }
    if (type === 'tf') {
      card.a = String(card.a).trim().toLowerCase() === 'false' ? 'false' : 'true';
    }
    if (type === 'basic' && Array.isArray(raw.items)) {
      const items = raw.items
        .slice(0, 60)
        .map((x) => String(x == null ? '' : x).trim())
        .filter(Boolean);
      if (items.length) {
        card.items = items;
        const needed = parseInt(raw.required, 10);
        if (Number.isFinite(needed) && needed > 0 && needed < items.length) card.required = needed;
      }
    }
    if (['easy', 'mid', 'hard'].indexOf(raw.level) !== -1) {
      card.level = raw.level;
    }
    const legacyDifficulty = card.level === 'easy' ? 1 : (card.level === 'hard' ? 5 : 3);
    const difficulty = parseInt(raw.difficulty, 10);
    card.difficulty = Number.isFinite(difficulty)
      ? Math.min(5, Math.max(1, difficulty))
      : legacyDifficulty;
    if (raw.exam) card.exam = true;
    if (raw.demoFree === true) card.demoFree = true;
    // A card may sit in a named section ("Book 1"), or in none at all.
    const section = cleanSection(raw.section);
    if (section) card.section = section;
    card.conceptId = String(raw.conceptId || (String(src.title || 'Deck') + '::' + (section || 'general')))
      .trim().slice(0, 240) || 'Deck::general';
    const defaultRetrieval = type === 'basic' ? 'recall' : (type === 'match' ? 'discrimination' : 'recognition');
    card.retrieval = ['recall', 'recognition', 'discrimination'].includes(raw.retrieval)
      ? raw.retrieval
      : defaultRetrieval;
    const defaultPromptKind = card.items && card.items.length ? 'list' : 'fact';
    card.promptKind = ['fact', 'explanation', 'application', 'procedure', 'list'].includes(raw.promptKind)
      ? raw.promptKind
      : defaultPromptKind;
    if (type === 'mcq') {
      const choices = Array.isArray(raw.choices) ? raw.choices : [];
      card.choices = choices.slice(0, 8).map((x) => String(x == null ? '' : x).slice(0, 1000));
      const correct = parseInt(raw.correct, 10);
      card.correct = Number.isFinite(correct) && correct >= 0 && correct < card.choices.length
        ? correct
        : 0;
      // Keep the reference answer in `a` too, so every consumer (exports, the
      // study result, older clients) has one obvious place to read it.
      card.a = card.choices[card.correct] || '';
    }
    if (type === 'match') {
      const columns = matchColumns(raw);
      if (!columns) {
        // A pair list needs at least two complete, distinct pairs; anything else
        // would render a study screen that cannot be answered.
        card.type = 'basic';
      } else {
        // Store the right column in a random order and remap the hidden pairing,
        // so sending both columns cannot leak the answer by position.
        const order = shuffledIndexes(columns.right.length);
        card.left = columns.left;
        card.right = order.map((at) => columns.right[at]);
        card.match = columns.match.map((was) => order.indexOf(was));
        if (!card.a.trim()) {
          card.a = columns.left
            .map((l, i) => l + ' \u2192 ' + columns.right[columns.match[i]])
            .join('\u061b ');
        }
      }
    }
    return card;
  });
  const out = {
    title: String(src.title || 'Untitled deck').slice(0, 200),
    subject: String(src.subject || '').slice(0, 80),
    track: cleanTrack(src.track),
    author: String(src.author || '').slice(0, 120),
    description: String(src.description || '').slice(0, 1000),
    // Version and price drive paid updates, so they must survive a sync.
    deckVersion: Math.max(1, parseInt(src.deckVersion, 10) || 1),
    price: String(src.price || '').slice(0, 40),
    changes: String(src.changes || '').slice(0, 2000),
    // The owner can hide this deck's export buttons. Older decks and old
    // clients have no field, so missing always means export is allowed.
    allowExport: src.allowExport !== false,
    sections: deckSectionList({ sections: src.sections, cards: cards }),
    // Exam year folders the owner created ahead of adding any cards to them.
    examSections: cleanSectionList(src.examSections),
    cards: cards,
  };
  if (src.demo && typeof src.demo === 'object') out.demo = demoConfig(src);
  return out;
}

/* A new account starts with one small deck so the first screen is not empty. */
function starterDeck(userId) {
  const deck = cleanDeck({
    title: 'Sample \u00b7 Spanish Basics',
    subject: 'Spanish',
    track: 'science',
    description: 'A few starter cards showing the card types: question, list, true/false, and multiple choice.',
    cards: [
      { q: 'What does "la biblioteca" mean?', a: 'The library' },
      {
        type: 'tf',
        q: '"La biblioteca" means "the bookshop".',
        a: 'false',
        why: 'It means "the library". A bookshop is "la librer\u00eda".'
      },
      {
        type: 'mcq',
        q: 'Which one means "I am hungry"?',
        choices: ['Tengo sed.', 'Tengo hambre.', 'Tengo fr\u00edo.', 'Tengo sue\u00f1o.'],
        correct: 1
      },
      { q: 'What is the capital of Spain?', a: 'Madrid' },
      {
        q: 'Name four animals in Spanish.',
        items: ['perro', 'gato', 'p\u00e1jaro | ave', 'caballo', 'vaca'],
        required: 4
      }
    ]
  });
  deck.id = uid();
  deck.ownerId = userId;
  deck.updatedAt = now();
  return deck;
}

function cardPrompt(card) {
  const out = { key: card.key, type: card.type, q: card.q };
  if (card.img) out.img = card.img;
  if (card.level) out.level = card.level;
  out.difficulty = Math.min(5, Math.max(1, parseInt(card.difficulty, 10) || 3));
  out.conceptId = card.conceptId || 'Deck::general';
  out.retrieval = card.retrieval || (card.type === 'basic' ? 'recall' : 'recognition');
  out.promptKind = card.promptKind || 'fact';
  if (card.section) out.section = card.section;
  if (card.exam) out.exam = true;
  // Options are shown before the answer, so they are safe to send. The index of
  // the correct one is not: grading happens on the server.
  if (card.type === 'mcq') out.choices = card.choices;
  // Both columns are shown before the answer, so they are safe to send; the
  // pairing between them is the answer and stays on the server.
  if (card.type === 'match') {
    out.left = card.left;
    out.right = card.right;
  }
  // For a list card the student needs the target count, never the items.
  if (card.type === 'basic' && card.items && card.items.length) {
    out.itemCount = card.items.length;
    if (card.required) out.required = card.required;
  }
  return out;
}

/** Grade one study action. The caller decides whether to persist progress. */
function gradeCard(card, op, body) {
  const input = body || {};
  if (op === 'reveal') {
    if (card.type === 'tf' || card.type === 'mcq' || card.type === 'match') {
      // Graded cards are scored from the submitted answer, not from a button
      // press. The result is committed here and /mark refuses the same card.
      return gradeCard(card, 'answer', { value: input.response, dontKnow: input.dontKnow });
    }
    // Revealing a basic card does not schedule it before self-grading.
    return {
      out: { a: card.a, why: card.why || '', items: card.items || null, required: card.required || 0 },
      commit: false,
      correct: false,
    };
  }

  if (op === 'answer') {
    if (card.type !== 'tf' && card.type !== 'mcq' && card.type !== 'match') return null;
    if (input.dontKnow === true) {
      return {
        out: {
          correct: false,
          a: card.a,
          why: card.why || '',
          correctIndex: card.type === 'mcq' ? card.correct : null,
          correctMap: card.type === 'match' ? card.match : null,
          results: card.type === 'match' ? card.match.map(() => false) : null,
        },
        commit: true,
        correct: false,
        rating: 'again',
      };
    }
    let correct = false;
    let results = null;
    if (card.type === 'tf') {
      const value = input.value === true || String(input.value).trim().toLowerCase() === 'true';
      correct = String(card.a) === (value ? 'true' : 'false');
    } else if (card.type === 'mcq') {
      const value = parseInt(input.value, 10);
      correct = Number.isFinite(value) && value === card.correct;
    } else {
      const given = input.value && typeof input.value === 'object' ? input.value : {};
      const picked = card.match.map((_, i) => parseInt(given[i], 10));
      const complete = picked.every((v) => Number.isFinite(v));
      results = card.match.map((want, i) => picked[i] === want);
      correct = complete && results.every(Boolean);
    }
    return {
      out: {
        correct: correct,
        a: card.a,
        why: card.why || '',
        correctIndex: card.type === 'mcq' ? card.correct : null,
        correctMap: card.type === 'match' ? card.match : null,
        results: results,
      },
      commit: true,
      correct: correct,
      // Recognition correctness is authoritative on the server. A client
      // cannot turn a wrong answer into Easy.
      rating: correct ? 'good' : 'again',
    };
  }

  if (op === 'mark' && (card.type === 'tf' || card.type === 'mcq' || card.type === 'match')) {
    // Graded cards are scored from the submitted answer on /reveal or /answer.
    // A rating button must not be able to override that server-side result.
    return { error: 'Graded cards are graded on reveal' };
  }

  const known = input.known !== false;
  const rating = input.dontKnow === true
    ? 'again'
    : (['again', 'hard', 'good', 'easy'].includes(input.rating)
      ? input.rating
      : (known ? 'good' : 'again'));
  return { out: { known: rating !== 'again' }, commit: true, correct: rating !== 'again', rating: rating };
}

function deckAccess(deck, user) {
  return !!(deck && user && deck.ownerId === user.id);
}

/** The user's schedule state on this deck, keyed by card key. */
function progressMap(userId, deckId) {
  const out = Object.create(null);
  db.progress.forEach((p) => {
    if (p.userId !== userId || p.deckId !== deckId) return;
    out[p.key] = {
      misses: p.misses || 0,
      due: Number.isFinite(p.due) ? p.due : (p.misses > 0 ? 0 : null),
      interval: p.interval || 0,
      reps: p.reps || 0,
      lastAt: p.lastAt || 0,
      stability: p.stability,
      memoryDifficulty: p.difficulty,
      model: p.model || 'legacy',
      lastRating: p.lastRating || null,
    };
  });
  return out;
}

const DAY = 864e5;

/** Record one graded answer and its retrieval evidence for this account. */
function recordProgress(userId, deckId, card, rating, meta) {
  const input = meta || {};
  const key = card.key;
  const at = db.progress.findIndex((p) => p.userId === userId && p.deckId === deckId && p.key === key);
  const reviewedAt = now();
  const previous = at === -1
    ? null
    : Learning.migrateLegacyState(db.progress[at], card, reviewedAt);
  const before = previous || {
    misses: 0, due: null, interval: 0, reps: 0, lastAt: null,
    stability: null, difficulty: null, model: 'fsrs-6'
  };
  const elapsedDays = previous && previous.lastAt
    ? Math.max(0, (reviewedAt - previous.lastAt) / DAY)
    : 0;
  const state = Learning.nextReview(previous, rating, reviewedAt, { desiredRetention: 0.9 });
  const grade = Learning.ratingValue(rating);
  const latencyMs = Number.isFinite(input.latencyMs)
    ? Math.min(3600000, Math.max(0, Math.round(input.latencyMs)))
    : null;

  if (at === -1) {
    db.progress.push(Object.assign({ userId: userId, deckId: deckId, key: key }, state));
  } else {
    Object.assign(db.progress[at], state);
  }
  db.reviews.push({
    userId: userId,
    deckId: deckId,
    key: key,
    at: reviewedAt,
    rating: Learning.RATING_NAME[grade],
    correct: grade > 1,
    latencyMs: latencyMs,
    elapsedDays: elapsedDays,
    response: String(input.response || '').slice(0, 4000),
    model: 'fsrs-6',
    before: before,
    after: Object.assign({}, state),
  });
  persist();
  return state;
}

function pruneDeckProgress(deckId) {
  const before = db.progress.length;
  db.progress = db.progress.filter((p) => p.deckId !== deckId);
  db.reviews = db.reviews.filter((r) => r.deckId !== deckId);
  return before !== db.progress.length;
}

function pruneMissingCards(deckId, keptKeys) {
  const keep = new Set(keptKeys);
  const before = db.progress.length;
  db.progress = db.progress.filter((p) => p.deckId !== deckId || keep.has(p.key));
  return before !== db.progress.length;
}

function uploadNameFromCard(card) {
  const match = String((card && card.img) || '').match(/^\/uploads\/([\w.-]+)$/);
  return match ? match[1] : null;
}

function removeUploadRows(names) {
  const doomed = new Set(names);
  let bytes = 0;
  for (const u of db.uploads) {
    if (!u || !doomed.has(u.name)) continue;
    bytes += Number(u.size) || 0;
    try { fs.unlinkSync(path.join(UPLOAD_DIR, u.name)); } catch (ignored) { /* already gone */ }
  }
  db.uploads = db.uploads.filter((u) => u && !doomed.has(u.name));
  uploadTotalBytes = Math.max(0, uploadTotalBytes - bytes);
  return doomed.size;
}

/** Drop images referenced only by the deck being deleted. */
function pruneUploadsForDeck(deck) {
  const used = new Set();
  for (const d of db.decks) {
    for (const c of d.cards || []) {
      const name = uploadNameFromCard(c);
      if (name) used.add(name);
    }
  }
  const orphanNames = (deck.cards || [])
    .map((c) => uploadNameFromCard(c))
    .filter((name) => name && !used.has(name));
  return removeUploadRows(orphanNames);
}

/** Remove unattached uploads older than the grace period (startup/maintenance). */
function pruneOrphanUploads(graceMs) {
  const cutoff = now() - graceMs;
  const used = new Set();
  for (const d of db.decks) {
    for (const c of d.cards || []) {
      const name = uploadNameFromCard(c);
      if (name) used.add(name);
    }
  }
  const orphanNames = db.uploads
    .filter((u) => u && !used.has(u.name) && Number(u.at || 0) < cutoff)
    .map((u) => u.name);
  return removeUploadRows(orphanNames);
}

/* ----------------------------------------------------------------- streak */

// A day counter that studies every day grows through six stages. A missed day
// drops the streak one stage per unprotected missed day; a freeze protects one
// missed day. History older than this many days never matters.
const STREAK_KEEP_DAYS = 400;
// Demo-merge counters are client-supplied; cap them so a local file cannot
// manufacture arbitrary schedules or a centuries-long streak.
const MERGE_MAX_MISSES = 1000;
const MERGE_MAX_INTERVAL_DAYS = 3650;
const MERGE_MAX_REPS = 10000;
const MERGE_MAX_DUE_AHEAD_MS = 365 * 864e5;
const MERGE_MAX_DAYS = 30;
const STREAK_FREEZE_CAP = 3;
const STREAK_FREEZE_EVERY = 7;
const STREAK_STAGES = [
  { min: 1, max: 2 },
  { min: 3, max: 6 },
  { min: 7, max: 13 },
  { min: 14, max: 29 },
  { min: 30, max: 99 },
  { min: 100, max: Infinity },
];

/** Local calendar date of a timestamp, as YYYY-MM-DD. */
function localDay(ts) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

/** A YYYY-MM-DD shifted by n days (local time, noon anchor so DST is safe). */
function shiftDay(dayStr, n) {
  const d = new Date(dayStr + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return localDay(d.getTime());
}

function userStreak(u) {
  if (!u.streak || typeof u.streak !== 'object') {
    u.streak = { days: [], frozen: [], freezes: 0, nextFreezeAt: STREAK_FREEZE_EVERY };
  }
  const s = u.streak;
  // Stores written before freezes existed carry a streak with no `frozen`
  // list; coerce the fields so reading an old record never throws.
  if (!Array.isArray(s.days)) s.days = [];
  if (!Array.isArray(s.frozen)) s.frozen = [];
  if (!Number.isFinite(s.freezes)) s.freezes = 0;
  if (!Number.isFinite(s.nextFreezeAt)) s.nextFreezeAt = STREAK_FREEZE_EVERY;
  return s;
}

function prevStageMax(count) {
  if (count < 1) return 0;
  const i = STREAK_STAGES.findIndex((s) => count >= s.min && count <= s.max);
  return i > 0 ? STREAK_STAGES[i - 1].max : 0;
}

/**
 * The streak as it stands right now, recomputed from history. Walks backward
 * from today (or yesterday when today is not studied yet): studied and frozen
 * days count, freezes cover the most recent missed days first, and the first
 * unprotected missed day drops the streak one stage per missed day before the
 * current run. Freeze consumption here is virtual; markStudyDay persists it.
 */
function realCalendarDay(value) {
  if (typeof value !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1970 || y > 9999) return false;
  const dt = new Date(y, mo - 1, d, 12);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

function recentCalendarDay(value, today) {
  if (!realCalendarDay(value)) return false;
  return value >= shiftDay(today, -STREAK_KEEP_DAYS) && value <= shiftDay(today, 1);
}

function computeStreak(u) {
  const s = userStreak(u);
  const today = localDay(now());
  const cutoff = shiftDay(today, -STREAK_KEEP_DAYS);
  const ceiling = shiftDay(today, 1);
  const inWindow = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    d >= cutoff && d <= ceiling;
  const studied = new Set(s.days.filter(inWindow));
  const frozen = new Set(s.frozen.filter(inWindow));

  let earliest = null;
  for (const x of studied) if (earliest === null || x < earliest) earliest = x;
  for (const x of frozen) if (earliest === null || x < earliest) earliest = x;

  let day = studied.has(today) ? today : shiftDay(today, -1);
  let freezes = s.freezes;
  let run = 0;
  while (true) {
    if (studied.has(day) || frozen.has(day)) { run += 1; day = shiftDay(day, -1); continue; }
    // A freeze only protects a missed day inside the streak's history; there
    // is nothing to protect before the first study day.
    if (freezes > 0 && earliest !== null && day >= earliest) {
      freezes -= 1;
      run += 1;
      day = shiftDay(day, -1);
      continue;
    }
    break;
  }

  // No history at all (or none left after the walk): nothing to drop from.
  if (earliest === null) return { count: 0, freezes: freezes };
  if (day < earliest) return { count: run, freezes: freezes };

  let gap = 0;
  let d = day;
  while (d >= earliest && !studied.has(d) && !frozen.has(d)) { gap += 1; d = shiftDay(d, -1); }

  let peak = 0;
  while (d >= earliest && (studied.has(d) || frozen.has(d))) { peak += 1; d = shiftDay(d, -1); }

  let count = peak;
  for (let i = 0; i < gap; i += 1) count = prevStageMax(count);
  return { count: count + run, freezes: freezes };
}

/**
 * Record that the account studied today. Called when a study answer is
 * committed. Persists freeze consumption for the missed days between the last
 * studied day and yesterday (most recent first), so a freeze is spent the
 * moment it protects a day. Earns one freeze per 7-day milestone, capped.
 */
function markStudyDay(u) {
  const s = userStreak(u);
  const today = localDay(now());
  if (s.days.includes(today)) return { changed: false, brokeStreak: false };

  const yesterday = shiftDay(today, -1);
  const cutoff = shiftDay(today, -STREAK_KEEP_DAYS);
  const coveredYesterday = s.days.includes(yesterday) || s.frozen.includes(yesterday);

  let d = yesterday;
  while (s.freezes > 0 && d > cutoff && !s.days.includes(d) && !s.frozen.includes(d)) {
    s.frozen.push(d);
    s.freezes -= 1;
    d = shiftDay(d, -1);
  }
  const brokeStreak = !coveredYesterday && !s.frozen.includes(yesterday);

  s.days.push(today);
  s.days = s.days.filter((x) => x > cutoff).sort();
  s.frozen = s.frozen.filter((x) => x > cutoff).sort();

  const count = computeStreak(u).count;
  if (brokeStreak) {
    // Freeze earning restarts at the next 7-day milestone from here.
    s.nextFreezeAt = count - (count % STREAK_FREEZE_EVERY) + STREAK_FREEZE_EVERY;
  }
  while (count >= s.nextFreezeAt && s.freezes < STREAK_FREEZE_CAP) {
    s.freezes += 1;
    s.nextFreezeAt += STREAK_FREEZE_EVERY;
  }
  return { changed: true, brokeStreak: brokeStreak };
}

/** What the client needs: the count, the freezes still available, and the
 *  past week for the day circles. Stage names and colors live client-side. */
function streakForClient(u) {
  const s = userStreak(u);
  const today = localDay(now());
  const studied = new Set(s.days);
  const frozen = new Set(s.frozen);
  const week = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = shiftDay(today, -i);
    let state;
    if (d === today) state = studied.has(today) ? 'done' : 'today';
    else if (frozen.has(d)) state = 'frozen';
    else if (studied.has(d)) state = 'done';
    else state = 'missed';
    week.push({ day: d, state: state });
  }
  const out = computeStreak(u);
  // The full stored history feeds the streak page's heatmap. `activity`
  // counts review events per day where the append-only log has them.
  const days = s.days.slice().sort();
  const activity = {};
  db.reviews.forEach((r) => {
    if (r.userId !== u.id || !r.at) return;
    const d = localDay(r.at);
    activity[d] = (activity[d] || 0) + 1;
  });
  let longest = 0;
  let run = 0;
  let prev = null;
  days.forEach((d) => {
    run = prev && shiftDay(prev, 1) === d ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = d;
  });
  return {
    count: out.count,
    freezes: out.freezes,
    studiedToday: studied.has(today),
    week: week,
    history: { days: days, frozen: s.frozen.slice().sort(), activity: activity, longest: longest },
  };
}

function deckForClient(deck, viewer) {
  // viewer === null is a guest: the unlocked demo slice only, with full cards
  // so guests can grade locally and study offline.
  const guest = viewer === null;
  const projection = guest ? demoProjection(deck) : null;
  const owner = !!viewer && deck.ownerId === viewer.id;
  const progress = viewer && !guest ? progressMap(viewer.id, deck.id) : {};
  const cards = (deck.cards || [])
    .filter((c) => !guest || projection.cardKeys.has(c.key))
    .map((c) => {
      const out = (owner || guest) ? Object.assign({}, c) : cardPrompt(c);
      const p = progress[c.key];
      if (p) {
        out.misses = p.misses;
        out.due = p.due;
        out.interval = p.interval;
        out.reps = p.reps;
        out.lastAt = p.lastAt;
        out.stability = p.stability;
        out.memoryDifficulty = p.memoryDifficulty;
        out.model = p.model;
        out.lastRating = p.lastRating;
      }
      return out;
    });
  const states = Object.keys(progress).map((k) => progress[k]);
  const out = {
    id: deck.id,
    ownerId: deck.ownerId,
    name: deck.title,
    subject: deck.subject,
    track: cleanTrack(deck.track),
    author: deck.author,
    description: deck.description,
    deckVersion: deck.deckVersion || 1,
    price: deck.price || '',
    changes: deck.changes || '',
    allowExport: deck.allowExport !== false,
    sections: guest ? projection.chapters : deckSectionList(deck),
    examSections: guest ? projection.exams : cleanSectionList(deck.examSections),
    cards: cards,
    cardCount: cards.length,
    missedCount: states.filter((s) => s.misses > 0).length,
    dueCount: states.filter((s) => s.due !== null && s.due <= now()).length,
    updatedAt: deck.updatedAt,
  };
  if (guest) {
    out.demo = {
      chapters: projection.config.chapters,
      exams: projection.config.exams,
      unlockedChapters: projection.chapters,
      unlockedExams: projection.exams,
      lockedChapters: projection.lockedChapters,
      lockedExams: projection.lockedExams,
      totalCards: projection.totalCards,
      totalChapters: projection.totalChapters,
      totalExams: projection.totalExams,
    };
  } else if (deck.demo && typeof deck.demo === 'object') {
    out.demo = demoConfig(deck);
  }
  return out;
}

/* --------------------------------------------------------------- routes */

async function handle(req, res, url) {
  const pathname = url.pathname;
  const method = req.method;
  const cookies = parseCookies(req);
  const sessionUser = readSession(cookies[COOKIE]);

  const requireUser = () => {
    if (!sessionUser) { fail(res, 401, 'Not signed in'); return null; }
    return sessionUser;
  };

  if (method === 'POST' || method === 'PUT' || method === 'DELETE' || method === 'PATCH') {
    if (!sameOriginRequest(req)) return fail(res, 403, 'Cross-site request blocked');
    const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const hasBody = Number(req.headers['content-length'] || 0) > 0 || !!req.headers['transfer-encoding'];
    if ((hasBody || contentType) && contentType !== 'application/json') {
      return fail(res, 415, 'Send JSON');
    }
  }

  /* ---- auth ---- */

  if (method === 'GET' && pathname === '/api/health') {
    return send(res, 200, { ok: true, users: db.users.length, decks: db.decks.length });
  }

  if (method === 'POST' && pathname === '/api/signup') {
    const ip = clientIp(req);
    if (rateLimited('signup:' + ip, 10, 60 * 60 * 1000)) return fail(res, 429, 'Too many attempts, try later');

    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!EMAIL_RE.test(email)) return fail(res, 400, 'Enter a valid email address');
    if (email.length > 254) return fail(res, 400, 'Email is too long');
    if (password.length < 8) return fail(res, 400, 'Password must be at least 8 characters');
    if (password.length > 200) return fail(res, 400, 'Password is too long');
    if (db.users.some((u) => u.email === email)) return fail(res, 409, 'That email is already registered');

    const { salt, hash } = hashPassword(password);
    const user = {
      id: uid(),
      email: email,
      salt: salt,
      hash: hash,
      sessionVersion: 0,
      createdAt: now(),
      streak: { days: [], frozen: [], freezes: 0, nextFreezeAt: STREAK_FREEZE_EVERY },
    };
    db.users.push(user);
    db.decks.push(starterDeck(user.id));
    persist();

    setCookie(res, makeSession(user), SESSION_DAYS * 86400, req);
    return send(res, 201, { user: publicUser(user) });
  }

  if (method === 'POST' && pathname === '/api/enter') {
    const ip = clientIp(req);
    if (rateLimited('enter:' + ip, 20, 15 * 60 * 1000)) return fail(res, 429, 'Too many attempts, try later');

    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const wantsSignup = body.signup === true;

    if (!EMAIL_RE.test(email)) return fail(res, 400, 'Enter a valid email address');
    if (email.length > 254) return fail(res, 400, 'Email is too long');
    if (password.length < 8) return fail(res, 400, 'Password must be at least 8 characters');
    if (password.length > 200) return fail(res, 400, 'Password is too long');

    const existing = db.users.find((u) => u.email === email);
    if (wantsSignup && existing) return fail(res, 409, 'That email is already registered');
    if (!wantsSignup && !existing) {
      // Same scrypt cost as a known email, so timing does not confirm accounts.
      verifyPassword(password, DUMMY_PASSWORD.salt, DUMMY_PASSWORD.hash);
      if (loginThrottled(email)) return fail(res, 429, 'Too many attempts. Try again later.');
      noteLoginFailure(email);
      return fail(res, 401, 'Email or password is incorrect');
    }
    if (!wantsSignup && !verifyPassword(password, existing.salt, existing.hash)) {
      // Check the password before the lockout so a correct password is never
      // rejected by someone else's failures.
      if (loginThrottled(email)) return fail(res, 429, 'Too many attempts. Try again later.');
      noteLoginFailure(email);
      return fail(res, 401, 'Email or password is incorrect');
    }

    let user = existing;
    if (!user) {
      const { salt, hash } = hashPassword(password);
      user = {
        id: uid(),
        email: email,
        salt: salt,
        hash: hash,
        sessionVersion: 0,
        createdAt: now(),
        streak: { days: [], frozen: [], freezes: 0, nextFreezeAt: STREAK_FREEZE_EVERY },
      };
      db.users.push(user);
      db.decks.push(starterDeck(user.id));
      persist();
    }
    clearLoginFailures(email);

    setCookie(res, makeSession(user), SESSION_DAYS * 86400, req);
    return send(res, existing ? 200 : 201, {
      user: publicUser(user),
      created: !existing,
    });
  }

  if (method === 'POST' && pathname === '/api/login') {
    const ip = clientIp(req);
    if (rateLimited('login:' + ip, 20, 15 * 60 * 1000)) return fail(res, 429, 'Too many attempts, try later');

    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    const user = db.users.find((u) => u.email === email);
    if (!user) {
      // Same scrypt cost as a known email, so timing does not confirm accounts.
      verifyPassword(password, DUMMY_PASSWORD.salt, DUMMY_PASSWORD.hash);
      if (loginThrottled(email)) return fail(res, 429, 'Too many attempts. Try again later.');
      noteLoginFailure(email);
      return fail(res, 401, 'Email or password is incorrect');
    }
    if (!verifyPassword(password, user.salt, user.hash)) {
      // Check the password before the lockout so a correct password is never
      // rejected by someone else's failures.
      if (loginThrottled(email)) return fail(res, 429, 'Too many attempts. Try again later.');
      noteLoginFailure(email);
      return fail(res, 401, 'Email or password is incorrect');
    }
    clearLoginFailures(email);

    setCookie(res, makeSession(user), SESSION_DAYS * 86400, req);
    return send(res, 200, { user: publicUser(user) });
  }

  if (method === 'POST' && pathname === '/api/logout') {
    if (sessionUser) {
      sessionUser.sessionVersion = sessionVersion(sessionUser) + 1;
      persist();
    }
    setCookie(res, '', 0, req);
    return send(res, 200, { ok: true });
  }

  if (method === 'GET' && pathname === '/api/me') {
    if (!sessionUser) return fail(res, 401, 'Not signed in');
    return send(res, 200, { user: publicUser(sessionUser) });
  }

  if (method === 'GET' && pathname === '/api/account/export') {
    if (!sessionUser) return fail(res, 401, 'Not signed in');
    const user = sessionUser;
    if (rateLimited('export:' + user.id, 10, 60 * 1000)) {
      return fail(res, 429, 'Too many exports, try again later');
    }
    const payload = accountExport(user);
    const filename = 'hifz-export-' + user.id.slice(0, 8) + '.json';
    return send(res, 200, payload, {
      'Content-Disposition': 'attachment; filename="' + filename + '"',
      'X-Content-Type-Options': 'nosniff',
    });
  }

  /* ---- decks ---- */

  if (method === 'GET' && pathname === '/api/decks') {
    if (!sessionUser) {
      if (rateLimited('demo:decks:' + clientIp(req), 120, 60 * 1000)) {
        return fail(res, 429, 'Slow down a little and try again');
      }
      return send(res, 200, {
        demo: true,
        decks: db.decks.map((d) => deckForClient(d, null)),
      });
    }
    const user = sessionUser;
    if (rateLimited('decks:read:' + user.id, LIMITS.readsPerMin, 60 * 1000)) {
      return fail(res, 429, 'Slow down a little and try again');
    }
    const mine = db.decks.filter((d) => d.ownerId === user.id);
    return send(res, 200, { decks: mine.map((d) => deckForClient(d, user)) });
  }

  let m = pathname.match(/^\/api\/decks\/([\w-]{1,64})$/);

  if (m && method === 'PUT') {
    const user = requireUser();
    if (!user) return;
    const id = m[1];
    if (!safeKey(id)) return fail(res, 400, 'Invalid deck id');
    if (rateLimited('deck-write:' + user.id, LIMITS.deckWritesPerMin, 60 * 1000)) {
      return fail(res, 429, 'Too many changes, try again in a minute');
    }
    const body = await readBody(req);
    const clean = cleanDeck(body);

    let deck = db.decks.find((d) => d.id === id);
    const mine = db.decks.filter((d) => d.ownerId === user.id);
    if (deck && deck.ownerId !== user.id) {
      return fail(res, 403, 'Only the deck owner can change it');
    }
    if (!deck && mine.length >= LIMITS.decksPerUser) {
      return fail(res, 403, 'Deck limit reached');
    }

    const updatedAt = now();
    const candidate = deck
      ? Object.assign({}, deck, clean, { updatedAt: updatedAt })
      : Object.assign({ id: id, ownerId: user.id, updatedAt: updatedAt }, clean);
    let otherCards = 0;
    let otherBytes = 0;
    for (const d of mine) {
      if (d === deck) continue;
      otherCards += Array.isArray(d.cards) ? d.cards.length : 0;
      otherBytes += Buffer.byteLength(JSON.stringify(d));
    }
    if (otherCards + candidate.cards.length > LIMITS.cardsPerUser) {
      return fail(res, 403, 'Card limit reached');
    }
    if (otherBytes + Buffer.byteLength(JSON.stringify(candidate)) > LIMITS.userStorageBytes) {
      return fail(res, 403, 'Storage limit reached');
    }

    if (deck) {
      Object.assign(deck, clean, { updatedAt: updatedAt });
      // Cards removed by an edit should not leave study history behind.
      pruneMissingCards(deck.id, deck.cards.map((c) => c.key));
    } else {
      deck = candidate;
      db.decks.push(deck);
    }
    persist();
    return send(res, 200, { deck: deckForClient(deck, user) });
  }

  if (m && method === 'DELETE') {
    const user = requireUser();
    if (!user) return;
    const id = m[1];
    if (!safeKey(id)) return fail(res, 400, 'Invalid deck id');
    const deck = db.decks.find((d) => d.id === id);
    if (!deck) return send(res, 200, { ok: true });

    if (deck.ownerId !== user.id) return fail(res, 403, 'Not allowed');
    db.decks = db.decks.filter((d) => d.id !== id);
    pruneDeckProgress(id);
    pruneUploadsForDeck(deck);
    persist();
    return send(res, 200, { ok: true });
  }

  /* ---- study: answers never travel before the student commits ---- */

  // All due cards across every deck the account can open, for the home
  // screen's one-tap session. Prompts only, same rules as the per-deck study.
  m = pathname.match(/^\/api\/study-due$/);
  if (m && method === 'GET') {
    const user = requireUser();
    if (!user) return;
    if (rateLimited('study-due:read:' + user.id, LIMITS.readsPerMin, 60 * 1000)) {
      return fail(res, 429, 'Slow down a little and try again');
    }
    const requested = url.searchParams.get('track');
    const wantTrack = requested === 'science' || requested === 'literary' ? requested : '';
    const dueCards = [];
    for (const deck of db.decks) {
      if (!deckAccess(deck, user)) continue;
      const track = cleanTrack(deck.track);
      if (wantTrack && track !== 'both' && track !== wantTrack) continue;
      const progress = progressMap(user.id, deck.id);
      for (const card of deck.cards) {
        const p = progress[card.key];
        if (!p || p.due === null || p.due > now()) continue;
        const out = cardPrompt(card);
        out.misses = p.misses;
        out.due = p.due;
        out.interval = p.interval;
        out.reps = p.reps;
        out.lastAt = p.lastAt;
        out.stability = p.stability;
        out.memoryDifficulty = p.memoryDifficulty;
        out.model = p.model;
        out.lastRating = p.lastRating;
        out.deckId = deck.id;
        out.deckName = deck.title;
        dueCards.push(out);
      }
    }
    const offset = Math.max(0, parseInt(url.searchParams.get('offset') || '0', 10) || 0);
    const limit = Math.min(
      LIMITS.studyDuePage,
      Math.max(1, parseInt(url.searchParams.get('limit') || String(LIMITS.studyDuePage), 10) || LIMITS.studyDuePage)
    );
    const page = dueCards.slice(offset, offset + limit);
    return send(res, 200, {
      cards: page,
      offset,
      limit,
      truncated: offset + page.length < dueCards.length,
    });
  }

  m = pathname.match(/^\/api\/decks\/([\w-]{1,64})\/study$/);
  if (m && method === 'GET') {
    const deck = db.decks.find((d) => d.id === m[1]);
    if (!deck) return fail(res, 404, 'Deck not found');

    if (!sessionUser) {
      if (rateLimited('demo:study:' + clientIp(req), 120, 60 * 1000)) {
        return fail(res, 429, 'Slow down a little and try again');
      }
      const projection = demoProjection(deck);
      const cards = deck.cards
        .filter((c) => projection.cardKeys.has(c.key))
        .map((c) => Object.assign({}, c));
      return send(res, 200, {
        demo: true,
        deck: {
          id: deck.id,
          name: deck.title,
          subject: deck.subject,
          sections: projection.chapters,
          examSections: projection.exams,
          cardCount: cards.length,
          dueCount: 0,
        },
        cards: cards,
      });
    }

    const user = sessionUser;
    if (rateLimited('deck-study:read:' + user.id, LIMITS.readsPerMin, 60 * 1000)) {
      return fail(res, 429, 'Slow down a little and try again');
    }
    if (!deckAccess(deck, user)) return fail(res, 404, 'Deck not found');

    const progress = progressMap(user.id, deck.id);
    const cards = deck.cards.map((c) => {
      const out = cardPrompt(c);
      const p = progress[c.key];
      if (p) {
        out.misses = p.misses;
        out.due = p.due;
        out.interval = p.interval;
        out.reps = p.reps;
        out.lastAt = p.lastAt;
        out.stability = p.stability;
        out.memoryDifficulty = p.memoryDifficulty;
        out.model = p.model;
        out.lastRating = p.lastRating;
      }
      return out;
    });
    const states = Object.keys(progress).map((k) => progress[k]);
    return send(res, 200, {
      deck: {
        id: deck.id,
        name: deck.title,
        subject: deck.subject,
        sections: deckSectionList(deck),
        cardCount: deck.cards.length,
        dueCount: states.filter((s) => s.due !== null && s.due <= now()).length,
      },
      cards: cards,
    });
  }

  m = pathname.match(/^\/api\/decks\/([\w-]{1,64})\/study\/([\w-]{1,64})\/(reveal|answer|mark)$/);
  if (m && method === 'POST') {
    const user = requireUser();
    if (!user) return;
    if (rateLimited('study:' + user.id, 300, 60 * 1000)) {
      return fail(res, 429, 'Slow down a little and try again');
    }

    const deck = db.decks.find((d) => d.id === m[1]);
    if (!deck || !deckAccess(deck, user)) return fail(res, 404, 'Deck not found');
    const card = deck.cards.find((c) => c.key === m[2]);
    if (!card) return fail(res, 404, 'Card not found');
    const op = m[3];
    const body = await readBody(req);
    const graded = gradeCard(card, op, body);
    if (!graded || graded.error) return fail(res, 400, graded && graded.error ? graded.error : 'This card is self-graded');

    // Any committed study action keeps the daily streak alive.
    const streakState = markStudyDay(user);
    if (streakState.changed) persist();
    const streak = streakForClient(user);

    if (graded.commit) {
      const state = recordProgress(user.id, deck.id, card, graded.rating, body);
      graded.out.rating = graded.rating;
      Object.assign(graded.out, {
        misses: state.misses,
        due: state.due,
        interval: state.interval,
        reps: state.reps,
        lastAt: state.lastAt,
        stability: state.stability,
        difficulty: card.difficulty,
        memoryDifficulty: state.difficulty,
        model: state.model,
        lastRating: state.lastRating,
      });
    }
    graded.out.streak = streak;
    return send(res, 200, graded.out);
  }

  m = pathname.match(/^\/api\/demo\/decks\/([\w-]{1,64})\/study\/([\w-]{1,64})\/(reveal|answer|mark)$/);
  if (m && method === 'POST') {
    if (sessionUser) return fail(res, 403, 'Demo mode is only for visitors');
    if (rateLimited('demo:grade:' + clientIp(req), 300, 60 * 1000)) {
      return fail(res, 429, 'Slow down a little and try again');
    }
    const deck = db.decks.find((d) => d.id === m[1]);
    if (!deck) return fail(res, 404, 'Deck not found');
    const projection = demoProjection(deck);
    if (!projection.cardKeys.has(m[2])) return fail(res, 404, 'Card not found');
    const card = deck.cards.find((c) => c.key === m[2]);
    if (!card) return fail(res, 404, 'Card not found');
    const body = await readBody(req);
    const graded = gradeCard(card, m[3], body);
    if (!graded || graded.error) return fail(res, 400, graded && graded.error ? graded.error : 'This card is self-graded');
    // No streak or schedule is written: the visitor's browser owns both.
    return send(res, 200, graded.out);
  }

  if (method === 'POST' && pathname === '/api/demo/merge') {
    const user = requireUser();
    if (!user) return;
    if (rateLimited('demo:merge:' + clientIp(req), 20, 60 * 60 * 1000)) {
      return fail(res, 429, 'Slow down a little and try again');
    }
    const body = await readBody(req);
    const rows = Array.isArray(body.progress) ? body.progress.slice(0, 5000) : [];
    const today = localDay(now());
    const days = Array.isArray(body.days)
      ? Array.from(new Set(body.days.slice(0, 5000).filter((d) =>
          realCalendarDay(d) &&
          d >= shiftDay(today, -MERGE_MAX_DAYS) &&
          d <= shiftDay(today, 1))))
        .sort()
        .slice(-MERGE_MAX_DAYS)
      : [];
    const projections = new Map();
    let merged = 0;
    let skipped = 0;

    for (const row of rows) {
      if (!row || typeof row !== 'object') { skipped += 1; continue; }
      const deck = db.decks.find((d) => d.id === row.deckId);
      if (!deck || !Array.isArray(deck.cards) || !deck.cards.some((c) => c.key === row.key)) { skipped += 1; continue; }
      let projection = projections.get(deck.id);
      if (!projection) {
        projection = demoProjection(deck);
        projections.set(deck.id, projection);
      }
      if (!projection.cardKeys.has(row.key)) { skipped += 1; continue; }

      const nowMs = now();
      const incoming = {
        userId: user.id,
        deckId: deck.id,
        key: row.key,
        misses: Math.min(MERGE_MAX_MISSES, Math.max(0, parseInt(row.misses, 10) || 0)),
        due: Number.isFinite(row.due) ? Math.min(row.due, nowMs + MERGE_MAX_DUE_AHEAD_MS) : null,
        interval: Math.min(MERGE_MAX_INTERVAL_DAYS, Math.max(0, parseInt(row.interval, 10) || 0)),
        reps: Math.min(MERGE_MAX_REPS, Math.max(0, parseInt(row.reps, 10) || 0)),
        lastAt: Number.isFinite(row.lastAt) ? Math.min(row.lastAt, nowMs) : nowMs,
      };
      const at = db.progress.findIndex((p) =>
        p.userId === user.id && p.deckId === deck.id && p.key === row.key);
      if (at === -1) {
        db.progress.push(incoming);
        merged += 1;
      } else if (hasFsrs(db.progress[at])) {
        // Real FSRS progress wins over any demo/local row, even one whose
        // counters look newer; replacing the row would drop stability/difficulty.
        skipped += 1;
      } else {
        const mergedState = mergeProgressState(db.progress[at], incoming);
        if (mergedState !== db.progress[at]) {
          db.progress[at] = mergedState;
          merged += 1;
        } else {
          skipped += 1;
        }
      }
    }

    if (days.length) {
      const s = userStreak(user);
      const set = new Set(s.days);
      days.forEach((d) => set.add(d));
      s.days = Array.from(set).sort().slice(-STREAK_KEEP_DAYS);
    }
    persist();
    return send(res, 200, { merged: merged, skipped: skipped, streak: streakForClient(user) });
  }

  /* ---- image upload ---- */

  if (method === 'POST' && pathname === '/api/upload') {
    const user = requireUser();
    if (!user) return;
    if (rateLimited('upload:' + user.id, 30, 60 * 1000)) {
      return fail(res, 429, 'Too many uploads, try again in a minute');
    }
    const body = await readBody(req);
    const dataUrl = String(body.image || '');
    const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|gif|webp);base64,(.+)$/);
    if (!match) return fail(res, 400, 'Invalid image data');
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > LIMITS.uploadBytes) return fail(res, 413, 'Image too large (max 2 MB)');
    if (buf.length < 8) return fail(res, 400, 'Image data is empty');
    if (!imageBytesMatch(ext, buf)) return fail(res, 400, 'Invalid image data');
    const dims = imageDimensions(buf, ext);
    if (!dims || dims.width > MAX_IMAGE_DIMENSION || dims.height > MAX_IMAGE_DIMENSION ||
        dims.width * dims.height > MAX_IMAGE_PIXELS) {
      return fail(res, 400, 'Image dimensions are too large');
    }
    const usage = uploadUsage(user.id);
    if (usage.count >= LIMITS.uploadsPerUser || usage.bytes + buf.length > LIMITS.uploadUserBytes) {
      return fail(res, 413, 'Upload quota reached');
    }
    if (uploadTotalBytes + buf.length > LIMITS.uploadTotalBytes) {
      return fail(res, 413, 'Server upload storage is full');
    }
    const name = uid() + '.' + ext;
    const file = path.join(UPLOAD_DIR, name);
    fs.writeFileSync(file, buf, { flag: 'wx' });
    const entry = { name: name, userId: user.id, size: buf.length, at: now() };
    db.uploads.push(entry);
    uploadTotalBytes += buf.length;
    try {
      persist();
    } catch (e) {
      db.uploads.pop();
      uploadTotalBytes -= buf.length;
      try { fs.unlinkSync(file); } catch (ignored) { /* nothing to clean up */ }
      throw e;
    }
    return send(res, 201, { url: '/uploads/' + name });
  }

  /* ---- static files ---- */

  if (method === 'GET' || method === 'HEAD') {
    return serveStatic(req, res, pathname);
  }

  return fail(res, 404, 'Not found');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

// Only these files are ever served. An allowlist beats a blocklist: adding a
// new server-side file can never accidentally expose it over HTTP.
const STATIC_FILES = new Set([
  '/index.html',
  '/app.html',
  '/checkout.html',
  '/styles.css',
  '/pricing.css',
  '/checkout.css',
  '/app.js',
  '/sw.js',
  '/digits.js',
  '/chem.js',
  '/pricing.js',
  '/checkout.js',
  '/plans.js',
  '/learning.js',
  '/feedback.css',
  '/feedback.js',
  '/apple.css',
  '/sounds.js',
  '/manifest.webmanifest',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/icon.svg',
  '/mark.svg',
  '/plus-jakarta-sans.ttf',
  '/fonts/amiri-arabic-400.woff2',
  '/fonts/amiri-arabic-700.woff2',
  '/fonts/amiri-latin-400.woff2',
  '/fonts/amiri-latin-700.woff2',
  '/fonts/hanken-grotesk-latin.woff2',
  '/fonts/ibm-plex-mono-400.woff2',
  '/fonts/ibm-plex-mono-500.woff2',
  '/fonts/newsreader-italic-latin.woff2',
  '/fonts/newsreader-latin.woff2',
  '/fonts/OFL-LICENSES.txt',
  '/favicon.ico',
]);

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html'
    : (pathname === '/checkout' || pathname === '/checkout/') ? '/checkout.html'
    : pathname;
  try { rel = decodeURIComponent(rel); } catch (e) { /* keep the raw form */ }

  // Normalise away any . or .. segments before matching.
  const parts = [];
  rel.split('/').forEach((seg) => {
    if (!seg || seg === '.') return;
    if (seg === '..') { parts.pop(); return; }
    parts.push(seg);
  });
  rel = '/' + parts.join('/');

  // Serve uploaded images from the data/uploads directory.
  const uploadMatch = rel.match(/^\/uploads\/([\w-]+\.(jpg|jpeg|png|gif|webp|svg))$/i);
  if (uploadMatch) {
    const file = path.join(UPLOAD_DIR, uploadMatch[1]);
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      const headers = {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
      };
      // An SVG is a document, not just pixels. Sandbox it so a legacy or
      // hand-placed file cannot run script in the app origin.
      if (/\.svg$/i.test(file)) {
        headers['Content-Security-Policy'] = "sandbox; default-src 'none'; style-src 'unsafe-inline'";
      }
      res.writeHead(200, headers);
      res.end(req.method === 'HEAD' ? undefined : data);
    });
    return;
  }

  if (!STATIC_FILES.has(rel)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }

  const file = path.join(ROOT, rel);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      // always revalidate so edits show up without a hard refresh
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

/* ---------------------------------------------------------------- server */

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' data: https://fonts.gstatic.com https://fonts.googleapis.com; " +
    "img-src 'self' data: blob: https: http:; connect-src 'self'; " +
    "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; " +
    "worker-src 'self'; manifest-src 'self'");
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  let url;
  try { url = new URL(req.url, 'http://' + (req.headers.host || 'localhost')); }
  catch (e) { return fail(res, 400, 'Bad request'); }

  handle(req, res, url).catch((err) => {
    if (res.headersSent) return;
    if (err && err.status === 400) return fail(res, 400, err.expose && err.message ? err.message : 'Invalid JSON');
    if (err && err.status === 413) return fail(res, 413, err.expose && err.message ? err.message : 'Payload too large');
    if (err && err.status === 415) return fail(res, 415, err.expose && err.message ? err.message : 'Send JSON');
    console.error(err);
    fail(res, 500, 'Server error');
  });
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log('Hifz server on http://' + HOST + ':' + PORT);
    console.log('Data file: ' + DB_FILE);
  });
}

module.exports = { DEMO, demoConfig, demoProjection, mergeProgressState, gradeCard, imageDimensions, db, server };
