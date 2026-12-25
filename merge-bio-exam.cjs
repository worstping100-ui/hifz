/*
 * Add / replace the biology "second session 2021/2022" exam folder.
 *
 *   node merge-bio-exam.cjs
 *
 * Reads card definitions from
 *   %TEMP%\opencode\bio-exam\cards.cjs
 * and replaces only cards whose section equals SECTION below. Every other
 * chapter and exam folder is kept exactly as it is.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SECTION = 'دور التاني 2021/2022';
const DECK_ID = 'd4d6c68c-f2ed-4d0a-b1b6-3a6f76849fc3';

const root = __dirname;
const dbFile = path.join(root, 'data', 'db.json');
const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
const deck = db.decks.find((d) => d.id === DECK_ID);
if (!deck) throw new Error('Biology deck not found');

const rawCards = require(path.join(process.env.TEMP, 'opencode', 'bio-exam', 'cards.cjs'));
if (!Array.isArray(rawCards) || !rawCards.length) throw new Error('No cards to merge');

function cardKey(q) {
  return 'bio2122s-' + crypto.createHash('sha1').update(SECTION + '|' + q).digest('hex').slice(0, 12);
}

function clean(raw) {
  const card = {
    key: cardKey(raw.q),
    type: raw.type,
    q: raw.q,
    a: raw.a === undefined ? '' : raw.a,
    why: raw.why || '',
    level: raw.level || 'mid',
    section: SECTION,
    exam: true,
  };
  if (raw.type === 'mcq') {
    card.choices = raw.choices.slice();
    card.correct = raw.correct;
  }
  if (raw.img) card.img = raw.img;
  return card;
}

const existing = deck.cards || [];
const kept = existing.filter((c) => c.section !== SECTION);
const dropped = existing.length - kept.length;

const keys = new Set(kept.map((c) => c.key));
const added = rawCards.map(clean);
for (const c of added) {
  if (keys.has(c.key)) throw new Error('Key collision: ' + c.key);
  keys.add(c.key);
}

deck.cards = kept.concat(added);

const years = Array.isArray(deck.examSections) ? deck.examSections.slice() : [];
if (!years.some((y) => y === SECTION)) years.push(SECTION);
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
fs.writeFileSync(path.join(root, 'decks', 'أحياء.deck'), JSON.stringify(out, null, 2) + '\n', 'utf8');

console.log('section:', SECTION);
console.log('kept', kept.length, 'dropped old', dropped, 'added', added.length);
console.log('total cards', deck.cards.length, 'examSections', deck.examSections.length);
console.log('backup', backup);
