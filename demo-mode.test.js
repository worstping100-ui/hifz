'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hifz-demo-'));
process.env.DATA_DIR = tmp;

const api = require('./server.js');

function sampleDeck() {
  return {
    id: 'deck1',
    title: 'Deck',
    sections: ['A', 'B', 'C', 'D'],
    examSections: ['2021-2022', '2022-2023', '2023-2024'],
    cards: [
      { key: 'a1', type: 'basic', q: 'A', a: '1', section: 'A' },
      { key: 'b1', type: 'basic', q: 'B', a: '2', section: 'B' },
      { key: 'c1', type: 'basic', q: 'C', a: '3', section: 'C' },
      { key: 'd1', type: 'basic', q: 'D', a: '4', section: 'D' },
      { key: 'e21', type: 'basic', q: 'E21', a: '5', exam: true, section: '2021-2022' },
      { key: 'e22', type: 'basic', q: 'E22', a: '6', exam: true, section: '2022-2023' },
      { key: 'e23', type: 'basic', q: 'E23', a: '7', exam: true, section: '2023-2024' },
    ],
  };
}

let base;
test.before(async () => {
  api.db.decks.push(sampleDeck());
  await new Promise((resolve) => api.server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + api.server.address().port;
});

test.after(async () => {
  await new Promise((resolve) => api.server.close(resolve));
});

test('default projection unlocks first two chapters and newest exam', () => {
  const p = api.demoProjection(sampleDeck());
  assert.deepEqual(p.chapters, ['A', 'B']);
  assert.deepEqual(p.exams, ['2023-2024']);
  assert.ok(p.cardKeys.has('a1'));
  assert.ok(p.cardKeys.has('b1'));
  assert.ok(p.cardKeys.has('e23'));
  assert.ok(!p.cardKeys.has('c1'));
  assert.ok(!p.cardKeys.has('d1'));
  assert.ok(!p.cardKeys.has('e21'));
  assert.ok(!p.cardKeys.has('e22'));
  assert.equal(p.lockedChapters.length, 2);
  assert.equal(p.lockedExams.length, 2);
  assert.equal(p.totalCards, sampleDeck().cards.length);
});

test('demoFree card unlocks its chapter beyond the limit', () => {
  const deck = sampleDeck();
  deck.cards.find((c) => c.key === 'c1').demoFree = true;
  const p = api.demoProjection(deck);
  assert.deepEqual(p.chapters, ['A', 'B', 'C']);
  assert.ok(p.cardKeys.has('c1'));
});

test('per-deck demo config overrides defaults', () => {
  const deck = sampleDeck();
  deck.demo = { chapters: 1, exams: 2 };
  const p = api.demoProjection(deck);
  assert.deepEqual(p.chapters, ['A']);
  assert.deepEqual(p.exams, ['2023-2024', '2022-2023']);
});

test('deck with one chapter and no exams unlocks all', () => {
  const deck = {
    id: 'small',
    title: 'Small',
    sections: ['Only'],
    examSections: [],
    cards: [{ key: 'only1', type: 'basic', q: 'Q', a: 'A', section: 'Only' }],
  };
  const p = api.demoProjection(deck);
  assert.deepEqual(p.chapters, ['Only']);
  assert.deepEqual(p.exams, []);
  assert.ok(p.cardKeys.has('only1'));
  assert.equal(p.lockedChapters.length, 0);
  assert.equal(p.lockedExams.length, 0);
});

test('merge keeps the more advanced progress row and returns one row', () => {
  const existing = { userId: 'u', deckId: 'd', key: 'k', misses: 0, due: 5000, interval: 3, reps: 2, lastAt: 900 };
  const weaker = { userId: 'u', deckId: 'd', key: 'k', misses: 1, due: 10, interval: 1, reps: 1, lastAt: 1000 };
  const merged = api.mergeProgressState(existing, weaker);
  assert.deepEqual(merged, existing);
  assert.equal(Array.isArray(merged), false);

  const stronger = { userId: 'u', deckId: 'd', key: 'k', misses: 0, due: 9000, interval: 8, reps: 3, lastAt: 1100 };
  assert.deepEqual(api.mergeProgressState(existing, stronger), stronger);
});

test('gradeCard grades a true/false answer without server progress fields', () => {
  const graded = api.gradeCard(
    { key: 'tf1', type: 'tf', q: 'Q', a: 'true', why: '' },
    'answer',
    { value: true }
  );
  assert.equal(graded.out.correct, true);
  assert.equal(graded.commit, true);
  assert.equal(graded.correct, true);
  assert.equal(Object.hasOwn(graded.out, 'misses'), false);
  assert.equal(Object.hasOwn(graded.out, 'streak'), false);
});

test('guest deck list omits locked cards and answers', async () => {
  const res = await fetch(base + '/api/decks');
  assert.equal(res.status, 200);
  const data = await res.json();
  const deck = data.decks.find((d) => d.id === 'deck1');
  assert.ok(deck);
  assert.deepEqual(deck.cards.map((c) => c.key).sort(), ['a1', 'b1', 'e23']);
  for (const card of deck.cards) {
    for (const field of ['a', 'why', 'correct', 'match', 'items']) {
      assert.equal(Object.hasOwn(card, field), false, 'leaked ' + field);
    }
  }
  assert.equal(deck.demo.chapters, 2);
  assert.equal(deck.demo.totalCards, sampleDeck().cards.length);
});

test('guest grading refuses locked cards and never returns saved progress', async () => {
  const post = (key) => fetch(base + '/api/demo/decks/deck1/study/' + key + '/reveal', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    // A reveal now requires an attempt or an explicit "I don't know".
    body: JSON.stringify({ dontKnow: true }),
  });
  const locked = await post('c1');
  assert.equal(locked.status, 404);
  const unlocked = await post('a1');
  assert.equal(unlocked.status, 200);
  const data = await unlocked.json();
  assert.equal(data.a, '1');
  assert.equal(Object.hasOwn(data, 'misses'), false);
  assert.equal(Object.hasOwn(data, 'streak'), false);
});

