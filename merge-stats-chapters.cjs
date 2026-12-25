/*
 * Merge the chapter 3-6 cards into the live أسس الإحصاء deck.
 *
 *   node merge-stats-chapters.cjs
 *
 * Chapters 1-2 and every exam folder are kept exactly as they are. The new
 * section cards use deterministic keys, so re-running the script replaces them
 * without losing study history for the existing cards.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;
const dbFile = path.join(root, 'data', 'db.json');
const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
const deck = db.decks.find((d) => d.id === 'q8wvwthpcwz');
if (!deck) throw new Error('Stats deck not found');

const chapterData = require(path.join(process.env.TEMP, 'opencode', 'stats', 'chapter-data.cjs'));
const NEW_SECTIONS = Object.keys(chapterData);

function cardKey(section, q) {
  return crypto.createHash('sha1').update(section + '|' + q).digest('hex').slice(0, 32);
}

function cleanCard(section, raw) {
  const card = {
    key: cardKey(section, raw.q),
    type: raw.type,
    q: raw.q,
    a: raw.a,
    why: raw.why || '',
    level: raw.level || 'mid',
    section: section,
  };
  if (raw.img) card.img = raw.img;
  if (raw.type === 'mcq') {
    card.choices = raw.choices.slice();
    card.correct = raw.correct;
  }
  return card;
}

const existing = deck.cards || [];
const kept = existing.filter((c) => c.exam || NEW_SECTIONS.indexOf(c.section) === -1);
const dropped = existing.length - kept.length;

const keys = new Set(kept.map((c) => c.key));
const added = [];
for (const section of NEW_SECTIONS) {
  for (const raw of chapterData[section]) {
    const card = cleanCard(section, raw);
    if (keys.has(card.key)) throw new Error('Key collision: ' + card.key + ' (' + card.q + ')');
    keys.add(card.key);
    added.push(card);
  }
}

deck.cards = kept.concat(added);

// Keep the chapter order stable and drop any stale labels of the new chapters.
const oldSections = (deck.sections || []).filter((s) => NEW_SECTIONS.indexOf(s) === -1);
deck.sections = oldSections.concat(NEW_SECTIONS);
deck.subject = deck.subject || 'إحصاء';
deck.description = 'بطاقات مراجعة من كتاب أسس الإحصاء — الفصول الستة كاملة، مع رسوم توضيحية للأسئلة التي تحتاجها.';
deck.deckVersion = 3;
deck.updatedAt = Date.now();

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
  examSections: deck.examSections || [],
  cardCount: deck.cards.length,
  exportedAt: new Date().toISOString(),
  cards: deck.cards,
};
fs.writeFileSync(path.join(root, 'decks', 'أسس الإحصاء.deck'), JSON.stringify(out, null, 2) + '\n', 'utf8');

const counts = {};
for (const c of deck.cards) {
  const k = (c.exam ? 'EXAM ' : 'CH ') + (c.section || '');
  counts[k] = (counts[k] || 0) + 1;
}
console.log('kept', kept.length, 'dropped old chapter 3-6 cards', dropped, 'added', added.length);
console.log('total cards', deck.cards.length);
console.log(counts);
console.log('backup', backup);
