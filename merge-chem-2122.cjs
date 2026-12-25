'use strict';
const fs = require('fs');
const path = require('path');

const SECTION = '2021/2022';
const DECK_ID = '365bb872-ac52-4c72-86f4-bbc476730254';
const CARDS_FILE = 'C:\\Users\\LONGO\\Documents\\hifz qodar\\tmp\\chem2122\\cards2122.json';

const root = __dirname;
const dbFile = path.join(root, 'data', 'db.json');
const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
const deck = db.decks.find((d) => d.id === DECK_ID);
if (!deck) throw new Error('Chemistry deck not found');

const raw = JSON.parse(fs.readFileSync(CARDS_FILE, 'utf8'));
if (!Array.isArray(raw) || raw.length !== 58) throw new Error('Expected 58 cards, got ' + raw.length);

const existing = deck.cards || [];
const kept = existing.filter((c) => c.section !== SECTION);
const dropped = existing.length - kept.length;

const keys = new Set(kept.map((c) => c.key));
const added = raw.map((c) => {
  if (!c.key || !c.q || !c.type) throw new Error('Bad card ' + c.key);
  if (keys.has(c.key)) throw new Error('Key collision: ' + c.key);
  keys.add(c.key);
  return Object.assign({ section: SECTION, exam: true }, c);
});

deck.cards = kept.concat(added);
const years = Array.isArray(deck.examSections) ? deck.examSections.slice() : [];
if (!years.includes(SECTION)) years.push(SECTION);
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

console.log('section', SECTION, '| added', added.length, '| dropped old', dropped);
console.log('total cards', deck.cards.length, '| examSections', deck.examSections.join(','));
console.log('backup', backup);