test('signed-in deck list still includes answers', async () => {
  const email = 'signed-' + Date.now() + '@example.test';
  const signup = await fetch(base + '/api/signup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123' }),
  });
  assert.equal(signup.status, 201);
  const cookie = signup.headers.get('set-cookie').split(';')[0];

  const put = await fetch(base + '/api/decks/owned1', {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Owned', cards: [{ key: 'own1', type: 'tf', q: 'Q', a: 'true' }] }),
  });
  assert.equal(put.status, 200);

  const list = await fetch(base + '/api/decks', { headers: { cookie } });
  const data = await list.json();
  const deck = data.decks.find((d) => d.id === 'owned1');
  assert.equal(deck.cards[0].a, 'true');
});

test('demo merge upserts unlocked progress once and is idempotent', async () => {
  const email = 'merge-' + Date.now() + '@example.test';
  const signup = await fetch(base + '/api/signup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123' }),
  });
  assert.equal(signup.status, 201);
  const { user } = await signup.json();
  const cookie = signup.headers.get('set-cookie').split(';')[0];
  const at = Date.now();
  const body = JSON.stringify({
    progress: [
      { deckId: 'deck1', key: 'a1', misses: 0, due: at + 864e5, interval: 1, reps: 1, lastAt: at },
      { deckId: 'deck1', key: 'c1', misses: 0, due: at + 864e5, interval: 1, reps: 1, lastAt: at },
    ],
    days: [new Date(at).toISOString().slice(0, 10)],
  });

  const first = await fetch(base + '/api/demo/merge', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body,
  });
  assert.equal(first.status, 200);
  const result = await first.json();
  assert.equal(result.merged, 1);
  assert.equal(result.skipped, 1);
  assert.equal(api.db.progress.filter((p) => p.userId === user.id && p.key === 'a1').length, 1);

  const second = await fetch(base + '/api/demo/merge', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body,
  });
  assert.equal((await second.json()).merged, 0);
});
