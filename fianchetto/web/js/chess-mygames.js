// My games: the game library page. Search, filter by source, open a game in Analysis, import PGN files, export, delete.
// The data lives in ChessApp.games (games-lib.js).
(() => {
  const UI = window.ChessUI, CA = window.ChessApp; if (!UI || !CA || !CA.games) return;
  const L = CA.games, PAGE = 50;
  const fmtDate = d => { const t = Date.parse(d); return t ? new Date(t).toLocaleDateString() : ''; };
  const resTxt = r => r === '1-0' ? '1-0' : r === '0-1' ? '0-1' : r === '1/2-1/2' ? '½-½' : '*';

  UI.sections.mygames = (host, api, ctx) => {
    let st = { q: '', source: 'all', sort: 'new', page: 0 }, list = [], dead = false;
    const q = id => host.querySelector('#' + id);
    host.innerHTML = '<div class="mgw"><h2 class="pbh">My games</h2><div class="small mute" id="mgn"></div>' +
      '<div class="row mgbar"><input type="text" id="mgq" placeholder="Search players or events" aria-label="Search games"><select id="mgs" aria-label="Source"></select><select id="mgo" aria-label="Sort"><option value="new">Newest first</option><option value="old">Oldest first</option></select></div>' +
      '<div class="row mgbar"><button class="ib" id="mgi">Import PGN file</button><button class="ib" id="mgp">Paste PGN</button><button class="ib" id="mge">Export these as PGN</button></div>' +
      (CA.importer ? '<label class="row small" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="mgau" style="width:20px;height:20px"> Analyse new games in the background (your bot games and linked accounts; pauses when the page or memory is busy)</label>' : '') +
      '<div id="mgacc" class="small" style="margin:8px 0"></div><div id="mgslow" class="small mute"></div>' +
      '<div id="mgpb" style="display:none"><textarea id="mgta" rows="6" placeholder="Paste one or many games in PGN format" style="width:100%;box-sizing:border-box"></textarea><div class="row" style="gap:6px;margin-top:6px"><button class="pri" id="mgload">Add to library</button></div></div>' +
      '<div class="small" id="mgmsg" style="min-height:20px"></div><div id="mgl"></div><div class="row mgbar" id="mgpg"></div></div>';
    const msg = (t, bad) => { q('mgmsg').textContent = t || ''; q('mgmsg').style.color = bad ? 'var(--bad)' : ''; };

    const draw = async () => {
      let total = 0; try { total = await L.count(); list = await L.list(st); } catch (e) { q('mgl').innerHTML = '<div class="acmsg">The game library could not open in this browser.</div>'; return; }
      if (dead) return;
      const srcs = {}, every = await L.all(); every.forEach(g => { srcs[g.source] = (srcs[g.source] || 0) + 1; });
      const im = CA.importer; q('mgslow').textContent = im && im.slowOnly && im.slowOnly(every) && !im.status().accounts.some(a => a.site === 'lichess') ? 'Your imported games are all rapid or classical. Link your Lichess account above to bring in faster games too.' : '';
      q('mgs').innerHTML = '<option value="all">All sources (' + total + ')</option>' + Object.keys(srcs).map(k => '<option value="' + k + '"' + (st.source === k ? ' selected' : '') + '>' + (L.SOURCES[k] || k) + ' (' + srcs[k] + ')</option>').join('');
      q('mgn').textContent = total ? total + ' game' + (total === 1 ? '' : 's') + ' saved' + (list.length !== total ? ', ' + list.length + ' shown' : '') : 'No games yet. Play a bot, or import a PGN file.';
      const pages = Math.max(1, Math.ceil(list.length / PAGE)); st.page = Math.min(st.page, pages - 1); const rows = list.slice(st.page * PAGE, st.page * PAGE + PAGE);
      q('mgl').innerHTML = rows.length ? '<div class="mglist">' + rows.map(g => '<div class="mgr" data-id="' + esc(g.id) + '"><span class="mgd">' + esc(fmtDate(g.date)) + '</span><span class="mgt"><b>' + esc(g.white) + '</b>' + (g.whiteElo ? ' <span class="mute">(' + g.whiteElo + ')</span>' : '') + ' vs <b>' + esc(g.black) + '</b>' + (g.blackElo ? ' <span class="mute">(' + g.blackElo + ')</span>' : '') + '</span><span class="mgres">' + esc(resTxt(g.result)) + '</span><span class="chip mgsrc">' + esc(L.SOURCES[g.source] || g.source) + '</span><button class="ib" data-open="1">Analyze</button><button class="ib" data-more="1" title="More: delete this game" aria-label="More">⋯</button></div>').join('') + '</div>' : (total ? '<div class="small mute">No games match.</div>' : '');
      q('mgpg').innerHTML = pages > 1 ? '<button class="ib" id="mgprev"' + (st.page ? '' : ' disabled') + '>Previous</button><span class="small mute">Page ' + (st.page + 1) + ' of ' + pages + '</span><button class="ib" id="mgnext"' + (st.page < pages - 1 ? '' : ' disabled') + '>Next</button>' : '';
    };

    const openGame = async id => {
      const g = await L.get(id); if (!g) return; const AN = window.ChessAna;
      const r = AN.GS.add({ white: g.white, black: g.black, result: g.result, moves: g.moves, startFen: g.startFen || undefined, human: g.human, elo: g.elo, ana: g.ana, src: g.source === 'bot' ? 'moundshroud' : 'import', event: g.event, date: g.date, tags: g.tags });
      UI.pending = { id: r.id }; ctx.show('analysis');
    };
    const doImport = async (text, label) => {
      msg('Reading ' + label + '...'); const bb = A.bar(q('mgmsg').parentNode);
      try { const r = await L.importPGN(text, 'pgn', (d, t) => { if (!dead) { msg('Reading games: ' + d + ' of ' + t); bb.set(d / t); } }); bb.done(); if (dead) return; msg('Added ' + r.added + ' game' + (r.added === 1 ? '' : 's') + (r.skipped ? ', ' + r.skipped + ' already in the library' : '') + (r.failed ? ', ' + r.failed + ' could not be read' : '') + '.', !r.added && r.failed); st.page = 0; draw(); }
      catch (e) { bb.done(); try { console.warn(e); } catch (x) { } msg('Could not read that file. Check that it is a PGN file and try again.', true); }
    };

    let tm = 0; q('mgq').oninput = () => { clearTimeout(tm); tm = setTimeout(() => { st.q = q('mgq').value; st.page = 0; draw(); }, 200); };
    q('mgs').onchange = () => { st.source = q('mgs').value; st.page = 0; draw(); };
    q('mgo').onchange = () => { st.sort = q('mgo').value; st.page = 0; draw(); };
    q('mgp').onclick = () => { const b = q('mgpb'); b.style.display = b.style.display === 'none' ? '' : 'none'; };
    q('mgload').onclick = () => { const t = q('mgta').value; if (!t.trim()) return; doImport(t, 'pasted text').then(() => { q('mgta').value = ''; }); };
    q('mgi').onclick = () => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.pgn,.txt,text/plain'; f.onchange = () => f.files[0] && f.files[0].text().then(t => doImport(t, f.files[0].name)); f.click(); };
    q('mge').onclick = () => { if (!list.length) return msg('Nothing to export.', true); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([L.exportPGN(list)], { type: 'application/x-chess-pgn' })); a.download = 'chessapp-games-' + new Date().toISOString().slice(0, 10) + '.pgn'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); msg('Exported ' + list.length + ' game' + (list.length === 1 ? '' : 's') + '.'); };
    host.onclick = async e => {
      const row = e.target.closest('.mgr');
      if (row && e.target.closest('[data-open]')) return openGame(row.dataset.id);
      const more = row && e.target.closest('[data-more]'); if (more) { more.outerHTML = '<button class="ib" data-del="1">Delete</button>'; return; }   // two steps, so a stray click never deletes
      if (row && e.target.closest('[data-del]')) { const id = row.dataset.id; A.confirm('Delete this game from the library?', async () => { await L.remove(id); draw(); }, 'Delete'); return; }
      if (e.target.closest('#mgprev')) { st.page--; draw(); } else if (e.target.closest('#mgnext')) { st.page++; draw(); }
    };
    /* linked chess.com / lichess accounts (import-games.js): status, link form, Sync now, Unlink */
    const IM = CA.importer, drawAcc = () => {
      const b = q('mgacc'); if (!b || dead) return; if (b.contains(document.activeElement) && document.activeElement.tagName !== 'BUTTON') return; if (!IM) { b.innerHTML = ''; return; } const s = IM.status(), keep = b.querySelector('#imu') ? b.querySelector('#imu').value : '';
      const rows = s.accounts.map(a => '<div class="row" style="gap:8px;align-items:center;margin:2px 0"><b>' + esc(IM.SITES[a.site]) + '</b> ' + esc(a.user) + '<span class="mute">' + (a.last ? ' synced ' + new Date(a.last).toLocaleString() + ', ' + (a.n || 0) + ' games' : ' not synced yet') + '</span>' + (a.err ? '<span style="color:var(--bad)"> ' + esc(a.err) + '</span>' : '') + '<button class="ib" data-un="' + esc(a.site + '|' + a.user) + '">Unlink</button></div>').join('');
      const qq = s.queue; b.innerHTML = '<b>Linked accounts</b> ' + (s.online ? '' : '<span class="mute">(online features are off, nothing is fetched)</span>') + rows +
        (qq.total ? '<div class="mute">Analysis: ' + qq.done + ' of ' + qq.total + ' imported games done' + (s.msg ? ' (' + esc(s.msg) + ')' : '') + '</div>' + (s.failed && !s.analysing ? '<div class="row" style="gap:8px;align-items:center"><span style="color:var(--bad)">' + s.failed + ' game' + (s.failed === 1 ? '' : 's') + ' could not be analysed: ' + esc(s.why) + '</span><button class="ib" id="imrf">Retry</button></div>' : '') : (s.msg ? '<div class="mute">' + esc(s.msg) + '</div>' : '')) +
        (s.online && window.LichessPlay && LichessPlay.login && !s.accounts.some(a => a.site === 'lichess') ? '<div class="row mgbar"><button class="pri" id="imlx">Log in with Lichess</button><span class="mute small">links your Lichess games; you log in on lichess.org</span></div>' : '') +
        (s.online && window.ChesscomLogin && ChesscomLogin.ready() && !s.accounts.some(a => a.site === 'chesscom') ? '<div class="row mgbar"><button class="pri" id="imcx">Log in with chess.com</button><span class="mute small">links your chess.com games; you log in on chess.com</span></div>' : '') +
        (s.online && !(window.ChesscomLogin && ChesscomLogin.ready()) ? '<div class="mute small">chess.com login needs a client ID (Settings > Connections); until then chess.com links by username.</div>' : '') +
        (s.online ? '<div class="row mgbar"><select id="ims" aria-label="Site"><option value="lichess">Lichess</option><option value="chesscom">chess.com</option></select><input type="text" id="imu" placeholder="Username (public games, no login)" aria-label="Username" maxlength="30" value="' + esc(keep) + '"><select id="imf" aria-label="First download"><option value="">First download: last 3 months, up to 300 games</option><option value="y">Last 12 months</option><option value="all">All games</option><option value="n">A number of games...</option></select><input type="number" id="imn" min="1" value="1000" style="width:80px;display:none" aria-label="Number of games"><button class="ib" id="iml">Link</button>' + (s.accounts.length ? '<button class="ib" id="imy"' + (s.syncing ? ' disabled' : '') + '>Sync now</button>' : '') + '</div><div class="mute">Every new game of a linked account is added and analysed in the background. Large downloads take a while.</div>' : '');
      const f = b.querySelector('#imf'); if (f) f.onchange = () => { b.querySelector('#imn').style.display = f.value === 'n' ? '' : 'none'; }; if (s.syncing || s.analysing) A.bar(b).set(s.syncing || !qq.total ? null : qq.done / qq.total);   /* b is redrawn on every change, so no done() */
    };
    q('mgacc').onclick = e => {
      const un = e.target.closest('[data-un]'), ln = e.target.closest('#iml'), sy = e.target.closest('#imy');
      if (e.target.closest('#imlx')) return LichessPlay.login();
      if (e.target.closest('#imcx')) return ChesscomLogin.login();
      if (un) { const [s, u] = un.dataset.un.split('|'); if (confirm('Unlink ' + u + '? Games already imported stay in the library.')) IM.unlink(s, u); }
      else if (ln) { const v = q('imf').value, first = v === 'all' ? { all: true } : v === 'y' ? { months: 12 } : v === 'n' ? { max: Math.max(1, +q('imn').value || 1000) } : {}; if (!IM.link(q('ims').value, q('imu').value, first)) return msg('Enter a valid username that is not linked yet.', true); msg(''); IM.sync().catch(() => { }); }
      else if (sy) IM.sync().catch(() => { });
      else if (e.target.closest('#imrf')) IM.retry().catch(() => { });
    };
    const au = q('mgau'); if (au) { au.checked = CA.importer.auto(); au.onchange = () => CA.importer.setAuto(au.checked); }
    const offI = CA.bus.on('importer', () => { drawAcc(); if (au) au.checked = CA.importer.auto(); });
    const off = CA.bus.on('games', () => { if (!dead) draw(); });
    draw(); drawAcc();
    return () => { dead = true; off(); offI(); host.onclick = null; };
  };
})();
