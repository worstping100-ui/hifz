'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const styles = read('styles.css');
const feedbackCss = read('feedback.css');
const feedbackJs = read('feedback.js');
const app = read('app.js');

test('motion tokens live in styles.css and are reused, not duplicated', () => {
  for (const token of ['--dur-1', '--dur-2', '--dur-3', '--dur-4', '--dur-5', '--ease-out']) {
    assert.match(styles, new RegExp(token + ':'));
  }
  assert.match(feedbackCss, /--fx-base:\s*var\(--dur-2/);
  assert.match(feedbackCss, /--fx-ease:\s*var\(--ease-out/);
  assert.match(feedbackJs, /getComputedStyle\(document\.documentElement\)\.getPropertyValue\(name\)/);
  assert.match(feedbackJs, /readMs\('--dur-2'/);
});

test('success toast carries a check and re-triggers its confirm pulse', () => {
  assert.match(app, /function toast\(msg, actionLabel, onAction, kind\)/);
  assert.match(app, /kind === 'ok'/);
  assert.match(app, /toast-check/);
  assert.match(app, /el\.classList\.add\('toast-pop'\)/);
  assert.match(app, /toast\(t\('Cards restored'\), undefined, undefined, 'ok'\)/);
  assert.match(styles, /\.toast-ok \.toast-check/);
  assert.match(styles, /@keyframes toast-confirm/);
});

test('reduced motion keeps state legible without movement', () => {
  const block = styles.slice(styles.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(block, /\.landing-hero \{ animation: none; \}/);
  assert.match(block, /\.toast \{ animation: toast-fade/);
  assert.match(block, /\.toast-ok \.toast-check \{ animation: none; \}/);
  assert.match(block, /::view-transition-new\(\*\) \{ animation: none !important; \}/);
  assert.match(feedbackCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*dialog\[open\] \{ animation: none; \}/);
});

test('touch targets are 44px on coarse pointers', () => {
  assert.match(styles, /@media \(pointer: coarse\) \{[\s\S]*\.streak-pill \{ min-height: 44px/);
  assert.match(styles, /@media \(pointer: coarse\) \{[\s\S]*\.pick-links button \{ min-height: 44px/);
  assert.match(feedbackCss, /@media \(pointer: coarse\) \{[\s\S]*\.fx-icon-btn \{[\s\S]*height: 44px/);
});

test('deck rows morph into the deck header only when motion is allowed', () => {
  assert.match(app, /document\.startViewTransition\(\(\) => enterDeck\(true\)\)/);
  assert.match(app, /prefers-reduced-motion: reduce/);
  assert.match(styles, /::view-transition-new\(deck-hero\)/);
});

test('high-frequency study advance no longer waits 750ms', () => {
  assert.doesNotMatch(app, /await delay\(750\)/);
  assert.match(app, /await delay\(300\)/);
});
