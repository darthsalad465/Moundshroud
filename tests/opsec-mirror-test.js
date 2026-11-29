// The GitHub copy script (scripts/opsec-bible-mirror.js): it writes both sections, MIRROR.json with the official commits,
// and a README that credits the source and its CC0 dedication; the command line never pushes without a typed yes.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');

const sha = b => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(b) + '\0').update(b).digest('hex');

module.exports = async ok => {
  const M = require(path.join(__dirname, '..', 'scripts', 'opsec-bible-mirror.js'));
  const F = require(path.join(__dirname, '..', 'lib', 'opsec-fetch.js'));
  const src = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'opsec-bible-mirror.js'), 'utf8');
  const up = { 'Nowhere/OPSEC': { commit: 'c2c2', files: { 'a/index.md': '# A' } }, 'Nowhere/Productivity': { commit: 'b1b1', files: { 'f/index.md': '# F' } } };
  const srv = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url);
    for (const [repo, r] of Object.entries(up)) {
      const api = '/api/v1/repos/' + repo;
      if (u === api + '/branches/main') return s.end(JSON.stringify({ commit: { id: r.commit, timestamp: '2026-11-25T20:10:01+01:00' } }));
      if (u.startsWith(api + '/git/trees/')) return s.end(JSON.stringify({ tree: /page=1$/.test(u) ? Object.keys(r.files).map(p => ({ path: p, type: 'blob', sha: sha(r.files[p]), size: 3 })) : [], total_count: Object.keys(r.files).length }));
      if (u.startsWith('/' + repo + '/raw/commit/')) return s.end(r.files[u.split('/').slice(6).join('/')]);
    }
    s.writeHead(404); s.end();
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const get = (url, cap) => new Promise((res, rej) => http.get(url, r => { const p = []; r.on('data', d => p.push(d)); r.on('end', () => r.statusCode === 200 ? res(Buffer.concat(p)) : rej(new Error('HTTP ' + r.statusCode))); }).on('error', rej));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'opsecm-'));
  try {
    const sources = { opsec: F.forgejo({ base, repo: 'Nowhere/OPSEC', get }), productivity: F.forgejo({ base, repo: 'Nowhere/Productivity', get }) };
    const r = await M.mirror(tmp, { sources, now: () => '2026-11-28T12:00:00.000Z' });
    const mj = JSON.parse(fs.readFileSync(path.join(tmp, 'MIRROR.json'), 'utf8'));
    ok('opsec mirror: both sections and MIRROR.json are written', fs.existsSync(path.join(tmp, 'opsec', 'a', 'index.md')) && fs.existsSync(path.join(tmp, 'productivity', 'f', 'index.md')) && mj.sections.opsec.commit === 'c2c2' && mj.sections.productivity.commit === 'b1b1' && mj.mirrored === '2026-11-28T12:00:00.000Z' && r.sections.opsec.commit === 'c2c2', JSON.stringify(mj));
    const readme = fs.readFileSync(path.join(tmp, 'README.md'), 'utf8');
    ok('opsec mirror: README credits the source and CC0', /CC0/.test(readme) && /Nowhere/.test(readme) && readme.includes('gdatura24gtdy23lxd7ht3xzx6mi7mdlkabpvuefhrjn4t5jduviw5ad.onion'));
    ok('opsec mirror: never pushes without a yes', /Push to GitHub\? \(y\/N\)/.test(src) && /--no-push/.test(src) && !/--force/.test(src));
  } finally { srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
};
