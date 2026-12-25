#!/usr/bin/env node
/*
 * Full text audit of every deck/folder/card in data/db.json.
 * Read-only. Exit code 1 if any issue is found.
 * Usage: node audit-hifz-text.cjs [--verbose]
 */
const fs = require('fs');
const path = require('path');

const DB = path.join(__dirname, 'data', 'db.json');
const AR = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const FIELDS = ['q', 'a', 'why', 'hint'];
const MOJIBAKE = /(?:Ã[\u0080-\u00BF]|Ø[\u0080-\u00BF]|Ù[\u0080-\u00BF]|â€)/;
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/;
const BAD_LETTERS = /[\u06A9\u06CC\u06D2\u06BE\u06C1]/;
const OLD_ALIF_MAQSURA = /(^|[\s«"'(])(الي|الى)(?=[\s.،:؛!؟]|$)/;
const WRONG_ALI_PREP = /(^|[\s«"'(])علي\s+(?!التي|الذي|الذين|اللذان|اللذين|اللاتي|اللواتي|اللائي|بن\b|رضي|عليه|أياد\b)(ال|صبغة|نفس|مجموعات|حمض|غاز|الكربون|أياد|فضل)/;
const EMBEDDED = /(?:^|\s)OPTIONS:|-> match with list/;

function scriptOf(s) {
  const ar = (s.match(/[\u0600-\u06FF]/g) || []).length;
  const la = (s.match(/[A-Za-z]/g) || []).length;
  if (ar && la) return 'mixed';
  if (ar) return 'ar';
  if (la) return 'en';
  return 'other';
}

const issues = [];
function add(deck, card, field, code, detail) {
  issues.push({ deck: deck.title, deckId: deck.id, key: card.key, section: card.section || '', field, code, detail });
}

let fieldsChecked = 0;

function checkString(deck, card, field, value) {
  if (typeof value !== 'string' || value === '') return;
  fieldsChecked++;
  const s = value;
  const hasAr = AR.test(s);
  if (s !== s.trim()) add(deck, card, field, 'whitespace-edge', JSON.stringify(s.slice(0, 40)));
  if (/ {2,}/.test(s)) add(deck, card, field, 'double-space', s.slice(0, 80));
  if (MOJIBAKE.test(s)) add(deck, card, field, 'mojibake', s.slice(0, 80));
  if (s.includes('\uFFFD')) add(deck, card, field, 'replacement-char', s.slice(0, 80));
  if (INVISIBLE.test(s)) add(deck, card, field, 'invisible-char', s.slice(0, 80));
  if (BAD_LETTERS.test(s)) add(deck, card, field, 'bad-letter-form', s.slice(0, 80));
  if (hasAr && s.includes('?')) add(deck, card, field, 'latin-question-mark-in-arabic', s.slice(0, 100));
  if (!hasAr && s.includes('؟')) add(deck, card, field, 'arabic-question-mark-in-english', s.slice(0, 100));
  if (!hasAr && /[،؛]/.test(s)) add(deck, card, field, 'arabic-punct-in-english', s.slice(0, 100));
  // Latin commas are valid between digits (2,4,6, 10,000), Latin symbols (Ag, Cu), and VB Dim syntax; flag only Arabic prose.
  const prose = s.replace(/\bDim\s[^(\n]*\([^)]*,[^)]*\)/g, '');
  if (/[\u0600-\u06FF]\s*,\s*[\u0600-\u06FF]/.test(prose)) add(deck, card, field, 'latin-comma-in-arabic', s.slice(0, 100));
  if (/[ \u00A0][؟!،,]/.test(s)) add(deck, card, field, 'space-before-punct', s.slice(0, 100));
  if (!/^(\.{2,}|…)/.test(s) && /^\s*[.،؟!?,:;؛]/.test(s)) add(deck, card, field, 'punct-at-start', s.slice(0, 80));
  if (/[؟?]\s*[؟?]|!{2,}/.test(s)) add(deck, card, field, 'repeated-question-punct', s.slice(0, 80));
  const plain = s.replace(/(^|[.\n]\s+)\d+\)(?=\s)/g, '$1'); // numbered list markers "1) ..."; requires space after period so decimals like 0.5) stay
  const opens = (plain.match(/\(/g) || []).length, closes = (plain.match(/\)/g) || []).length;
  if (opens !== closes) add(deck, card, field, 'paren-imbalance', `(${opens}/${closes}) ` + s.slice(0, 80));
  const ob = (plain.match(/\[/g) || []).length, cb = (plain.match(/\]/g) || []).length;
  if (ob !== cb) add(deck, card, field, 'bracket-imbalance', `(${ob}/${cb}) ` + s.slice(0, 80));
  if (OLD_ALIF_MAQSURA.test(s)) add(deck, card, field, 'misspelled-ila', s.slice(0, 100));
  if (WRONG_ALI_PREP.test(s)) add(deck, card, field, 'misspelled-ala', s.slice(0, 100));
  if (EMBEDDED.test(s)) add(deck, card, field, 'embedded-options', s.slice(0, 100));
}

const db = JSON.parse(fs.readFileSync(DB, 'utf8'));
let cardCount = 0;
const folderSet = new Set();
for (const deck of db.decks) {
  const seen = new Map();
  for (const card of deck.cards) {
    cardCount++;
    const sec = card.section || '';
    folderSet.add(deck.id + '::' + sec);
    for (const f of FIELDS) checkString(deck, card, f, card[f]);
    if (!card.q || !card.q.trim()) add(deck, card, 'q', 'empty-question', '');
    if (Array.isArray(card.items)) {
      card.items.forEach((c, i) => checkString(deck, card, 'items[' + i + ']', c));
      if (card.items.some((c) => typeof c !== 'string' || !c.trim())) add(deck, card, 'items', 'empty-list-item', JSON.stringify(card.items));
      if (card.required && card.required > card.items.length) add(deck, card, 'required', 'list-required-exceeds-items', String(card.required));
    }
    if (Array.isArray(card.left)) card.left.forEach((c, i) => checkString(deck, card, 'left[' + i + ']', c));
    if (Array.isArray(card.right)) card.right.forEach((c, i) => checkString(deck, card, 'right[' + i + ']', c));
    if (card.type === 'match') {
      const left = card.left || [], right = card.right || [], map = card.match || [];
      if (left.length < 2 || left.length !== right.length || map.length !== left.length ||
          map.some((v) => !Number.isInteger(v) || v < 0 || v >= right.length) || new Set(map).size !== map.length) {
        add(deck, card, 'match', 'bad-match-pairs', JSON.stringify(map));
      }
    }
    if (Array.isArray(card.choices)) {
      card.choices.forEach((c, i) => checkString(deck, card, 'choices[' + i + ']', c));
      if (card.choices.some((c) => typeof c !== 'string' || !c.trim())) add(deck, card, 'choices', 'empty-option', JSON.stringify(card.choices));
      if (card.choices.length < 2) add(deck, card, 'choices', 'too-few-options', String(card.choices.length));
      // n vs N and other math letter case are distinct options, so compare case-sensitively.
      const norm = card.choices.map((c) => String(c).trim().replace(/\s+/g, ' '));
      if (new Set(norm).size !== norm.length) add(deck, card, 'choices', 'duplicate-option', JSON.stringify(card.choices));
      if (card.type === 'mcq' && !(Number.isInteger(card.correct) && card.correct >= 0 && card.correct < card.choices.length))
        add(deck, card, 'correct', 'bad-correct-index', String(card.correct));
      if (card.type === 'mcq' && card.correct >= 0 && card.correct < card.choices.length &&
          String(card.choices[card.correct]).trim() !== String(card.a).trim())
        add(deck, card, 'a', 'answer-choice-mismatch', 'choice=' + card.choices[card.correct] + ' a=' + card.a);
    }
    if (card.type === 'mcq' && (!Array.isArray(card.choices) || card.choices.length < 2))
      add(deck, card, 'choices', 'missing-mcq-choices', '');
    if (card.type === 'tf' && !['true', 'false'].includes(String(card.a).trim()))
      add(deck, card, 'a', 'bad-tf-answer', String(card.a));
    const hasItems = Array.isArray(card.items) && card.items.length > 0;
    if (!['tf', 'list'].includes(card.type) && !hasItems && (!card.a || !card.a.trim()))
      add(deck, card, 'a', 'empty-answer', (card.q || '').slice(0, 60));
    const q = (card.q || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (q) {
      // Image cards repeat one prompt on purpose; same prompt + type + image is a real duplicate.
      const sig = [card.section || '', card.type || 'basic', card.img || '', q].join('||');
      if (seen.has(sig)) add(deck, card, 'q', 'duplicate-question-same-folder', 'first=' + seen.get(sig) + ' :: ' + q.slice(0, 80));
      else seen.set(sig, card.key);
    }
  }
}

const byCode = {};
for (const i of issues) byCode[i.code] = (byCode[i.code] || 0) + 1;
const counts = {
  decks: db.decks.length,
  folders: folderSet.size,
  cards: cardCount,
  fieldsChecked,
  issues: issues.length,
  byCode,
};
console.log(JSON.stringify(counts, null, 1));
if (process.argv.includes('--verbose')) for (const i of issues) console.log(`${i.deck} | ${i.section} | ${i.key} | ${i.field} | ${i.code} | ${i.detail}`);
else {
  const grouped = {};
  for (const i of issues) (grouped[i.code] = grouped[i.code] || []).push(i);
  for (const [code, list] of Object.entries(grouped)) {
    console.log('\n## ' + code + ' (' + list.length + ')');
    for (const i of list.slice(0, 40)) console.log(`${i.deck} | ${i.key} | ${i.field} | ${i.detail}`);
  }
}
if (issues.length) process.exitCode = 1;
