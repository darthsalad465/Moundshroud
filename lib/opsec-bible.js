// The OPSEC Bible in the Library: its copy in the data folder, the update check, the download, the post list, search and
// the API routes. The OPSEC Bible (Nowhere community, public domain, CC0) has two sources:
//   - the user's GitHub copy (update.json "opsecBible": "owner/name"), read over the normal internet, and
//   - the official Forgejo, an onion service, read through a hidden Tor when Tor Browser is installed.
// For each section (opsec, productivity) the source with the newer commit wins; on a tie the GitHub copy wins (faster).
// The network is used only when internet access is switched on (Settings › AI & power). The daily check runs at most once
// a day; with the "download updates by themselves" toggle on (state.auto) it downloads instead of only asking.
const fs = require('fs'), path = require('path'), https = require('https'), http = require('http');
const R = require('./opsec-render'), F = require('./opsec-fetch'), T = require('./opsec-tor');

const ROOT = path.join(__dirname, '..'), DAY = 24 * 3600e3;
const SECTIONS = { opsec: 'Nowhere/OPSEC', productivity: 'Nowhere/Productivity' };
const ONION = 'http://gdatura24gtdy23lxd7ht3xzx6mi7mdlkabpvuefhrjn4t5jduviw5ad.onion';
const DATA = () => process.env.MOUNDSHROUD_DATA ? path.resolve(process.env.MOUNDSHROUD_DATA) : path.join(ROOT, 'data');
const BASE = () => path.join(DATA(), 'opsec-bible');
const STATE = () => path.join(BASE(), 'state.json');
const TEST = () => { const t = process.env.MOUNDSHROUD_OPSEC_TEST; return t && /^http:\/\/127\.0\.0\.1:\d+$/.test(t) ? t : ''; };
const _deps = { online: () => require('./net').on() };

let state = null, busy = null, progress = null, job = null, timer = null, cache = null;
const load = () => { if (!state) { try { state = JSON.parse(fs.readFileSync(STATE(), 'utf8')); } catch (e) { state = {}; } state.sections = state.sections || {}; } return state; };
const save = () => { try { fs.mkdirSync(BASE(), { recursive: true }); const tmp = STATE() + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(state, null, 1)); fs.renameSync(tmp, STATE()); } catch (e) { } };
let repaired = '';
function repairOnce() { if (repaired === BASE()) return; repaired = BASE(); state = null; cache = null; for (const s of Object.keys(SECTIONS)) { try { F.repair(path.join(BASE(), s)); } catch (e) { } } }

/* plain GET over the web, GitHub hosts only, size-capped */
function webGet(url, cap, hops = 0) {
  return new Promise((res, rej) => {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !/^(raw\.githubusercontent\.com|api\.github\.com)$/.test(u.hostname)) return rej(new Error('refused address ' + u.hostname));
    const req = https.get(u, { headers: { 'User-Agent': T.UA, 'Accept': u.hostname === 'api.github.com' ? 'application/vnd.github+json' : '*/*' }, timeout: 60000 }, r => {
      if ([301, 302, 307, 308].includes(r.statusCode) && r.headers.location && hops < 3) { r.resume(); return webGet(new URL(r.headers.location, u).href, cap, hops + 1).then(res, rej); }
      if (r.statusCode !== 200) { r.resume(); return rej(Object.assign(new Error('HTTP ' + r.statusCode + ' from ' + u.hostname), { code: r.statusCode })); }
      const parts = []; let n = 0;
      r.on('data', d => { n += d.length; if (n > cap) { req.destroy(); rej(new Error('the reply was too big')); } else parts.push(d); });
      r.on('end', () => r.complete ? res(Buffer.concat(parts)) : rej(new Error('the download broke off')));
      r.on('error', rej);
    });
    req.on('timeout', () => req.destroy(new Error('GitHub was too slow')));
    req.on('error', rej);
  });
}
/* plain GET for the test server */
function testGet(url, cap) {
  return new Promise((res, rej) => {
    http.get(url, r => {
      if (r.statusCode !== 200) { r.resume(); return rej(Object.assign(new Error('HTTP ' + r.statusCode), { code: r.statusCode })); }
      const parts = []; let n = 0;
      r.on('data', d => { n += d.length; if (n > cap) { r.destroy(); rej(new Error('the reply was too big')); } else parts.push(d); });
      r.on('end', () => res(Buffer.concat(parts))); r.on('error', rej);
    }).on('error', rej);
  });
}

