// P9 step 4: helpers for giving XP from the rest of the app (puzzles, bot games, game review, books, courses). Plain script, sets window.ProgSources. Self-check: node tools/progression-sources-test.js
//   give(source, opts) = guarded Progression.award (nothing breaks when Progression is missing). Call sites: play-chess-study.js, chess-play.js, chess-analyze-ui.js, books.js.
(function (root) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), LEVEL = { easy: 900, medium: 1300, hard: 1700 };
  const cfg = { readMinutes: 10, readDailyCap: 6 };   // 6 awards x 10 min = 1 hour of reading XP a day, so leaving a book open cannot farm levels
  const puzzleRating = p => +(p && p.r) || LEVEL[p && p.l] || 1200;
  const puzzleDifficulty = r => clamp((r - 600) / 2200, 0, 1);
  const puzzleScore = (solved, fails, hint) => !solved ? 0 : (fails || hint) ? 0.5 : 1;
  const puzzleSource = p => { const s = ((p && p.g) || []).concat([p && p.t]).join(' '); return /endgame/i.test(s) ? 'endgames' : /opening/i.test(s) ? 'openings' : 'puzzles'; };
  const botDifficulty = elo => clamp((elo - 400) / 2600, 0, 1);
  const gameScore = (res, helped) => ({ win: 1, draw: 0.5, loss: 0.3 }[res] || 0) * (helped ? 0.5 : 1);
  const endgamePhase = fen => (String(fen).split(' ')[0].match(/[rnbqRNBQ]/g) || []).length <= 6;   // 6 or fewer rooks/minors/queens left, both sides
  const courseSource = id => /^openings$/.test(id) ? 'openings' : id === 'endgames' ? 'endgames' : /^(tactics|mates)$/.test(id) ? 'tactic' : 'book';   // course id -> config.sources key; book-lessons and the rest train Study
  const readMinute = (st, now, mins, cap) => {   // call once per active reading minute; true = give one reading award
    const d = new Date(now).toISOString().slice(0, 10); if (st.day !== d) { st.day = d; st.min = 0; st.n = 0; }
    st.min++; if (st.min % (mins || cfg.readMinutes) === 0 && st.n < (cap || cfg.readDailyCap)) { st.n++; return true; } return false;
  };
  const give = (source, o) => { try { return root.Progression ? root.Progression.award(source, o) : null; } catch (e) { return null; } };
  // a bot game fought from Story / Coffeehouse / RPG (chess-online tour with nocoach): same award as chess-play.js; res W|D|L, 8+ plies
  const giveBotGame = g => g.plies >= 8 ? give('botgame', { skills: Object.assign({ evaluation: 1, structure: 0.5 }, endgamePhase(g.fen) ? { conversion: 0.5 } : {}), difficulty: botDifficulty(g.elo), score: gameScore({ W: 'win', D: 'draw' }[g.res] || 'loss', false), itemId: 'game:' + g.id }) : null;
  let rw = null, last = 0;   // reading watch: one at a time; a minute counts only when the tab is visible and the reader was used in the last 5 minutes (or the book frame has focus)
  const readWatch = (bookId, isOpen, chapter) => {
    const D = root.document; if (!D || !root.ChessApp) return; if (rw) clearInterval(rw); last = Date.now();
    if (!readWatch.on) { readWatch.on = 1; ['pointerdown', 'keydown', 'wheel', 'scroll'].forEach(e => D.addEventListener(e, () => { last = Date.now(); }, true)); }
    rw = setInterval(() => {
      try {
        if (!isOpen()) { clearInterval(rw); rw = null; return; }
        const a = D.activeElement; if (D.visibilityState !== 'visible' || (Date.now() - last > 3e5 && !(a && a.tagName === 'IFRAME'))) return;
        const st = root.ChessApp.store.get('prog-src', {}); const hit = readMinute(st, Date.now()); root.ChessApp.store.set('prog-src', st);
        if (hit) give('book', { difficulty: 0.3, score: 1, itemId: bookId + ':' + chapter() + ':' + st.n });
      } catch (e) { }
    }, 6e4);
  };
  root.ProgSources = { readWatch, cfg, puzzleRating, puzzleDifficulty, puzzleScore, puzzleSource, botDifficulty, gameScore, endgamePhase, giveBotGame, courseSource, readMinute, give };
})(typeof window !== 'undefined' ? window : globalThis);
