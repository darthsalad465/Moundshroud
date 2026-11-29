// Copies Leif's Fianchetto app (github.com/Sneak3/Fianchetto) from a local clone into fianchetto/, leaving out his developer tools and personal folders.
//   node scripts/sync-fianchetto.js <clone-dir>
// Writes fianchetto/SOURCE.txt (repo, commit, date). Files listed in fianchetto/PATCHES.md carry Moundshroud changes: when the
// clone's copy of one of them differs from the copy this script last saw (kept in fianchetto/.upstream/), it is NOT overwritten
// and is reported, so the patch can be reapplied by hand. Everything else is replaced by the clone's version.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const SKIP = new Set(['tools', 'docs', '.git', '.claude', 'books', 'data', 'engines', 'node_modules', 'START-Fianchetto.bat', 'CLAUDE.md', 'TODO.md']);
const root = path.join(__dirname, '..'), dst = path.join(root, 'fianchetto'), up = path.join(dst, '.upstream');

function patched() {
  const t = (() => { try { return fs.readFileSync(path.join(dst, 'PATCHES.md'), 'utf8'); } catch (e) { return ''; } })();
  return [...new Set([...t.matchAll(/^- `([^`]+)`/gm)].map(m => m[1]))];
}
function copyTree(src, to, rel, keep, report) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (!rel && SKIP.has(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(to, e.name), r = (rel ? rel + '/' : '') + e.name;
    if (e.isDirectory()) { copyTree(s, d, r, keep, report); continue; }
    if (keep.includes(r) && fs.existsSync(d)) {
      const was = path.join(up, r), now = fs.readFileSync(s);
      if (fs.existsSync(was) && !now.equals(fs.readFileSync(was))) report.push(r);   // no saved original yet: this clone's copy becomes it (below)
      continue;   // our patched copy stays
    }
    fs.copyFileSync(s, d);
  }
}

function main(clone) {
  if (!clone || !fs.existsSync(path.join(clone, 'server.js'))) { console.log('Give the folder of a Fianchetto clone (it must hold server.js).'); process.exit(2); }
  const keep = patched(), report = [];
  copyTree(clone, dst, '', keep, report);
  for (const r of keep) { const s = path.join(clone, r); if (!fs.existsSync(s)) continue; const w = path.join(up, r); fs.mkdirSync(path.dirname(w), { recursive: true }); if (!report.includes(r)) fs.copyFileSync(s, w); }
  let commit = 'unknown', date = '';
  try { commit = cp.execFileSync('git', ['-C', clone, 'log', '-1', '--format=%H'], { encoding: 'utf8' }).trim(); date = cp.execFileSync('git', ['-C', clone, 'log', '-1', '--format=%cd', '--date=short'], { encoding: 'utf8' }).trim(); } catch (e) { }
  fs.writeFileSync(path.join(dst, 'SOURCE.txt'),
    'Fianchetto, the standalone chess app by Leif (GitHub: Sneak3), used in Moundshroud with his permission.\n' +
    'Repository: https://github.com/Sneak3/Fianchetto\nCommit: ' + commit + ' (' + date + ')\nCopied: ' + new Date().toISOString().slice(0, 10) + '\n' +
    'Left out: ' + [...SKIP].join(', ') + '\nMoundshroud changes: see PATCHES.md. Re-sync: node scripts/sync-fianchetto.js <clone-dir>\n');
  console.log('Copied Fianchetto ' + commit.slice(0, 7) + ' into fianchetto/.');
  if (report.length) { console.log('These patched files changed upstream; reapply the patch by hand:'); report.forEach(r => console.log('  ' + r)); }
}
if (require.main === module) main(process.argv[2]);
module.exports = { main, SKIP };
