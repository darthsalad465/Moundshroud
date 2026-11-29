// Board Sense game: Time Bank. A run of consecutive positions from one real game, one shared clock. At each position: say Critical or Quiet, then play your move. Spend the clock where it matters.
// Positions come from web/data/game-positions.json (else game-positions-sample.json): engine lines per position, made offline. Numbers from BoardSense.config.timebank. Needs no server and no AI; without the data file it shows a plain message.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit) return;
  const { esc, fit, C } = BS.kit;
  BS.addConfig('timebank', {
    lenMin: 6, lenMax: 10,                       // positions in a round, level 1 to 10
    budgetMax: 120, budgetMin: 40,               // shared clock in seconds, level 1 to 10 (harder = less)
    thrMax: 1.0, thrMin: 0.5,                    // critical when best beats second by this many pawns (harder = smaller)
    critMin: 2, critMax: 3, tries: 400,          // critical positions wanted in a round; random starts tried before settling for the closest
    fullWin: 0.3, partialWin: 1.0, partial: 0.5, // move credit: full within fullWin pawns of the best, partial within partialWin
    moveWeight: 0.5, classWeight: 0.5, pass: 0.6 // score = weighted mix of move quality and classification accuracy; score that counts as right
  });
  const cfg = () => BS.config.timebank, lerp = (a, b, L) => a + (b - a) * (L - 1) / 9;
  const length = L => Math.round(lerp(cfg().lenMin, cfg().lenMax, L)), budget = L => Math.round(lerp(cfg().budgetMax, cfg().budgetMin, L)), threshold = L => Math.round(lerp(cfg().thrMax, cfg().thrMin, L) * 20) / 20;

  /* ----- the position bank ----- */
  let bank = null, loading = null;
  const setBank = b => { bank = b && Array.isArray(b.games) ? { games: b.games.filter(g => g && Array.isArray(g.positions) && g.positions.length) } : null; return bank; };
  const loadBank = () => loading || (loading = new Promise(res => {
    const get = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
    if (bank || typeof fetch !== 'function') return res(bank);
    get('/web/data/game-positions.json').then(b => b || get('/web/data/game-positions-sample.json')).then(b => res(setBank(b) && bank.games.length ? bank : null));
  }));

  /* ----- critical or quiet; move credit ----- */
  const gap = p => { const l = p.lines || []; return l.length < 2 ? 0 : (l[0].cp - l[1].cp) / 100; };
  const critical = (p, thr) => { const l = p.lines || []; return l.length >= 2 && (gap(p) >= thr || (l[0].m > 0 && !(l[1].m > 0))); };   // mate for one line only counts too
  const quality = (p, u) => {
    const c = cfg(), l = p.lines || []; if (!l.length) return 0;
    let x = l.find(y => y.u === u);
    let cap = 1;
    if (!x) { const last = l[l.length - 1]; if (l.length >= 6 && (l[0].cp - last.cp) / 100 <= c.partialWin) { x = last; cap = c.partial; } else return 0; }   // an unlisted move is worse than the 6th line, so at most partial credit
    const d = (l[0].cp - x.cp) / 100; return Math.min(cap, d <= c.fullWin ? 1 : d <= c.partialWin ? c.partial : 0);
  };

  /* ----- one sequence, the same for the same (level, seed) ----- */
  const seqFor = (L, seed, b) => {
    b = b || bank; if (!b || !b.games.length) return null;
    const c = cfg(), thr = threshold(L), rnd = BS.rng((seed * 31 + 7) >>> 0); let n = length(L);
    const long = b.games.filter(g => g.positions.length >= n);
    if (!long.length) n = Math.max(...b.games.map(g => g.positions.length));
    const pool = long.length ? long : b.games.filter(g => g.positions.length >= n);
    let best = null, bestD = 1e9;
    for (let t = 0; t < c.tries; t++) {
      const g = pool[Math.floor(rnd() * pool.length)], s = Math.floor(rnd() * (g.positions.length - n + 1)), ps = g.positions.slice(s, s + n);
      if (ps.some(p => !p.lines || !p.lines.length)) continue;
      const crit = ps.map(p => critical(p, thr)), k = crit.filter(Boolean).length, d = k < c.critMin ? c.critMin - k : k > c.critMax ? k - c.critMax : 0;
      if (d < bestD) { bestD = d; best = { game: g, start: s, ps, crit, n, thr }; } if (!d) break;
    }
    return best;
  };

  /* ----- the score of a finished round. ans[i] = { cls: 'c'|'q', u } or null (never answered); spent[i] in ms ----- */
  const score = (seq, ans, spent) => {
    const c = cfg(), n = seq.n; let mq = 0, ok = 0, mis = 0, done = 0, critMs = 0, allMs = 0;
    for (let i = 0; i < n; i++) {
      const a = ans[i], ms = spent[i] || 0; allMs += ms; if (seq.crit[i]) critMs += ms;
      if (!a) continue; done++; mq += quality(seq.ps[i], a.u); if ((a.cls === 'c') === seq.crit[i]) ok++; else mis++;
    }
    const move = mq / n, cls = ok / n, s = c.moveWeight * move + c.classWeight * cls;
    return { score: s, move, cls, misclassified: mis, timedOut: n - done, criticalTimeShare: allMs ? critMs / allMs : 0 };
  };

  const san = (fen, u) => { try { const p = new (C().Pos)().setFen(fen), m = p.fromUci(u); return m != null ? p.san(m) : u; } catch (e) { return u; } };
  const reveal = (seq, ans, spent, r) => {
    const tot = spent.reduce((a, b) => a + b, 0) || 1, sec = ms => (ms / 1000).toFixed(1) + ' s';
    const bar = seq.ps.map((p, i) => '<div title="' + (i + 1) + ': ' + sec(spent[i] || 0) + '" style="flex:' + Math.max(spent[i] || 0, tot / 100) + ' 1 0;min-width:14px;height:34px;display:flex;align-items:center;justify-content:center;font-size:12px;border-radius:4px;' + (seq.crit[i] ? 'background:#f90;color:#000;font-weight:700' : 'background:#9aa5b1;color:#000') + '">' + (seq.crit[i] ? '! ' : '') + (i + 1) + '</div>').join('');
    const rows = seq.ps.map((p, i) => {
      const a = ans[i], best = p.lines[0].u, q = a ? quality(p, a.u) : 0, side = p.fen.split(' ')[1] === 'w' ? 'White' : 'Black';
      return '<div class="small" style="margin:3px 0"><b>' + (i + 1) + '.</b> ' + (seq.crit[i] ? '<b>Critical</b>' : 'Quiet') + (a ? (' (you said ' + (a.cls === 'c' ? 'Critical' : 'Quiet') + ((a.cls === 'c') === seq.crit[i] ? ' ✓' : ' ✗') + ')') : ' (not reached)') + ' · ' + sec(spent[i] || 0) + ' · best <b>' + esc(san(p.fen, best)) + '</b>' + (a ? ' · you ' + esc(san(p.fen, a.u)) + (q === 1 ? ' ✓' : q > 0 ? ' ~' : ' ✗') : '') + '</div>';
    }).join('');
    return '<div class="small"><b>Time well spent: ' + Math.round(r.criticalTimeShare * 100) + '%</b> of your time went on the critical positions (orange, !). Moves ' + Math.round(r.move * 100) + '%, Critical/Quiet ' + Math.round(r.cls * 100) + '%.' + (r.timedOut ? ' Clock ran out: ' + r.timedOut + ' left.' : '') + '</div>' +
      '<div style="display:flex;gap:3px;margin:8px 0">' + bar + '</div>' + rows;
  };

  /* ----- the game ----- */
  const game = {
    id: 'timebank', name: 'Time Bank', icon: '', skill: 'pattern', levels: 10, step: 100, systems: ['recognition'],
    desc: 'One clock for a run of positions from a real game. Say if each is critical or quiet, then play your move. Spend your time where it matters.',
    par: L => budget(L) * 1000,
    rungLabel: L => budget(L) + ' s / ' + length(L) + ' positions',
    make(L, rnd, seed) { return { level: L, seed, n: length(L), budget: budget(L), thr: threshold(L), secs: budget(L) }; },
    mount(host, it, done) {
      let dead = false, over = false, board = null, timer = null, side = 1, seq = null, ans = [], spent = [], i = 0, tShow = 0, end = 0, cls = null;
      const clean = () => { dead = true; clearInterval(timer); try { if (board) board.destroy(); } catch (e) { } board = null; };
      const msg = t => { host.innerHTML = '<div class="small mute">' + t + '</div>'; };
      const finish = out => {
        if (over) return; over = true; clearInterval(timer);
        if (out && i < seq.n) spent[i] = Math.max(0, end - tShow);
        const r = score(seq, ans, spent), id = seq.game.id + '@' + seq.ps[0].ply;
        try { if (board) board.who = 0; } catch (e) { }
        host.querySelector('.tb-btns').innerHTML = ''; host.querySelector('.tb-msg').innerHTML = reveal(seq, ans, spent, r);
        done({ ok: r.score >= cfg().pass, ms: spent.reduce((a, b) => a + b, 0), score: r.score, note: 'Time well spent ' + Math.round(r.criticalTimeShare * 100) + '%. Moves ' + Math.round(r.move * 100) + '%, Critical/Quiet ' + Math.round(r.cls * 100) + '%.',
          knobs: { criticalTimeShare: Math.round(r.criticalTimeShare * 1000) / 1000, misclassified: r.misclassified, timedOut: r.timedOut, length: seq.n, budget: it.budget, threshold: seq.thr, seq: id } });
      };
      const tick = () => {
        const left = Math.max(0, end - Date.now()), el = host.querySelector('.tb-clk'); if (el) el.textContent = Math.ceil(left / 1000) + ' s left';
        if (!left) finish(true);
      };
      const show = () => {
        const p = seq.ps[i]; side = p.fen.split(' ')[1] === 'b' ? -1 : 1; cls = null; tShow = Date.now();
        host.querySelector('.tb-pos').textContent = 'Position ' + (i + 1) + ' of ' + seq.n;
        board.onmove = null; board.set(p.fen, { who: 0, flipped: side < 0, anim: false });
        host.querySelector('.tb-msg').innerHTML = '<b>' + (side > 0 ? 'White' : 'Black') + ' to move.</b> Is this position critical (one move clearly best) or quiet? Tap, then play your move.';
        host.querySelector('.tb-btns').innerHTML = '<button class="pri" data-c="c">Critical</button><button class="ib" data-c="q">Quiet</button>';
      };
      const moved = m => {
        if (over || !cls) return;
        spent[i] = Date.now() - tShow; ans[i] = { cls, u: board.pos.uci(m) }; board.who = 0;
        if (++i < seq.n) show(); else finish(false);
      };
      const run = () => {
        host.innerHTML = '<div class="row" style="gap:6px;margin-bottom:6px"><b class="tb-pos"></b><span class="tb-clk" style="margin-left:auto"></span></div><div class="bs-fb tb-b"></div><div class="tb-msg small" style="margin:8px 0;min-height:20px"></div><div class="row tb-btns" style="gap:8px"></div>';
        const bd = host.querySelector('.tb-b'); fit(bd); board = new window.ChessUI.Board(bd);
        host.onclick = e => { const b = e.target.closest('[data-c]'); if (!b || over || cls) return; cls = b.dataset.c; board.who = side; board.onmove = moved; board.draw(); host.querySelector('.tb-btns').innerHTML = '<span class="small mute">You said ' + (cls === 'c' ? 'Critical' : 'Quiet') + '. Now play your move.</span>'; };
        end = Date.now() + it.budget * 1000; i = 0; show(); timer = setInterval(tick, 250); tick();
      };
      const intro = () => {
        seq = seqFor(it.level, it.seed); if (!seq) return msg('No position data found, so Time Bank cannot start. Add web/data/game-positions-sample.json.');
        host.innerHTML = '<div class="card" style="margin:0"><b>' + it.budget + ' s for ' + seq.n + ' positions.</b><div class="small mute" style="margin:6px 0 10px">One clock for the whole run. For each position tap Critical or Quiet, then play your move. Spend more time where one move is clearly best. If the clock runs out, the rest score zero. The clock starts when you press Start.</div><button class="pri" data-go="1">Start</button></div>';
        host.onclick = e => { if (e.target.closest('[data-go]')) { host.onclick = null; run(); } };
      };
      if (bank) intro(); else { msg('Loading positions...'); loadBank().then(() => { if (!dead) intro(); }); }
      return () => { host.onclick = null; clean(); };
    }
  };
  BS.register(game);
  BS.timebankLogic = { length, budget, threshold, gap, critical, quality, seqFor, score, setBank, loadBank, san, reveal, bank: () => bank };
  loadBank();
})();
