// Bots (the old Play bots): board in the middle, a scrollable list of bots on the side with sub-tabs (Mythic, Historic players, Game modes, Dragons, My bots),
// the picked bot's setup under the board (the important choices first, the rest under "More"), then play. Bot labs (the old Engine Lab) sits in the strip at the top.
// Wraps the game screen from chess-play.js. The old strength card is hidden in the game; the bot and the setup choices come from here.
// Bots come from window.BotRoster (bot-roster.js). Without it the old cast (ChessBots.R) is listed instead. A roster bot is played through ChessBots mode 'roster:<id>' (chess-play.js engineMove).
(() => {
  const UI = window.ChessUI; if (!UI || !UI.sections.play) return;
  const orig = UI.sections.play, SK = 'pbset';
  const TCS = [['none', 'No clock'], ['180+2', '3 min + 2 s'], ['300+0', '5 min'], ['300+5', '5 min + 5 s'], ['600+0', '10 min'], ['900+10', '15 min + 10 s'], ['1800+0', '30 min'], ['3600+0', '60 min']];
  const DEF = { bot: 1200, col: '1', tc: 'none', coach: 0, lvl: 1, guard: 0, hints: 0, sf: 1, flip: 0, chat: 1, exact: 0, rb: '', rbFor: 0, pre: 0, ht: 'auto' };   // no coach, hints or blunder guard unless the player turns them on under More options. rb = last picked roster bot (rbFor = the rating saved with it); pre = a rating was preselected from outside (mode-tools pickBot)
  /* a save without v: 2 is on the old rating scale: convert its bot and exact rating once (ChessBots.fromOld), then save with v: 2 */
  const load = () => { try { const sv = JSON.parse(ls.get(SK, '{}')), o = Object.assign({}, DEF, sv); if (sv.v !== 2 && Object.keys(sv).length && window.ChessBots && ChessBots.fromOld) { if (o.exact) o.exact = ChessBots.fromOld(o.exact); o.bot = ChessBots.fromOld(o.bot); o.v = 2; ls.set(SK, JSON.stringify(o)); } o.v = 2; return o; } catch (e) { return Object.assign({}, DEF); } };
  const savedGame = () => { try { const g = JSON.parse(ls.get('chess', 'null')); return g && g.moves && g.moves.length ? g : null; } catch (e) { return null; } };
  const initials = n => String(n || '?').replace(/^(The|Captain|Professor|Gran|Dr\.?|Sir)\s+/i, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const nearest = e => { const R = ChessBots.R; return R.reduce((a, b) => Math.abs(b.e - e) <= Math.abs(a.e - e) ? b : a, R[0]); };   // a tie goes up, like ChessBots.bot
  /* an old cast character in the shape of a roster bot (the old list when there is no roster, a preselected rating, the Scouting report link) */
  const castBot = b => ({ id: 'cast:' + b.e, name: b.dn || b.n, elo: b.e, scale: b.sc || 'rapid', bio: b.bio || '', mark: initials(b.n), group: '', cast: b });
  /* pure: bots of one list grouped by `group` (groups in order of their lowest rating, bots by rating) */
  const groupsOf = list => { const out = [], at = {}; list.slice().sort((a, b) => a.elo - b.elo).forEach(b => { const g = b.group || ''; if (!(g in at)) at[g] = out.push({ name: g, bots: [] }) - 1; out[at[g]].bots.push(b); }); return out.every(g => /^\d/.test(g.name)) ? out.sort((a, b) => a.name.localeCompare(b.name)) : out; }; // era groups (years) go in time order
  /* pure: which bot is picked on opening. A rating preselected from outside (S.pre) or no roster = an old cast character; a saved roster id that is gone (old save, changed roster) = the first Mythic bot. */
  const resolvePick = (S, R, castNearest) => {
    if (S.pre) return { bot: castNearest(S.bot), pre: true };
    const b = S.rb && R && R.get && R.get(S.rb); if (b) return { bot: b };
    const l = R && R.list && R.list('mythic'); if (l && l.length) return { bot: l[0] };
    return { bot: castNearest(S.bot) };
  };
  UI.botsLogic = { groupsOf, resolvePick };

  UI.sections.play = (host, api, ctx) => {
    const look = (window.LOOKS && LOOKS.layout) || 'moundshroud';
    const S = load(), st = UI._pb || (UI._pb = { game: false }), R = window.BotRoster;
    let inner = null, modeInner = null, pv = null;
    const rp = resolvePick(S, R, e => castBot(nearest(e))); let sel = rp.bot;
    if (rp.pre) { S.pre = 0; ls.set(SK, JSON.stringify(S)); }
    /* Bots, Bot labs, Daily game and Tournament all live here: one strip at the top switches between them */
    const MODES = [['quick', 'Play a bot'], ['lab', 'Bot labs'], ['other', 'Other bot games']], OTHER = [['simonline', 'Bot players'], ['daily', 'Daily game'], ['tourney', 'Tournament']];   // Other bot games: a second row of choices under the strip
    const btns = (list, on) => list.map(m => '<button class="ib' + (m[0] === on ? ' on' : '') + '" data-pm="' + m[0] + '" aria-pressed="' + (m[0] === on) + '">' + m[1] + '</button>').join('');
    const strip = cur => { const sub = OTHER.some(o => o[0] === cur); return '<div class="pbmodes">' + btns(MODES, sub ? 'other' : cur) + '</div>' + (sub ? '<div class="pbmodes" role="group" aria-label="Other bot games">' + btns(OTHER, cur) + '</div>' : ''); };
    const killBoard = () => { if (pv) { try { pv.destroy(); } catch (e) { } pv = null; } };
    const stopMode = () => { killBoard(); if (modeInner) { try { modeInner(); } catch (e) { } modeInner = null; } };
    const modeView = m => {
      stopMode(); st.mode = m;
      host.innerHTML = '<div class="pbw pb-' + look + '"><h2 class="pbh">Bots</h2>' + strip(m) + '<div id="pbmodebody"></div></div>';
      const body = host.querySelector('#pbmodebody'); modeInner = UI.sections[m] ? UI.sections[m](body, api, ctx) : null;
    };
    const setMode = m => { stopMode(); if (m === 'other') m = OTHER.some(o => o[0] === st.mode) ? st.mode : 'simonline'; if (m === 'quick') { st.mode = 'quick'; lobby(); } else modeView(m); };
    const cats = () => (R ? R.cats.filter(c => c.id !== 'dragons' || look === 'dragon').map(c => ({ id: c.id, name: c.name })) : [{ id: 'all', name: 'All bots' }]).concat([{ id: 'mine', name: 'My bots' }]);   // Dragons only in the Dragon look (Leif, Nov 18)
    const tag = b => b.scale && b.scale !== 'rapid' ? (window.ChessBots && ChessBots.scaleTag ? ChessBots.scaleTag({ sc: b.scale }) : ' ' + b.scale) : '';   // only when not chess.com rapid
    const rate = b => 'Elo ' + (tag(b) || !window.Opponents || !Opponents.ratingText ? b.elo : Opponents.ratingText(b.elo)) + tag(b);   // on the Settings scale (Opponents.ratingText); a bot on its own scale keeps it
    const vsLine = (key, lv) => { const v = window.Opponents && Opponents.vsYou ? Opponents.vsYou(key, lv) : null; return v ? '<div class="small pbvs">Your results vs this bot: ' + v.w + ' won, ' + v.d + ' drawn, ' + v.l + ' lost (' + v.n + ' games). You play like ' + esc(Opponents.ratingText(v.perf)) + ' against it.</div>' : ''; };   // only with enough games (Opponents.config.vs.min)
    const lvlOf = b => { if (b.cast) return b.elo; const s = R && R.spec(b.id); return s && s.level || b.elo; };   // the rapid rating the game plays at (a classical bot is lower)
    const boss = b => b.boss ? ' <span class="pbboss" title="A boss: the big bad of its world">&#9670; Boss</span>' : '';
    /* b.pic = a picture path (roster); SVG icons are tinted with a CSS mask, a portrait is an <img>; a failed load removes it and the monogram shows */
    const pic = b => !b.pic ? '' : /.svg$/.test(b.pic) ? '<span class="pbpic pbmask" style="-webkit-mask-image:url(' + esc(b.pic) + ');mask-image:url(' + esc(b.pic) + ')"></span><img class="pbprobe" src="' + esc(b.pic) + '" alt="" onerror="this.previousSibling.remove();this.remove()">' : '<img class="pbpic" src="' + esc(b.pic) + '" alt="' + esc(b.name) + '" onerror="this.remove()">';
    const tile = (b, big) => '<span class="pbav pbini pbtile' + (big ? ' big' : '') + (b.cat === 'dragons' ? ' pbdrag' : '') + '" aria-hidden="true">' + pic(b) + '<span class="pbmk">' + esc(b.mark || initials(b.name)) + '</span></span>';
    /* hidden bot info (Leif, Nov 10): the rule lives in opponents.js. Never played = name, picture, rating and "Play once to learn more"; played = the bio and what the games showed; beaten = everything and a Beaten mark */
    const OPP = window.Opponents && Opponents.keyOf && Opponents.can ? Opponents : null, okey = b => OPP ? OPP.keyOf(b) : null, bio = b => OPP ? OPP.bio(okey(b), b.bio) : b.bio, beat = b => OPP ? OPP.beatenHtml(okey(b)) : '';
    const card = b => { const on = b.id === sel.id; return '<button class="pbcard' + (on ? ' on' : '') + '" data-id="' + esc(b.id) + '" aria-pressed="' + on + '">' + tile(b) + '<span class="pbtx"><span class="pbnm"><b>' + esc(b.name) + '</b>' + boss(b) + beat(b) + '</span><span class="pbr">' + esc(rate(b)) + (b.years ? ' · ' + esc(b.years) : '') + '</span><span class="pbbio" title="' + esc(bio(b)) + '">' + esc(bio(b)) + '</span></span><span class="pbck" aria-hidden="true">' + (on ? '&#10003;&#xFE0E;' : '') + '</span></button>'; };
    const listHtml = c => groupsOf(R ? R.list(c) : ChessBots.R.map(castBot)).map(g => (g.name ? '<div class="pbgh">' + esc(g.name) + '</div>' : '') + g.bots.map(card).join('')).join('') || '<div class="small mute">No bots here yet.</div>';
    const seg = (name, val, opts) => '<div class="pbseg">' + opts.map(o => '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (String(val) === String(o[0]) ? ' checked' : '') + '><span>' + o[1] + '</span></label>').join('') + '</div>';
    const chk = (id, label, on, tip) => '<label class="pbchk" title="' + (tip || '') + '"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> ' + label + '</label>';
    /* a roster bot is a ChessSpecial entry, so the opponent chat head and lines work (like a saved bot in my-bots.js); the id 'roster:<id>' is the bot mode */
    const regSpecial = () => { const E = window.ChessSpecial; if (!E || !R) return; R.bots.forEach(b => { const m = 'roster:' + b.id, O = window.Opponents, ty = O && b.style ? O.get(b.style) : null, tl = (ty && ty.lines) || {}, own = k => tl[k] ? O.fill(tl[k], b.name) : null, hiOk = O && O.can && O.can(O.keyOf(b), 'plays');   // its type's own hi / win / lose lines (opponents.js), else the plain ones; the hi line tells its style, so only once its opening may show (hidden bot info)
      E[m] = { n: b.name, i: b.mark, t: b.group ? b.group + ': ' + b.bio : b.bio, bio: b.bio, special: m, noElo: 1, rbot: 1, elo: b.elo, pic: b.pic, st: 'a chess opponent called ' + b.name + ': ' + b.bio, L: { hi: (hiOk && own('hi')) || 'I am ' + b.name + '. Good luck!', cap: 'Taken.', lost: 'Well played.', chk: 'Check.', chkd: 'A check. Let me think.', win: own('win') || 'Good game.', lose: own('lose') || 'You won. Well done!', draw: 'A draw.', chat: ['Thinking.', 'Your move.'] } }; }); };

    const likes = (b, key) => { const k = window.Opponents && Opponents.likes && b.type && (!OPP || OPP.can(key, 'likes')) ? Opponents.likes(b.type) : null; return k ? '<div class="small">' + esc(k.text) + '</div>' : ''; };   // "Likes the London / Colle triangle structure." once a game showed that structure or the bot is beaten; its lesson is only inside the folded Scouting report
    const traitsLine = (b, key) => { const s = R && R.spec && R.spec(b.id), t = s && s.cfg && window.MyBots && MyBots.traitText && (!OPP || OPP.can(key, 'weak')) ? MyBots.traitText(s.cfg, 3) : '', w = t && OPP && !OPP.can(key, 'beaten') ? (t.match(/Weak: .*/) || [''])[0] : t; return w ? '<div class="small">' + esc(w) + '</div>' : ''; };   // "Strong: Tactics +150. Weak: Endgames -200." behind the same gate as the weak line; the strong side only once beaten (as the report)
    const setup = () => {
      const b = sel, c = b.cast, sfOk = window.ChessSF && ChessSF.status && ChessSF.status() && ChessSF.status().available, lv = lvlOf(b);
      const cat = R && b.cat ? (R.cats.find(x => x.id === b.cat) || {}).name : '';
      const ic = c || (R && R.spec && (R.spec(b.id) || {}).char) || null, key = okey(b);   // ic: the character whose type the card describes (a roster bot's too); key: its record
      return '<div class="pbform"><div class="pbhead">' + tile(b, true) + '<div><div class="pbn">' + esc(b.name) + boss(b) + beat(b) + '</div><div class="pbt">' + esc([cat, b.group].filter(Boolean).join(' · ')) + (cat || b.group ? ' · ' : '') + esc(rate(b)) + (b.years ? ' · ' + esc(b.years) : '') + '</div><div class="small mute">' + esc(bio(b)) + '</div>' + vsLine(key, lv) +
        (ic && OPP ? (ChessBots.infoHtml ? ChessBots.infoHtml(ic, key) : '') + likes(ic, key) + traitsLine(b, key) + (Opponents.reportHtml ? Opponents.reportHtml(key, { open: st.scout === b.elo }) : '') : '') + '</div></div>' +
        '<div class="pbrow"><span class="pbl">You play</span>' + seg('pbcol', S.col, [['1', 'White'], ['-1', 'Black'], ['0', 'Random']]) + '</div>' +
        '<div class="pbrow"><span class="pbl">Time</span><select id="pbtc">' + TCS.map(t => '<option value="' + t[0] + '"' + (S.tc === t[0] ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></div>' +
        '<button class="pri pbplay" id="pbgo">Play ' + esc(b.name) + '</button>' + (!OPP || OPP.can(key, 'bio') ? '<button class="ib" id="pbclone" title="Open Bot labs with a copy of this bot to change and save as your own">Clone and edit</button>' : '') + (c && window.MyBots && MyBots.editChar && (!OPP || OPP.can(key, 'bio')) ? '<button class="ib" id="pbedit" title="Change how this character plays: rating, mistakes, openings. Your version stands in for it everywhere.">Edit' + (MyBots.override(c.e) ? ' (edited)' : '') + '</button>' : '') +
        '<button class="pbmore" id="pbmore">More options</button>' +
        '<div class="pbmorebox" id="pbmb" style="display:none">' +
        '<div class="pbrow"><span class="pbl">Exact rating</span><input type="number" id="pbex" min="25" max="3200" step="1" value="' + (window.Opponents && Opponents.shown ? Opponents.shown(S.exact || lv) : S.exact || lv) + '" title="Any rating, on the scale chosen in Settings, Bots (chess.com rapid by default). Default is this bot\'s rating."></div>' +
        '<div class="pbrow"><span class="pbl">Live coach</span>' + chk('pbco', 'On', S.coach, 'Shows how good each move was while you play (off by default)') + '<select id="pblv" title="How much the coach says"><option value="0"' + (S.lvl === 0 ? ' selected' : '') + '>Only big mistakes</option><option value="1"' + (S.lvl === 1 ? ' selected' : '') + '>Normal</option><option value="2"' + (S.lvl === 2 ? ' selected' : '') + '>Everything</option></select></div>' +
        '<div class="pbrow"><span class="pbl">Helpers</span>' + chk('pbgd', 'Blunder guard', S.guard, 'Asks before a move that leaves a piece to be taken') + chk('pbhi', 'Hints', S.hints) + '</div>' +
        '<div class="pbrow"><span class="pbl">Engine</span><select id="pbsf"><option value="1"' + (S.sf ? ' selected' : '') + '>Stockfish' + (sfOk ? '' : ' (not found, built-in is used)') + '</option><option value="0"' + (!S.sf ? ' selected' : '') + '>Built-in</option></select></div>' +
        '<div class="pbrow"><span class="pbl"><label for="pbht">Human-like time use</label></span><select id="pbht" title="The bot waits like a person before it moves, and the wait comes off its clock">' + [['auto', 'Auto (follow the bot)'], ['on', 'On'], ['off', 'Off']].map(o => '<option value="' + o[0] + '"' + (S.ht === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
        '<div class="pbrow"><span class="pbl">Board</span>' + chk('pbfl', 'Start flipped', S.flip) + chk('pbch', 'Opponent chat', S.chat) + '</div></div></div>';
    };

    const readForm = () => {
      const g = id => host.querySelector('#' + id), c = host.querySelector('input[name=pbcol]:checked'); if (!g('pbtc')) return;   // no form on screen (a direct start): the saved setup stands
      const lv = lvlOf(sel);
      S.col = c ? c.value : S.col; S.tc = g('pbtc').value; const t = +g('pbex').value, O = window.Opponents && Opponents.shown ? Opponents : null, sh = r => O ? O.shown(r) : r;   // the box shows the Settings scale; an unchanged box keeps the saved number (no rounding drift)
      S.exact = !t || t === sh(lv) ? lv : S.exact && t === sh(S.exact) ? S.exact : Math.max(25, Math.min(3200, Math.round(O ? O.fromShown(t) : t)));
      if (S.exact === lv) S.exact = 0;
      S.coach = g('pbco').checked ? 1 : 0; S.lvl = +g('pblv').value; S.guard = g('pbgd').checked ? 1 : 0; S.hints = g('pbhi').checked ? 1 : 0; S.sf = +g('pbsf').value; S.ht = ['on', 'off'].includes(g('pbht').value) ? g('pbht').value : 'auto'; S.flip = g('pbfl').checked ? 1 : 0; S.chat = g('pbch').checked ? 1 : 0; S.bot = S.exact || lv;
      if (!sel.cast) { S.rb = sel.id; S.rbFor = S.bot; }
      ls.set(SK, JSON.stringify(S));
    };

    const startGame = () => {
      readForm();
      const roster = !sel.cast && R && R.spec(sel.id);   // no spec (bad id) = play it as the old character nearest its rating
      try { if (roster) { regSpecial(); ChessBots.setMode('roster:' + sel.id); } else ChessBots.setMode('elo'); } catch (e) { }
      try { Object.assign(ChessLive.cfg, { on: S.coach, lvl: S.lvl, guard: S.guard }); ls.set('chlive', JSON.stringify(ChessLive.cfg)); } catch (e) { }
      try { ChessSF.setUse(!!S.sf); } catch (e) { }
      ls.set('chess', JSON.stringify({ v: 2, elo: S.exact || lvlOf(sel), human: 1, moves: [], flipped: false, tc: S.tc, clock: null, started: 0 }));
      mountGame(true);
    };

    const mountGame = fresh => {
      killBoard(); if (!fresh && R) regSpecial();   // a resumed game against a roster bot (mode saved): its chat head
      st.game = true; st.ht = S.ht === 'auto' ? '' : S.ht; host.innerHTML = ''; inner = orig(host, api, ctx);
      const q = id => host.querySelector('#' + id);
      if (fresh) { if (q('pcol').value !== String(S.col)) { q('pcol').value = S.col; q('pcol').onchange(); } if (S.flip) q('pflip').click(); }
      const sc = q('pelo') && q('pelo').closest('.card'); if (sc) sc.style.display = 'none';
      if (!S.hints && q('phint')) q('phint').style.display = 'none';
      if (!S.coach && q('plive')) q('plive').style.display = 'none';
      if (!S.chat && q('pbc')) q('pbc').style.display = 'none';
      const back = document.createElement('button'); back.className = 'ib'; back.id = 'pback'; back.textContent = '< Bots'; back.title = 'Back to the bot list. Your game is kept.';
      back.onclick = () => { if (inner) { try { inner(); } catch (e) { } inner = null; } st.game = false; st.ht = ''; lobby(); };
      const nb = q('pnew'); if (nb) nb.parentNode.insertBefore(back, nb);
    };

    const lobby = () => {
      stopMode(); st.mode = 'quick';
      const g = savedGame(), cs = cats();
      if (!cs.some(c => c.id === st.cat)) st.cat = sel.cat && cs.some(c => c.id === sel.cat) ? sel.cat : cs[0].id;
      const resume = g ? '<div class="pbresume"><span>Game in progress or finished: ' + esc(ChessBots.name(g.elo)) + ', ' + g.moves.length + ' moves.</span><button class="ib" id="pbres">Resume / review</button></div>' : '';
      host.innerHTML = '<div class="pbw pb-' + look + '"><h2 class="pbh">Bots</h2>' + strip('quick') + resume +
        '<div class="pbmodes pbcats">' + cs.map(c => '<button class="ib' + (c.id === st.cat ? ' on' : '') + '" data-cat="' + c.id + '" aria-pressed="' + (c.id === st.cat) + '">' + esc(c.name) + '</button>').join('') +
        (window.MS_EMBED?.chooseAIAgent ? '<button class="ib" data-ai-agents>My AI agents · Classic</button>' : '') + '</div>' +
        '<div class="small mute">Bots are simulated: each one plays in the style of its character, it is not a real person.</div>' +
        (st.cat === 'mine' ? '<div id="pbmine" style="margin-top:10px"></div>' : '<div class="acw pbacw"><div class="pbleft"><div id="pbd"></div></div><div class="acside pbside2"><div id="pbside">' + setup() + '</div><div class="pblist" id="pblist">' + listHtml(st.cat) + '</div></div></div>') + '</div>';
      if (st.cat === 'mine') { const m = host.querySelector('#pbmine'); if (window.MyBots && MyBots.section) modeInner = MyBots.section(m, api, ctx); else m.innerHTML = '<div class="small mute">My bots are not available here.</div>'; }
      else { const el = host.querySelector('#pbd'); if (el && UI.Board) { try { pv = new UI.Board(el); pv.set(Chess.START, { who: 0 }); } catch (e) { pv = null; } } }   // the board stays in the spot the game uses
      wire();
    };
    const wire = () => {
      const r = host.querySelector('#pbres'); if (r) r.onclick = () => mountGame(false);
      const go = host.querySelector('#pbgo'); if (go) go.onclick = startGame;
      const cl = host.querySelector('#pbclone'); if (cl) cl.onclick = () => { st.labFrom = sel.cast ? sel.id : 'roster:' + sel.id; setMode('lab'); };   // Bot labs opens with a copy of this bot (bot-labs.js startFrom)
      const ed = host.querySelector('#pbedit'); if (ed) ed.onclick = () => MyBots.editChar(sel.cast, () => { const sd = host.querySelector('#pbside'); if (sd) sd.innerHTML = setup(); wire(); });
      const mo = host.querySelector('#pbmore'); if (mo) mo.onclick = () => { const m = host.querySelector('#pbmb'); const open = m.style.display === 'none'; m.style.display = open ? '' : 'none'; mo.textContent = open ? 'Fewer options' : 'More options'; };
    };
    const openScout = e => {   // the quiet "Scouting report updated" line after a game: back to that bot's setup with its report open
      const rb = R && /^roster:/.test(ChessBots.mode()) && R.get(ChessBots.mode().slice(7)), c = !rb && (ChessBots.R.find(b => b.e === e) || sel.cast); if (rb) sel = rb; else if (c) sel = castBot(c); S.exact = 0; st.scout = sel.elo;   // a roster game: that roster bot, not the old character with the same rating
      if (inner) { try { inner(); } catch (x) { } inner = null; } st.game = false; lobby();
    };
    const choose = id => {
      const c = id.startsWith('cast:') && ChessBots.R.find(x => 'cast:' + x.e === id), b = c ? castBot(c) : R && R.get(id); if (!b) return; sel = b; S.exact = 0; st.scout = 0;
      const sd = host.querySelector('#pbside'); if (sd) sd.innerHTML = setup();
      host.querySelectorAll('.pbcard').forEach(x => { const on = x.dataset.id === sel.id; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); const k = x.querySelector('.pbck'); if (k) k.innerHTML = on ? '&#10003;&#xFE0E;' : ''; });
      wire(); if (sd && window.matchMedia && matchMedia('(max-width:700px)').matches) sd.scrollIntoView({ block: 'nearest' });   // phone: the setup is above the list
    };
    host.onclick = e => {
      if (e.target.closest('[data-ai-agents]')) { window.MS_EMBED?.chooseAIAgent(); return; }
      const pm = e.target.closest('[data-pm]'); if (pm) { setMode(pm.dataset.pm); return; }
      const ct = e.target.closest('[data-cat]'); if (ct) { st.cat = ct.dataset.cat; stopMode(); lobby(); return; }
      const so = e.target.closest('[data-scout]'); if (so) { openScout(+so.dataset.scout); return; }
      const rb = e.target.closest('[data-sc]'); if (rb) { const box = rb.closest('details'); window.Opponents && Opponents.openRef(rb.dataset.sck, +rb.dataset.sc, { show: ctx && ctx.show ? t => ctx.show(t) : undefined, host: box && box.querySelector('[data-sch]') }); return; }   // a lesson button of the Scouting report
      const c = e.target.closest('.pbcard'); if (c && c.dataset.id) choose(c.dataset.id);
    };

    if (UI.pendingPlay && UI.pendingPlay.fen) { try { ChessBots.setMode('elo'); } catch (e) { } mountGame(false); }   // a course Practice step: chess-play.js reads ChessUI.pendingPlay and starts the game from that position
    else if (st.go) { st.go = 0; startGame(); }   // a Your journey choice: straight into the game against the preselected bot
    else if (st.game) mountGame(false); else if (st.mode === 'daily' || st.mode === 'tourney' || st.mode === 'lab') modeView(st.mode); else lobby();
    return () => { host.onclick = null; stopMode(); if (inner) { try { inner(); } catch (e) { } inner = null; } };
  };
})();
