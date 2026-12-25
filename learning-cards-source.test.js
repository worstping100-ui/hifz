'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Audit = require('./audit-learning-cards.cjs');

const root = __dirname;
const files = fs.readdirSync(path.join(root, 'decks')).filter(file => file.endsWith('.deck'));
const decks = files.map(file => JSON.parse(fs.readFileSync(path.join(root, 'decks', file), 'utf8')));

test('all 5,480 source cards carry valid learning metadata and stable keys', () => {
  let total = 0;
  for (const deck of decks) {
    const keys = new Set();
    for (const card of deck.cards) {
      total += 1;
      assert.ok(card.key && !keys.has(card.key), `${deck.title}: missing/duplicate key ${card.key}`);
      keys.add(card.key);
      assert.ok(Number.isInteger(card.difficulty) && card.difficulty >= 1 && card.difficulty <= 5,
        `${deck.title}/${card.key}: invalid difficulty`);
      assert.ok(card.conceptId, `${deck.title}/${card.key}: missing concept`);
      assert.ok(['recall', 'recognition', 'discrimination'].includes(card.retrieval));
      assert.ok(['fact', 'explanation', 'application', 'procedure', 'list'].includes(card.promptKind));
      assert.ok(String(card.q || '').trim(), `${deck.title}/${card.key}: missing prompt`);
      assert.deepEqual(Audit.enrichCard(card, deck), card, `${deck.title}/${card.key}: not idempotent`);
    }
  }
  assert.equal(total, 5480);
});

test('audit report matches the source library and exposes a difficulty range', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'card-learning-audit.json'), 'utf8'));
  assert.equal(report.totalCards, 5480);
  assert.equal(report.decks.length, decks.length);
  const levels = new Set(decks.flatMap(deck => deck.cards.map(card => card.difficulty)));
  assert.ok(levels.has(1) && levels.has(5));
});
