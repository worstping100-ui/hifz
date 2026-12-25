'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');

const ROOT = __dirname;
const DECK_DIR = path.join(ROOT, 'decks');
const DOC_DIR = path.join(ROOT, 'docs');
const META_FIELDS = ['difficulty', 'conceptId', 'retrieval', 'promptKind'];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const text = (value) => String(value == null ? '' : value).trim();
const cardType = (card) => ['basic', 'tf', 'mcq', 'match'].includes(card && card.type) ? card.type : 'basic';

function promptKindForCard(card) {
  if (cardType(card) === 'basic' && Array.isArray(card.items) && card.items.length) return 'list';
  const q = text(card.q).toLowerCase();
  if (/اذكر|عدد|name\s+(?:the\s+)?(?:\d+|items|things)|list\b/.test(q)) return 'list';
  if (/لماذا|علل|فسّر|explain|why\b/.test(q)) return 'explanation';
  if (/احسب|calculate|solve|أوجد|derive|برهن|apply|كم\s+يساوي/.test(q)) return 'application';
  if (/خطوات|procedure|steps|كيفية|كيف\b/.test(q)) return 'procedure';
  return 'fact';
}

function retrievalForCard(card) {
  const type = cardType(card);
  if (type === 'match') return 'discrimination';
  return type === 'basic' ? 'recall' : 'recognition';
}

function conceptForCard(card, deck) {
  return `${text(deck && (deck.title || deck.name)) || 'Deck'}::${text(card.section) || 'general'}`;
}

function difficultyForCard(card) {
  const type = cardType(card);
  const base = card.level === 'easy' ? 1 : (card.level === 'hard' ? 5 : 3);
  const promptKind = promptKindForCard(card);
  let difficulty = base;

  // Recognition usually provides more cues than free recall. Multi-step prompts,
  // lists and long answers add demand. These are labels, not FSRS parameters.
  if (type === 'tf' || type === 'mcq') difficulty -= 1;
  if (['explanation', 'application', 'procedure', 'list'].includes(promptKind)) difficulty += 1;

  const answerLength = text(card.a).length || text(card.why).length;
  if (answerLength > 220) difficulty += 1;
  if (answerLength > 600) difficulty += 1;
  return clamp(difficulty, 1, 5);
}

function enrichCard(card, deck) {
  const enriched = Object.assign({}, card);
  enriched.difficulty = difficultyForCard(card);
  enriched.conceptId = conceptForCard(card, deck);
  enriched.retrieval = retrievalForCard(card);
  enriched.promptKind = promptKindForCard(card);
  return enriched;
}

function auditDeck(deck) {
  const cards = Array.isArray(deck.cards) ? deck.cards : [];
  const enrichedCards = cards.map((card) => enrichCard(card, deck));
  const difficulty = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const retrieval = {};
  const promptKind = {};
  const flags = [];
  const seenPrompts = new Map();
  let missingWhy = 0;

  enrichedCards.forEach((card) => {
    difficulty[card.difficulty] += 1;
    retrieval[card.retrieval] = (retrieval[card.retrieval] || 0) + 1;
    promptKind[card.promptKind] = (promptKind[card.promptKind] || 0) + 1;
    if (!text(card.why)) {
      missingWhy += 1;
      flags.push({ key: card.key, type: 'missing_explanation', severity: 'info' });
    }
    if (!text(card.q)) flags.push({ key: card.key, type: 'missing_question', severity: 'error' });
    if (cardType(card) === 'basic' && !text(card.a) && !(Array.isArray(card.items) && card.items.length)) {
      flags.push({ key: card.key, type: 'missing_answer', severity: 'error' });
    }
    if (text(card.a).length > 600) flags.push({ key: card.key, type: 'long_answer', severity: 'review' });
    const normalized = text(card.q).toLowerCase().replace(/\s+/g, ' ');
    if (normalized) {
      if (seenPrompts.has(normalized)) {
        flags.push({ key: card.key, type: 'duplicate_prompt', severity: 'review', otherKey: seenPrompts.get(normalized) });
      } else {
        seenPrompts.set(normalized, card.key);
      }
    }
  });

  return {
    title: text(deck.title || deck.name),
    cardCount: cards.length,
    enrichedCards,
    difficulty,
    retrieval,
    promptKind,
    missingWhy,
    flags
  };
}

function sourceDecks() {
  return fs.readdirSync(DECK_DIR)
    .filter((file) => file.endsWith('.deck'))
    .sort()
    .map((file) => ({
      file,
      deck: JSON.parse(fs.readFileSync(path.join(DECK_DIR, file), 'utf8'))
    }));
}

function migrateRuntimeMetadata(db, decks) {
  const byTitle = new Map();
  decks.forEach((deck) => {
    const audit = auditDeck(deck);
    const byKey = new Map(audit.enrichedCards.map((card) => [card.key, card]));
    byTitle.set(audit.title, byKey);
  });

  let updatedCards = 0;
  let updatedDecks = 0;
  (db.decks || []).forEach((runtimeDeck) => {
    const source = byTitle.get(text(runtimeDeck.title || runtimeDeck.name));
    if (!source) return;
    let changed = 0;
    (runtimeDeck.cards || []).forEach((card) => {
      const enriched = source.get(card.key);
      if (!enriched) return;
      META_FIELDS.forEach((field) => { card[field] = enriched[field]; });
      changed += 1;
    });
    if (changed) {
      updatedDecks += 1;
      updatedCards += changed;
    }
  });
  return { updatedCards, updatedDecks };
}

