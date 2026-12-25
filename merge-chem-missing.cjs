/*
 * Add the remaining questions transcribed from four chemistry past papers.
 * Existing cards and study history are left untouched; only new keys are added.
 * The one known source-paper typo in c20202021-11 is corrected in place with
 * the same key so its progress is preserved.
 *
 *   node merge-chem-missing.cjs
 */
'use strict';
const fs = require('fs');
const path = require('path');

const DECK_ID = '365bb872-ac52-4c72-86f4-bbc476730254';
const CARDS_FILE = path.join(__dirname, 'tmp', 'chem-missing.json');
const root = __dirname;
const dbFile = path.join(root, 'data', 'db.json');

const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
const deck = db.decks.find((d) => d.id === DECK_ID);
if (!deck) throw new Error('Chemistry deck not found');

const raw = JSON.parse(fs.readFileSync(CARDS_FILE, 'utf8'));
if (!Array.isArray(raw) || !raw.length) throw new Error('No cards to merge');

const existing = Array.isArray(deck.cards) ? deck.cards.slice() : [];
const keys = new Set(existing.map((c) => c.key));

function shuffledIndexes(n) {
  const pool = [];
  const out = [];
  for (let i = 0; i < n; i += 1) pool.push(i);
  while (pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}

function normalize(rawCard) {
  if (!rawCard.key || !rawCard.q || !rawCard.type) throw new Error('Bad card: ' + JSON.stringify(rawCard));
  if (keys.has(rawCard.key)) throw new Error('Key collision: ' + rawCard.key);
  keys.add(rawCard.key);

  const card = {
    key: rawCard.key,
    type: rawCard.type,
    q: rawCard.q,
    a: rawCard.a == null ? '' : rawCard.a,
    why: rawCard.why || '',
    level: ['easy', 'mid', 'hard'].includes(rawCard.level) ? rawCard.level : 'mid',
    exam: true,
    section: rawCard.section,
  };

  if (card.type === 'tf') {
    card.a = String(card.a).trim().toLowerCase() === 'false' ? 'false' : 'true';
  }
  if (card.type === 'mcq') {
    if (!Array.isArray(rawCard.choices) || rawCard.choices.length < 2) throw new Error('MCQ without choices: ' + card.key);
    card.choices = rawCard.choices.slice();
    const correct = Number(rawCard.correct);
    if (!Number.isInteger(correct) || correct < 0 || correct >= card.choices.length) {
      throw new Error('Bad correct index: ' + card.key);
    }
    card.correct = correct;
    card.a = card.choices[correct];
  }
  if (card.type === 'match') {
    const pairs = Array.isArray(rawCard.pairs) ? rawCard.pairs : [];
    if (pairs.length < 2 || pairs.length > 8) throw new Error('Match needs 2–8 pairs: ' + card.key);
    const left = pairs.map((p) => String(p.l || '').trim());
    const authoredRight = pairs.map((p) => String(p.r || '').trim());
    if (left.some((x) => !x) || authoredRight.some((x) => !x)) throw new Error('Empty match phrase: ' + card.key);
    if (new Set(left.map((x) => x.toLowerCase())).size !== left.length) throw new Error('Duplicate left phrase: ' + card.key);
    if (new Set(authoredRight.map((x) => x.toLowerCase())).size !== authoredRight.length) throw new Error('Duplicate right phrase: ' + card.key);

    const order = shuffledIndexes(authoredRight.length);
    card.left = left;
    card.right = order.map((i) => authoredRight[i]);
    card.match = left.map((_, i) => order.indexOf(i));
    card.a = left.map((l, i) => l + ' \u2192 ' + authoredRight[i]).join('\u061b ');
  }
  return card;
}

const added = raw.map(normalize);

// Fix the one mistranscribed source question without changing its key, so any
// study history attached to c20202021-11 follows the corrected card.
const fix = existing.find((c) => c.key === 'c20202021-11');
if (!fix) throw new Error('c20202021-11 not found');
fix.q = 'جميع الفلزات توجد في الحالة الصلبة عدا البروم (Br) فهو في الحالة السائلة.';
fix.a = 'false';
fix.why = 'البروم ليس فلزًا؛ الزئبق هو الفلز السائل في درجة الحرارة العادية.';

deck.cards = existing.concat(added);
const years = Array.isArray(deck.examSections) ? deck.examSections.slice() : [];
for (const c of added) if (!years.includes(c.section)) years.push(c.section);
deck.examSections = years;
deck.updatedAt = Date.now();
deck.deckVersion = (deck.deckVersion || 1) + 1;

const backup = dbFile + '.bak-' + Date.now();
fs.copyFileSync(dbFile, backup);
const tmp = dbFile + '.tmp-' + process.pid;
fs.writeFileSync(tmp, JSON.stringify(db, null, 2) + '\n', 'utf8');
fs.renameSync(tmp, dbFile);

const out = {
  format: 'flashcards.deck',
  version: 1,
  title: deck.title,
  subject: deck.subject,
  author: deck.author || 'Hifz',
  description: deck.description,
  deckVersion: deck.deckVersion,
  price: deck.price || '',
  changes: deck.changes || '',
  allowExport: deck.allowExport !== false,
  sections: deck.sections,
  examSections: deck.examSections,
  cardCount: deck.cards.length,
  exportedAt: new Date().toISOString(),
  cards: deck.cards,
};
fs.writeFileSync(path.join(root, 'decks', deck.title + '.deck'), JSON.stringify(out, null, 2) + '\n', 'utf8');

console.log('added', added.length, 'cards');
console.log('total', deck.cards.length, '| deckVersion', deck.deckVersion);
console.log('match cards', added.filter((c) => c.type === 'match').length);
console.log('backup', backup);
