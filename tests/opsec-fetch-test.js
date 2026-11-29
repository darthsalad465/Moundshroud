// OPSEC Bible download (lib/opsec-fetch.js): git blob SHAs, a first download, an update that fetches only changed files
// and drops deleted ones, a wrong or broken download that keeps the old copy, repair after a crash mid-swap, the 2 GB
// free-space floor, the GitHub copy reading the same files, and file paths that try to leave the folder.
// A local server stands in for the official Forgejo and for the GitHub copy.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');

const sha = b => crypto.createHash('sha1').update('blob ' + b.length + '\0').update(b).digest('hex');
const errOf = async f => { try { await f(); return ''; } catch (e) { return e.message || String(e); } };

module.exports = async ok => {
  const F = require(path.join(__dirname, '..', 'lib', 'opsec-fetch.js'));
  ok('opsec fetch: git blob SHA matches git', F.blobSha(Buffer.from('hello\n')) === 'ce013625030ba8dba906f756967f9e9ca394464a');

  /* the upstream content, changed by the test between syncs */
  let files = { 'a/index.md': 'v1', 'b/index.md': 'bee', 'c/x.png': 'png' }, commit = 'c1aa', lie = null, drop = null, extra = null;
  const served = [];
  const tree = () => Object.keys(files).map(p => ({ path: p, type: 'blob', sha: sha(Buffer.from(files[p])), size: files[p].length }))
    .concat([{ path: 'a', type: 'tree', sha: 'x' }]).concat(extra ? [extra] : []);
  const srv = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url); served.push(u);
    const send = (body, type) => { s.writeHead(200, { 'Content-Type': type || 'application/octet-stream' }); s.end(body); };
    if (u === '/api/v1/repos/Nowhere/OPSEC/branches/main') return send(JSON.stringify({ commit: { id: commit, timestamp: '2026-11-25T20:10:01+01:00' } }));
    let m;
    if ((m = /^\/api\/v1\/repos\/Nowhere\/OPSEC\/git\/trees\/([^?]+)\?recursive=true&per_page=1000&page=(\d+)$/.exec(u))) {
      const t = tree(); return send(JSON.stringify({ tree: m[2] === '1' ? t : [], total_count: t.length, truncated: false }));
    }
    if ((m = /^\/Nowhere\/OPSEC\/raw\/commit\/[^/]+\/(.+)$/.exec(u))) {
      if (drop === m[1]) { s.writeHead(200, { 'Content-Length': 1000 }); s.write('par'); return setTimeout(() => s.destroy(), 30); }
      if (!(m[1] in files)) { s.writeHead(404); return s.end(); }
      return send(lie === m[1] ? 'wrong bytes' : files[m[1]]);
    }
    /* the GitHub copy: MIRROR.json and files under opsec/, and the tree API */
    if (u === '/raw/me/opsec-bible/main/MIRROR.json') return send(JSON.stringify({ sections: { opsec: { commit, time: '2026-11-25T19:10:01Z' } }, mirrored: '2026-11-26' }));
    if ((m = /^\/raw\/me\/opsec-bible\/main\/opsec\/(.+)$/.exec(u))) return files[m[1]] != null ? send(files[m[1]]) : (s.writeHead(404), s.end());
    if (u === '/api/repos/me/opsec-bible/git/trees/main?recursive=1') return send(JSON.stringify({ tree: tree().map(x => Object.assign({}, x, { path: 'opsec/' + x.path })).concat([{ path: 'MIRROR.json', type: 'blob', sha: 'z', size: 9 }]), truncated: false }));
    s.writeHead(404); s.end();
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const get = (url, cap) => new Promise((res, rej) => {
    http.get(url, r => {
      if (r.statusCode !== 200) { r.resume(); return rej(Object.assign(new Error('HTTP ' + r.statusCode), { code: r.statusCode })); }
      const parts = []; let n = 0;
      r.on('data', d => { n += d.length; if (cap && n > cap) { r.destroy(); rej(new Error('too big')); } else parts.push(d); });
      r.on('end', () => r.complete ? res(Buffer.concat(parts)) : rej(new Error('the download broke off')));
      r.on('error', rej); r.on('aborted', () => rej(new Error('the download broke off')));
    }).on('error', rej);
  });

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'opsecf-')), dir = path.join(tmp, 'opsec');
  const src = F.forgejo({ base, repo: 'Nowhere/OPSEC', get }), free = () => 1e12;
  try {
    const r1 = await F.sync(dir, src, { free });
    ok('opsec fetch: first download lands every file', r1.changed === 3 && fs.readFileSync(path.join(dir, 'a/index.md'), 'utf8') === 'v1' && r1.head.commit === 'c1aa', JSON.stringify(r1));

    const inoBefore = fs.statSync(path.join(dir, 'c/x.png')).ino;
    files = { 'a/index.md': 'v2', 'c/x.png': 'png' }; commit = 'c2aa'; served.length = 0;
    const r2 = await F.sync(dir, src, { free });
    ok('opsec fetch: an update downloads only the changed file', r2.changed === 1 && served.filter(u => u.includes('/raw/')).length === 1, JSON.stringify(r2) + ' ' + served.join(' '));
    ok('opsec fetch: a post deleted upstream is gone', r2.removed === 1 && !fs.existsSync(path.join(dir, 'b/index.md')));
    ok('opsec fetch: an unchanged file is kept as the same file (hard link, no download)', fs.statSync(path.join(dir, 'c/x.png')).ino === inoBefore);

    files = { 'a/index.md': 'v3', 'c/x.png': 'png' }; commit = 'c3aa'; lie = 'a/index.md';
    const e3 = await errOf(() => F.sync(dir, src, { free }));
    ok('opsec fetch: a wrong file aborts and keeps the old copy', /did not match/.test(e3) && fs.readFileSync(path.join(dir, 'a/index.md'), 'utf8') === 'v2' && !fs.existsSync(dir + '.new'), e3);
    lie = null; drop = 'a/index.md';
    const e4 = await errOf(() => F.sync(dir, src, { free }));
    ok('opsec fetch: a dropped download keeps the old copy', !!e4 && fs.readFileSync(path.join(dir, 'a/index.md'), 'utf8') === 'v2' && !fs.existsSync(dir + '.new'), e4);
    drop = null;

    fs.renameSync(dir, dir + '.old'); fs.mkdirSync(dir + '.new');
    F.repair(dir);
    ok('opsec fetch: repair puts the old copy back after a crash', fs.existsSync(path.join(dir, 'a/index.md')) && !fs.existsSync(dir + '.old') && !fs.existsSync(dir + '.new'));

    const e5 = await errOf(() => F.sync(dir, src, { free: () => 1e9 }));
    ok('opsec fetch: stops when under 2 GB would be left', /2 GB/.test(e5) && fs.readFileSync(path.join(dir, 'a/index.md'), 'utf8') === 'v2', e5);

    const r6 = await F.sync(dir, src, { free });
    const gh = F.github({ repo: 'me/opsec-bible', prefix: 'opsec', get, raw: base + '/raw', api: base + '/api' });
    const gh1 = await gh.head();
    const r7 = await F.sync(dir, gh, { free });
    ok('opsec fetch: the GitHub copy reads the same files', r6.changed === 1 && r7.changed === 0 && r7.removed === 0 && gh1.commit === 'c3aa' && /2026-11-25/.test(gh1.time), JSON.stringify([r6, r7, gh1]));

    extra = { path: 'a/../../evil.txt', type: 'blob', sha: sha(Buffer.from('x')), size: 1 };
    const e8 = await errOf(() => F.sync(dir, src, { free }));
    ok('opsec fetch: paths outside the section are refused', /refused/.test(e8) && !fs.existsSync(path.join(tmp, 'evil.txt')), e8);
    extra = null;

    /* review 2026-11-28: failures in the middle of a download or a swap */
    const mem = (files, failOn, delay) => ({
      head: async () => ({ commit: 'abcd', time: '2026-11-28T00:00:00Z', ref: 'abcd' }),
      tree: async () => Object.keys(files).map(p => ({ path: p, type: 'blob', sha: sha(Buffer.from(files[p])), size: files[p].length })),
      file: (ref, p) => p === failOn ? Promise.reject(new Error('gone')) : new Promise(r => setTimeout(() => r(Buffer.from(files[p])), delay || 0))
    });
    const many = {}; for (let i = 0; i < 12; i++) many['f' + i + '/index.md'] = 'post ' + i;
    const dir2 = path.join(tmp, 'two');
    const e9 = await errOf(() => F.sync(dir2, mem(many, 'f0/index.md', 80), { free }));
    await new Promise(r => setTimeout(r, 500));
    ok('opsec fetch: after a failed file the other downloads stop and leave nothing behind', /gone/.test(e9) && !fs.existsSync(dir2 + '.new'), e9);

    await F.sync(dir2, mem({ 'a/index.md': 'old' }), { free });
    let tries = 0;
    const failSecond = (a, b) => { if (a === dir2 + '.new') { tries++; const e = new Error('EPERM: operation not permitted'); e.code = 'EPERM'; throw e; } fs.renameSync(a, b); };
    const e10 = await errOf(() => F.sync(dir2, mem({ 'a/index.md': 'new' }), { free, rename: failSecond }));
    ok('opsec fetch: a swap that Windows blocks is retried, then the old copy is put back', !!e10 && tries >= 3 && fs.readFileSync(path.join(dir2, 'a/index.md'), 'utf8') === 'old' && !fs.existsSync(dir2 + '.old') && !fs.existsSync(dir2 + '.new'), e10 + ' tries=' + tries);
    let flaky = 0;
    const flakyOnce = (a, b) => { if (b === dir2 && flaky++ < 2) { const e = new Error('EBUSY'); e.code = 'EBUSY'; throw e; } fs.renameSync(a, b); };
    const r11 = await F.sync(dir2, mem({ 'a/index.md': 'new' }), { free, rename: flakyOnce, rm: p => { if (p === dir2 + '.old') throw new Error('locked'); fs.rmSync(p, { recursive: true, force: true }); } });
    ok('opsec fetch: a busy rename succeeds on retry, and a locked old folder does not fail the update', r11.changed === 1 && fs.readFileSync(path.join(dir2, 'a/index.md'), 'utf8') === 'new');
    F.repair(dir2);
    ok('opsec fetch: a leftover old folder is cleared on the next repair', !fs.existsSync(dir2 + '.old') && fs.existsSync(path.join(dir2, 'a/index.md')));
  } finally { srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
};
