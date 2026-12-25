'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, 'apple.css'), 'utf8');

function iconApi() {
  const start = app.indexOf('const DECK_ICONS');
  const end = app.indexOf('function viewDecksHome(', start);
  assert.ok(start >= 0 && end > start, 'deck icon block exists');
  const sandbox = { esc: (v) => String(v == null ? '' : v) };
  return vm.runInNewContext(
    app.slice(start, end) + '\n;({ DECK_ICONS, deckIconSpec, deckIconHtml });',
    sandbox
  );
}

test('every listed subject deck has an icon tile', () => {
  const { DECK_ICONS, deckIconSpec } = iconApi();
  const subjects = [
    'كيمياء', 'أحياء', 'انجليزي', 'عربي', 'أدب',
    'فيزياء', 'أسس الإحصاء', 'رياضيات', 'فيزياء ميكانيكا',
    'تقنية المعلومات', 'التربية الإسلامية', 'تاريخ',
    'Thermodynamics', 'الصخور النارية — النصفي الثاني', 'Sample · Spanish Basics'
  ];
  for (const name of subjects) assert.ok(deckIconSpec(name), name);
  assert.equal(Object.keys(DECK_ICONS).length, subjects.length);
});

test('the longest subject match wins and unknown decks get a distinct monogram', () => {
  const { deckIconSpec, deckIconHtml } = iconApi();
  const mechanics = deckIconSpec('فيزياء ميكانيكا');
  assert.ok(mechanics);
  assert.notEqual(mechanics, deckIconSpec('فيزياء'));
  assert.equal(deckIconSpec('مادة بلا أيقونة'), null);
  const letters = ['مادة بلا أيقونة', 'اختبار', 'الشيء']
    .map((n) => deckIconHtml(n).match(/deck-glyph-letter">([^<]+)</)[1]);
  assert.equal(new Set(letters).size, letters.length);
});

test('the deck list renders the icon map instead of the star glyph', () => {
  const row = app.slice(app.indexOf('const deckRows'), app.indexOf('const guestNote'));
  assert.match(row, /\$\{deckIconHtml\(d\.name\)\}/);
  assert.doesNotMatch(row, /hifz-star-point/);
});

test('icon tiles keep the 52px tile and per-subject colors', () => {
  assert.match(css, /\.deck-glyph \{[^}]*width: 52px;[^}]*height: 52px;[^}]*border-radius: 14px/);
  assert.ok(css.includes('color-mix(in srgb, var(--tile-fg, var(--gold)) 33%, transparent)'));
  assert.ok(css.includes('background: var(--tile-bg'));
});
