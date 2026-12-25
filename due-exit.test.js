'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');

function functionBlock(name, nextName) {
  const start = app.indexOf(`function ${name}(`);
  const end = app.indexOf(`function ${nextName}(`, start + 1);
  assert.ok(start >= 0 && end > start, `${name} exists`);
  return app.slice(start, end);
}

test('exiting a mixed due session returns home instead of a deck route with no deck', () => {
  const exit = functionBlock('exitStudy', 'fmtStudyTime');
  assert.match(exit, /route = deckId \? \{ name: 'deck', deckId \} : \{ name: 'decks', deckId: null \};/);
});
