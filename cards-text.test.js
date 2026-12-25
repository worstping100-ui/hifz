'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const dbPath = path.join(__dirname, 'data', 'db.json');
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
const app = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const MOJIBAKE = /(?:Ã[\u0080-\u00BF]|Ø[\u0080-\u00BF]|Ù[\u0080-\u00BF]|â€)/;
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/;

function allStrings(card) {
  const out = [];
  for (const f of ['q', 'a', 'why', 'hint']) {
    if (typeof card[f] === 'string' && card[f] !== '') out.push([f, card[f]]);
  }
  for (const f of ['choices', 'items', 'left', 'right']) {
    if (Array.isArray(card[f])) card[f].forEach((v, i) => {
      if (typeof v === 'string' && v !== '') out.push([f + '[' + i + ']', v]);
    });
  }
  return out;
}

function plain(s) {
  return s.replace(/(^|[.\n]\s+)\d+\)(?=\s)/g, '$1');
}

test('every card text has consistent direction and punctuation', () => {
  const problems = [];
  let cardCount = 0;
  for (const deck of db.decks) {
    for (const card of deck.cards) {
      cardCount++;
      const tag = deck.title + ' / ' + (card.section || '') + ' / ' + card.key;
      for (const [field, s] of allStrings(card)) {
        const hasAr = ARABIC.test(s);
        if (s !== s.trim()) problems.push(tag + ' ' + field + ': edge whitespace');
        if (/ {2,}/.test(s)) problems.push(tag + ' ' + field + ': double space');
        if (MOJIBAKE.test(s)) problems.push(tag + ' ' + field + ': mojibake');
        if (s.includes('\uFFFD') || INVISIBLE.test(s)) problems.push(tag + ' ' + field + ': bad invisible char');
        // Arabic question marks must stay inside Arabic; English keeps "?" even in mixed text.
        if (!hasAr && s.includes('؟')) problems.push(tag + ' ' + field + ': Arabic ? in non-Arabic');
        if (hasAr && /[\u0600-\u06FF]\s*\?|\?[\u0600-\u06FF]/.test(s)) problems.push(tag + ' ' + field + ': Latin ? next to Arabic');
        if (!hasAr && /[،؛]/.test(s)) problems.push(tag + ' ' + field + ': Arabic punctuation in non-Arabic');
        if (/[\u0600-\u06FF]\s*,\s*[\u0600-\u06FF]/.test(s.replace(/\bDim\s[^(\n]*\([^)]*,[^)]*\)/g, '')))
          problems.push(tag + ' ' + field + ': Latin comma in Arabic prose');
        if (/[\s\u00A0][؟!،,]/.test(s)) problems.push(tag + ' ' + field + ': space before punctuation');
        if (!/^(\.{2,}|…)/.test(s) && /^\s*[.،؟!?,:;؛]/.test(s)) problems.push(tag + ' ' + field + ': punctuation at start');
        const t = plain(s);
        const opens = (t.match(/\(/g) || []).length, closes = (t.match(/\)/g) || []).length;
        if (opens !== closes) problems.push(tag + ' ' + field + ': unbalanced parentheses ' + opens + '/' + closes);
      }
    }
  }
  assert.ok(cardCount > 0, 'cards exist');
  assert.deepEqual(problems, [], problems.slice(0, 20).join('\n'));
});

