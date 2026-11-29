// Training plan + Player research (Me tab). Both work with stats only; with the AI switch on and the local model reachable, the model adds a short written text.
// Training plan reads data the app already has: BoardSense.summary() ratings, BoardSense.auto theme stats (Smart Tactics), MyGamesSets.counts(), analysed games' phase accuracy.
// Player research fetches a user's public games straight from Lichess / chess.com (CORS ok, no server) and parses them with ChessApp.importer.parseLichess / parseChesscom.
// Pure parts for the self-check (tools/ai-coach-test.js): window.AICoach = { suggest(data), research(games), outcome(g), openingOf(g) }.
(function (root) {
  const R = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PH = { open: 'opening', mid: 'middlegame', end: 'endgame' };

  /* data = { bs: [{ id, name, rating, attempts, accuracy, due }], themes: [{ theme, n, rate }], my: { total, byKind }, phase: { open, mid, end } } -> up to 3 [{ text, tab }] */
  function suggest(d) {
    d = d || {}; const out = [], bs = d.bs || [], add = (text, tab) => { if (out.length < 3) out.push({ text, tab }); };
    const due = bs.reduce((s, g) => s + (g.due || 0), 0); if (due) add('Do your ' + due + ' Board Sense review' + (due === 1 ? '' : 's') + ' that are due today.', 'boardsense');
    const weak = (d.themes || []).filter(t => t.n >= 3 && t.rate < 0.7).sort((a, b) => a.rate - b.rate)[0];
    if (weak) add('Train the "' + weak.theme + '" theme in Smart puzzles: you solve ' + Math.round(weak.rate * 100) + '% of them.', 'smart');
    const bl = d.my && d.my.byKind ? (d.my.byKind.blunder || 0) + (d.my.byKind.mistake || 0) + (d.my.byKind.missed || 0) : 0;
    if (bl) add('Replay ' + bl + ' mistake' + (bl === 1 ? '' : 's') + ' from your own games (Smart puzzles, My games mode).', 'smart');
    const ph = Object.entries(d.phase || {}).filter(e => e[1] != null).sort((a, b) => a[1] - b[1]);
    if (ph.length > 1 && ph[ph.length - 1][1] - ph[0][1] >= 5) add('Your ' + PH[ph[0][0]] + ' is your weakest phase (' + ph[0][1] + '% accuracy). Study ' + (ph[0][0] === 'open' ? 'your openings.' : ph[0][0] === 'end' ? 'endgames.' : 'tactics and plans.'), ph[0][0] === 'open' ? 'openings' : ph[0][0] === 'end' ? 'endgames' : 'puzzles');
    const tried = bs.filter(g => g.attempts >= 5 && g.accuracy != null).sort((a, b) => a.accuracy - b.accuracy)[0];
    if (tried && tried.accuracy < 75) add('Play more ' + tried.name + ' (' + tried.accuracy + '% right, rating ' + tried.rating + ').', 'boardsense');
    const fresh = bs.find(g => !g.attempts); if (fresh) add('Try a game you have not played yet: ' + fresh.name + '.', 'boardsense');
    if (!out.length) add('Play a few rounds of puzzles or Board Sense first, then come back for a plan.', 'puzzles');
    return out;
  }

  /* one game from the researched player's side: 'win' | 'loss' | 'draw' and how it ended */
  function outcome(g) {
    const s = g.human, r = g.result, res = r === '1/2-1/2' ? 'draw' : (r === '1-0' && s > 0) || (r === '0-1' && s < 0) ? 'win' : r === '1-0' || r === '0-1' ? 'loss' : null;
    const t = String((g.tags && g.tags.Termination) || ''), how = /time/i.test(t) ? 'time' : /checkmat/i.test(t) ? 'mate' : /resign/i.test(t) ? 'resign' : /abandon/i.test(t) ? 'abandon' : 'other';
    return { res, how };
  }
  /* opening name: Lichess Opening tag, else chess.com ECOUrl, else ECO code */
  const family = n => { const m = /^(.*?\b(?:Defense|Defence|Opening|Game|Gambit|Attack|System))\b/.exec(n); return m ? m[1] : n; };   // "Alekhines Defense Scandinavian Variation" -> "Alekhines Defense"
  const openingOf = g => { const t = g.tags || {}; if (t.Opening && t.Opening !== '?') return family(t.Opening.split(':')[0]); const u = /openings\/([^?#]+)/.exec(t.ECOUrl || ''); if (u) return family(decodeURIComponent(u[1]).split(/-\d|\.\.\./)[0].replace(/-/g, ' ').trim()); return t.ECO || 'Unknown'; };

  /* stats for a list of parsed games (human = the researched side) */
  function research(games) {
    const col = { w: { win: 0, loss: 0, draw: 0 }, b: { win: 0, loss: 0, draw: 0 } }, op = {}, lostBy = {}; let quick = 0, n = 0;
    (games || []).forEach(g => {
      if (!g.human) return; const o = outcome(g); if (!o.res) return; n++; const c = g.human > 0 ? 'w' : 'b'; col[c][o.res]++;
      const k = (c === 'w' ? 'White: ' : 'Black: ') + openingOf(g), e = op[k] || (op[k] = { name: k, n: 0, pts: 0 }); e.n++; e.pts += o.res === 'win' ? 1 : o.res === 'draw' ? 0.5 : 0;
      if (o.res === 'loss') { lostBy[o.how] = (lostBy[o.how] || 0) + 1; if ((g.moves || []).length < 50) quick++; }
    });
    const ops = Object.values(op).map(e => Object.assign(e, { score: Math.round(100 * e.pts / e.n) }));
    return { n, col, top: ops.slice().sort((a, b) => b.n - a.n).slice(0, 6), worst: ops.filter(e => e.n >= 3).sort((a, b) => a.score - b.score).slice(0, 3), lostBy, quick };
  }

  root.AICoach = { suggest, research, outcome, openingOf };
  const UI = root.ChessUI, CA = root.ChessApp; if (!UI || !CA) return;

  /* the local AI writes a short text, or null when the switch is off / the model is not reachable (then the stats stand alone) */
  const aiOn = () => { try { return CA.ai.available() && root.A && root.A.ai; } catch (e) { return false; } };
  async function write(el, prompt) {
    if (!el) return;   // the screen was replaced while the stats were loading
    if (!aiOn()) { el.textContent = ''; return; } el.innerHTML = '<span class="skel" style="width:70%"></span>';
    try { await root.A.ai.stream([{ role: 'system', content: 'You are a friendly chess coach. Answer in plain words, under 120 words, no lists of numbers the reader already has.' }, { role: 'user', content: prompt }], t => { el.textContent = t; }); if (!el.textContent) el.textContent = ''; }
    catch (e) { el.textContent = ''; }
  }

  async function gather() {
    const BS = root.BoardSense, d = { bs: [], themes: [], my: null, phase: {} };
    try { d.bs = BS.summary(); } catch (e) { }
    try { d.themes = BS.auto.list().map(t => Object.assign({ theme: t }, BS.auto.stats(t))); } catch (e) { }
    try { d.my = root.MyGamesSets.counts(); } catch (e) { }
    try {
      const acc = { open: [0, 0], mid: [0, 0], end: [0, 0] };
      (await CA.games.all()).forEach(g => { const p = g.ana && g.ana.summary && g.ana.summary.phase; if (!p || !g.human) return; Object.keys(acc).forEach(k => { if (p[k] != null) { acc[k][0] += p[k]; acc[k][1]++; } }); });
      Object.keys(acc).forEach(k => { d.phase[k] = acc[k][1] ? Math.round(acc[k][0] / acc[k][1]) : null; });
    } catch (e) { }
    return d;
  }
  root.AICoach.gather = gather;

  UI.sections.trainer = (host, api, ctx) => {
    const SI = window.StartInstructor, cf = SI && SI.coachAvatar ? { a: SI.coachAvatar(undefined, 26), n: SI.coach().name } : null; host.innerHTML = '<div class="mgw"><h2 class="pbh">' + (cf ? cf.a + ' ' : '') + 'Training plan</h2><div class="small mute">What to train next, from your ratings, puzzle themes and your own games.</div><ol id="tpl"></ol><p id="tpai" class="small"></p><button class="ib" id="tpre">Refresh</button><div id="tpwk"></div></div>';
    const draw = async () => {
      const d = await gather(), s = suggest(d); if (!host.querySelector('#tpl')) return;
      host.querySelector('#tpl').innerHTML = s.map(x => '<li style="margin:6px 0">' + R(x.text) + ' <button class="ib" data-tab="' + R(x.tab) + '">Go</button></li>').join('');
      host.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { if (ctx && ctx.show) ctx.show(b.dataset.tab); });
      /* books: the next owned, unread book on the reading list (books.js), opened in the view picked here (store bookstudyview) */
      let sb = null; try { const cb = root.A && root.A.chessbooks; sb = cb && cb.study ? await cb.study() : null; } catch (e) { }
      if (!host.querySelector('#tpl')) return;
      if (sb && sb.views.length) { const NM = { lessons: 'As lessons', scroll: 'As a book', pdf: 'As a PDF' }, want = CA.store.get('bookstudyview', 'lessons'), v = sb.views.includes(want) ? want : sb.views[0], li = document.createElement('li'); li.style.margin = '6px 0';
        li.innerHTML = 'Keep studying <b>' + R(sb.title) + '</b>: ' + (sb.pct ? sb.pct + '% read' : 'not started') + (sb.again ? ', ' + sb.again + ' bookmark' + (sb.again > 1 ? 's' : '') + ' to read again' : '') + '. <select aria-label="Study books as">' + sb.views.map(x => '<option value="' + x + '">' + NM[x] + '</option>').join('') + '</select> <button class="ib" data-sgo="1">Go</button><div class="tpmk" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px"></div>';
        const se = li.querySelector('select'), mkb = li.querySelector('.tpmk'), drawMk = () => { const M = sb.marks(se.value); mkb.innerHTML = M.map((m, i) => '<button class="ib small" data-smk="' + i + '" title="Open the book right here">&#128278; ' + R(m.label.slice(0, 50)) + '</button>').join(''); mkb.onclick = e => { const b = e.target.closest('[data-smk]'); if (b) M[+b.dataset.smk].open(); }; };
        se.value = v; se.onchange = () => { CA.store.set('bookstudyview', se.value); drawMk(); }; drawMk();
        li.querySelector('[data-sgo]').onclick = () => sb.open(se.value); host.querySelector('#tpl').appendChild(li); }
      else if (host.querySelector('#tpl')) { const li = document.createElement('li'); li.style.margin = '6px 0';   // Leif, Nov 9: no reading goals (or none owned and unread) = the beginner lessons, or Chess Fundamentals above 1000
        let my = 0; try { my = root.ChessLearn.rate().r; } catch (e) { } const adv = my >= 1000;
        li.innerHTML = 'Keep studying: no book from your reading list is waiting, so start with <b>' + (adv ? 'Capablanca: Chess Fundamentals' : 'the Chess Basics lessons') + '</b>. <button class="ib" data-sgo="1">Go</button> <button class="ib" data-sgl="1" title="Open the Library and tick books on My reading list">Set reading goals</button>';
        li.querySelector('[data-sgo]').onclick = () => root.ChessUI && root.ChessUI.show('courses'); li.querySelector('[data-sgl]').onclick = () => root.A && root.A.showPage('library'); host.querySelector('#tpl').appendChild(li); }
      const bs = (d.bs || []).filter(g => g.attempts).map(g => g.name + ' rating ' + g.rating + ', ' + g.accuracy + '% right').join('; ');
      write(host.querySelector('#tpai'), 'My Board Sense games: ' + (bs || 'none played') + '. Weak puzzle themes: ' + ((d.themes || []).filter(t => t.n >= 3).map(t => t.theme + ' ' + Math.round(t.rate * 100) + '%').join(', ') || 'none') + '. Accuracy by phase: ' + JSON.stringify(d.phase) + '. Suggested plan: ' + s.map(x => x.text).join(' ') + ' Write a short encouraging training plan for this week.');
    };
    host.querySelector('#tpre').onclick = draw; draw();
    if (root.WeeklyPlan && root.WeeklyPlan.mount) root.WeeklyPlan.mount(host.querySelector('#tpwk'), ctx);
  };

  UI.sections.research = (host, ctx) => {
    host.innerHTML = '<div class="mgw"><h2 class="pbh">Player research</h2><div class="small mute">Look up anyone\'s public games: openings, results by colour and how they lose.</div>' +
      '<div class="row mgbar"><select id="prs" aria-label="Site"><option value="lichess">Lichess</option><option value="chesscom">chess.com</option></select><input type="text" id="pru" placeholder="Username" aria-label="Username"><button class="pri" id="prgo">Look up</button></div>' +
      '<div class="small" id="prm" style="min-height:20px"></div><div id="pro"></div><p id="prai" class="small"></p></div>';
    const q = id => host.querySelector('#' + id), msg = t => { const m = q('prm'); if (m) m.textContent = t || ''; };   // the screen may be gone after an await
    const get = async (url, json, accept) => { const r = await fetch(url, accept ? { headers: { Accept: accept } } : undefined); if (r.status === 404) throw new Error('Account not found.'); if (!r.ok) throw new Error('The site answered ' + r.status + '.'); return json ? r.json() : r.text(); };
    async function fetchGames(site, user) {
      const I = CA.importer; if (!I) throw new Error('The game importer is not loaded.');
      if (CA.env && CA.env.online === false) throw new Error('Online features are switched off.');
      if (site === 'lichess') return I.parseLichess(await get('https://lichess.org/api/games/user/' + encodeURIComponent(user) + '?max=100&moves=true&tags=true&opening=true&clocks=false&evals=false', false, 'application/x-chess-pgn'), user);
      const ar = await get('https://api.chess.com/pub/player/' + encodeURIComponent(user.toLowerCase()) + '/games/archives', true); let gs = [];
      for (const u of (ar.archives || []).filter(x => /^https:\/\/api\.chess\.com\//.test(x)).slice(-3).reverse()) { gs = gs.concat(I.parseChesscom(await get(u, true), user)); if (gs.length >= 100) break; }   // shortcut: last 3 months / 100 games, raise if Leif wants deeper research
      return gs.slice(0, 100);
    }
    const row = (a, b) => '<tr><td>' + R(a) + '</td><td>' + R(b) + '</td></tr>', pct = (c, k) => { const t = c.win + c.loss + c.draw; return t ? Math.round(100 * c[k] / t) + '%' : '-'; };
    q('prgo').onclick = async () => {
      const user = q('pru').value.trim(), site = q('prs').value; if (!/^[\w-]{2,30}$/.test(user)) { msg('Enter a valid username.'); return; }
      msg('Fetching games...'); q('pro').innerHTML = ''; q('prai').textContent = '';
      let gs; const bb = A.bar(q('pro').parentNode, 'Fetching games...'); try { gs = await A.busy(q('prgo'), fetchGames(site, user)); } catch (e) { msg('Could not reach the site. Check the name and your connection, then press the button again.'); return; } finally { bb.done(); }
      if (!q('pro') || !q('prai')) return;
      const s = research(gs); if (!s.n) { msg('No standard games found.'); return; } msg(s.n + ' recent games of ' + user + '.');
      const C = s.col, how = { time: 'on time', mate: 'checkmated', resign: 'resigned', abandon: 'abandoned', other: 'other' }, facts = root.ResearchSummary ? ResearchSummary.text(s, user) : '';   // the plain summary: always shown, and the AI's only facts
      q('pro').innerHTML = (facts ? '<h3>Summary</h3><p class="small">' + R(facts) + '</p>' : '') + '<h3>Results by colour</h3><table class="small">' + row('', 'Win / Draw / Loss') + row('White (' + (C.w.win + C.w.draw + C.w.loss) + ')', pct(C.w, 'win') + ' / ' + pct(C.w, 'draw') + ' / ' + pct(C.w, 'loss')) + row('Black (' + (C.b.win + C.b.draw + C.b.loss) + ')', pct(C.b, 'win') + ' / ' + pct(C.b, 'draw') + ' / ' + pct(C.b, 'loss')) + '</table>' +
        '<h3>Most played openings</h3><table class="small">' + s.top.map(o => row(o.name, o.n + ' games, ' + o.score + '% score')).join('') + '</table>' +
        (s.worst.length ? '<h3>Weakest openings (3+ games)</h3><table class="small">' + s.worst.map(o => row(o.name, o.score + '% score in ' + o.n)).join('') + '</table>' : '') +
        '<h3>Their games</h3><div class="small">'+gs.slice(0,10).map((g,i)=>'<div style="margin:4px 0">'+R(g.white)+' vs '+R(g.black)+' ('+R(g.result)+') <button class="ib" data-pg="'+i+'">Analyze</button></div>').join('')+'</div><h3>How they lose</h3><table class="small">' + Object.keys(s.lostBy).map(k => row(how[k], s.lostBy[k])).join('') + row('Lost in under 25 moves', s.quick) + '</table>';
      q('pro').onclick = e => { const b = e.target.closest('[data-pg]'), g = b && gs[+b.dataset.pg], AN = root.ChessAna; if (!g || !AN) return; const r = AN.GS.add({ white: g.white, black: g.black, result: g.result, moves: g.moves, startFen: g.startFen || undefined, human: g.human, tags: g.tags, src: 'import', event: g.event, date: g.date }); UI.pending = { id: r.id }; ctx.show('analysis'); };
      write(q('prai'), 'Facts about chess player ' + user + ' (use only these facts; do not add results, openings or numbers that are not here): ' + (facts || 'results by colour ' + JSON.stringify(C) + '; most played openings ' + s.top.map(o => o.name + ' (' + o.n + ', ' + o.score + '%)').join(', ') + '; losses by type ' + JSON.stringify(s.lostBy) + ', ' + s.quick + ' quick losses.') + ' Write a short scouting profile: style, strengths, weaknesses, and how to play against them.');
    };
  };
})(window);
