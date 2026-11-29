// Ways to play: one page that lists the different ways to play and train (daily game, tournament, mini-games, career) and leaves room for new modes.
// Top to bottom: Worlds row (ModeFrame.worldsHtml, small cards, click = enter), the Staircase tile, then the list below.
// To add a mode: add a line to MODES. 'tab' is the chess tab it opens; without 'tab' it shows as "coming soon".
(() => {
  const UI = window.ChessUI; if (!UI) return;
  const MODES = [
    { tab: 'gameshub', icon: 'gamepad', name: 'Games', desc: 'Every training game in one place (Board Sense), with your scores and a suggestion for today.' },
    { tab: 'basics', icon: 'pawn', name: 'Board basics', desc: 'Easy games that teach the board and the pieces, plus harder challenges like the knight\'s tour and eight queens. Start here if you are new.' },
    { tab: 'local2', icon: 'users', name: 'Two players, one device', desc: 'Two people share one screen and take turns. Optional clocks, take-backs, draw and resign.' },
    { tab: 'career', icon: 'trophy', name: 'Career', desc: 'Start as a kid, play tournaments, train, and climb the titles towards Grandmaster.' },
    { tab: 'story', icon: 'book', name: 'Story mode', desc: 'A chess story with characters and chapters.' },
    { tab: 'skills', icon: 'trend', name: 'Progression', desc: 'Skills and levels that grow with your real chess improvement.' },
    { tab: 'play', blind: 1, icon: 'eye-off', name: 'Blindfold', desc: 'Play a bot with the pieces hidden. Speak or type your moves; every move is read aloud. Turn it off in Board settings > Motion and sound.' }
  ];
  const ico = m => (m.icon && window.Icons ? Icons.svg(m.icon, { size: 20 }) + ' ' : '');   // a drawn icon, none if the set is missing (no gap)
  UI.sections.ways = (host, api, ctx) => {   // worlds are picked here, on Home and in Settings > Worlds (looks.js); inside a world this tab is never shown. Here: the Worlds row, the Staircase, then the list.
    const MF = window.ModeFrame;
    const L = window.LOOKS, off = L && L.worldsPack && !L.worldsPack() ? L.packTabs : [], modes = MODES.filter(m => off.indexOf(m.tab) < 0 && (m.tab !== 'local2' || (window.ChessUI && ChessUI.sections && ChessUI.sections.local2)));   // Career / Story are in the worlds pack
    const wh = MF && MF.worldsHtml ? MF.worldsHtml(true) : '';
    host.innerHTML = '<div class="wpw"><h2 class="pbh">Ways to play</h2>' + (wh ? '<h3 class="wwh" style="margin:10px 0 6px;font-size:15px">Worlds</h3>' + wh : '') + '<div class="wstc" id="wstc" style="margin-top:10px"></div><div class="small mute" style="margin-top:10px">Or pick another way to play today.</div><div class="wcards">' +
      modes.map(m => m.tab
        ? '<button class="wcard" data-t="' + m.tab + '"' + (m.blind ? ' data-blind="1"' : '') + '><b>' + ico(m) + m.name + '</b><span>' + m.desc + '</span><i class="wgo">Open</i></button>'
        : '<div class="wcard soon"><b>' + ico(m) + m.name + '</b><span>' + m.desc + '</span><i class="wgo">Coming soon</i></div>').join('') + '</div></div>';
    const sh = host.querySelector('#wstc'); let stcStop = MF ? MF.staircase(sh, ctx) : null; if (!sh.firstChild) sh.style.display = 'none';   // hook: Staircase.tile(host, ctx), else the old staircase ways()
    host.onclick = e => { const w = e.target.closest('[data-sp]'); if (w) { if (!w.disabled) MF.enter(w.dataset.sp); return; } const b = e.target.closest('.wcard[data-t]'); if (!b) return; const V = window.ChessVoice; if (b.dataset.blind && V) { V.cfg.ann = 1; V.cfg.open = 1; V.setEnabled(1); V.setBlind(1); } ctx.show(b.dataset.t); };
    return () => { host.onclick = null; if (typeof stcStop === 'function') { try { stcStop(); } catch (e) { console.error(e); } } };
  };
})();
