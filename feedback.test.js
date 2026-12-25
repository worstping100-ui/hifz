'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const shipped = [''];
let checks = 0;

function ok(condition, message) {
  checks += 1;
  assert.ok(condition, message);
}

function read(file) {
  return fs.readFileSync(path.join(root, file), 'utf8');
}

for (const dir of shipped) {
  const label = dir || 'root';
  for (const file of ['feedback.css', 'feedback.js', 'sounds.js']) {
    const p = path.join(root, dir, file);
    ok(fs.existsSync(p), label + ': missing ' + file);
    ok(fs.statSync(p).size > 1000, label + ': ' + file + ' is too small to be real');
  }

  const html = read(path.join(dir, 'index.html'));
  const cssAt = html.indexOf('feedback.css');
  const stylesAt = html.indexOf('styles.css');
  const soundsAt = html.indexOf('sounds.js');
  const feedbackAt = html.indexOf('feedback.js');
  const appAt = html.indexOf('app.js');
  ok(stylesAt !== -1 && cssAt > stylesAt, label + ': feedback.css must load after styles.css');
  ok(soundsAt !== -1 && soundsAt < feedbackAt, label + ': sounds.js must load before feedback.js');
  ok(feedbackAt !== -1 && feedbackAt < appAt, label + ': feedback.js must load before app.js');
}

for (const file of ['server.js']) {
  const src = read(file);
  for (const name of ['/feedback.css', '/feedback.js', '/sounds.js']) {
    ok(src.includes("'" + name + "'"), file + ': static whitelist missing ' + name);
  }
}

const css = read('feedback.css');
const recipes = [
  'tap', 'surface', 'expand', 'add', 'save', 'copy', 'share', 'delete',
  'nav', 'toggle', 'grade', 'next', 'edit', 'clear', 'auth', 'reveal',
  'lock', 'close', 'remove'
];
for (const recipe of recipes) {
  ok(css.includes('.fx-run-' + recipe), 'css: missing recipe ' + recipe);
}
ok(css.includes('--fx-press: .985'), 'css: compact press must be .985');
ok(!css.includes('.fx-ripple'), 'css: generic ripple must be gone');
ok(!css.includes('.fx-particle'), 'css: particles must be gone');
ok(!css.includes('.fx-success'), 'css: universal success glow must be gone');
ok(css.includes('.fx-done'), 'css: missing save/copy completion mark');
ok(css.includes('.fx-error'), 'css: missing error mark');
ok(css.includes('.fx-spinner'), 'css: missing loading spinner');
ok(css.includes('prefers-reduced-motion'), 'css: missing reduced-motion fallback');
ok(css.includes('.fx-arrive-next'), 'css: missing next-card arrival');
ok(css.includes('.fx-arrive-reveal'), 'css: missing answer arrival');
ok(css.includes('.fx-swap-fwd'), 'css: missing picker swap');
ok(css.includes('html[dir="rtl"] .fx-arrive-next'), 'css: next arrival must mirror in RTL');
ok(css.includes('.topbar > .topbar-actions'), 'css: missing mobile topbar visibility');
ok(css.includes('html[dir="rtl"]'), 'css: missing RTL direction handling');

const js = read('feedback.js');
for (const needle of ['[onclick]', '.choice-option', 'label', 'input[type="checkbox"]', '.deck-row']) {
  ok(js.includes(needle), 'feedback.js: target selector missing ' + needle);
}
ok(js.includes("document.addEventListener('pointerdown'"), 'feedback.js: no delegated pointerdown');
ok(js.includes('navigator.vibrate'), 'feedback.js: no haptics');
ok(js.includes("'[feedback]'"), 'feedback.js: no console proof for haptics');
ok(js.includes('hifz.feedback.sound'), 'feedback.js: sound preference key missing');
ok(js.includes('hifz.feedback.haptics'), 'feedback.js: haptics preference key missing');
ok(js.includes('Test sound') || js.includes('testSound'), 'feedback.js: no sound test control');
ok(js.includes('[12, 24, 12]'), 'feedback.js: success haptic pattern missing');
ok(js.includes('[24, 18, 24]'), 'feedback.js: error haptic pattern missing');
ok(js.includes('function runArrival'), 'feedback.js: no re-render arrival animation');
ok(js.includes("addEventListener('click', trackArrival, true)"), 'feedback.js: arrival tracking must run before app handlers');
const arrivalBlock = js.slice(js.indexOf('function trackArrival'), js.indexOf('function observeApp'));
ok(!/Sounds\.|vibrate\(/.test(arrivalBlock), 'feedback.js: arrival motion must be visual-only');
ok(arrivalBlock.includes('reduced()'), 'feedback.js: arrival motion must respect reduced motion');
ok(js.includes('window.fetch'), 'feedback.js: no automatic async loading hook');
ok(!/element\.onclick\s*=/.test(js), 'feedback.js: per-button onclick wiring found');
ok(!/fx-ripple|fx-particle|fx-float-check/.test(js), 'feedback.js: old generic effects still referenced');
ok(js.includes('ACTION_RECIPES'), 'feedback.js: missing action recipe table');
for (const action of ['delete-deck', 'delete-card', 'delete-folder', 'manage-bulk-delete', 'card-img-remove']) {
  ok(js.includes("'" + action + "'"), 'feedback.js: danger action not mapped: ' + action);
}
const actionTable = js.slice(js.indexOf('const ACTION_RECIPES'), js.indexOf('const CELEBRATE_RECIPES'));
const mappedActions = new Set([...actionTable.matchAll(/'([a-z0-9-]+)':/g)].map((m) => m[1]));
const declaredActions = new Set();
for (const file of ['app.js', 'index.html']) {
  for (const m of read(file).matchAll(/data-action="([a-z0-9-]+)"/g)) declaredActions.add(m[1]);
}
for (const action of declaredActions) {
  ok(
    mappedActions.has(action) || /^(study|close)-/.test(action),
    'feedback.js: data-action has no recipe: ' + action
  );
}
for (const recipe of recipes) {
  ok(js.includes(recipe + ':'), 'feedback.js: recipe timing missing ' + recipe);
}

const sounds = read('sounds.js');
ok(sounds.includes('AudioContext'), 'sounds.js: no Web Audio context');
ok(sounds.includes("'[feedback:sound]'"), 'sounds.js: no playback console log');
ok(sounds.includes('volume: 0.32'), 'sounds.js: volume must be 0.32');
for (const name of ['tick', 'success', 'error', 'toggleOn', 'toggleOff']) {
  ok(sounds.includes("case '" + name + "'"), 'sounds.js: missing ' + name + ' sound');
}
ok(!sounds.includes('sawtooth'), 'sounds.js: harsh saw waveform found');
ok(!/function noise|createBufferSource/.test(sounds), 'sounds.js: noise crack found');

console.log('feedback.test.js: ' + checks + ' checks passed');
