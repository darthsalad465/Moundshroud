// Bot labs: the screen behind Bots > Bot labs (it replaces the old Engine Lab as the first view; the old screen lives on under Technical > Engine tools).
// Fun side: Start from (copy any roster / old cast / My bot), name, Elo + scale (the TRUE rating: typing one solves the base under the traits), style, traits in rating points (MyBots.traitRow; folds for the rest), finer options, then Save / Play it / Watch a match.
// Technical side: engine, think time, lines and depth, the engine's own settings explained. Everything is a MyBots cfg (my-bots.js) played by the one bot brain (Chess.brain), so it works on every engine, with no server, with AI off.
//   BotLabs.startFrom('roster:<id>' | 'cast:<rating>' | 'mine:<id>') -> { name, cfg, id? } (a copy, cfg normalised) or null.   BotLabs.sources() -> [{ name, items: [[value, label]] }] for the Start from list.
// Self-check: node tools/bot-labs-test.js
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const M = () => root.MyBots, copy = o => JSON.parse(JSON.stringify(o));
  const startFrom = src => {
    const m = M(), i = String(src || '').indexOf(':'); if (!m || i < 1) return null; const kind = src.slice(0, i), id = src.slice(i + 1);
    if (kind === 'roster') { const sp = root.BotRoster && root.BotRoster.spec(id); return sp && sp.cfg ? { name: sp.name, cfg: m.normCfg(copy(sp.cfg)) } : null; }
    if (kind === 'mine') { const b = m.list().find(x => x.id === id); if (!b || (!b.cfg && m.kindOf(b.spec) !== 'bot')) return null; return { name: b.name, id: b.id, cfg: m.normCfg(copy(b.cfg || { rating: m.eloOf(b.spec) || 1200 })), ms: +m.keys(b.spec).ms || 0 }; }
    if (kind === 'cast') { const ch = root.ChessBots && root.ChessBots.R && root.ChessBots.R.find(x => String(x.e) === id); if (!ch) return null; const ck = ch.k !== undefined ? ch.k : ch.e; return { name: ch.dn || ch.n, cfg: m.normCfg(copy(m.override(ck) || Object.assign(m.newCfg(ch.type), { rating: ch.e }))) }; }
    return null;
  };
  const sources = () => {
    const out = [], R = root.BotRoster, B = root.ChessBots, m = M();
    if (R) R.cats.forEach(c => { const l = R.list(c.id); if (l.length) out.push({ name: c.name, items: l.map(b => ['roster:' + b.id, b.name + ' (' + b.elo + ')']) }); });
    if (B && B.R) out.push({ name: 'Old cast', items: B.R.slice().sort((a, b) => a.e - b.e).map(b => ['cast:' + b.e, (b.dn || b.n) + ' (' + b.e + ')']) });
    const mine = m ? m.list().filter(b => b.cfg || m.kindOf(b.spec) === 'bot') : []; if (mine.length) out.push({ name: 'My bots', items: mine.map(b => ['mine:' + b.id, b.name]) });
    return out;
  };
  root.BotLabs = { startFrom, sources };
  const UI = root.ChessUI; if (!UI || !UI.sections || typeof document === 'undefined') return;
  const old = UI.sections.lab;   // the old Engine Lab (chess-sf.js), kept under Technical
  const KNOB = {   // plain sentences for the engine settings people see (UCI names)
    Threads: 'How many processor threads the engine uses. More is faster; Fianchetto sets it from Engine tools > Study power.', Hash: 'Memory the engine uses to remember positions, in MB. More helps long thinking; Fianchetto sets it for you.',
    MultiPV: 'How many best moves the engine reports. Fianchetto asks for several lines and lets the bot brain choose among them, so this is set for you.', 'Skill Level': 'Stockfish\'s own weakening (0-20). Not used: Fianchetto\'s own Elo setting makes the bot weaker, the same way on every engine.',
    UCI_Elo: 'The engine\'s own Elo limit. Not used: Fianchetto\'s own Elo setting is used instead.', UCI_LimitStrength: 'Switches the engine\'s own Elo limit on. Not used for the same reason.', 'Move Overhead': 'Milliseconds kept back per move for slow connections. Matters only with a clock; the default is fine.',
    Ponder: 'Think on the opponent\'s time. Off here: bots think when it is their turn.', 'Slow Mover': 'How much of the clock it uses per move (percent). Only with a clock.', Contempt: 'How much it avoids draws. Older engines only.', SyzygyPath: 'Folder of endgame tablebases. Leave empty unless you have them.',
    'Clear Hash': 'A button that empties the engine memory.', UCI_AnalyseMode: 'Tells the engine this is analysis, not a game.', UCI_Chess960: 'Chess960 start positions.', UCI_ShowWDL: 'Shows win/draw/loss chances in the engine output.', 'Minimum Thinking Time': 'The least time per move, in ms.', EvalFile: 'The network file the engine evaluates with.' };
  const MS = [100, 200, 500, 1000, 2000], SPEEDS = [['pause', 'Pause'], ['normal', '1 move per second'], ['fast', 'Fast'], ['instant', 'Instant results']], DELAY = { normal: 1000, fast: 200, instant: 0 };
  UI.sections.lab = (host, api, ctx) => {
    const m = M(), C = root.Chess; if (!m || !C) { host.innerHTML = '<div class="card"><b>Bot labs</b><div class="small mute">The bot builder is not loaded here.</div></div>'; return () => { }; }
    if (root.Info && root.Info.page) root.Info.page(document.getElementById('acinfo'), 'lab');   // the Bots tab shows 'play' info; Bot labs gets its own row and intro
    const P = UI._pb || (UI._pb = {}), TB = C.BRAIN.trait, FOLDS = [['more', 'More', 'Long forced lines, time trouble'], ['pos', 'Position types', ''], ['eg', 'Endgame types', ''], ['kind', 'Tactic kinds', ''], ['style', 'Style, not strength', 'Changes how it resigns and takes draws, never its moves: 0 rating points.']], mark = z => z === 'hot' ? '&#9650;&#xFE0E;&#9650;&#xFE0E; ' : z === 'warm' ? '&#9650;&#xFE0E; ' : ''; let zh = '', dead = false, tab = 'fun', cfg = m.normCfg(null), name = '', src = '', editId = '', ms = 200, msg = '', oldStop = null, board = null, match = { run: 0, speed: 'normal', stop: false, rows: [] };
    const q = s => host.querySelector(s), set = sc => { dead || (host.querySelector('#bl-msg').textContent = msg = sc); };
    const load = s => { const r = startFrom(s); if (!r) return; src = s; cfg = r.cfg; name = r.id ? r.name : r.name + ' copy'; editId = r.id || ''; if (r.ms) ms = r.ms; msg = ''; };
    if (P.labFrom) { load(P.labFrom); P.labFrom = ''; }
    const elo = () => cfg.rating + cfg.up, setElo = v => { v = Math.max(25, Math.min(3200, Math.round(+v) || 1200)); cfg.rating = Math.min(v, 3000); cfg.up = Math.max(0, v - 3000); };
    const hasT = () => Object.values(cfg.trait).some(Boolean) || !!cfg.eq.pts, back = x => cfg.scale !== 'rapid' && C.rating ? Math.round(C.rating(x, 'rapid', cfg.scale)) : x;
    const shown = () => hasT() ? back(m.trueOf(cfg)) : elo();   // the rating people see: the true one, on the cfg's scale
    const typeElo = v => { v = Math.max(25, Math.min(3200, Math.round(+v) || 1200)); if (!hasT()) { setElo(v); return ''; } const r = m.setTrue(cfg, v); cfg = r.cfg; return r.reach ? 'Cannot reach ' + v + ' with these traits; the closest is ' + r.got + '.' : ''; };   // no traits: the base is the rating (3200 allowed)
    const STY = () => (root.Opponents && root.Opponents.list ? root.Opponents.list() : []);
    const styleLine = id => { const t = id && root.Opponents && root.Opponents.get(id); return t ? String(t.threatText || t.weakText || '').replace(/\{name\}/g, 'It') : 'No special style: plays plain chess at its Elo.'; };
    const opt = (v, t, sel, x) => '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + (x || '') + '>' + esc(t) + '</option>';
    const grpSet = g => m.TRAITS.filter(x => x[3] === g && cfg.trait[x[0]]).length, grpMark = g => { const z = m.zoneOf(cfg).traits, v = m.TRAITS.filter(x => x[3] === g).map(x => z[x[0]]); return v.includes('hot') ? 'hot' : v.includes('warm') ? 'warm' : 'normal'; };
    const foldSum = g => { const n = grpSet(g), z = grpMark(g); return n ? n + ' set' + (z !== 'normal' ? ', ' + mark(z) + m.ZONE[z] : '') : ''; };
    const fold = ([g, title, hint]) => '<details id="bl-t' + g + '"' + ((P.labOpen || {})[g] ? ' open' : '') + '><summary><b>' + title + '</b> <span class="small mute" id="bl-fs-' + g + '">' + foldSum(g) + '</span></summary>' + (hint ? '<div class="small mute">' + hint + '</div>' : '') + m.TRAITS.filter(x => x[3] === g).map(x => m.traitRow(cfg, x[0], m.levelOf(cfg))).join('') + '</details>';
    const lvText = () => { const t = m.trueOf(cfg), b = m.levelOf(cfg); return 'Plays at ' + t + ' on chess.com rapid' + (hasT() ? ': base ' + b + ', traits ' + (t - b > 0 ? '+' : '') + (t - b) : '') + (elo() >= 3200 ? ' (3200 is as strong as the engine can play; Fianchetto keeps bots just under it)' : '') + '.'; };
    const lib = () => (root.CHESS_STUDY && root.CHESS_STUDY.openings) || [];
    const sts = () => (root.Structures && root.Structures.list ? root.Structures.list().filter(s => root.Structures.hl(s.id).length) : []);
    const openName = () => { const l = [...cfg.book.w, ...cfg.book.b]; return l.length ? l.slice(0, 3).map(x => x.name || x.san.slice(0, 4).join(' ')).join(', ') + (l.length > 3 ? ' and ' + (l.length - 3) + ' more' : '') : 'none: it plays its own openings'; };
    const form = () => {
      const src0 = sources(), scales = (C.RATING && C.RATING.cols) || ['rapid'];
      return '<div class="card blcard"><b class="blh">Build a bot</b><div class="small mute">Set its rating, then move single parts of its play up or down, then let it play, or watch it.</div>' +
        '<div class="blrow"><label class="bllab" for="bl-src"><b>Start from</b></label><select id="bl-src">' + opt('', 'Blank bot', !src) + src0.map(g => '<optgroup label="' + esc(g.name) + '">' + g.items.map(i => opt(i[0], i[1], i[0] === src)).join('') + '</optgroup>').join('') + '</select></div>' +
        '<div class="small mute">Copy an existing bot and change it. Roster bots, the old cast and your own bots can all be copied; the original stays as it was.</div>' +
        '<div class="blrow"><label class="bllab" for="bl-name"><b>Name</b></label><input type="text" id="bl-name" maxlength="40" placeholder="e.g. The Tactician" value="' + esc(name) + '"></div>' +
        '<div class="blrow"><label class="bllab" for="bl-elo"><b>Elo</b></label><input type="number" id="bl-elo" min="25" max="3200" value="' + shown() + '" aria-label="Elo" aria-describedby="bl-msg"><input type="range" id="bl-elor" min="25" max="3200" step="25" value="' + shown() + '" aria-label="Elo slider" aria-describedby="bl-msg"><select id="bl-sc" aria-label="Rating scale" title="The scale this Elo is on. Bots play on chess.com rapid; other scales are converted.">' + scales.map(x => opt(x, m.SCALE_NAME[x] || x, x === cfg.scale)).join('') + '</select></div>' +
        '<div class="blrow"><span class="small mute" id="bl-lv">' + esc(lvText()) + '</span><button class="ib blz" id="bl-zone" hidden></button></div>' +
        '<div class="blrow"><label class="bllab" for="bl-sty"><b>Style</b></label><select id="bl-sty">' + opt('', 'No special style', !cfg.from) + STY().map(t => opt(t.id, t.label, t.id === cfg.from)).join('') + '</select></div><div class="small mute" id="bl-styl">' + esc(styleLine(cfg.from)) + '</div>' +
        '<b class="blh">Traits</b><div class="small mute">0 = normal for its rating. Up plays that part stronger, down weaker, in rating points: Endgames -200 on a 1200 bot plays endgames like a 1000.</div>' + m.TRAITS.filter(x => x[3] === 'main').map(x => m.traitRow(cfg, x[0], m.levelOf(cfg))).join('') + m.eqRow(cfg) + FOLDS.map(fold).join('') +
        '<details id="bl-fine"' + (P.labFine ? ' open' : '') + '><summary><b>Finer options</b> <span class="small mute">opening, pawn structure</span></summary>' +
        '<div class="blrow"><label class="bllab" for="bl-op"><b>Set opening</b></label><select id="bl-op">' + opt('', 'Choose an opening', 1) + lib().map((p, i) => opt(i, p.name + ' (' + (p.c > 0 ? 'White' : 'Black') + ')', 0)).join('') + '</select><button class="ib" data-a="opuse">Use it</button><button class="ib" data-a="opclr">Clear</button></div>' +
        '<div class="small mute">Now: ' + esc(openName()) + '.</div>' +
        '<div class="blrow"><label class="bllab" for="bl-bp"><b>Sticks to it</b></label><input type="range" id="bl-bp" min="0" max="100" step="5" value="' + cfg.bookP + '"><b id="bl-bpo">' + cfg.bookP + '%</b></div>' +
        '<div class="blrow"><label class="bllab" for="bl-pawn"><b>Favoured pawn structure</b></label><select id="bl-pawn">' + opt('', 'None', !cfg.structs.length) + sts().map(s => opt(s.id, s.name.replace(/\s*\(.*\)$/, ''), cfg.structs[0] === s.id)).join('') + '</select></div>' +
        '</details>' +
        '<div class="blrow blact"><button class="pri" data-a="save">' + (editId ? 'Save changes' : 'Save bot') + '</button>' + (editId ? '<button class="ib" data-a="savenew">Save as a new bot</button>' : '') + '<span class="small" id="bl-msg" role="status">' + esc(msg) + '</span></div><div class="small mute" id="bl-sum">' + esc(m.describeCfg(cfg)) + '</div></div>';
    };
    const tryHtml = () => '<div class="card blcard"><b class="blh">Try it</b><div class="blrow"><span class="bllab"><b>Play it</b></span><button class="pri" data-a="play" data-c="1">Play as White</button><button class="ib" data-a="play" data-c="-1">Black</button><button class="ib" data-a="play" data-c="0">Random</button></div>' +
      '<div class="small mute">Saves the bot, then opens a normal game against it.</div>' +
      '<div class="blrow"><label class="bllab" for="bl-opp"><b>Watch a match</b></label><select id="bl-opp"></select><label class="small">Games <select id="bl-n">' + [1, 2, 4, 6, 10].map(n => opt(n, n, n === 2)).join('') + '</select></label><button class="pri" data-a="watch">Watch</button><button class="ib" data-a="wstop">Stop</button></div>' +
      '<div class="blrow" role="group" aria-label="Speed">' + SPEEDS.map(s => '<button class="ib bsp" data-sp="' + s[0] + '" aria-pressed="' + (match.speed === s[0]) + '">' + (match.speed === s[0] ? '&#10003;&#xFE0E; ' : '') + s[1] + '</button>').join('') + '</div>' +
      '<div class="acw blwatch"><div id="bl-bd"></div><div class="blside"><div id="bl-cap" class="small" role="status" aria-live="polite">No match yet. Pick an opponent and press Watch.</div><div id="bl-res"></div></div></div></div>';
    const techHtml = () => '<div class="card blcard"><b class="blh">Technical</b><div class="small mute">How the bot thinks. The fun settings work the same on every engine; these only choose the engine and its time.</div>' +
      '<div class="blrow"><label class="bllab" for="bl-eng"><b>Engine</b></label><select id="bl-eng">' + m.engOpts(cfg.engine) + '</select></div><div class="small mute">Auto uses the strongest engine here (installed engine, then Stockfish in the browser, then the built-in one). Every setting plays the same on all of them.</div>' +
      '<div class="blrow"><label class="bllab" for="bl-ht"><b>Human-like time use</b></label><select id="bl-ht">' + opt('auto', 'Auto (on with a clock)', cfg.humanTime === 'auto') + opt('on', 'On', cfg.humanTime === 'on') + opt('off', 'Off', cfg.humanTime === 'off') + '</select><label class="small" for="bl-sp">Speed <select id="bl-sp">' + opt('fast', 'Fast', cfg.speed === 'fast') + opt('normal', 'Normal', cfg.speed === 'normal') + opt('slow', 'Slow', cfg.speed === 'slow') + '</select></label></div><div class="small mute">The bot waits like a person before it moves, and the wait comes off its clock. Auto: on in games with a clock, off without. The game screen (Bots, More options) can override this. Watch a match never waits.</div>' +
      '<div class="blrow"><label class="bllab" for="bl-ms"><b>Think time</b></label><select id="bl-ms">' + MS.map(v => opt(v, v + ' ms per move', v === ms)).join('') + '</select></div><div class="small mute">The most time one move may take. Weaker bots think less anyway (Fianchetto caps the time by Elo). Saved with the bot.</div>' +
      '<div class="blrow"><span class="bllab"><b>Lines and depth</b></span><span class="small">' + C.BRAIN.K + ' lines per move, depth follows the Elo</span></div><div class="small mute">The engine is asked for its best ' + C.BRAIN.K + ' moves; the bot brain then picks one with the Elo, style and ratios. This is one setting for all bots (Chess.BRAIN), not per bot.</div>' +
      '<b class="blh">The engine\'s own settings</b><div id="bl-opts" class="small mute">Looking...</div>' +
      '<details id="bl-tools"><summary><b>Engine tools</b> <span class="small mute">install engines, study in the background, engine-against-engine matches, your costliest mistakes</span></summary><div id="bl-old"></div></details></div>';
    const optList = async () => {
      const el = q('#bl-opts'); if (!el) return; const H = root.EngineHub; let id = cfg.engine; try { if (H) { await H.ready(); id = H.resolve(id); } } catch (e) { }
      const note = 'Fianchetto sets or ignores these for its bots; they are listed so you know what each does. Engine-against-engine matches under Engine tools can set them.';
      if (!id || id === 'builtin') { el.innerHTML = 'The built-in engine has no settings of its own. Its depth follows the Elo.'; return; }
      if (id === 'sf-wasm') { el.innerHTML = 'Stockfish in the browser runs on one thread with a small memory, and has no settings to change here. Its own Elo limit is not used: Fianchetto\'s Elo setting is.'; return; }
      let os = []; try { os = (await (await fetch('/api/match/options?engine=' + encodeURIComponent(id))).json()).options || []; } catch (e) { }
      if (dead || !q('#bl-opts')) return; os = os.filter(o => o.type !== 'string' || KNOB[o.name]);
      q('#bl-opts').innerHTML = os.length ? '<div class="small mute">' + note + '</div><ul class="blopts">' + os.map(o => '<li><b>' + esc(o.label || o.name) + '</b>' + (o.default !== undefined && o.default !== '' ? ' <span class="small mute">(default ' + esc(o.default) + ')</span>' : '') + '<div class="small">' + esc(KNOB[o.name] || 'An engine setting. Leave it unless you know the engine.') + '</div></li>').join('') + '</ul>' : 'This engine shows no settings, or the Fianchetto program is not running (START-Fianchetto.bat).';
    };
    /* ---------- watch a match: two bots through MyBots.pickFor (the whole bot pipeline) on the one game loop (BotGame.play: mate, draws, threefold, 50 moves, repetition steering, resign, draw offers and the Settings switches), on a full-size board ---------- */
    const fill = () => { const s = q('#bl-opp'); if (!s) return; s.innerHTML = opt('self', 'A copy of this bot', 1) + sources().map(g => '<optgroup label="' + esc(g.name) + '">' + g.items.map(i => opt(i[0], i[1], 0)).join('') + '</optgroup>').join(''); };
    const paintRes = () => { const rows = match.rows, A = rows.filter(r => r.a === 1).length, D = rows.filter(r => r.a === .5).length, Lz = rows.length - A - D, nm = n => esc(n), el = q('#bl-res'); if (!el) return;
      el.innerHTML = rows.length ? '<table class="small bltab"><caption class="mute">' + nm(match.names[0]) + ' against ' + nm(match.names[1]) + ': ' + A + ' won, ' + D + ' drawn, ' + Lz + ' lost (' + (rows.length ? (100 * (A + D / 2) / rows.length).toFixed(0) : 0) + '% score)</caption><tr><th>Game</th><th>White</th><th>Result for ' + nm(match.names[0]) + '</th><th>Moves</th><th></th></tr>' + rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + nm(match.names[r.white]) + '</td><td>' + (r.a === 1 ? '&#10003;&#xFE0E; Won' : r.a === .5 ? '= Drawn' : '&#10007;&#xFE0E; Lost') + ' (' + esc(r.reason) + ')</td><td>' + r.moves + '</td><td>' + (r.uci && r.uci.length && root.ChessAna ? '<button class="ib" data-an="' + i + '">Analyze</button>' : '') + '</td></tr>').join('') + '</table>' : '';
      el.onclick = e => { const b = e.target.closest('[data-an]'), r = b && rows[+b.dataset.an]; if (!r) return; const s = root.ChessAna.GS.add({ white: match.names[r.white], black: match.names[1 - r.white], result: r.result, moves: r.uci.slice(), startFen: r.start !== C.START ? r.start : undefined, src: 'match', event: 'Bot labs match', date: new Date().toISOString() }); UI.pending = { id: s.id }; UI.show('analysis'); }; };
    const draw = (p, mv) => { if (!board) return; board.set(p.fen(), { who: 0, last: mv != null ? [mv & 63, (mv >> 6) & 63] : null, anim: false }); };
    const wait = async ms0 => { const t0 = Date.now(); while (!dead && !match.stop && match.speed !== 'instant') { if (match.speed !== 'pause' && Date.now() - t0 >= ms0) return; await new Promise(r => setTimeout(r, match.speed === 'pause' ? 120 : 40)); } };
    const REASON = { mate: 'checkmate', stalemate: 'stalemate', threefold: 'repeated position', fifty: '50 moves', material: 'not enough pieces', resign: 'resigned', agreed: 'draw agreed', limit: 'move limit' };
    const game = async (white, black, whiteIsA) => {   // res = White's score; the 200-ply cut counts half, as before
      let t0 = Date.now(), n = 0;
      const side = s => ({ elo: s.level, shown: s.shown, cfg: s.cfg, ms: s.ms, moveFor: async (e, p, o) => { try { const r = await m.pickFor(C, { bot: s.level, cfg: s.cfg }, p, s.ms, null, { st: o.st, rep: o.rep }); if (r && p.legal().includes(r.move)) return r; } catch (er) { } return { move: p.legal()[0], from: 'engine' }; } });   // no move, a failed one or an illegal one = the first legal one, as before (the loop itself throws for tools); no seed: the page's Math.random stays
      const onPly = async p => { if (dead || match.stop) return false; n++;
        if (match.speed !== 'instant') { const t = p.stack[p.stack.length - 1]; draw(p, t && t.m); const c = q('#bl-cap'); if (c) c.textContent = 'Game ' + (match.rows.length + 1) + ': ' + match.names[whiteIsA ? 0 : 1] + ' (White) against ' + match.names[whiteIsA ? 1 : 0] + ' (Black). Move ' + Math.ceil(n / 2) + (match.speed === 'pause' ? ' (paused)' : '') + '.'; await wait(Math.max(0, DELAY[match.speed] - (Date.now() - t0))); }
        t0 = Date.now(); return !dead && !match.stop; };
      const g = await root.BotGame.play({ w: side(white), b: side(black), maxPlies: 200, pressure: true, onPly }), moves = Math.ceil(g.plies.length / 2);   // pressure as in a real game (the loop's pressure-off is for tools)
      return g.how === 'stopped' ? { res: .5, reason: 'stopped', moves, stopped: true } : { res: g.result === '1-0' ? 1 : g.result === '0-1' ? 0 : .5, reason: REASON[g.how] || g.how, moves, uci: g.plies.map(p => p.u), start: g.start, result: g.result || '*' };
    };
    const watch = async () => {
      if (match.run) return; const n = +q('#bl-n').value || 2, ov = q('#bl-opp').value, o = ov === 'self' ? { name: name || 'This bot', cfg: copy(cfg) } : startFrom(ov); if (!o) return;
      const mine = { cfg: m.normCfg(cfg), level: m.levelOf(cfg), shown: m.trueOf(cfg), ms }, theirs = { cfg: o.cfg, level: m.levelOf(o.cfg), shown: m.trueOf(o.cfg), ms };   // shown: the rating people see, for the resign and draw rules (as chess-play.js shown())
      match.names = [name || 'This bot', ov === 'self' ? (name || 'This bot') + ' (copy)' : o.name]; match.rows = []; match.stop = false; match.run = 1; paintRes();
      try { for (let i = 0; i < n && !dead && !match.stop; i++) { const aWhite = i % 2 === 0, r = await game(aWhite ? mine : theirs, aWhite ? theirs : mine, aWhite); if (dead || r.stopped) break; match.rows.push({ a: aWhite ? r.res : 1 - r.res, white: aWhite ? 0 : 1, reason: r.reason, moves: r.moves, uci: r.uci, start: r.start, result: r.result }); paintRes(); } }
      finally { match.run = 0; if (!dead) { const c = q('#bl-cap'); if (c) c.textContent = match.stop ? 'Stopped.' : 'Match finished.'; } }
    };
    /* ---------- wiring ---------- */
    const save = asNew => {
      const n = (name.trim() || 'My bot'), spec = n.replace(/[^\w.-]+/g, '-') + ':bot=' + m.levelOf(cfg) + ',ms=' + ms; let id = asNew ? '' : editId;
      if (id && m.list().some(b => b.id === id)) m.edit(id, { name: n, spec, cfg }); else id = m.add({ name: n, spec, cfg: m.normCfg(cfg) });
      editId = id; set('Saved as "' + n + '". Find it under Bots > My bots.'); const a = q('[data-a=save]'); if (a) a.textContent = 'Save changes'; return id;
    };
    const paintZh = () => {
      host.querySelectorAll('.blzh').forEach(x => x.remove()); if (!zh) return; const zz = m.zoneOf(cfg), id = zh === 'bot' ? '' : zh, z = id ? zz.traits[id] : zz.bot, an = id ? q(id === 'eq' ? '.bleq' : '.bltr[data-tr="' + id + '"]') : q('#bl-zone') && q('#bl-zone').parentNode;
      if (!an || !z || z === 'normal') { zh = ''; return; } const d = document.createElement('div'); d.className = 'small blzh'; d.setAttribute('role', 'note');
      d.innerHTML = esc(id ? (z === 'hot' ? 'Past what the human data covers. Moves here can look random or too perfect.' : 'This part plays far from the rest of the bot. Fine to test; play may look uneven.') : zz.why + '.') + ' <button class="ib" data-fix="' + id + '">' + (id ? 'Pull back to ' + (z === 'hot' ? TB.hot : TB.warm) : 'Pull the furthest trait back') + '</button>'; an.after(d);
    };
    const live = () => {
      cfg = m.normCfg(cfg); const e = q('#bl-sum'), l = q('#bl-lv'), zb = q('#bl-zone'), z = m.zoneOf(cfg), bs = m.levelOf(cfg), v = shown(), still = x => x && document.activeElement !== x;
      if (e) e.textContent = m.describeCfg(cfg); if (l) l.textContent = lvText(); if (zb) { zb.hidden = z.bot === 'normal'; zb.innerHTML = mark(z.bot) + esc(m.ZONE[z.bot]); }
      if (still(q('#bl-elo'))) q('#bl-elo').value = v; if (still(q('#bl-elor'))) q('#bl-elor').value = v; host.querySelectorAll('.bltr[data-tr]').forEach(r => m.traitPaint(r, cfg, r.dataset.tr, bs)); const er = q('.bleq'); if (er) m.eqPaint(er, cfg); FOLDS.forEach(f => { const x = q('#bl-fs-' + f[0]); if (x) x.innerHTML = foldSum(f[0]); }); paintZh();
    };
    const setT = (id, v) => { cfg.trait[id] = +v || 0; live(); const i = q('[data-tv="' + id + '"]'); if (i) i.value = cfg.trait[id]; };
    const pull = (id, lim) => { const d = cfg.trait[id]; let n = Math.sign(d) * Math.min(Math.abs(d), lim); if (n === d) n -= Math.sign(d) * TB.step; setT(id, n); };
    const paintForm = () => { const f = q('#bl-form'); if (f) { f.innerHTML = form(); } };
    host.innerHTML = '<div class="blw"><div class="pbmodes" role="tablist"><button class="ib" data-t="fun" role="tab">Build a bot</button><button class="ib" data-t="tech" role="tab">Technical</button></div><div id="bl-funp"><div id="bl-form"></div><div id="bl-try"></div></div><div id="bl-techp" hidden></div></div>';
    q('#bl-try').innerHTML = tryHtml(); paintForm(); fill();
    if (UI.Board) { try { board = new UI.Board(q('#bl-bd')); board.set(C.START, { who: 0 }); } catch (e) { board = null; } }
    const showTab = t => { tab = t; q('#bl-funp').hidden = t !== 'fun'; q('#bl-techp').hidden = t !== 'tech'; host.querySelectorAll('[data-t]').forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.innerHTML = (on ? '&#10003;&#xFE0E; ' : '') + (b.dataset.t === 'fun' ? 'Build a bot' : 'Technical'); }); if (t === 'tech') { q('#bl-techp').innerHTML = techHtml(); m.loadEngines(() => { const e = q('#bl-eng'); if (e) e.innerHTML = m.engOpts(cfg.engine); }); optList(); const d = q('#bl-tools'); d.ontoggle = () => { if (d.open && !oldStop && old) { try { oldStop = old(q('#bl-old'), api, ctx) || (() => { }); } catch (e) { q('#bl-old').textContent = 'The engine tools could not open.'; } } }; } else if (window.ChessSet && ChessSet.fitAll) ChessSet.fitAll(); };
    host.oninput = e => {
      const t = e.target;
      if (t.id === 'bl-name') name = t.value;
      else if (t.id === 'bl-elor') { set(typeElo(t.value)); live(); q('#bl-elo').value = shown(); }
      else if (t.id === 'bl-bp') { cfg.bookP = +t.value; q('#bl-bpo').textContent = t.value + '%'; live(); }
    };
    host.onchange = e => {
      const t = e.target, id = t.id;
      if (id === 'bl-src') { if (t.value) load(t.value); else { src = ''; editId = ''; cfg = m.normCfg(null); name = ''; } paintForm(); }
      else if (id === 'bl-elo') { set(typeElo(t.value)); live(); t.value = q('#bl-elor').value = shown(); }
      else if (t.dataset.tv) setT(t.dataset.tv, t.value);
      else if (t.dataset.eq) { cfg = m.eqSet(cfg, t.dataset.eq, t.value); live(); }
      else if (id === 'bl-sc') { cfg.scale = t.value; live(); }
      else if (id === 'bl-sty') { const f = m.newCfg(t.value); ['from', 'trait', 'slip', 'book', 'bookP', 'structs'].forEach(k => { cfg[k] = f[k]; }); q('#bl-styl').textContent = styleLine(cfg.from); live(); paintForm(); }
      else if (id === 'bl-pawn') { cfg.structs = t.value ? [t.value] : []; live(); }
      else if (id === 'bl-ht' || id === 'bl-sp') { cfg[id === 'bl-ht' ? 'humanTime' : 'speed'] = t.value; live(); }
      else if (id === 'bl-eng') { cfg.engine = t.value; live(); optList(); }
      else if (id === 'bl-ms') ms = +t.value;
    };
    host.addEventListener('toggle', e => { const i = e.target.id; if (i === 'bl-fine') P.labFine = e.target.open; else if (/^bl-t/.test(i)) (P.labOpen || (P.labOpen = {}))[i.slice(4)] = e.target.open; }, true);
    host.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) return showTab(b.dataset.t);
      if (b.dataset.sp) { match.speed = b.dataset.sp; host.querySelectorAll('.bsp').forEach(x => { const on = x.dataset.sp === match.speed; x.setAttribute('aria-pressed', on); x.innerHTML = (on ? '&#10003;&#xFE0E; ' : '') + SPEEDS.find(s => s[0] === x.dataset.sp)[1]; }); return; }
      if (b.dataset.eqn) { cfg = m.eqSet(cfg, b.dataset.eqn, 0, +b.dataset.dir); return live(); }
      if (b.dataset.tn) return setT(b.dataset.tn, cfg.trait[b.dataset.tn] + b.dataset.dir * TB.step);
      if (b.dataset.tz || b.id === 'bl-zone') { const k = b.dataset.tz || 'bot'; zh = zh === k ? '' : k; return paintZh(); }
      if (b.dataset.fix !== undefined) { const f = b.dataset.fix; if (f) { const z = m.zoneOf(cfg).traits[f], lim = z === 'hot' ? TB.hot : TB.warm; if (f === 'eq') { cfg.eq.pts = Math.min(cfg.eq.pts, lim) === cfg.eq.pts ? cfg.eq.pts - TB.step : lim; return live(); } return pull(f, lim); } cfg = m.pullBack(cfg); zh = ''; live(); paintForm(); return; }
      const a = b.dataset.a;
      if (a === 'save') save(false); else if (a === 'savenew') save(true);
      else if (a === 'opuse') { const p = lib()[+q('#bl-op').value]; if (!p) return; const r = m.parseLine(p.m, C); if (r.error) { set(p.name + ': ' + r.error); return; } cfg.book[p.c > 0 ? 'w' : 'b'] = [{ name: p.name, san: r.san }]; if (!cfg.bookP) cfg.bookP = 80; live(); paintForm(); }
      else if (a === 'opclr') { cfg.book = { w: [], b: [] }; live(); paintForm(); }
      else if (a === 'play') { const id = save(false); const bot = m.list().find(x => x.id === id); if (bot && ctx && ctx.show) { stopAll(); m.play(bot, +b.dataset.c, ctx); } }
      else if (a === 'watch') watch(); else if (a === 'wstop') { match.stop = true; }
    };
    const stopAll = () => { match.stop = true; };
    showTab(P.labTab === 'tech' ? 'tech' : 'fun'); P.labTab = '';
    return () => { dead = true; match.stop = true; host.oninput = host.onchange = host.onclick = null; try { board && board.destroy(); } catch (e) { } if (oldStop) { try { oldStop(); } catch (e) { } } };
  };
})();
