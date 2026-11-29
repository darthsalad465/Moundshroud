// History time vault (part 1): six eras built from the shipped players and famous games. Plain script, sets window.HistoryVault. Used by chess-history.js.
(() => {
  const ERAS = [
    { id: 'romantic', name: 'Romantic', span: 'up to 1869', to: 1869,
      intro: 'Chess was a game of daring. Players sacrificed pieces for fast attacks and gave away material just to hunt the king. Opening theory hardly existed, so games were won by courage and tactics.',
      changed: 'Clubs, magazines and the first international tournament (London 1851) turned chess from a pastime into a contest.',
      players: ['Francois-Andre Philidor', 'Adolf Anderssen', 'Paul Morphy'] },
    { id: 'classical', name: 'Classical', span: '1870 to 1913', to: 1913,
      intro: 'Players learned that an attack only works when the position behind it is sound. Pawn structure, space and small advantages became the main ideas, and the first official World Champion appeared.',
      changed: 'Steinitz replaced "attack at once" with "build a small advantage, then attack". Chess gained rules for judging a position.',
      players: ['Wilhelm Steinitz', 'Emanuel Lasker'] },
    { id: 'hypermodern', name: 'Hypermodern', span: '1914 to 1938', to: 1938,
      intro: 'A new school said the centre does not have to be occupied with pawns; it can be controlled from a distance and attacked later. Flank openings and flexible plans appeared beside crystal-clear technique.',
      changed: 'Openings like the Reti and the Indian defences joined the old e4 and d4 fights, and endgame technique reached a new level.',
      players: ['Jose Raul Capablanca', 'Alexander Alekhine', 'Max Euwe', 'Vera Menchik'] },
    { id: 'soviet', name: 'Soviet', span: '1939 to 1990', to: 1990,
      intro: 'The state backed chess like a sport. Schools, coaches and deep home preparation produced champion after champion, and the title stayed in one country for decades, broken only by Fischer from 1972 to 1975.',
      changed: 'Chess became a profession: opening preparation, analysis with seconds and match training became normal.',
      players: ['Mikhail Botvinnik', 'Vasily Smyslov', 'Mikhail Tal', 'Tigran Petrosian', 'Boris Spassky', 'Bobby Fischer', 'Anatoly Karpov'] },
    { id: 'computer', name: 'Computer age', span: '1991 to 2012', to: 2012,
      intro: 'Computers grew from a curiosity to a rival. In 1997 Deep Blue beat the World Champion in a match, and soon every serious player prepared with an engine.',
      changed: 'Databases and engines moved preparation from the mind to the machine; humans began to learn from computer moves.',
      players: ['Garry Kasparov', 'Vladimir Kramnik', 'Viswanathan Anand', 'Judit Polgar'] },
    { id: 'modern', name: 'Modern', span: '2013 to today', to: 9999,
      intro: 'Engines are far stronger than any human and run on a phone. Young players grow up with them, online play is everywhere, and faster games draw huge audiences.',
      changed: 'Engine-trained ideas, online chess and streaming made the game younger, faster and more global.',
      players: ['Magnus Carlsen', 'Ding Liren', 'Gukesh Dommaraju', 'Hou Yifan'] },
  ];
  // last year (1400-2099) written in the game's text; null when it names none (such as the mate-in-two lessons)
  const yearOf = g => { const m = ((g.who || '') + ' ' + (g.name || '')).match(/\b(1[4-9]\d\d|20\d\d)\b/g); return m ? +m[m.length - 1] : null; };
  const eraOf = y => ERAS.find(e => y <= e.to) || null;
  const gamesOf = (era, G) => (G || []).filter(g => { const y = yearOf(g); return y != null && eraOf(y) === era; });
  const playersOf = (era, P) => era.players.map(n => (P || []).find(p => p.n === n)).filter(Boolean);
  const SHOW = 6;
  // ctx: { players, games, openPlayer(p), openGame(id), go(tabId) }; returns a cleanup function
  const render = (b, ctx) => {
    let cur = ERAS[0].id, all = false;
    const draw = () => {
      const era = ERAS.find(e => e.id === cur), ps = playersOf(era, ctx.players), gs = gamesOf(era, ctx.games), shown = all ? gs : gs.slice(0, SHOW);
      b.innerHTML = '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">' + ERAS.map(e => '<button class="ib' + (e.id === cur ? ' on' : '') + '" style="min-height:44px" data-era="' + e.id + '" aria-pressed="' + (e.id === cur) + '">' + e.name + '</button>').join('') + '</div>'
        + '<div class="card" style="max-width:820px;margin:0 0 10px"><h2 style="margin:0">' + esc(era.name) + ' <span class="small mute">' + esc(era.span) + '</span></h2><p style="line-height:1.6;margin:8px 0 0">' + esc(era.intro) + '</p></div>'
        + '<div class="card" style="max-width:820px;margin:0 0 10px"><div class="small mute">What changed</div><div style="line-height:1.6">' + esc(era.changed) + '</div></div>'
        + '<div class="small mute" style="margin:6px 0">Key players</div><div class="acg" style="max-width:820px">' + ps.map((p, i) => '<button class="card" style="text-align:left;cursor:pointer;min-height:64px" data-vp="' + i + '"><b>' + esc(p.n) + '</b><div class="small" style="color:var(--acc2)">' + esc(p.t) + '</div><div class="small mute">' + esc(p.y) + ' · ' + esc(p.c) + '</div></button>').join('') + '</div>'
        + '<div class="row" style="margin:6px 0 12px"><button class="ib" style="min-height:44px" data-vgo="players">All historical players</button></div>'
        + '<div class="small mute" style="margin:6px 0">Key games</div><div style="max-width:820px">' + (shown.map(g => '<div class="card" style="margin:0 0 8px"><b>' + esc(g.name) + '</b><div class="small mute">' + esc(g.who || '') + '</div><div class="row" style="margin-top:6px"><button class="pri" style="min-height:44px" data-vg="' + esc(g.id) + '">Play through</button></div></div>').join('') || '<div class="mute small">No famous games from this era yet.</div>') + (gs.length > shown.length ? '<button class="ib" style="min-height:44px" data-vall="1">Show all ' + gs.length + '</button>' : '') + '</div>';
    };
    b.onclick = e => {
      const t = e.target.closest('[data-era]'); if (t) { cur = t.dataset.era; all = false; draw(); return; }
      const p = e.target.closest('[data-vp]'); if (p) { const era = ERAS.find(x => x.id === cur); ctx.openPlayer(playersOf(era, ctx.players)[+p.dataset.vp]); return; }
      const g = e.target.closest('[data-vg]'); if (g) { ctx.openGame(g.dataset.vg); return; }
      const go = e.target.closest('[data-vgo]'); if (go) { ctx.go(go.dataset.vgo); return; }
      if (e.target.closest('[data-vall]')) { all = true; draw(); }
    };
    draw();
    return () => { b.onclick = null; };
  };
  window.HistoryVault = { ERAS, yearOf, eraOf, gamesOf, playersOf, render };
  if (typeof module !== 'undefined') module.exports = window.HistoryVault;
})();
