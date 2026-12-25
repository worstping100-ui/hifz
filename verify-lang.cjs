'use strict';
const fs = require('fs');
const crypto = require('crypto');
const http = require('http');

const ORDER = [
  'تدريبات على ما سبق دراسته',
  'النحو: الجملة الفعلية',
  'النحو: الفاعل ونائب الفاعل',
  'النحو: المفعول به والمفعول المطلق',
  'النحو: المفعول لاجله والحال',
  'النحو: التمييز والعدد',
  'الصرف: المشتقات',
  'الصرف: المصادر',
  'الاملاء: الفصل والوصل',
  'الاملاء: علامات الترقيم',
];
const EXPECTED = {
  'تدريبات على ما سبق دراسته': 23,
  'النحو: الجملة الفعلية': 48,
  'النحو: الفاعل ونائب الفاعل': 38,
  'النحو: المفعول به والمفعول المطلق': 38,
  'النحو: المفعول لاجله والحال': 38,
  'النحو: التمييز والعدد': 48,
  'الصرف: المشتقات': 36,
  'الصرف: المصادر': 32,
  'الاملاء: الفصل والوصل': 20,
  'الاملاء: علامات الترقيم': 29,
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

    const lang = decks.filter((d) => d.name === 'عربي');
    check('one deck named عربي', lang.length, 1);
    if (lang.length === 1) {
      const d = lang[0];
      const cards = d.cards || [];
      check('350 cards', cards.length, 350);
      check('ten sections in order', d.sections, ORDER);
      check('writable by owner', d.readOnly, false);
      check('export allowed', d.allowExport, true);
      check('subject اللغة العربية', d.subject, 'اللغة العربية');
      check('every card has a known section', cards.every((c) => ORDER.includes(c.section)), true);
      const per = {};
      for (const c of cards) per[c.section] = (per[c.section] || 0) + 1;
      check('cards per section', per, EXPECTED);
      const types = cards.reduce((a, c) => { a[c.type] = (a[c.type] || 0) + 1; return a; }, {});
      check('card types', types, { basic: 211, tf: 66, mcq: 73 });
      const levels = cards.filter((c) => c.type === 'basic').reduce((a, c) => { a[c.level] = (a[c.level] || 0) + 1; return a; }, {});
      check('basic levels', levels, { easy: 72, mid: 100, hard: 39 });
      check('mcq choices', cards.filter((c) => c.type === 'mcq').every((c) => Array.isArray(c.choices) && c.choices.length === 4 && Number.isInteger(c.correct) && c.correct >= 0 && c.correct < 4), true);
      check('mcq answer matches choice', cards.filter((c) => c.type === 'mcq').every((c) => c.a === c.choices[c.correct]), true);
      check('tf answers', cards.filter((c) => c.type === 'tf').every((c) => c.a === 'true' || c.a === 'false'), true);
      check('no basic card missing a level', cards.filter((c) => c.type === 'basic').every((c) => ['easy', 'mid', 'hard'].includes(c.level)), true);
      const keys = new Set(cards.map((c) => c.key));
      check('unique card keys', keys.size, 350);
      check('keys a001 to a350', keys.has('a001') && keys.has('a350'), true);
      check('every card has a non-empty question', cards.every((c) => typeof c.q === 'string' && c.q.trim().length > 0), true);
      check('every card has an answer', cards.every((c) => typeof c.a === 'string' && c.a.trim().length > 0), true);
      const dupes = cards.length - new Set(cards.map((c) => c.q.trim().toLowerCase())).size;
      check('no duplicate questions', dupes, 0);
      const deckFile = JSON.parse(fs.readFileSync('decks/عربي.deck', 'utf8'));
      check('deck export cardCount', deckFile.cardCount, 350);
      check('deck export sections', deckFile.sections, ORDER);
    }
    console.log(bad === 0 ? '\nALL CHECKS PASSED' : '\n' + bad + ' CHECK(S) FAILED');
    if (bad) process.exitCode = 1;
  });
}).on('error', (e) => { console.error(e); process.exit(1); });
