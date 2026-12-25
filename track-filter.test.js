'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hifz-track-'));
process.env.DATA_DIR = tmp;
const api = require('./server.js');

let base;
let cookie;
let userId;

async function post(pathname, body, useCookie = true) {
  return fetch(base + pathname, {
    method: 'POST',
    headers: Object.assign(
      { 'content-type': 'application/json' },
      useCookie ? { cookie } : {}
    ),
    body: JSON.stringify(body || {})
  });
}

async function put(pathname, body) {
  return fetch(base + pathname, {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(body || {})
  });
}

async function get(pathname, useCookie = true) {
  return fetch(base + pathname, { headers: useCookie ? { cookie } : {} });
}

async function createDeck(id, title, track) {
  const deck = { title: title, cards: [{ key: 'card-' + id, q: 'Q ' + id, a: 'A ' + id }] };
  if (track !== undefined) deck.track = track;
  const res = await put('/api/decks/' + id, deck);
  assert.equal(res.status, 200);
  return (await res.json()).deck;
}

test.before(async () => {
  await new Promise((resolve) => api.server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + api.server.address().port;

  const signup = await post('/api/signup', {
    email: 'track-' + Date.now() + '@example.test',
    password: 'password123'
  }, false);
  assert.equal(signup.status, 201);
  cookie = signup.headers.get('set-cookie').split(';')[0];
  userId = (await signup.json()).user.id;
});

test.after(async () => {
  await new Promise((resolve) => api.server.close(resolve));
});

test('new account starter deck is science and deck API carries a track defaulting to both', async () => {
  const res = await get('/api/decks');
  assert.equal(res.status, 200);
  const decks = (await res.json()).decks;
  assert.ok(decks.length >= 1);
  assert.equal(decks[0].name, 'Sample · Spanish Basics');
  assert.equal(decks[0].track, 'science');
});

test('deck track is stored, validated, and returned to owner and guest', async () => {
  const science = await createDeck('track-science', 'Track science', 'science');
  assert.equal(science.track, 'science');
  const literary = await createDeck('track-literary', 'Track literary', 'literary');
  assert.equal(literary.track, 'literary');
  const fallback = await createDeck('track-fallback', 'Track fallback', 'unknown');
  assert.equal(fallback.track, 'both');
  const ours = await createDeck('track-missing', 'Track missing');
  assert.equal(ours.track, 'both');

  const owner = (await (await get('/api/decks')).json()).decks;
  assert.equal(owner.find((d) => d.id === 'track-science').track, 'science');
  assert.equal(owner.find((d) => d.id === 'track-literary').track, 'literary');

  const guest = (await (await get('/api/decks', false)).json()).decks;
  assert.equal(guest.find((d) => d.id === 'track-science').track, 'science');
  assert.equal(guest.find((d) => d.id === 'track-literary').track, 'literary');
});

test('study-due track filter keeps matching and both decks, and no filter keeps all', async () => {
  await createDeck('due-science', 'Due science', 'science');
  await createDeck('due-literary', 'Due literary', 'literary');
  await createDeck('due-both', 'Due both', 'both');
  const past = Date.now() - 60000;
  ['due-science', 'due-literary', 'due-both'].forEach((deckId) => {
    api.db.progress.push({
      userId: userId,
      deckId: deckId,
      key: 'card-' + deckId,
      misses: 0,
      due: past,
      interval: 0,
      reps: 0,
      lastAt: past
    });
  });

  const dueIds = async (query) => {
    const res = await get('/api/study-due' + query);
    assert.equal(res.status, 200);
    return (await res.json()).cards.map((card) => card.deckId);
  };

  const science = await dueIds('?track=science');
  assert.ok(science.includes('due-science'));
  assert.ok(science.includes('due-both'));
  assert.ok(!science.includes('due-literary'));

  const literary = await dueIds('?track=literary');
  assert.ok(literary.includes('due-literary'));
  assert.ok(literary.includes('due-both'));
  assert.ok(!literary.includes('due-science'));

  const all = await dueIds('');
  assert.ok(all.includes('due-science'));
  assert.ok(all.includes('due-literary'));
  assert.ok(all.includes('due-both'));

  const invalid = await dueIds('?track=unknown');
  assert.ok(invalid.includes('due-science'));
  assert.ok(invalid.includes('due-literary'));
  assert.ok(invalid.includes('due-both'));
});

test('client home switch, deck dialog track, backup/import, and due filtering are wired', () => {
  const html = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');

  assert.match(html, /id="track-switch"[^>]*role="radiogroup"/);
  assert.match(html, /data-action="set-track" data-track="science"[^>]*>علمي</);
  assert.match(html, /data-action="set-track" data-track="literary"[^>]*>أدبي</);
  assert.match(html, /المسار/);
  assert.match(html, /id="deck-track"[\s\S]*data-track="science"[\s\S]*>علمي<[\s\S]*data-track="literary"[\s\S]*>أدبي<[\s\S]*data-track="both"[\s\S]*>الاثنين</);
  assert.match(html, /id="deck-track"[\s\S]*data-track="both"[^>]*aria-checked="true"/);

  assert.match(app, /track: 'science'/);
  assert.match(app, /function visibleDecks\(/);
  assert.match(app, /case 'set-track':/);
  assert.match(app, /function updateTrackSwitch\(/);
  assert.match(app, /case 'deck-track':/);
  assert.match(app, /fromServer[\s\S]*track: deckTrack\(deck\.track\)/);
  assert.match(app, /toServer[\s\S]*track: deckTrack\(deck\.track\)/);
  assert.match(app, /cacheSummaries[\s\S]*track: deckTrack\(d\.track\)/);
  assert.match(app, /function viewDecksHome\(decks, mode\) \{\s*decks = visibleDecks\(decks\);/);
  assert.match(app, /function updateDueButton\(\)[\s\S]*visibleDecks\(state\.decks\)/);
  assert.match(app, /\/api\/study-due\?track=/);

  assert.match(css, /\.track-switch\s*\{/);
});