test('every card has a usable answer and unambiguous choices', () => {
  const problems = [];
  for (const deck of db.decks) {
    const seen = new Map();
    for (const card of deck.cards) {
      const tag = deck.title + ' / ' + (card.section || '') + ' / ' + card.key;
      if (typeof card.q !== 'string' || !card.q.trim()) problems.push(tag + ': empty question');
      const hasItems = Array.isArray(card.items) && card.items.length > 0;
      if (Array.isArray(card.items) && card.items.some((v) => typeof v !== 'string' || !v.trim()))
        problems.push(tag + ': empty list item');
      if (card.type === 'mcq' || Array.isArray(card.choices)) {
        if (!Array.isArray(card.choices) || card.choices.length < 2) problems.push(tag + ': mcq needs 2+ choices');
        else {
          if (card.choices.some((v) => typeof v !== 'string' || !v.trim())) problems.push(tag + ': empty choice');
          if (new Set(card.choices.map((v) => String(v).trim().replace(/\s+/g, ' '))).size !== card.choices.length)
            problems.push(tag + ': duplicate choice');
          if (!(Number.isInteger(card.correct) && card.correct >= 0 && card.correct < card.choices.length))
            problems.push(tag + ': bad correct index');
          else if (String(card.a).trim() !== String(card.choices[card.correct]).trim())
            problems.push(tag + ': answer does not match correct choice');
        }
      }
      if (card.type === 'tf' && !['true', 'false'].includes(String(card.a).trim()))
        problems.push(tag + ': true/false answer invalid');
      if (card.type === 'match') {
        const left = card.left || [], right = card.right || [], map = card.match || [];
        if (left.length < 2 || left.length !== right.length || map.length !== left.length ||
            map.some((v) => !Number.isInteger(v) || v < 0 || v >= right.length) || new Set(map).size !== map.length)
          problems.push(tag + ': invalid match pairs');
      }
      if (!['tf', 'list'].includes(card.type) && !hasItems && (typeof card.a !== 'string' || !card.a.trim()))
        problems.push(tag + ': empty answer');
      const q = String(card.q || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (q) {
        const sig = [card.section || '', card.type || 'basic', card.img || '', q].join('||');
        if (seen.has(sig)) problems.push(tag + ': duplicate question of ' + seen.get(sig));
        else seen.set(sig, card.key);
      }
    }
  }
  assert.deepEqual(problems, [], problems.slice(0, 20).join('\n'));
});

test('audit script scans all decks and reports zero issues', () => {
  const run = spawnSync(process.execPath, [path.join(__dirname, 'audit-hifz-text.cjs')], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const result = JSON.parse(run.stdout.slice(run.stdout.indexOf('{'), run.stdout.lastIndexOf('}') + 1));
  assert.equal(result.decks, db.decks.length);
  assert.equal(result.cards, db.decks.reduce((n, d) => n + d.cards.length, 0));
  assert.equal(result.issues, 0);
});

test('text direction helper tags Arabic RTL and English LTR', () => {
  const start = app.indexOf('const hasArabic =');
  const end = app.indexOf('const textDir =', start);
  assert.ok(start >= 0 && end > start, 'hasArabic and textDir exist');
  const lineEnd = app.indexOf('\n', end);
  const fn = vm.runInNewContext('(() => { const hasArabic = ' + app.slice(start, end).replace(/^\s*const hasArabic\s*=\s*/, '') +
    ' const textDir = ' + app.slice(end, lineEnd).replace(/^\s*const textDir\s*=\s*/, '') + ' return textDir; })()');
  assert.equal(fn('ما اسم العنصر؟'), ' lang="ar" dir="rtl"');
  assert.equal(fn('What is the symbol?'), ' dir="ltr"');
  assert.equal(fn('ما رمز Fe؟'), ' lang="ar" dir="rtl"');
  assert.equal(fn(''), ' dir="ltr"');
});

test('rendered card text, choices, explanations, hints and match rows carry their own direction', () => {
  assert.match(app, /<div class="card-text"\$\{textDir\(card\.q\)\} data-digits="keep">/);
  assert.match(app, /<div class="card-text"\$\{textDir\(card\.a\)\} data-digits="keep">/);
  assert.match(app, /<span class="choice-text"\$\{textDir\(card\.choices\[original\]\)\} data-digits="keep">/);
  assert.match(app, /<div class="explain"\$\{textDir\(card\.why\)\} data-digits="keep">/);
  assert.match(app, /<li class="\$\{i === c\.correct \? 'right' : ''\}"\$\{textDir\(x\)\} data-digits="keep">/);
  assert.match(app, /<span class="match-text"\$\{textDir\(text\)\} data-digits="keep">/);
  assert.match(app, /<span class="match-pair-text"><bdi\$\{textDir\(text\)\} data-digits="keep">/);
  assert.match(app, /<span data-digits="keep">\$\{esc\(c\.q\)\}<\/span>/);
  assert.match(app, /<div class="a"\$\{textDir\(cardAnswerLine\(c\)\)\} data-digits="keep">/);
  assert.doesNotMatch(app, /<span class="choice-text">/);
  assert.doesNotMatch(app, /<div class="explain"><strong>\$\{t\('Why'\)\}/);
  assert.match(css, /\.card-text \{[^}]*text-align: start;/);
  assert.match(css, /\.choice-text \{[^}]*text-align: start;/);
  assert.match(css, /\.explain \{[^}]*text-align: start;/);
  assert.match(css, /\.card-choices li \{[^}]*text-align: start;/);
  assert.match(css, /\.explain\[lang="ar"\],/);
});
