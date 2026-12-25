'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
const html = read('app.html');
const app = read('app.js');
const css = read('styles.css');
const landing = read('index.html');

test('real app has a top-left account dropdown with settings and landing link', () => {
  assert.match(html, /id="account-menu" class="account-menu"/);
  assert.match(html, /id="account-btn"[^>]*data-action="account-menu"/);
  assert.match(html, /id="account-dropdown"[^>]*role="menu"/);
  const menu = html.match(/<div id="account-dropdown"[\s\S]*?<\/div>\s*<\/div>/)?.[0] || '';
  assert.match(menu, /data-action="settings"/);
  assert.match(menu, /href="index\.html"/);
  assert.match(app, /function toggleAccountMenu\(/);
  assert.match(app, /case 'account-menu':/);
  assert.match(css, /\.account-dropdown/);
});

test('real app renders the home deck list with live study actions', () => {
  assert.match(html, /id="due-btn"[^>]*data-action="study-all-due"/);
  assert.match(app, /function viewDecksHome\(/);
  assert.match(app, /class="apple-deck-row deck-row"/);
  assert.match(app, /data-action="study-all-due"/);
  assert.doesNotMatch(app, /layoutDeckStack/);
  assert.match(css, /\.deck-row/);
});

test('real deck and study views keep the preview sheet motion', () => {
  assert.match(css, /\.sheet-view/);
  assert.match(css, /@keyframes dealDown/);
  assert.match(app, /case 'back-to-decks':/);
  assert.match(app, /case 'cycle-theme':/);
});

test('dark themes always show stars and light theme always shows fog', () => {
  assert.match(css, /\[data-theme="light"\]\s*\{[^}]*--sky-op:\s*0\s*;/);
  assert.match(css, /\[data-theme="midnight"\]\s*\{[^}]*--sky-op:\s*1\s*;/);
  assert.match(css, /html\[data-theme="light"\] \.clouds\{opacity:1\}/);
  assert.match(css, /html\[data-theme="gold"\] \.clouds,\s*html\[data-theme="midnight"\] \.clouds\{opacity:0\}/);
});

test('standalone landing loads the shared sans stack and enters the real app', () => {
  assert.match(landing, /fonts\.googleapis\.com\/css2\?family=IBM\+Plex\+Sans\+Arabic:wght@400;600;700&amp;family=Inter:wght@400;600;700&amp;display=swap/);
  assert.match(landing, /--body:-apple-system,BlinkMacSystemFont,"Inter","IBM Plex Sans Arabic","Segoe UI",sans-serif/);
  assert.match(landing, /font-family:\s*"Amiri"/);
  assert.match(landing, /\.logo\{font-family:var\(--logo-font\)/);
  assert.match(landing, /href="app\.html\?enter=1"/);
});
