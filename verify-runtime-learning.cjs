'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');

const backupFile = process.argv[2];
if (!backupFile) {
  console.error('Usage: node verify-runtime-learning.cjs <backup-db.json>');
  process.exit(2);
}

const before = JSON.parse(fs.readFileSync(path.resolve(backupFile), 'utf8'));
const after = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'db.json'), 'utf8'));
assert.deepEqual(after.users, before.users, 'Users changed');
assert.deepEqual(after.shares, before.shares, 'Shares changed');
assert.deepEqual(after.progress, before.progress, 'Study progress changed');
assert.equal(after.decks.length, before.decks.length, 'Deck count changed');

const protectedFields = [
  'key', 'type', 'q', 'a', 'why', 'choices', 'correct', 'items', 'required',
  'left', 'right', 'match', 'level', 'section', 'exam', 'img', 'demoFree'
];
let cards = 0;
let enriched = 0;
for (const oldDeck of before.decks) {
  const newDeck = after.decks.find(deck => deck.id === oldDeck.id);
  assert.ok(newDeck, `Missing deck ${oldDeck.id}`);
  assert.equal(newDeck.title, oldDeck.title);
  assert.equal(newDeck.cards.length, oldDeck.cards.length);
  for (const oldCard of oldDeck.cards) {
    const newCard = newDeck.cards.find(card => card.key === oldCard.key);
    assert.ok(newCard, `Missing card ${oldDeck.title}/${oldCard.key}`);
    cards += 1;
    protectedFields.forEach(field => assert.deepEqual(newCard[field], oldCard[field],
      `${oldDeck.title}/${oldCard.key}: protected content changed: ${field}`));
    if (newCard.conceptId && newCard.retrieval && newCard.promptKind) enriched += 1;
  }
}

console.log(JSON.stringify({ status: 'PASS', decks: after.decks.length, cardsPreserved: cards, enrichedRuntimeCards: enriched }, null, 2));