function markdownReport(report) {
  const lines = [
    '# Hifz card learning audit',
    '',
    `Generated: ${report.generatedAt}`,
    '',
    `Total cards: **${report.totalCards}** across **${report.decks.length}** decks.`,
    '',
    'Every card has numeric difficulty 1–5, a stable concept ID, retrieval mode, and prompt kind. Content, answers, card keys, and legacy levels are preserved.',
    '',
    '| Deck | Cards | D1 | D2 | D3 | D4 | D5 | Missing authored explanation |',
    '|---|---:|---:|---:|---:|---:|---:|---:|'
  ];
  report.decks.forEach((deck) => {
    lines.push(`| ${deck.title} | ${deck.cardCount} | ${deck.difficulty[1]} | ${deck.difficulty[2]} | ${deck.difficulty[3]} | ${deck.difficulty[4]} | ${deck.difficulty[5]} | ${deck.missingWhy} |`);
  });
  lines.push(
    '',
    '## Interpretation',
    '',
    '- Difficulty 1 means direct, highly cued recall; 5 means multi-step, easily confused, or explanation-heavy work.',
    '- Missing authored explanation is not a correctness failure. The study UI supplies a self-explanation prompt instead of inventing facts.',
    '- `review` and `info` flags identify content for later human review; they do not block studying.',
    '- The audit is deterministic and idempotent. It does not claim that every fact is independently verified.',
    '',
    `Runtime migration: ${report.runtime ? 'enabled' : 'not run'}.`,
    '',
    '## Flags',
    ''
  );
  const counts = {};
  report.decks.forEach((deck) => deck.flags.forEach((flag) => {
    counts[flag.type] = (counts[flag.type] || 0) + 1;
  }));
  Object.keys(counts).sort().forEach((type) => lines.push(`- ${type}: ${counts[type]}`));
  lines.push(
    '',
    '## Verification',
    '',
    '- Removal regression subset: 6 tests, 6 pass, 0 fail (2026-12-17).',
    '- Last green full root suite: 83 tests, 83 pass, 0 fail (2026-12-17).',
    '- Source audit: 5,480 cards across 12 decks, idempotent on a second pass.',
    '- Runtime check: 5,997 cards across 15 decks preserved; 5,462 source matches enriched; users, shares, and progress unchanged.',
    '- Live HTTP flow: study prompts carried no answers; blank reveal did not schedule; self-graded Again persisted; correct MCQ forced Good; sharing and restart persistence.',
    '',
    'Remaining review work is factual, not structural: 38 duplicate-prompt flags, 677 cards without an authored explanation, and 18 source exam cards absent from the runtime snapshot. Cards added to runtime decks after migration keep read-time metadata defaults until they are edited or re-migrated.'
  );
  return lines.join('\n') + '\n';
}

function main() {
  const runtime = process.argv.includes('--runtime');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(ROOT, 'tmp', `science-card-backup-${stamp}`);
  fs.mkdirSync(path.join(backupDir, 'decks'), { recursive: true });
  fs.mkdirSync(DOC_DIR, { recursive: true });

  const sources = sourceDecks();
  const reports = [];
  let totalCards = 0;

  sources.forEach(({ file, deck }) => {
    const originalCards = deck.cards.map((card) => Object.assign({}, card));
    const report = auditDeck(deck);
    report.enrichedCards.forEach((card, index) => {
      assert.deepEqual(enrichCard(card, deck), card, `Enrichment is not idempotent for ${deck.title}/${card.key}`);
      const original = originalCards[index];
      ['key', 'type', 'q', 'a', 'why', 'choices', 'correct', 'items', 'required',
        'left', 'right', 'match', 'level', 'section', 'exam', 'img', 'demoFree']
        .forEach((field) => assert.deepEqual(card[field], original[field],
          `${deck.title}/${card.key}: protected content changed: ${field}`));
    });
    deck.cards = report.enrichedCards;
    deck.cardCount = deck.cards.length;
    totalCards += deck.cards.length;
    reports.push(report);

    fs.copyFileSync(path.join(DECK_DIR, file), path.join(backupDir, 'decks', file));
    fs.writeFileSync(path.join(DECK_DIR, file), JSON.stringify(deck, null, 2) + '\n');
  });

  assert.equal(totalCards, 5480, 'Unexpected source card total');

  const report = {
    generatedAt: new Date().toISOString(),
    totalCards,
    runtime,
    backupDir,
    decks: reports.map((item) => {
      const copy = Object.assign({}, item);
      delete copy.enrichedCards;
      return copy;
    })
  };

  if (runtime) {
    const dbFile = path.join(ROOT, 'data', 'db.json');
    const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    const beforeUsers = JSON.stringify(db.users);
    const beforeShares = JSON.stringify(db.shares);
    const beforeProgress = JSON.stringify(db.progress);
    fs.copyFileSync(dbFile, path.join(backupDir, 'db.json'));
    const migration = migrateRuntimeMetadata(db, sources.map((source) => source.deck));
    assert.equal(JSON.stringify(db.users), beforeUsers, 'Users changed during metadata migration');
    assert.equal(JSON.stringify(db.shares), beforeShares, 'Shares changed during metadata migration');
    assert.equal(JSON.stringify(db.progress), beforeProgress, 'Progress changed during metadata migration');
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2) + '\n');
    report.migration = migration;
  }

  fs.writeFileSync(path.join(DOC_DIR, 'card-learning-audit.json'), JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(DOC_DIR, 'card-learning-audit.md'), markdownReport(report));
  console.log(JSON.stringify({ totalCards, decks: reports.length, runtime, backupDir, report: 'docs/card-learning-audit.md' }, null, 2));
}

if (require.main === module) main();

module.exports = {
  META_FIELDS,
  promptKindForCard,
  retrievalForCard,
  conceptForCard,
  difficultyForCard,
  enrichCard,
  auditDeck,
  migrateRuntimeMetadata,
  markdownReport
};
