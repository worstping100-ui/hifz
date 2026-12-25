'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');

function functionBlock(name, nextName) {
  const start = app.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  const end = nextName ? app.indexOf(`function ${nextName}(`, start + 1) : app.length;
  return app.slice(start, end > start ? end : app.length);
}

test('resume snapshot stores keys and progress, never card text or answers', () => {
  const save = functionBlock('saveStudyResume', 'clearStudyResume');
  assert.match(save, /localStorage\.setItem\(RESUME_KEY/);
  assert.match(save, /cards: keys/);
  assert.match(save, /index: at/);
  assert.doesNotMatch(save, /\.(q|a|why|choices|items|results)\b/);
});

test('opening a deck auto-resumes its saved session', () => {
  const start = app.indexOf("case 'open-deck':");
  const end = app.indexOf("case 'open-manage':", start);
  assert.ok(start >= 0 && end > start, 'open-deck case exists');
  const openDeck = app.slice(start, end);
  assert.match(openDeck, /const savedResume = loadStudyResume\(\);/);
  assert.match(openDeck, /savedResume\.deckId === deck\.id/);
  assert.match(openDeck, /await startStudy\(deck, null, savedResume\.scope, savedResume\)/);
});

test('startStudy restores saved queue order, position and progress', () => {
  const start = functionBlock('startStudy', 'prepareCard');
  assert.match(start, /if \(resume\) \{/);
  assert.match(start, /const queue = \[\];/);
  assert.match(start, /if \(i < savedIndex && card\) before \+= 1;/);
  assert.match(start, /cards: queue,/);
  assert.match(start, /index: before,/);
  assert.match(start, /saveStudyResume\(\);/);
  assert.match(start, /clearStudyResume\(\);\s*\n\s*toast\(t\('That saved session is no longer available'\)\);/);
});

test('study progress saves at boundaries and clears on sign out', () => {
  assert.match(functionBlock('advance', 'exitStudy'), /saveStudyResume\(\);/);
  assert.match(functionBlock('exitStudy', 'fmtStudyTime'), /saveStudyResume\(\);/);
  assert.match(functionBlock('pick', 'grade'), /saveStudyResume\(1\);/);
  assert.match(functionBlock('reveal', 'pick'), /saveStudyResume\(1\);/);
  assert.match(app, /async function signOut\(\)[\s\S]*?clearStudyResume\(\);/);
  assert.match(app, /async function lockLibrary\([\s\S]*?clearStudyResume\(\);/);
});

test('deck view offers resume saved session or start a new one', () => {
  const view = functionBlock('viewDeck', 'pickerHtml');
  assert.match(view, /const savedResume = loadStudyResume\(\);/);
  assert.match(view, /savedResume\.deckId === deck\.id/);
  assert.match(view, /data-action="resume-study"/);
  assert.match(view, /data-action="study"/);
  const resumeCase = app.slice(app.indexOf("case 'resume-study':"), app.indexOf("case 'study-section':"));
  assert.match(resumeCase, /const saved = loadStudyResume\(\);/);
  assert.match(resumeCase, /await startStudy\(deck, null, saved\.scope, saved\)/);
});

test('resume helpers save offset position and scope, and clear per deck', () => {
  const store = new Map();
  const context = {
    RESUME_KEY: 'flashcards.resume.v1',
    localStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key)
    },
    study: {
      deckId: 'deck-1', deckName: 'Deck', scope: 'due', section: 'Book 1',
      cards: [{ key: 'a', q: 'question', a: 'answer' }, { key: 'b', q: 'question 2', a: 'answer 2' }],
      index: 0, known: ['a'], missed: [], marks: { a: 'lit' }, reviews: [], streak: 1, bestStreak: 1
    },
    Number, Object, JSON, Array
  };
  vm.createContext(context);
  const clearEnd = app.indexOf('\n  let legacyDecks', app.indexOf('function clearStudyResume('));
  vm.runInContext(
    functionBlock('loadStudyResume', 'saveStudyResume') + '\n' +
      functionBlock('saveStudyResume', 'clearStudyResume') + '\n' +
      app.slice(app.indexOf('function clearStudyResume('), clearEnd) + '\n' +
      'this.api = { loadStudyResume, saveStudyResume, clearStudyResume };',
    context
  );
  context.api.saveStudyResume(1);
  const saved = context.api.loadStudyResume();
  assert.equal(saved.index, 1);
  assert.equal(saved.scope, 'due');
  assert.deepEqual(saved.cards, ['a', 'b']);
  assert.doesNotMatch(JSON.stringify(saved), /question|answer/);

  context.study = { deckId: 'deck-2', cards: [{ key: 'x' }], index: 0 };
  context.api.saveStudyResume();
  context.api.clearStudyResume('deck-1');
  assert.equal(context.api.loadStudyResume().deckId, 'deck-2');
  context.api.clearStudyResume('deck-2');
  assert.equal(context.api.loadStudyResume(), null);
});
