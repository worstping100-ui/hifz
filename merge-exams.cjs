/*
 * Merge every subject's solved past-paper cards into the live decks without
 * touching chapter cards or their keys.
 *
 *   node merge-exams.cjs
 *
 * Existing exam cards are replaced with the full authored set. Chapter cards
 * keep their order and keys so study progress is preserved. A new تاريخ deck is
 * created because the source folder has history papers and no history deck.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;
const dbFile = path.join(root, 'data', 'db.json');
const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
const owner = db.users.find((u) => u.email === 'hifzflashcards@gmail.com');
if (!owner) throw new Error('Owner account not found');

const DECKS = [
  { key: 'chem', id: '365bb872-ac52-4c72-86f4-bbc476730254', title: 'كيمياء', prefix: 'c', file: 'كيمياء.deck' },
  { key: 'bio', id: 'd4d6c68c-f2ed-4d0a-b1b6-3a6f76849fc3', title: 'أحياء', prefix: 'b', file: 'أحياء.deck' },
  { key: 'eng', id: 'b9f7bbe1-efeb-4d5e-9b0f-59da5e164936', title: 'انجليزي', prefix: 'g', file: 'انجليزي.deck' },
  { key: 'ar', id: 'e440cb41-74b2-4ce0-b811-9b515134ca98', title: 'عربي', prefix: 'a', file: 'عربي.deck' },
  { key: 'lit', id: '907276d6-be6a-4627-a288-7f38b1ac93ce', title: 'أدب', prefix: 'l', file: 'أدب.deck' },
  { key: 'it', id: 'jpn4ly6bdr5', title: 'تقنية المعلومات', prefix: 't', file: 'تقنية المعلومات.deck' },
  { key: 'math', id: 'i4z0kpspftf', title: 'رياضيات', prefix: 'm', file: 'رياضيات.deck' },
  { key: 'phy', id: 'qs98rxbqz8q', title: 'فيزياء', prefix: 'p', file: 'فيزياء.deck' },
  { key: 'mech', id: 'joo2gmcpqgn', title: 'فيزياء ميكانيكا', prefix: 'k', file: 'فيزياء ميكانيكا.deck' },
  { key: 'stat', id: 'q8wvwthpcwz', title: 'أسس الإحصاء', prefix: 's', file: 'أسس الإحصاء.deck' },
  { key: 'hist', id: null, title: 'تاريخ', prefix: 'h', file: 'تاريخ.deck' },
];

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backup = path.join(root, 'data', 'db.backup-' + stamp + '.json');
fs.copyFileSync(dbFile, backup);

function buildExamCards(prefix, years) {
  const cards = [];
  for (const exam of years) {
    const yearStamp = exam.year.replace(/-/g, '');
    let n = 0;
    const push = (card) => {
      n += 1;
      const i = n - 1;
      card.key = prefix + yearStamp + '-' + String(n).padStart(2, '0');
      card.section = exam.year;
      card.exam = true;
      card.level = i % 6 === 5 ? 'hard' : (i % 3 === 1 ? 'mid' : 'easy');
      cards.push(card);
    };
    for (const [q, answer, why] of exam.tf) {
      push({ type: 'tf', q, a: answer ? 'true' : 'false', why });
    }
    for (const [q, choices, correct, why] of exam.mcq) {
      push({ type: 'mcq', q, choices: choices.slice(), correct, a: choices[correct], why });
    }
  }
  return cards;
}

function exportDeck(deck, file) {
  const out = {
    format: 'flashcards.deck',
    version: 1,
    title: deck.title,
    subject: deck.subject,
    author: deck.author || 'Hifz',
    description: deck.description || '',
    deckVersion: deck.deckVersion || 1,
    price: deck.price || '',
    changes: deck.changes || '',
    allowExport: deck.allowExport !== false,
    sections: deck.sections || [],
    examSections: deck.examSections || [],
    cardCount: deck.cards.length,
    exportedAt: new Date().toISOString(),
    cards: deck.cards,
  };
  fs.writeFileSync(path.join(root, 'decks', file), JSON.stringify(out, null, 2) + '\n', 'utf8');
}

let totalExam = 0;
for (const spec of DECKS) {
  const years = require(path.join(root, 'exam-data', spec.key + '.cjs'));
  const examCards = buildExamCards(spec.prefix, years);
  totalExam += examCards.length;

  let deck = spec.id ? db.decks.find((d) => d.id === spec.id) : null;
  if (!deck && spec.id) throw new Error('Deck not found: ' + spec.title + ' (' + spec.id + ')');

  if (!deck) {
    deck = {
      id: crypto.randomUUID(),
      ownerId: owner.id,
      sharedWith: [],
      title: spec.title,
      subject: spec.title,
      author: 'Hifz',
      description: 'أسئلة اختبارات السنوات الماضية في مادة التاريخ، محلولة ومجمعة في مجلد لكل سنة دراسية.',
      deckVersion: 1,
      price: '',
      changes: '',
      allowExport: true,
      sections: [],
      examSections: years.map((y) => y.year),
      cards: [],
      updatedAt: Date.now(),
    };
    db.decks.push(deck);
  }

  const chapterCards = (deck.cards || []).filter((c) => !c.exam);
  const keys = new Set(chapterCards.map((c) => c.key));
  for (const card of examCards) {
    if (keys.has(card.key)) throw new Error('Key collision in ' + spec.title + ': ' + card.key);
    keys.add(card.key);
  }

  deck.cards = chapterCards.concat(examCards);
  deck.examSections = years.map((y) => y.year);
  if (!Array.isArray(deck.sections)) deck.sections = [];
  deck.updatedAt = Date.now();

  exportDeck(deck, spec.file);
  console.log(spec.title + ': chapter ' + chapterCards.length + ', exam ' + examCards.length
    + ', folders ' + deck.examSections.join('/'));
}

const tmp = dbFile + '.tmp-' + process.pid;
fs.writeFileSync(tmp, JSON.stringify(db, null, 2) + '\n', 'utf8');
fs.renameSync(tmp, dbFile);

console.log('\nbackup', backup);
console.log('total new exam cards', totalExam);
