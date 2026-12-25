'use strict';
const fs = require('fs');
const crypto = require('crypto');
const http = require('http');

const ORDER = ['الوحدة الاولى', 'الوحدة الثانية', 'الوحدة الثالثة', 'الوحدة الرابعة', 'الوحدة الخامسة', 'الوحدة السادسة'];
const EXPECTED = { 'الوحدة الاولى': 55, 'الوحدة الثانية': 55, 'الوحدة الثالثة': 50, 'الوحدة الرابعة': 55, 'الوحدة الخامسة': 55, 'الوحدة السادسة': 60 };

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

    const bio = decks.filter((d) => d.name === 'أحياء');
    check('one deck named أحياء', bio.length, 1);
    if (bio.length === 1) {
      const d = bio[0];
      check('330 cards', (d.cards || []).length, 330);
      check('six units in order', d.sections, ORDER);
      check('writable by owner', d.readOnly, false);
      check('export allowed', d.allowExport, true);
      check('every card has a unit section', (d.cards || []).every((c) => ORDER.includes(c.section)), true);
      const per = {};
      for (const c of d.cards || []) per[c.section] = (per[c.section] || 0) + 1;
      check('cards per unit', per, EXPECTED);
      const types = (d.cards || []).reduce((a, c) => { a[c.type] = (a[c.type] || 0) + 1; return a; }, {});
      check('card types', types, { basic: 198, tf: 66, mcq: 66 });
      const levels = (d.cards || []).filter((c) => c.type === 'basic').reduce((a, c) => { a[c.level] = (a[c.level] || 0) + 1; return a; }, {});
      check('basic levels', levels, { easy: 60, mid: 90, hard: 48 });
      check('mcq choices', (d.cards || []).filter((c) => c.type === 'mcq').every((c) => Array.isArray(c.choices) && c.choices.length === 4 && Number.isInteger(c.correct) && c.correct >= 0 && c.correct < 4), true);
      check('tf answers', (d.cards || []).filter((c) => c.type === 'tf').every((c) => c.a === 'true' || c.a === 'false'), true);
      check('no plain basic card missing a level', (d.cards || []).filter((c) => c.type === 'basic').every((c) => ['easy', 'mid', 'hard'].includes(c.level)), true);
      const keys = new Set((d.cards || []).map((c) => c.key));
      check('unique card keys', keys.size, 330);
    }
    console.log(bad === 0 ? '\nALL CHECKS PASSED' : '\n' + bad + ' CHECK(S) FAILED');
    if (bad) process.exitCode = 1;
  });
}).on('error', (e) => { console.error(e); process.exit(1); });
