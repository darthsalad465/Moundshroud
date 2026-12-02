// Kronos forecasts for Markets > Kronos forecast. Kronos (github.com/shiyu-coder/Kronos, MIT) is a model trained on
// price candles from 45 exchanges: given past bars it writes possible next bars. It lives in engines\kronos with its
// own Python (venv, PyTorch on the CPU) and works with no internet. One forecast runs at a time, in py\kronos-worker.py;
// the page starts a job, polls its progress (the worker's tqdm "6/48" lines) and can cancel it.
const fs = require('fs'), path = require('path'), cp = require('child_process');

const APP = path.join(__dirname, '..');
const ROOT = path.join(APP, 'engines', 'kronos');
const PY = path.join(ROOT, 'venv', 'Scripts', 'python.exe');
const WORKER = path.join(APP, 'py', 'kronos-worker.py');
/* the three public models; seconds per forecast step and sample, measured on this PC's CPU (for the time estimate) */
const MODELS = [
  { id: 'Kronos-mini', name: 'Mini (4M)', ctx: 2048, perStep: 0.05, note: 'fastest, reads up to 2,048 bars' },
  { id: 'Kronos-small', name: 'Small (25M)', ctx: 512, perStep: 0.37, note: 'balanced, reads up to 512 bars' },
  { id: 'Kronos-base', name: 'Base (102M)', ctx: 512, perStep: 0.55, note: 'most accurate, reads up to 512 bars' },
];

function status() {
  const have = fs.existsSync(PY) && fs.existsSync(path.join(ROOT, 'src', 'model', 'kronos.py'));
  const models = MODELS.filter(m => fs.existsSync(path.join(ROOT, 'models', m.id, 'model.safetensors')));
  return { installed: have && models.length > 0, models, busy: !!(job && job.state === 'running') };
}

/* The times of the bars to forecast: the usual spacing of the history, on the weekdays (and for intraday bars, at the
   times of day) the history trades. A 24/7 market therefore keeps weekends; a stock skips them and the night. */
function futureTimes(bars, n) {
  const t = bars.map(b => +b.t).filter(x => isFinite(x)); if (t.length < 2 || !(n > 0)) return [];
  const d = []; for (let i = Math.max(1, t.length - 60); i < t.length; i++) d.push(t[i] - t[i - 1]);
  d.sort((a, b) => a - b); const step = d[Math.floor(d.length / 2)]; if (!(step > 0)) return [];
  const last = t[t.length - 1], out = [];
  if (step > 25 * 864e5) {  // monthly or longer: whole calendar months
    const months = Math.max(1, Math.round(step / (30.44 * 864e5)));
    for (let i = 1; i <= n; i++) { const x = new Date(last); x.setUTCMonth(x.getUTCMonth() + i * months); out.push(x.getTime()); }
    return out;
  }
  const days = new Set(t.map(x => new Date(x).getUTCDay()));
  const mins = step < 20 * 36e5 ? new Set(t.map(x => Math.floor((x % 864e5) / 6e4))) : null;
  const ok = x => days.has(new Date(x).getUTCDay()) && (!mins || mins.has(Math.floor((x % 864e5) / 6e4)));
  let x = last;
  while (out.length < n) {
    let guard = 0; do { x += step; } while (!ok(x) && ++guard < 20000);
    if (guard >= 20000) break; out.push(x);
  }
  return out;
}

let job = null, seq = 0;
function start(o) {
  o = o || {};
  const st = status(); if (!st.installed) return { error: 'Kronos is not installed (engines\\kronos).' };
  if (job && job.state === 'running') return { error: 'A forecast is already running.' };
  const m = st.models.find(x => x.id === o.model) || st.models.find(x => x.id === 'Kronos-small') || st.models[0];
  const bars = (Array.isArray(o.bars) ? o.bars : []).filter(b => b && [b.t, b.o, b.h, b.l, b.c].every(v => isFinite(+v)))
    .map(b => ({ t: +b.t, o: +b.o, h: +b.h, l: +b.l, c: +b.c, v: isFinite(+b.v) ? +b.v : 0 })).sort((a, b) => a.t - b.t).slice(-m.ctx);
  if (bars.length < 32) return { error: 'Kronos needs at least 32 bars of history (got ' + bars.length + ').' };
  const steps = Math.max(1, Math.min(240, Math.round(+o.steps) || 30)), samples = Math.max(1, Math.min(32, Math.round(+o.samples) || 5));
  const future = futureTimes(bars, steps); if (future.length < steps) return { error: 'Could not work out the times of the next bars.' };
  const req = { root: ROOT, model: m.id, bars, future, samples, temp: Math.max(0.1, Math.min(2, +o.temp || 1)), top_p: Math.max(0.1, Math.min(1, +o.top_p || 0.9)), seed: Math.round(+o.seed) || 0 };
  const id = ++seq, j = job = { id, state: 'running', started: Date.now(), done: 0, total: steps, model: m.id, samples, history: bars.length, last: bars[bars.length - 1], future, result: null, error: null, proc: null };
  let out = '', err = '';
  const p = j.proc = cp.spawn(PY, ['-I', WORKER], { cwd: ROOT, windowsHide: true, env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8', HF_HUB_OFFLINE: '1' }) });
  p.stdout.on('data', x => { out += x; if (out.length > 64e6) p.kill(); });
  p.stderr.on('data', x => { err = (err + x).slice(-4000); const m2 = String(x).match(/(\d+)\/(\d+)\s*\[/g); if (m2) { const k = m2[m2.length - 1].match(/(\d+)\/(\d+)/); j.done = +k[1]; } });
  p.on('error', e => { if (j.state === 'running') { j.state = 'error'; j.error = e.message; } });
  p.on('close', code => {
    j.proc = null; if (j.state !== 'running') return;
    const line = out.trim().split(/\r?\n/).pop() || '';
    let r = null; try { r = JSON.parse(line); } catch (e) { }
    if (r && r.ok) { j.state = 'done'; j.done = j.total; j.result = { model: r.model, ms: r.ms, history: r.history, future, paths: r.paths }; }
    else { j.state = 'error'; j.error = (r && r.error) || ('The forecast stopped (code ' + code + '). ' + err.split(/\r?\n/).filter(Boolean).slice(-2).join(' ')).trim(); }
  });
  p.stdin.end(JSON.stringify(req));
  return { id, model: m.id, steps, samples, history: bars.length, estimate: Math.round(20 + steps * samples * m.perStep) };
}
function view() {
  if (!job) return { state: 'idle' };
  const { proc, ...v } = job; return Object.assign(v, { elapsed: Date.now() - job.started });
}
function cancel() { if (job && job.state === 'running') { job.state = 'cancelled'; if (job.proc) { try { cp.spawnSync('taskkill', ['/PID', String(job.proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch (e) { } } } return view(); }
function stopAll() { cancel(); }

module.exports = { status, start, view, cancel, stopAll, futureTimes, MODELS };
