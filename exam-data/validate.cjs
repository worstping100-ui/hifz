/*
 * Validate the per-subject exam data files.
 *
 *   node exam-data/validate.cjs            validate every file that exists
 *   node exam-data/validate.cjs chem bio   validate only those files
 *
 * Each file exam-data/<deckKey>.cjs exports:
 *   [ { year: '2010-2011', tf: [[q, true?, why]],
 *       mcq: [[q, [4 choices], correctIndex, why]],
 *       match: [[q, why, [[leftPhrase, rightPhrase], ...]]] } ]
 * Years may be written '2010-2011' or '2021/2022' (optionally prefixed).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ALL = ['chem', 'bio', 'eng', 'ar', 'lit', 'it', 'math', 'phy', 'mech', 'stat', 'hist'];
const keys = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const norm = (s) => String(s).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim().toLowerCase();

let errors = 0;
let total = 0;
for (const key of keys) {
  const file = path.join(__dirname, key + '.cjs');
  if (!fs.existsSync(file)) {
    console.log('--   ' + key + ': no file');
    continue;
  }
  let data;
  try {
    data = require(file);
  } catch (e) {
    console.log('FAIL ' + key + ': cannot require (' + e.message + ')');
    errors += 1;
    continue;
  }
  if (!Array.isArray(data) || data.length === 0) {
    console.log('FAIL ' + key + ': export must be a non-empty array');
    errors += 1;
    continue;
  }
  const seenYears = new Set();
  let tfCount = 0;
  let mcqCount = 0;
  let matchCount = 0;
  const problems = [];
  for (const exam of data) {
    if (!exam || typeof exam !== 'object') { problems.push('exam entry is not an object'); continue; }
    const yearNums = String(exam.year || '').match(/\d{4}/g);
    if (!yearNums || yearNums.length < 2) { problems.push('bad year ' + JSON.stringify(exam.year)); continue; }
    const [y1, y2] = yearNums.map(Number);
    if (y2 !== y1 + 1) problems.push(exam.year + ': years must be consecutive and ascending');
    if (seenYears.has(exam.year)) problems.push('duplicate year entry ' + exam.year);
    seenYears.add(exam.year);
    if (!Array.isArray(exam.tf)) problems.push(exam.year + ': tf must be an array');
    if (!Array.isArray(exam.mcq)) problems.push(exam.year + ': mcq must be an array');
    const stems = new Map();
    for (const item of exam.tf || []) {
      if (!Array.isArray(item) || item.length !== 3) { problems.push(exam.year + ': tf item must be [q, boolean, why]'); continue; }
      const [q, ans, why] = item;
      if (typeof q !== 'string' || !q.trim()) problems.push(exam.year + ': tf question empty');
      if (typeof ans !== 'boolean') problems.push(exam.year + ': tf answer must be boolean: ' + String(q).slice(0, 50));
      if (typeof why !== 'string' || !why.trim()) problems.push(exam.year + ': tf why empty: ' + String(q).slice(0, 50));
      const n = norm(q);
      if (stems.has(n)) problems.push(exam.year + ': duplicate stem: ' + String(q).slice(0, 60));
      stems.set(n, true);
      tfCount += 1;
    }
    for (const item of exam.mcq || []) {
      if (!Array.isArray(item) || item.length !== 4) { problems.push(exam.year + ': mcq item must be [q, choices, correct, why]'); continue; }
      const [q, choices, correct, why] = item;
      if (typeof q !== 'string' || !q.trim()) problems.push(exam.year + ': mcq question empty');
      if (!Array.isArray(choices) || choices.length !== 4) problems.push(exam.year + ': mcq needs exactly 4 choices: ' + String(q).slice(0, 50));
      else {
        if (choices.some((c) => typeof c !== 'string' || !c.trim())) problems.push(exam.year + ': mcq has an empty choice: ' + String(q).slice(0, 50));
        if (new Set(choices.map(norm)).size !== 4) problems.push(exam.year + ': mcq choices are not distinct: ' + String(q).slice(0, 50));
      }
      if (!Number.isInteger(correct) || correct < 0 || correct > 3) problems.push(exam.year + ': mcq correct index out of range: ' + String(q).slice(0, 50));
      if (typeof why !== 'string' || !why.trim()) problems.push(exam.year + ': mcq why empty: ' + String(q).slice(0, 50));
      const n = norm(q);
      if (stems.has(n)) problems.push(exam.year + ': duplicate stem: ' + String(q).slice(0, 60));
      stems.set(n, true);
      mcqCount += 1;
    }
    for (const item of exam.match || []) {
      if (!Array.isArray(item) || item.length !== 3) { problems.push(exam.year + ': match item must be [q, why, pairs]'); continue; }
      const [q, why, pairs] = item;
      if (typeof q !== 'string' || !q.trim()) problems.push(exam.year + ': match question empty');
      if (typeof why !== 'string' || !why.trim()) problems.push(exam.year + ': match why empty: ' + String(q).slice(0, 50));
      if (!Array.isArray(pairs) || pairs.length < 2 || pairs.length > 8) {
        problems.push(exam.year + ': match needs 2–8 pairs: ' + String(q).slice(0, 50));
      } else if (!pairs.every((p) => Array.isArray(p) && p.length === 2 &&
        typeof p[0] === 'string' && p[0].trim() && typeof p[1] === 'string' && p[1].trim())) {
        problems.push(exam.year + ': match has an empty phrase: ' + String(q).slice(0, 50));
      }
      const n = norm(q);
      if (stems.has(n)) problems.push(exam.year + ': duplicate stem: ' + String(q).slice(0, 60));
      stems.set(n, true);
      matchCount += 1;
    }
  }
  total += tfCount + mcqCount + matchCount;
  if (problems.length) {
    errors += problems.length;
    console.log('FAIL ' + key + ': ' + problems.length + ' problem(s)');
    for (const p of problems) console.log('     - ' + p);
  } else {
    console.log('ok   ' + key + ': ' + data.length + ' year(s), ' + tfCount + ' tf, ' + mcqCount + ' mcq, ' + matchCount + ' match');
  }
}
console.log('\ntotal cards in data files: ' + total);
if (errors) {
  console.log(errors + ' problem(s) found');
  process.exitCode = 1;
} else {
  console.log('ALL DATA FILES VALID');
}
