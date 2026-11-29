/* Coach app help (AI coach persona, part 1): "where do I practise endgames?" -> the screen and a button that opens it.
   A small searchable index built from the app's own menu (LOOKS.groups / subs) and the Info texts. Keyword match, so it works with AI off and no server.
   With AI on, the AI may only phrase the answer from these entries (promptFor). Pure part works in Node: tools/coach-help-test.js */
(function (root) {
  const KW = {
    mygames: 'import upload load pgn lichess chesscom games saved', endgames: 'endgame ending rook pawn king practise practice', openings: 'opening repertoire theory',
    puzzles: 'puzzle tactic tactics', smart: 'mistakes repeat spaced', rush: 'speed fast timed', psets: 'puzzle sets', settings: 'colour color theme sound pieces layout look appearance voice',
    library: 'book books pdf epub read reading', play: 'bot bots opponent computer', online: 'lichess friend lan network multiplayer', analysis: 'analyse analyze engine review',
    explorer: 'database moves statistics', trainer: 'plan weekly study', profile: 'rating stats progress', research: 'scout opponent lookup', basics: 'beginner learn moves rules',
    courses: 'lesson lessons learn', history: 'champions legends', glossary: 'terms words meaning dictionary', coach: 'advice help', boardsense: 'blindfold memory visualisation visualization vision', gameshub: 'variants fun', trophies: 'achievements awards'
  };
  const STOP = 'the and for you how can where what why with from that this are not have has did does too any all want need into about open show take find'.split(' ');
  const stem = w => w.replace(/(ing|es|s)$/, '');
  const toks = s => String(s || '').toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2 && STOP.indexOf(w) < 0).map(stem);

  /* [{ tab, label, group, what, why, words: {label, kw, text} }] from the menu data and Info texts; deps = { LOOKS, TEXT } for Node tests */
  function index(deps) {
    deps = deps || {}; const L = deps.LOOKS || root.LOOKS, T = deps.TEXT || (root.Info && root.Info.TEXT) || {}, seen = {}, out = [];
    const add = (tab, label, group) => { if (seen[tab]) return; seen[tab] = 1; const t = T[tab] || {}; out.push({ tab, label, group: group || '', what: t.what || '', why: t.why || '', w: { l: toks(label + ' ' + (group || '')), k: toks(KW[tab]), t: toks((t.what || '') + ' ' + (t.why || '')) } }); };
    if (L) { (L.groups || []).forEach(g => g.tabs.forEach(t => add(t[0], t[1], g.label))); Object.keys(L.subs || {}).forEach(k => L.subs[k].forEach(t => add(t[0], t[1], 'Learn'))); }
    return out;
  }
  /* best screens for a question: label word 3, keyword 2, text word 1; only entries scoring 3 or more count (a real hit, not a stray word) */
  function find(q, deps) {
    const qs = toks(q); if (!qs.length) return [];
    return index(deps).map(e => ({ e, s: qs.reduce((n, w) => n + (e.w.l.indexOf(w) >= 0 ? 3 : 0) + (e.w.k.indexOf(w) >= 0 ? 2 : 0) + (e.w.t.indexOf(w) >= 0 ? 1 : 0), 0) }))
      .filter(x => x.s >= 3).sort((a, b) => b.s - a.s).slice(0, 3).map(x => ({ tab: x.e.tab, label: x.e.label, what: x.e.what, score: x.s }));
  }
  /* a question about the app, not about the position on screen */
  const isHelp = q => /\b(where|how (do|can|should) i|how to|take me|go to|which (screen|page|tab)|is there|can i (find|practise|practice|import|play|train|change))\b/i.test(q) && !/\b(this (position|game|move)|my last move|best move|here|my (knight|king|queen|rook|bishop|pawn|piece|move)|should i (play|move|take)|[a-h][1-8])\b/i.test(q);
  /* the plain answer (AI off): one line per screen, buttons come from the same list */
  function answer(q, deps) {
    if (!isHelp(q)) return null; const f = find(q, deps); if (!f.length) return null;
    return { text: 'Try ' + f.map(x => x.label).join(', or ') + '. ' + (f[0].what || ''), screens: f };
  }
  /* AI on: the AI only rephrases; it gets just these entries and must not name any other screen */
  function promptFor(q, screens) {
    return [{ role: 'system', content: 'You help the user find their way around a chess app. Answer in at most two short sentences using ONLY the screens listed below. Never mention a screen that is not listed. If none fits, say you are not sure.' },
      { role: 'user', content: 'SCREENS:\n' + screens.map(s => '- ' + s.label + ': ' + s.what).join('\n') + '\n\nQUESTION: ' + q }];
  }
  /* an AI reply is kept only if it names no screen outside the list; otherwise the plain answer is used */
  function safe(text, screens, deps) {
    const ok = screens.map(s => s.label), t = String(text || ''), re = l => new RegExp('\\b' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');   // labels are capitalised: match them as written, whole words
    if (index(deps).some(e => ok.indexOf(e.label) < 0 && re(e.label).test(t))) return false;
    const P = /^(?:[Oo]pen|[Gg]o to|[Vv]isit|[Hh]ead to)\s+(?:the\s+)?/, m = t.match(/\b(?:[Oo]pen|[Gg]o to|[Vv]isit|[Hh]ead to)\s+(?:the\s+)?[A-Z]\w*(?: [A-Z]\w*)*/g) || [];
    return m.every(p => { const n = p.replace(P, '').toLowerCase(); return ok.some(l => l.toLowerCase().indexOf(n) === 0 || n.indexOf(l.toLowerCase()) === 0); });
  }
  const open = tab => { const U = root.ChessUI; if (U && U.show) { U.show(tab); return true; } return false; };
  root.CoachHelp = { index, find, isHelp, answer, promptFor, safe, open };
})(typeof window !== 'undefined' ? window : globalThis);
