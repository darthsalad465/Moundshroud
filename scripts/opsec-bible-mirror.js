// Refreshes the GitHub copy of the OPSEC Bible that every Moundshroud reads over the normal internet.
//   node scripts/opsec-bible-mirror.js <folder of your GitHub repository clone> [--no-push]
// It starts Tor Browser's tor.exe hidden, downloads the OPSEC and Productivity sections from the official Forgejo (only
// changed files, each checked against its git fingerprint), writes MIRROR.json (the official commit of each section, which
// the app compares) and a README, commits, and asks "Push to GitHub? (y/N)" before pushing. The Hacking section is left out.
// Put the repository's name in update.json as "opsecBible": "owner/name" so the app reads it.
const fs = require('fs'), path = require('path'), cp = require('child_process'), readline = require('readline');
const F = require('../lib/opsec-fetch'), T = require('../lib/opsec-tor');

const ROOT = path.join(__dirname, '..');
const ONION = 'http://gdatura24gtdy23lxd7ht3xzx6mi7mdlkabpvuefhrjn4t5jduviw5ad.onion';
const REPOS = { opsec: 'Nowhere/OPSEC', productivity: 'Nowhere/Productivity' };

const README = mj => '# The OPSEC Bible (copy)\n\n' +
  'A copy of the OPSEC and Productivity sections of **The OPSEC Bible** by the Nowhere community, kept so that\n' +
  'Moundshroud can download it over the normal internet. Nothing is changed: every file is\n' +
  'byte for byte the official one.\n\n' +
  '- Official source (onion, through Tor): ' + ONION + '/Nowhere/The-OPSEC-Bible\n' +
  '- Sections: ' + Object.entries(mj.sections).map(([k, v]) => k + ' at ' + v.commit.slice(0, 10) + ' (' + v.time.slice(0, 10) + ')').join(', ') + '\n' +
  '- Copied: ' + mj.mirrored.slice(0, 10) + '\n\n' +
  'The OPSEC Bible is dedicated to the public domain under Creative Commons Zero (CC0 1.0):\n' +
  'https://creativecommons.org/publicdomain/zero/1.0/\n';

/* bring <folder>/<section> up to date from each source, then write MIRROR.json and README.md */
async function mirror(folder, { sources, now = () => new Date().toISOString(), log = () => { } }) {
  const sections = {};
  for (const [sec, src] of Object.entries(sources)) {
    log('Copying ' + sec + '...');
    const r = await F.sync(path.join(folder, sec), src, { onProgress: p => log('  ' + sec + ': ' + p.done + ' / ' + p.total) });
    sections[sec] = { commit: r.head.commit, time: r.head.time };
    log('  ' + sec + ': ' + r.changed + ' changed, ' + r.removed + ' removed');
  }
  const mj = { sections, mirrored: now() };
  fs.writeFileSync(path.join(folder, 'MIRROR.json'), JSON.stringify(mj, null, 1) + '\n');
  fs.writeFileSync(path.join(folder, 'README.md'), README(mj));
  return mj;
}

const ask = q => new Promise(res => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, a => { rl.close(); res(String(a).trim().toLowerCase()); }); });
const git = (folder, args) => cp.execFileSync('git', args, { cwd: folder, stdio: ['ignore', 'pipe', 'pipe'] }).toString();

async function main() {
  const args = process.argv.slice(2), folder = args.find(a => !a.startsWith('--')), noPush = args.includes('--no-push');
  if (!folder || !fs.existsSync(path.join(folder, '.git'))) { console.log('Usage: node scripts/opsec-bible-mirror.js <folder of your GitHub repository clone> [--no-push]'); process.exit(1); }
  const exe = T.torExe(ROOT);
  if (!exe) { console.log('Tor Browser is not installed (Moundshroud: Prepare > Stock up).'); process.exit(1); }
  console.log('Starting Tor...');
  const tor = await T.startTor({ exe, dataDir: path.join(ROOT, 'data', 'tor-opsec-mirror') });
  try {
    const get = (url, cap) => T.socksGet(tor.port, url, cap);
    const sources = {}; for (const [k, r] of Object.entries(REPOS)) sources[k] = F.forgejo({ base: ONION, repo: r, get });
    const mj = await mirror(path.resolve(folder), { sources, log: m => console.log(m) });
    git(folder, ['add', '-A']);
    if (!git(folder, ['status', '--porcelain']).trim()) { console.log('Nothing changed since the last copy.'); return; }
    git(folder, ['commit', '-m', 'OPSEC Bible: opsec ' + mj.sections.opsec.commit.slice(0, 7) + ', productivity ' + mj.sections.productivity.commit.slice(0, 7)]);
    console.log('Committed.');
    if (noPush) return console.log('Not pushed (--no-push).');
    if ((await ask('Push to GitHub? (y/N) ')) === 'y') { console.log(git(folder, ['push']) || 'Pushed.'); } else console.log('Not pushed. Run git push in that folder when you are ready.');
  } finally { tor.stop(); }
}

module.exports = { mirror };
if (require.main === module) main().catch(e => { console.error('Stopped: ' + e.message); process.exit(1); });
