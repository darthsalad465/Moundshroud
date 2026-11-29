// OPSEC Bible download: brings one section folder up to date with a source (the official Forgejo or the GitHub copy).
//   - Every file is named by its git blob SHA-1 in the source's file list, so only new or changed files are downloaded and
//     every download is checked against that SHA before it is kept.
//   - The new copy is built beside the old one (<dir>.new: hard links for unchanged files, downloads for the rest) and
//     swapped in with two renames. Any failure deletes <dir>.new and leaves the old copy as it was.
//   - repair() finishes or undoes a swap that a crash interrupted.
// The network is passed in as get(url, cap) -> Promise<Buffer>, so the same code runs over Tor, the web, or a test server.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const FLOOR = 2e9, MAXFILE = 50 * 1024 * 1024, PARALLEL = 4;
const blobSha = buf => crypto.createHash('sha1').update('blob ' + buf.length + '\0').update(buf).digest('hex');
const enc = p => p.split('/').map(encodeURIComponent).join('/');

/* a file path from a source must stay inside the section folder and be a legal Windows name */
function safePath(p) {
  if (typeof p !== 'string' || !p || p.length > 400 || p[0] === '/' || /[\\:*?"<>|\u0000-\u001f]/.test(p)) return false;
  return p.split('/').every(s => s && s !== '.' && s !== '..' && !/[. ]$/.test(s));
}

/* the official Forgejo (base = 'http://<host>.onion', repo = 'Nowhere/OPSEC'); files are read at the exact commit */
function forgejo({ base, repo, get }) {
  const api = base + '/api/v1/repos/' + repo;
  return {
    name: 'official',
    async head() {
      const j = JSON.parse((await get(api + '/branches/main', 1e6)).toString('utf8'));
      if (!j || !j.commit || !/^[0-9a-f]{4,64}$/i.test(String(j.commit.id))) throw new Error('the official source sent no commit');
      return { commit: String(j.commit.id), time: new Date(j.commit.timestamp).toISOString(), ref: String(j.commit.id) };
    },
    async tree(ref) {
      const out = [];
      for (let page = 1; page < 100; page++) {
        const j = JSON.parse((await get(api + '/git/trees/' + encodeURIComponent(ref) + '?recursive=true&per_page=1000&page=' + page, 2e7)).toString('utf8'));
        const t = Array.isArray(j.tree) ? j.tree : [];
        out.push(...t);
        if (!t.length || out.length >= (j.total_count || 0)) break;
      }
      return out;
    },
    file: (ref, p) => get(base + '/' + repo + '/raw/commit/' + encodeURIComponent(ref) + '/' + enc(p), MAXFILE)
  };
}

/* the GitHub copy (repo = 'owner/name'); each section lives in its own folder (prefix) beside MIRROR.json */
function github({ repo, prefix, get, raw = 'https://raw.githubusercontent.com', api = 'https://api.github.com' }) {
  return {
    name: 'github',
    async head() {
      const j = JSON.parse((await get(raw + '/' + repo + '/main/MIRROR.json', 1e6)).toString('utf8'));
      const s = j && j.sections && j.sections[prefix];
      if (!s || !s.commit) throw new Error('the GitHub copy has no ' + prefix + ' section');
      return { commit: String(s.commit), time: new Date(s.time).toISOString(), ref: 'main' };
    },
    async tree(ref) {
      const j = JSON.parse((await get(api + '/repos/' + repo + '/git/trees/' + encodeURIComponent(ref) + '?recursive=1', 3e7)).toString('utf8'));
      if (j.truncated) throw new Error('the GitHub copy lists too many files');
      const pre = prefix + '/';
      return (j.tree || []).filter(x => typeof x.path === 'string' && x.path.startsWith(pre)).map(x => Object.assign({}, x, { path: x.path.slice(pre.length) }));
    },
    file: (ref, p) => get(raw + '/' + repo + '/' + encodeURIComponent(ref) + '/' + enc(prefix + '/' + p), MAXFILE)
  };
}

/* every file under dir, by posix path, with its blob SHA */
function localFiles(dir) {
  const out = new Map();
  const walk = (d, rel) => {
    let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of es) {
      const full = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(full, r);
      else if (e.isFile()) { try { out.set(r, { full, sha: blobSha(fs.readFileSync(full)) }); } catch (x) { } }
    }
  };
  walk(dir, '');
  return out;
}

function freeBytes(dir) {
  let d = path.resolve(dir);
  while (!fs.existsSync(d) && path.dirname(d) !== d) d = path.dirname(d);
  const s = fs.statfsSync(d);
  return Number(s.bavail) * Number(s.bsize);
}

function repair(dir) {
  const old = dir + '.old', nu = dir + '.new';
  if (!fs.existsSync(dir) && fs.existsSync(old)) fs.renameSync(old, dir);
  else if (fs.existsSync(dir) && fs.existsSync(old)) fs.rmSync(old, { recursive: true, force: true });
  if (fs.existsSync(nu)) fs.rmSync(nu, { recursive: true, force: true });
}

const pause = ms => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { } };
function renameRetry(a, b, rename) {
  for (let i = 0; ; i++) {
    try { return rename(a, b); }
    catch (e) { if (i >= 4 || !/^(EPERM|EBUSY|EACCES)$/.test(e.code || '')) throw e; pause(200 * (i + 1)); }
  }
}

