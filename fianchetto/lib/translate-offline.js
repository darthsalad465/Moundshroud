// Offline language packs for the book translator: Firefox Translations models (MPL-2.0) run by fxtranslate (lib/vendor/fxtranslate, MPL-2.0), on this computer.
// A pack is downloaded once when asked for (data/translate-models/<xx>-en/), then translating needs no internet. The app ships no packs.
// Translating runs in a worker thread so the server stays quick. Self-check: node tools/translate-offline-test.js
'use strict';
const fs = require('fs'), path = require('path');
const FX = path.join(__dirname, 'vendor', 'fxtranslate');
const ROOT = () => process.env.TRANSLATE_MODELS_DIR || path.join(process.env.CHESSAPP_DATA || path.join(__dirname, '..', 'data'), 'translate-models');
const RECORDS = () => process.env.FXTRANSLATE_RECORDS_URL || 'https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/translations-models/records';
const lang = v => { const s = String(v || '').toLowerCase(); return /^[a-z]{2,3}$/.test(s) ? s : null; };
const dirOf = from => path.join(ROOT(), from + '-en');
/* the files of an installed pack, or null */
function files(from) {
  const d = dirOf(from); let n = []; try { n = fs.readdirSync(d).filter(f => !f.startsWith('.')); } catch (e) { return null; }
  const f = re => { const x = n.find(y => re.test(y)); return x ? path.join(d, x) : null; };
  const model = f(/^model\./), vocab = f(/^vocab\./), sv = f(/^srcvocab\./), tv = f(/^trgvocab\./);
  if (!model || !(vocab || (sv && tv))) return null;
  return { model, srcVocab: vocab || sv, trgVocab: vocab || tv };
}
const sizeOf = from => { try { return fs.readdirSync(dirOf(from)).filter(f => !f.startsWith('.')).reduce((s, f) => s + fs.statSync(path.join(dirOf(from), f)).size, 0); } catch (e) { return 0; } };
/* ---------- the list of packs Mozilla offers (kept 1 day) ---------- */
let rec = null;
async function records() {
  if (rec && Date.now() - rec.at < 864e5) return rec;
  const r = await fetch(RECORDS(), { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('the list of language packs did not load (HTTP ' + r.status + ')');
  const body = await r.text(), w = require(path.join(FX, 'wasm', 'fxtranslate_wasm.js')), parsed = JSON.parse(w.parseRecords(body));
  const sizes = {}; try { (JSON.parse(body).data || []).forEach(d => { if (d && d.name && d.attachment) sizes[d.sourceLanguage + '>' + d.targetLanguage + '>' + d.version + '>' + d.name] = +d.attachment.size || 0; }); } catch (e) { }
  rec = { at: Date.now(), body, parsed, sizes }; return rec;
}
/* -> { from, installed, bytes, offered, download: bytes to download (about), busy: { done, total } | null, error } */
let job = null;   // one download at a time: { from, done, total, error }
async function status(from0, ask) {
  const from = lang(from0); if (!from) throw new Error('unknown language');
  const out = { from, installed: !!files(from), bytes: sizeOf(from), busy: job && job.from === from && !job.end ? { done: job.done, total: job.total } : null, error: job && job.from === from && job.error ? job.error : null };
  if (!out.installed && ask) {
    try { const R = await records(), { pick } = require(path.join(FX, 'lib', 'cache.js')), need = ['model', 'vocab', 'srcvocab', 'trgvocab', 'lex'].map(t => pick(R.parsed, t, from, 'en')).filter(Boolean);
      out.offered = need.some(r => r.fileType === 'model'); out.download = need.reduce((s, r) => s + (R.sizes[r.sourceLanguage + '>' + r.targetLanguage + '>' + r.version + '>' + r.name] || 0), 0); }
    catch (e) { out.offered = null; out.error = out.error || 'Could not check the language packs (no internet?). ' + e.message; }
  }
  return out;
}
/* download a pack (in the background; status() shows how far) */
function get(from0) {
  const from = lang(from0); if (!from) throw new Error('unknown language');
  if (files(from)) return { ok: true, installed: true };
  if (job && !job.end) { if (job.from === from) return { ok: true, started: true }; throw new Error('Another language pack is downloading (' + job.from + '). Wait for it.'); }
  const me = job = { from, done: 0, total: 0, error: null, end: false };
  (async () => {
    try {
      const R = await records(), { Cache, ensureModel } = require(path.join(FX, 'lib', 'cache.js'));
      const route = JSON.parse(require(path.join(FX, 'wasm', 'fxtranslate_wasm.js')).resolveRoute(R.body, from, 'en'));
      if (route.kind !== 'direct') throw new Error('Mozilla has no direct ' + from + ' to English pack.');
      let base = 0;
      const fetchIt = { get: async u => (await fetch(u)).text(), download: async (u, onP) => { if (process.env.TRANSLATE_CDN_BASE) u = u.replace(/^https:\/\/firefox-settings-attachments\.cdn\.mozilla\.net/, process.env.TRANSLATE_CDN_BASE); const r = await fetch(u); if (!r.ok || !r.body) throw new Error('download failed: HTTP ' + r.status); const tot = +r.headers.get('content-length') || 0, parts = []; let n = 0; for await (const c of r.body) { parts.push(c); n += c.length; me.done = base + n; me.total = Math.max(me.total, base + tot); onP(n, tot); } base += n; return Buffer.concat(parts); } };
      const st = await status(from, true); me.total = st.download || 0;
      await ensureModel(fetchIt, new Cache(ROOT()), R.parsed, from, 'en');
      if (!files(from)) throw new Error("the pack did not unpack.");
    } catch (e) { me.error = String(e.message || e).slice(0, 200); try { if (!files(from)) fs.rmSync(dirOf(from), { recursive: true, force: true }); } catch (x) { } }
    me.end = true;
  })();
  return { ok: true, started: true };
}
function remove(from0) { const from = lang(from0); if (!from) return false; stop(from); try { fs.rmSync(dirOf(from), { recursive: true, force: true }); return true; } catch (e) { return false; } }
/* every pack on this computer */
function installed() { let n = []; try { n = fs.readdirSync(ROOT()); } catch (e) { } return n.filter(x => /^[a-z]{2,3}-en$/.test(x)).map(x => x.slice(0, -3)).filter(f => files(f)).map(from => ({ from, bytes: sizeOf(from) })); }

/* ---------- translating: a worker thread holds the loaded packs ---------- */
let worker = null, seq = 0; const wait = new Map();
let fake = null;   // tests only
function ask(msg) {
  if (!worker) {
    const { Worker } = require('worker_threads');
    worker = new Worker(path.join(__dirname, 'translate-worker.js'), { workerData: { fx: FX } });
    worker.on('message', m => { const w = wait.get(m.id); if (!w) return; wait.delete(m.id); m.error ? w.reject(new Error(m.error)) : w.resolve(m.out); });
    const fail = e => { for (const w of wait.values()) w.reject(new Error('the translator stopped: ' + (e && e.message || e))); wait.clear(); worker = null; };
    worker.on('error', fail); worker.on('exit', () => fail('exit')); worker.unref();
  }
  const id = ++seq; return new Promise((resolve, reject) => { wait.set(id, { resolve, reject }); worker.postMessage(Object.assign({ id }, msg)); });
}
function stop(from) { if (worker) worker.postMessage({ id: 0, drop: from }); }
/* texts: [string] -> [string] */
async function translate(from0, texts) {
  const from = lang(from0); if (!from) throw new Error('unknown language');
  const f = files(from); if (!f) throw new Error('The ' + from + ' language pack is not on this computer.');
  texts = [].concat(texts || []).map(t => String(t).slice(0, 20000)).slice(0, 200);
  if (fake) return texts.map(t => fake(from, t));
  return ask({ from, files: f, texts });
}
module.exports = { status, get, remove, installed, translate, files, ROOT, _setFakeForTest: fn => { fake = fn; }, _reset: () => { rec = null; job = null; } };
