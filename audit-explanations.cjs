'use strict';

/*
 * Explanation audit for Hifz chapter decks.
 *
 *   node audit-explanations.cjs            → report only, changes nothing
 *   node audit-explanations.cjs --apply    → write explanations from data/explanations/<deckId>.json
 *
 * Scope: cards that are not exam cards (no `exam` flag, section not listed in the
 * deck's `examSections`). Exam decks/cards are never modified.
 *
 * Every written explanation gets `explanationSource: "ai"` so it can be reviewed
 * and found later. Re-running --apply never overwrites a good explanation or a
 * hand edit: it only fills empty/weak ones, and skips text it already wrote.
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SRC_DIR = path.join(DATA_DIR, 'explanations');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const APPLY = process.argv.includes('--apply');
const FORCE = process.argv.includes('--force');

const text = (v) => String(v == null ? '' : v).trim();
const norm = (v) => text(v).replace(/\s+/g, ' ');

// A weak explanation does not tell the student why the answer is right.
// A book citation ("الكتاب ص 13." or "الكتاب ص 9: <restated answer>") only
// points at a page or repeats the answer, so it is treated as weak too.
function weakReason(why) {
  const w = norm(why);
  if (!w) return 'empty';
  if (w.length < 15) return 'too-short';
  if (/^(n\/?a|none|null|لا شيء|لا يوجد|غير متوفر)$/i.test(w)) return 'placeholder';
  // "الكتاب" alone, or "الكتاب: درس ... / ص N" is a citation. Explanations that
  // start with the answer word itself ("الكتاب؛ لأنه ...") are not citations.
  if (/^الكتاب\s*[.،]?$/.test(w) || /^الكتاب\s*[:：،,]?\s*(?:[:：]|درس|ص\s*[\d٠-٩])/.test(w)) return 'book-citation';
  return '';
}

function isExamCard(deck, card) {
  if (card && card.exam) return true;
  const exams = Array.isArray(deck.examSections) ? deck.examSections : [];
  return exams.indexOf(card && card.section) !== -1;
}

function loadDb() {
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function scopeOf(deck) {
  const cards = Array.isArray(deck.cards) ? deck.cards : [];
  return {
    inScope: cards.filter((c) => !isExamCard(deck, c)),
    exam: cards.filter((c) => isExamCard(deck, c)),
  };
}

function audit(db) {
  const rows = [];
  const examDecks = [];
  const examCards = [];
  for (const deck of db.decks) {
    const { inScope, exam } = scopeOf(deck);
    const row = { deck, total: (deck.cards || []).length, inScope: inScope.length, exam: exam.length, good: 0, empty: 0, weak: 0, needs: [] };
    for (const card of inScope) {
      const reason = weakReason(card.why);
      if (!reason) row.good += 1;
      else {
        if (reason === 'empty') row.empty += 1;
        else row.weak += 1;
        row.needs.push({ key: card.key, reason, section: card.section });
      }
    }
    if (inScope.length === 0 && exam.length > 0) examDecks.push(deck);
    if (exam.length) examCards.push({ deck, count: exam.length, sections: [...new Set(exam.map((c) => c.section))] });
    rows.push(row);
  }
  return { rows, examDecks, examCards };
}

function report(db) {
  const { rows, examDecks, examCards } = audit(db);
  const sum = rows.reduce((a, r) => ({
    total: a.total + r.total, inScope: a.inScope + r.inScope, exam: a.exam + r.exam,
    good: a.good + r.good, empty: a.empty + r.empty, weak: a.weak + r.weak,
  }), { total: 0, inScope: 0, exam: 0, good: 0, empty: 0, weak: 0 });

  const lines = [];
  lines.push('# Hifz explanation audit');
  lines.push('');
  lines.push('Cards total: ' + sum.total + ' | in scope (chapter): ' + sum.inScope + ' | excluded (exam): ' + sum.exam);
  lines.push('In scope: good ' + sum.good + ' | empty ' + sum.empty + ' | weak ' + sum.weak);
  lines.push('');
  lines.push('## Per deck (in scope)');
  for (const r of rows) {
    if (!r.inScope && !r.exam) continue;
    lines.push('- ' + r.deck.title + ' [' + r.deck.id + '] — in scope ' + r.inScope +
      ', good ' + r.good + ', empty ' + r.empty + ', weak ' + r.weak + ', exam skipped ' + r.exam);
  }
  lines.push('');
  lines.push('## Excluded exam decks (untouched)');
  if (!examDecks.length) lines.push('- none (every exam deck also holds chapter cards)');
  for (const d of examDecks) lines.push('- ' + d.title + ' [' + d.id + '] — ' + (d.cards || []).length + ' cards, all exam sections');
  lines.push('');
  lines.push('## Excluded exam sections inside chapter decks (untouched)');
  for (const e of examCards) lines.push('- ' + e.deck.title + ': ' + e.count + ' cards — ' + e.sections.join(', '));
  return lines.join('\n');
}

function backup() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(BACKUP_DIR, 'db.before-explanations-' + stamp + '.json');
  fs.copyFileSync(DB_FILE, file);
  return file;
}

function apply(db) {
  if (!fs.existsSync(SRC_DIR)) throw new Error('No explanation files in ' + SRC_DIR);
  const files = fs.readdirSync(SRC_DIR).filter((f) => f.endsWith('.json'));
  const added = [];
  const improved = [];
  const skipped = [];
  const unknown = [];

  for (const file of files) {
    const deckId = file.replace(/\.json$/, '');
    const deck = db.decks.find((d) => d.id === deckId);
    if (!deck) { unknown.push({ file, why: 'no deck with that id' }); continue; }
    const map = JSON.parse(fs.readFileSync(path.join(SRC_DIR, file), 'utf8'));
    for (const key of Object.keys(map)) {
      const card = (deck.cards || []).find((c) => c.key === key);
      if (!card) { unknown.push({ file, key, why: 'card not found' }); continue; }
      if (isExamCard(deck, card)) { skipped.push({ file, key, why: 'exam card' }); continue; }
      const next = text(map[key]);
      if (!next) { skipped.push({ file, key, why: 'empty text in source' }); continue; }
      const current = text(card.why);
      const reason = weakReason(current);
      if (current === next) { skipped.push({ file, key, why: 'already applied' }); continue; }
      if (!reason && !FORCE) { skipped.push({ file, key, why: 'has a good explanation' }); continue; }
      card.why = next;
      card.explanationSource = 'ai';
      (reason === 'empty' ? added : improved).push({ deck: deck.title, key });
    }
  }

  const touched = added.length + improved.length;
  let backupFile = null;
  if (touched) {
    backupFile = backup();
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  }
  return { added, improved, skipped, unknown, backupFile };
}

function assertNoExamChange(before, after) {
  const byId = new Map(before.decks.map((d) => [d.id, d]));
  for (const deck of after.decks) {
    const old = byId.get(deck.id);
    if (!old) continue;
    const oldExam = (old.cards || []).filter((c) => isExamCard(old, c));
    const newExam = (deck.cards || []).filter((c) => isExamCard(deck, c));
    if (oldExam.length !== newExam.length) throw new Error('exam card count changed in ' + deck.title);
    for (let i = 0; i < oldExam.length; i += 1) {
      if (JSON.stringify(oldExam[i]) !== JSON.stringify(newExam[i])) {
        throw new Error('exam card changed in ' + deck.title + ': ' + oldExam[i].key);
      }
    }
    if ((old.cards || []).length !== (deck.cards || []).length) throw new Error('card count changed in ' + deck.title);
  }
}

const before = loadDb();
if (!APPLY) {
  const out = report(before);
  fs.writeFileSync(path.join(ROOT, 'tmp', 'explanation-audit.md'), out, 'utf8');
  console.log(out);
  process.exit(0);
}

const snapshot = JSON.parse(JSON.stringify(before));
const result = apply(before);
assertNoExamChange(snapshot, loadDb());
console.log('added ' + result.added.length + ' | improved ' + result.improved.length +
  ' | skipped ' + result.skipped.length + ' | unknown ' + result.unknown.length);
if (result.backupFile) console.log('backup: ' + result.backupFile);
if (result.unknown.length) console.log('unknown: ' + JSON.stringify(result.unknown.slice(0, 10)));
if (result.skipped.length) {
  const byWhy = {};
  for (const s of result.skipped) byWhy[s.why] = (byWhy[s.why] || 0) + 1;
  console.log('skip reasons: ' + JSON.stringify(byWhy));
}
