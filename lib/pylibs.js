// Python packages added by the user for the code sandboxes (pip install in the moundshell).
// The sandboxes run Pyodide in the page, which can import any pure-Python wheel (py3-none-any) and any wheel built for
// Pyodide 0.26.4. This module resolves a requirement and its dependencies, downloads those wheels once (pure ones from
// PyPI, compiled ones from the Pyodide 0.26.4 package site), checks each file's SHA-256, and keeps them in
// data\python-libs with a manifest. The page fetches them from here and unpacks them inside the sealed Python worker,
// so the sandbox itself still has no network. Nothing is installed into a Python on the PC.
const fs = require('fs'), path = require('path'), https = require('https'), crypto = require('crypto');

const PYODIDE = '0.26.4';
const CDN = 'https://cdn.jsdelivr.net/pyodide/v' + PYODIDE + '/full/';
const PYVER = [3, 12, 2];
const MAX_WHEEL = 80 * 1024 * 1024;
const MAX_PACKAGES = 60;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0';

const norm = n => String(n || '').toLowerCase().replace(/[-_.]+/g, '-');

/* ---------- versions (the PEP 440 subset real packages use) ---------- */
function parseVer(v) {
  const m = /^v?(\d+(?:\.\d+)*)(?:[-_.]?(a|b|rc|alpha|beta|c|pre|preview)[-_.]?(\d*))?(?:[-_.]?(post|rev|r)[-_.]?(\d*))?(?:[-_.]?(dev)[-_.]?(\d*))?(?:\+.*)?$/i.exec(String(v).trim());
  if (!m) return null;
  return { rel: m[1].split('.').map(Number), pre: !!(m[2] || m[6]), post: m[4] ? +(m[5] || 0) : -1 };
}
function cmpRel(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d < 0 ? -1 : 1; }
  return 0;
}
function cmpVer(a, b) { const c = cmpRel(a.rel, b.rel); if (c) return c; if (a.pre !== b.pre) return a.pre ? -1 : 1; return Math.sign(a.post - b.post); }
/* ">=3.1,<4,!=3.2.*" against a version string */
function satisfies(version, spec) {
  const v = parseVer(version); if (!v) return false;
  for (const raw of String(spec || '').split(',').map(s => s.trim()).filter(Boolean)) {
    const m = /^(===|~=|==|!=|<=|>=|<|>)\s*(.+)$/.exec(raw); if (!m) continue;
    const [, op, target] = m;
    if (target.endsWith('.*')) {
      const pre = target.slice(0, -2).split('.').map(Number), same = pre.every((n, i) => (v.rel[i] || 0) === n);
      if ((op === '==' && !same) || (op === '!=' && same)) return false;
      continue;
    }
    const t = parseVer(target); if (!t) continue;
    const c = cmpVer(v, t);
    if (op === '==' || op === '===') { if (cmpRel(v.rel, t.rel) !== 0) return false; }
    else if (op === '!=') { if (cmpRel(v.rel, t.rel) === 0) return false; }
    else if (op === '>=') { if (c < 0) return false; }
    else if (op === '<=') { if (c > 0) return false; }
    else if (op === '>') { if (c <= 0) return false; }
    else if (op === '<') { if (c >= 0) return false; }
    else if (op === '~=') {
      if (c < 0) return false;
      const head = t.rel.slice(0, Math.max(1, t.rel.length - 1));
      if (!head.every((n, i) => v.rel[i] === n)) return false;
    }
  }
  return true;
}

/* ---------- requirements and environment markers (Pyodide: Python 3.12 on emscripten) ---------- */
const ENV = { python_version: '3.12', python_full_version: PYVER.join('.'), sys_platform: 'emscripten', platform_system: 'Emscripten',
  os_name: 'posix', implementation_name: 'cpython', platform_python_implementation: 'CPython', platform_machine: 'wasm32', extra: '' };