const githubRepo = () => { try { const r = String(JSON.parse(fs.readFileSync(path.join(ROOT, 'update.json'), 'utf8')).opsecBible || ''); return /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(r) ? r : ''; } catch (e) { return ''; } };
const torAvailable = () => TEST() ? !process.env.MOUNDSHROUD_OPSEC_TEST_NOTOR : !!T.torExe(ROOT);

/* the sources for one job; Tor starts only when the official source is first asked */
function sourcesFor(j) {
  const t = TEST(), out = {};
  const repo = t ? 'test/opsec-bible' : githubRepo();
  let officialGet = null;
  if (torAvailable()) {
    officialGet = t ? testGet : async (url, cap) => {
      if (!j.tor) j.tor = T.startTor({ exe: T.torExe(ROOT), dataDir: path.join(DATA(), 'tor-opsec') });
      const tor = await j.tor;
      return T.socksGet(tor.port, url, cap);
    };
  }
  for (const [sec, r] of Object.entries(SECTIONS)) {
    out[sec] = {};
    if (repo) out[sec].github = F.github({ repo, prefix: sec, get: t ? testGet : webGet, raw: t ? t + '/raw' : undefined, api: t ? t + '/api' : undefined });
    if (officialGet) out[sec].official = F.forgejo({ base: t || ONION, repo: r, get: officialGet });
  }
  return out;
}
async function endJob(j) { if (j && j.tor) { try { (await j.tor).stop(); } catch (e) { } j.tor = null; } }

/* ask both sources for their newest commit per section; the newer one wins, GitHub on a tie */
async function newest(srcs) {
  const pick = {}, errors = [];
  for (const [sec, s] of Object.entries(srcs)) {
    const heads = {};
    for (const name of ['github', 'official']) {
      if (!s[name]) continue;
      try { heads[name] = await s[name].head(); } catch (e) { errors.push((name === 'github' ? 'GitHub copy' : 'official source') + ': ' + e.message); }
    }
    const g = heads.github, o = heads.official;
    const win = g && o ? (Date.parse(o.time) > Date.parse(g.time) ? 'official' : 'github') : g ? 'github' : o ? 'official' : '';
    if (win) pick[sec] = Object.assign({ source: win }, heads[win]);
  }
  return { pick, errors };
}
const isNewer = (sec, h) => { const cur = load().sections[sec]; return !!h && (!cur || !fs.existsSync(path.join(BASE(), sec)) || (h.commit !== cur.commit && Date.parse(h.time) >= Date.parse(cur.time || 0))); };

function installed() { const s = load(); return Object.keys(SECTIONS).every(k => s.sections[k] && fs.existsSync(path.join(BASE(), k))); }
function status() {
  repairOnce();
  const s = load(), latest = s.latest || {};
  return {
    installed: installed(), sections: s.sections, checked: s.checked || 0, bytes: s.bytes || 0, auto: !!s.auto, busy, progress,
    available: Object.keys(SECTIONS).some(k => latest[k] && isNewer(k, latest[k])), error: s.error || '',
    tor: torAvailable(), sources: !!(TEST() || githubRepo() || torAvailable()),
    from: TEST() ? 'test' : githubRepo() ? 'github.com/' + githubRepo() : '', updated: s.updated || 0
  };
}
const offline = () => !TEST() && !_deps.online();
const OFFLINE = 'Internet access is switched off (Settings › AI & power), so Moundshroud cannot look for OPSEC Bible updates.';

