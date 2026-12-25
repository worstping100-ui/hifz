'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const sounds = read('sounds.js');
const app = read('app.js');
const styles = read('styles.css');

test('study sounds exist for reveal, four ratings, combo and completion', () => {
  for (const name of ['reveal', 'rateAgain', 'rateHard', 'rateGood', 'rateEasy', 'combo', 'complete']) {
    assert.match(sounds, new RegExp("case '" + name + "':"), name);
  }
  assert.match(app, /const RATE_SOUND = \{ again: 'rateAgain', hard: 'rateHard', good: 'rateGood', easy: 'rateEasy' \}/);
});

test('the study card offers four rating tiles wired to sounds', () => {
  assert.match(app, /function studyRateHtml\(card\)/);
  for (const rating of ['again', 'hard', 'good', 'easy']) {
    assert.match(app, new RegExp("\\['" + rating + "', '"));
  }
  assert.match(app, /data-rating="\$\{rating\}"/);
  assert.match(app, /data-sfx="none"/);
  assert.doesNotMatch(app, /data-action="grade" data-known="0">\$\{t\('Missed it'\)\}/);
});

test('reveal sends the retrieval attempt and grading sends a rating', () => {
  assert.match(app, /response: HifzDigits\.toWesternDigits\(study\.typed\)/);
  assert.match(app, /dontKnow: study\.dontKnow/);
  assert.match(app, /reviewMetadata\(\)/);
  assert.match(app, /rating: rating/);
  assert.match(app, /const RATE_KEYS = \{ '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' \}/);
});

test('study session shows a star rail and an answer-streak chip', () => {
  assert.match(app, /function studyProgressHtml\(card\)/);
  assert.match(app, /class="study-sky"/);
  assert.match(app, /study-combo/);
  assert.match(app, /study-star/);
  assert.match(styles, /\.study-sky\s*\{/);
  assert.match(styles, /\.study-star\.lit\s*\{/);
  assert.match(styles, /\.study-combo\s*\{/);
  assert.match(styles, /\.study-rate\s*\{[\s\S]*?repeat\(4, 1fr\)/);
});

test('reduced motion disables the star, combo and rating animations', () => {
  const blocks = styles.split('@media (prefers-reduced-motion: reduce)').slice(1);
  assert.ok(blocks.some((b) => /\.study-star\.cur, \.study-star\.lit, \.study-combo, \.study-rate \.btn \{ animation: none; \}/.test(b)));
  assert.match(styles, /@keyframes rate-rise/);
});
