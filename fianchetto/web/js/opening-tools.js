// Openings screen extras (cards in play-chess-study.js, Openings): Drill my mistakes, Opening study, Prep set from a player.
// Each open(host, back) draws into the Openings tab and returns a cleanup. Drill and Prep turn positions into a puzzle set through PuzzleSets.addSet({ name, src, items }).
// No AI. Drill reads the engine service's list of your costliest mistakes (/api/study/lessons) and says so when there is none; Prep reads the saved Scout folders (read only).
(function (root) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const frame = (host, back, title, inner) => {
    host.innerHTML = '<div class="row" style="margin-bottom:8px"><button class="ib" id="otb" style="min-height:44px">&larr; Openings</button><b style="flex:1;margin-left:6px">' + title + '</b></div><div id="otm">' + (inner || '') + '</div>';
    let off = null; const cleanup = () => { host.onclick = null; if (typeof off === 'function') off(); off = null; };
    host.onclick = e => { if (e.target.closest('#otb')) { cleanup(); back(); } };
    return { m: host.querySelector('#otm'), cleanup, own: f => { off = f; } };
  };
  const done = (n, name) => '<div class="card" role="status"><b>' + n + ' positions</b> saved as the puzzle set "' + esc(name) + '".<div class="small mute">Find it in Puzzles &gt; Puzzle sets. Missed ones come back sooner.</div></div>';
  const make = (spec) => { const PS = root.PuzzleSets; const id = PS && PS.addSet ? PS.addSet(spec) : null; return id ? PS.load().sets.find(s => s.id === id) : null; };

  /* the positions where you went wrong (best move known) -> a puzzle set */
  const drill = (host, back) => {
    const f = frame(host, back, 'Drill my mistakes', '<div class="skel" role="status" aria-label="Looking for your mistakes" style="height:60px"></div>'); let dead = false;
    const say = h => { if (!dead) f.m.innerHTML = h; };
    Promise.resolve().then(() => root.fetch('/api/study/lessons')).then(r => r.json()).then(j => (j && j.lessons) || []).catch(() => null).then(ls => {
      if (ls === null) return say('<div class="card small">The engine service is not running, so the list of your mistakes is not available. Start Fianchetto with START-Fianchetto.bat.</div>');
      const s = make({ name: 'My costliest mistakes', src: 'drill', items: ls.map((l, i) => ({ fen: l.fen, line: l.best ? [l.best] : [], title: 'Your mistake ' + (i + 1) + (l.loss ? ' (lost ' + (l.loss / 100).toFixed(1) + ')' : '') })) });
      say(s ? done(s.n, s.name) : '<div class="card small">No mistakes found yet. Play some games; the engine studies each one after you finish.</div>');
    });
    return () => { dead = true; f.cleanup(); };
  };

  /* explorer (book moves, famous games, your games) in the main column */
  const study = (host, back) => {
    const f = frame(host, back, 'Opening study', '<div class="small mute" style="margin-bottom:8px">Play or click moves to follow an opening. The name shows as you go and the table shows what the book, famous games and your games play next. To learn a line, use the list on the Openings screen.</div><div id="otx"></div>');
    const X = root.ChessUI && root.ChessUI.sections && root.ChessUI.sections.explorer;
    if (X) { try { f.own(X(f.m.querySelector('#otx'))); } catch (e) { f.m.querySelector('#otx').innerHTML = '<div class="small mute">The explorer could not start.</div>'; } }
    return f.cleanup;
  };

  /* a saved opponent folder (Scout) -> "Prep vs <name>": the positions after what they play most, you to move */
  const prep = (host, back) => {
    const S = root.Scout, fl = S && S.list ? S.list() : [];
    const f = frame(host, back, 'Prep set from a player', fl.length ? '<div class="small mute" style="margin-bottom:8px">Pick a folder and the colour they played. You get a puzzle set: the positions after the moves they play most, with you to move.</div>' + fl.map(x => '<div class="row" style="gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap"><b style="flex:1 1 140px">' + esc(x.label) + '</b><button class="ib" data-f="' + esc(x.id) + '" data-s="w" style="min-height:44px">As White</button><button class="ib" data-f="' + esc(x.id) + '" data-s="b" style="min-height:44px">As Black</button></div>').join('') + '<div id="otr"></div>' : '<div class="card small">No opponent folders yet. Add one in Opponent prep first.</div>');
    host.onclick = e => {
      if (e.target.closest('#otb')) { f.cleanup(); return back(); }
      const b = e.target.closest('[data-f]'); if (!b) return; const fo = fl.find(x => x.id === b.dataset.f), O = root.OpeningCompare, r = host.querySelector('#otr');
      const items = fo && O && O.prepItems && S.tree ? O.prepItems(S.tree(fo.id, b.dataset.s), fo.label) : [];
      const set = items.length ? make({ name: 'Prep vs ' + fo.label + ' (' + (b.dataset.s === 'w' ? 'White' : 'Black') + ')', src: 'prep', items }) : null;
      r.innerHTML = set ? done(set.n, set.name) : '<div class="card small" role="status">Not enough games yet: a move has to show up at least twice in that colour.</div>';
    };
    return f.cleanup;
  };
  root.OpeningTools = { drill, study, prep };
})(typeof window !== 'undefined' ? window : globalThis);
