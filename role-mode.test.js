'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
const html = read('app.html');
const app = read('app.js');

test('role defaults to student and lives in saved preferences', () => {
  assert.match(app, /role: 'student'/);
  assert.match(app, /const isTeacher = \(\) => state\.prefs\.role === 'teacher'/);
  assert.match(app, /const canEdit = \(deck\) => !!\(deck && isOwner\(deck\) && isTeacher\(\)\)/);
});

test('account tab exposes a student/teacher toggle', () => {
  const menu = html.match(/<div id="account-dropdown"[\s\S]*?<\/div>\s*<\/div>/)?.[0] || '';
  assert.match(menu, /data-action="toggle-role"/);
  const dialog = html.match(/<dialog id="account-dialog"[\s\S]*?<\/dialog>/)?.[0] || '';
  assert.match(dialog, /data-action="toggle-role"/);
  assert.match(dialog, /id="account-role"/);
  assert.match(app, /case 'toggle-role':/);
});

test('students do not see add or manage controls', () => {
  assert.match(app, /mode === 'user' && isTeacher\(\) \? `<button class="group-link" type="button" data-action="new-deck">/);
  assert.match(app, /if \(!isTeacher\(\)\) \{ toast\(t\('Student mode/);
  assert.match(app, /const editable = canEdit\(deck\);/);
  assert.match(app, /if \(editable\) \{[\s\S]*?open-manage/);
});