async function check({ auto } = {}) {
  repairOnce();
  const s = load();
  if (offline()) return Object.assign(status(), { error: OFFLINE });
  if (auto && Date.now() - (s.checked || 0) < DAY) return status();
  if (busy) return Object.assign(status(), { error: 'Already ' + busy + '.' });
  busy = 'checking'; const j = job = {};
  try {
    const srcs = sourcesFor(j);
    if (!Object.values(srcs).some(x => x.github || x.official)) throw new Error('This copy has no OPSEC Bible source: no GitHub copy is set and Tor Browser is not installed (Prepare › Stock up).');
    const { pick, errors } = await newest(srcs);
    if (!Object.keys(pick).length) throw new Error('Could not reach a source. ' + errors.join(' '));
    s.latest = pick; s.error = '';
  } catch (e) { s.error = e.message; }
  finally { s.checked = Date.now(); save(); await endJob(j); busy = null; job = null; }
  return status();
}

async function update() {
  repairOnce();
  const s = load();
  if (offline()) return Object.assign(status(), { error: OFFLINE.replace('look for', 'download') });
  if (busy) return Object.assign(status(), { error: 'Already ' + busy + '.' });
  busy = 'downloading'; progress = { done: 0, total: 0 }; const j = job = {};
  try {
    const srcs = sourcesFor(j);
    if (!Object.values(srcs).some(x => x.github || x.official)) throw new Error('This copy has no OPSEC Bible source: no GitHub copy is set and Tor Browser is not installed (Prepare › Stock up).');
    const { pick, errors } = await newest(srcs);
    if (!Object.keys(pick).length) throw new Error('Could not reach a source. ' + errors.join(' '));
    s.latest = pick;
    let changed = false;
    for (const sec of Object.keys(SECTIONS)) {
      const h = pick[sec];
      if (!isNewer(sec, h)) continue;
      const order = [h.source].concat(h.source === 'github' ? ['official'] : ['github']).filter(n => srcs[sec][n]);
      let last = null, done = null;
      for (const n of order) {
        try { done = await F.sync(path.join(BASE(), sec), srcs[sec][n], { onProgress: p => { progress = p; } }); done.source = n; break; } catch (e) { last = e; }
      }
      if (!done) throw last || new Error('the ' + sec + ' section could not be downloaded');
      s.sections[sec] = { commit: done.head.commit, time: done.head.time, source: done.source };
      changed = true; save();
    }
    if (changed) { s.updated = Date.now(); cache = null; s.bytes = du(BASE()); }
    s.error = '';
  } catch (e) { s.error = 'The OPSEC Bible did not download: ' + e.message + ' The copy you had is unchanged.'; }
  finally { s.checked = Date.now(); save(); await endJob(j); busy = null; job = null; progress = null; }
  return status();
}

function du(dir) { let n = 0; const w = d => { let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; } for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) w(p); else { try { n += fs.statSync(p).size; } catch (x) { } } } }; w(dir); return n; }

function setAuto(v) { const s = load(); s.auto = !!v; save(); return s.auto; }