async function sync(dir, src, opts = {}) {
  const rename = opts.rename || fs.renameSync;
  const rm = opts.rm || (p => fs.rmSync(p, { recursive: true, force: true }));
  repair(dir);
  const head = await src.head();
  const tree = (await src.tree(head.ref)).filter(x => x && x.type === 'blob');
  if (!tree.length) throw new Error('the source lists no files');
  const bad = tree.find(x => !safePath(x.path) || !/^[0-9a-f]{40}$/i.test(String(x.sha)));
  if (bad) throw new Error('refused a file outside the folder or without a fingerprint: ' + String(bad.path).slice(0, 120));
  const have = localFiles(dir), wanted = new Set(tree.map(x => x.path));
  const need = tree.filter(x => !have.has(x.path) || have.get(x.path).sha !== String(x.sha).toLowerCase());
  const bytes = need.reduce((n, x) => n + (Number(x.size) || 0), 0);
  const free = (opts.free || (() => freeBytes(dir)))();
  if (free - bytes < FLOOR) throw new Error('Not enough space: this download needs ' + Math.ceil(bytes / 1e6) + ' MB and would leave under 2 GB free.');

  const nu = dir + '.new';
  fs.rmSync(nu, { recursive: true, force: true });
  fs.mkdirSync(nu, { recursive: true });
  const progress = { done: 0, total: tree.length };
  const tell = () => { try { opts.onProgress && opts.onProgress(Object.assign({}, progress)); } catch (e) { } };
  try {
    for (const x of tree) {
      const h = have.get(x.path);
      if (!h || h.sha !== String(x.sha).toLowerCase()) continue;
      const to = path.join(nu, ...x.path.split('/'));
      fs.mkdirSync(path.dirname(to), { recursive: true });
      try { fs.linkSync(h.full, to); } catch (e) { fs.copyFileSync(h.full, to); }
      progress.done++;
    }
    tell();
    /* on the first failure every worker stops taking files, and all are waited for before <dir>.new is deleted */
    let next = 0, failed = null;
    const worker = async () => {
      while (!failed && next < need.length) {
        const x = need[next++];
        try {
          const buf = await src.file(head.ref, x.path);
          if (failed) return;
          if (blobSha(buf) !== String(x.sha).toLowerCase()) throw new Error('A downloaded file did not match its fingerprint: ' + x.path);
          const to = path.join(nu, ...x.path.split('/'));
          fs.mkdirSync(path.dirname(to), { recursive: true });
          fs.writeFileSync(to, buf);
          progress.done++; tell();
        } catch (e) { if (!failed) failed = e; return; }
      }
    };
    await Promise.allSettled(Array.from({ length: Math.min(PARALLEL, need.length) }, worker));
    if (failed) throw failed;
  } catch (e) {
    rm(nu);
    throw e;
  }
  /* the swap: Windows Defender or the indexer can hold a fresh file for a moment, so each rename is retried;
     if the new copy cannot be moved in, the old one goes straight back */
  const old = dir + '.old';
  const had = fs.existsSync(dir);
  if (had) renameRetry(dir, old, rename);
  try { renameRetry(nu, dir, rename); }
  catch (e) {
    if (had) { try { renameRetry(old, dir, rename); } catch (x) { } }
    rm(nu);
    throw new Error('Windows would not let the new copy replace the old one (' + (e.code || e.message) + ').');
  }
  try { rm(old); } catch (e) { }   /* a locked leftover is cleared by repair() next time */
  let removed = 0; for (const p of have.keys()) if (!wanted.has(p)) removed++;
  return { changed: need.length, removed, bytes, head };
}

module.exports = { blobSha, forgejo, github, sync, repair, safePath, FLOOR };