function markerTrue(expr) {
  const toks = String(expr).match(/\(|\)|"[^"]*"|'[^']*'|[A-Za-z_][A-Za-z0-9_.]*|===|==|!=|<=|>=|~=|<|>|not\s+in|in/g) || [];
  let i = 0;
  const val = t => /^["']/.test(t) ? t.slice(1, -1) : (t in ENV ? ENV[t] : t);
  function cmp() {
    if (toks[i] === '(') { i++; const r = or(); i++; return r; }
    const l = val(toks[i++]), op = toks[i++], r = val(toks[i++]);
    if (/version/.test(toks[i - 3]) || /version/.test(toks[i - 1])) {
      if (op === 'in' || /not\s+in/.test(op)) { const has = r.includes(l); return op === 'in' ? has : !has; }
      return satisfies(l, op + r);
    }
    if (op === '==' || op === '===') return l === r;
    if (op === '!=') return l !== r;
    if (op === 'in') return r.includes(l);
    if (/not\s+in/.test(op)) return !r.includes(l);
    return false;
  }
  function and() { let r = cmp(); while (toks[i] === 'and') { i++; const b = cmp(); r = r && b; } return r; }
  function or() { let r = and(); while (toks[i] === 'or') { i++; const b = and(); r = r || b; } return r; }
  try { return !!or(); } catch (e) { return false; }
}
/* "flask[async]>=3 ; python_version >= '3.8'" -> { name, spec, ok } (ok is false when the marker excludes it) */
function parseReq(line) {
  const [body, marker] = String(line).split(';');
  const m = /^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*(\[[^\]]*\])?\s*\(?\s*([^)]*)\)?\s*$/.exec(body || '');
  if (!m) return null;
  return { name: m[1], spec: (m[3] || '').replace(/\s+/g, ''), ok: !marker || markerTrue(marker) };
}

/* ---------- zip: the file names in a wheel, read from its central directory ---------- */
function zipNames(buf) {
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(end + 10); let p = buf.readUInt32LE(end + 16); const names = [];
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const fl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    names.push(buf.toString('utf8', p + 46, p + 46 + fl)); p += 46 + fl + xl + cl;
  }
  return names;
}
/* the import names a wheel provides: its top-level packages and modules */
function topLevel(names) {
  const top = new Set();
  for (const n of names) {
    const first = n.split('/')[0];
    if (/\.(dist-info|data)$/.test(first)) continue;
    if (n.includes('/')) { if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(first)) top.add(first); }
    else { const m = /^([A-Za-z_][A-Za-z0-9_]*)(?:\..*)?\.(py|so)$/.exec(first); if (m) top.add(m[1]); }
  }
  return [...top].sort();
}

/* ---------- the network ---------- */
function get(url, max, hops = 0) {
  return new Promise((ok, no) => {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !/(^|\.)(pypi\.org|pythonhosted\.org|jsdelivr\.net)$/.test(u.hostname)) return no(new Error('refusing to download from ' + u.hostname));
    const req = https.get(u, { headers: { 'User-Agent': UA, Accept: '*/*' }, timeout: 30000 }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && hops < 5) { res.resume(); return get(new URL(res.headers.location, u).href, max, hops + 1).then(ok, no); }
      if (res.statusCode === 404) { res.resume(); return ok(null); }
      if (res.statusCode !== 200) { res.resume(); return no(new Error('HTTP ' + res.statusCode + ' from ' + u.hostname)); }
      const parts = []; let size = 0;
      res.on('data', c => { size += c.length; if (size > max) { req.destroy(); no(new Error('the download is larger than ' + Math.round(max / 1048576) + ' MB')); } else parts.push(c); });
      res.on('end', () => ok(Buffer.concat(parts)));
      res.on('error', no);
    });
    req.on('timeout', () => req.destroy(new Error('the download timed out')));
    req.on('error', no);
  });
}

