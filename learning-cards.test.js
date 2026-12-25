'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Audit = require('./audit-learning-cards.cjs');

const deck = { title: 'كيمياء', cards: [] };

test('basic recall cards receive stable concept and retrieval metadata', () => {
  const card = { key: 'c1', type: 'basic', q: 'ما هو الجدول الدوري؟', a: 'تصنيف للعناصر.', level: 'mid', section: 'الباب الاول' };
  const enriched = Audit.enrichCard(card, deck);
  assert.equal(enriched.difficulty, 3);
  assert.equal(enriched.retrieval, 'recall');
  assert.equal(enriched.promptKind, 'fact');
  assert.equal(enriched.conceptId, 'كيمياء::الباب الاول');
  assert.equal(enriched.q, card.q);
  assert.equal(enriched.a, card.a);
  assert.equal(enriched.level, 'mid');
});

test('explanation and application prompts increase cognitive demand', () => {
  const why = Audit.enrichCard({ type: 'basic', q: 'لماذا تتشابه الخواص؟', a: 'لأن…', level: 'easy' }, deck);
  assert.equal(why.difficulty, 2);
  assert.equal(why.promptKind, 'explanation');

  const calculation = Audit.enrichCard({ type: 'basic', q: 'احسب كتلة المادة بالجرام', a: '5 g', level: 'hard' }, deck);
  assert.equal(calculation.difficulty, 5);
  assert.equal(calculation.promptKind, 'application');
});

test('recognition and discrimination use appropriate retrieval modes', () => {
  const tf = Audit.enrichCard({ type: 'tf', q: 'العبارة صحيحة.', a: 'true', level: 'mid' }, deck);
  assert.equal(tf.difficulty, 2);
  assert.equal(tf.retrieval, 'recognition');

  const mcq = Audit.enrichCard({ type: 'mcq', q: 'اختر', choices: ['أ', 'ب'], correct: 0, level: 'hard' }, deck);
  assert.equal(mcq.difficulty, 4);
  assert.equal(mcq.retrieval, 'recognition');

  const match = Audit.enrichCard({ type: 'match', pairs: [{ l: 'A', r: '1' }, { l: 'B', r: '2' }], level: 'mid' }, deck);
  assert.equal(match.difficulty, 3);
  assert.equal(match.retrieval, 'discrimination');
});

test('list cards keep all expected items and gain list metadata', () => {
  const source = { type: 'basic', q: 'اذكر ثلاثة أجزاء', items: ['أ', 'ب', 'ج'], level: 'mid' };
  const enriched = Audit.enrichCard(source, deck);
  assert.deepEqual(enriched.items, source.items);
  assert.equal(enriched.promptKind, 'list');
  assert.equal(enriched.difficulty, 4);
});

test('enrichment is idempotent and preserves all content fields', () => {
  const source = {
    key: 'stable', type: 'mcq', q: 'Question?', choices: ['A', 'B'], correct: 1,
    why: 'Reason', level: 'mid', section: 'Unit', exam: true
  };
  const once = Audit.enrichCard(source, deck);
  const twice = Audit.enrichCard(once, deck);
  assert.deepEqual(twice, once);
  for (const field of ['key', 'type', 'q', 'choices', 'correct', 'why', 'level', 'section', 'exam']) {
    assert.deepEqual(twice[field], source[field]);
  }
});

test('audit reports per-deck distribution and nonfatal quality flags', () => {
  const report = Audit.auditDeck({
    title: 'Deck',
    cards: [
      { key: 'a', type: 'basic', q: 'What?', a: 'Answer', level: 'easy' },
      { key: 'b', type: 'tf', q: 'Statement?', a: 'true', level: 'hard', why: 'Reason' }
    ]
  });
  assert.equal(report.cardCount, 2);
  assert.equal(report.difficulty[1], 1);
  assert.equal(report.difficulty[4], 1);
  assert.equal(report.missingWhy, 1);
  assert.ok(Array.isArray(report.flags));
});

