'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

function navBlock(className) {
  const match = html.match(new RegExp(`<nav class="${className}"[\\s\\S]*?<\\/nav>`));
  assert.ok(match, `${className} navigation exists`);
  return match[0];
}

test('desktop rail exposes all four primary destinations', () => {
  const nav = navBlock('desktop-nav');
  for (const action of ['mobile-today', 'mobile-decks', 'mobile-streak', 'settings']) {
    assert.ok(nav.includes(`data-action="${action}"`), action);
  }
  assert.ok((nav.match(/aria-label=/g) || []).length >= 4, 'every icon button has an accessible name');
});

test('mobile fourth tab opens Settings directly and More is gone', () => {
  const nav = navBlock('mobile-nav');
  const actions = Array.from(nav.matchAll(/data-action="([^"]+)"/g), (m) => m[1]);
  assert.deepEqual(actions, ['mobile-today', 'mobile-decks', 'mobile-streak', 'settings']);
  assert.ok(!html.includes('id="mobile-more-dialog"'));
  assert.ok(!app.includes("case 'mobile-more':"));
});

test('Today and Decks keep explicit selected-tab state', () => {
  assert.match(app, /let homeTab = 'today'/);
  assert.match(app, /case 'mobile-today':[\s\S]*?homeTab = 'today'/);
  assert.match(app, /case 'mobile-decks':[\s\S]*?homeTab = 'decks'/);
  assert.match(app, /function setNavActive\(name\)/);
  assert.match(app, /route\.name === 'settings'[\s\S]*?'settings'/);
});

test('top-left brand shows only its single yellow star mark', () => {
  const brand = html.match(/<button class="brand"[\s\S]*?<\/button>/)?.[0] || '';
  assert.match(brand, /<img class="brand-mark" src="mark\.svg"/);
  assert.doesNotMatch(brand, /class="star-icon"/);
});

test('there is a single top-left star and it opens Today', () => {
  assert.doesNotMatch(html, /star-top-left/);
  assert.match(html, /<button class="brand" type="button" data-action="home"/);
  assert.match(app, /case 'home':[\s\S]*?markLandingSeen\(\)[\s\S]*?homeTab = 'today'/);
});

test('Today and Decks leave the landing page', () => {
  assert.match(app, /case 'mobile-today':[\s\S]*?markLandingSeen\(\)[\s\S]*?homeTab = 'today'/);
  assert.match(app, /case 'mobile-decks': \{[\s\S]*?markLandingSeen\(\)[\s\S]*?homeTab = 'decks'/);
});
