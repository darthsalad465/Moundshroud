// Bot rewards: beat a bot with no help (no hint, undo, live coach or blunder guard) to earn that bot's own look:
// a board colour pair, a piece set and a highlight colour. Earned looks are added to ChessSet.LOOKS, so they show as
// chips under Board settings > Looks. Normal looks stay open; a bot look is an extra.
// Listens to bus 'botgame' { win, unaided, elo } (chess-play.js). Store 'botlooks' = { elo: time }. Pops 'prog:unlock'.
(() => {
  const hex = (h, s, l) => { s /= 100; l /= 100; const f = n => { const k = (n + h / 30) % 12, c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  const HLS = ['yellow', 'green', 'blue', 'orange', 'pink', 'purple'], FR = ['thin', 'wood', 'glow', 'none'];
  // Hand-picked look per bot, to fit its character: light, dark, piece set, frame, highlight.
  const THEMED = {
    100: '#e9f6fc #8cc3dd totoy none blue', 150: '#e6f4d7 #6aa84f totoy none green', 275: '#fbe6cf #c8662a fantasy thin orange',
    400: '#eef6fb #5d8fb5 shapes thin blue', 500: '#fde8c8 #e8892f totoy none orange', 600: '#e9d3a6 #7a5230 chessnut wood orange',
    700: '#f6e4ec #b5718e classic thin pink', 800: '#dfe8b8 #6b8a3a totoy none green', 900: '#e3f4ef #3c9a8a flat thin green',
    1000: '#d9c8ff #6d3fd1 neon glow purple', 1100: '#efe6d0 #2f3e5c classic wood yellow', 1200: '#d8dcef #3a3f6b spatial glow purple',
    1300: '#fff3c4 #d4a017 shapes thick yellow', 1400: '#cfd8ff #1d2452 spatial glow blue', 1500: '#c9c9c9 #3b3b3b glyph thin yellow',
    1600: '#f3d9c9 #8e1b2b fantasy thick pink', 1700: '#ece3c6 #8a7a4a firi wood green', 1800: '#f2d2c8 #c0392b flat thin orange',
    1900: '#dfe6ea #5f7380 rhosgfx thin blue', 2000: '#cfcac2 #6f6a63 celtic thick yellow', 2100: '#e6dcc4 #5b6e3e celtic wood green',
    2200: '#e7d6f5 #5b2a86 fantasy glow purple', 2300: '#e4e8ec #6b7a8a chessnut thick blue', 2400: '#e8e2ff #5a4bd1 glyph glow purple',
    2500: '#f4e1c1 #2f7f86 shapes thin orange', 2600: '#f0d9b5 #b58863 classic wood yellow', 2700: '#9a9ab0 #1c1c28 neon glow purple',
    2800: '#e9dcc3 #8b5a2b firi thin orange', 2900: '#c9d6f0 #22305e spatial thin blue', 3000: '#d8f5e4 #1f8a5b rhosgfx glow green',
    3100: '#e6c9b8 #5a1f1f fantasy thick orange', 3200: '#dcecf5 #2c6e8f papercut none green',
  // Looks for the characters added with the opponent types (Nov 2), same format: light dark set frame highlight
    300: '#d3efc2 #3f8f3a letters thin green', 325: '#f0e2cc #8a5a2b classic wood orange', 350: '#d9ecf7 #e0793a papercut thin orange',
    450: '#fff0b3 #3a3a2a shapes thick yellow', 550: '#efe3d3 #7b5e49 firi none orange', 650: '#fbe3c8 #b8412a chessnut thick orange',
    750: '#fadde9 #8e3b78 glyph thin pink', 850: '#f4e8c1 #5f7f3b letters wood green', 950: '#ebdfc4 #7a5c2e celtic wood yellow',
    1050: '#ffe3c2 #0f8b8d neon glow orange', 1150: '#ead5c5 #9c4a35 spatial wood orange', 1250: '#c8f7e8 #1d3557 neon glow green',
    1350: '#eceff1 #7b8794 rhosgfx thin blue', 1450: '#fbdce6 #a13a66 classic glow pink', 1550: '#dbead2 #4d6e50 papercut wood green',
    1650: '#e5e8f2 #4a5575 flat glow blue'
  };
  // A bot with no hand-picked look (a new one) falls back to golden-angle hues, which keep neighbouring bots apart.
  const lookFor = (bot, i, sets) => {
    const name = [bot.n + "'s look", 'Earned by beating ' + bot.n + ' (' + bot.e + ') with no help'], t = THEMED[bot.k !== undefined ? bot.k : bot.e];
    if (t) { const [lightC, darkC, pieces, frame, hl] = t.split(' '); return name.concat([{ theme: 'custom', lightC, darkC, pieces, tex: 'soft', frame, coords: 'in', hl }]); }
    const h = Math.round(i * 137.5) % 360;
    return name.concat([{ theme: 'custom', lightC: hex(h, 45, 88), darkC: hex(h, 38, 42), pieces: sets[i % sets.length], tex: i % 2 ? 'soft' : 'flat', frame: FR[i % FR.length], coords: 'in', hl: HLS[i % HLS.length] }]);
  };
  // Names of the looks still to earn, so Board settings can show them locked.
  const bk = b => b.k !== undefined ? b.k : b.e;   // saved by the frozen key (old rating)
  const locked = (bots, got) => bots.filter(b => !got[bk(b)]).map(b => b.n + "'s look");
  // The bot this game earns, or null: a win, unaided, against a listed bot strength.
  const earned = (ev, bots) => ev && ev.win && ev.unaided ? bots.find(b => b.e === ev.elo) || null : null;
  // Extra board colours (B9): [id, name, light, dark, rating]. Your first win against a bot at or above the rating unlocks it. Change freely.
  const EXTRA = [['sky', 'Sky', '#e3f1fb', '#5b9bd5', 800], ['mint', 'Mint', '#e0f5ea', '#4fa883', 1200], ['sunset', 'Sunset', '#fde7cf', '#e06c4b', 1600],
    ['royal', 'Royal', '#e8e0f5', '#5b3f9e', 2000], ['gold', 'Gold', '#fbf0c9', '#c9962b', 2400], ['obsidian', 'Obsidian', '#8f93a3', '#14161f', 2800]];
  // Ids of the extra colours a win at this rating opens (any win, helped or not; not yet owned ones are the caller's job).
  const unlockedBy = (ev, extra) => ev && ev.win ? extra.filter(x => ev.elo >= x[4]).map(x => x[0]) : [];
  if (typeof module !== 'undefined') { module.exports = { hex, lookFor, earned, locked, THEMED, EXTRA, unlockedBy }; return; }

  const A = window.ChessApp, CS = window.ChessSet, B = window.ChessBots; if (!A || !CS || !B) return;
  const sets = CS.SETS.map(s => s[0]), base = CS.LOOKS.length;
  const show = () => { const got = A.store.get('botlooks', {}); CS.LOOKS.length = base; B.R.forEach((b, i) => { if (got[bk(b)]) CS.LOOKS.push(lookFor(b, i, sets)); }); CS.LOCKED = locked(B.R, got); };
  show();
  // Extra colours sit in the normal picker just before Custom; locked ones show greyed (chess-board-ui.js reads CS.themeLock).
  CS.THEMES.splice(CS.THEMES.length - 1, 0, ...EXTRA.map(x => x.slice(0, 4)));
  CS.themeLock = id => { const x = EXTRA.find(e => e[0] === id); return x && !A.store.get('boardunlocks', {})[id] ? x[4] : 0; };
  A.bus.on('botgame', ev => {
    const bu = A.store.get('boardunlocks', {}), nw = unlockedBy(ev, EXTRA).filter(id => !bu[id]);
    if (nw.length) { nw.forEach(id => { bu[id] = Date.now(); }); A.store.set('boardunlocks', bu); window.A && window.A.toast && window.A.toast('New board colours unlocked: ' + nw.map(id => EXTRA.find(e => e[0] === id)[1]).join(', ') + ' (Board settings > Board colours).', 5000); }
  });
  A.bus.on('botgame', ev => {
    const b = earned(ev, B.R), got = A.store.get('botlooks', {}); if (!b || got[bk(b)]) return;
    got[bk(b)] = Date.now(); A.store.set('botlooks', got); show();
    const L = lookFor(b, B.R.indexOf(b), sets);
    A.bus.emit('prog:unlock', { kind: 'look', id: 'bot-' + bk(b), label: L[0] + ' (Settings > Board > Looks)' });
    const P = window.Progression; if (!(P && P.rpgOn()) && window.A && window.A.toast) window.A.toast('Unlocked: ' + L[0] + '. Find it in Settings > Board > Looks.', 5000);
  });
})();
