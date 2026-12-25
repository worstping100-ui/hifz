'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Learning = require('./learning.js');

const DAY = 86400000;
const at = Date.UTC(2026, 11, 17, 12, 0, 0);

function close(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}

test('official FSRS-6 initial states match the four grades', () => {
  const again = Learning.initialMemoryState(1);
  const hard = Learning.initialMemoryState(2);
  const good = Learning.initialMemoryState(3);
  const easy = Learning.initialMemoryState(4);

  close(again.stability, 0.212);
  close(hard.stability, 1.2931);
  close(good.stability, 2.3065);
  close(easy.stability, 8.2956);
  close(again.difficulty, 6.4133);
  assert.ok(hard.difficulty < again.difficulty);
  assert.ok(good.difficulty < hard.difficulty);
  assert.equal(easy.difficulty, 1);
});

test('90 percent retention interval equals stability by definition', () => {
  for (const stability of [0.212, 1.2931, 12.345, 100]) {
    close(Learning.intervalForRetention({ stability, difficulty: 5 }, 0.9), stability);
  }
});

test('successful ratings produce finite, ordered next intervals', () => {
  const previous = {
    misses: 0,
    due: at - 10 * DAY,
    interval: 10,
    reps: 4,
    lastAt: at - 10 * DAY,
    stability: 10,
    difficulty: 5,
    model: 'fsrs-6'
  };
  const hard = Learning.nextReview(previous, 'hard', at);
  const good = Learning.nextReview(previous, 'good', at);
  const easy = Learning.nextReview(previous, 'easy', at);

  for (const state of [hard, good, easy]) {
    assert.ok(Number.isFinite(state.stability) && state.stability > 0);
    assert.ok(Number.isFinite(state.difficulty));
    assert.ok(Number.isFinite(state.due));
    assert.equal(state.model, 'fsrs-6');
  }
  assert.ok(hard.interval < good.interval);
  assert.ok(good.interval < easy.interval);
  assert.equal(good.reps, 5);
  assert.equal(good.misses, 0);
});

test('Again returns immediately and cannot inherit a successful interval', () => {
  const state = Learning.nextReview({
    misses: 0,
    due: at - DAY,
    interval: 30,
    reps: 8,
    lastAt: at - 30 * DAY,
    stability: 30,
    difficulty: 4,
    model: 'fsrs-6'
  }, 'again', at);

  assert.equal(state.due, at);
  assert.equal(state.interval, 0);
  assert.equal(state.reps, 0);
  assert.equal(state.misses, 1);
  assert.ok(state.stability > 0 && state.stability < 30);
});

test('same-day and boundary inputs remain finite and clamped', () => {
  const sameDay = Learning.nextMemoryState({ stability: 0.0001, difficulty: 10 }, 4, 0);
  assert.ok(Number.isFinite(sameDay.stability));
  assert.ok(sameDay.stability >= 0.0001);
  assert.ok(sameDay.difficulty >= 1 && sameDay.difficulty <= 10);

  const negativeElapsed = Learning.nextMemoryState({ stability: 10, difficulty: 5 }, 3, -100);
  assert.ok(Number.isFinite(negativeElapsed.stability));

  const huge = Learning.intervalForRetention({ stability: 1e12, difficulty: 5 }, 0.99999);
  assert.ok(huge <= 36500);
});

test('legacy ladder migrates without deleting compatible fields', () => {
  const legacy = { misses: 2, due: at - DAY, interval: 8, reps: 3, lastAt: at - 8 * DAY };
  const state = Learning.migrateLegacyState(legacy, { difficulty: 4 }, at);
  assert.equal(state.model, 'fsrs-6');
  assert.equal(state.misses, 2);
  assert.equal(state.reps, 3);
  assert.equal(state.interval, 8);
  assert.equal(state.due, legacy.due);
  assert.ok(state.stability > 0);
  assert.ok(state.difficulty >= 1 && state.difficulty <= 10);
});

test('queue keeps every due card ahead of every non-due card', () => {
  const cards = [
    { key: 'new', reps: 0, due: null, conceptId: 'a', difficulty: 1 },
    { key: 'future', reps: 2, due: at + DAY, conceptId: 'b', difficulty: 2 },
    { key: 'due-newer', reps: 2, due: at - DAY, conceptId: 'c', difficulty: 3 },
    { key: 'due-older', reps: 2, due: at - 2 * DAY, conceptId: 'd', difficulty: 4 }
  ];
  const queue = Learning.buildQueue(cards, { now: at, newLimit: 10 });
  assert.deepEqual(queue.slice(0, 2).map(c => c.key), ['due-older', 'due-newer']);
  assert.ok(queue.findIndex(c => c.key === 'future') < queue.findIndex(c => c.key === 'new'));
});

test('queue caps new cards and stops new cards during a major backlog', () => {
  const due = Array.from({ length: 51 }, (_, i) => ({
    key: `due-${i}`, reps: 2, due: at - (i + 1) * DAY, conceptId: `c${i}`, difficulty: 3
  }));
  const fresh = Array.from({ length: 20 }, (_, i) => ({
    key: `new-${i}`, reps: 0, due: null, conceptId: `n${i}`, difficulty: 2
  }));
  const queue = Learning.buildQueue(due.concat(fresh), { now: at, newLimit: 10 });
  assert.equal(queue.filter(c => c.key.startsWith('new-')).length, 0);

  const small = Learning.buildQueue(due.slice(0, 2).concat(fresh), { now: at, newLimit: 10 });
  assert.equal(small.filter(c => c.key.startsWith('new-')).length, 10);
});

test('queue alternates concepts and varies difficulty when alternatives exist', () => {
  const cards = [
    { key: 'a1', reps: 2, due: at - 4 * DAY, conceptId: 'a', difficulty: 1 },
    { key: 'a2', reps: 2, due: at - 3 * DAY, conceptId: 'a', difficulty: 1 },
    { key: 'b1', reps: 2, due: at - 2 * DAY, conceptId: 'b', difficulty: 5 },
    { key: 'b2', reps: 2, due: at - DAY, conceptId: 'b', difficulty: 5 }
  ];
  const queue = Learning.buildQueue(cards, { now: at });
  for (let i = 1; i < queue.length; i += 1) {
    assert.notEqual(queue[i].conceptId, queue[i - 1].conceptId);
  }
  assert.notEqual(queue[0].difficulty, queue[1].difficulty);
});
