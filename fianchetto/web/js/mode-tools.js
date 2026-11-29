// Mode tools kit (Batch 3): one list of every tool in the app, so each mode can say "do 3 of X" and see when it is done. Sets window.ModeTools. Self-check: node tools/modetools-test.js
//   list, get(id), open(id, ctx, spec?), mount(spec, host, done) (Start here lesson inside a screen); open opens its tab and counts as one use for tools with no XP source; count(id, since) (uses since time t), onUse(fn(toolId)) -> unsubscribe
//   A use = a prog:xp event whose source belongs to the tool (puzzles, bot games, books... all give XP already), a finish event (ach: ChessAch.event name), or an open() for tools with neither.
//   shortcut: courses give XP under openings/endgames/tactic/book, so a course lesson also counts for those tools; split when courses get their own source.
(function (root) {
  const TOOLS = [
    { id: 'puzzles', name: 'Puzzles', tab: 'puzzles', src: ['puzzles'] },
    { id: 'smart', name: 'Smart puzzles', tab: 'smart', src: ['tactic', 'tactic:drift', 'tactic:curveball'] },
    { id: 'rush', name: 'Puzzle rush', tab: 'rush', src: [], ach: ['rush'] },
    { id: 'bots', name: 'Bot game', tab: 'play', src: ['botgame'] },
    { id: 'online', name: 'Online game', tab: 'online', src: [], ach: ['online'] },
    { id: 'boardsense', name: 'Board Sense game', tab: 'gameshub', src: 'bs' },   // 'bs' = any Board Sense game id
    { id: 'challenges', name: 'Challenges', tab: 'minis', src: [], ach: ['mini'] },
    { id: 'books', name: 'Library book', tab: 'books', src: ['book'] },
    { id: 'courses', name: 'Course lesson', tab: 'courses', src: [], ach: ['lesson'] },
    { id: 'openings', name: 'Openings', tab: 'openings', src: ['openings'] },
    { id: 'endgames', name: 'Endgames', tab: 'endgames', src: ['endgames'] },
    { id: 'review', name: 'Game review', tab: 'analysis', src: ['review'] }
  ];
  const KEEP = 500;   // uses kept per tool
  const HIDDEN = [{ id: 'learn', name: 'Start here lesson', tab: 'learn', src: [] }, { id: 'basics', name: 'Board basics', tab: 'basics', src: ['pocket'], ach: ['mini'] }];   // for get() only, not in list (the Staircase beginner track: StartLessons, embedded with mount(); Learn > Board basics: Mini Board Mates XP or a finished mini game); themes that give every listed tool a door don't need one
  const A = () => root.ChessApp, get = id => TOOLS.find(t => t.id === id) || HIDDEN.find(t => t.id === id) || null;
  const bsIds = () => { const BS = root.BoardSense; return BS && BS.list ? BS.list().map(g => g.id) : []; };
  // which tools a prog:xp source counts for
  const ALL = () => TOOLS.concat(HIDDEN);
  const toolsFor = (src, bs) => { const base = String(src).split(':')[0]; return ALL().filter(t => t.src === 'bs' ? bs.includes(src) || bs.includes(base) : t.src.includes(src)).map(t => t.id); };
  const load = () => { const s = A() && A().store; return (s && s.get('modetools', null)) || {}; };
  const save = d => { const s = A() && A().store; if (s) s.set('modetools', d); };
  const fns = [];
  const onOpen = t => !t.src.length && !t.ach;   // only tools with no way to tell a real finish count when opened
  const use = id => { const d = load(); (d[id] = d[id] || []).push(Date.now()); if (d[id].length > KEEP) d[id] = d[id].slice(-KEEP); save(d); fns.forEach(f => { try { f(id); } catch (e) { console.error(e); } }); };
  const pickBot = elo => { try { const S = JSON.parse(ls.get('pbset', '{}')); S.bot = elo; S.exact = 0; S.pre = 1; S.v = 2; ls.set('pbset', JSON.stringify(S)); } catch (e) { } };   // the setup of chess-botsplay.js; no ls (not in a browser) = nothing
  const T = root.ModeTools = {
    list: TOOLS, get, toolsFor,
    /* spec (optional, a Staircase step): spec.bot = rating of the bot to preselect on the Play bots screen */
    open(id, ctx, spec) {   // spec.course + spec.lesson: open that course lesson; no ctx.show: the app's own ChessUI.show
      const t = get(id); if (!t) return false; if (onOpen(t)) use(id); if (id === 'bots' && spec && spec.bot) pickBot(spec.bot);
      if (spec && spec.now && root.ChessUI) {   // spec.now (a Your journey choice): skip the menu and start on a board; Board basics picks the game (rotates by day)
        const U = root.ChessUI; if (id === 'bots') { const P = U._pb || (U._pb = {}); P.go = 1; P.game = false; P.mode = 'quick'; }
        if (id === 'basics') { const g = ['pocket', 'coord', 'attack', 'pawnwars']; U.pendingMini = spec.mini || g[Math.floor(Date.now() / 864e5) % g.length]; }
      }
      if (id === 'courses' && spec && spec.course && spec.lesson && root.ChessUI) root.ChessUI.pendingCourse = { course: spec.course, lesson: spec.lesson };
      const show = ctx && ctx.show ? ctx.show.bind(ctx) : root.ChessUI && root.ChessUI.show; if (show) show(t.tab); return true;
    },
    /* a step with spec.lesson (tool 'learn'): draws that Start here lesson into host; returns a cleanup function, or false if lessons are missing. done(result) when finished. */
    mount(spec, host, done) { const SL = root.StartLessons; if (!spec || !spec.lesson || !SL || !host) return false; SL.open(spec.lesson, host, r => { if (done) done(r); }); return () => { host.innerHTML = ''; }; },
    count(id, since) { return (load()[id] || []).filter(x => x >= (since || 0)).length; },
    onUse(fn) { fns.push(fn); return () => { const i = fns.indexOf(fn); if (i >= 0) fns.splice(i, 1); }; },
    _use: use, onOpen
  };
  const hook = () => { const b = A() && A().bus; if (!b || !b.on) return false; let lastBot = null; b.on('botgame', g => { lastBot = g; }); b.on('prog:xp', e => { if (!e || !e.source || (e.source === 'botgame' && lastBot && lastBot.resigned && !lastBot.win)) return; toolsFor(e.source, bsIds()).forEach(use); }); return true; };
  // ach: a ChessAch.event (fired when a rush, online game, mini or course lesson really finishes) counts as a use; a mini only opened sends open: 1
  const achHook = () => { const C = root.ChessAch; if (!C || C._mt) return !!C; const ev = C.event; C._mt = 1; C.event = function (n, d) { if (!(d && d.open)) ALL().filter(t => t.ach && t.ach.includes(n)).forEach(t => use(t.id)); return ev.apply(this, arguments); }; return true; };
  if (!achHook() && root.addEventListener) root.addEventListener('load', achHook, { once: true });
  if (!hook() && root.addEventListener) root.addEventListener('load', hook, { once: true });
})(typeof window !== 'undefined' ? window : globalThis);
