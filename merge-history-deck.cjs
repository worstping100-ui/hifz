/*
 * Merge the two تاريخ الوطن العربي review-card markdown files into the live تاريخ deck.
 *
 *   node merge-history-deck.cjs
 *
 * Chapters 1-3 come from tarikh-al-watan-al-arabi-flashcards.md and chapters
 * 4-6 from تاريخ الوطن العربي 25-26 - بطاقات مراجعة كاملة.md. Existing exam
 * folders and their cards are kept exactly as they are. Chapter card keys are
 * deterministic, so re-running replaces them without losing study history.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;
const dbFile = path.join(root, 'data', 'db.json');
const deckFile = path.join(root, 'decks', 'تاريخ.deck');
const TITLE = 'تاريخ';
const OWNER_EMAIL = 'hifzflashcards@gmail.com';
const SOURCES = [
  {
    file: 'C:\\Users\\LONGO\\Downloads\\tarikh-al-watan-al-arabi-flashcards.md',
    cardHeader: /^### بطاقة (\d+)\.(\d+) · الصعوبة (\d)\/5\s*$/,
    labels: { q: 'س', a: 'ج', why: 'شرح' },
    expectedCards: 79,
  },
  {
    file: 'C:\\Users\\LONGO\\Downloads\\تاريخ الوطن العربي 25-26 - بطاقات مراجعة كاملة.md',
    cardHeader: /^### البطاقة (\d+)\.(\d+) · الصعوبة (\d)\/5\s*$/,
    labels: { q: 'Q', a: 'A', why: 'Explanation' },
    expectedCards: 172,
  },
];

const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
const owner = db.users.find((u) => u.email === OWNER_EMAIL);
if (!owner) throw new Error('Owner not found: ' + OWNER_EMAIL);
const deck = db.decks.find((d) => d.title === TITLE && d.ownerId === owner.id);
if (!deck) throw new Error('History deck not found: ' + TITLE);

function cleanMarkdown(text) {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim().replace(/\*\*(.+?)\*\*/g, '$1').replace(/ {2,}/g, ' '))
    .filter((line) => line.length > 0)
    .join('\n');
}

function parseCards(src, spec) {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  let chapter = '';
  let card = null;
  let field = '';
  const cards = [];
  const fields = {
    q: new RegExp('^\\*\\*' + spec.labels.q + ':\\*\\*\\s*(.*)$'),
    a: new RegExp('^\\*\\*' + spec.labels.a + ':\\*\\*\\s*(.*)$'),
    why: new RegExp('^\\*\\*' + spec.labels.why + ':\\*\\*\\s*(.*)$'),
  };

  const flush = () => {
    if (!card) return;
    const q = cleanMarkdown(card.q.join('\n'));
    const a = cleanMarkdown(card.a.join('\n'));
    const why = cleanMarkdown(card.why.join('\n'));
    if (!chapter || !q || !a) throw new Error('Unparsed card: ' + card.header);
    cards.push({ header: card.header, section: chapter, q, a, why, difficulty: card.difficulty });
    card = null;
  };

  for (const line of lines) {
    const chapterMatch = line.match(/^## (الفصل .+)$/);
    if (chapterMatch) {
      flush();
      chapter = chapterMatch[1].trim();
      continue;
    }
    const headerMatch = line.match(spec.cardHeader);
    if (headerMatch) {
      flush();
      card = { header: line.trim(), difficulty: Number(headerMatch[3]), q: [], a: [], why: [] };
      field = '';
      continue;
    }
    if (!card) continue;
    if (/^\s*<\/details>\s*$/.test(line)) {
      flush();
      field = '';
      continue;
    }
    if (/^\s*(?:<details>|<summary>.*<\/summary>)\s*$/.test(line)) continue;
    let matched = false;
    for (const [key, re] of Object.entries(fields)) {
      const m = line.match(re);
      if (m) {
        field = key;
        if (m[1]) card[key].push(m[1]);
        matched = true;
        break;
      }
    }
    if (!matched && field && line.trim() !== '') card[field].push(line);
  }
  flush();
  return cards;
}

const parsed = SOURCES.map((spec) => {
  const cards = parseCards(fs.readFileSync(spec.file, 'utf8'), spec);
  if (cards.length !== spec.expectedCards) {
    throw new Error(spec.file + ': expected ' + spec.expectedCards + ' cards, got ' + cards.length);
  }
  return cards;
});

const sections = [];
for (const cards of parsed) {
  for (const card of cards) {
    if (!sections.includes(card.section)) sections.push(card.section);
  }
}
const order = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'];
sections.sort((a, b) => order.findIndex((x) => a.startsWith('الفصل ' + x + ':')) -
  order.findIndex((x) => b.startsWith('الفصل ' + x + ':')));
if (sections.length !== 6) throw new Error('Expected 6 chapters, got ' + sections.length);

const newCards = parsed.flat().map((raw) => {
  if (/\*\*|<details>|<\/details>|<summary>/.test(raw.q + raw.a + raw.why)) {
    throw new Error('Markup leaked into card: ' + raw.header);
  }
  const difficulty = raw.difficulty;
  return {
    key: crypto.createHash('sha1').update(raw.section + '|' + raw.q).digest('hex').slice(0, 32),
    type: 'basic',
    q: raw.q,
    a: raw.a,
    why: raw.why,
    level: difficulty <= 1 ? 'easy' : difficulty <= 3 ? 'mid' : 'hard',
    section: raw.section,
    difficulty,
    conceptId: TITLE + '::' + raw.section,
    retrieval: 'recall',
    promptKind: 'fact',
  };
});
if (newCards.length !== 251) throw new Error('Expected 251 cards, got ' + newCards.length);
if (new Set(newCards.map((c) => c.key)).size !== newCards.length) throw new Error('Duplicate card keys');

const oldCards = deck.cards || [];
const otherChapterCards = oldCards.filter((c) => !c.exam && !sections.includes(c.section));
const examCards = oldCards.filter((c) => c.exam);
const kept = otherChapterCards.concat(examCards);
const keys = new Set(kept.map((c) => c.key));
for (const card of newCards) {
  if (keys.has(card.key)) throw new Error('Key collision: ' + card.key);
}

const now = Date.now();
const oldSections = (deck.sections || []).filter((s) => !sections.includes(s));
deck.cards = newCards.concat(kept);
deck.sections = sections.concat(oldSections);
deck.description = 'بطاقات مراجعة من كتاب تاريخ الوطن العربي الحديث والمعاصر — الفصول الستة كاملة، مع أسئلة اختبارات السنوات الماضية محلولة ومجمعة في مجلد لكل سنة دراسية.';
deck.deckVersion = Math.max(deck.deckVersion || 1, 2);
deck.updatedAt = now;

const backup = path.join(root, 'data', 'db.backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json');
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
fs.writeFileSync(deckFile, JSON.stringify(out, null, 2) + '\n', 'utf8');

const counts = {};
for (const c of deck.cards) {
  const k = (c.exam ? 'EXAM ' : 'CH ') + c.section;
  counts[k] = (counts[k] || 0) + 1;
}
console.log('deck', deck.id, TITLE);
console.log('added chapter cards', newCards.length, 'kept exam cards', examCards.length, 'total', deck.cards.length);
console.log('sections', JSON.stringify(deck.sections, null, 1));
console.log('counts', JSON.stringify(counts, null, 1));
console.log('backup', backup);
