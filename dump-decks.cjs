'use strict';
const fs = require('fs');
const db = JSON.parse(fs.readFileSync('data/db.json', 'utf8'));
console.log('users:');
for (const u of db.users) console.log(u.id, u.email);
console.log('decks:');
for (const d of db.decks) console.log(d.id, d.ownerId, d.title, (d.cards || []).length, JSON.stringify(d.sections || []));
