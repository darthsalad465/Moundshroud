// Puzzles made from your mistakes: your analysed games (ChessAna.GS, saved analysis only, no server, no AI) -> every mistake or blunder of yours, tagged by pattern,
// one position each with the engine's best move as the answer -> the puzzle set "From my mistakes" (PuzzleSets.addSet). Self-check: tools/mistake-puzzles-test.js
// window.MistakePuzzles = { tagOf(fen, playedUci, bestUci), scan(games), build(games), mount(host, getGames), NAME }
(function (root) {
  const C = () => root.Chess, NAME = 'From my mistakes', PV = [0, 1, 3, 3, 5, 9, 0];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* after your move the opponent can take a piece worth 3+ that nothing guards (shortcut: no exchange maths beyond 'taken piece is then not attacked back') */
  const leavesHanging = (pos, played) => {
    const me = pos.side, m = pos.fromUci(played); if (!m) return false; pos.make(m); let hang = false;
    try { for (const o of pos.legal()) { const to = (o >> 6) & 63, v = PV[Math.abs(pos.b[to])]; if (v < 3) continue; pos.make(o); const back = pos.attacked(to, me); pos.unmake(); if (!back) { hang = true; break; } } } finally { pos.unmake(); }
    return hang;
  };
  /* the pattern of a mistake: what the best move had (tags of Chess.themes) or what your move left behind */
  function tagOf(fen, played, best) {
    try {
      const pos = new (C().Pos)().setFen(fen), bm = pos.fromUci(best); if (!bm) return 'Other';
      const t = C().themes(pos, bm);
      if (t.includes('Back-rank mate')) return 'Back rank';
      if (t.includes('Mate')) return 'Missed mate';
      if (played && leavesHanging(pos, played)) return 'Hanging piece';
      if (t.includes('Fork')) return 'Missed fork';
      if (t.includes('Pin') || t.includes('Skewer')) return 'Missed pin';   // shortcut: pins your move walked into are not told apart yet
      if (t.includes('Discovered attack')) return 'Missed discovered attack';
      if (t.includes('Hanging piece')) return 'Missed free piece';
    } catch (e) { }
    return 'Other';
  }
  /* games -> { items: [{ fen, line, title, tag, loss }], byTag: { tag: { n, loss } }, games, total } */
  function scan(games) {
    const items = [], byTag = {}; let gn = 0;
    (games || []).forEach(g => {
      if (!g || !g.human || !g.ana || !g.ana.rows || !g.moves) return; gn++;
      let pos; try { pos = new (C().Pos)().setFen(g.startFen || C().START); } catch (e) { return; }
      for (let i = 0; i < g.moves.length; i++) {
        const fen = pos.fen(), side = pos.side, r = g.ana.rows[i], u = g.moves[i], m = pos.fromUci(u); if (!m) break;
        if (r && !r.unk && side === (g.human > 0 ? 1 : -1) && (r.c === 'mistake' || r.c === 'blunder') && r.b && r.b !== u) {
          const tag = tagOf(fen, u, r.b), loss = r.loss || 0, t = byTag[tag] = byTag[tag] || { n: 0, loss: 0 }; t.n++; t.loss += loss;
          items.push({ fen, line: [r.b], tag, loss, title: 'Your ' + r.c + ' (' + tag.toLowerCase() + ')' + (loss ? ', lost ' + (loss / 100).toFixed(1) : '') });
        }
        pos.make(m);
      }
    });
    return { items, byTag, games: gn, total: items.length };
  }
  function build(games) {
    const s = scan(games); if (!s.items.length || !root.PuzzleSets) return { ok: false, n: 0 };
    const id = root.PuzzleSets.addSet({ name: NAME, src: 'mistakes', items: s.items.map(x => ({ fen: x.fen, line: x.line, title: x.title })) });
    return { ok: !!id, n: s.items.length, id };
  }
  /* Profile card: counts per pattern (number and bar, never colour alone) and one button that builds or refreshes the set */
  function mount(host, getGames, fold, bind) {   // fold(key, title, note, body, has, why) and bind(root): the Me page's foldable card (chess-profile.js); plain card without them
    if (!host) return;
    const draw = msg => {
      let s; try { s = scan(getGames()); } catch (e) { s = { items: [], byTag: {}, games: 0, total: 0 }; }
      const rows = Object.entries(s.byTag).sort((a, b) => b[1].loss - a[1].loss), top = rows.length ? rows[0][1].loss || 1 : 1;
      const note = '(from ' + s.games + ' analysed games)', card = (body, has, why) => fold ? fold('mistakes', 'Your mistakes by pattern', note, body, has, why) : '<div class="card" style="margin:0"><b>Your mistakes by pattern</b> <span class="small mute">' + note + '</span>' + body + '</div>';
      host.innerHTML = card(
        (rows.length ? '<div style="margin-top:6px">' + rows.map(([k, v]) => '<div class="row small" style="gap:8px;align-items:center;margin:3px 0"><span class="mp-l" style="flex:0 1 150px" title="' + esc(k) + '">' + esc(k) + '</span><span style="flex:1;min-width:24px;height:8px;border-radius:4px;background:var(--line);overflow:hidden"><i style="display:block;height:100%;width:' + Math.max(4, Math.round(v.loss / top * 100)) + '%;background:var(--acc)"></i></span><b class="mp-n" style="flex:0 0 auto;min-width:2ch">' + v.n + '</b></div>').join('') + '</div>' +
          '<div class="row" style="gap:10px;align-items:center;margin-top:8px;flex-wrap:wrap"><button class="pri" id="prmpb" style="min-height:44px">' + (root.PuzzleSets && root.PuzzleSets.load().sets.some(x => x.name === NAME) ? 'Refresh' : 'Build') + ' puzzle set (' + s.total + ')</button><span class="small mute" id="prmpm">' + esc(msg || '') + '</span></div>'
          : '<div class="small mute" style="margin-top:6px">' + (s.games ? 'No mistakes found in your analysed games.' : 'Analyse a few of your games and your mistakes show up here, sorted by pattern.') + '</div>'), rows.length > 0, s.games ? 'No mistakes found' : 'No analysed games yet');
      if (bind) bind(host);
      const b = host.querySelector('#prmpb'); if (b) b.onclick = () => { const r = build(getGames()); draw(r.ok ? r.n + ' positions saved as "' + NAME + '". Find it in Puzzles > Puzzle sets.' : 'Nothing to build yet.'); };
    };
    draw();
  }
  root.MistakePuzzles = { NAME, tagOf, scan, build, mount };
})(typeof window !== 'undefined' ? window : this);
