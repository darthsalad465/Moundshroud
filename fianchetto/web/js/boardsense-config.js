// B9 config panel + tracking. Long-press (700 ms) anything marked data-ver (the version number) to open a hidden panel: every BoardSense.config value by system, editable, with Reset; a daily tracking log; export/import.
//   BSConfig.rows() / groups()      [{ path, system, type: number|boolean|string|json, value, def, changed }] / rows by system
//   BSConfig.set(path, v)           { ok, error } validates the type, changes the live config at once, saves an override in store 'bs-config' ({ path: value })
//   BSConfig.reset(path), resetAll(), init()   init re-applies saved overrides (runs at load, after the game files)
//   BSConfig.addLog({ date, sleep, caffeine, supp, notes }), log(), removeLog(date), trackCsv()   store 'bs-track' (one entry per date)
//   BSConfig.exportJson() / importJson(obj) / roundsCsv   one Fianchetto-backup-shaped JSON of every bs* and prog* key (rounds, ratings, ledger, trials, overrides, tracking); import validates then uses store.importAll
//   BSConfig.open()                 open the panel by code. Works with no server and with AI off.
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  const CK = 'bs-config', TK = 'bs-track', mem = {}, D = {}, st = () => root.ChessApp && root.ChessApp.store;
  const get = (k, d) => st() ? st().get(k, d) : (k in mem ? JSON.parse(mem[k]) : d), put = (k, v) => { st() ? st().set(k, v) : (mem[k] = JSON.stringify(v)); };
  const clone = v => JSON.parse(JSON.stringify(v)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const typeOf = v => typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string' ? typeof v : 'json';
  const leaves = (o, pre, out) => { Object.keys(o).forEach(k => { const v = o[k], p = pre ? pre + '.' + k : k; if (isObj(v)) leaves(v, p, out); else if (typeof v !== 'function' && v !== undefined) out.push({ path: p, value: v }); }); return out; };
  const snap = () => leaves(BS.config, '', []).forEach(l => { if (!(l.path in D)) D[l.path] = clone(l.value); });
  const parentOf = path => { const ks = path.split('.'), last = ks.pop(); let o = BS.config; for (const k of ks) { if (!isObj(o[k])) return null; o = o[k]; } return o && last in o ? { o, last } : null; };
  const parse = (def, v) => {
    const t = typeOf(def);
    if (t === 'number') { const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN); return isFinite(n) ? { v: n } : { error: 'Not a number' }; }
    if (t === 'boolean') { const b = v === true || v === 'true' ? true : v === false || v === 'false' ? false : null; return b === null ? { error: 'Use true or false' } : { v: b }; }
    if (t === 'string') return { v: String(v) };
    let j = v; if (typeof v === 'string') { try { j = JSON.parse(v); } catch (e) { return { error: 'Not valid JSON' }; } }
    return Array.isArray(j) === Array.isArray(def) && j !== null && typeof j === 'object' ? { v: j } : { error: Array.isArray(def) ? 'Must be a list [..]' : 'Must be an object {..}' };
  };
  const over = () => { const o = get(CK, {}); return isObj(o) ? o : {}; };
  const assign = (path, v) => { const p = parentOf(path); if (p) p.o[p.last] = v; return !!p; };

  const rows = () => { snap(); const ov = over(); return leaves(BS.config, '', []).map(l => ({ path: l.path, system: l.path.split('.')[0], type: typeOf(l.value), value: l.value, def: D[l.path], changed: !same(l.value, D[l.path]) || l.path in ov })); };
  const groups = () => { const g = {}; rows().forEach(r => (g[r.system] = g[r.system] || []).push(r)); return g; };
  const set = (path, input) => {
    snap(); const p = parentOf(path); if (!p) return { ok: false, error: 'Unknown setting' };
    const r = parse(D[path], input); if (r.error) return { ok: false, error: r.error };
    const ov = over(); p.o[p.last] = r.v; if (same(r.v, D[path])) delete ov[path]; else ov[path] = clone(r.v); put(CK, ov); return { ok: true };
  };
  const reset = path => { snap(); if (path in D) assign(path, clone(D[path])); const ov = over(); delete ov[path]; put(CK, ov); };
  const resetAll = () => { snap(); Object.keys(D).forEach(p => assign(p, clone(D[p]))); put(CK, {}); };
  const init = (fresh) => { snap(); if (fresh) Object.keys(D).forEach(p => assign(p, clone(D[p]))); const ov = over(); Object.keys(ov).forEach(p => { const q = parentOf(p); if (!q || !(p in D)) return; const r = parse(D[p], ov[p]); if (!r.error) q.o[q.last] = r.v; }); };

  /* ----- tracking log ----- */
  const log = () => { const a = get(TK, []); return Array.isArray(a) ? a : []; };
  const addLog = e => {
    e = e || {}; if (!/^\d{4}-\d\d-\d\d$/.test(e.date || '')) return { ok: false, error: 'Date must be YYYY-MM-DD' };
    const blank = e.sleep == null || e.sleep === '', s = blank ? null : Number(e.sleep); if (!blank && !(isFinite(s) && s >= 0 && s <= 24)) return { ok: false, error: 'Sleep must be 0 to 24 hours' };
    const a = log().filter(x => x.date !== e.date); a.push({ date: e.date, sleep: s, caffeine: e.caffeine === true || e.caffeine === 'yes', supp: String(e.supp || ''), notes: String(e.notes || '') });
    a.sort((x, y) => x.date < y.date ? -1 : 1); put(TK, a); return { ok: true };
  };
  const removeLog = date => put(TK, log().filter(x => x.date !== date));
  const cell = v => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const trackCsv = () => 'date,sleep,caffeine,supplement,notes\n' + log().map(x => [x.date, x.sleep, x.caffeine ? 'yes' : 'no', x.supp, x.notes].map(cell).join(',')).join('\n') + (log().length ? '\n' : '');

  /* ----- export / import ----- */
  const mine = k => /^(bs|prog)(-|$)/.test(k);
  const exportJson = () => {
    const data = {}; if (st()) { const all = st().exportAll().data; Object.keys(all).forEach(k => { if (mine(k)) data[k] = all[k]; }); } else Object.keys(mem).forEach(k => { data[k] = mem[k]; });
    data[CK] = JSON.stringify(over()); data[TK] = JSON.stringify(log());
    return { app: 'Fianchetto', kind: 'boardsense', version: 1, saved: new Date().toISOString(), data };
  };
  const importJson = o => {
    if (!o || o.app !== 'Fianchetto' || o.kind !== 'boardsense' || !isObj(o.data)) throw new Error('This is not a Board Sense export.');
    const data = {}; Object.keys(o.data).forEach(k => {
      if (!mine(k)) return; const s = o.data[k]; if (typeof s !== 'string') throw new Error(k + ' is not saved text.');
      let v; try { v = JSON.parse(s); } catch (e) { throw new Error(k + ' is not valid JSON.'); }
      if (k === CK && !isObj(v)) throw new Error('Overrides must be an object.'); if ((k === TK || k === 'bs-rounds') && !Array.isArray(v)) throw new Error(k + ' must be a list.');
      data[k] = s;
    });
    const n = st() ? st().importAll({ app: 'Fianchetto', data }) : (Object.assign(mem, data), Object.keys(data).length);
    init(true); return n;
  };

  /* ----- the panel (browser only) ----- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const save = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
  const open = () => {
    if (typeof document === 'undefined') return; const old = document.getElementById('bscfg'); if (old) old.remove();
    const day = BS.dayKey ? BS.dayKey(Date.now()) : new Date().toISOString().slice(0, 10), o = document.createElement('div'); o.id = 'bscfg'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Board Sense settings');
    o.innerHTML = '<style>#bscfg{position:fixed;inset:0;z-index:10050;background:var(--bg,#16161a);color:var(--text,#eee);overflow:auto;font:15px system-ui,sans-serif;padding:10px 12px 40px}#bscfg .w{max-width:760px;margin:0 auto}#bscfg button,#bscfg input,#bscfg textarea,#bscfg select{font:inherit;color:inherit;background:var(--panel,#25252b);border:1px solid var(--line,#444);border-radius:8px;padding:8px;min-height:40px;box-sizing:border-box}#bscfg textarea{width:100%;min-height:60px}#bscfg .tb{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}#bscfg .tb .on{border-color:var(--acc,#6c9);font-weight:700}#bscfg details{margin:8px 0;border:1px solid var(--line,#444);border-radius:10px;padding:4px 10px}#bscfg summary{padding:8px 0;font-weight:700}#bscfg .r{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0;padding-bottom:6px;border-bottom:1px solid var(--line,#333)}#bscfg .r label{flex:1 1 100%;font-size:12px;opacity:.8;word-break:break-all}#bscfg .r input[type=text],#bscfg .r input[type=number]{flex:1 1 140px;min-width:0}#bscfg .r.ch label{color:var(--acc,#6c9);opacity:1}#bscfg .bad{border-color:#e55!important}#bscfg .e{color:#e55;font-size:12px;flex:1 1 100%}#bscfg .small{font-size:12px;opacity:.75}#bscfg table{width:100%;border-collapse:collapse}#bscfg td{padding:4px;border-bottom:1px solid var(--line,#333);font-size:13px}</style><div class="w"><div class="tb"><b style="flex:1;align-self:center">Board Sense settings</b><button id="bsX">Close</button></div><div class="tb" id="bsT"></div><div id="bsB"></div></div>';
    document.body.appendChild(o); const B = o.querySelector('#bsB'), q = s => o.querySelector(s); o.querySelector('#bsX').onclick = () => o.remove();
    const say = m => { try { root.A && root.A.toast ? root.A.toast(m, 3000) : alert(m); } catch (e) { } };
    const tabs = { Config: cfgTab, Tracking: trackTab, Export: expTab }, show = n => { q('#bsT').innerHTML = Object.keys(tabs).map(t => '<button data-t="' + t + '"' + (t === n ? ' class="on"' : '') + '>' + t + '</button>').join(''); q('#bsT').querySelectorAll('button').forEach(b => b.onclick = () => show(b.dataset.t)); B.innerHTML = ''; tabs[n](); };
    function cfgTab() {
      const flt = document.createElement('input'); flt.type = 'text'; flt.placeholder = 'Filter (e.g. glicko)'; flt.style.cssText = 'width:100%;margin:4px 0'; const ra = document.createElement('button'); ra.textContent = 'Reset all'; ra.onclick = () => { if (confirm('Reset every value to its default?')) { resetAll(); show('Config'); } };
      const box = document.createElement('div'); B.append(flt, ra, box);
      const draw = () => { box.innerHTML = ''; const g = groups(), f = flt.value.toLowerCase();
        Object.keys(g).forEach(sys => { const rs = g[sys].filter(r => !f || r.path.toLowerCase().includes(f)); if (!rs.length) return; const d = document.createElement('details'); d.open = !!f; d.innerHTML = '<summary>' + esc(sys) + ' (' + rs.length + ')</summary>';
          rs.forEach(r => { const row = document.createElement('div'); row.className = 'r' + (r.changed ? ' ch' : ''); row.innerHTML = '<label>' + esc(r.path) + (r.changed ? ' (changed)' : '') + '</label>'; let inp;
            if (r.type === 'boolean') { inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = r.value; inp.style.cssText = 'width:28px;height:28px'; } else if (r.type === 'json') { inp = document.createElement('textarea'); inp.value = JSON.stringify(r.value); } else { inp = document.createElement('input'); inp.type = r.type === 'number' ? 'number' : 'text'; if (r.type === 'number') inp.step = 'any'; inp.value = r.value; }
            const er = document.createElement('div'); er.className = 'e'; er.hidden = true; const rb = document.createElement('button'); rb.textContent = 'Reset'; rb.disabled = !r.changed;
            inp.onchange = () => { const res = set(r.path, r.type === 'boolean' ? inp.checked : inp.value); inp.classList.toggle('bad', !res.ok); er.hidden = res.ok; er.textContent = res.error || ''; if (res.ok) { row.classList.toggle('ch', rows().find(x => x.path === r.path).changed); rb.disabled = !rows().find(x => x.path === r.path).changed; } };
            rb.onclick = () => { reset(r.path); draw(); }; row.append(inp, rb, er); d.appendChild(row); }); box.appendChild(d); }); };
      flt.oninput = draw; draw();
    }
    function trackTab() {
      B.innerHTML = '<div class="small">One line a day. Same date again replaces it.</div><div class="r"><label>Date</label><input type="date" id="tD" value="' + day + '"><label>Sleep hours</label><input type="number" id="tS" step="0.25" min="0" max="24"><label><input type="checkbox" id="tC"> Caffeine today</label><label>Supplement</label><input type="text" id="tU" style="flex:1 1 100%"><label>Notes</label><textarea id="tN"></textarea><button id="tA">Save day</button><div class="e" id="tE" hidden></div></div><table id="tL"></table>';
      const fill = () => { q('#tL').innerHTML = log().slice().reverse().map(x => '<tr data-d="' + x.date + '"><td>' + x.date + '</td><td>' + (x.sleep == null ? '-' : x.sleep + ' h') + '</td><td>' + (x.caffeine ? 'caffeine' : '') + '</td><td>' + esc(x.supp) + (x.notes ? ' / ' + esc(x.notes) : '') + '</td><td><button data-x="' + x.date + '">x</button></td></tr>').join(''); q('#tL').querySelectorAll('tr').forEach(tr => tr.onclick = e => { const x = log().find(l => l.date === tr.dataset.d); if (e.target.dataset.x) { removeLog(x.date); fill(); return; } q('#tD').value = x.date; q('#tS').value = x.sleep == null ? '' : x.sleep; q('#tC').checked = x.caffeine; q('#tU').value = x.supp; q('#tN').value = x.notes; }); };
      q('#tA').onclick = () => { const r = addLog({ date: q('#tD').value, sleep: q('#tS').value, caffeine: q('#tC').checked, supp: q('#tU').value, notes: q('#tN').value }); q('#tE').hidden = r.ok; q('#tE').textContent = r.error || ''; if (r.ok) fill(); }; fill();
    }
    function expTab() {
      B.innerHTML = '<div class="tb"><button id="eJ">Download all (JSON)</button><button id="eR">Rounds (CSV)</button><button id="eT">Tracking (CSV)</button><button id="eI">Import JSON</button></div><div class="small">The JSON holds rounds, ratings, sessions, XP ledger, Trials, config overrides and the tracking log.</div>';
      q('#eJ').onclick = () => save('boardsense-' + day + '.json', JSON.stringify(exportJson()), 'application/json'); q('#eR').onclick = () => save('boardsense-rounds-' + day + '.csv', BS.roundsCsv(), 'text/csv'); q('#eT').onclick = () => save('boardsense-tracking-' + day + '.csv', trackCsv(), 'text/csv');
      q('#eI').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { const f = i.files[0]; if (!f) return; f.text().then(t => { const n = importJson(JSON.parse(t)); say('Imported ' + n + ' items. Reload to see everything.'); }).catch(e => say('Could not read that file. Pick a settings file saved from this page.')); }; i.click(); };
    }
    show('Config');
  };

  /* long-press the version number (anything with data-ver) */
  if (typeof document !== 'undefined') {
    let t = null; const stop = () => { clearTimeout(t); t = null; };
    document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('[data-ver]')) { stop(); t = setTimeout(open, 700); } });
    ['pointerup', 'pointercancel', 'pointerleave', 'scroll'].forEach(n => document.addEventListener(n, stop, true));
    document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('[data-ver]')) e.preventDefault(); });
  }
  root.BSConfig = { rows, groups, set, reset, resetAll, init, addLog, log, removeLog, trackCsv, exportJson, importJson, open };
  init(); if (typeof root.addEventListener === 'function') root.addEventListener('load', () => init());
})(typeof window !== 'undefined' ? window : globalThis);