function create({ dataDir, webDir, isOffline = () => false, fetchUrl = get }) {
  const dir = path.join(dataDir, 'python-libs');
  const manifestFile = path.join(dir, 'manifest.json');
  const vendor = webDir ? path.join(webDir, 'vendor', 'pyodide') : null;
  let lock = null;

  function manifest() {
    try { const m = JSON.parse(fs.readFileSync(manifestFile, 'utf8')); if (m && m.packages) return m; } catch (e) { }
    return { packages: {} };
  }
  function save(m) { fs.mkdirSync(dir, { recursive: true }); const tmp = manifestFile + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(m, null, 1)); fs.renameSync(tmp, manifestFile); }
  function pyodideLock() {
    if (lock) return lock;
    lock = {};
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(vendor, 'pyodide-lock.json'), 'utf8')).packages || {};
      for (const [k, p] of Object.entries(raw)) lock[norm(p.name || k)] = p;
    } catch (e) { }
    return lock;
  }
  /* packages whose wheel already ships in web\vendor\pyodide: the sandbox loads those itself */
  function bundled(name) {
    const p = pyodideLock()[norm(name)];
    return !!(p && vendor && p.file_name && fs.existsSync(path.join(vendor, p.file_name)));
  }

  function list() {
    const m = manifest();
    return Object.values(m.packages).map(p => ({ name: p.name, version: p.version, file: p.file, top: p.top || [], requires: p.requires || [], requested: !!p.requested, source: p.source }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  function file(name) {
    const p = Object.values(manifest().packages).find(x => x.file === name);
    if (!p || !/^[A-Za-z0-9._+-]+\.whl$/.test(p.file)) return null;
    const f = path.join(dir, p.file);
    return fs.existsSync(f) ? f : null;
  }

  /* the newest release with a wheel Pyodide can import, as { version, url, sha256, file, requires } or null */
  async function choose(name, spec, log) {
    const raw = await fetchUrl('https://pypi.org/pypi/' + encodeURIComponent(name) + '/json', 8 * 1024 * 1024);
    if (raw) {
      const info = JSON.parse(raw.toString('utf8'));
      const pinned = /(^|,)(==|===)/.test(spec);
      const versions = Object.keys(info.releases || {}).filter(v => parseVer(v) && (pinned || !parseVer(v).pre) && satisfies(v, spec))
        .sort((a, b) => cmpVer(parseVer(b), parseVer(a)));
      for (const v of versions) {
        const files = (info.releases[v] || []).filter(f => !f.yanked && f.packagetype === 'bdist_wheel' && /-py3-none-any\.whl$|-py2\.py3-none-any\.whl$/.test(f.filename));
        const f = files.find(x => !x.requires_python || satisfies(PYVER.join('.'), x.requires_python));
        if (!f) continue;
        let requires = v === info.info.version ? info.info.requires_dist : undefined;
        if (requires === undefined) {
          const rawv = await fetchUrl('https://pypi.org/pypi/' + encodeURIComponent(name) + '/' + encodeURIComponent(v) + '/json', 8 * 1024 * 1024);
          requires = rawv ? JSON.parse(rawv.toString('utf8')).info.requires_dist : [];
        }
        return { name: info.info.name || name, version: v, url: f.url, sha256: f.digests && f.digests.sha256, file: f.filename, requires: requires || [], source: 'PyPI' };
      }
    }
    const p = pyodideLock()[norm(name)];
    if (p && p.file_name && satisfies(p.version, spec)) {
      log('  ' + p.name + ' has no pure-Python wheel; using the Pyodide ' + PYODIDE + ' build');
      return { name: p.name, version: p.version, url: CDN + p.file_name, sha256: p.sha256, file: p.file_name, requires: [], depends: p.depends || [], source: 'Pyodide ' + PYODIDE };
    }
    return null;
  }

  /* pip install: names like "flask", "requests==2.32.3"; returns { ok, lines, installed } */
  async function install(requests, { upgrade = false } = {}) {
    const lines = [], log = s => lines.push(s);
    if (isOffline()) return { ok: false, lines: ['ERROR: App Offline Lockdown is on, so nothing can be downloaded. Turn it off in Settings to install packages.'] };
    const reqs = (requests || []).map(parseReq).filter(Boolean);
    if (!reqs.length) return { ok: false, lines: ['ERROR: You must give at least one requirement to install (see "pip help install")'] };
    const m = manifest(), have = {};
    for (const p of Object.values(m.packages)) have[norm(p.name)] = p;
    const queue = reqs.map(r => ({ ...r, requested: true })), done = new Set(), installed = [], failed = [];
    while (queue.length) {
      const r = queue.shift(), key = norm(r.name);
      if (!r.ok || done.has(key)) continue;
      done.add(key);
      if (done.size > MAX_PACKAGES) { failed.push(r.name); log('ERROR: stopping after ' + MAX_PACKAGES + ' packages'); break; }
      if (bundled(r.name)) { log('Requirement already satisfied: ' + r.name + ' (bundled with the sandbox)'); continue; }
      const cur = have[key];
      if (cur && satisfies(cur.version, r.spec) && !(upgrade && r.requested)) {
        log('Requirement already satisfied: ' + cur.name + '==' + cur.version);
        if (r.requested && !cur.requested) { cur.requested = true; }
        for (const d of cur.requires || []) queue.push({ name: d, spec: '', ok: true });
        continue;
      }
      log('Collecting ' + r.name + (r.spec ? r.spec : ''));
      let pick;
      try { pick = await choose(r.name, r.spec, log); }
      catch (e) { failed.push(r.name); log('ERROR: could not look up ' + r.name + ': ' + e.message); continue; }
      if (!pick) { failed.push(r.name); log('ERROR: No matching distribution found for ' + r.name + (r.spec || '') + ' (Pyodide needs a pure-Python wheel or a Pyodide ' + PYODIDE + ' build)'); continue; }
      log('  Downloading ' + pick.file);
      let buf;
      try { buf = await fetchUrl(pick.url, MAX_WHEEL); }
      catch (e) { failed.push(pick.name); log('ERROR: download failed for ' + pick.file + ': ' + e.message); continue; }
      if (!buf) { failed.push(pick.name); log('ERROR: ' + pick.file + ' was not found'); continue; }
      const sum = crypto.createHash('sha256').update(buf).digest('hex');
      if (pick.sha256 && sum !== pick.sha256) { failed.push(pick.name); log('ERROR: ' + pick.file + ' failed its SHA-256 check'); continue; }
      let top;
      try { top = topLevel(zipNames(buf)); } catch (e) { failed.push(pick.name); log('ERROR: ' + pick.file + ' is not a valid wheel'); continue; }
      if (!/^[A-Za-z0-9._+-]+\.whl$/.test(pick.file)) { failed.push(pick.name); log('ERROR: unexpected file name ' + pick.file); continue; }
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, pick.file), buf);
      const deps = [];
      for (const d of pick.requires || []) { const q = parseReq(d); if (q && q.ok) { deps.push(q.name); queue.push({ ...q, requested: false }); } }
      for (const d of pick.depends || []) { deps.push(d); queue.push({ name: d, spec: '', ok: true, requested: false }); }
      if (cur && cur.file !== pick.file) { try { fs.unlinkSync(path.join(dir, cur.file)); } catch (e) { } }
      const rec = { name: pick.name, version: pick.version, file: pick.file, sha256: sum, top, requires: [...new Set(deps)], requested: !!(r.requested || (cur && cur.requested)), source: pick.source, added: new Date().toISOString() };
      for (const k of Object.keys(m.packages)) if (norm(k) === key) delete m.packages[k];
      m.packages[pick.name] = rec; have[key] = rec;
      installed.push(pick.name + '-' + pick.version);
    }
    save(m);
    if (installed.length) log('Successfully installed ' + installed.join(' '));
    return { ok: !failed.length, lines, installed, failed };
  }

  /* pip uninstall: removes the named packages (their dependencies stay, as with pip) */
  function uninstall(names) {
    const m = manifest(), lines = [];
    for (const n of names || []) {
      const k = Object.keys(m.packages).find(x => norm(x) === norm(n));
      if (!k) { lines.push('WARNING: Skipping ' + n + ' as it is not installed.'); continue; }
      const p = m.packages[k];
      try { fs.unlinkSync(path.join(dir, p.file)); } catch (e) { }
      delete m.packages[k];
      lines.push('Successfully uninstalled ' + p.name + '-' + p.version);
    }
    save(m);
    return { ok: true, lines };
  }

  return { list, file, install, uninstall, dir };
}

module.exports = { create, satisfies, parseReq, markerTrue, topLevel, zipNames, PYODIDE };