/* every post in the copy, with its front matter and search text */
const SKIP = /^(\.|0_|README\.md$|logos\/)/;
function build() {
  if (cache && cache.base === BASE()) return cache;
  const posts = [];
  for (const sec of Object.keys(SECTIONS)) {
    const root = path.join(BASE(), sec);
    const walk = (d, rel) => {
      let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
      for (const e of es) {
        const r = rel ? rel + '/' + e.name : e.name;
        if (SKIP.test(r)) continue;
        if (e.isDirectory()) walk(path.join(d, e.name), r);
        else if (/\.md$/i.test(e.name) && r !== 'index.md') {
          try {
            const out = R.render(fs.readFileSync(path.join(d, e.name), 'utf8'), { section: sec, path: r });
            posts.push({ section: sec, path: r, title: out.meta.title || r, author: out.meta.author, date: out.meta.date, tags: out.meta.tags, _text: (out.meta.title + ' ' + out.meta.tags.join(' ') + ' ' + out.text).toLowerCase() });
          } catch (x) { }
        }
      }
    };
    walk(root, '');
  }
  posts.sort((a, b) => a.title.localeCompare(b.title));
  return (cache = { base: BASE(), posts });
}
const pub = p => ({ section: p.section, path: p.path, title: p.title, author: p.author, date: p.date, tags: p.tags });
const index = () => build().posts.map(pub);
function search(q) {
  const terms = String(q || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  if (!terms.length) return [];
  const hits = build().posts.filter(p => terms.every(t => p._text.includes(t)));
  const score = p => terms.filter(t => p.title.toLowerCase().includes(t)).length;
  return hits.sort((a, b) => score(b) - score(a)).slice(0, 40).map(pub);
}
function post(section, p) {
  if (!SECTIONS[section] || !F.safePath(String(p || '')) || !/\.md$/i.test(p)) return null;
  const file = path.join(BASE(), section, ...String(p).split('/'));
  if (!file.startsWith(path.join(BASE(), section) + path.sep)) return null;
  try { return Object.assign(R.render(fs.readFileSync(file, 'utf8'), { section, path: p }), { section, path: p }); } catch (e) { return null; }
}

/* the file route serves pictures and videos only: an upstream .html or .svg would otherwise run as a page of this app */
const servable = rel => { const r = String(rel || ''); return F.safePath(r) && /^(opsec|productivity)\//.test(r) && /\.(png|jpe?g|gif|webp|avif|bmp|webm|mp4)$/i.test(r); };

function readJson(req, limit = 1e4) { return new Promise(res => { let b = ''; req.on('data', d => { b += d; if (b.length > limit) req.destroy(); }); req.on('end', () => { try { res(JSON.parse(b || '{}')); } catch (e) { res({}); } }); req.on('error', () => res({})); }); }

async function handle(url, req, res, json) {
  /* server.js passes the path only, so the query is read from the request itself */
  const u = new URL((req && req.url) || url, 'http://x'), p = new URL(url, 'http://x').pathname, post_ = req.method === 'POST';
  if (p === '/api/opsec-bible/status') { json(res, 200, status()); return true; }
  if (p === '/api/opsec-bible/check' && post_) { json(res, 200, await check({ auto: false })); return true; }
  if (p === '/api/opsec-bible/update' && post_) { const r = update(); json(res, 200, Object.assign(status(), { started: true })); r.catch(() => { }); return true; }
  if (p === '/api/opsec-bible/settings' && post_) { const b = await readJson(req); if ('auto' in b) setAuto(!!b.auto); json(res, 200, status()); return true; }
  if (p === '/api/opsec-bible/index') { json(res, 200, { posts: index() }); return true; }
  if (p === '/api/opsec-bible/search') { json(res, 200, { posts: search(u.searchParams.get('q')) }); return true; }
  if (p === '/api/opsec-bible/post') { const r = post(u.searchParams.get('s'), u.searchParams.get('p')); json(res, r ? 200 : 404, r || { error: 'That post is not in your copy.' }); return true; }
  return false;
}

/* the daily check: hourly tick, runs when a copy exists, internet is on and a day has passed */
function tick() {
  try {
    const s = load();
    if (busy || !installed() || offline() || Date.now() - (s.checked || 0) < DAY) return;
    (s.auto ? update() : check({ auto: true })).catch(() => { });
  } catch (e) { }
}
function startTimer() { if (timer) return; repairOnce(); timer = setInterval(tick, 3600e3); timer.unref(); setTimeout(tick, 60e3).unref(); }
function stop() { if (timer) { clearInterval(timer); timer = null; } endJob(job); }

module.exports = { status, check, update, setAuto, index, search, post, handle, startTimer, stop, servable, base: BASE, _deps, SECTIONS };
