/*
 * Combine the per-paper solved files in exam-data/raw/<paper-id>.json into one
 * exam-data/<deckKey>.cjs file per deck, merging papers of the same year.
 *
 *   node exam-data/combine.cjs            all decks that have raw files
 *   node exam-data/combine.cjs chem bio   only those decks
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const RAW = path.join(ROOT, 'raw');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const ALL = ['chem', 'bio', 'eng', 'ar', 'lit', 'it', 'math', 'phy', 'mech', 'stat', 'hist'];
const keys = process.argv.slice(2).length ? process.argv.slice(2) : ALL;

const norm = (s) => String(s)
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[إأآا]/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ى/g, 'ي')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

fs.mkdirSync(RAW, { recursive: true });

for (const key of keys) {
  const papers = manifest.filter((m) => m.deckKey === key);
  if (!papers.length) continue;
  const byYear = new Map();
  let missing = 0;
  for (const paper of papers) {
    const file = path.join(RAW, paper.id + '.json');
    if (!fs.existsSync(file)) { missing += 1; continue; }
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const year = paper.year;
    if (!byYear.has(year)) byYear.set(year, { year, tf: [], mcq: [], seen: new Set() });
    const bucket = byYear.get(year);
    for (const item of data.tf || []) {
      if (!Array.isArray(item) || item.length !== 3) continue;
      const n = norm(item[0]);
      if (!n || bucket.seen.has(n)) continue;
      bucket.seen.add(n);
      bucket.tf.push(item);
    }
    for (const item of data.mcq || []) {
      if (!Array.isArray(item) || item.length !== 4) continue;
      const n = norm(item[0]);
      if (!n || bucket.seen.has(n)) continue;
      bucket.seen.add(n);
      bucket.mcq.push(item);
    }
  }
  const years = [...byYear.values()]
    .sort((a, b) => a.year.localeCompare(b.year))
    .map((b) => ({ year: b.year, tf: b.tf, mcq: b.mcq }));
  const out = path.join(ROOT, key + '.cjs');
  const header = '/*\n * Solved past final exams for the ' + key + ' deck.\n'
    + ' * One folder per exam year; tf = [statement, true?, why];\n'
    + ' * mcq = [question, choices, correctIndex, why].\n'
    + ' * Generated from exam-data/raw/*.json by exam-data/combine.cjs.\n */\n';
  fs.writeFileSync(out, header + 'module.exports = ' + JSON.stringify(years, null, 2) + ';\n', 'utf8');
  const t = years.reduce((a, y) => a + y.tf.length, 0);
  const m = years.reduce((a, y) => a + y.mcq.length, 0);
  console.log('wrote ' + key + '.cjs: ' + years.length + ' year(s), ' + t + ' tf, ' + m + ' mcq'
    + (missing ? ' (' + missing + ' paper(s) not authored yet)' : ''));
}
