#!/usr/bin/env node
/* Applies the audited mechanical text fixes to data/db.json and logs every change. */
const fs = require('fs');
const path = require('path');
const DB = path.join(__dirname, 'data', 'db.json');
const LOG = path.join(__dirname, 'tmp', 'fixes-log.json');
const raw = fs.readFileSync(DB, 'utf8');
const db = JSON.parse(raw);
const log = [];

function fixText(deck, card, field, value) {
  let v = value;
  // Strip OCR/import leftovers appended to the question text (options already in choices).
  if (field === 'q') {
    const opt = v.indexOf('  OPTIONS:');
    if (opt !== -1) v = v.slice(0, opt);
    const match = v.indexOf(' -> match with list');
    if (match !== -1) v = v.slice(0, match);
  }
  v = v.trim();
  v = v.replace(/ {2,}/g, ' ');
  v = v.replace(/\s+([؟!])/g, '$1');
  v = v.replace(/\s+([،,])/g, '$1');
  v = v.replace(/(^|[\s«"'(])الي(?=[\s.،:؛!؟]|$)/g, '$1إلى');
  v = v.replace(/(^|[\s«"'(])الى(?=[\s.،:؛!؟]|$)/g, '$1إلى');
  if (deck.title === 'كيمياء' && /^chem2122s-(07|09|26|39|50|55|57)$/.test(card.key)) {
    v = v.replace(/(^|[\s«"'(])علي(?=[\s.،:؛!؟]|$)/g, '$1على');
  }
  if (deck.title === 'أدب' && card.key === 'a052') {
    v = v.replace(/له علي أياد/g, 'له عليّ أياد').replace(/له علي فضل/g, 'له عليّ فضل');
  }
  if (v !== value) {
    log.push({ deck: deck.title, card: card.key, section: card.section || '', field, before: value, after: v });
  }
  return v;
}

for (const deck of db.decks) {
  for (const card of deck.cards) {
    for (const f of ['q', 'a', 'why', 'hint']) {
      if (typeof card[f] === 'string') card[f] = fixText(deck, card, f, card[f]);
    }
    for (const f of ['choices', 'items', 'left', 'right']) {
      if (Array.isArray(card[f])) {
        card[f] = card[f].map((x, i) => (typeof x === 'string' ? fixText(deck, card, f + '[' + i + ']', x) : x));
      }
    }
    if (Array.isArray(card.choices) && card.type === 'mcq' && card.correct >= 0 && card.correct < card.choices.length) {
      card.a = card.choices[card.correct];
    }
  }
}

const out = JSON.stringify(db, null, 2) + (raw.endsWith('\n') ? '\n' : '');
fs.writeFileSync(DB, out);
fs.writeFileSync(LOG, JSON.stringify(log, null, 1));
console.log('changes:', log.length);
const byDeck = {};
for (const l of log) byDeck[l.deck] = (byDeck[l.deck] || 0) + 1;
console.log(byDeck);
