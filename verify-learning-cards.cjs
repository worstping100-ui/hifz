'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const Audit = require('./audit-learning-cards.cjs');

const root = __dirname;
const files = fs.readdirSync(path.join(root, 'decks')).filter(file => file.endsWith('.deck'));
let total = 0;
const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

for (const file of files) {
  const deck = JSON.parse(fs.readFileSync(path.join(root, 'decks', file), 'utf8'));
  const keys = new Set();
  for (const card of deck.cards) {
    total += 1;
    assert.ok(card.key && !keys.has(card.key), `${deck.title}: missing or duplicate key ${card.key}`);
    keys.add(card.key);
    assert.ok(Number.isInteger(card.difficulty) && card.difficulty >= 1 && card.difficulty <= 5,
      `${deck.title}/${card.key}: invalid difficulty`);
    assert.ok(card.conceptId, `${deck.title}/${card.key}: missing conceptId`);
    assert.ok(['recall', 'recognition', 'discrimination'].includes(card.retrieval));
    assert.ok(['fact', 'explanation', 'application', 'procedure', 'list'].includes(card.promptKind));
    assert.ok(String(card.q || '').trim(), `${deck.title}/${card.key}: missing prompt`);
    assert.deepEqual(Audit.enrichCard(card, deck), card, `${deck.title}/${card.key}: audit is not idempotent`);
    distribution[card.difficulty] += 1;
  }
}

assert.equal(total, 5480, 'Unexpected card count');
assert.ok(distribution[1] > 0 && distribution[5] > 0, 'Difficulty range is too narrow');
const report = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'card-learning-audit.json'), 'utf8'));
assert.equal(report.totalCards, total);
assert.equal(report.decks.length, files.length);
console.log(JSON.stringify({ status: 'PASS', totalCards: total, decks: files.length, difficulty: distribution }, null, 2));
