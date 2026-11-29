// Scout (opponent prep): one folder per real opponent. A folder holds his games from one or more LINKED ACCOUNTS (lichess, chess.com, tournament / FIDE), can be updated later, and shows an opening tree of his moves.
// Sets window.Scout. Pure part works in Node (self-check: node tools/scout-test.js); the screens ("Opponent prep", Scout.open) need the browser. Needs BotPrep (bot-prep.js), Chess, ChessAna; without them create() returns null.
//   Folder (store key 'scout', an array) = { id, label, player (= accounts[0]), accounts: [account from BotPrep.players(), + source: { site: 'lichess' | 'chesscom', user } when it can be fetched],
//     source (of the main account, or null), games: [compact game], added, updated (ms; last create / successful update), dropped (older games cut), notice ('' or "kept the newest 320 of 500 games: storage is full") }
//     compact game = { k (short hash of the game key), acc (account id it belongs to), d (valid Date tag or ''), w, b (names), r (result), we, be (Elo), site (lichess.org / chess.com / the event site), fw, fb (FIDE ids), ev (event), m (moves, 2 chars each: from*64+to in base64), pr (promotions 'ply+letter,...' only if any) }.
//     No comments, clocks, evals, variations or other tags are kept. Old folders with { k, acc, d, pgn } are converted on load. pgn(id) rebuilds a valid PGN. Before every save the folder is cut to CFG.maxChars (250000) and, if the store refuses the write, to the newest games that fit; `notice` says so.
//   Only games of a linked account are kept. Unlinking an account keeps its games (tagged) but they leave pgn(), tree() and the stats; linking again brings them back.
//   Game key = hash of Date + White + Black + first 30 moves. Cap: the newest CFG.cap (500) games per folder; older ones are dropped and counted in `dropped`.
//   list() get(id) create(label, player, pgnText, source?) addGames(id, pgnText) -> new games | remove(id) rename(id, label) pgn(id) -> all linked games as one PGN text
//   suggest(id, pgnText) -> [{ player, score, reasons }]  other accounts in that text that may be the same person (BotPrep.suggestLinks); never links by itself
//   link(id, player, pgnText) -> { linked, added } | unlink(id, accountId) -> false for the last account | linkUser(id, site, user) async: fetch that account and link it
//   tree(id, 'w'|'b') -> { side, games, nodes: { positionKey: { fen, moves: { uci: { uci, san, n, w, d, l } } } } } (w / d / l from HIS side; position key = Repertoire.key if loaded, else the first 3 FEN fields, so transpositions meet)
//   moves(tree, fen) -> [{ uci, san, n, w, d, l, mine }] most played first; mine = it is his turn there
//   update(id) async -> { added, error? }: fetches every linked account that has a source since `updated` (minus a day) and adds the games. Any failure (offline, no network, site error) changes nothing.
//   fetcher: set it to replace the default fetch ((site, user, sinceMs) -> PGN text); the default is fetchGames (lichess API / chess.com archives; import-games.js keeps its fetchers private).
(function (root) {
  const CFG = { cap: 500, depth: 24, overlapMs: 86400000, fetchMax: 500, chesscomMonths: 36, gapMs: 400, maxChars: 250000 };
  const KEY = 'scout', mem = {}, memStore = { get: (k, d) => (k in mem ? JSON.parse(mem[k]) : d), set: (k, v) => { mem[k] = JSON.stringify(v); return true; } };
  const st = () => (root.ChessApp && root.ChessApp.store) || memStore;
  const BP = () => root.BotPrep, AN = () => root.ChessAna, CH = () => root.Chess, ready = () => !!(BP() && AN() && CH());
  /* errors with a message written for the user; anything else shows a plain fallback and the real text goes to the console */
  const PE = m => Object.assign(new Error(m), { plain: true }), nice = (e, d) => { if (e && e.plain) return e.message; try { console.warn(e); } catch (x) { } return d; };
  const all = () => {
    let v = st().get(KEY, []); if (!Array.isArray(v)) return [];
    if (ready() && v.some(f => f && f.games && f.games.some(g => g.pgn))) { v = v.map(migrate); try { st().set(KEY, v); } catch (e) { } }   // old { k, acc, d, pgn } games -> compact
    return v;
  };
  /* save the folder: cut to CFG.maxChars, and if the store refuses the write keep fewer of the newest games until it fits. Only throws when not even an empty folder fits. */
  function put(f) {
    const total = f.games.length, d0 = f.dropped || 0; let n = total, why = '';
    const cut = (k, w) => { n = Math.max(0, k); why = w; f.games = f.games.slice(0, n); };
    while (n > 0 && JSON.stringify(f).length > CFG.maxChars) cut(Math.floor(n * 0.9), 'this folder is at its size limit');
    for (; ;) {
      f.dropped = d0 + total - n; f.notice = n < total ? 'kept the newest ' + n + ' of ' + total + ' games: ' + why : ''; if (n < total && ready()) refresh(f);
      try { const a = all(), i = a.findIndex(x => x.id === f.id); if (i >= 0) a[i] = f; else a.push(f); st().set(KEY, a); return f; }
      catch (e) { if (n === 0) throw PE('Storage is full: this folder could not be saved.'); cut(Math.floor(n * 0.8), 'storage is full'); }
    }
  }
  const get = id => all().find(x => x.id === id) || null, uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const dateOf = g => (/^\d{4}/.test(g.tags.Date || '') ? g.tags.Date : '');
  const srcOf = a => a.source || (a.site === 'lichess.org' ? { site: 'lichess', user: a.name } : a.site === 'chess.com' ? { site: 'chesscom', user: a.name } : null);
  const hash = s => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };
  const gameKey = g => hash(dateOf(g) + '|' + (g.tags.White || '') + '|' + (g.tags.Black || '') + '|' + g.moves.slice(0, 30).join(' '));
  /* compact game record (see the header): moves are 2 base64 characters each, no PGN text */
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', sqn = s => (s.charCodeAt(1) - 49) * 8 + s.charCodeAt(0) - 97, sqs = n => String.fromCharCode(97 + (n & 7), 49 + (n >> 3));
  const siteOf = s => (/lichess/i.test(s || '') ? 'lichess.org' : /chess\.com/i.test(s || '') ? 'chess.com' : String(s || '').slice(0, 40));
  function pack(g, acc) {
    const t = g.tags, pr = []; let m = ''; g.moves.forEach((u, i) => { const v = sqn(u.slice(0, 2)) * 64 + sqn(u.slice(2, 4)); m += B64[v >> 6] + B64[v & 63]; if (u[4]) pr.push(i + u[4]); });
    const r = { k: gameKey(g), acc, d: dateOf(g), w: t.White || '', b: t.Black || '', r: t.Result || g.result || '*', m };
    [['we', 'WhiteElo'], ['be', 'BlackElo'], ['fw', 'WhiteFideId'], ['fb', 'BlackFideId'], ['ev', 'Event']].forEach(([k, tag]) => { if (t[tag]) r[k] = String(t[tag]).slice(0, 40); });
    if (t.Site) r.site = siteOf(t.Site); if (pr.length) r.pr = pr.join(','); return r;
  }
  function unpack(r) {
    const P = {}; String(r.pr || '').split(',').forEach(x => { if (x) P[parseInt(x, 10)] = x.replace(/^\d+/, ''); }); const moves = [];
    for (let i = 0; i < r.m.length; i += 2) { const v = B64.indexOf(r.m[i]) * 64 + B64.indexOf(r.m[i + 1]); moves.push(sqs(v >> 6) + sqs(v & 63) + (P[i / 2] || '')); }
    const tags = { Date: r.d || '????.??.??', White: r.w, Black: r.b, Result: r.r }; [['ev', 'Event'], ['site', 'Site'], ['we', 'WhiteElo'], ['be', 'BlackElo'], ['fw', 'WhiteFideId'], ['fb', 'BlackFideId']].forEach(([k, tag]) => { if (r[k]) tags[tag] = r[k]; });
    return AN().toPGN({ moves, result: r.r, tags });
  }
  const migrate = f => { f.games = (f.games || []).map(g => { if (!g.pgn) return g; const p = parse(g.pgn)[0]; return p && p.moves.length ? pack(p, g.acc) : null; }).filter(Boolean); return f; };
  const parse = text => { try { return AN().parsePGN(text).games; } catch (e) { return []; } };
  const ids = f => f.accounts.map(a => a.id), live = f => f.games.filter(g => ids(f).includes(g.acc));
  const texts = new Map();   // folder id -> { key, text }: rebuilding the PGN of 500 games is not free
  const pgnOf = f => {
    const l = live(f), key = l.length + '|' + (l[0] ? l[0].k : '') + '|' + (l.length ? l[l.length - 1].k : '') + '|' + ids(f).join(','), c = texts.get(f.id); if (c && c.key === key) return c.text;
    const text = l.map(g => g.pgn || unpack(g)).join('\n'); texts.set(f.id, { key, text }); return text;
  };
  const acctOf = (p, source) => { const a = Object.assign({}, p), s = source || srcOf(p); if (s) a.source = s; return a; };

  /* recount games / rating / dates of every account from the games that are kept */
  function refresh(f) {
    const ps = BP().players(pgnOf(f));
    f.accounts = f.accounts.map(a => { const p = ps.find(x => x.id === a.id); return p ? Object.assign({}, a, { name: p.name, games: p.games, rating: p.rating, first: p.first, last: p.last }) : Object.assign({}, a, { games: 0 }); });
    f.player = f.accounts[0]; return f;
  }
  /* parsed games -> into the folder (only linked accounts' games, no duplicates, newest CFG.cap kept). Returns how many new games stayed. */
  function merge(f, gs) {
    const have = new Set(f.games.map(x => x.k)), fresh = [];
    gs.forEach(g => { if (!BP().usable(g)) return; const m = BP().match(g, f.accounts); if (!m) return; const k = gameKey(g); if (have.has(k)) return; have.add(k); fresh.push(pack(g, m.id)); });
    const mark = new Set(fresh.map(x => x.k));
    let a = f.games.concat(fresh).sort((x, y) => (x.d < y.d ? 1 : x.d > y.d ? -1 : 0));   // newest first, undated last; ties keep the older entry first
    if (a.length > CFG.cap) { f.dropped = (f.dropped || 0) + a.length - CFG.cap; a = a.slice(0, CFG.cap); }
    f.games = a; refresh(f); put(f); return f.games.filter(x => mark.has(x.k)).length;
  }

  /* groups (a tournament, a club): { id, label, members: [folder ids] } in store 'scout-groups'; a folder can be in several; removing a group never deletes folders */
  const GKEY = 'scout-groups', groups = () => { const v = st().get(GKEY, []); return Array.isArray(v) ? v : []; }, saveGroups = a => st().set(GKEY, a);
  function createGroup(label, ids) {
    const g = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), label: String(label || '').trim() || 'Group', members: [] };
    (ids || []).forEach(i => { if (get(i) && !g.members.includes(i)) g.members.push(i); }); saveGroups(groups().concat(g)); return g;
  }
  const editGroup = (gid, fn) => { const gs = groups(), g = gs.find(x => x.id === gid); if (!g) return false; const r = fn(g); saveGroups(gs); return r; };
  const addToGroup = (gid, id) => !!editGroup(gid, g => (get(id) && !g.members.includes(id) ? (g.members.push(id), true) : false));
  const removeFromGroup = (gid, id) => !!editGroup(gid, g => (g.members.includes(id) ? (g.members = g.members.filter(m => m !== id), true) : false));
  const renameGroup = (gid, label) => { const l = String(label || '').trim(); return !!l && !!editGroup(gid, g => { g.label = l; return true; }); };
  const removeGroup = gid => saveGroups(groups().filter(g => g.id !== gid));
  const groupsOf = id => groups().filter(g => g.members.includes(id));
  const list = () => all(), reset = () => { st().set(KEY, []); st().set(GKEY, []); };
  function create(label, player, text, source) {
    if (!ready() || !player || typeof player !== 'object' || !player.id) return null;
    const acc = acctOf(player, source), now = Date.now(), f = { id: uid(), label: String(label || '').trim() || player.name, player: acc, accounts: [acc], source: srcOf(acc), games: [], added: now, updated: now, dropped: 0 };
    merge(f, parse(text)); return f;
  }
  const addGames = (id, text) => { const f = get(id); return f && ready() ? merge(f, parse(text)) : 0; };
  const remove = id => { st().set(KEY, all().filter(x => x.id !== id)); const gs = groups(); if (gs.some(g => g.members.includes(id))) saveGroups(gs.map(g => Object.assign(g, { members: g.members.filter(m => m !== id) }))); };
  const rename = (id, label) => { const f = get(id), l = String(label || '').trim(); if (f && l) { f.label = l; put(f); } };
  const pgn = id => { const f = get(id); return f ? pgnOf(f) : ''; };
  const suggest = (id, text) => { const f = get(id); return f && ready() ? BP().suggestLinks(text, f.accounts, pgnOf(f)) : []; };
  function link(id, player, text) {
    const f = get(id); if (!f || !ready() || !player || !player.id) return { linked: false, added: 0 };
    const isNew = !f.accounts.some(a => a.id === player.id); if (isNew) f.accounts.push(acctOf(player));
    return { linked: isNew, added: merge(f, text ? parse(text) : []) };
  }
  function unlink(id, accId) {
    const f = get(id); if (!f || f.accounts.length < 2 || !f.accounts.some(a => a.id === accId)) return false;
    f.accounts = f.accounts.filter(a => a.id !== accId); refresh(f); f.source = srcOf(f.player); put(f); return true;
  }

  /* ---------- opening tree ---------- */
  const keyOf = fen => { try { return root.Repertoire && root.Repertoire.key ? root.Repertoire.key(fen) : String(fen).split(' ').slice(0, 3).join(' '); } catch (e) { return String(fen); } };
  const newTree = side => ({ side: side === 'b' ? 'b' : 'w', games: 0, nodes: {} });
  /* adds folder f's games to tree t; by = { id, label } also counts the moves per member (group trees) */
  function addTree(t, f, by) {
    const col = t.side === 'b' ? -1 : 1;
    parse(pgnOf(f)).forEach(g => {
      const m = BP().match(g, f.accounts); if (!m || m.side !== col || !BP().usable(g)) return; t.games++;
      const r = g.result, res = r === '1/2-1/2' ? 'd' : r === '1-0' || r === '0-1' ? ((r === '1-0') === (col > 0) ? 'w' : 'l') : null, p = new (CH().Pos)().setFen(CH().START);
      for (let i = 0; i < Math.min(CFG.depth, g.moves.length); i++) {
        const mv = p.fromUci(g.moves[i]); if (!mv) break; const k = keyOf(p.fen()), nd = t.nodes[k] || (t.nodes[k] = { fen: p.fen(), moves: {} });
        const e = nd.moves[g.moves[i]] || (nd.moves[g.moves[i]] = { uci: g.moves[i], san: g.sans[i], n: 0, w: 0, d: 0, l: 0 }); e.n++; if (res) e[res]++; if (by) { const b = e.by || (e.by = {}); b[by.id] = (b[by.id] || 0) + 1; } p.make(mv);
      }
    });
    return t;
  }
  const tree = (id, side) => { const f = get(id); return f && ready() ? addTree(newTree(side), f) : null; };
  function treeGroup(gid, side) {
    const g = groups().find(x => x.id === gid); if (!g || !ready()) return null; const t = newTree(side); t.labels = {};
    g.members.forEach(id => { const f = get(id); if (f) { t.labels[id] = f.label; addTree(t, f, { id }); } }); return t;
  }
  function moves(t, fen) {
    const nd = t && t.nodes[keyOf(fen)]; if (!nd) return [];
    const mine = String(fen).split(' ')[1] === t.side;
    return Object.keys(nd.moves).map(u => { const e = Object.assign({ mine }, nd.moves[u]); if (e.by) e.by = Object.keys(e.by).map(i => ({ id: i, label: (t.labels || {})[i] || i, n: nd.moves[u].by[i] })).sort((a, b) => b.n - a.n || (a.label < b.label ? -1 : 1)); return e; }).sort((a, b) => b.n - a.n || (a.san < b.san ? -1 : 1));
  }

  /* ---------- fetching and update ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function fetchGames(site, user, since) {
    const CA = root.ChessApp; if (CA && CA.env && CA.env.online === false) throw PE('Online features are switched off.');
    if (typeof root.fetch !== 'function') throw PE('No network access here.');
    const web = async (url, json, accept) => {
      let r; try { r = await root.fetch(url, accept ? { headers: { Accept: accept } } : undefined); } catch (e) { throw PE('Could not reach the site (offline, or the site is blocking this browser).'); }
      if (r.status === 404) throw PE('Account not found.'); if (!r.ok) throw PE('The site had a problem (code ' + r.status + '). Try again later.'); return json ? r.json() : r.text();
    }, u = encodeURIComponent(user);
    if (site === 'lichess') return web('https://lichess.org/api/games/user/' + u + '?since=' + (since || 0) + '&max=' + CFG.fetchMax + '&moves=true&tags=true&clocks=false&evals=false&opening=false', false, 'application/x-chess-pgn');
    const ar = await web('https://api.chess.com/pub/player/' + u + '/games/archives', true), out = [];
    const months = (ar.archives || []).filter(x => /^https:\/\/api\.chess\.com\//.test(x)).filter(x => { const m = /(\d{4})\/(\d{2})$/.exec(x); return m && Date.UTC(+m[1], +m[2], 1) > (since || 0); }).sort().reverse().slice(0, CFG.chesscomMonths);
    for (const x of months) { await sleep(CFG.gapMs); ((await web(x, true)).games || []).forEach(c => { if ((!c.rules || c.rules === 'chess') && c.pgn && (c.end_time || 0) * 1000 >= (since || 0)) out.push(c.pgn); }); if (out.length >= CFG.fetchMax) break; }
    return out.join('\n\n');
  }
  async function update(id, fetcher) {
    const f = get(id); if (!f) return { added: 0, error: 'No such folder.' }; if (!ready()) return { added: 0, error: 'The chess scripts are missing.' };
    const seen = new Set(), srcs = f.accounts.map(srcOf).concat(f.source || null).filter(s => s && !seen.has(s.site + ':' + String(s.user).toLowerCase()) && seen.add(s.site + ':' + String(s.user).toLowerCase()));
    if (!srcs.length) return { added: 0, error: 'No lichess or chess.com account is linked, so there is nothing to update from. Add games by hand.' };
    const fx = fetcher || Scout.fetcher || fetchGames, since = Math.max(0, (f.updated || 0) - CFG.overlapMs), errors = []; let added = 0;
    for (const s of srcs) { try { added += addGames(id, await fx(s.site, s.user, since)); } catch (e) { errors.push(s.user + ': ' + nice(e, 'could not reach the site. Check your connection and try again.')); } }
    if (!errors.length) { const g = get(id); if (g) { g.updated = Date.now(); put(g); } }
    return errors.length ? { added, error: errors.join(' ') } : { added };
  }
  /* update every member one after another; progress(i, total, label) is called before each; a failed member does not stop the rest */
  async function updateGroup(gid, progress, fetcher) {
    const g = groups().find(x => x.id === gid); if (!g) return { added: 0, errors: 0, results: [], error: 'No such group.' }; const results = []; let added = 0, errors = 0;
    for (let i = 0; i < g.members.length; i++) {
      const f = get(g.members[i]); if (!f) continue; if (progress) progress(i + 1, g.members.length, f.label);
      let r; try { r = await update(f.id, fetcher); } catch (e) { r = { added: 0, error: nice(e, 'Could not reach the site. Check your connection and try again.') }; }
      results.push({ id: f.id, label: f.label, added: r.added || 0, error: r.error || '' }); added += r.added || 0; if (r.error) errors++;
    }
    return { added, errors, results };
  }
  async function linkUser(id, site, user, fetcher) {
    user = String(user || '').trim(); if (!get(id)) return { added: 0, error: 'No such folder.' }; if (!/^[A-Za-z0-9_-]{2,30}$/.test(user)) return { added: 0, error: 'That does not look like a username.' };
    let text; try { text = await (fetcher || Scout.fetcher || fetchGames)(site, user, 0); } catch (e) { return { added: 0, error: nice(e, 'Could not reach the site. Check your connection and try again.') }; }
    const want = site === 'chesscom' ? 'chess.com' : 'lichess.org', p = ready() && BP().players(text).find(x => x.site === want && x.name.toLowerCase() === user.toLowerCase());
    if (!p) return { added: 0, error: 'No games found for ' + user + ' on ' + (site === 'chesscom' ? 'chess.com' : 'Lichess') + '.' };
    const r = link(id, p, text); return { added: r.added, linked: r.linked, player: p };
  }

  const Scout = root.Scout = { CFG, list, get, create, addGames, remove, rename, pgn, suggest, link, unlink, linkUser, tree, moves, update, groups, createGroup, addToGroup, removeFromGroup, renameGroup, removeGroup, groupsOf, treeGroup, updateGroup, fetchGames, fetcher: null, reset, srcOf };
  if (typeof document === 'undefined' || !root.ChessApp) return;

  /* ---------- screens: Scout.open(host, back) draws "Opponent prep" into the Openings tab; returns a cleanup ---------- */
  const A = root.ChessApp, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const online = () => typeof root.fetch === 'function' && !(A.env && A.env.online === false);
  const toast = m => A.toast && A.toast(m, 3500);
  const day = ms => (ms ? new Date(ms).toISOString().slice(0, 10) : '');
  Scout.open = (host, back) => {
    let dead = false, board = null, cur = null, side = 'w', hist = [], tr = null, text = '', found = null;
    const q = id => host.querySelector('#' + id), Board = root.ChessUI && root.ChessUI.Board;
    const kill = () => { if (board) { try { board.destroy(); } catch (e) { } board = null; } };
    const msg = (m, bad) => { const e = q('scm'); if (e) { e.textContent = m || ''; e.style.color = bad ? 'var(--bad)' : ''; } };
    const head = (title, id) => '<div class="row" style="margin-bottom:8px"><button class="ib" id="' + (id || 'scb') + '">&larr; ' + title + '</button><b style="flex:1;margin-left:6px">Opponent prep</b></div>';
    const read = file => new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result || '')); r.readAsText(file); });
    const paste = (ph) => '<textarea id="sct" rows="5" style="width:100%" placeholder="' + ph + '"></textarea><div class="row" style="gap:6px;margin:6px 0;flex-wrap:wrap"><input type="file" id="scf" accept=".pgn,.txt,text/plain"></div>';
    const web = (btn) => online() ? '<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><span class="small mute">Or get the games from a site:</span><select id="scs"><option value="lichess">Lichess</option><option value="chesscom">chess.com</option></select><input id="scu" placeholder="username" size="16"><button class="ib" id="' + btn + '">Fetch</button></div>' : '<p class="small mute">Fetching from lichess / chess.com needs the internet; paste or upload a PGN instead.</p>';
    const wire = () => { const t = q('sct'), f = q('scf'); if (t) { text = ''; t.oninput = () => { text = t.value; }; } if (f) f.onchange = async () => { if (f.files[0]) { text = await read(f.files[0]); if (t) t.value = text.length > 20000 ? text.slice(0, 20000) + '\n... (file loaded, ' + text.length + ' characters)' : text; } }; };
    const fetchText = async () => { const site = q('scs').value, user = q('scu').value.trim(); msg('Fetching...'); const bb = A.bar(q('scm').parentNode); try { text = await A.busy(q('scg'), (Scout.fetcher || fetchGames)(site, user, 0)); } catch (e) { msg(nice(e, 'Could not reach the site. Check your connection and try again.'), true); return null; } finally { bb.done(); } if (dead) return null; msg(''); return { site, user }; };

    /* opening tree (folder or group): markup, then mountTree(build) draws the board and the move table; build(side) -> tree. A group tree adds who plays each move. */
    let redraw = () => { };
    const treeHtml = (w, b) => '<div class="row" style="gap:6px;margin-bottom:6px"><button class="pri" data-side="w">' + w + '</button><button class="ib" data-side="b">' + b + '</button></div><div class="acw" style="align-items:flex-start"><div><div id="sctb"></div></div><div class="acside" style="width:380px"><div class="small" id="sctn" style="min-height:40px"></div><div class="row" style="gap:6px;margin:6px 0"><button class="ib" id="sctu">&#9664; Back</button><button class="ib" id="sct0">&#10226; Start</button></div><div id="sctm"></div></div></div>';
    const mountTree = build => {
      if (Board) board = new Board(q('sctb'));
      const draw = () => {
        if (!tr) tr = build(side); const C = CH(), p = new C.Pos().setFen(C.START), sans = [];
        hist.forEach(u => { const m = p.fromUci(u); if (m) { sans.push(p.san(m)); p.make(m); } });
        const nm = AN().opening && sans.length ? AN().opening(sans) : null, rows = moves(tr, p.fen()), by = rows.length && rows[0].by;
        if (board) board.set(p.fen(), { who: 0, flipped: side === 'b', anim: false });
        host.querySelectorAll('[data-side]').forEach(b => { b.className = b.dataset.side === side ? 'pri' : 'ib'; });
        q('sctn').innerHTML = (nm ? '<b>' + esc(nm.name) + '</b><br>' : '') + (sans.length ? esc(sans.map((x, i) => (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + x).join(' ')) : 'Start position') + '<div class="mute">' + tr.games + ' games as ' + (side === 'w' ? 'White' : 'Black') + '</div>';
        q('sctm').innerHTML = rows.length ? '<div class="mute small">' + (rows[0].mine ? 'Their moves here' : 'Replies their opponents played') + '</div><table class="small" style="width:100%;border-collapse:collapse"><tr class="mute"><th style="text-align:left">Move</th><th>Games</th><th>Score</th><th>+ = -</th></tr>' + rows.map(x => '<tr data-u="' + x.uci + '" style="cursor:pointer;border-top:1px solid var(--line)"><td style="padding:4px 0"><b>' + esc(x.san) + '</b></td><td style="text-align:center">' + x.n + '</td><td style="text-align:center">' + Math.round((x.w + x.d / 2) / x.n * 100) + '%</td><td style="text-align:center">' + x.w + ' ' + x.d + ' ' + x.l + '</td></tr>' + (by ? '<tr data-u="' + x.uci + '" style="cursor:pointer"><td colspan="4" class="mute" style="padding:0 0 4px 8px">' + x.by.map(b => esc(b.label) + ' ' + b.n).join(', ') + '</td></tr>' : '')).join('') + '</table>' : '<div class="mute small">No games went this way.</div>';
      };
      q('sctm').onclick = e => { const t = e.target.closest('[data-u]'); if (t) { hist.push(t.dataset.u); draw(); } };
      q('sctu').onclick = () => { hist.pop(); draw(); }; q('sct0').onclick = () => { hist = []; draw(); };
      redraw = draw; draw();
    };
    const groupCards = () => { const gs = groups(); return gs.length ? '<h3>Groups</h3><div class="acg">' + gs.map(g => '<div class="card" data-g="' + esc(g.id) + '"><b>' + esc(g.label) + '</b><div class="small mute">' + g.members.length + (g.members.length === 1 ? ' opponent' : ' opponents') + '</div></div>').join('') + '</div><h3>Folders</h3>' : ''; };

    /* list of folders */
    const home = () => {
      kill(); cur = null; const fs = list();
      host.innerHTML = head('Openings') + '<p class="small mute" style="margin:0 0 8px">One folder per real opponent: his games from lichess, chess.com and tournaments in one place. Update it later and see the openings he plays. Works without AI.</p>' +
        (ready() ? '<div class="row" style="gap:6px;margin-bottom:10px"><button class="pri" id="scn">+ New folder</button><button class="ib" id="scng">+ New group</button></div>' : '<p class="small" style="color:var(--bad)">The chess scripts did not load.</p>') +
        groupCards() + (fs.length ? '<div class="acg">' + fs.map(f => '<div class="card" data-f="' + esc(f.id) + '"><b>' + esc(f.label) + '</b><div class="small mute">' + live(f).length + ' games, ' + f.accounts.length + (f.accounts.length === 1 ? ' account' : ' accounts') + (f.updated ? ', updated ' + day(f.updated) : '') + '</div></div>').join('') + '</div>' : '<p class="small mute">No folders yet.</p>');
      host.onclick = e => { const c = e.target.closest('[data-f]'), b = e.target.closest('button'); if (c) return folder(c.dataset.f); const gc = e.target.closest('[data-g]'); if (gc) return group(gc.dataset.g); if (!b) return; if (b.id === 'scb') { kill(); return back(); } if (b.id === 'scn') return neu(); if (b.id === 'scng') { const l = root.prompt('Name of the group (a tournament, a club)', ''); if (l && l.trim()) group(createGroup(l, []).id); } };
    };

    /* new folder: games -> pick the right account -> name it */
    const neu = gid => {
      kill(); found = null;
      host.innerHTML = head(gid ? 'Group' : 'Folders') + '<h3>New folder</h3><p class="small mute" style="margin:0 0 6px">Paste or upload his games (PGN)' + (online() ? ', or fetch them by username' : '') + '. Then pick the right account: two people with the same name show up as separate accounts.</p>' + paste('[Event "..."] 1. e4 e5 ...') + web('scg') + '<div class="row" style="gap:6px;margin:6px 0"><button class="pri" id="scfind">Find players</button></div><div id="scpl"></div><div class="small" id="scm" style="min-height:1.2em"></div>';
      wire();
      const show = pick => {
        const ps = BP().players(text); found = ps; const el = q('scpl');
        if (!ps.length) { el.innerHTML = ''; return msg('No games found in that text.', true); } msg('');
        const i0 = pick >= 0 ? pick : 0;
        el.innerHTML = '<h3>Which one is he?</h3>' + ps.slice(0, 60).map((p, i) => '<label style="display:block;padding:3px 0"><input type="radio" name="scpl" value="' + i + '"' + (i === i0 ? ' checked' : '') + '> ' + esc(BP().label(p)) + '</label>').join('') + (ps.length > 60 ? '<div class="small mute">+ ' + (ps.length - 60) + ' more players (not shown)</div>' : '') +
          '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><input id="scname" placeholder="Folder name" size="24" value="' + esc(ps[i0].name) + '"><button class="pri" id="scmk">Create folder</button></div>';
        el.onchange = e => { if (e.target.name === 'scpl') q('scname').value = ps[+e.target.value].name; };
      };
      host.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.id === 'scb') return gid ? group(gid) : home();
        if (b.id === 'scfind') { if (!String(text).trim()) return msg('Paste or upload some games first.', true); return show(-1); }
        if (b.id === 'scg') { const r = await fetchText(); if (!r) return; const ps = BP().players(text), i = ps.findIndex(p => p.name.toLowerCase() === r.user.toLowerCase()); if (i < 0) return msg('No games found for ' + r.user + '.', true); return show(i); }
        if (b.id === 'scmk') {
          const el = host.querySelector('input[name=scpl]:checked'); if (!el || !found) return; const p = found[+el.value];
          try { const f = create(q('scname').value, p, text); if (!f) return msg('Could not make the folder.', true); if (gid) { addToGroup(gid, f.id); group(gid); } else folder(f.id); } catch (er) { msg(nice(er, 'Could not save. Try again.'), true); }
        }
      };
    };

    /* a group: members, combined tree, update all */
    const group = gid => {
      kill(); const g = groups().find(x => x.id === gid); if (!g) return home(); tr = null; hist = []; side = 'w';
      const mem = g.members.map(get).filter(Boolean), others = list().filter(f => !g.members.includes(f.id)), bots = root.MyBots && root.MyBots.openBuilder;
      const row = f => { const r = BP().fromGames(pgnOf(f), f.accounts) || {}, top = l => (l && l[0] ? esc(l[0].name) : '-'); return '<tr style="border-top:1px solid var(--line)"><td style="padding:4px 0"><a href="#" data-f="' + esc(f.id) + '"><b>' + esc(f.label) + '</b></a></td><td style="text-align:center">' + (r.rating || '') + '</td><td style="text-align:center">' + (r.games || 0) + '</td><td>' + top(r.book && r.book.w) + '</td><td>' + top(r.book && r.book.b) + '</td><td style="white-space:nowrap">' + (bots ? '<button class="ib" data-bot="' + esc(f.id) + '">Make bot</button> ' : '') + '<button class="ib" data-out="' + esc(f.id) + '" title="Leaves the group; the folder stays">Remove</button></td></tr>'; };
      host.innerHTML = head('Opponent prep') + '<div class="row" style="gap:6px;margin-bottom:6px"><b style="flex:1;font-size:1.1em">' + esc(g.label) + '</b><button class="ib" id="scrn">Rename</button><button class="ib" id="scdel">Delete group</button></div>' +
        '<p class="small mute" style="margin:0 0 6px">' + mem.length + ' opponents. A folder can be in several groups; deleting a group keeps the folders.</p>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px">' + (others.length ? '<select id="scsel">' + others.map(f => '<option value="' + esc(f.id) + '">' + esc(f.label) + '</option>').join('') + '</select><button class="ib" id="scadf">Add folder</button>' : '') + '<button class="ib" id="scnew">+ New opponent</button><button class="ib" id="scupall"' + (mem.length ? '' : ' disabled') + '>Update all</button></div><div class="small" id="scm" style="min-height:1.2em"></div>' +
        (mem.length ? '<table class="small" style="width:100%;border-collapse:collapse"><tr class="mute"><th style="text-align:left">Opponent</th><th>Rating</th><th>Games</th><th style="text-align:left">As White</th><th style="text-align:left">As Black</th><th></th></tr>' + mem.map(row).join('') + '</table>' : '<p class="small mute">No opponents in this group yet.</p>') +
        (mem.length ? '<h3>Combined opening tree</h3>' + treeHtml('They are White', 'They are Black') : '');
      if (mem.length) mountTree(sd => treeGroup(gid, sd));
      host.onclick = async e => {
        const a = e.target.closest('a[data-f]'); if (a) { e.preventDefault(); return folder(a.dataset.f); }
        const b = e.target.closest('button'); if (!b) return;
        if (b.id === 'scb') return home();
        if (b.dataset.side) { side = b.dataset.side; tr = null; hist = []; return redraw(); }
        if (b.dataset.out) { removeFromGroup(gid, b.dataset.out); return group(gid); }
        if (b.dataset.bot) { try { root.MyBots.openBuilder({ fromScout: b.dataset.bot }); } catch (er) { msg(nice(er, 'Could not open the bot builder. Try again.'), true); } return; }
        if (b.id === 'scadf') { addToGroup(gid, q('scsel').value); return group(gid); }
        if (b.id === 'scnew') return neu(gid);
        if (b.id === 'scrn') { const l = root.prompt('Group name', g.label); if (l) { renameGroup(gid, l); group(gid); } return; }
        if (b.id === 'scdel') { if (root.confirm('Delete this group? The folders stay.')) { removeGroup(gid); home(); } return; }
        if (b.id === 'scupall') { b.disabled = true; const rr = await updateGroup(gid, (i, n, l) => msg('Updating ' + i + ' of ' + n + ': ' + l + '...')); if (dead) return; toast(rr.added + ' new games' + (rr.errors ? ', ' + rr.errors + ' failed' : '') + '.'); group(gid); if (rr.errors) msg(rr.results.filter(x => x.error).map(x => x.label + ': ' + x.error).join(' '), true); }
      };
    };

    /* a folder: summary, linked accounts, openings, tree, buttons */
    const folder = (id, open) => {
      kill(); const f = get(id); if (!f) return home(); cur = id; tr = null; hist = [];
      const r = BP().fromGames(pgnOf(f), f.accounts) || {}, firsts = f.accounts.map(a => a.first).filter(Boolean).sort(), lasts = f.accounts.map(a => a.last).filter(Boolean).sort();
      const lines = l => l.length ? l.map(x => '<div>' + esc(x.name) + ' <span class="mute">(' + x.w + ')</span></div>').join('') : '<div class="mute">not enough games</div>';
      host.innerHTML = head('Folders') + '<div class="row" style="gap:6px;margin-bottom:6px"><b style="flex:1;font-size:1.1em">' + esc(f.label) + '</b><button class="ib" id="scrn">Rename</button><button class="ib" id="scdel">Delete</button></div>' +
        '<p class="small" style="margin:0 0 6px"><b>' + (r.games || 0) + ' games</b> (' + (r.asWhite || 0) + ' as White, ' + (r.asBlack || 0) + ' as Black)' + (r.rating ? ', rating ' + r.rating : '') + (firsts[0] ? ', ' + firsts[0].slice(0, 4) + '-' + lasts.slice(-1)[0].slice(0, 4) : '') + (f.notice ? '. <span style="color:var(--bad)">' + esc(f.notice) + '</span>' : '') + (f.dropped && !f.notice ? '. <span class="mute">Only the newest ' + CFG.cap + ' games are kept; ' + f.dropped + ' older ones were dropped.</span>' : '') + '</p>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><button class="ib" id="scadd">Add games</button><button class="ib" id="scup">Update</button>' + (root.MyBots && root.MyBots.openBuilder ? '<button class="pri" id="scbot">Make a bot</button>' : '') + '</div><div class="small" id="scm" style="min-height:1.2em"></div><div id="scx"></div>' +
        '<h3>Linked accounts</h3><div class="small">' + f.accounts.map((a, i) => '<div class="row" style="gap:6px;border-bottom:1px solid var(--line);padding:2px 0"><span style="flex:1">' + esc(BP().label(a)) + (srcOf(a) ? '' : ' <span class="mute">(no site to update from)</span>') + '</span>' + (f.accounts.length > 1 ? '<button class="ib" data-rm="' + i + '" title="Its games leave the tree and stats; they stay in the folder">Remove</button>' : '') + '</div>').join('') + '</div><button class="ib" id="sclink" style="margin-top:6px">Link another account</button>' +
        '<h3>His openings</h3><div class="acg" style="gap:12px"><div class="small"><b>As White</b>' + lines(r.book ? r.book.w : []) + '</div><div class="small"><b>As Black</b>' + lines(r.book ? r.book.b : []) + '</div></div>' +
        (r.structs && r.structs.length ? '<div class="small" style="margin-top:6px"><b>Usual pawn structures:</b> ' + r.structs.slice(0, 5).map(s => esc(s.name) + ' (' + s.n + ')').join(', ') + '</div>' : '') +
        '<h3>Opening tree</h3>' + treeHtml('He is White', 'He is Black');
      mountTree(sd => Scout.tree(id, sd));
      /* add games / link another account share one panel */
      const panel = mode => {
        q('scx').innerHTML = '<div class="card" style="margin:6px 0"><b>' + (mode === 'link' ? 'Link another account' : 'Add games') + '</b>' + paste('Paste more PGN games') + (mode === 'link' ? web('scg') : '') + '<div class="row" style="gap:6px"><button class="pri" id="scgo">' + (mode === 'link' ? 'Find accounts' : 'Add') + '</button></div><div id="scpl"></div></div>'; wire();
        const cand = () => {
          const ps = BP().players(text), sg = suggest(id, text), have = new Set(get(id).accounts.map(a => a.id).concat(sg.map(s => s.player.id))), rest = ps.filter(p => !have.has(p.id)).slice(0, 40);
          const row = (p, why) => '<div class="row" style="gap:6px;border-bottom:1px solid var(--line);padding:3px 0"><span style="flex:1">' + esc(BP().label(p)) + (why ? '<div class="small mute">' + esc(why) + '</div>' : '') + '</span><button class="ib" data-link="' + esc(p.id) + '">Link</button></div>';
          q('scpl').innerHTML = (sg.length ? '<div class="small mute" style="margin-top:6px">Might be the same person (you decide):</div>' + sg.map(s => row(s.player, s.reasons.join('; '))).join('') : '') + (rest.length ? '<div class="small mute" style="margin-top:6px">Other players in these games:</div>' + rest.map(p => row(p)).join('') : '') + (sg.length || rest.length ? '' : '<div class="small mute">No other players found in that text.</div>');
          q('scpl').onclick = e => { const b = e.target.closest('[data-link]'); if (!b) return; const p = ps.find(x => x.id === b.dataset.link); try { const rr = link(id, p, text); toast(rr.linked ? 'Linked. ' + rr.added + ' games added.' : 'Already linked.'); } catch (er) { return msg(nice(er, 'Could not save. Try again.'), true); } folder(id); };
        };
        q('scx').onclick = async e => {
          const b = e.target.closest('button'); if (!b) return;
          if (b.id === 'scgo') { if (!String(text).trim()) return msg('Paste or upload some games first.', true); if (mode === 'link') return cand(); try { const n = addGames(id, text); toast(n + ' new games.'); } catch (er) { return msg(nice(er, 'Could not save. Try again.'), true); } folder(id); }
          if (b.id === 'scg') { const site = q('scs').value, user = q('scu').value.trim(); msg('Fetching...'); const bb = A.bar(q('scm').parentNode); let rr; try { rr = await A.busy(b, linkUser(id, site, user)); } finally { bb.done(); } if (dead) return; if (rr.error) return msg(rr.error, true); toast(rr.linked ? 'Linked ' + user + '. ' + rr.added + ' games added.' : user + ' was already linked.'); folder(id); }
        };
      };
      host.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.id === 'scb') return home();
        if (b.dataset.side) { side = b.dataset.side; tr = null; hist = []; return redraw(); }
        if (b.dataset.rm !== undefined) { const a = get(id).accounts[+b.dataset.rm]; if (a && unlink(id, a.id)) folder(id); return; }
        if (b.id === 'scrn') { const l = root.prompt('Folder name', f.label); if (l) { rename(id, l); folder(id); } return; }
        if (b.id === 'scdel') { if (root.confirm('Delete this folder and its games?')) { remove(id); home(); } return; }
        if (b.id === 'scadd') return panel('add');
        if (b.id === 'sclink') return panel('link');
        if (b.id === 'scbot') { try { root.MyBots.openBuilder({ fromScout: id }); } catch (er) { msg(nice(er, 'Could not open the bot builder. Try again.'), true); } return; }
        if (b.id === 'scup') { b.disabled = true; msg('Updating...'); let rr; try { rr = await update(id); } catch (er) { rr = { added: 0, error: nice(er, 'Could not reach the site. Check your connection and try again.') }; } if (dead) return; if (rr.error) { b.disabled = false; return msg((rr.added ? rr.added + ' new games, but: ' : 'Nothing changed. ') + rr.error, true); } toast(rr.added + ' new games.'); folder(id); }
      };
      if (open === 'link') panel('link');
    };
    home();
    return () => { dead = true; kill(); host.onclick = null; };
  };
})(typeof window !== 'undefined' ? window : globalThis);
