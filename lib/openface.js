// Tools > ⬇ Model downloads: OpenFace (github.com/openface-ai/openface, MIT) made easy. The page searches OpenFace's
// verified catalog, lists one model's sizes (quantizations) with how big each is, and downloads the chosen one straight
// into the Hugging Face cache (~/.cache/huggingface/hub), where Moundshroud Server finds GGUF models by itself.
// The openface program does the work; this module runs it without a shell, so nothing typed can add to the command.
// Safe by default: downloads use HTTPS (no BitTorrent, so no open ports and no IP shown to peers) unless P2P is ticked,
// every pull passes --no-seed (nothing is uploaded afterwards), and the update check is off (OPENFACE_NO_UPDATE_CHECK).
// The program is looked for in engines\openface, then in an OpenFace folder on the Desktop, then on PATH.
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const platform = require('./platform');

const ROOT = path.join(__dirname, '..');
/* OPENFACE_CATALOG points at a mirror (or a test catalog); the default is OpenFace's own */
const API = String(process.env.OPENFACE_CATALOG || 'https://openface.co').replace(/\/+$/, '');
const REPO = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,95}\/[A-Za-z0-9][A-Za-z0-9_.-]{0,95}$/;
const QUANT = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/;
/* a file inside a model repo, as the catalog lists it: no climbing out, no drive letters, nothing a shell would read */
const FILE = /^(?!.*\.\.)[A-Za-z0-9_][A-Za-z0-9_.\/-]{0,239}$/;
/* the size label inside a GGUF file name: UD-Q2_K_XL, IQ4_XS, Q4_K_M, Q8_0, BF16, MXFP4... */
const QUANT_IN = /(?:^|[-_.])((?:UD-)?(?:I?Q\d(?:_[0-9A-Z]+)*|BF16|F16|F32|MXFP4(?:_MOE)?))(?=[-_.]|$)/i;

function hfCache() {
  if (process.env.HF_HUB_CACHE) return process.env.HF_HUB_CACHE;
  if (process.env.HF_HOME) return path.join(process.env.HF_HOME, 'hub');
  return path.join(os.homedir(), '.cache', 'huggingface', 'hub');
}

