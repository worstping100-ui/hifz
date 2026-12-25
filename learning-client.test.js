'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
const styles = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');

function functionBlock(name, nextName) {
  const start = app.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  const end = nextName ? app.indexOf(`function ${nextName}(`, start + 1) : app.length;
  return app.slice(start, end > start ? end : app.length);
}

test('shared learning model loads before the app', () => {
  const learningAt = html.indexOf('<script src="learning.js"></script>');
  const appAt = html.indexOf('<script src="app.js"></script>');
  assert.ok(learningAt >= 0 && learningAt < appAt);
});

test('basic recall allows a blank reveal and keeps an optional attempt', () => {
  const answer = functionBlock('answerBlock', 'listRevealBlock');
  assert.match(answer, /data-action="study-dont-know"/);
  assert.match(answer, /\(optional — then reveal\)/);
  const reveal = functionBlock('reveal', 'pick');
  assert.doesNotMatch(reveal, /Type an answer or choose I don’t know/);
  assert.match(reveal, /dontKnow/);
  assert.match(reveal, /response: HifzDigits\.toWesternDigits\(study\.typed\)/);
});

test('response latency is captured without confidence controls', () => {
  assert.doesNotMatch(app, /function confidenceBlock\(/);
  assert.doesNotMatch(app, /data-action="study-confidence"/);
  assert.doesNotMatch(app, /study\.confidence/);
  assert.doesNotMatch(styles, /study-confidence|confidence-btn/);
  assert.match(app, /study\.cardStartedAt = Date\.now\(\)/);

  const context = {
    Date,
    study: { firstAttemptLatencyMs: 4321, reviews: [] }
  };
  vm.createContext(context);
  vm.runInContext(
    functionBlock('reviewMetadata', 'recordStudyEvent') + '\n' +
      functionBlock('recordStudyEvent', 'scheduleState'),
    context
  );

  const metadata = context.reviewMetadata();
  assert.deepEqual(Object.keys(metadata), ['latencyMs']);
  assert.equal(metadata.latencyMs, 4321);

  context.recordStudyEvent({ key: 'card-1' }, 'good');
  assert.deepEqual(Object.keys(context.study.reviews[0]), ['key', 'rating', 'correct', 'latencyMs']);
});

test('self-graded reveal exposes four evidence-based grades with interval hints', () => {
  const rate = functionBlock('studyRateHtml', 'viewStudy');
  for (const rating of ['again', 'hard', 'good', 'easy']) {
    assert.ok(rate.includes(`['${rating}'`), `rating: ${rating}`);
  }
  assert.match(rate, /data-rating="\$\{rating\}"/);
  assert.match(rate, /intervalHint/);
  for (const name of ['revealBlock', 'listRevealBlock']) {
    const block = functionBlock(name, name === 'revealBlock' ? 'viewSummary' : 'cardTypePill');
    assert.match(block, /studyRateHtml\(card\)/);
  }
  assert.match(app, /function grade\(rating\)/);
  assert.match(app, /rating: rating/);
});

test('auto-graded answers remain server-authoritative', () => {
  const pick = functionBlock('pick', 'grade');
  assert.match(pick, /data\.correct/);
  assert.doesNotMatch(pick, /data-rating=/);
  assert.match(pick, /reviewMetadata\(\)/);
});

test('demo and normal queues use the shared learning model', () => {
  assert.match(app, /HifzLearning\.nextReview/);
  const order = functionBlock('orderStudyCards', 'optionOrder');
  assert.match(order, /HifzLearning\.buildQueue/);
  assert.match(order, /newLimit: newLimit \|\| 10/);
  assert.match(order, /backlogThreshold: 50/);
});

test('manual deck and chapter sessions include every new card', () => {
  const start = functionBlock('startStudy', 'prepareCard');
  assert.match(start, /orderStudyCards\(cards, cards\.length\)/);
  const mixed = functionBlock('startMixedStudy', 'startStudy');
  assert.match(mixed, /cards: orderStudyCards\(cards\)/);
});

test('study records retrieval events and shows honest summary metrics', () => {
  assert.match(app, /function recordStudyEvent\(/);
  assert.match(app, /study\.reviews\.push/);
  const summary = functionBlock('viewSummary', 'viewSettings');
  assert.doesNotMatch(summary, /highConfidenceMisses/);
  assert.doesNotMatch(summary, /High-confidence misses/);
  assert.match(summary, /averageLatency/);
  assert.match(summary, /First-attempt recall/);
});

test('a forty minute focus block suggests a real break', () => {
  assert.match(app, /BREAK_AFTER_MS = 40 \* 60 \* 1000/);
  assert.match(app, /function viewStudyBreak\(/);
  assert.match(app, /data-action="study-break-done"/);
  assert.match(app, /5–10 minute break/);
});

test('card editor exposes numeric difficulty one through five for every type', () => {
  for (let level = 1; level <= 5; level += 1) {
    assert.ok(html.includes(`data-action="card-level" data-level="${level}"`), `missing level ${level}`);
  }
  const shared = html.indexOf('id="card-difficulty-field"');
  const types = html.indexOf('data-type-panel="tf"');
  assert.ok(shared >= 0 && shared > types, 'difficulty control is shared across all card types');
  assert.match(app, /function cardDifficulty\(/);
});

test('study state keeps card difficulty separate from FSRS memory difficulty', () => {
  assert.match(app, /memoryDifficulty/);
  const prompt = functionBlock('promptToCard', 'currentCard');
  assert.match(prompt, /difficulty: cardDifficulty\(p\)/);
  assert.match(prompt, /memoryDifficulty: finiteNumber\(p\.memoryDifficulty/);
});
