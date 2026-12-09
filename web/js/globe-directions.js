// Directions panel for the 3D World Globe: From / stops / To boxes with worldwide type-ahead, drive / cycle / walk,
// up to 3 alternative routes drawn on the globe (click one to select it), and journey stats with turn-by-turn steps.
// Online answers come from /api/globe/route (OSRM + Open-Meteo elevation); offline answers use roads saved per region
// (lib/offline-roads.js). globe.js calls attach(map, wrap) once the map exists and sync() after every style change.
(() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MAX_STOPS = 5;
  const COLORS = ['#38bdf8', '#a78bfa', '#f59e0b'];
  const MODE_LABEL = { drive: '🚗 Drive', cycle: '🚲 Cycle', walk: '🚶 Walk' };
  const MODE_FALLBACK_KMH = { drive: 60, cycle: 15, walk: 4.8 };   // straight-line estimate only
  const PREF_KEY = 'oa_globe_dir_v1';

  const S = {
    map: null, wrap: null, panel: null, open: false,
    mode: 'drive', offlineOnly: false, showRoads: true,
    pts: [{ text: '', p: null }, { text: '', p: null }],   // first = From, last = To, middle = stops
    result: null, sel: 0, straight: null, markers: [], picking: -1, busy: false, rpoll: null
  };
  try { const pr = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); if (pr.mode in MODE_LABEL) S.mode = pr.mode; S.offlineOnly = !!pr.offlineOnly; if (pr.showRoads === false) S.showRoads = false; } catch (e) { }
  const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify({ mode: S.mode, offlineOnly: S.offlineOnly, showRoads: S.showRoads })); } catch (e) { } };

  /* ---------- formatting ---------- */
  const fmtDist = m => {
    if (!Number.isFinite(m)) return '–';
    const km = m / 1000, mi = m / 1609.344;
    if (m < 1000) return Math.round(m) + ' m';
    return (km < 100 ? km.toFixed(1) : Math.round(km).toLocaleString()) + ' km (' + (mi < 100 ? mi.toFixed(1) : Math.round(mi).toLocaleString()) + ' mi)';
  };
  const fmtShortDist = m => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km';
  const fmtDur = s => {
    s = Math.round(s || 0);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.round((s % 3600) / 60);
    if (d) return d + ' d ' + h + ' h';
    if (h) return h + ' h ' + m + ' min';
    return Math.max(1, m) + ' min';
  };
  const fmtEta = s => {
    const t = new Date(Date.now() + s * 1000), now = new Date();
    const time = t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const days = Math.round((new Date(t.toDateString()) - new Date(now.toDateString())) / 86400000);
    return days === 0 ? time : days === 1 ? 'tomorrow ' + time : t.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + ' ' + time;
  };
  const letter = i => String.fromCharCode(65 + i);
  const stepIcon = st => {
    const t = st.type || '', m = st.mod || '';
    if (t === 'depart') return '🟢';
    if (t === 'arrive') return '🏁';
    if (t === 'waypoint') return '📍';
    if (/roundabout|rotary/.test(t)) return '🔄';
    if (st.mode === 'ferry') return '⛴️';
    if (/uturn/.test(m)) return '↩️';
    if (/left/.test(m)) return /slight/.test(m) ? '↖️' : '⬅️';
    if (/right/.test(m)) return /slight/.test(m) ? '↗️' : '➡️';
    return '⬆️';
  };

  /* ---------- CSS ---------- */
  if (!document.getElementById('gdir-css')) {
    const st = document.createElement('style');
    st.id = 'gdir-css';
    st.textContent = `
.gdir{position:absolute;top:72px;left:12px;bottom:100px;width:372px;max-width:calc(100vw - 24px);border-radius:16px;z-index:16;display:none;flex-direction:column;overflow:hidden}
.gdir.on{display:flex}
.gdir-hd{display:flex;align-items:center;gap:9px;padding:10px 12px;border-bottom:1px solid rgba(148,163,184,.18)}
.gdir-hd b{font-size:14px;color:#f8fafc;flex:1}
.gdir-bd{flex:1;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:9px;font-size:12px}
.gdir-modes{display:flex;gap:5px}
.gdir-modes .glb-btn{flex:1;justify-content:center;border:1px solid rgba(148,163,184,.22)}
.gdir-row{display:flex;align-items:center;gap:6px;position:relative}
.gdir-pin{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font:700 11px/1 system-ui;color:#0b1120;flex:none}
.gdir-in{flex:1;min-width:0;padding:7px 9px;border-radius:9px;border:1px solid rgba(148,163,184,.28);background:rgba(2,6,23,.85);color:#f8fafc;font-size:12.5px;outline:none}
.gdir-in:focus{border-color:#38bdf8;box-shadow:0 0 0 3px rgba(56,189,248,.2)}
.gdir-in.ok{border-color:rgba(52,211,153,.55)}
.gdir-ib{border:0;background:rgba(148,163,184,.12);color:#cbd5e1;width:26px;height:26px;border-radius:7px;cursor:pointer;flex:none;font-size:12px}
.gdir-ib:hover{background:rgba(56,189,248,.25);color:#fff}
.gdir-ib.on{background:rgba(245,158,11,.35);color:#fff}
.gdir-sug{position:absolute;left:28px;right:0;top:calc(100% + 3px);z-index:30;border-radius:10px;max-height:260px;overflow:auto;padding:4px;display:none}
.gdir-sug.on{display:block}
.gdir-si{display:flex;flex-direction:column;padding:6px 9px;border-radius:7px;cursor:pointer;color:#e2e8f0}
.gdir-si small{color:#94a3b8;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gdir-si:hover,.gdir-si.act{background:rgba(56,189,248,.2);color:#fff}
.gdir-acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.gdir-go{flex:none;width:100%;justify-content:center;padding:8px !important;font-size:12.5px !important}
.gdir-msg{padding:7px 9px;border-radius:9px;font-size:11.5px;line-height:1.4}
.gdir-msg.err{background:rgba(244,63,94,.14);border:1px solid rgba(251,113,133,.45);color:#fecdd3}
.gdir-msg.note{background:rgba(56,189,248,.1);border:1px solid rgba(56,189,248,.3);color:#bae6fd}
.gdir-card{border-radius:11px;border:1px solid rgba(148,163,184,.2);background:rgba(15,23,42,.72);padding:8px 10px;cursor:pointer;display:flex;flex-direction:column;gap:3px}
.gdir-card:hover{border-color:rgba(56,189,248,.5)}
.gdir-card.sel{border-color:var(--c);box-shadow:0 0 0 1px var(--c) inset}
.gdir-ct{display:flex;align-items:center;gap:7px}
.gdir-sw{width:12px;height:12px;border-radius:4px;background:var(--c);flex:none}
.gdir-ct b{font-size:15px;color:#f8fafc}
.gdir-ct span{color:#94a3b8;font-size:11.5px;margin-left:auto}
.gdir-via{color:#94a3b8;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gdir-tags{display:flex;gap:4px;flex-wrap:wrap}
.gdir-tag{font-size:10px;padding:1px 6px;border-radius:99px;background:rgba(148,163,184,.14);color:#cbd5e1}
.gdir-stats{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px}
.gdir-stats > div{padding:6px 7px;border-radius:8px;background:rgba(2,6,23,.6);border:1px solid rgba(148,163,184,.14)}
.gdir-stats span{display:block;font-size:9.5px;color:#94a3b8}
.gdir-stats b{display:block;font-size:11.5px;color:#f8fafc;margin-top:1px}
.gdir-elev{border-radius:8px;background:rgba(2,6,23,.6);border:1px solid rgba(148,163,184,.14);padding:5px 7px}
.gdir-elev svg{display:block;width:100%;height:58px}
.gdir-steps{display:flex;flex-direction:column;gap:1px}
.gdir-step{display:flex;gap:7px;align-items:flex-start;padding:5px 6px;border-radius:7px;cursor:pointer}
.gdir-step:hover{background:rgba(56,189,248,.14)}
.gdir-step i{font-style:normal;width:18px;text-align:center;flex:none}
.gdir-step div{flex:1;color:#e2e8f0}
.gdir-step small{color:#94a3b8;white-space:nowrap}
.gdir-sec{border-top:1px solid rgba(148,163,184,.16);padding-top:8px}
.gdir-sec summary{cursor:pointer;color:#cbd5e1;font-weight:600}
.gdir-reg{display:flex;align-items:center;gap:6px;padding:5px 7px;border-radius:8px;background:rgba(15,23,42,.7);margin-top:4px}
.gdir-reg div{flex:1;min-width:0}
.gdir-reg b{display:block;font-size:11.5px;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gdir-reg small{display:block;font-size:10px;color:#94a3b8}
.gdir-mk{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font:800 12px/1 system-ui;color:#0b1120;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.6)}
.glb-wrap.gdir-picking #glb-map canvas{cursor:crosshair !important}
`;
    document.head.appendChild(st);
  }

  /* ---------- panel ---------- */
  function build() {
    if (S.panel || !S.wrap) return;
    const el = document.createElement('div');
    el.className = 'glb-glass gdir';
    el.id = 'gdir';
    el.innerHTML =
      '<div class="gdir-hd"><span style="font-size:18px">🧭</span><b>Directions</b>' +
        '<button type="button" class="glb-ix" data-act="close" title="Close directions">✕</button></div>' +
      '<div class="gdir-bd">' +
        '<div class="gdir-modes">' + Object.keys(MODE_LABEL).map(m => '<button type="button" class="glb-btn" data-mode="' + m + '">' + MODE_LABEL[m] + '</button>').join('') + '</div>' +
        '<div id="gdir-pts" style="display:flex;flex-direction:column;gap:6px"></div>' +
        '<div class="gdir-acts">' +
          '<button type="button" class="glb-btn" data-act="addstop" title="Add a stop between start and destination">➕ Add stop</button>' +
          '<button type="button" class="glb-btn" data-act="swap" title="Swap start and destination">⇅ Swap</button>' +
          '<button type="button" class="glb-btn" data-act="clear" title="Clear all boxes and routes">✕ Clear</button>' +
          '<label style="display:flex;align-items:center;gap:4px;color:#cbd5e1;font-size:11px;margin-left:auto" title="Route on your saved offline roads even when online"><input type="checkbox" id="gdir-offonly"> Offline roads only</label>' +
        '</div>' +
        '<button type="button" class="glb-btn on gdir-go" data-act="go">🧭 Get directions</button>' +
        '<div id="gdir-out" style="display:flex;flex-direction:column;gap:7px"></div>' +
        '<details class="gdir-sec" id="gdir-roads"><summary>🛣️ Offline roads</summary>' +
          '<div class="small mute" style="margin:5px 0;color:#94a3b8;font-size:11px">Saved roads let directions work with no internet. Each offline map region gets its roads saved automatically; large areas keep only main roads.</div>' +
          '<button type="button" class="glb-btn" data-act="saveview" style="border:1px solid rgba(148,163,184,.26)">📐 Save roads for this map view</button>' +
          '<label style="display:flex;align-items:center;gap:5px;margin-top:6px;color:#cbd5e1;font-size:11px" title="Draw saved offline roads on the map: orange motorways, yellow main roads, white streets"><input type="checkbox" id="gdir-showroads"> Show saved roads on the map</label>' +
          '<div id="gdir-roadhint" style="font-size:10.5px;color:#94a3b8;margin:2px 0 4px 20px"></div>' +
          '<div id="gdir-reglist"></div>' +
        '</details>' +
      '</div>';
    S.wrap.appendChild(el);
    S.panel = el;
    el.querySelector('#gdir-offonly').checked = S.offlineOnly;
    el.querySelector('#gdir-offonly').onchange = e => { S.offlineOnly = e.target.checked; savePrefs(); };
    el.querySelector('#gdir-showroads').checked = S.showRoads;
    el.querySelector('#gdir-showroads').onchange = e => { S.showRoads = e.target.checked; savePrefs(); syncLayers(); if (S.showRoads) loadRoadLines(); else setRoadHint(''); };
    el.querySelector('#gdir-roads').addEventListener('toggle', e => { if (e.target.open) refreshRoads(); });
    el.addEventListener('click', onClick);
    renderModes();
    renderPts();
  }

  function renderModes() {
    S.panel.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === S.mode));
  }

  function renderPts() {
    const box = S.panel.querySelector('#gdir-pts');
    const n = S.pts.length;
    box.innerHTML = S.pts.map((pt, i) => {
      const role = i === 0 ? 'From' : i === n - 1 ? 'To' : 'Stop ' + i;
      const ph = i === 0 ? 'From: address, place or lat, lon' : i === n - 1 ? 'To: address, place or lat, lon' : 'Stop ' + i + ': address or place';
      return '<div class="gdir-row" data-i="' + i + '">' +
        '<span class="gdir-pin" style="background:' + (i === 0 ? '#34d399' : i === n - 1 ? '#f43f5e' : '#fbbf24') + '" title="' + role + '">' + letter(i) + '</span>' +
        '<input class="gdir-in' + (pt.p ? ' ok' : '') + '" data-i="' + i + '" type="text" autocomplete="off" spellcheck="false" placeholder="' + esc(ph) + '" value="' + esc(pt.text) + '" aria-label="' + role + '">' +
        '<button type="button" class="gdir-ib' + (S.picking === i ? ' on' : '') + '" data-pick="' + i + '" title="Pick this point on the map">📍</button>' +
        (i > 0 && i < n - 1 ? '<button type="button" class="gdir-ib" data-rm="' + i + '" title="Remove this stop">✕</button>' : '') +
        '<div class="glb-glass gdir-sug" data-sug="' + i + '"></div>' +
      '</div>';
    }).join('');
    box.querySelectorAll('.gdir-in').forEach(inp => {
      inp.addEventListener('input', onType);
      inp.addEventListener('keydown', onKey);
      inp.addEventListener('blur', () => setTimeout(() => hideSug(+inp.dataset.i), 160));
      inp.addEventListener('focus', () => { if (inp.value.trim().length >= 2 && !S.pts[+inp.dataset.i].p) onType({ target: inp }); });
    });
    const add = S.panel.querySelector('[data-act="addstop"]');
    if (add) add.disabled = S.pts.length >= MAX_STOPS + 2;
  }

  /* ---------- autocomplete ---------- */
  const sugState = { timer: 0, ctrl: null, items: [], act: -1, i: -1 };
  function hideSug(i) {
    const box = S.panel && S.panel.querySelector('[data-sug="' + i + '"]');
    if (box) box.classList.remove('on');
  }
  function onType(e) {
    const inp = e.target, i = +inp.dataset.i, q = inp.value.trim();
    S.pts[i].text = inp.value; S.pts[i].p = null; inp.classList.remove('ok');
    clearTimeout(sugState.timer);
    if (q.length < 2) return hideSug(i);
    sugState.timer = setTimeout(() => fetchSug(i, q), 240);
  }
  async function fetchSug(i, q) {
    if (sugState.ctrl) sugState.ctrl.abort();
    const ctrl = sugState.ctrl = new AbortController();
    const box = S.panel.querySelector('[data-sug="' + i + '"]');
    if (!box) return;
    let url = '/api/globe/suggest?q=' + encodeURIComponent(q);
    try { if (S.map && S.map.getZoom() >= 4) { const c = S.map.getCenter(); url += '&lat=' + c.lat.toFixed(3) + '&lon=' + c.lng.toFixed(3); } } catch (e) { }
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      const d = await r.json();
      if (ctrl.signal.aborted) return;
      sugState.items = (d && d.results) || []; sugState.act = -1; sugState.i = i;
      if (!sugState.items.length) { box.innerHTML = '<div class="gdir-si"><small>No matches for “' + esc(q) + '”' + (d && d.offline ? ' in offline data' : '') + '</small></div>'; box.classList.add('on'); return; }
      box.innerHTML = sugState.items.map((it, k) =>
        '<div class="gdir-si" data-k="' + k + '"><span>' + esc(it.label) + (it.offline ? ' <small>· offline</small>' : '') + '</span><small>' + esc(it.sub || it.kind || '') + '</small></div>').join('');
      box.classList.add('on');
      box.querySelectorAll('.gdir-si[data-k]').forEach(row => row.addEventListener('mousedown', ev => { ev.preventDefault(); choose(i, sugState.items[+row.dataset.k]); }));
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      box.innerHTML = '<div class="gdir-si"><small>⚠️ Could not search addresses (' + esc(err.message || err) + ')</small></div>'; box.classList.add('on');
    }
  }
  function onKey(e) {
    const i = +e.target.dataset.i;
    const box = S.panel.querySelector('[data-sug="' + i + '"]');
    const open = box && box.classList.contains('on') && sugState.i === i && sugState.items.length;
    if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const n = sugState.items.length;
      sugState.act = sugState.act < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (sugState.act + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      box.querySelectorAll('.gdir-si').forEach((r, k) => r.classList.toggle('act', k === sugState.act));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (open) return choose(i, sugState.items[Math.max(0, sugState.act)]);
      if (S.pts.every(p => p.p)) go();
    }
    if (e.key === 'Escape') hideSug(i);
  }
  function choose(i, it) {
    if (!it) return;
    S.pts[i] = { text: it.label + (it.sub && it.kind !== 'coords' && !it.offline ? ', ' + it.sub.split(',')[0] : ''), p: { lat: it.lat, lon: it.lon, label: it.label } };
    hideSug(i);
    renderPts();
    drawMarkers();
    const next = S.pts.findIndex(p => !p.p);
    if (next >= 0) {
      // Show the chosen place so the next point can be picked on the map nearby.
      if (S.map) S.map.flyTo({ center: [it.lon, it.lat], zoom: Math.max(S.map.getZoom(), 13), duration: 1200 });
      const inp = S.panel.querySelector('.gdir-in[data-i="' + next + '"]'); if (inp) inp.focus();
    }
    else go();
  }

  /* ---------- clicks ---------- */
  function onClick(e) {
    const t = e.target.closest('[data-act],[data-mode],[data-pick],[data-rm],[data-route],[data-step],[data-regdel],[data-packroads],[data-regretry],[data-extdel]');
    if (!t) return;
    if (t.dataset.mode) { S.mode = t.dataset.mode; savePrefs(); renderModes(); if (S.pts.every(p => p.p)) go(); return; }
    if (t.dataset.pick) { S.picking = S.picking === +t.dataset.pick ? -1 : +t.dataset.pick; S.wrap.classList.toggle('gdir-picking', S.picking >= 0); renderPts(); if (S.picking >= 0) A.toast('Click the map to set ' + (S.picking === 0 ? 'the start' : S.picking === S.pts.length - 1 ? 'the destination' : 'stop ' + S.picking)); return; }
    if (t.dataset.rm) { S.pts.splice(+t.dataset.rm, 1); renderPts(); drawMarkers(); return; }
    if (t.dataset.route) { select(+t.dataset.route, true); return; }
    if (t.dataset.step) { const loc = JSON.parse(t.dataset.step); if (S.map) S.map.flyTo({ center: loc, zoom: Math.max(S.map.getZoom(), 16), duration: 900 }); return; }
    if (t.dataset.extdel) { deleteExtract(t.dataset.extdel); return; }
    if (t.dataset.regdel) { deleteRegion(t.dataset.regdel); return; }
    if (t.dataset.regretry) { const r = (S.regions || []).find(x => x.id === t.dataset.regretry); if (r) saveRoads({ name: r.name, bbox: r.bbox, packId: r.packId }); return; }
    if (t.dataset.packroads) { const p = (S.packs || []).find(x => x.id === t.dataset.packroads); if (p) saveRoads({ id: 'pack-' + p.id, name: p.name, bbox: p.bbox, packId: p.id }); return; }
    switch (t.dataset.act) {
      case 'close': toggle(false); break;
      case 'addstop': if (S.pts.length < MAX_STOPS + 2) { S.pts.splice(S.pts.length - 1, 0, { text: '', p: null }); renderPts(); drawMarkers(); const inp = S.panel.querySelector('.gdir-in[data-i="' + (S.pts.length - 2) + '"]'); if (inp) inp.focus(); } break;
      case 'swap': S.pts.reverse(); renderPts(); drawMarkers(); if (S.pts.every(p => p.p)) go(); break;
      case 'clear': S.pts = [{ text: '', p: null }, { text: '', p: null }]; S.result = null; S.straight = null; renderPts(); renderOut(); drawMarkers(); syncLayers(); break;
      case 'go': go(); break;
      case 'copy': copySteps(); break;
      case 'saveview': saveView(); break;
      case 'savetrip': saveTrip(); break;
    }
  }

  function onMapClick(e) {
    if (S.picking < 0 || !S.open) return;
    const i = S.picking;
    const lat = e.lngLat.lat, lon = e.lngLat.lng;
    S.pts[i] = { text: lat.toFixed(5) + ', ' + lon.toFixed(5), p: { lat, lon, label: 'Dropped pin' } };
    S.picking = -1; S.wrap.classList.remove('gdir-picking');
    S.pickedEvt = e.originalEvent;   // globe.js runs its own click handler after this one; claimsClick() tells it to skip
    renderPts(); drawMarkers();
    if (S.pts.every(p => p.p)) go();
  }

  /* ---------- routing ---------- */
  async function go() {
    const missing = S.pts.findIndex(p => !p.p);
    if (missing >= 0) {
      renderOut('Choose ' + (missing === 0 ? 'a start' : missing === S.pts.length - 1 ? 'a destination' : 'stop ' + missing) + ' from the suggestions, type “lat, lon”, or pick it on the map with 📍.');
      const inp = S.panel.querySelector('.gdir-in[data-i="' + missing + '"]'); if (inp) inp.focus();
      return;
    }
    if (S.busy) return;
    S.busy = true;
    const out = S.panel.querySelector('#gdir-out');
    out.innerHTML = '<div class="gdir-msg note">⏳ Finding ' + MODE_LABEL[S.mode].split(' ')[1].toLowerCase() + ' routes…</div>';
    try {
      const r = await fetch('/api/globe/route', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: S.mode, offlineOnly: S.offlineOnly, points: S.pts.map(p => p.p) }) });
      const d = await r.json();
      if (d && d.ok) { S.result = d; S.straight = null; S.needRoads = false; S.sel = 0; renderOut(); syncLayers(); fitSelected(); }
      else { S.result = null; S.straight = straightLine(); S.needRoads = !!(d && d.needRoads); renderOut((d && d.error) || 'No route found.', true); syncLayers(); fitPoints(); }
    } catch (err) {
      S.result = null; S.straight = straightLine(); renderOut('Could not reach Moundshroud’s directions service (' + (err.message || err) + ').', true); syncLayers(); fitPoints();
    } finally { S.busy = false; }
  }

  function gcPoints(a, b, steps) {
    const toR = Math.PI / 180, toD = 180 / Math.PI;
    const p1 = [a.lat * toR, a.lon * toR], p2 = [b.lat * toR, b.lon * toR];
    const d = 2 * Math.asin(Math.sqrt(Math.sin((p2[0] - p1[0]) / 2) ** 2 + Math.cos(p1[0]) * Math.cos(p2[0]) * Math.sin((p2[1] - p1[1]) / 2) ** 2));
    if (d < 1e-9) return [[a.lon, a.lat], [b.lon, b.lat]];
    const out = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps, A1 = Math.sin((1 - f) * d) / Math.sin(d), B1 = Math.sin(f * d) / Math.sin(d);
      const x = A1 * Math.cos(p1[0]) * Math.cos(p1[1]) + B1 * Math.cos(p2[0]) * Math.cos(p2[1]);
      const y = A1 * Math.cos(p1[0]) * Math.sin(p1[1]) + B1 * Math.cos(p2[0]) * Math.sin(p2[1]);
      const z = A1 * Math.sin(p1[0]) + B1 * Math.sin(p2[0]);
      out.push([Math.atan2(y, x) * toD, Math.atan2(z, Math.sqrt(x * x + y * y)) * toD]);
    }
    return out;
  }
  function straightLine() {
    const pts = S.pts.map(p => p.p).filter(Boolean);   // a box may be emptied while a route request is in flight
    if (pts.length < 2) return null;
    let coords = [], dist = 0;
    for (let i = 1; i < pts.length; i++) {
      const seg = gcPoints(pts[i - 1], pts[i], 48);
      coords = coords.concat(i > 1 ? seg.slice(1) : seg);
      const toR = Math.PI / 180, a = pts[i - 1], b = pts[i];
      dist += 2 * 6371008.8 * Math.asin(Math.sqrt(Math.sin((b.lat - a.lat) * toR / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin((b.lon - a.lon) * toR / 2) ** 2));
    }
    return { coords, dist };
  }

  function select(i, fit) {
    if (!S.result || !S.result.routes[i]) return;
    S.sel = i;
    renderOut();
    syncLayers();
    if (fit) fitSelected();
  }

  /* ---------- results ---------- */
  function elevSvg(el) {
    const pr = el.profile || [];
    if (pr.length < 2) return '';
    const W = 320, H = 58, maxX = pr[pr.length - 1][0] || 1;
    const lo = Math.min(...pr.map(p => p[1])), hi = Math.max(...pr.map(p => p[1]));
    const span = Math.max(10, hi - lo);
    const pts = pr.map(([x, y]) => (x / maxX * W).toFixed(1) + ',' + (H - 4 - (y - lo) / span * (H - 10)).toFixed(1));
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-label="Elevation profile">' +
      '<polygon points="0,' + H + ' ' + pts.join(' ') + ' ' + W + ',' + H + '" fill="rgba(56,189,248,.18)"/>' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#38bdf8" stroke-width="1.6"/></svg>';
  }

  function renderOut(msg, isErr) {
    const out = S.panel && S.panel.querySelector('#gdir-out');
    if (!out) return;
    let h = '';
    if (msg) h += '<div class="gdir-msg ' + (isErr ? 'err' : 'note') + '">' + (isErr ? '⚠️ ' : '') + esc(msg) + '</div>';
    if (msg && isErr && S.needRoads) h += S.tripJob ? '<div class="gdir-msg note" id="gdir-tripnote">⏳ Saving roads for this trip…</div>'
      : '<button type="button" class="glb-btn on" data-act="savetrip" style="flex:none;width:100%">🛣️ Save roads for this trip</button><div style="font-size:10.5px;color:#94a3b8;margin-top:-3px">Needs internet once. Then these directions work offline.</div>';
    if (S.straight) {
      const kmh = MODE_FALLBACK_KMH[S.mode], est = S.straight.dist * 1.3 / (kmh / 3.6);
      h += '<div class="gdir-card sel" style="--c:#94a3b8"><div class="gdir-ct"><span class="gdir-sw"></span><b>' + fmtDist(S.straight.dist) + '</b><span>straight line</span></div>' +
        '<div class="gdir-via">No road data for this trip. A road trip is usually about 1.3× longer: roughly ' + fmtDur(est) + ' by ' + MODE_LABEL[S.mode].split(' ')[1].toLowerCase() + '.</div></div>';
    }
    const d = S.result;
    if (d) {
      if (d.note) h += '<div class="gdir-msg note">' + esc(d.note) + '</div>';
      d.routes.forEach((r, i) => {
        const s = r.stats, c = COLORS[i % COLORS.length], sel = i === S.sel;
        const tags = [];
        if (i === 0) tags.push('Fastest');
        if (d.routes.length > 1 && s.distanceM === Math.min(...d.routes.map(x => x.stats.distanceM))) tags.push('Shortest');
        if (s.highwayM > 0) tags.push('Highways ' + fmtShortDist(s.highwayM));
        if (s.tollM > 0) tags.push('Likely tolls');
        if (s.ferryM > 0) tags.push('Ferry');
        if (d.offline) tags.push('Offline');
        h += '<div class="gdir-card' + (sel ? ' sel' : '') + '" style="--c:' + c + '" data-route="' + i + '">' +
          '<div class="gdir-ct"><span class="gdir-sw"></span><b>' + fmtDur(s.durationS) + '</b><span>' + fmtDist(s.distanceM) + '</span></div>' +
          '<div class="gdir-via">' + (s.via ? 'via ' + esc(s.via) : 'Route ' + (i + 1)) + ' · arrive ' + esc(fmtEta(s.durationS)) + '</div>' +
          (tags.length ? '<div class="gdir-tags">' + tags.map(t => '<span class="gdir-tag">' + esc(t) + '</span>').join('') + '</div>' : '') +
        '</div>';
        if (sel) h += routeDetail(r, d);
      });
      if (d.source) h += '<div style="font-size:10px;color:#64748b">' + esc(d.source) + '</div>';
    }
    out.innerHTML = h;
  }

  function routeDetail(r, d) {
    const s = r.stats, el = r.elev;
    const kv = [
      ['Distance', fmtDist(s.distanceM)], ['Time', fmtDur(s.durationS)], ['Arrive', fmtEta(s.durationS)],
      ['Mode', MODE_LABEL[d.mode]], ['Average speed', s.avgKmh + ' km/h (' + Math.round(s.avgKmh / 1.609) + ' mph)'], ['Straight line', fmtShortDist(s.straightM) + (s.detour ? ' · ×' + s.detour : '')],
      ['Highways', s.highwayM ? fmtShortDist(s.highwayM) + ' (' + Math.round(s.highwayM / Math.max(1, s.distanceM) * 100) + '%)' : 'none'],
      ['Tolls', s.tollM ? '≈ ' + fmtShortDist(s.tollM) + ' on toll roads' : 'none found'],
      ['Ferries', s.ferryM ? fmtShortDist(s.ferryM) : 'none'],
      ['Turns', String(s.turns)], ['Roundabouts', String(s.roundabouts)], ['Steps', String(s.steps)]
    ];
    if (el) kv.push(['Climb', '↗ ' + el.gain + ' m'], ['Descent', '↘ ' + el.loss + ' m'], ['Elevation', el.min + '–' + el.max + ' m']);
    if (s.fuelL != null) kv.push(['Fuel (est.)', s.fuelL + ' L · ' + (s.fuelL / 3.785).toFixed(1) + ' gal'], ['CO₂ (est.)', s.co2Kg + ' kg']);
    if (s.kcal != null) kv.push(['Energy (est.)', s.kcal.toLocaleString() + ' kcal']);
    if (r.legs && r.legs.length > 1) r.legs.forEach((lg, i) => kv.push([letter(i) + ' → ' + letter(i + 1), fmtShortDist(lg.distance) + ' · ' + fmtDur(lg.duration)]));
    let h = '<div class="gdir-stats">' + kv.map(([l, v]) => '<div><span>' + esc(l) + '</span><b>' + esc(v) + '</b></div>').join('') + '</div>';
    if (s.mainRoads && s.mainRoads.length) h += '<div class="gdir-via" style="white-space:normal">Main roads: ' + s.mainRoads.map(m => esc(m.name) + ' (' + m.km + ' km)').join(', ') + '</div>';
    if (el) h += '<div class="gdir-elev"><div style="display:flex;justify-content:space-between;font-size:10px;color:#94a3b8"><span>Elevation profile</span><span>start ' + el.start + ' m · end ' + el.end + ' m</span></div>' + elevSvg(el) + '</div>';
    else h += '<div style="font-size:10.5px;color:#64748b">Elevation not available' + (d.offline ? ' offline' : ' for this route') + '.</div>';
    h += '<div class="gdir-acts"><b style="font-size:12px;color:#f8fafc;flex:1">Turn-by-turn</b><button type="button" class="glb-btn" data-act="copy" style="padding:3px 8px;font-size:10.5px">📋 Copy</button></div>';
    h += '<div class="gdir-steps">' + r.steps.map(st =>
      '<div class="gdir-step"' + (st.loc ? ' data-step="' + esc(JSON.stringify(st.loc)) + '"' : '') + '><i>' + stepIcon(st) + '</i><div>' + esc(st.text) + '</div>' +
      (st.dist ? '<small>' + fmtShortDist(st.dist) + '</small>' : '') + '</div>').join('') + '</div>';
    return h;
  }

  async function copySteps() {
    const d = S.result, r = d && d.routes[S.sel];
    if (!r) return;
    const lines = [S.pts.map(p => p.text).join(' → '), MODE_LABEL[d.mode] + ' · ' + fmtDist(r.stats.distanceM) + ' · ' + fmtDur(r.stats.durationS), ''];
    r.steps.forEach((st, i) => lines.push((i + 1) + '. ' + st.text + (st.dist ? ' (' + fmtShortDist(st.dist) + ')' : '')));
    try { await navigator.clipboard.writeText(lines.join('\n')); A.toast('Directions copied'); } catch (e) { A.toast('Could not copy directions.'); }
  }

  /* ---------- map drawing ---------- */
  function routesFC() {
    const feats = [];
    if (S.result) S.result.routes.forEach((r, i) => feats.push({ type: 'Feature', properties: { i, sel: i === S.sel ? 1 : 0, color: COLORS[i % COLORS.length] }, geometry: { type: 'LineString', coordinates: r.geometry } }));
    if (S.straight) feats.push({ type: 'Feature', properties: { i: -1, sel: 0, straight: 1, color: '#94a3b8' }, geometry: { type: 'LineString', coordinates: S.straight.coords } });
    return { type: 'FeatureCollection', features: feats };
  }
  function syncLayers() {
    const map = S.map;
    if (!map || !map.isStyleLoaded || !map.getStyle()) return;
    try {
      const rd = S.roadsFC || { type: 'FeatureCollection', features: [] };
      if (map.getSource('gdir-roads')) map.getSource('gdir-roads').setData(rd);
      else {
        map.addSource('gdir-roads', { type: 'geojson', data: rd });
        map.addLayer({ id: 'gdir-roadlines', type: 'line', source: 'gdir-roads', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': ['match', ['get', 'r'], 0, '#f59e0b', 1, '#fcd34d', 2, '#e2e8f0', '#94a3b8'], 'line-width': ['match', ['get', 'r'], 0, 3, 1, 2.2, 2, 1.4, 0.9], 'line-opacity': 0.8 } },
          map.getLayer('gdir-alt') ? 'gdir-alt' : undefined);
      }
      map.setLayoutProperty('gdir-roadlines', 'visibility', S.open && S.showRoads ? 'visible' : 'none');
      const data = routesFC();
      if (map.getSource('gdir-routes')) map.getSource('gdir-routes').setData(data);
      else {
        map.addSource('gdir-routes', { type: 'geojson', data });
        map.addLayer({ id: 'gdir-alt', type: 'line', source: 'gdir-routes', filter: ['all', ['==', ['get', 'sel'], 0], ['!=', ['get', 'straight'], 1]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 5, 'line-opacity': 0.55 } });
        map.addLayer({ id: 'gdir-straight', type: 'line', source: 'gdir-routes', filter: ['==', ['get', 'straight'], 1], paint: { 'line-color': '#e2e8f0', 'line-width': 2.5, 'line-dasharray': [2, 2] } });
        map.addLayer({ id: 'gdir-sel-case', type: 'line', source: 'gdir-routes', filter: ['==', ['get', 'sel'], 1], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#020617', 'line-width': 10, 'line-opacity': 0.85 } });
        map.addLayer({ id: 'gdir-sel', type: 'line', source: 'gdir-routes', filter: ['==', ['get', 'sel'], 1], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 6 } });
      }
    } catch (e) { console.warn('directions layers', e); }
  }
  function drawMarkers() {
    S.markers.forEach(m => m.remove());
    S.markers = [];
    const ml = window.maplibregl;
    if (!S.map || !ml) return;
    const n = S.pts.length;
    S.pts.forEach((pt, i) => {
      if (!pt.p) return;
      const el = document.createElement('div');
      el.className = 'gdir-mk';
      el.style.background = i === 0 ? '#34d399' : i === n - 1 ? '#f43f5e' : '#fbbf24';
      el.textContent = letter(i);
      el.title = pt.text;
      S.markers.push(new ml.Marker({ element: el }).setLngLat([pt.p.lon, pt.p.lat]).addTo(S.map));
    });
  }
  function fitCoords(coords) {
    if (!S.map || !coords.length) return;
    let w = 180, e = -180, s = 90, n = -90;
    for (const [x, y] of coords) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
    const left = S.open && S.panel ? S.panel.offsetWidth + 40 : 40;
    try { S.map.fitBounds([[w, s], [e, n]], { padding: { top: 90, bottom: 120, left, right: 60 }, maxZoom: 16, duration: 1100 }); } catch (err) { }
  }
  const fitSelected = () => { const r = S.result && S.result.routes[S.sel]; if (r) fitCoords(r.geometry); };
  const fitPoints = () => fitCoords(S.straight ? S.straight.coords : S.pts.filter(p => p.p).map(p => [p.p.lon, p.p.lat]));

  /* ---------- offline roads ---------- */
  /* saved roads drawn on the map, so you can see where offline directions work */
  function loadRoadLines() {
    clearTimeout(S.rlT);
    S.rlT = setTimeout(async () => {
      const map = S.map;
      if (!map || !S.open || !S.showRoads) return;
      const z = map.getZoom();
      if (z < 7) { S.roadsFC = null; syncLayers(); setRoadHint('Zoom in to see saved roads.'); return; }
      const b = map.getBounds();
      const q = 's=' + b.getSouth().toFixed(4) + '&n=' + b.getNorth().toFixed(4) + '&w=' + b.getWest().toFixed(4) + '&e=' + b.getEast().toFixed(4) + '&z=' + z.toFixed(1);
      try {
        if (S.rlAbort) S.rlAbort.abort();
        S.rlAbort = new AbortController();
        const d = await fetch('/api/globe/roads/lines?' + q, { signal: S.rlAbort.signal }).then(r => r.json());
        S.roadsFC = d && d.type === 'FeatureCollection' ? d : null;
        syncLayers();
        const n = S.roadsFC ? S.roadsFC.features.length : 0;
        setRoadHint(n ? n.toLocaleString() + ' saved roads in view' + (d.truncated ? ' (main roads only at this zoom)' : '') + '.' : 'No saved roads in this view.');
      } catch (e) { if (e.name !== 'AbortError') setRoadHint('Could not read saved roads.'); }
    }, 350);
  }
  function setRoadHint(t) { const el = S.panel && S.panel.querySelector('#gdir-roadhint'); if (el) el.textContent = t; }
  async function refreshRoads() {
    const list = S.panel && S.panel.querySelector('#gdir-reglist');
    if (!list) return;
    try {
      const [rr, pr] = await Promise.all([fetch('/api/globe/roads').then(r => r.json()), fetch('/api/globe/packs').then(r => r.json()).catch(() => ({ packs: [] }))]);
      S.regions = rr.regions || [];
      S.extracts = rr.extracts || [];
      S.packs = (pr && pr.packs) || [];
    } catch (e) { list.innerHTML = '<div class="small mute">Could not read saved roads.</div>'; return; }
    const covered = new Set(S.regions.map(r => r.packId).filter(Boolean));
    let h = S.regions.map(r => {
      const st = r.state === 'ready' ? '✅ ' + [(r.km || 0).toLocaleString() + ' km of roads', r.level ? esc(r.level) : '', r.bytes ? (r.bytes / 1048576).toFixed(1) + ' MB' : ''].filter(Boolean).join(' · ')
        : r.state === 'running' ? '⏳ ' + esc(r.note || 'Downloading roads…') : '⚠️ ' + esc(r.error || 'failed');
      return '<div class="gdir-reg"><div><b>' + esc(r.name) + '</b><small>' + st + '</small></div>' +
        (r.state === 'error' ? '<button type="button" class="glb-btn" data-regretry="' + esc(r.id) + '" style="padding:2px 6px;font-size:10.5px">Retry</button>' : '') +
        '<button type="button" class="glb-btn" data-regdel="' + esc(r.id) + '" style="padding:2px 6px;font-size:10.5px" title="Delete saved roads">🗑️</button></div>';
    }).join('');
    const missing = S.packs.filter(p => !covered.has(p.id));
    if (missing.length) h += '<div style="margin-top:7px;font-size:10.5px;color:#94a3b8">Offline map regions without roads:</div>' + missing.map(p =>
      '<div class="gdir-reg"><div><b>' + esc(p.name) + '</b><small>map tiles only</small></div><button type="button" class="glb-btn" data-packroads="' + esc(p.id) + '" style="padding:2px 7px;font-size:10.5px">🛣️ Save roads</button></div>').join('');
    const ex = S.extracts || [];
    if (ex.length) h += '<div style="margin-top:7px;font-size:10.5px;color:#94a3b8">Downloaded road files (Geofabrik .osm.pbf, reused for new areas inside them):</div>' + ex.map(x =>
      '<div class="gdir-reg"><div><b>' + esc(x.file) + '</b><small>' + (x.bytes / 1048576).toFixed(0) + ' MB</small></div><button type="button" class="glb-btn" data-extdel="' + esc(x.file) + '" style="padding:2px 6px;font-size:10.5px" title="Delete this road file (your saved roads stay)">🗑️</button></div>').join('');
    if (!h) h = '<div style="margin-top:6px;font-size:11px;color:#94a3b8">No offline roads yet. Zoom to a city or region and press “Save roads for this map view”.</div>';
    list.innerHTML = h;
    clearTimeout(S.rpoll);
    const ready = S.regions.filter(r => r.state === 'ready').length;
    if (ready !== S.readyCount) { S.readyCount = ready; loadRoadLines(); }
    if (S.tripJob && S.tripJob !== 'starting') {
      const tr = S.regions.find(r => r.id === S.tripJob), note = S.panel.querySelector('#gdir-tripnote');
      if (!tr || tr.state === 'error') { S.tripJob = null; renderOut('Saving roads for this trip failed: ' + ((tr && tr.error) || 'the job was lost') + '.', true); }
      else if (tr.state === 'ready') { S.tripJob = null; S.needRoads = false; go(); }
      else if (note) note.textContent = '⏳ ' + (tr.note || 'Saving roads for this trip…');
    }
    if (S.regions.some(r => r.state === 'running') && S.open) S.rpoll = setTimeout(refreshRoads, 2500);
  }
  async function saveRoads(body) {
    try {
      const r = await fetch('/api/globe/roads/download', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!d.ok) { A.toast(d.error || 'Could not start the road download.', 6000); return null; }
      A.toast('Saving ' + d.level + ' for “' + (body.name || 'this area') + '” (' + (d.km2 || 0).toLocaleString() + ' km²)…');
      S.panel.querySelector('#gdir-roads').open = true;
      refreshRoads();
      return d;
    } catch (e) { A.toast('Could not start the road download.'); return null; }
  }
  function saveView() {
    if (!S.map) return;
    const b = S.map.getBounds();
    const bbox = { south: Math.max(-85, b.getSouth()), north: Math.min(85, b.getNorth()), west: Math.max(-180, b.getWest()), east: Math.min(180, b.getEast()) };
    const c = S.map.getCenter();
    const near = S.pts.find(p => p.p);
    saveRoads({ name: near ? 'Around ' + near.text.split(',')[0] : 'Area at ' + c.lat.toFixed(2) + ', ' + c.lng.toFixed(2), bbox });
  }
  function saveTrip() {
    const pts = S.pts.filter(p => p.p);
    if (pts.length < 2) return;
    let s = 90, n = -90, w = 180, e = -180;
    for (const p of pts) { s = Math.min(s, p.p.lat); n = Math.max(n, p.p.lat); w = Math.min(w, p.p.lon); e = Math.max(e, p.p.lon); }
    const m = Math.max(0.05, (n - s) * 0.15, (e - w) * 0.15);
    const bbox = { south: Math.max(-85, s - m), north: Math.min(85, n + m), west: Math.max(-180, w - m), east: Math.min(180, e + m) };
    // typed "lat, lon" points and dropped pins have no place name: name the trip by its first point's position
    const nm = pt => /^-?\d/.test(pt.text || '') ? '' : (pt.text || '').split(',')[0].trim();
    const a = nm(pts[0]), z = nm(pts[pts.length - 1]);
    S.tripJob = 'starting';
    renderOut(S.panel.querySelector('#gdir-out .gdir-msg.err') ? S.panel.querySelector('#gdir-out .gdir-msg.err').textContent.replace(/^⚠️ /, '') : '', true);
    saveRoads({ name: a && z ? a + ' to ' + z : 'Trip near ' + pts[0].p.lat.toFixed(2) + ', ' + pts[0].p.lon.toFixed(2), bbox })
      .then(d => { S.tripJob = d ? d.id : null; if (!d) renderOut('Could not start saving roads for this trip.', true); });
  }
  async function deleteExtract(file) {
    const ok = await A.confirm('Delete the downloaded road file ' + file + '? Saved roads stay. Saving new areas inside it downloads it again.', { title: 'Delete road file' });
    if (!ok) return;
    try { await fetch('/api/globe/roads/extract/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file }) }); } catch (e) { }
    refreshRoads();
  }
  async function deleteRegion(id) {
    const ok = await A.confirm('Delete these saved offline roads? Offline directions there stop working until you save them again.', { title: 'Delete offline roads' });
    if (!ok) return;
    try { await fetch('/api/globe/roads/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }); } catch (e) { }
    refreshRoads();
  }

  /* ---------- public ---------- */
  function toggle(force) {
    if (!S.wrap) return;
    build();
    S.open = force == null ? !S.open : !!force;
    S.panel.classList.toggle('on', S.open);
    const btn = S.wrap.querySelector('#glb-dir-btn');
    if (btn) btn.classList.toggle('on', S.open);
    syncLayers();
    if (!S.open) { S.picking = -1; S.wrap.classList.remove('gdir-picking'); clearTimeout(S.rpoll); return; }
    loadRoadLines();
    const first = S.pts.findIndex(p => !p.p);
    if (first >= 0) { const inp = S.panel.querySelector('.gdir-in[data-i="' + first + '"]'); if (inp) setTimeout(() => inp.focus(), 30); }
    if (S.panel.querySelector('#gdir-roads').open) refreshRoads();
  }
  function attach(map, wrap) {
    S.map = map; S.wrap = wrap;
    build();
    map.on('click', onMapClick);
    map.on('moveend', loadRoadLines);
    const hover = on => () => { if (S.result) map.getCanvas().style.cursor = on ? 'pointer' : ''; };
    map.on('mouseenter', 'gdir-alt', hover(true));
    map.on('mouseleave', 'gdir-alt', hover(false));
    map.on('click', 'gdir-alt', e => { const f = e.features && e.features[0]; if (f && S.picking < 0) select(+f.properties.i, false); });
  }
  /* open the panel with places filled in, e.g. A.globeDirections.plan({lat,lon,label}, {lat,lon,label}) */
  function plan(from, to, mode) {
    toggle(true);
    if (mode in MODE_LABEL) { S.mode = mode; renderModes(); }
    const fill = p => p && Number.isFinite(p.lat) ? { text: p.label || p.lat.toFixed(5) + ', ' + p.lon.toFixed(5), p: { lat: p.lat, lon: p.lon, label: p.label || '' } } : { text: '', p: null };
    S.pts = [fill(from), fill(to)];
    renderPts(); drawMarkers();
    if (S.pts.every(p => p.p)) go();
  }

  /* globe.js asks before opening its inspector: a pending pick or a click on a route line belongs to directions. */
  function claimsClick(e) {
    if (!S.open) return false;
    if (S.picking >= 0 || (S.pickedEvt && e.originalEvent === S.pickedEvt)) return true;
    try { return !!(S.map.getLayer('gdir-alt') && S.map.queryRenderedFeatures(e.point, { layers: ['gdir-alt', 'gdir-sel'] }).length); } catch (err) { return false; }
  }

  A.globeDirections = { attach, sync: syncLayers, toggle, plan, claimsClick, _s: S };
})();
