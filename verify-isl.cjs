'use strict';
const fs = require('fs');
const crypto = require('crypto');
const http = require('http');

const ORDER = [
  'القرآن الكريم',
  'السنة النبوية',
  'العقيدة',
  'العبادات',
  'السيرة النبوية',
  'التهذيب والأخلاق',
];
const EXPECTED = {
  'القرآن الكريم': 60,
  'السنة النبوية': 90,
  'العقيدة': 35,
  'العبادات': 60,
  'السيرة النبوية': 30,
  'التهذيب والأخلاق': 75,
};
const EXAMS = {
  '2016-2017': 42,
  '2017-2018': 59,
  '2020-2021': 48,
  '2021-2022': 48,
};
const EXAM_ORDER = ['2016-2017', '2017-2018', '2020-2021', '2021-2022'];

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

    let bad = 0;
    const check = (label, got, want) => {
      const ok = JSON.stringify(got) === JSON.stringify(want);
      if (!ok) bad += 1;
      console.log((ok ? 'ok  ' : 'FAIL') + ' ' + label + (ok ? '' : ' got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)));
    };

    const found = decks.filter((d) => d.name === 'التربية الإسلامية' || d.title === 'التربية الإسلامية');
    check('one deck named التربية الإسلامية', found.length, 1);
    if (found.length === 1) {
      const d = found[0];
      const cards = d.cards || [];
      const chapterCards = cards.filter((c) => !c.exam);
      const examCards = cards.filter((c) => c.exam);
      check('547 cards', cards.length, 547);
      check('350 chapter cards', chapterCards.length, 350);
      check('197 exam cards', examCards.length, 197);
      check('six sections in order', d.sections, ORDER);
      check('four exam sections in order', d.examSections, EXAM_ORDER);
      check('writable by owner', d.readOnly, false);
      check('export allowed', d.allowExport, true);
      check('subject التربية الإسلامية', d.subject, 'التربية الإسلامية');
      check('every chapter card has a known section', chapterCards.every((c) => ORDER.includes(c.section)), true);
      check('no exam card in a chapter section', examCards.every((c) => !ORDER.includes(c.section)), true);
      check('every exam card has an exam-year section', examCards.every((c) => EXAM_ORDER.includes(c.section)), true);
      const per = {};
      for (const c of chapterCards) per[c.section] = (per[c.section] || 0) + 1;
      check('chapter cards per section', per, EXPECTED);
      const perExam = {};
      for (const c of examCards) perExam[c.section] = (perExam[c.section] || 0) + 1;
      check('exam cards per year', perExam, EXAMS);
      const examTypes = {};
      for (const c of examCards) {
        examTypes[c.section] = examTypes[c.section] || { tf: 0, mcq: 0 };
        examTypes[c.section][c.type] += 1;
      }
      check('exam types per year', examTypes, {
        '2016-2017': { tf: 25, mcq: 17 },
        '2017-2018': { tf: 24, mcq: 35 },
        '2020-2021': { tf: 11, mcq: 37 },
        '2021-2022': { tf: 14, mcq: 34 },
      });
      check('exam hard counts', {
        '2016-2017': examCards.filter((c) => c.section === '2016-2017' && c.level === 'hard').length,
        '2017-2018': examCards.filter((c) => c.section === '2017-2018' && c.level === 'hard').length,
        '2020-2021': examCards.filter((c) => c.section === '2020-2021' && c.level === 'hard').length,
        '2021-2022': examCards.filter((c) => c.section === '2021-2022' && c.level === 'hard').length,
      }, { '2016-2017': 7, '2017-2018': 10, '2020-2021': 8, '2021-2022': 8 });
      const types = cards.reduce((a, c) => { a[c.type] = (a[c.type] || 0) + 1; return a; }, {});
      check('card types', types, { basic: 210, tf: 144, mcq: 193 });
      check('hard cards', cards.filter((c) => c.level === 'hard').length, 91);
      check('mcq choices', cards.filter((c) => c.type === 'mcq').every((c) => Array.isArray(c.choices) && c.choices.length === 4 && Number.isInteger(c.correct) && c.correct >= 0 && c.correct < 4), true);
      check('mcq answer matches choice', cards.filter((c) => c.type === 'mcq').every((c) => c.a === c.choices[c.correct]), true);
      check('tf answers', cards.filter((c) => c.type === 'tf').every((c) => c.a === 'true' || c.a === 'false'), true);
      const keys = new Set(cards.map((c) => c.key));
      check('unique card keys', keys.size, 547);
      check('keys i001 to i350', keys.has('i001') && keys.has('i350'), true);
      check('exam keys e20162017-01 and e20212022-48', keys.has('e20162017-01') && keys.has('e20212022-48'), true);
      check('every card has a non-empty question', cards.every((c) => typeof c.q === 'string' && c.q.trim().length > 0), true);
      check('every card has an answer', cards.every((c) => typeof c.a === 'string' && c.a.trim().length > 0), true);
      check('every card has a why', cards.every((c) => typeof c.why === 'string' && c.why.trim().length > 0), true);
      const examDupes = EXAM_ORDER.map((year) => {
        const qs = examCards.filter((c) => c.section === year).map((c) => c.q.trim().toLowerCase());
        return qs.length - new Set(qs).size;
      });
      check('no duplicate exam questions within a year', examDupes, [0, 0, 0, 0]);
      const deckFile = JSON.parse(fs.readFileSync('decks/التربية الإسلامية.deck', 'utf8'));
      check('deck export cardCount', deckFile.cardCount, 547);
      check('deck export sections', deckFile.sections, ORDER);
      check('deck export examSections', deckFile.examSections, EXAM_ORDER);
      check('deck export cards', deckFile.cards.length, 547);
    }
    console.log(bad === 0 ? '\nALL CHECKS PASSED' : '\n' + bad + ' CHECK(S) FAILED');
    if (bad) process.exitCode = 1;
  });
}).on('error', (e) => { console.error(e); process.exit(1); });
