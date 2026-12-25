'use strict';
const fs = require('fs');
const crypto = require('crypto');
const http = require('http');

const ORDER = [
  'Unit 1: Health Matters',
  'Unit 2: Safety and Security',
  'Unit 3: Careers and Industries',
  'Unit 4: Fun with English 1',
  'Unit 5: Holidays',
  'Unit 6: Money Matters',
  'Unit 7: Further Education',
  'Unit 8: Fun with English 2',
];
const EXPECTED = {
  'Unit 1: Health Matters': 45,
  'Unit 2: Safety and Security': 45,
  'Unit 3: Careers and Industries': 45,
  'Unit 4: Fun with English 1': 40,
  'Unit 5: Holidays': 45,
  'Unit 6: Money Matters': 45,
  'Unit 7: Further Education': 45,
  'Unit 8: Fun with English 2': 40,
};

const db = JSON.parse(fs.readFileSync('data/db.json', 'utf8'));
const secret = fs.readFileSync('data/secret.key');
const owner = db.users.find((u) => u.email === 'hifzflashcards@gmail.com');
const payload = owner.id + '.' + (Date.now() + 86400000 * 30);
const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
const token = payload + '.' + sig;

http.get({
  host: '127.0.0.1',
  port: 8123,
  path: '/api/decks',
  headers: { cookie: 'fc_sid=' + encodeURIComponent(token) },
}, (res) => {
  let s = '';
  res.on('data', (d) => { s += d; });
  res.on('end', () => {
    const j = JSON.parse(s);
    const decks = j.decks || j;
    console.log('status', res.statusCode, 'decks', decks.length);
    for (const d of decks) console.log('deck', d.id, JSON.stringify(d.name), (d.cards || []).length);

    let bad = 0;
    const check = (label, got, want) => {
      const ok = JSON.stringify(got) === JSON.stringify(want);
      if (!ok) bad += 1;
      console.log((ok ? 'ok  ' : 'FAIL') + ' ' + label + (ok ? '' : ' got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)));
    };

    const eng = decks.filter((d) => d.name === 'انجليزي');
    check('one deck named انجليزي', eng.length, 1);
    if (eng.length === 1) {
      const d = eng[0];
      const cards = d.cards || [];
      check('350 cards', cards.length, 350);
      check('eight units in order', d.sections, ORDER);
      check('writable by owner', d.readOnly, false);
      check('export allowed', d.allowExport, true);
      check('every card has a unit section', cards.every((c) => ORDER.includes(c.section)), true);
      const per = {};
      for (const c of cards) per[c.section] = (per[c.section] || 0) + 1;
      check('cards per unit', per, EXPECTED);
      const types = cards.reduce((a, c) => { a[c.type] = (a[c.type] || 0) + 1; return a; }, {});
      check('card types', types, { basic: 210, tf: 70, mcq: 70 });
      const levels = cards.filter((c) => c.type === 'basic').reduce((a, c) => { a[c.level] = (a[c.level] || 0) + 1; return a; }, {});
      check('basic levels', levels, { easy: 70, mid: 94, hard: 46 });
      check('mcq choices', cards.filter((c) => c.type === 'mcq').every((c) => Array.isArray(c.choices) && c.choices.length === 4 && Number.isInteger(c.correct) && c.correct >= 0 && c.correct < 4), true);
      check('mcq answer matches choice', cards.filter((c) => c.type === 'mcq').every((c) => c.a === c.choices[c.correct]), true);
      check('tf answers', cards.filter((c) => c.type === 'tf').every((c) => c.a === 'true' || c.a === 'false'), true);
      check('no basic card missing a level', cards.filter((c) => c.type === 'basic').every((c) => ['easy', 'mid', 'hard'].includes(c.level)), true);
      const keys = new Set(cards.map((c) => c.key));
      check('unique card keys', keys.size, 350);
      check('keys e001 to e350', keys.has('e001') && keys.has('e350'), true);
      check('no Arabic text', cards.every((c) => !/[\u0600-\u06FF]/.test(c.q + c.a + c.why + (c.choices || []).join(''))), true);
      check('every card has a non-empty question', cards.every((c) => typeof c.q === 'string' && c.q.trim().length > 0), true);
      check('every card has an answer', cards.every((c) => typeof c.a === 'string' && c.a.trim().length > 0), true);
      const dupes = cards.length - new Set(cards.map((c) => c.q.trim().toLowerCase())).size;
      check('no duplicate questions', dupes, 0);
      const deckFile = JSON.parse(fs.readFileSync('decks/انجليزي.deck', 'utf8'));
      check('deck export cardCount', deckFile.cardCount, 350);
      check('deck export sections', deckFile.sections, ORDER);
    }
    console.log(bad === 0 ? '\nALL CHECKS PASSED' : '\n' + bad + ' CHECK(S) FAILED');
    if (bad) process.exitCode = 1;
  });
}).on('error', (e) => { console.error(e); process.exit(1); });
