/*
 * Add the المطالعة والإنشاء flashcard deck (from flashcards-mutalaa-inshaa.md) to the library.
 *
 *   node merge-mutalaa-inshaa-deck.cjs
 *
 * Safe to re-run: the deck is matched by title and owner, and card keys are
 * deterministic, so existing study history for unchanged cards is kept.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;
const dbFile = path.join(root, 'data', 'db.json');
const mdFile = 'C:\\Users\\LONGO\\Downloads\\flashcards-mutalaa-inshaa.md';

const TITLE = 'المطالعة والإنشاء';
const SUBJECT = 'اللغة العربية';
const OWNER_EMAIL = 'hifzflashcards@gmail.com';

const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
const owner = db.users.find((u) => u.email === OWNER_EMAIL);
if (!owner) throw new Error('Owner not found: ' + OWNER_EMAIL);

/* ---- parse the markdown ---- */

const md = fs.readFileSync(mdFile, 'utf8');

function field(block, label) {
  const m = block.match(new RegExp('\\*\\*' + label + ':\\*\\*\\s*([\\s\\S]*?)(?=\\n\\s*\\n|\\n<details>|\\n</details>|\\n\\*\\*|$)'));
  return m ? m[1].trim() : '';
}

// Chapters come from the "## الفصل N: name" headings; walk them in order.
const sections = [];
for (const m of md.matchAll(/^## الفصل (\d+):\s*(.+)$/gm)) {
  sections.push('الفصل ' + m[1] + ': ' + m[2].trim());
}

// Cards follow their chapter heading, in document order.
const cards = [];
const chapterOfCard = md.split(/^## الفصل /m).slice(1);
chapterOfCard.forEach((chunk, i) => {
  const sec = sections[i];
  for (const block of chunk.split(/^### Card /m).slice(1)) {
    const header = block.split('\n', 1)[0];
    const diff = header.match(/Difficulty\s+(\d)\/5/);
    const q = field(block, 'Q');
    const a = field(block, 'A');
    const why = field(block, 'Explanation');
    if (!q || !a) throw new Error('Unparsed card: ' + header);
    const difficulty = diff ? Number(diff[1]) : 3;
    cards.push({
      key: crypto.createHash('sha1').update(sec + '|' + q).digest('hex').slice(0, 32),
      type: 'basic',
      q,
      a,
      why,
      level: difficulty <= 1 ? 'easy' : difficulty <= 3 ? 'mid' : 'hard',
      section: sec,
      difficulty,
      conceptId: TITLE + '::' + sec,
      retrieval: 'recall',
      promptKind: 'fact',
      explanationSource: 'ai',
    });
  }
});

if (!cards.length) throw new Error('No cards parsed');
if (new Set(cards.map((c) => c.key)).size !== cards.length) throw new Error('Duplicate card keys');

/* ---- merge into db.json ---- */

const now = Date.now();
let deck = db.decks.find((d) => d.title === TITLE && d.ownerId === owner.id);
if (deck) {
  deck.cards = cards;
  deck.sections = sections;
  deck.updatedAt = now;
} else {
  deck = {
    id: crypto.randomUUID(),
    ownerId: owner.id,
    sharedWith: [],
    title: TITLE,
    subject: SUBJECT,
    author: OWNER_EMAIL,
    description: 'بطاقات مراجعة من كتاب المطالعة والإنشاء للسنة الثالثة من مرحلة التعليم الثانوي (القسم الأدبي) — خمسة عشر فصلاً في الأدب والنثر والقراءة والإنشاء.',
    deckVersion: 1,
    price: '',
    changes: '',
    allowExport: true,
    sections,
    examSections: [],
    createdAt: now,
    updatedAt: now,
    cards,
  };
  db.decks.push(deck);
}

const backup = dbFile + '.bak-' + now;
fs.copyFileSync(dbFile, backup);
const tmp = dbFile + '.tmp-' + process.pid;
fs.writeFileSync(tmp, JSON.stringify(db, null, 2) + '\n', 'utf8');
fs.renameSync(tmp, dbFile);

// Export the same format the app imports/exports.
const out = {
  format: 'flashcards.deck',
  version: 1,
  title: deck.title,
  subject: deck.subject,
  author: deck.author,
  description: deck.description,
  deckVersion: deck.deckVersion,
  price: deck.price,
  changes: deck.changes,
  allowExport: deck.allowExport,
  sections: deck.sections,
  examSections: deck.examSections,
  cardCount: deck.cards.length,
  exportedAt: new Date().toISOString(),
  cards: deck.cards,
};
fs.writeFileSync(path.join(root, 'decks', TITLE + '.deck'), JSON.stringify(out, null, 2) + '\n', 'utf8');

const per = {};
for (const c of cards) per[c.section] = (per[c.section] || 0) + 1;
const levels = {};
for (const c of cards) levels[c.level] = (levels[c.level] || 0) + 1;
console.log('deck', deck.id, TITLE);
console.log('cards', cards.length);
console.log('per chapter', JSON.stringify(per, null, 1));
console.log('levels', JSON.stringify(levels));
console.log('backup', backup);
