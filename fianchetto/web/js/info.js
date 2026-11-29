/* Info on every page (REDESIGN App-wide, Nov 8): a small ⓘ above each chess page says what it is and why it helps;
   pages and Board Sense games with an intro show it once, never forced (close, or turn all intros off).
   Info.page(el, tabId) draws the row (called from ChessUI.show); Info.more(el, key) opens the deeper about view in place (Info.aboutOf / aboutHtml are its pure parts); Info.all() opens the About list; seen keys in ChessApp.store 'info-seen'.
   Pure part (TEXT, entry, shouldIntro, markSeen, setIntros) works in Node: tools/info-test.js */
(function (root) {
  const TEXT = {
    home: { what: 'Your start page: today\'s card, the daily puzzle and your journey.', why: 'A little every day beats a lot once a week. The card picks what you need most.' },
    online: { what: 'Play people online, or a friend on the same network.', why: 'Real opponents make real mistakes, and you learn to punish them.' },
    play: { what: 'Play the bots, from total beginner to very strong, each with its own style.', why: 'Games against a fitting opponent are where training turns into results.' },
    daily: { what: 'One slow game against a bot, a move a day.', why: 'Time to think each move through, the way you should in a real game.' },
    tourney: { what: 'A small tournament against bots.', why: 'Several games in a row train stamina and nerves, not just moves.' },
    ways: { what: 'Every way to train, on one page.', why: 'Pick by what you want today: a quick game, a skill, a story.' },
    minis: { what: 'Short challenges and harder puzzles with no clock.', why: 'Small goals you can finish keep you coming back.' },
    boardsense: { what: 'Board Sense: games that train seeing the board in your head.', why: 'Strong players see more before they move: what hangs, what changed, where the pieces go. That is trainable.', intro: 'These games are hard on purpose. You will forget pieces, miss checks and lose track of a line. That is the training: each miss shows you what your eye skips. Every game starts easy and gets harder only when you are ready. Ten minutes a day is enough.' },
    gameshub: { what: 'Chess games and variants for fun.', why: 'Play keeps chess fun, and fun keeps you training.' },
    skills: { what: 'Your skills, how they grow and what to train next.', why: 'You see where you are strong and where points are easy to win.' },
    career: { what: 'A chess career: climb from club player upwards.', why: 'A long goal turns single games into a path.' },
    story: { what: 'Story modes: characters, places and chess.', why: 'A story gives every game a reason.' },
    puzzles: { what: 'Endless puzzles: find the best move.', why: 'Tactics decide most games below master level. Seeing patterns fast wins points.', intro: 'Solve the puzzle as if it were your own game: look at every check, capture and threat before you move. Guessing teaches nothing. When you miss one, try again, then look at why the right move works. Slow and right beats fast and wrong.' },
    smart: { what: 'Smart puzzles: puzzles you miss come back until you know them.', why: 'Seeing a pattern once is not enough. Repeats at the right time make it stick.', intro: 'This is the hard way, and it works: the puzzles you miss come back, again and again, until you solve them fast. You will see the same positions often. That is the point. The patterns become yours.' },
    psets: { what: 'Puzzle sets: a fixed group of puzzles you solve again and again.', why: 'Each pass is faster. Speed on known patterns turns into speed in your games.' },
    rush: { what: 'Puzzle rush: as many puzzles as you can, against the clock.', why: 'Trains fast pattern spotting for quick games.' },
    courses: { what: 'Courses: step-by-step lessons with tasks on the board.', why: 'Ideas you learn in order stay; random facts fade.' },
    openings: { what: 'Openings: the first moves and the ideas behind them.', why: 'Know why the moves are played, and you know what to do when your opponent leaves the book.', intro: 'Do not memorise lines. Learn the idea behind each move: where the pieces want to go and which pawn break follows. When your opponent leaves the book, the ideas still tell you what to do.' },
    endgames: { what: 'Endgames: the positions every player must know.', why: 'A won endgame only counts if you can win it.', intro: 'Start with the basics: king and pawn, then rook endings. Play each position out against the engine until you win it every time. A few positions known well are worth more than many seen once.' },
    games: { what: 'Famous games, move by move, with notes.', why: 'Great games show plans you can copy.' },
    basics: { what: 'Board basics: how the pieces move and the first ideas.', why: 'A strong base makes every later step easier.' },
    coach: { what: 'Coach: advice on your games and what to train.', why: 'Someone looking at your games finds what you miss.' },
    history: { what: 'Chess history: champions, legends and great moments.', why: 'The players behind the moves make the ideas easier to remember.' },
    glossary: { what: 'Chess words explained in plain language.', why: 'Knowing the terms makes books, lessons and coach comments easier to follow.' },
    analysis: { what: 'Analysis: go through any game with the engine.', why: 'Your own mistakes teach you more than anything else.', intro: 'Load one of your games and step through it. Look at the moves where the engine disagrees, and ask why before you read the answer. One mistake understood is worth more than a whole game skimmed.' },
    explorer: { what: 'Explorer: which moves are played from a position, and how they score.', why: 'Check your opening against what real players do.' },
    lab: { what: 'Bot labs: build a bot, then play it or watch it play.', why: 'See how settings change a bot\'s strength and style.', intro: 'Change one setting at a time and play the bot to see what it does. Bots here are for learning and fun: a weaker bot you can beat, a stronger one that shows you what you miss.' },
    library: { what: 'Library: your own chess books, read in the app, with the diagrams playable on a board.', why: 'A book you can click through and play out gets read and remembered. Fianchetto ships no books: you add your own.', intro: 'Add a book you own with Get books, then open it and click any diagram to play it on the board. Mark what you want to come back to. Read a little each day, with a board in front of you.' },
    profile: { what: 'Your profile: ratings, stats and progress.', why: 'Progress you can see keeps you going.' },
    mygames: { what: 'Your saved games.', why: 'Go back to your own games: that is where your mistakes are.' },
    trainer: { what: 'Your training plan: what to train this week, from your games.', why: 'A plan stops you from only training what you already like.' },
    research: { what: 'Player research: look up a player\'s games and style.', why: 'Prepare for a real opponent.' },
    trophies: { what: 'Trophies you have won.', why: 'A record of how far you have come.' },
    settings: { what: 'Board settings: pieces, colours, sounds and how the board behaves.', why: 'A board that is easy to read helps you see more.' }
  };
  /* the deeper about page (Info.about): how it works and where its numbers come from, per page */
  const ABOUT = {
    home: { how: 'The card looks at what you did lately and what you have not touched, and suggests one thing. The daily puzzle changes each day.', nums: 'Streaks and counts come from your own games and puzzles on this device. Everything is kept in this browser; nothing is sent anywhere.' },
    online: { how: 'Pick a friend on your network or an online site you have connected. A game is a normal game with a clock, played move by move.', nums: 'Ratings shown are the ones the site or your own results give. Without a connection the page still opens; only online play waits.' },
    play: { how: 'Pick a bot, a colour and a time. The bots differ in strength and style: some trade, some attack, some defend. Take-backs and hints are yours to switch on.', nums: 'A bot\'s number is its approximate playing strength. Your rating moves only after games you play without help. Everything is kept in this browser; nothing is sent anywhere.' },
    daily: { how: 'You make one move a day; the bot answers; the game goes on until it ends. Nothing runs on a clock.', nums: 'The result goes into your games list like any other game. Everything is kept in this browser; nothing is sent anywhere.' },
    tourney: { how: 'You play the bots in turn. A win scores a point, a draw half. The table at the end shows where you finished.', nums: 'Points are counted from the games of this tournament only.' },
    ways: { how: 'Each card opens one way to train. The Staircase tile shows the next step on your own path.', nums: 'Nothing here has a number of its own: each card shows the page it opens.' },
    minis: { how: 'Small boards with one goal each: reach a square, mate in a few, win a piece. There is no clock, so you can think.', nums: 'Each goal counts when you solve it. Everything is kept in this browser; nothing is sent anywhere.' },
    boardsense: { how: 'Each game hides or removes something you normally rely on, then asks what you saw. A round gets harder only after you do well, and easier after you miss.', nums: 'The rating per game goes up with right answers and down with misses, a little like a chess rating. The history of rounds is kept on this device.' },
    gameshub: { how: 'Pick a game or a chess variant. Each has its own short rules shown before the first move.', nums: 'Scores are kept per game, on this device.' },
    skills: { how: 'Each skill grows from the games and puzzles that train it. Level is effort and only grows; rating is how well you play and can fall.', nums: 'XP comes from what you finish. Ratings come from your results in the training games. Everything is kept in this browser; nothing is sent anywhere.' },
    career: { how: 'You start low and play events to earn points and titles. Each step has a goal to reach before the next one opens.', nums: 'Points and titles are counted from your results in career games only.' },
    story: { how: 'Each story is a run of chapters. A chapter is a chess task; the story goes on when you solve it.', nums: 'Progress is the chapters you have finished.' },
    puzzles: { how: 'A puzzle is a real position with one best move, or a short line. Pick a theme or take any. A wrong move shows why it fails.', nums: 'Puzzle ratings come from how you do: right answers raise yours, misses lower it. Everything is kept in this browser; nothing is sent anywhere.' },
    smart: { how: 'A puzzle you miss comes back sooner; one you solve comes back later and later. Spacing is what makes a pattern stick.', nums: 'The schedule is worked out from your own answers and times, on this device.' },
    psets: { how: 'A set is a fixed group of puzzles. You go through it again and again; each pass is timed against the last.', nums: 'Times and passes are your own, kept on this device.' },
    rush: { how: 'Solve puzzles one after another until the clock runs out or you miss too many. Each puzzle is a bit harder.', nums: 'The score is the number solved in the run. Your best is kept on this device.' },
    courses: { how: 'A course is a list of lessons. A lesson mixes short explanations with tasks you play on the board. Finished lessons are ticked.', nums: 'Ticks and percentages count the lessons you finished.' },
    openings: { how: 'Pick an opening and play through its main lines with the idea of each move beside the board. Then test yourself against the lines.', nums: 'Move lists come from the opening book built into the app. How often a line is played comes from real games where shown.' },
    endgames: { how: 'Each position is set up on the board. You play it against the engine until you win or draw it as the position demands.', nums: 'A position counts as learned when you finish it; the list shows which you have done.' },
    games: { how: 'Step through famous games a move at a time. Notes appear at the moves that matter; you can also play on from any position.', nums: 'The moves and notes ship with the app. Nothing needs the internet.' },
    basics: { how: 'Short lessons and games for the pieces, the board and the first ideas. Each one is small enough to finish in a few minutes.', nums: 'Ticks show the lessons you finished.' },
    coach: { how: 'The coach reads your games and results and lists what to work on. With AI switched on it can also explain in words; without it you still get the list.', nums: 'Advice comes from your own games on this device: where you lose points, which phase, which kind of mistake.' },
    history: { how: 'Stories of players, matches and ideas, one short page each.', nums: 'Texts ship with the app. Nothing needs the internet.' },
    glossary: { how: 'Words are listed alphabetically with a short plain meaning. Search to jump to one.', nums: 'Definitions ship with the app.' },
    analysis: { how: 'Paste or open a game and the engine checks every move. Moves that lose a lot are marked and the better move is shown.', nums: 'Scores come from the chess engine, in pawns: plus is better for White, minus for Black. They are an estimate, not a fact.' },
    explorer: { how: 'Pick a position and see the moves that were played from it, how often and how they scored.', nums: 'Counts come from the game collection the page uses, shown on the page. With no collection the page says so.' },
    lab: { how: 'A bot has settings for strength, style and how much it blunders. Change one, play it, and see what changed.', nums: 'A bot\'s strength is estimated from its settings and from games it has played here.' },
    library: { how: 'Add a book file you own. The app reads its text and finds the diagrams so you can play them on a board.', nums: 'Everything is read and kept on this device. Books are never uploaded.' },
    profile: { how: 'One page for your ratings, results and progress, split by game type and by time.', nums: 'Every number is counted from your games and puzzles on this device.' },
    mygames: { how: 'Every game you played or imported is listed. Open one to replay it, or send it to analysis.', nums: 'Games are kept in this browser. Back them up in Settings to move them to another device.' },
    trainer: { how: 'The plan looks at your recent mistakes and picks a few things to train this week, with links straight to them.', nums: 'The plan comes from your own games on this device.' },
    research: { how: 'Enter a player and the page lists their games and what they like to play.', nums: 'Games come from the source you connect; without a connection the page tells you so.' },
    trophies: { how: 'A trophy is given when you reach its goal. Open one to see what it was for.', nums: 'Trophies are counted from your own results on this device.' },
    settings: { how: 'Every change shows on the board at once. Pieces, colours and sounds can be set separately.', nums: 'Settings are saved in this browser only.' }
  };
  /* Board Sense games: the what comes from the game's own desc; these are the intros (shown once before the first round) */
  const GAMES = {
    flash: 'Your memory will fail here at first. That is normal. Do not try to remember squares; remember what the pieces do: the pawn chain, the king behind it, the knight on its outpost. Positions you understand, you remember.',
    fog: 'A real game, but part of the board is hidden. The pieces are still there. Keep the board in your head; when you bump into a hidden piece, it counts. This is how strong players think: the board in the head, not on the table.',
    ghost: 'The board stays frozen while the moves are read out. You must play them in your head. It feels slow and clumsy at first. Every strong player had to learn this; it is how you calculate.',
    lines: 'Draw every attack and every defence from memory. Most blunders are a missed line: a piece that was attacked, or no longer defended. Here you learn to see the lines before you move.',
    sight: 'No board at all. Colours of squares, diagonals, knight jumps, all in your head. It sounds dry. It is the base that makes every calculation faster.',
    structure: 'Pawns decide the plan. Read the structure: weak pawns, holes, outposts. Once you see it, you know where your pieces belong, even without calculating.',
    threat: 'Find every check, every capture, every piece that hangs. Strong players do this on every move without thinking. Here you train it until you do too.',
    vis: 'A line of moves, the board frozen. Climb one rung at a time: each rung adds a move to hold in your head. Go slowly; a right answer counts more than a fast one.',
    pocket: 'Tiny boards, one best first move. Small boards make the idea clear; the same ideas win games on the big board.',
    tactic: 'Puzzles you miss come back after a while until you know them. Expect repeats. That is how the patterns stick.'
  };
  const st = () => root.ChessApp && root.ChessApp.store;
  const seen = () => (st() && st().get('info-seen', {})) || {};
  const introsOn = () => !st() || st().get('info-intros', true) !== false;
  const entry = key => TEXT[key] || null;
  const introOf = key => key.startsWith('bs:') ? GAMES[key.slice(3)] || '' : (TEXT[key] && TEXT[key].intro) || '';
  const shouldIntro = key => !!introOf(key) && introsOn() && !seen()[key];
  const markSeen = key => { const s = seen(); s[key] = 1; if (st()) st().set('info-seen', s); };
  const setIntros = on => { if (st()) st().set('info-intros', !!on); };
  /* the page tip shows on the first 3 visits (counted in 'info-visits'), then only in the ⓘ panel; a miscount from a re-render only ends it sooner */
  const visit = key => { const v = (st() && st().get('info-visits', {})) || {}; v[key] = (v[key] || 0) + 1; if (st()) st().set('info-visits', v); return v[key]; };
  const tipOn = (key, n) => shouldIntro(key) && n <= 3;
  const H =s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const aboutOf = key => { const e = TEXT[key], a = ABOUT[key]; return e && a ? { what: e.what, why: e.why, how: a.how, nums: a.nums } : null; };
  const aboutHtml = key => { const a = aboutOf(key); if (!a) return ''; const sec = (t, x) => '<div style="margin-top:8px"><b>' + t + '</b><div>' + H(x) + '</div></div>'; return '<div class="card info-intro info-more" data-ik="' + key + '"><div class="row" style="gap:8px;align-items:center"><button class="ib" data-i="back">&larr; Back</button><b>About this page</b></div>' + sec('What it is', a.what) + sec('Why it helps', a.why) + sec('How it works', a.how) + (introOf(key) ? sec('Before you start', introOf(key)) : '') + sec('Where the numbers come from', a.nums) + '</div>'; };
  const card = (key, title, body, startLabel) => '<div class="card info-intro" data-ik="' + key + '"><div class="small mute" style="margin-bottom:4px">' + H(title) + '</div><div>' + H(body) + '</div><div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="pri" data-i="ok">' + H(startLabel) + '</button><button class="ib" data-i="off">Don\'t show intros</button></div></div>';
  const wireCard = (host, key, done) => { host.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { markSeen(key); if (b.dataset.i === 'off') setIntros(false); done(); }; }); };

  /* the info row above a chess page: a quiet one-line tip (first 3 visits) beside the ⓘ button */
  const tip = key => '<div class="info-tip"><span class="info-tt">Tip: ' + H(introOf(key)) + '</span><button class="info-tb" data-i="more">more</button><button class="info-tb" data-i="x" aria-label="Hide tip">&times;</button></div>';
  const page = (el, key) => {
    if (!el) return; const e = entry(key); if (!e) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="info-row">' + (introOf(key) && tipOn(key, visit(key)) ? tip(key) : '') + '<button class="info-b" aria-label="About this page" title="What is this?">ⓘ</button></div><div class="info-slot"></div>';
    el.querySelector('.info-b').onclick = ev => pop(ev.currentTarget, key);
    const t = el.querySelector('.info-tip'); if (!t) return;
    t.querySelector('[data-i="x"]').onclick = () => { markSeen(key); t.remove(); };
    const m = t.querySelector('[data-i="more"]'); m.onclick = () => { const o = t.classList.toggle('open'); m.textContent = o ? 'less' : 'more'; };
  };
  /* the deeper about view, opened in place under the Info button; Back closes it and puts the focus on the button */
  const more = (el, key) => { const slot = el && el.querySelector('.info-slot'); if (!slot || !aboutOf(key)) return; slot.innerHTML = aboutHtml(key); const b = slot.querySelector('[data-i="back"]'); b.onclick = () => { slot.innerHTML = ''; const i = el.querySelector('.info-b'); if (i && i.focus) i.focus(); }; b.focus && b.focus(); };
  const pop = (anchor, key) => {
    const e = entry(key), A = root.A; if (!e || !A || !A.pop) return;
    const intro = introOf(key);
    const p = A.pop(anchor, '<div style="max-width:300px"><div><b>What:</b> ' + H(e.what) + '</div><div style="margin-top:6px"><b>Why:</b> ' + H(e.why) + '</div>' + (intro ? '<div class="small" style="margin-top:8px">' + H(intro) + '</div>' : '') + '<div style="margin-top:10px">' + (aboutOf(key) ? '<a href="#" data-i="more">More about this page</a> &middot; ' : '') + '<a href="#" data-i="all">About every page</a></div></div>', 'right');
    const a = p && p.querySelector('[data-i="all"]'); if (a) a.onclick = ev => { ev.preventDefault(); A.closePop(); all(); };
    const m = p && p.querySelector('[data-i="more"]'); if (m) m.onclick = ev => { ev.preventDefault(); A.closePop(); const host = anchor.closest && anchor.closest('.info-row'); more(host && host.parentNode, key); };
  };
  /* the deeper page: every entry, plus the intros switch */
  const all = () => {
    const A = root.A; if (!A || !A.dlg) return; const LK = root.LOOKS, names = { library: 'Library' };
    if (LK) { (LK.groups || []).forEach(g => g.tabs.forEach(t => { names[t[0]] = t[1]; })); Object.values(LK.subs || {}).forEach(s => s.forEach(t => { names[t[0]] = t[1]; })); }
    A.dlg('<h3 style="margin-top:0">About Fianchetto\'s pages</h3><label class="row" style="gap:6px;margin-bottom:10px"><input type="checkbox" id="info-on"' + (introsOn() ? ' checked' : '') + '> Show intros the first time (<a href="#" id="info-reset">show them all again</a>)</label><div style="max-height:60vh;overflow:auto">' + Object.keys(TEXT).map(k => '<div style="margin-bottom:10px"><b>' + H(names[k] || k) + '</b><div class="small">' + H(TEXT[k].what) + ' ' + H(TEXT[k].why) + '</div></div>').join('') + '<div style="margin-bottom:10px"><b>What turning AI on adds</b><div class="small">AI is optional and off by default; everything else works without it. Turn it on in Settings, Advanced, and the AI buttons appear: the coach chat, Explain on engine lines and analysis, advice on your games, and translation of book pages. Until then they stay hidden.</div></div></div><button class="pri" id="info-x" style="margin-top:10px">Close</button>', true);
    const q = id => document.getElementById(id);
    q('info-on').onchange = ev => setIntros(ev.target.checked);
    q('info-reset').onclick = ev => { ev.preventDefault(); if (st()) st().set('info-seen', {}); setIntros(true); q('info-on').checked = true; A.toast('Intros will show again.'); };
    q('info-x').onclick = A.closeDlg;
  };

  /* Board Sense: the game intro before the first round, through the core's beforeStart hook */
  const hookBS = () => {
    const BS = root.BoardSense; if (!BS || !BS.hooks || hookBS.done) return; hookBS.done = 1;
    BS.hooks.beforeStart.push((id, host, opts, go) => {
      const key = 'bs:' + id; if (!shouldIntro(key) || !host || !host.ownerDocument) return null;
      host.innerHTML = card(key, 'Before you start', introOf(key), 'Start');
      wireCard(host, key, go); return () => { };
    });
  };
  if (root.document) {
    const css = root.document.createElement('style');
    css.textContent = '.info-row{display:flex;align-items:center;justify-content:flex-end;margin:-6px 0 2px}.info-tip{flex:1;min-width:0;display:flex;align-items:center;gap:2px;color:var(--mute);font-size:13px}.info-tt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.info-tip.open .info-tt{white-space:normal}.info-tb{background:none;border:0;color:var(--mute);min-height:44px;padding:0 8px;font:inherit;cursor:pointer;text-decoration:underline}.info-tb:hover,.info-tb:focus-visible{color:var(--text)}.info-b{background:none;border:0;padding:2px 6px;min-width:44px;min-height:44px;font-size:18px;line-height:1;opacity:.7;cursor:pointer;color:inherit}.info-b:hover,.info-b:focus-visible{opacity:1}.info-intro{padding:12px;margin-bottom:12px;max-width:640px}';
    root.document.head.appendChild(css);
    hookBS(); root.addEventListener && root.addEventListener('load', hookBS);
  }
  root.Info = { TEXT, GAMES, ABOUT, aboutOf, aboutHtml, more, entry, introOf, shouldIntro, markSeen, setIntros, visit, tipOn, tip, page, pop, all };
})(typeof window !== 'undefined' ? window : globalThis);
