// Sheet music shelf: about 7,600 scores by 360 composers, all on this PC. Two free sources (see scripts/build-sheetmusic.js):
// the Mutopia Project's engraved editions and the public-domain MuseScore scores of PDMX. Each score opens at once as
// sheet music (the Composer's own staff drawing, read-only here), plays through the Composer's instruments, can be
// downloaded as a .mid file, and opens in Studio > Composer to edit. It opens from the Library, the Music tab and the Composer.
// Storage: catalog.json plus one pack per composer (packs/<id>.bin). Each MIDI file sits gzipped inside its pack and is
// read with an HTTP byte range, then unzipped here with DecompressionStream.
(() => {
  const BASE = '/web/data/sheetmusic/';
  const esc2 = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ');
  const MB = kb => kb < 1024 ? Math.max(1, Math.round(kb)) + ' KB' : (kb / 1024).toFixed(1) + ' MB';
  const lsj = (k, d) => { try { return JSON.parse(ls.get(k, '')) || d; } catch (e) { return d; } };
  /* piece fields (catalog.json v2): composer id, title, catalogue no., instruments, source, source id/url, licence, year or seconds, files */
  const P = { c: 0, t: 1, op: 2, inst: 3, src: 4, sid: 5, lic: 6, y: 7, files: 8 };
  let data = null, loading = null, ov = null, view = null, cur = null, curFile = 0, q = '', who = ls.get('sm_who', ''), srcF = ls.get('sm_src', ''), sort = ls.get('sm_sort', 'composer'), shown = 0, list = [], qT = 0, busy = 0;
  const favs = new Set(lsj('sm_favs', [])), recent = lsj('sm_recent', []);
  const saveFavs = () => ls.set('sm_favs', JSON.stringify([...favs])), keyOf = p => p[P.c] + ':' + p[P.src] + ':' + p[P.sid] + ':' + p[P.t];
  let widened = '';
  const PAGE = 250, GREAT = ['BachJS', 'MozartWA', 'BeethovenLv', 'ChopinFF', 'LisztF', 'HandelGF', 'HaydnFJ', 'SchubertF', 'SchumannR', 'MendelssohnF', 'BrahmsJ', 'TchaikovskyPI', 'DvorakA', 'GriegE', 'DebussyC', 'RachmaninoffS', 'VivaldiA'];

  /* ------------------------------------------------------------ the catalogue (fetched once, kept; prefetched when the app is idle) */
  const load = () => data ? Promise.resolve(data) : loading || (loading = fetch(BASE + 'catalog.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(d => {
    if (!Array.isArray(d.pieces) || d.v !== 2) throw new Error('The sheet music catalogue is in an old format. Rebuild it with scripts/build-sheetmusic.js.');
    const comps = new Map((d.composers || []).map(c => [c.id, c]));
    d.pieces.forEach((p, i) => { const c = comps.get(p[P.c]) || { name: p[P.c] }; p.i = i; p.cn = c.name; p.k = fold(p[P.t] + ' ' + c.name + ' ' + p[P.op] + ' ' + p[P.inst]); });
    data = { ...d, comps, byKey: new Map(d.pieces.map(p => [keyOf(p), p])) }; loading = null; return data;
  }).catch(e => { loading = null; throw e; }));
  const idle = window.requestIdleCallback || (f => setTimeout(f, 1500));
  setTimeout(() => idle(() => load().catch(() => { })), 6000);

  /* ------------------------------------------------------------ one MIDI file out of its pack */
  const MID = new Map();
  async function midiOf(p, i) {
    const f = p[P.files][i] || p[P.files][0], k = p[P.c] + ':' + f[0];
    if (MID.has(k)) return MID.get(k);
    const r = await fetch(BASE + 'packs/' + encodeURIComponent(p[P.c]) + '.bin', { headers: { Range: 'bytes=' + f[0] + '-' + (f[0] + f[1] - 1) } });
    if (!r.ok) throw new Error('That score could not be read (HTTP ' + r.status + ').');
    let gz = new Uint8Array(await r.arrayBuffer()); if (r.status === 200) gz = gz.slice(f[0], f[0] + f[1]);
    const out = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if (MID.size > 40) MID.delete(MID.keys().next().value); MID.set(k, out); return out;
  }

  /* ------------------------------------------------------------ page */
  const CSS = `
#smsc{position:absolute;left:0;right:0;bottom:0;top:31px;z-index:50;background:var(--bg);display:none;flex-direction:column}
#smsc .sm-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:9px 14px;border-bottom:1px solid var(--line);background:var(--panel);flex:none}
#smsc .sm-top b.sm-h{font-size:16.5px}#smsc .sm-top input[type=search]{flex:1;min-width:220px}
#smsc .sm-shell{flex:1;min-height:0;display:grid;grid-template-columns:230px minmax(280px,400px) minmax(0,1fr)}
#smsc .sm-side{border-right:1px solid var(--line);background:var(--panel);overflow:auto;padding:8px 6px 30px}
#smsc .sm-eh{font-size:10.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--mute);padding:10px 10px 3px}
#smsc .sm-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:8px;padding:5px 9px;color:var(--fg,var(--text));font-size:13px;cursor:pointer}
#smsc .sm-nav:hover{background:var(--panel2)}#smsc .sm-nav.on{background:color-mix(in srgb,var(--acc) 16%,var(--panel2));border-color:color-mix(in srgb,var(--acc) 45%,var(--line));font-weight:600}
#smsc .sm-nav small{font-size:11px;color:var(--mute);flex:none}#smsc .sm-nav span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#smsc .sm-list{border-right:1px solid var(--line);overflow:auto;min-width:0}
#smsc .sm-lh{position:sticky;top:0;z-index:1;background:var(--bg);padding:7px 12px;border-bottom:1px solid var(--line);font-size:12px;color:var(--mute);display:flex;gap:8px;align-items:center}
#smsc .sm-row{display:flex;gap:8px;align-items:flex-start;padding:8px 12px;border-bottom:1px solid var(--line);cursor:pointer}
#smsc .sm-row:hover{background:var(--panel2)}#smsc .sm-row.on{background:color-mix(in srgb,var(--acc) 14%,transparent)}
#smsc .sm-row .sm-t{flex:1;min-width:0}#smsc .sm-row b{display:block;font-size:13.5px;line-height:1.3;font-weight:600}
#smsc .sm-meta{font-size:11.5px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#smsc .sm-tag{display:inline-block;font-size:10px;padding:0 5px;border-radius:5px;border:1px solid var(--line);color:var(--mute);margin-left:4px;vertical-align:1px}
#smsc .sm-star{background:none;border:0;cursor:pointer;font-size:15px;color:var(--mute);padding:0 2px;line-height:1}#smsc .sm-star.on{color:#f5b301}
#smsc .sm-more{display:block;margin:12px auto 30px}
#smsc .sm-view{display:flex;flex-direction:column;min-width:0;min-height:0}
#smsc .sm-vh{padding:10px 14px 8px;border-bottom:1px solid var(--line);background:var(--panel);flex:none}
#smsc .sm-vh h3{margin:0;font-size:17px;line-height:1.3}#smsc .sm-vh .sm-meta{white-space:normal}
#smsc .sm-acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:7px}
#smsc .sm-acts select{max-width:260px}
#smsc .sm-big{font-size:14px;padding:6px 14px;font-weight:600}
#smsc .sm-score{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
#smsc .sm-empty{margin:auto;text-align:center;color:var(--mute);padding:30px;max-width:480px;line-height:1.6}
#smsc .cmp-view #cplay,#smsc .cmp-view #cplayhere,#smsc .cmp-view .cmp-name,#smsc .cmp-view #csaved{display:none}
#smsc .cmp-view .cmp-head{justify-content:flex-end;margin-bottom:4px}
#smsc.sm-wide .sm-shell{grid-template-columns:0 0 minmax(0,1fr)}#smsc.sm-wide .sm-side,#smsc.sm-wide .sm-list{visibility:hidden;overflow:hidden;border:0}
@media (max-width:1180px){#smsc .sm-shell{grid-template-columns:200px minmax(240px,320px) minmax(0,1fr)}}
@media (max-width:900px){#smsc.sm-wide .sm-shell{grid-template-rows:0 0 minmax(0,1fr)}#smsc .sm-shell{grid-template-columns:1fr;grid-template-rows:auto minmax(160px,34%) minmax(0,1fr)}#smsc .sm-side{max-height:96px;display:flex;flex-wrap:nowrap;overflow-x:auto;gap:4px;padding:6px}#smsc .sm-eh{display:none}#smsc .sm-nav{width:auto;flex:none}}`;

  function build() {
    if (ov) return;
    const st = document.createElement('style'); st.id = 'smscss'; st.textContent = CSS; document.head.appendChild(st);
    ov = document.createElement('div'); ov.id = 'smsc';
    ov.innerHTML = '<div class="sm-top"><b class="sm-h">🎼 Sheet music</b><span class="small mute" id="smn">Loading…</span>' +
      '<input id="smq" type="search" placeholder="Search 7,600 scores: a composer, a piece, an opus or BWV number, an instrument (try nocturne, BWV 846, moonlight, violin)" autocomplete="off">' +
      '<select id="smf" title="Which editions"><option value="">All editions</option><option value="m">Engraved editions (Mutopia)</option><option value="p">Community scores (MuseScore)</option></select>' +
      '<select id="sms" title="Sort"><option value="composer">By composer</option><option value="title">By title</option><option value="short">Shortest first</option><option value="long">Longest first</option></select>' +
      '<button class="ib" id="smx" title="Close (Esc)">← Close</button></div>' +
      '<div class="sm-shell"><aside class="sm-side" id="smw"></aside><div class="sm-list" id="sml"></div>' +
      '<section class="sm-view"><div class="sm-vh" id="smvh"></div><div class="sm-score" id="smscore"><div class="sm-empty">Pick a piece on the left.<br>It opens here as sheet music, ready to play.</div></div></section></div>';
    (document.getElementById('oswin') || document.body).appendChild(ov);
    const $ = id => ov.querySelector('#' + id);
    $('smq').value = q; $('smf').value = srcF; $('sms').value = sort;
    $('smq').oninput = e => { q = e.target.value; clearTimeout(qT); qT = setTimeout(() => paintList(true), 90); };
    $('smq').onkeydown = e => { if (e.key !== 'Enter') return; clearTimeout(qT); q = e.target.value; paintList(true); if (list[0]) pick(list[0], true); };
    $('smf').onchange = e => { srcF = e.target.value; ls.set('sm_src', srcF); paintSide(); paintList(true); };
    $('sms').onchange = e => { sort = e.target.value; ls.set('sm_sort', sort); paintList(true); };
    $('smx').onclick = close;
    $('smw').onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; who = b.dataset.w; ls.set('sm_who', who); paintSide(); paintList(true); };
    $('sml').onclick = e => {
      const st2 = e.target.closest('[data-star]'); if (st2) { e.stopPropagation(); return toggleFav(data.pieces[+st2.dataset.star], st2); }
      if (e.target.closest('#smmore')) return paintList(false);
      const r = e.target.closest('[data-p]'); if (r) pick(data.pieces[+r.dataset.p], true);
    };
    $('smvh').onclick = e => {
      const b = e.target.closest('[data-a]'); if (!b || !cur) return;
      const a = b.dataset.a;
      if (a === 'play') return view && (view.isPlaying() ? view.stop() : view.play());
      if (a === 'start') return view && view.play(0);
      if (a === 'edit') return openInComposer();
      if (a === 'dl') return download();
      if (a === 'fav') return toggleFav(cur, b);
      if (a === 'wide') return setWide(!ov.classList.contains('sm-wide'));
    };
    $('smvh').onchange = e => {
      if (e.target.id === 'smmv' && cur) show(cur, +e.target.value, true);
      if (e.target.id === 'smreal') { ls.set('cmp_sampled', e.target.checked ? '1' : '0'); if (view && view.isPlaying()) view.play(); }
    };
    $('smvh').oninput = e => { if (e.target.id === 'smvol' && A.midiSynth) A.midiSynth.setVolume(+e.target.value); };
    if (ls.get('sm_wide', '0') === '1') ov.classList.add('sm-wide');
    document.addEventListener('keydown', e => {
      if (!isOpen() || e.target.closest?.('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === 'w' || e.key === 'W') && cur) { e.preventDefault(); setWide(!ov.classList.contains('sm-wide')); }
      else if (e.key === '/') { e.preventDefault(); setWide(false); ov.querySelector('#smq').focus(); }
    });
  }
  const isOpen = () => !!ov && ov.style.display === 'flex';
  function setWide(on) { ov.classList.toggle('sm-wide', on); ls.set('sm_wide', on ? '1' : '0'); paintHead(); }

  /* ------------------------------------------------------------ left: composers by era, plus favourites and recent */
  function paintSide() {
    if (!data) return;
    const n = {}; let all = 0; data.pieces.forEach(p => { if (srcF && p[P.src] !== srcF) return; n[p[P.c]] = (n[p[P.c]] || 0) + 1; all++; });
    const nav = (w, label, count, title) => '<button class="sm-nav' + (who === w ? ' on' : '') + '" data-w="' + esc2(w) + '"' + (title ? ' title="' + esc2(title) + '"' : '') + '><span>' + label + '</span><small>' + count + '</small></button>';
    let h = nav('', '♪ All composers', all.toLocaleString()) + nav('*fav', '★ Favourites', favs.size) + nav('*recent', '🕒 Recently opened', recent.length);
    /* the names most people come for, first; every composer is also in the list by era below */
    const great = GREAT.map(id => data.comps.get(id)).filter(c => c && n[c.id]);
    if (great.length) h += '<div class="sm-eh">Great composers</div>' + great.map(c => nav(c.id, esc2(c.name), n[c.id], c.name + (c.dates ? ' (' + c.dates + ')' : ''))).join('');
    let era = '';
    data.composers.forEach(c => { if (!n[c.id]) return; if (c.era !== era) { era = c.era; h += '<div class="sm-eh">' + esc2(era) + '</div>'; } h += nav(c.id, esc2(c.name), n[c.id], c.name + (c.dates ? ' (' + c.dates + ')' : '')); });
    ov.querySelector('#smw').innerHTML = h;
    const on = ov.querySelector('#smw .on'); if (on) try { on.scrollIntoView({ block: 'nearest' }); } catch (e) { }
  }

  /* ------------------------------------------------------------ middle: the pieces */
  function filtered() {
    const words = fold(q).split(/\s+/).filter(Boolean);
    let base = data.pieces;
    if (who === '*fav') base = base.filter(p => favs.has(keyOf(p)));
    else if (who === '*recent') base = recent.map(k => data.byKey.get(k)).filter(Boolean);
    else if (who) base = base.filter(p => p[P.c] === who);
    let out = base.filter(p => (!srcF || p[P.src] === srcF) && words.every(w => p.k.includes(w)));
    /* a search that finds nothing under the chosen composer looks through every composer instead */
    widened = '';
    if (!out.length && words.length && who && who[0] !== '*') { widened = (data.comps.get(who) || {}).name || who; out = data.pieces.filter(p => (!srcF || p[P.src] === srcF) && words.every(w => p.k.includes(w))); }
    const kb = p => p[P.files].reduce((a, f) => a + f[2], 0);
    if (who === '*recent') return out;
    if (sort === 'title') out.sort((a, b) => a[P.t].localeCompare(b[P.t]));
    else if (sort === 'short') out.sort((a, b) => kb(a) - kb(b));
    else if (sort === 'long') out.sort((a, b) => kb(b) - kb(a));
    else { const ord = new Map(data.composers.map((c, i) => [c.id, i])); out.sort((a, b) => (ord.get(a[P.c]) - ord.get(b[P.c])) || (a[P.src] === b[P.src] ? 0 : a[P.src] === 'm' ? -1 : 1) || a[P.t].localeCompare(b[P.t], 'en', { numeric: true })); }
    return out;
  }
  function row(p) {
    const n = p[P.files].length, meta = [p[P.op], p[P.inst], n > 1 ? n + ' movements' : ''].filter(Boolean).join(' · ');
    return '<div class="sm-row' + (cur === p ? ' on' : '') + '" data-p="' + p.i + '"><div class="sm-t"><b>' + esc2(p[P.t]) + '</b><div class="sm-meta">' + (who && who[0] !== '*' ? '' : esc2(p.cn) + (meta ? ' · ' : '')) + esc2(meta) +
      '<span class="sm-tag">' + (p[P.src] === 'm' ? 'engraved' : 'community') + '</span></div></div><button class="sm-star' + (favs.has(keyOf(p)) ? ' on' : '') + '" data-star="' + p.i + '" title="Favourite">' + (favs.has(keyOf(p)) ? '★' : '☆') + '</button></div>';
  }
  function paintList(reset) {
    if (!data) return;
    const el = ov.querySelector('#sml');
    if (reset) { list = filtered(); shown = 0; el.scrollTop = 0; }
    const more = list.slice(shown, shown + PAGE); shown += more.length;
    const head = (widened ? '<div class="sm-lh" style="position:static;color:var(--fg,var(--text))">Nothing by ' + esc2(widened) + ' matches, so these are from every composer.</div>' : '') + '<div class="sm-lh"><span>' + list.length.toLocaleString() + ' score' + (list.length === 1 ? '' : 's') + (q ? ' for “' + esc2(q) + '”' : '') + '</span></div>';
    const body = more.map(row).join(''), tail = shown < list.length ? '<button class="ib sm-more" id="smmore">Show ' + Math.min(PAGE, list.length - shown) + ' more of ' + (list.length - shown).toLocaleString() + '</button>' : '';
    if (reset || !el.querySelector('.sm-lh')) el.innerHTML = head + (list.length ? body : '<div class="sm-empty">Nothing matches. Try a surname, or fewer words.' + (srcF ? '<br>The edition filter at the top is on.' : '') + (who ? '<br>Only one composer is chosen on the left.' : '') + '</div>') + tail;
    else { const m = el.querySelector('#smmore'); if (m) m.remove(); el.insertAdjacentHTML('beforeend', body + tail); }
    /* more rows arrive by themselves as the list is scrolled near its end */
    const mm = el.querySelector('#smmore'); if (mm && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); paintList(false); } }, { root: el, rootMargin: '300px' }); io.observe(mm); }
  }
  function toggleFav(p, btn) {
    const k = keyOf(p); if (favs.has(k)) favs.delete(k); else favs.add(k); saveFavs();
    ov.querySelectorAll('[data-star="' + p.i + '"]').forEach(b => { b.classList.toggle('on', favs.has(k)); b.textContent = favs.has(k) ? '★' : '☆'; });
    if (cur === p) paintHead(); paintSide();
  }

  /* ------------------------------------------------------------ right: the score itself */
  /* where the score came from, as text (the app never sends you out to a website) */
  function srcLink(p) {
    if (p[P.src] === 'm') return 'Mutopia Project edition no. ' + esc2(p[P.sid]) + (p[P.y] ? ', ' + esc2(p[P.y]) : '');
    const id = /(\d+)$/.exec(String(p[P.sid] || '')); return 'MuseScore community score' + (id ? ' no. ' + id[1] : '') + ', from the PDMX collection';
  }
  function paintHead(state) {
    const p = cur, el = ov.querySelector('#smvh'); if (!p) { el.innerHTML = ''; return; }
    const n = p[P.files].length, c = data.comps.get(p[P.c]) || {}, playing = view && view.isPlaying(), fav = favs.has(keyOf(p));
    el.innerHTML = '<h3>' + esc2(p[P.t]) + '</h3><div class="sm-meta">' + esc2(c.name || p.cn) + (c.dates ? ' (' + esc2(c.dates) + ')' : '') + (p[P.op] ? ' · ' + esc2(p[P.op]) : '') + (p[P.inst] ? ' · ' + esc2(p[P.inst]) : '') + '</div>' +
      '<div class="sm-acts"><button class="pri sm-big" data-a="play" id="smplay"' + (state === 'loading' ? ' disabled' : '') + '>' + (state === 'loading' ? '⏳ Opening…' : playing ? '⏹ Stop' : '▶ Play') + '</button><button class="ib" data-a="start" title="Play from the beginning">⏮ From the start</button>' +
      (n > 1 ? '<select id="smmv" title="Movement or part">' + p[P.files].map((f, i) => '<option value="' + i + '"' + (i === curFile ? ' selected' : '') + '>' + (i + 1) + '. ' + esc2(f[3] || 'Part ' + (i + 1)) + '</option>').join('') + '</select>' : '') +
      '<button class="ib" data-a="edit" title="Open this score in Studio > Composer, where every note can be changed">✏️ Open in Composer</button><button class="ib" data-a="dl" title="Save the MIDI file to Downloads">⬇ MIDI</button>' +
      (A.midiSynth ? '<label class="small mute" title="Sampled instruments: piano, strings, winds, brass, voices and more (GeneralUser GS). Off: the simple built-in sounds."><input type="checkbox" id="smreal"' + (ls.get('cmp_sampled', '1') === '1' ? ' checked' : '') + '> Real instruments</label><label class="small mute" title="Volume">🔊 <input type="range" id="smvol" min="0" max="2" step=".05" value="' + A.midiSynth.volume() + '" style="width:80px;vertical-align:middle"></label>' : '') +
      '<button class="ib" data-a="fav" title="Favourite">' + (fav ? '★ Favourite' : '☆ Favourite') + '</button>' +
      '<button class="ib" data-a="wide" title="Give the score the whole width (W)">' + (ov.classList.contains('sm-wide') ? '☰ Show the lists' : '⇔ Wide score') + '</button>' +
      '<span class="small mute sm-src">' + srcLink(p) + ' · ' + esc2(p[P.lic] || 'Public domain') + '</span></div>';
  }
  /* open a piece: the score appears at once and, when asked, starts playing */
  async function pick(p, autoplay) { curFile = 0; return show(p, 0, autoplay); }
  async function show(p, fi, autoplay) {
    const my = ++busy; cur = p; curFile = fi;
    ov.querySelectorAll('#sml .sm-row.on').forEach(r => r.classList.remove('on')); const r = ov.querySelector('#sml [data-p="' + p.i + '"]'); if (r) r.classList.add('on');
    ls.set('sm_last', keyOf(p) + '\n' + fi);
    const k = keyOf(p), at = recent.indexOf(k); if (at >= 0) recent.splice(at, 1); recent.unshift(k); recent.length = Math.min(recent.length, 60); ls.set('sm_recent', JSON.stringify(recent));
    if (view) view.stop();
    paintHead('loading');
    try {
      const buf = await midiOf(p, fi); if (my !== busy) return;
      const f = p[P.files][fi], name = p[P.t] + (p[P.files].length > 1 ? ' (' + (f[3] || 'part ' + (fi + 1)) + ')' : '');
      const fixed = played(buf), sc = A.composer.scoreFromMidi(fixed, name.slice(0, 40));
      sc.name = name.length > 40 ? name.slice(0, 39) + '…' : name;
      if (sc._mid) sc._mid.buf = fixed;
      const host = ov.querySelector('#smscore');
      if (!view || !host.contains(view.el)) { host.innerHTML = ''; view = A.composer.view(host, { score: sc, onState: () => { if (cur) paintHead(); }, onEnd: () => { if (cur && curFile < cur[P.files].length - 1) show(cur, curFile + 1, true); } }); view.el = host.lastChild; }
      else view.open(sc);
      paintHead();
      if (autoplay) setTimeout(() => { if (my === busy && view) view.play(0); }, 60);
    } catch (e) {
      if (my !== busy) return;
      paintHead(); ov.querySelector('#smscore').innerHTML = '<div class="sm-empty">This score could not be opened: ' + esc2(e.message || e) + '</div>'; view = null;
    }
  }
  /* staves that only name their instrument ("Violino I", "Soprano") are given that instrument (midi-synth.js) */
  const played = buf => { try { return A.midiSynth ? A.midiSynth.retarget(buf).buf : buf; } catch (e) { return buf; } };
  async function download() {
    try {
      const buf = await midiOf(cur, curFile), f = cur[P.files][curFile];
      const nm = (cur.cn.split(' ').pop() + ' - ' + cur[P.t] + (cur[P.files].length > 1 ? ' - ' + (f[3] || curFile + 1) : '')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) + '.mid';
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'audio/midi' })); a.download = nm; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      A.toast('Saved ' + nm + ' to your Downloads folder.');
    } catch (e) { A.toast('Could not save the MIDI file: ' + (e.message || e)); }
  }
  async function openInComposer() {
    try {
      const buf = played(await midiOf(cur, curFile)), f = cur[P.files][curFile];
      const sc = A.composer.scoreFromMidi(buf, (cur[P.t] + (cur[P.files].length > 1 ? ' (' + (f[3] || curFile + 1) + ')' : '')).slice(0, 40));
      close(); A.composer.edit(sc);
      A.toast('Opened ' + cur[P.t] + ' in the Composer as a new score. Change any note; your copy saves itself.');
    } catch (e) { A.toast('Could not open it in the Composer: ' + (e.message || e)); }
  }

  /* ------------------------------------------------------------ open and close */
  async function open(arg) {
    build();
    const bar = document.getElementById('oswbar'); ov.style.top = (bar ? bar.offsetHeight : 31) + 'px'; ov.style.display = 'flex';
    if (typeof arg === 'string') { who = arg; q = ''; ov.querySelector('#smq').value = ''; }
    else if (arg && arg.q != null) { q = arg.q; ov.querySelector('#smq').value = q; }
    try { await load(); }
    catch (e) { ov.querySelector('#sml').innerHTML = '<div class="sm-empty">The sheet music catalogue could not be read: ' + esc2(e.message || e) + '</div>'; return; }
    if (who && who[0] !== '*' && !data.comps.has(who)) who = '';
    const total = data.pieces.length;
    ov.querySelector('#smn').textContent = total.toLocaleString() + ' scores · ' + data.composers.length + ' composers · ' + MB(data.packKB || 0) + ' on this PC';
    ov.querySelector('#smq').placeholder = 'Search ' + total.toLocaleString() + ' scores: a composer, a piece, an opus or BWV number, an instrument (try nocturne, BWV 846, moonlight, violin)';
    paintSide(); paintList(true);
    /* the sampled instruments start loading now, so the first Play is quick */
    if (A.midiSynth && ls.get('cmp_sampled', '1') === '1') A.midiSynth.init().catch(() => { });
    /* the last piece opened (or a famous first one) is on the stand straight away, ready for Play */
    if (!cur) {
      const last = String(ls.get('sm_last', '')).split('\n'), p = data.byKey.get(last[0]);
      const first = p || data.pieces.find(x => x[P.c] === 'BachJS' && x[P.src] === 'm' && /praeludium i$/i.test(x[P.t]) && /piano/i.test(x[P.inst])) || data.pieces.find(x => x[P.c] === 'BeethovenLv' && /elise/i.test(x[P.t])) || data.pieces[0];
      if (first) show(first, p ? Math.min(+last[1] || 0, first[P.files].length - 1) : 0, false);
    } else paintHead();
    if (!matchMedia('(max-width:900px)').matches) ov.querySelector('#smq').focus();
  }
  function close() { if (view) view.stop(); if (ov) ov.style.display = 'none'; }

  /* the Music tab's sidebar carries a door (built in music-lib.js) */
  function hookMusic() {
    const M = document.getElementById('p-music'); if (!M || M._smsHooked) return; M._smsHooked = 1;
    M.addEventListener('click', e => { if (e.target.closest('#mlsm')) { e.preventDefault(); e.stopPropagation(); open(); } }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hookMusic); else hookMusic();

  /* Esc (main.js A.escape): first the wide score goes back to the lists, then the shelf closes */
  const escape = () => { if (ov && ov.classList.contains('sm-wide')) setWide(false); else close(); };
  A.sheetmusic = { open, close, isOpen, escape, load, midiOf, count: async () => (await load()).pieces.length };
})();
