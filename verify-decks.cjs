'use strict';
const fs = require('fs');
const crypto = require('crypto');
const http = require('http');

const ORDER = ['الباب الاول', 'الباب الثاني', 'الباب الثالث', 'الباب الرابع', 'الباب الخامس', 'الباب السادس', 'الباب السابع'];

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
    console.log('status', res.statusCode, 'count', decks.length);
    for (const d of decks) console.log('deck', d.id, JSON.stringify(d.name), (d.cards || []).length);

    const chem = decks.filter((d) => d.name === 'كيمياء');
    let bad = 0;
    const check = (label, got, want) => {
      const ok = JSON.stringify(got) === JSON.stringify(want);
      if (!ok) bad += 1;
      console.log((ok ? 'ok  ' : 'FAIL') + ' ' + label + (ok ? '' : ' got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)));
    };

    check('one deck named كيمياء', chem.length, 1);
    if (chem.length === 1) {
      const d = chem[0];
      const chapterCards = (d.cards || []).filter((c) => !c.exam);
      const examCards = (d.cards || []).filter((c) => c.exam);
      check('346 chapter cards', chapterCards.length, 346);
      check('seven sections in order', d.sections, ORDER);
      check('writable by owner', d.readOnly, false);
      check('export allowed', d.allowExport, true);
      check('every chapter card has a chapter section', chapterCards.every((c) => ORDER.includes(c.section)), true);
      check('every exam card has an exam folder section', examCards.every((c) => (d.examSections || []).includes(c.section)), true);
      const per = {};
      for (const c of d.cards || []) per[c.section] = (per[c.section] || 0) + 1;
      console.log('cards per chapter:', JSON.stringify(per));
      console.log('levels:', JSON.stringify((d.cards || []).reduce((a, c) => { a[c.level] = (a[c.level] || 0) + 1; return a; }, {})));
    }
    console.log(bad === 0 ? '\nALL CHECKS PASSED' : '\n' + bad + ' CHECK(S) FAILED');
    if (bad) process.exitCode = 1;
  });
}).on('error', (e) => { console.error(e); process.exit(1); });
