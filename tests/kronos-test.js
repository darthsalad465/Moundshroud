// Markets > Kronos forecast: the times of the next bars, the input checks, the routes, and (when Kronos is installed)
// one small real forecast with the Mini model. Run by tests/run.js.
const path = require('path'), fs = require('fs');
module.exports = async function (ok) {
  const K = require(path.join(__dirname, '..', 'lib', 'kronos.js'));
  const iso = ts => ts.map(x => new Date(x).toISOString().slice(0, 16));
  /* daily stock bars skip the weekend */
  const day = []; let t = Date.UTC(2026, 10, 2, 14, 30);
  while (day.length < 60) { if (![0, 6].includes(new Date(t).getUTCDay())) day.push({ t }); t += 864e5; }
  const fd = K.futureTimes(day, 6);
  ok('kronos: daily forecasts skip Saturday and Sunday', fd.length === 6 && fd.every(x => ![0, 6].includes(new Date(x).getUTCDay())), iso(fd).join(' '));
  /* 24/7 markets keep the weekend */
  const btc = []; for (let i = 0; i < 60; i++) btc.push({ t: Date.UTC(2026, 10, 1) + i * 864e5 });
  const fb = K.futureTimes(btc, 7);
  ok('kronos: a 24/7 market keeps every day', fb.length === 7 && new Set(fb.map(x => new Date(x).getUTCDay())).size === 7);
  /* intraday bars stay inside the trading hours and jump the night */
  const hr = []; for (let d = 0; d < 5; d++) for (let m = 0; m < 390; m += 30) hr.push({ t: Date.UTC(2026, 10, 23 + d, 14, 30) + m * 6e4 });
  const fh = K.futureTimes(hr, 14);
  ok('kronos: half-hour bars continue next Monday at the open', iso(fh)[0] === '2026-11-30T14:30' && iso(fh)[13] === '2026-12-01T14:30', iso(fh).slice(0, 2).concat(iso(fh).slice(12)).join(' '));
  /* monthly bars step whole months */
  const mo = []; for (let i = 0; i < 40; i++) mo.push({ t: Date.UTC(2020, i, 1) });
  ok('kronos: monthly bars step whole months', iso(K.futureTimes(mo, 2)).join(' ') === '2023-05-01T00:00 2023-06-01T00:00', iso(K.futureTimes(mo, 2)).join(' '));
  ok('kronos: too little history is refused', /at least 32/.test((K.start({ bars: day.slice(0, 10).map(b => ({ t: b.t, o: 1, h: 1, l: 1, c: 1 })) }) || {}).error || ''));
  const srv = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  ok('kronos: starting and cancelling a forecast need POST', /'\/api\/kronos\/forecast' && req\.method === 'POST'/.test(srv) && /'\/api\/kronos\/cancel' && req\.method === 'POST'/.test(srv));
  ok('kronos: the Markets page has the tab and loads its script', /'kronos', '🔮 Kronos forecast'/.test(fs.readFileSync(path.join(__dirname, '..', 'web', 'js', 'markets.js'), 'utf8')) && /js\/kronos\.js/.test(fs.readFileSync(path.join(__dirname, '..', 'web', 'index.html'), 'utf8')));

  const st = K.status();
  if (!st.installed || !st.models.some(m => m.id === 'Kronos-mini')) { ok('kronos: not installed here, real forecast skipped', true); return; }
  const bars = day.map((b, i) => { const c = 100 + i * 0.3 + Math.sin(i / 3) * 2; return { t: b.t, o: c - 0.2, h: c + 0.6, l: c - 0.7, c, v: 1000 + i }; });
  const r = K.start({ bars, model: 'Kronos-mini', steps: 5, samples: 2 });
  ok('kronos: a Mini forecast starts', r && r.id && r.steps === 5, JSON.stringify(r));
  const t0 = Date.now(); let v = K.view();
  while (v.state === 'running' && Date.now() - t0 < 90000) { await new Promise(res => setTimeout(res, 300)); v = K.view(); }
  const p = v.result && v.result.paths;
  ok('kronos: the forecast returns 2 paths of 5 bars', v.state === 'done' && p && p.length === 2 && p.every(x => x.length === 5), v.error || v.state);
  ok('kronos: forecast prices are numbers near the history', p && p.every(x => x.every(b => isFinite(b.c) && b.c > 50 && b.c < 200)), p && JSON.stringify(p[0][0]));
};
