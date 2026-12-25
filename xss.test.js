'use strict';

// Stored-XSS guards. Every test here either (a) fails until the current hole is
// plugged, or (b) is a green invariant protecting legitimate Arabic text and
// safe image URLs from being damaged by the fixes.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hifz-xss-'));
process.env.DATA_DIR = tmp;
// The signup rate limit is per IP. Give each test signup its own forwarded IP
// so a long test run does not lock itself out.
process.env.TRUST_PROXY = '1';

const api = require('./server.js');

// An address with no whitespace, so only a deliberately permissive pattern
// lets it through.
const EVIL_EMAIL = '"><svg/onload=alert(1)>@evil.com';

const SHIPPED_SERVER = [
  'server.js',
];

const root = __dirname;
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

let signupIp = 0;
function signup(email) {
  return fetch(base + '/api/signup', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.1.0.' + (++signupIp) },
    body: JSON.stringify({ email, password: 'password123' }),
  });
}

let base;
test.before(async () => {
  await new Promise((resolve) => api.server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + api.server.address().port;
});

test.after(async () => {
  await new Promise((resolve) => api.server.close(resolve));
});

test('signup rejects an address containing HTML', async () => {
  const res = await signup(EVIL_EMAIL);
  assert.equal(res.status, 400);
});

test('signup still accepts ordinary addresses', async () => {
  for (const email of [
    'worst.ping100@gmail.com',
    'register-review@hifz.local',
    'student+tag@sub.domain.co.uk',
  ]) {
    const res = await signup(email);
    assert.equal(res.status, 201, email + ' -> ' + res.status);
    await res.text();
  }
});

test('upload refuses SVG, which would run script in the app origin', async () => {
  const cookie = (await signup('xss-upload-' + Date.now() + '@example.test')).headers
    .get('set-cookie')
    .split(';')[0];

  const res = await fetch(base + '/api/upload', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      image:
        'data:image/svg+xml;base64,' +
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>').toString('base64'),
    }),
  });
  assert.equal(res.status, 400);
  await res.text();
});

test('upload still accepts a PNG', async () => {
  const cookie = (await signup('xss-png-' + Date.now() + '@example.test')).headers
    .get('set-cookie')
    .split(';')[0];

  const res = await fetch(base + '/api/upload', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      image: 'data:image/png;base64,' + Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]).toString('base64'),
    }),
  });
  assert.ok(res.status === 200 || res.status === 201, 'PNG upload -> ' + res.status);
  const body = await res.json();
  assert.match(body.url, /^\/uploads\/[\w-]+\.png$/);
});

test('every shipped server.js validates email against a pattern that rejects HTML', () => {
  for (const rel of SHIPPED_SERVER) {
    const src = read(rel);
    const m = src.match(/const EMAIL_RE\s*=\s*(\/(?:[^\/\\\n]|\\.)+\/[gimsuy]*);/);
    assert.ok(m, rel + ': EMAIL_RE not found');
    const body = m[1].slice(1, m[1].lastIndexOf('/'));
    const flags = m[1].slice(m[1].lastIndexOf('/') + 1);
    const re = new RegExp(body, flags);
    assert.equal(re.test(EVIL_EMAIL), false, rel + ' accepts an HTML address');

    // The loose hand-written pattern must not survive anywhere in the file.
    assert.ok(
      src.indexOf('[^\\s@]+@[^\\s@]+') === -1,
      rel + ' still contains the permissive email pattern'
    );
  }
});

test('passwords are stored as salted scrypt hashes and verify correctly', async () => {
  const email = 'hashcheck-' + Date.now() + '@example.test';
  const created = await signup(email);
  assert.equal(created.status, 201);
  const createdUser = (await created.json()).user;
  const user = api.db.users.find((u) => u.email === email);
  assert.ok(user, 'user stored');
  assert.ok(user.salt, 'stored salt');
  assert.ok(user.hash, 'stored hash');
  assert.match(String(user.salt), /^[a-f0-9]{32}$/);
  assert.match(String(user.hash), /^[a-f0-9]{128}$/);

  const bad = await fetch(base + '/api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'wrongpassword' }),
  });
  assert.equal(bad.status, 401);

  const good = await fetch(base + '/api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123' }),
  });
  assert.equal(good.status, 200);
});

test('upload rejects a fake PNG whose bytes are not an image', async () => {
  const cookie = (await signup('fake-png-' + Date.now() + '@example.test')).headers
    .get('set-cookie')
    .split(';')[0];
  const res = await fetch(base + '/api/upload', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      image: 'data:image/png;base64,' +
        Buffer.from('<html><script>alert(1)</script></html>').toString('base64'),
    }),
  });
  assert.equal(res.status, 400);
  await res.text();
});

test('every response carries sniffing, framing and referrer protections', async () => {
  const res = await fetch(base + '/');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  await res.text();
});

test('legacy SVG uploads are served with a script-blocking policy', async () => {
  fs.mkdirSync(path.join(tmp, 'uploads'), { recursive: true });
  fs.writeFileSync(
    path.join(tmp, 'uploads', 'legacy.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
  );
  const res = await fetch(base + '/uploads/legacy.svg');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy') || '', /sandbox/);
  await res.text();
});

test('every shipped server.js carries the upload and response-header guards', () => {
  for (const rel of SHIPPED_SERVER) {
    const src = read(rel);
    assert.ok(src.includes('imageBytesMatch(ext, buf)'), rel + ': upload bytes are not checked');
    assert.ok(src.includes("'X-Content-Type-Options'"), rel + ': missing nosniff header');
    assert.ok(src.includes("Content-Security-Policy'] = \"sandbox"), rel + ': SVG is not sandboxed');
  }
});

test('card text survives save-and-reload with diacritics, punctuation and safe image URLs', async () => {
  const cookie = (await signup('xss-text-' + Date.now() + '@example.test')).headers
    .get('set-cookie')
    .split(';')[0];

  const q = 'قِسْمَةٌ وَنَصْبٌ: مَا إعرابُ «مُعَلِّمًا»؟ (أنظر: ص ١٢ — لاَ تَخْسِرْ!)';
  const a = 'منصوب وعلامة نصبه الفتحة الظاهرة، والألف منفصلة.';
  const cards = [
    { key: 't1', type: 'basic', q, a, section: 'النحو', img: '/uploads/pic.png' },
    { key: 't2', type: 'basic', q: 'سؤال آخر؟', a: 'جواب', img: 'https://example.com/img.png' },
  ];

  const put = await fetch(base + '/api/decks/xsstext', {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'اختبار', cards }),
  });
  assert.equal(put.status, 200);

  const list = await fetch(base + '/api/decks', { headers: { cookie } });
  const deck = (await list.json()).decks.find((d) => d.id === 'xsstext');
  assert.ok(deck, 'deck came back');
  assert.equal(deck.cards[0].q, q);
  assert.equal(deck.cards[0].a, a);
  assert.equal(deck.cards[0].section, 'النحو');
  assert.equal(deck.cards[0].img, '/uploads/pic.png');
  assert.equal(deck.cards[1].img, 'https://example.com/img.png');
  assert.equal(deck.name, 'اختبار');
});
