// Markets > Kronos forecast. Kronos (MIT, github.com/shiyu-coder/Kronos) is a model trained on price candles: given
// past bars it writes possible next bars. Moundshroud runs it on this PC (lib/kronos.js, engines\kronos), so a forecast
// needs no internet once the bars are here. The page draws every sampled path, the middle 80% of them as a band and
// their average, and can test the model on the past: hide the last bars, forecast them, and score it against
// "the price stays where it is". It shows what the model writes; it is not advice to buy or sell.
(() => {
  const ls2 = { get: (k, d) => { try { const v = JSON.parse(ls.get(k, '')); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => ls.set(k, JSON.stringify(v)) };
  const api = async (p, b) => { try { const r = await fetch(p, b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : undefined); return await r.json(); } catch (e) { return { error: e.message }; } };
  const f2 = v => v == null || !isFinite(v) ? '–' : (+v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(v) < 1 ? 4 : 2 });
  const pc = v => v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + v.toFixed(2) + '%';
  const col = v => v > 0 ? 'var(--ok)' : v < 0 ? 'var(--bad)' : 'var(--mute)';
  /* bar size -> the Markets chart range that brings the most bars of that size (lib/markets.js RANGES) */
  const SIZES = [['day', 'Daily bars', '1y'], ['week', 'Weekly bars', '5y'], ['hour', 'Hourly bars', '1mo'], ['m15', '15-minute bars', '5d']];
  const css = `.kr-row{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}.kr-row label{display:flex;flex-direction:column;font-size:12px;color:var(--mute);gap:3px}
.kr-cv{width:100%;height:420px;display:block;background:var(--panel2);border-radius:10px;margin-top:10px}
.kr-bar{height:8px;background:var(--panel2);border-radius:4px;overflow:hidden;margin-top:8px}.kr-bar i{display:block;height:100%;width:0;background:var(--acc);transition:width .4s}
.kr-key{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--mute);margin-top:6px}.kr-key i{display:inline-block;width:18px;height:3px;vertical-align:middle;margin-right:5px;border-radius:2px}`;
  let S = Object.assign({ src: 'chart', sym: '', size: 'day', model: 'Kronos-small', steps: 30, samples: 5, test: false }, ls2.get('kr_state', {}));
  const keep = () => ls2.set('kr_state', S);
  let host = null, bars = null, label = '', res = null, poll = 0, csvBars = null, csvName = '';

  async function page(el, ctx) {
    if (!document.getElementById('krcss')) { const s = document.createElement('style'); s.id = 'krcss'; s.textContent = css; document.head.appendChild(s); }
    host = el; if (ctx && ctx.sym) S.sym = ctx.sym; if (!S.sym) S.sym = 'AAPL';
    const st = await api('/api/kronos/status');
    if (!st.installed) { el.innerHTML = '<div class="mk-card">Kronos is not installed on this PC. It lives in <code>engines\\kronos</code> (the model files and its own Python).</div>'; return; }
    const mOpt = st.models.map(m => '<option value="' + m.id + '"' + (S.model === m.id ? ' selected' : '') + '>' + esc(m.name + ': ' + m.note) + '</option>').join('');
    el.innerHTML = '<div class="mk-card"><h4>🔮 Kronos forecast: possible next bars, written by a model trained on price charts</h4>' +
      '<div class="kr-row"><label>Bars from<select id="kr_src"><option value="chart"' + (S.src === 'chart' ? ' selected' : '') + '>A symbol (Markets chart)</option><option value="csv"' + (S.src === 'csv' ? ' selected' : '') + '>My own CSV file</option></select></label>' +
      '<label id="kr_symw">Symbol<input id="kr_sym" value="' + esc(S.sym) + '" style="width:110px"></label>' +
      '<label id="kr_sizew">Bar size<select id="kr_size">' + SIZES.map(z => '<option value="' + z[0] + '"' + (S.size === z[0] ? ' selected' : '') + '>' + z[1] + '</option>').join('') + '</select></label>' +
      '<label id="kr_csvw">CSV file<input type="file" id="kr_csv" accept=".csv,.txt"></label>' +
      '<label>Model<select id="kr_model">' + mOpt + '</select></label>' +
      '<label>Bars to forecast<input id="kr_steps" type="number" min="1" max="240" value="' + S.steps + '" style="width:90px"></label>' +
      '<label>Paths to sample<input id="kr_samples" type="number" min="1" max="32" value="' + S.samples + '" style="width:90px"></label>' +
      '<label style="flex-direction:row;align-items:center;gap:6px;color:var(--text)" title="Hide the last bars, forecast them, and compare with what happened"><input type="checkbox" id="kr_test"' + (S.test ? ' checked' : '') + '> Test on the past</label>' +
      '<button class="mk-btn on" id="kr_go">Forecast</button><button class="mk-btn" id="kr_stop" style="display:none">Cancel</button></div>' +
      '<div class="mk-note" id="kr_est" style="margin-top:6px"></div><div class="kr-bar" id="kr_barw" style="display:none"><i id="kr_bar"></i></div>' +
      '<div id="kr_out"></div></div>' +
      '<p class="mk-note">Kronos (MIT licence) runs on this PC with no internet; only fetching a symbol\'s bars goes online. Each path is one possible future the model writes, so the paths disagree and the shaded band shows how much. Forecasts of prices are often no better than "the price stays where it is": use <b>Test on the past</b> to see how it does on this chart. This is the model\'s output, not advice to buy or sell.</p>';
    const $ = id => el.querySelector('#' + id);
    const sync = () => { const c = $('kr_src').value === 'chart'; $('kr_symw').style.display = $('kr_sizew').style.display = c ? '' : 'none'; $('kr_csvw').style.display = c ? 'none' : ''; est(); };
    const est = () => { const m = st.models.find(x => x.id === $('kr_model').value) || st.models[0], n = +$('kr_steps').value || 0, k = +$('kr_samples').value || 0; $('kr_est').textContent = 'About ' + Math.max(10, Math.round(20 + n * k * m.perStep)) + ' seconds on this PC (' + m.name + ', ' + n + ' bars × ' + k + ' paths).'; };
    el.onchange = e => {
      S.src = $('kr_src').value; S.sym = $('kr_sym').value.trim().toUpperCase(); S.size = $('kr_size').value; S.model = $('kr_model').value;
      S.steps = Math.max(1, Math.min(240, +$('kr_steps').value || 30)); S.samples = Math.max(1, Math.min(32, +$('kr_samples').value || 5)); S.test = $('kr_test').checked; keep(); sync();
      if (e.target.id === 'kr_csv' && e.target.files[0]) readCsv(e.target.files[0]);
    };
    el.oninput = est;
    $('kr_go').onclick = run; $('kr_stop').onclick = async () => { await api('/api/kronos/cancel', {}); };
    sync();
    const j = await api('/api/kronos/job'); if (j.state === 'running') watch(); else if (res) show();
  }

  function readCsv(file) {
    const r = new FileReader();
    r.onload = () => {
      const lines = String(r.result).split(/\r?\n/).filter(x => x.trim()); if (lines.length < 2) return A.toast('That file has no rows.');
      const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
      const head = lines[0].toLowerCase().split(sep).map(x => x.trim().replace(/^"|"$/g, ''));
      const find = (...n) => head.findIndex(h => n.some(x => h === x || h.startsWith(x)));
      const ix = { t: find('date', 'time', 'timestamp', 'datetime'), o: find('open'), h: find('high'), l: find('low'), c: find('close', 'adj close', 'price'), v: find('volume', 'vol') };
      if (ix.t < 0 || ix.c < 0) return A.toast('The CSV needs a date column and a close column (open, high, low and volume help).');
      const out = [];
      for (const ln of lines.slice(1)) {
        const c = ln.split(sep).map(x => x.trim().replace(/^"|"$/g, '')), num = i => i < 0 ? NaN : parseFloat(c[i].replace(/[$\s]/g, ''));
        const raw = c[ix.t], t = /^\d{10}$/.test(raw) ? +raw * 1000 : /^\d{13}$/.test(raw) ? +raw : Date.parse(/^\d{4}-\d\d-\d\d$/.test(raw) ? raw + 'T00:00:00Z' : raw);
        const cl = num(ix.c); if (!isFinite(t) || !isFinite(cl)) continue;
        const o = isFinite(num(ix.o)) ? num(ix.o) : cl, h = isFinite(num(ix.h)) ? num(ix.h) : Math.max(o, cl), l = isFinite(num(ix.l)) ? num(ix.l) : Math.min(o, cl);
        out.push({ t, o, h, l, c: cl, v: isFinite(num(ix.v)) ? num(ix.v) : 0 });
      }
      out.sort((a, b) => a.t - b.t); csvBars = out; csvName = file.name;
      A.toast(out.length + ' bars read from ' + file.name + '.');
    };
    r.readAsText(file);
  }

  async function getBars() {
    if (S.src === 'csv') { if (!csvBars) return { error: 'Choose a CSV file first.' }; return { bars: csvBars, label: csvName }; }
    if (!S.sym) return { error: 'Type a symbol first.' };
    const z = SIZES.find(x => x[0] === S.size) || SIZES[0];
    const r = await api('/api/mk/chart?s=' + encodeURIComponent(S.sym) + '&r=' + z[2]);
    if (r.error === 'off') return { error: 'Internet access is off, so the bars for ' + S.sym + ' cannot be fetched. Turn it on in the News tab, or use your own CSV file.' };
    if (r.error || !r.bars) return { error: 'Could not get the bars for ' + S.sym + ': ' + (r.error || 'no data') };
    return { bars: r.bars.filter(b => [b.o, b.h, b.l, b.c].every(v => v != null && isFinite(v))), label: S.sym + ' · ' + z[1].toLowerCase() };
  }

  async function run() {
    const $ = id => host.querySelector('#' + id), out = $('kr_out');
    out.innerHTML = '<div class="mute" style="margin-top:10px">Getting the bars…</div>';
    const g = await getBars(); if (g.error) { out.innerHTML = '<div class="mk-card" style="margin-top:10px">' + esc(g.error) + '</div>'; return; }
    let hist = g.bars, actual = null;
    if (S.test) { if (hist.length < S.steps + 40) { out.innerHTML = '<div class="mk-card" style="margin-top:10px">Not enough bars to hold back ' + S.steps + ' of them.</div>'; return; } actual = hist.slice(-S.steps); hist = hist.slice(0, -S.steps); }
    const r = await api('/api/kronos/forecast', { bars: hist, model: S.model, steps: S.steps, samples: S.samples });
    if (r.error) { out.innerHTML = '<div class="mk-card" style="margin-top:10px">' + esc(r.error) + '</div>'; return; }
    bars = hist; label = g.label; res = { actual, meta: r, data: null };
    out.innerHTML = '<div class="mute" style="margin-top:10px">Forecasting ' + hist.length + ' bars of ' + esc(g.label) + '… (starting the model takes about 20 seconds)</div>';
    watch();
  }

  function watch() {
    const $ = id => host && host.querySelector('#' + id); if (!$('kr_go')) return;
    $('kr_go').disabled = true; $('kr_stop').style.display = ''; $('kr_barw').style.display = '';
    clearInterval(poll);
    poll = setInterval(async () => {
      if (!host || !document.body.contains(host)) { clearInterval(poll); return; }
      const j = await api('/api/kronos/job');
      const bar = $('kr_bar'); if (bar) bar.style.width = Math.round(100 * (j.done || 0) / (j.total || 1)) + '%';
      if ($('kr_est')) $('kr_est').textContent = j.state === 'running' ? 'Forecasting with ' + j.model + ': bar ' + (j.done || 0) + ' of ' + j.total + ' (' + j.samples + ' paths), ' + Math.round(j.elapsed / 1000) + ' s so far.' : '';
      if (j.state === 'running') return;
      clearInterval(poll); $('kr_go').disabled = false; $('kr_stop').style.display = 'none'; $('kr_barw').style.display = 'none';
      if (j.state === 'done') { if (!res || !bars) { res = { actual: null }; bars = null; } res.data = j.result; show(); }
      else $('kr_out').innerHTML = '<div class="mk-card" style="margin-top:10px">' + (j.state === 'cancelled' ? 'Cancelled.' : 'The forecast failed: ' + esc(j.error || 'unknown error')) + '</div>';
    }, 700);
  }

  /* the average path, and the 10th and 90th percentile of closes at each step */
  function stats(paths) {
    const n = paths[0].length, mean = [], lo = [], hi = [];
    for (let i = 0; i < n; i++) {
      const cs = paths.map(p => p[i].c).sort((a, b) => a - b), q = f => cs[Math.min(cs.length - 1, Math.max(0, Math.round(f * (cs.length - 1))))];
      const avg = k => paths.reduce((s, p) => s + p[i][k], 0) / paths.length;
      mean.push({ o: avg('o'), h: avg('h'), l: avg('l'), c: avg('c') }); lo.push(q(0.1)); hi.push(q(0.9));
    }
    return { mean, lo, hi };
  }

  function show() {
    const out = host && host.querySelector('#kr_out'); if (!out || !res || !res.data || !bars) return;
    const d = res.data, P = d.paths, s = stats(P), last = bars[bars.length - 1].c, end = s.mean[s.mean.length - 1].c;
    const up = P.filter(p => p[p.length - 1].c > last).length;
    const items = [['Last close', f2(last)], ['Average path, last bar', f2(end) + ' (' + pc((end / last - 1) * 100) + ')', col(end - last)], ['80% of paths end between', f2(s.lo[s.lo.length - 1]) + ' and ' + f2(s.hi[s.hi.length - 1])], ['Paths ending higher', up + ' of ' + P.length], ['History read', d.history + ' bars'], ['Time taken', (d.ms / 1000).toFixed(1) + ' s']];
    let test = '';
    if (res.actual) {
      const a = res.actual, mae = a.reduce((t, b, i) => t + Math.abs(b.c - s.mean[i].c), 0) / a.length, flat = a.reduce((t, b) => t + Math.abs(b.c - last), 0) / a.length;
      const inside = a.filter((b, i) => b.c >= s.lo[i] && b.c <= s.hi[i]).length, dirOk = Math.sign(end - last) === Math.sign(a[a.length - 1].c - last);
      test = '<div class="mk-card" style="margin-top:10px"><h4>Test on the past: ' + a.length + ' hidden bars</h4><div class="mk-out" style="margin-top:0">' +
        [['Kronos average error', f2(mae)], ['"Stays where it is" error', f2(flat)], ['Verdict', mae < flat ? 'Kronos was closer (' + pc((mae / flat - 1) * 100) + ')' : 'Kronos was not closer (' + pc((mae / flat - 1) * 100) + ')', mae < flat ? 'var(--ok)' : 'var(--bad)'], ['Real closes inside the band', inside + ' of ' + a.length], ['Direction at the end', dirOk ? 'right' : 'wrong', dirOk ? 'var(--ok)' : 'var(--bad)']]
          .map(([l, x, c]) => '<div><span>' + l + '</span><b' + (c ? ' style="color:' + c + '"' : '') + '>' + x + '</b></div>').join('') + '</div><div class="mk-note">One test is one data point; try several symbols and dates before trusting either number.</div></div>';
    }
    out.innerHTML = '<div class="mk-out">' + items.map(([l, x, c]) => '<div><span>' + l + '</span><b' + (c ? ' style="color:' + c + '"' : '') + '>' + x + '</b></div>').join('') + '</div>' +
      '<canvas class="kr-cv" id="kr_cv"></canvas><div class="kr-key"><span><i style="background:#9aa3ba"></i>' + esc(label) + '</span><span><i style="background:#b78cff"></i>average of ' + P.length + ' paths (' + esc(d.model) + ')</span><span><i style="background:rgba(183,140,255,.3);height:9px"></i>middle 80% of paths</span>' + (res.actual ? '<span><i style="background:#f2c94c"></i>what really happened</span>' : '') + '</div>' + test;
    paint(out.querySelector('#kr_cv'), s, P);
  }

  function paint(cv, s, P) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
    cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = s.mean.length, hist = bars.slice(-Math.max(40, Math.min(160, n * 3))), act = res.actual || [], total = hist.length + n;
    let lo = Infinity, hi = -Infinity; const see = v => { if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } };
    hist.forEach(b => { see(b.l); see(b.h); }); s.lo.forEach(see); s.hi.forEach(see); s.mean.forEach(b => { see(b.l); see(b.h); }); act.forEach(b => see(b.c));
    const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
    const L = 8, R = 64, cw = (W - L - R) / total, x = i => L + (i + 0.5) * cw, y = v => 10 + (hi - v) / (hi - lo) * (H - 30);
    g.font = '11px Segoe UI'; g.fillStyle = '#9aa3ba'; g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
    const st = (() => { const r = (hi - lo) / 5, p = Math.pow(10, Math.floor(Math.log10(r || 1))), m = r / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; })();
    for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { g.beginPath(); g.moveTo(L, y(v)); g.lineTo(W - R, y(v)); g.stroke(); g.fillText(f2(v), W - R + 6, y(v) + 4); }
    const x0 = x(hist.length - 0.5); g.strokeStyle = 'rgba(255,255,255,.25)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x0, 6); g.lineTo(x0, H - 18); g.stroke(); g.setLineDash([]); g.fillText('now', x0 + 4, H - 6);
    const candle = (b, i, up, dn, a) => { g.globalAlpha = a; g.strokeStyle = g.fillStyle = b.c >= b.o ? up : dn; g.beginPath(); g.moveTo(x(i), y(b.h)); g.lineTo(x(i), y(b.l)); g.stroke(); const top = y(Math.max(b.o, b.c)), h = Math.max(1, Math.abs(y(b.o) - y(b.c))); g.fillRect(x(i) - Math.max(1, cw * 0.35), top, Math.max(2, cw * 0.7), h); g.globalAlpha = 1; };
    hist.forEach((b, i) => candle(b, i, '#5ee6a8', '#ff6b81', 1));
    const k = hist.length, lc = hist[k - 1].c;
    g.fillStyle = 'rgba(183,140,255,.22)'; g.beginPath(); g.moveTo(x(k - 1), y(lc)); s.hi.forEach((v, i) => g.lineTo(x(k + i), y(v))); for (let i = n - 1; i >= 0; i--) g.lineTo(x(k + i), y(s.lo[i])); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(183,140,255,.28)'; g.lineWidth = 1; P.forEach(p => { g.beginPath(); g.moveTo(x(k - 1), y(lc)); p.forEach((b, i) => g.lineTo(x(k + i), y(b.c))); g.stroke(); });
    s.mean.forEach((b, i) => candle(b, k + i, '#b78cff', '#8a6bd1', 0.55));
    g.strokeStyle = '#b78cff'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x(k - 1), y(lc)); s.mean.forEach((b, i) => g.lineTo(x(k + i), y(b.c))); g.stroke();
    if (act.length) { g.strokeStyle = '#f2c94c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x(k - 1), y(lc)); act.forEach((b, i) => g.lineTo(x(k + i), y(b.c))); g.stroke(); }
    const fmt = t => { const d0 = new Date(t); return d0.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
    g.fillStyle = '#9aa3ba'; g.fillText(fmt(hist[0].t), L, H - 6); if (res.data.future) g.fillText(fmt(res.data.future[n - 1]), W - R - 40, H - 6);
  }

  A.kronosPage = page;
  A.kronosPage.stop = () => { clearInterval(poll); host = null; };
})();