test('standalone guide explains implemented science without guarantees', () => {
  const guide = require('fs').readFileSync(require('path').join(__dirname, 'Hifz-learning-techniques.html'), 'utf8');
  for (const needle of [
    'Active recall', 'Corrective feedback', 'FSRS-6', 'Again', 'Hard', 'Good', 'Easy',
    'Interleaving', 'Self-explanation', 'Difficulty 1–5', 'Backlog',
    '5–10 minute break', 'Sleep', 'First-attempt recall', '5,480', 'Evidence strength',
    'not a guarantee', 'Learning styles'
  ]) {
    assert.ok(guide.includes(needle), `guide missing ${needle}`);
  }
  assert.doesNotMatch(guide, /\bconfidence\b/i);
  assert.doesNotMatch(guide, /High-confidence misses/i);
  assert.doesNotMatch(guide, /wrong auto-graded answer stayed Again/i);
  assert.match(guide, /correct MCQ forced Good/i);
  assert.ok(!guide.includes('data-action="mobile-decks"'));
  assert.ok(guide.includes('<meta name="viewport"'));
});

test('standalone guide constrains mobile grid and navigation width', () => {
  const guide = require('fs').readFileSync(require('path').join(__dirname, 'Hifz-learning-techniques.html'), 'utf8');
  assert.match(guide, /main\{min-width:0\}/);
  assert.match(guide, /\.toc\{[^}]*max-width:100%/);
});

test('operating documentation covers scheduler, metadata, and audit commands', () => {
  const readme = require('fs').readFileSync(require('path').join(__dirname, 'README.md'), 'utf8');
  for (const needle of ['FSRS-6', 'memoryDifficulty', 'db.reviews', 'audit-learning-cards.cjs', 'verify-learning-cards.cjs']) {
    assert.ok(readme.includes(needle), `README missing ${needle}`);
  }
  assert.doesNotMatch(readme, /\bconfidence\b/i);
  assert.doesNotMatch(readme, /High-confidence misses/i);

  const audit = require('fs').readFileSync(require('path').join(__dirname, 'docs/card-learning-audit.md'), 'utf8');
  assert.doesNotMatch(audit, /wrong auto-graded answer stayed Again/i);
  assert.match(audit, /correct MCQ forced Good/i);

  const auditGenerator = require('fs').readFileSync(require('path').join(__dirname, 'audit-learning-cards.cjs'), 'utf8');
  assert.doesNotMatch(auditGenerator, /four grades, sharing, and restart persistence/i);
  assert.match(auditGenerator, /correct MCQ forced Good/i);
});

test('linked evidence report separates generic confidence research from Hifz behavior', () => {
  const report = require('fs').readFileSync(require('path').join(__dirname, 'Hifz-learning-evidence-report.md'), 'utf8');
  assert.match(report, /\*\*Product scope:\*\* Hifz no longer collects student confidence or writes it to new reviews\. Existing legacy rows remain unchanged\. Confidence research below is generic background only\./);
  assert.match(report, /Confidence and metacognitive calibration \(generic research only\)/);
  assert.doesNotMatch(report, /Optional confidence collected before reveal|"confidence": 3|High-confidence wrong-answer rate|\| Confidence \| Before reveal/);
});

test('runtime migration changes only matching learning metadata', () => {
  const sourceDeck = {
    title: 'Deck',
    cards: [{ key: 'a', type: 'basic', q: 'Q', a: 'A', level: 'mid' }]
  };
  const db = {
    users: [{ id: 'u' }],
    shares: [{ code: 's' }],
    progress: [{ userId: 'u', deckId: 'd', key: 'a', reps: 2 }],
    decks: [{
      id: 'd', title: 'Deck',
      cards: [{ key: 'a', type: 'basic', q: 'Q', a: 'A', level: 'mid' }]
    }]
  };
  const before = JSON.parse(JSON.stringify(db));
  const result = Audit.migrateRuntimeMetadata(db, [sourceDeck]);
  assert.equal(result.updatedCards, 1);
  assert.deepEqual(db.users, before.users);
  assert.deepEqual(db.shares, before.shares);
  assert.deepEqual(db.progress, before.progress);
  assert.equal(db.decks[0].cards[0].q, 'Q');
  assert.equal(db.decks[0].cards[0].a, 'A');
  assert.equal(db.decks[0].cards[0].difficulty, 3);
  assert.equal(db.decks[0].cards[0].conceptId, 'Deck::general');
});