function create(deps) {
  const d = Object.assign({
    exe: null, fetch: (u, o) => fetch(u, o), netOn: () => true, maxLines: 200,
    spawn: (file, args, opts) => cp.spawn(file, args, opts),
    run: (file, args, opts) => new Promise(resolve => cp.execFile(file, args, opts, (err, stdout, stderr) => resolve({ err, code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout: String(stdout || ''), stderr: String(stderr || ''), killed: !!(err && err.killed) }))),
  }, deps || {});
  const name = process.platform === 'win32' ? 'openface.exe' : 'openface';
  function exe() {
    if (d.exe) return typeof d.exe === 'function' ? d.exe() : d.exe;
    const home = os.homedir(), one = process.env.OneDrive || path.join(home, 'OneDrive');
    const list = [path.join(ROOT, 'engines', 'openface', name), path.join(one, 'Desktop', 'OpenFace', name), path.join(home, 'Desktop', 'OpenFace', name)];
    return list.find(f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } }) || (platform.which ? platform.which('openface') : '') || '';
  }
  const env = () => Object.assign({}, process.env, { OPENFACE_NO_UPDATE_CHECK: '1', NO_COLOR: '1' });
  const OFF = 'Internet access is off (Settings › AI & power), so OpenFace cannot reach its catalog.';
  const MISSING = 'OpenFace is not installed. Put openface.exe in engines\\openface or in an OpenFace folder on the Desktop.';

  let job = null;
  const view = () => job ? { state: job.state, repo: job.repo, quant: job.quant, p2p: job.p2p, started: job.started, ended: job.ended || 0, pct: job.pct, lines: job.lines.slice(-40), error: job.error || '', code: job.code } : { state: 'idle' };
  const status = () => ({ installed: !!exe(), path: exe(), hfCache: hfCache(), job: view() });

  /* the first JSON object in what a command printed (a warning line may come before it) */
  function firstJson(s) { const i = s.indexOf('{'); if (i < 0) return null; try { return JSON.parse(s.slice(i)); } catch (e) { return null; } }

  async function search(q) {
    q = String(q || '').trim();
    if (!q || q.length > 100 || /[\u0000-\u001f]/.test(q)) return { error: 'Type what to look for (up to 100 characters).' };
    if (!d.netOn()) return { error: OFF };
    const file = exe(); if (!file) return { error: MISSING };
    const r = await d.run(file, ['search', q, '--limit', '25', '--json'], { windowsHide: true, timeout: 90000, maxBuffer: 16 * 1048576, env: env() });
    const j = firstJson(r.stdout);
    if (!j) return { error: r.killed ? 'The search took too long.' : ((r.stderr || r.stdout).trim().split('\n').pop() || 'OpenFace gave no answer.').slice(0, 300) };
    return { query: j.query, total: j.total_matched || 0, items: (Array.isArray(j.items) ? j.items : []).map(x => ({ repo: x.repo_id, type: x.repo_type, size: x.size_bytes || 0, seeders: x.seeders || 0, official: !!x.official_org, pickle: !!x.has_pickle_files, python: !!x.has_python_code })) };
  }

  /* one model's files from OpenFace's catalog, with the GGUF sizes grouped so the page offers one button per size */
  async function files(repo) {
    repo = String(repo || '').trim();
    if (!REPO.test(repo)) return { error: 'That is not a model name like owner/model.' };
    if (!d.netOn()) return { error: OFF };
    let entry;
    try {
      const res = await d.fetch(API + '/api/v1/repos/model/' + repo, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000), redirect: 'error' });
      if (res.status === 404) return { error: 'OpenFace has no copy of ' + repo + ' yet.' };
      if (!res.ok) return { error: 'The OpenFace catalog answered ' + res.status + '.' };
      entry = await res.json();
    } catch (e) { return { error: 'The OpenFace catalog could not be reached: ' + ((e && e.message) || e) }; }
    const m = (entry && entry.manifest) || entry || {}, list = Array.isArray(m.files) ? m.files : [];
    const groups = new Map(); let other = 0, total = 0;
    for (const f of list) {
      const p = String(f.path || ''), size = Number(f.size_bytes) || 0; total += size;
      const base = p.split('/').pop();
      if (!/\.gguf$/i.test(base) || /^mmproj/i.test(base)) { other += size; continue; }
      const q = (QUANT_IN.exec(base.replace(/\.gguf$/i, '')) || [])[1];
      const key = q ? q.toUpperCase() : base;
      /* the label keeps the file's own spelling, because the download filter matches it letter for letter */
      const g = groups.get(key) || { quant: q || base, size: 0, files: [] }; g.size += size; g.files.push(p); groups.set(key, g);
    }
    const quants = [...groups.values()].filter(g => QUANT.test(g.quant)).sort((a, b) => a.size - b.size);
    return { repo, revision: m.revision || '', total, other, quants, vision: list.some(f => /mmproj/i.test(String(f.path || ''))), seeders: entry.seeder_count || 0, files: list.length };
  }

  /* one download at a time, into the Hugging Face cache; nothing is seeded afterwards */
  function pull(o) {
    o = o || {};
    const repo = String(o.repo || '').trim(), quant = String(o.quant || '').trim(), p2p = o.p2p === true;
    const picked = Array.isArray(o.files) ? o.files.map(f => String(f || '').trim()).filter(Boolean) : [];
    if (!REPO.test(repo)) return { ok: false, error: 'That is not a model name like owner/model.' };
    if (quant && !QUANT.test(quant)) return { ok: false, error: 'That size label cannot be used.' };
    if (picked.length > 40 || picked.some(f => !FILE.test(f))) return { ok: false, error: 'Those file names cannot be used.' };
    if (job && job.state === 'running') return { ok: false, error: 'A download is already running. Wait for it or cancel it.' };
    if (!d.netOn()) return { ok: false, error: OFF };
    const file = exe(); if (!file) return { ok: false, error: MISSING };
    const args = ['pull', '--hf-cache', '--no-seed'];
    /* exact files when the page picked a size (so Q4_K_M never also brings UD-Q4_K_M), otherwise the whole model */
    for (const f of picked) args.push('--file', f);
    if (p2p) args.push('--p2p');
    args.push(repo);
    const j = job = { state: 'running', repo, quant, p2p, started: Date.now(), pct: null, lines: [], proc: null, args };
    let child;
    try { child = j.proc = d.spawn(file, args, platform.spawnOpts ? platform.spawnOpts({ env: env(), stdio: ['ignore', 'pipe', 'pipe'] }) : { env: env(), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }); }
    catch (e) { j.state = 'error'; j.error = 'OpenFace could not start: ' + e.message; j.ended = Date.now(); return { ok: false, error: j.error }; }
    let buf = '';
    const take = chunk => {
      buf += String(chunk).replace(/\r(?!\n)/g, '\n');
      let i; while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).replace(/\u001b\[[0-9;]*[A-Za-z]/g, '').trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        const pc = /(\d{1,3}(?:\.\d+)?)\s*%/.exec(line); if (pc && +pc[1] <= 100) j.pct = +pc[1];
        j.lines.push(line.slice(0, 300)); if (j.lines.length > d.maxLines) j.lines.splice(0, j.lines.length - d.maxLines);
      }
    };
    child.stdout && child.stdout.on('data', take); child.stderr && child.stderr.on('data', take);
    child.on('error', e => { if (j.state === 'running') { j.state = 'error'; j.error = e.message; j.ended = Date.now(); } });
    child.on('close', code => {
      take('\n'); j.proc = null; j.code = code;
      if (j.state === 'running') { j.state = code === 0 ? 'done' : 'error'; if (code !== 0) j.error = (j.lines[j.lines.length - 1] || ('OpenFace stopped with code ' + code)); if (code === 0) j.pct = 100; }
      j.ended = Date.now();
    });
    return { ok: true, job: view() };
  }
  function cancel() {
    if (!job || job.state !== 'running') return { ok: true, job: view() };
    job.state = 'cancelled'; job.ended = Date.now();
    if (job.proc) { if (!(platform.killTree && platform.killTree(job.proc))) { try { job.proc.kill(); } catch (e) { } } }
    return { ok: true, job: view() };
  }
  /* seeding stops at once; files stay where they are */
  async function seedOff() {
    const file = exe(); if (!file) return { error: MISSING };
    const r = await d.run(file, ['seed', 'off'], { windowsHide: true, timeout: 30000, env: env() });
    return r.code === 0 ? { ok: true, text: (r.stdout || 'Seeding is off.').trim().slice(0, 400) } : { error: ((r.stderr || r.stdout).trim() || 'OpenFace could not stop seeding.').slice(0, 300) };
  }
  const stopAll = () => cancel();
  return { status, search, files, pull, job: view, cancel, seedOff, stopAll, exe };
}

module.exports = { create, hfCache, REPO, QUANT, QUANT_IN, FILE, API };
