// Downloads public-domain books from Project Gutenberg into books\ (the same thing the Get books window in the Library does).
//   node get-books.js              -> Capablanca's "Chess Fundamentals" (Gutenberg number 33870)
//   node get-books.js 33870 1234   -> any Gutenberg numbers you give (find the number in the book's page address: gutenberg.org/ebooks/<number>)
// Needs internet. Safe to run again.
'use strict';
const { download } = require('./lib/getbooks');
const ids = process.argv.slice(2).filter(x => /^\d+$/.test(x)); if (!ids.length) ids.push('33870');
(async () => {
  for (const n of ids) { try { const r = await download({ num: n }, console.log); console.log(r.id + ': saved "' + r.title + '"' + (r.author ? ' by ' + r.author : '') + ' (' + r.images + ' images)'); } catch (e) { console.log('pg-' + n + ': ' + e.message); } }
  console.log('Done. In ChessApp open Library and press Rescan. You can edit books\\index.json to set level and topic.');
})();
