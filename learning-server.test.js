'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hifz-learning-server-'));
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

async function get(pathname) {
  return fetch(base + pathname, { headers: { cookie } });
}

test.before(async () => {
  await new Promise(resolve => api.server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + api.server.address().port;

  const signup = await post('/api/signup', {
    email: 'learning-' + Date.now() + '@example.test',
    password: 'password123'
  }, false);
  assert.equal(signup.status, 201);
  cookie = signup.headers.get('set-cookie').split(';')[0];
  userId = (await signup.json()).user.id;

  const deck = {
    title: 'Learning test',
    cards: [
      {
        key: 'basic1', type: 'basic', q: 'Recall this', a: 'Canonical answer', why: 'Reason',
        difficulty: 4, conceptId: 'concept-a', retrieval: 'recall', promptKind: 'fact'
      },
      {
        key: 'tf1', type: 'tf', q: 'Statement', a: 'true', why: 'Reason',
        difficulty: 2, conceptId: 'concept-b', retrieval: 'recognition', promptKind: 'fact'
      },
      {
        key: 'mcq1', type: 'mcq', q: 'Choose', choices: ['Wrong', 'Right'], correct: 1,
        difficulty: 3, conceptId: 'concept-c', retrieval: 'recognition', promptKind: 'fact'
      },
      {
        key: 'match1', type: 'match', q: 'Connect', pairs: [{ l: 'A', r: '1' }, { l: 'B', r: '2' }],
        difficulty: 5, conceptId: 'concept-d', retrieval: 'discrimination', promptKind: 'application'
      }
    ]
  };
  const put = await fetch(base + '/api/decks/learning-deck', {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(deck)
  });
  assert.equal(put.status, 200);
});

test.after(async () => {
  await new Promise(resolve => api.server.close(resolve));
});

test.beforeEach(() => {
  api.db.progress = api.db.progress.filter(row => row.deckId !== 'learning-deck');
  api.db.reviews = api.db.reviews.filter(row => row.deckId !== 'learning-deck');
});

test('study prompts carry learning metadata but never answers', async () => {
  const res = await get('/api/decks/learning-deck/study');
  assert.equal(res.status, 200);
  const data = await res.json();
  const basic = data.cards.find(card => card.key === 'basic1');
  assert.equal(basic.difficulty, 4);
  assert.equal(basic.conceptId, 'concept-a');
  assert.equal(basic.retrieval, 'recall');
  assert.equal(basic.promptKind, 'fact');
  for (const field of ['a', 'why', 'correct', 'items', 'match']) {
    assert.equal(Object.hasOwn(basic, field), false, `leaked ${field}`);
  }
});

test('blank basic reveal returns the answer without scheduling', async () => {
  const blank = await post('/api/decks/learning-deck/study/basic1/reveal', {
    response: '   ', latencyMs: 1000
  });
  assert.equal(blank.status, 200);
  const blankData = await blank.json();
  assert.equal(blankData.a, 'Canonical answer');
  assert.equal(Object.hasOwn(blankData, 'due'), false);

  const skip = await post('/api/decks/learning-deck/study/basic1/reveal', {
    dontKnow: true, latencyMs: 1200
  });
  assert.equal(skip.status, 200);
  const data = await skip.json();
  assert.equal(data.a, 'Canonical answer');
  assert.equal(data.why, 'Reason');
  assert.equal(Object.hasOwn(data, 'due'), false, 'basic reveal must not schedule before grading');
});

test('four-grade self rating persists FSRS state and latency metadata', async () => {
  const res = await post('/api/decks/learning-deck/study/basic1/mark', {
    rating: 'hard', response: 'my attempt', latencyMs: 3456, confidence: 3
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.model, 'fsrs-6');
  assert.equal(data.lastRating, 'hard');
  assert.ok(data.interval >= 1);
  assert.ok(data.stability > 0);
  assert.equal(data.difficulty, 4, 'card content difficulty must stay 1–5');
  assert.ok(data.memoryDifficulty >= 1 && data.memoryDifficulty <= 10);

  const review = api.db.reviews.find(row =>
    row.userId === userId && row.deckId === 'learning-deck' && row.key === 'basic1');
  assert.ok(review);
  assert.equal(review.rating, 'hard');
  assert.equal(review.correct, true);
  assert.equal(Object.hasOwn(review, 'confidence'), false);
  assert.equal(review.latencyMs, 3456);
  assert.equal(review.model, 'fsrs-6');
  assert.ok(review.before);
  assert.ok(review.after);
});

test('legacy review rows keep their confidence value', async () => {
  const legacyReview = {
    userId,
    deckId: 'learning-deck',
    key: 'legacy1',
    at: 1700000000000,
    rating: 'good',
    correct: true,
    confidence: 2,
    latencyMs: 1200
  };
  const expected = JSON.parse(JSON.stringify(legacyReview));
  api.db.reviews.push(legacyReview);

  const res = await post('/api/decks/learning-deck/study/basic1/mark', {
    rating: 'good', latencyMs: 1500
  });
  assert.equal(res.status, 200);

  const stored = api.db.reviews.find(row => row.key === 'legacy1');
  assert.deepEqual(stored, expected);
  assert.equal(stored.confidence, 2);
});

test('auto-graded wrong answer cannot be upgraded by requested rating', async () => {
  const res = await post('/api/decks/learning-deck/study/tf1/answer', {
    value: false, rating: 'easy', latencyMs: 800
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.correct, false);
  assert.equal(data.lastRating, 'again');
  assert.equal(data.interval, 0);
  const review = api.db.reviews.find(row => row.deckId === 'learning-deck' && row.key === 'tf1');
  assert.equal(review.rating, 'again');
  assert.equal(review.correct, false);
  assert.equal(Object.hasOwn(review, 'confidence'), false);
});

test('auto-graded correct answer stays server-authoritative', async () => {
  const res = await post('/api/decks/learning-deck/study/mcq1/answer', {
    value: 1, rating: 'again', latencyMs: 900
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.correct, true);
  assert.equal(data.lastRating, 'good');
  assert.ok(data.interval >= 1);
  assert.equal(data.correctIndex, 1);
});

test('explicit do-not-know cannot be upgraded after answer reveal', async () => {
  const res = await post('/api/decks/learning-deck/study/basic1/mark', {
    rating: 'easy', dontKnow: true, latencyMs: 700
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.lastRating, 'again');
  assert.equal(data.interval, 0);
});

test('legacy progress migrates on the next review without NaN state', async () => {
  api.db.progress.push({
    userId, deckId: 'learning-deck', key: 'basic1', misses: 1,
    due: Date.now() - 86400000, interval: 8, reps: 3, lastAt: Date.now() - 8 * 86400000
  });
  const res = await post('/api/decks/learning-deck/study/basic1/mark', {
    rating: 'good', latencyMs: 1500
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.model, 'fsrs-6');
  assert.ok(Number.isFinite(data.stability));
  assert.ok(Number.isFinite(data.memoryDifficulty));
  assert.ok(Number.isFinite(data.due));
  assert.equal(data.misses, 0);
});
