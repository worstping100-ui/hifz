/*
 * Merge the exam papers into the live Islamic deck without touching progress.
 * Existing chapter cards keep their keys, so study history is preserved.
 */
const fs = require('fs');
const path = require('path');

const root = __dirname;
const deckFile = path.join(root, 'decks', 'التربية الإسلامية.deck');
const dbFile = path.join(root, 'data', 'db.json');
const deckId = '5d754943-b5a1-47a0-a9bc-5c3676156eea';

const built = JSON.parse(fs.readFileSync(deckFile, 'utf8'));
const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
const live = db.decks.find((d) => d.id === deckId);
if (!live) throw new Error('Islamic deck not found: ' + deckId);

const chapterCards = built.cards.filter((c) => !c.exam);
const examCards = built.cards.filter((c) => c.exam);
if (chapterCards.length !== live.cards.length) {
  throw new Error('Chapter count changed: live ' + live.cards.length + ', built ' + chapterCards.length);
}
for (let i = 0; i < chapterCards.length; i += 1) {
  if (chapterCards[i].key !== live.cards[i].key || chapterCards[i].q !== live.cards[i].q) {
    throw new Error('Chapter card order changed at ' + i);
  }
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backup = path.join(root, 'data', 'db.backup-' + stamp + '.json');
fs.copyFileSync(dbFile, backup);

live.cards = built.cards;
live.sections = built.sections;
live.examSections = built.examSections;
live.updatedAt = Date.now();

const tmp = dbFile + '.tmp-' + process.pid;
fs.writeFileSync(tmp, JSON.stringify(db, null, 2) + '\n', 'utf8');
fs.renameSync(tmp, dbFile);

console.log('backup', backup);
console.log('live cards', live.cards.length, 'exam cards', examCards.length);
console.log('examSections', live.examSections.join(', '));
