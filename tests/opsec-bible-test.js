// OPSEC Bible server side (lib/opsec-bible.js): check, update, the newer source winning per section, GitHub only without
// Tor Browser, the internet switch, one job at a time, the post list and search, the auto-download toggle and the server
// routes. A local server stands in for the official Forgejo and the GitHub copy (MOUNDSHROUD_OPSEC_TEST).
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');

const sha = b => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(b) + '\0').update(b).digest('hex');

module.exports = async ok => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'opsecb-'));
  const env = { data: process.env.MOUNDSHROUD_DATA, test: process.env.MOUNDSHROUD_OPSEC_TEST, notor: process.env.MOUNDSHROUD_OPSEC_TEST_NOTOR };
  /* two upstream versions: official OPSEC c2 is newer than the GitHub copy's c1; Productivity is the same on both */
  const up = {
    official: { opsec: { commit: 'c2c2', time: '2026-11-25T20:00:00Z', files: { 'tor/index.md': '---\ntags:\n  - Tor\n---\n# Tor explained\n\nHow tor works.', 'simplex/index.md': '# SimpleX chats\n\nPrivate chats.', 'tor/0.png': 'img' } },
      productivity: { commit: 'b1b1', time: '2026-11-01T00:00:00Z', files: { 'focus/index.md': '# Focus\n\nOne thing.' } } },
    github: { opsec: { commit: 'c1c1', time: '2026-11-20T00:00:00Z', files: { 'tor/index.md': '# Tor old\n\nOld text.' } } }
  };
  up.github.productivity = up.official.productivity;
  const REPO = { opsec: 'Nowhere/OPSEC', productivity: 'Nowhere/Productivity' };
  const treeOf = files => Object.keys(files).map(p => ({ path: p, type: 'blob', sha: sha(files[p]), size: Buffer.byteLength(files[p]) }));
  let slow = 0;
  const srv = http.createServer(async (q, s) => {
    const u = decodeURIComponent(q.url), send = b => { s.writeHead(200); s.end(b); };
    if (slow) await new Promise(r => setTimeout(r, slow));
    for (const sec of Object.keys(REPO)) {
      const o = up.official[sec], g = up.github[sec], api = '/api/v1/repos/' + REPO[sec];
      if (u === api + '/branches/main') return send(JSON.stringify({ commit: { id: o.commit, timestamp: o.time } }));
      if (u.startsWith(api + '/git/trees/')) return send(JSON.stringify({ tree: /page=1$/.test(u) ? treeOf(o.files) : [], total_count: Object.keys(o.files).length }));
      if (u.startsWith('/' + REPO[sec] + '/raw/commit/')) { const p = u.split('/').slice(6).join('/'); return o.files[p] != null ? send(o.files[p]) : (s.writeHead(404), s.end()); }
      if (u.startsWith('/raw/test/opsec-bible/main/' + sec + '/')) { const p = u.slice(('/raw/test/opsec-bible/main/' + sec + '/').length); return g.files[p] != null ? send(g.files[p]) : (s.writeHead(404), s.end()); }
    }
    if (u === '/raw/test/opsec-bible/main/MIRROR.json') return send(JSON.stringify({ sections: { opsec: { commit: up.github.opsec.commit, time: up.github.opsec.time }, productivity: { commit: up.github.productivity.commit, time: up.github.productivity.time } } }));
    if (u === '/api/repos/test/opsec-bible/git/trees/main?recursive=1') {
      const t = []; for (const sec of Object.keys(REPO)) t.push(...treeOf(up.github[sec].files).map(x => Object.assign(x, { path: sec + '/' + x.path })));
      return send(JSON.stringify({ tree: t, truncated: false }));
    }
    s.writeHead(404); s.end();
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  process.env.MOUNDSHROUD_DATA = tmp;
  process.env.MOUNDSHROUD_OPSEC_TEST = 'http://127.0.0.1:' + srv.address().port;
  delete process.env.MOUNDSHROUD_OPSEC_TEST_NOTOR;
  const S = require(path.join(__dirname, '..', 'lib', 'opsec-bible.js'));
  try {
    ok('opsec bible: not installed at first', !S.status().installed);
    const c = await S.check({ auto: false });
    ok('opsec bible: check finds a version without downloading', c.available && !c.installed && !fs.existsSync(path.join(tmp, 'opsec-bible', 'opsec')), JSON.stringify(c));
    const u = await S.update();
    ok('opsec bible: update installs both sections', u.installed && u.sections.opsec.commit === 'c2c2' && u.sections.productivity.commit === 'b1b1' && !u.available, JSON.stringify(u));
    ok('opsec bible: the newer source wins per section, GitHub on a tie', u.sections.opsec.source === 'official' && u.sections.productivity.source === 'github');
    ok('opsec bible: index and search list posts', S.index().length === 3 && S.search('tor')[0].path === 'tor/index.md' && S.search('simplex').length === 1, JSON.stringify(S.index()));
    const post = S.post('opsec', 'tor/index.md');
    ok('opsec bible: a post comes back rendered', post && /Tor explained/.test(post.html) && post.meta.tags[0] === 'Tor');
    {   /* server.js routes with the path only (url = pathname); the query comes from req.url */
      let code = 0, body = null; const res = {}, json = (r, c, b) => { code = c; body = b; };
      await S.handle('/api/opsec-bible/post', { method: 'GET', url: '/api/opsec-bible/post?s=opsec&p=tor%2Findex.md' }, res, json);
      const c1 = code, b1 = body;
      await S.handle('/api/opsec-bible/search', { method: 'GET', url: '/api/opsec-bible/search?q=simplex' }, res, json);
      ok('opsec bible: the post and search routes read the query from the request', c1 === 200 && /Tor explained/.test(b1.html) && body.posts.length === 1, JSON.stringify([c1, body]));
    }
    ok('opsec bible: a post outside the copy is refused', S.post('opsec', '../state.json') === null && S.post('hacking', 'x/index.md') === null);

    /* GitHub gets a newer OPSEC than the copy; without Tor Browser only GitHub is asked */
    up.github.opsec = { commit: 'c3c3', time: '2026-11-27T00:00:00Z', files: { 'tor/index.md': '# Tor newest\n\nNew.' } };
    process.env.MOUNDSHROUD_OPSEC_TEST_NOTOR = '1';
    const n = await S.update();
    ok('opsec bible: without Tor Browser it uses GitHub only, no error', n.sections.opsec.source === 'github' && n.sections.opsec.commit === 'c3c3' && !n.error && n.tor === false, JSON.stringify(n));
    delete process.env.MOUNDSHROUD_OPSEC_TEST_NOTOR;

    up.github.opsec = { commit: 'c4c4', time: '2026-11-28T00:00:00Z', files: { 'tor/index.md': '# Tor 4\n\nFour.' } };
    slow = 150;
    const [a, b] = await Promise.all([S.update(), S.update()]);
    slow = 0;
    ok('opsec bible: two updates at once run one job', /Already/.test(b.error || '') && a.sections.opsec.commit === 'c4c4', JSON.stringify([a.error, b.error]));

    ok('opsec bible: the auto toggle is saved', S.setAuto(true) === true && S.status().auto === true && JSON.parse(fs.readFileSync(path.join(tmp, 'opsec-bible', 'state.json'), 'utf8')).auto === true);
    S.setAuto(false);

    const saved = process.env.MOUNDSHROUD_OPSEC_TEST; delete process.env.MOUNDSHROUD_OPSEC_TEST;
    const online = S._deps.online; S._deps.online = () => false;
    const off = await S.check({ auto: false });
    S._deps.online = online; process.env.MOUNDSHROUD_OPSEC_TEST = saved;
    ok('opsec bible: internet off means no network', /Internet access is switched off/.test(off.error || ''), off.error);

    ok('opsec bible: status says which sources this PC has', S.status().sources === true);
    ok('opsec bible: only pictures and videos are served from the copy', S.servable('opsec/tor/0.png') && S.servable('opsec/a/7.webm') && !S.servable('opsec/a/page.html') && !S.servable('opsec/a/x.svg') && !S.servable('state.json') && !S.servable('STATE.JSON') && !S.servable('opsec\\..\\state.json'));
    const srvSrc = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
    ok('opsec bible: the file route asks servable() first', /opsec-bible'\)\.servable\(rel\)/.test(srvSrc));
    ok('opsec bible: server routes are wired', /url\.startsWith\('\/api\/opsec-bible\/'\)/.test(srvSrc) && /url\.startsWith\('\/opsec-bible\/'\)/.test(srvSrc) && /opsec-bible'\)\.stop\(\)/.test(srvSrc) && /opsec-bible'\)\.startTimer\(\)/.test(srvSrc));
  } finally {
    try { S.stop(); } catch (e) { }
    srv.close();
    for (const [k, v] of [['MOUNDSHROUD_DATA', env.data], ['MOUNDSHROUD_OPSEC_TEST', env.test], ['MOUNDSHROUD_OPSEC_TEST_NOTOR', env.notor]]) { if (v == null) delete process.env[k]; else process.env[k] = v; }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
};
