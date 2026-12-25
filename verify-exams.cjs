/*
 * Verify the merged past-exam folders for every subject deck through the live API.
 *   node verify-exams.cjs
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http = require('http');

const DECKS = [
  { key: 'chem', title: 'كيمياء', chapter: 346, file: 'كيمياء.deck' },
  { key: 'bio', title: 'أحياء', chapter: 330, file: 'أحياء.deck' },
  { key: 'eng', title: 'انجليزي', chapter: 350, file: 'انجليزي.deck' },
  { key: 'ar', title: 'عربي', chapter: 350, file: 'عربي.deck' },
  { key: 'lit', title: 'أدب', chapter: 350, file: 'أدب.deck' },
  { key: 'it', title: 'تقنية المعلومات', chapter: 102, file: 'تقنية المعلومات.deck' },
  { key: 'math', title: 'رياضيات', chapter: 94, file: 'رياضيات.deck' },
  { key: 'phy', title: 'فيزياء', chapter: 155, file: 'فيزياء.deck' },
  { key: 'mech', title: 'فيزياء ميكانيكا', chapter: 52, file: 'فيزياء ميكانيكا.deck' },
  { key: 'stat', title: 'أسس الإحصاء', chapter: 185, file: 'أسس الإحصاء.deck' },
  { key: 'hist', title: 'تاريخ', chapter: 0, file: 'تاريخ.deck' },
];

const db = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'db.json'), 'utf8'));
const secret = fs.readFileSync(path.join(__dirname, 'data', 'secret.key'));
const owner = db.users.find((u) => u.email === 'hifzflashcards@gmail.com');
const payload = owner.id + '.' + (Date.now() + 86400000 * 30);
const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
const token = payload + '.' + sig;

let bad = 0;
const fail = (msg) => { bad += 1; console.log('FAIL ' + msg); };
const ok = (msg) => console.log('ok   ' + msg);

http.get({
  host: '127.0.0.1',
  port: 8123,
  path: '/api/decks',
  headers: { cookie: 'fc_sid=' + encodeURIComponent(token) },
}, (res) => {
  const chunks = [];
  res.on('data', (d) => { chunks.push(d); });
  res.on('end', () => {
    if (res.statusCode !== 200) { fail('GET /api/decks status ' + res.statusCode); process.exitCode = 1; return; }
    const decks = JSON.parse(Buffer.concat(chunks).toString('utf8')).decks || [];
    let totalExam = 0;
    let totalChapter = 0;

    for (const spec of DECKS) {
      const matches = decks.filter((d) => d.name === spec.title || d.title === spec.title);
      if (matches.length !== 1) { fail(spec.title + ': expected exactly one deck, got ' + matches.length); continue; }
      const deck = matches[0];
      const years = require(path.join(__dirname, 'exam-data', spec.key + '.cjs'));
      const expectedYears = years.map((y) => y.year);
      const expectExam = years.reduce((a, y) => a + y.tf.length + y.mcq.length + (y.match || []).length, 0);
      const cards = deck.cards || [];
      const chapter = cards.filter((c) => !c.exam);
      const exam = cards.filter((c) => c.exam);

      if (chapter.length !== spec.chapter) fail(spec.title + ': chapter ' + chapter.length + ' want ' + spec.chapter);
      if (exam.length !== expectExam) fail(spec.title + ': exam ' + exam.length + ' want ' + expectExam);
      if (JSON.stringify(deck.examSections) !== JSON.stringify(expectedYears)) fail(spec.title + ': examSections ' + JSON.stringify(deck.examSections));
      if (deck.readOnly !== false) fail(spec.title + ': owner deck should be writable');
      if (deck.allowExport !== true) fail(spec.title + ': export should be allowed');

      const per = {};
      for (const y of years) per[y.year] = { tf: y.tf.length, mcq: y.mcq.length, match: (y.match || []).length };
      const got = {};
      for (const c of exam) {
        got[c.section] = got[c.section] || { tf: 0, mcq: 0, match: 0 };
        got[c.section][c.type] = (got[c.section][c.type] || 0) + 1;
      }
      if (JSON.stringify(got) !== JSON.stringify(per)) fail(spec.title + ': per-year types ' + JSON.stringify(got) + ' want ' + JSON.stringify(per));

      const keys = new Set(cards.map((c) => c.key));
      if (keys.size !== cards.length) fail(spec.title + ': duplicate card keys');
      if (!exam.every((c) => expectedYears.includes(c.section))) fail(spec.title + ': exam card outside exam folders');
      if (!exam.every((c) => c.level === 'easy' || c.level === 'mid' || c.level === 'hard')) fail(spec.title + ': exam card missing level');
      if (!cards.every((c) => typeof c.q === 'string' && c.q.trim())) fail(spec.title + ': empty question');
      if (!exam.every((c) => typeof c.a === 'string' && c.a.trim())) fail(spec.title + ': exam card with empty answer');
      if (!exam.every((c) => typeof c.why === 'string' && c.why.trim())) fail(spec.title + ': exam card with empty why');
      if (!exam.filter((c) => c.type === 'mcq').every((c) => Array.isArray(c.choices) && c.choices.length === 4 && Number.isInteger(c.correct) && c.correct >= 0 && c.correct < 4 && c.a === c.choices[c.correct])) fail(spec.title + ': bad exam mcq');
      if (!exam.filter((c) => c.type === 'tf').every((c) => c.a === 'true' || c.a === 'false')) fail(spec.title + ': bad exam tf');
      if (!exam.filter((c) => c.type === 'match').every((c) => {
        const n = c.left && c.left.length;
        return Array.isArray(c.left) && Array.isArray(c.right) && Array.isArray(c.match) &&
          n >= 2 && n <= 8 && c.right.length === n && c.match.length === n &&
          c.left.every((x) => typeof x === 'string' && x.trim()) &&
          c.right.every((x) => typeof x === 'string' && x.trim()) &&
          new Set(c.match).size === n &&
          c.match.every((i) => Number.isInteger(i) && i >= 0 && i < n);
      })) fail(spec.title + ': bad exam match');
      for (const y of expectedYears) {
        const qs = exam.filter((c) => c.section === y).map((c) => c.q.trim().toLowerCase());
        if (qs.length !== new Set(qs).size) fail(spec.title + ' ' + y + ': duplicate exam question');
      }

      const exp = JSON.parse(fs.readFileSync(path.join(__dirname, 'decks', spec.file), 'utf8'));
      if (exp.cardCount !== cards.length || exp.cards.length !== cards.length) fail(spec.title + ': export cardCount');
      if (JSON.stringify(exp.examSections) !== JSON.stringify(expectedYears)) fail(spec.title + ': export examSections');
      if (exp.title !== spec.title) fail(spec.title + ': export title');

      totalExam += exam.length;
      totalChapter += chapter.length;
      if (!bad) ok(spec.title + ': ' + chapter.length + ' chapter + ' + exam.length + ' exam over ' + expectedYears.length + ' folders');
    }

    // Statistics: the four new chapter paths, their figures and card shapes.
    {
      const stat = decks.filter((d) => (d.name || d.title) === 'أسس الإحصاء');
      if (stat.length !== 1) fail('stats: expected exactly one deck');
      else {
        const cards = stat[0].cards || [];
        const chapters = [
          ['الفصل الثالث: التوزيعات الاحتمالية الهامة', 48],
          ['الفصل الرابع: توزيعات المعاينة', 28],
          ['الفصل الخامس: التقدير الإحصائي', 26],
          ['الفصل السادس: اختبارات الفروض', 35],
        ];
        for (const [section, count] of chapters) {
          const got = cards.filter((c) => !c.exam && c.section === section);
          if (got.length !== count) fail('stats ' + section + ': ' + got.length + ' cards want ' + count);
          if (!got.every((c) => typeof c.why === 'string' && c.why.trim())) fail('stats ' + section + ': empty why');
          if (!got.every((c) => ['easy', 'mid', 'hard'].includes(c.level))) fail('stats ' + section + ': bad level');
          if (!got.filter((c) => c.type === 'mcq').every((c) => Array.isArray(c.choices) && c.choices.length === 4 && Number.isInteger(c.correct) && c.correct >= 0 && c.correct < 4 && c.a === c.choices[c.correct])) fail('stats ' + section + ': bad mcq');
          if (!got.filter((c) => c.type === 'tf').every((c) => c.a === 'true' || c.a === 'false')) fail('stats ' + section + ': bad tf');
          const qs = got.map((c) => c.q.trim().toLowerCase());
          if (qs.length !== new Set(qs).size) fail('stats ' + section + ': duplicate question');
          if (!got.filter((c) => c.img).every((c) => /^\/uploads\/[\w-]+\.svg$/i.test(c.img))) fail('stats ' + section + ': bad image path');
          const withImg = got.filter((c) => c.img).length;
          if (withImg !== 0 && !got.every((c) => !c.img || c.img.startsWith('/uploads/stats-'))) fail('stats ' + section + ': unexpected image');
        }
        if (!cards.filter((c) => !c.exam && c.img).every((c) => c.img.startsWith('/uploads/stats-'))) fail('stats: unknown figure');
        if (JSON.stringify(stat[0].sections) !== JSON.stringify([
          'الفصل الأول: نظرية الاحتمالات',
          'الفصل الثاني: المتغيرات العشوائية وتوزيعاتها الاحتمالية',
          ...chapters.map(([s]) => s),
        ])) fail('stats: section order ' + JSON.stringify(stat[0].sections));
        if (cards.filter((c) => !c.exam && c.img).length !== 11) fail('stats: figure card count');
      }
    }

    // Islamic deck stays intact.
    const isl = decks.find((d) => (d.name || d.title) === 'التربية الإسلامية');
    if (!isl || isl.cards.length !== 547 || isl.cards.filter((c) => c.exam).length !== 197) fail('Islamic deck regression');
    else ok('التربية الإسلامية: 547 cards / 197 exam');

    console.log('\ntotal chapter cards ' + totalChapter + ', exam cards ' + totalExam);
    console.log(bad === 0 ? 'ALL EXAM CHECKS PASSED' : bad + ' CHECK(S) FAILED');
    if (bad) process.exitCode = 1;
  });
}).on('error', (e) => { console.error(e); process.exit(1); });
