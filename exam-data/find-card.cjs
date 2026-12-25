/*
 * Search the live deck cards for a term, to check textbook facts while solving
 * exam papers.
 *
 *   node exam-data/find-card.cjs <deckId|deckKey> <term> [limit]
 *
 * deckKey is one of: chem, bio, eng, ar, lit, it, math, phy, mech, stat, hist.
 * Prints one JSON object per matching card.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const IDS = {
  chem: '365bb872-ac52-4c72-86f4-bbc476730254',
  bio: 'd4d6c68c-f2ed-4d0a-b1b6-3a6f76849fc3',
  eng: 'b9f7bbe1-efeb-4d5e-9b0f-59da5e164936',
  ar: 'e440cb41-74b2-4ce0-b811-9b515134ca98',
  lit: '907276d6-be6a-4627-a288-7f38b1ac93ce',
  it: 'jpn4ly6bdr5',
  math: 'i4z0kpspftf',
  phy: 'qs98rxbqz8q',
  mech: 'joo2gmcpqgn',
  stat: 'q8wvwthpcwz',
};

const key = process.argv[2];
const term = (process.argv[3] || '').trim();
const limit = Number(process.argv[4] || '40');
if (!key || !term) {
  console.error('usage: node exam-data/find-card.cjs <deckId|deckKey> <term> [limit]');
  process.exit(1);
}
const id = IDS[key] || key;
const db = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));
const deck = db.decks.find((d) => d.id === id);
if (!deck) {
  console.error('deck not found: ' + id);
  process.exit(1);
}
const needle = term.toLowerCase();
let shown = 0;
for (const c of deck.cards || []) {
  const hay = [c.q, c.a, c.why, ...(c.choices || [])].join(' ').toLowerCase();
  if (!hay.includes(needle)) continue;
  console.log(JSON.stringify({ key: c.key, type: c.type, section: c.section, q: c.q, a: c.a, choices: c.choices, correct: c.correct, why: c.why }));
  shown += 1;
  if (shown >= limit) break;
}
if (!shown) console.log('no matches for ' + JSON.stringify(term) + ' in ' + deck.title);
