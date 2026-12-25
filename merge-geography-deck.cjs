/*
 * Add the environmental geography flashcard deck (from geography-flashcards.md)
 * to the library.
 *
 *   node merge-geography-deck.cjs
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
const mdFile = 'C:\\Users\\LONGO\\Downloads\\geography-flashcards.md';

const TITLE = 'جغرافية البيئة';
const SUBJECT = 'الجغرافيا';
const TRACK = 'literary';
const OWNER_EMAIL = 'hifzflashcards@gmail.com';

const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
const owner = db.users.find((u) => u.email === OWNER_EMAIL);
if (!owner) throw new Error('Owner not found: ' + OWNER_EMAIL);

/* ---- parse the markdown ---- */

const md = fs.readFileSync(mdFile, 'utf8');

// The source mixes markdown emphasis with a little LaTeX; the app renders
// plain text, so both are converted here instead of leaking into cards.
const SUBS = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
const sub = (n) => String(n).split('').map((d) => SUBS[d]).join('');
function latex(src) {
  return src
    .replace(/\\xrightarrow\{([^}]*)\}/g, (_, label) => '→ (' + label + ')')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/_\{(\d+)\}/g, (_, n) => sub(n))
    .replace(/_(\d)/g, (_, n) => sub(n))
    .replace(/\\[a-zA-Z]+/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
const clean = (s) => s
  .replace(/\*\*(.+?)\*\*/g, '$1')
  .replace(/\$\$([\s\S]+?)\$\$/g, (_, x) => latex(x))
  .replace(/\$([^$]+?)\$/g, (_, x) => latex(x))
  .replace(/[ \t]+$/gm, '')
  .trim();

// The source writes list labels as "أ) ..." or "1) ...". A bare closing paren
// trips the text audit, so give each label its opening paren. Parentheses that
// already have an opener are left alone ("(أ + ب)" stays as it is).
function normalizeMarkers(s) {
  let depth = 0;
  let out = '';
  for (const ch of s) {
    if (ch === '(') depth += 1;
    if (ch === ')') {
      if (depth > 0) depth -= 1;
      else {
        out = out.replace(/(^|\s)([أ-ي]ـ?|\d+)$/, '$1($2)');
        continue;
      }
    }
    out += ch;
  }
  return out;
}

const sections = [];
const cards = [];
let section = null;
let card = null;
let mode = null;

function flush() {
  if (!card) return;
  const join = (part) => normalizeMarkers(clean(part.join('\n')));
  const q = join(card.q);
  const a = join(card.a);
  const why = join(card.why);
  if (!q || !a) throw new Error('Unparsed card: ' + card.header);
  cards.push({
    key: crypto.createHash('sha1').update(section + '|' + q).digest('hex').slice(0, 32),
    type: 'basic',
    q,
    a,
    why,
    level: card.difficulty <= 1 ? 'easy' : card.difficulty <= 3 ? 'mid' : 'hard',
    section,
    difficulty: card.difficulty,
    conceptId: TITLE + '::' + section,
    retrieval: 'recall',
    promptKind: 'fact',
  });
  card = null;
}

for (const line of md.split(/\r?\n/)) {
  const chapter = line.match(/^## (.+)$/);
  if (chapter) {
    flush();
    section = chapter[1].trim();
    sections.push(section);
    continue;
  }
  const header = line.match(/^### Card \d+\.\d+ · Difficulty (\d)\/5\s*$/);
  if (header) {
    flush();
    card = { header: line.trim(), difficulty: Number(header[1]), q: [], a: [], why: [] };
    mode = null;
    continue;
  }
  if (!card) continue;
  if (/^\s*(?:<\/?details>|<summary>.*<\/summary>)\s*$/.test(line)) continue;
  const q = line.match(/^\*\*Q:\*\*\s?(.*)$/);
  if (q) { mode = 'q'; card.q.push(q[1]); continue; }
  const a = line.match(/^\*\*A:\*\*\s?(.*)$/);
  if (a) { mode = 'a'; card.a.push(a[1]); continue; }
  const why = line.match(/^\*\*Explanation:\*\*\s?(.*)$/);
  if (why) { mode = 'why'; card.why.push(why[1]); continue; }
  if (mode && line.trim() !== '') card[mode].push(line);
}
flush();

if (!cards.length) throw new Error('No cards parsed');
if (!sections.length) throw new Error('No chapters parsed');
if (new Set(cards.map((c) => c.key)).size !== cards.length) throw new Error('Duplicate card keys');
for (const c of cards) {
  if (/<details>|<\/details>|<summary>|\*\*/.test(c.q + c.a + c.why)) throw new Error('Markup leaked into card: ' + c.q);
}

/* ---- merge into db.json ---- */

const now = Date.now();
let deck = db.decks.find((d) => d.title === TITLE && d.ownerId === owner.id);
if (deck) {
  deck.cards = cards;
  deck.sections = sections;
  deck.track = TRACK;
  deck.updatedAt = now;
} else {
  deck = {
    id: crypto.randomUUID(),
    ownerId: owner.id,
    sharedWith: [],
    title: TITLE,
    subject: SUBJECT,
    track: TRACK,
    author: OWNER_EMAIL,
    description: 'بطاقات مراجعة لمقرر جغرافية البيئة — خمسة فصول: مفهوم البيئة وأهميتها، وخصائص البيئة، والتجمعات السكانية ومشكلاتها، والتلوث البيئي، وحماية البيئة والتنمية المستدامة.',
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
  track: deck.track,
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
