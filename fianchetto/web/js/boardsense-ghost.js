// Board Sense game: Ghost Piece. A real position, then a short line as text; the board stays frozen. Five yes/no questions about the position AFTER the line:
// 3 "ghost" questions (the answer changed during the line, so a stale picture gets it wrong) and 2 control questions (the answer did not change), shuffled and unlabelled.
// The key number is ghost accuracy against control accuracy. Shared helpers come from boardsense-kit.js; the rating and level from boardsense.js; numbers from BoardSense.config.ghost.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit) return;
  BS.addConfig('ghost', {
    levels: [                                                     // by level 1-10: plies in the line; changed facts a line needs
      { plies: 3, minChanged: 3 }, { plies: 3, minChanged: 3 }, { plies: 4, minChanged: 3 }, { plies: 4, minChanged: 3 }, { plies: 4, minChanged: 3 },
      { plies: 5, minChanged: 4 }, { plies: 5, minChanged: 4 }, { plies: 5, minChanged: 4 }, { plies: 6, minChanged: 4 }, { plies: 6, minChanged: 4 }],
    tries: 30,                                                    // lines tried for the changed-fact rule before the best one is used
    startMin: 8,                                                  // first ply a real line may start from (skips the opening)
    ghostQs: 3, controlQs: 2,                                     // questions of each kind per round
    controlYesShare: 0.5,                                         // a reach control question: share that ask about a square the piece does reach
    window: 50,                                                   // rounds in the ghost vs control accuracy
    playMs: 650,                                                  // reveal: time per move while the line is played out on the board
    startBoardPx: 44                                             // unused since Nov 7 (boards fill the space); kept so saved config overrides stay valid
  });
  const { esc, NAME, sqName, cellsFromFen, fit, grid, sideName, shuffle, pick } = BS.kit;
  const { attackers, reach, inCheck, realLine: kitLine, randomLine, movesText, factDiff, arrowsSvg, nearMiss } = BS.kit.mem;
  const cfg = () => BS.config.ghost;
  const colour = s => s > 0 ? 'white' : 'black';

  /* ----- the one-time rating reset (Leif: RESET). Old Ghost was a different game: its rating, item ratings, level and repeats go once. The flag lives in the 'bs' save (a deleted rating cannot hold it). ----- */
  let checked = false;
  const resetOnce = () => {
    const d = BS._load(); d.resets = d.resets || {};
    if (!d.resets.ghostV2) {
      const old = d.ratings && d.ratings.ghost && !d.ratings.ghost.v2;
      if (d.ratings) delete d.ratings.ghost;
      if (d.items) delete d.items.ghost;
      if (d.difficulties) delete d.difficulties.ghost;
      if (d.srs) Object.keys(d.srs).forEach(k => { if (d.srs[k].g === 'ghost') delete d.srs[k]; });
      if (d.lastWasRepeat === 'ghost') d.lastWasRepeat = null;
      d.resets.ghostV2 = true; BS._save(d); return !!old;
    }
    return false;
  };
  const lazyReset = () => { if (!checked) { resetOnce(); checked = true; } };
  try { if (window.ChessApp && window.ChessApp.store) lazyReset(); } catch (e) { }

  /* ----- questions ----- */
  const answerOn = (q, cells) => q.kind === 'defended' ? attackers(cells, q.sq, q.side).length > 0 : q.kind === 'reach' ? reach(cells, q.sq).includes(q.sq2) : inCheck(cells, q.side);
  /* squares the piece could ever point at (its lines), so a "no" question is a fair one */
  const lines = (from, p) => {
    const out = [], fy = from >> 3, fx = from & 7;
    for (let i = 0; i < 64; i++) { if (i === from) continue; const dy = (i >> 3) - fy, dx = (i & 7) - fx, diag = Math.abs(dy) === Math.abs(dx), rk = !dy || !dx; if ((p === 3 && diag) || (p === 4 && rk) || (p === 5 && (diag || rk))) out.push(i); }
    return out;
  };
  /* reach squares before and after, minus squares holding our own piece (Leif: "reach" onto your own piece reads as a wrong answer) */
  const reachSets = (f, st, en, side) => { const free = x => Math.sign(st[x]) !== side && Math.sign(en[x]) !== side; return { a: reach(st, f.sq).filter(free), b: reach(en, f.sq).filter(free), free }; };
  const askable = (f, ghost, st, en, side) => { if (f.kind !== 'reach') return true; const { a, b, free } = reachSets(f, st, en, side); return ghost ? a.some(x => !b.includes(x)) || b.some(x => !a.includes(x)) : a.some(x => b.includes(x)) || lines(f.sq, f.piece).some(x => free(x) && !a.includes(x) && !b.includes(x)); };
  const buildQ = (f, ghost, st, en, side, rnd) => {
    const q = { kind: f.kind, ghost, sq: f.sq, side, piece: f.piece };
    if (f.kind === 'defended') q.text = 'Is <b>' + sqName(f.sq) + '</b> defended by <b>' + sideName(side) + '</b>?';
    else if (f.kind === 'check') q.text = 'Is the <b>' + colour(side) + '</b> king in check?';
    else {
      const { a, b, free } = reachSets(f, st, en, side); let c;
      if (ghost) c = a.filter(x => !b.includes(x)).concat(b.filter(x => !a.includes(x)));
      else { const both = a.filter(x => b.includes(x)), none = lines(f.sq, f.piece).filter(x => free(x) && !a.includes(x) && !b.includes(x)); c = both.length && (rnd() < cfg().controlYesShare || !none.length) ? both : none.length ? none : both; }
      q.sq2 = pick(c, rnd);
      q.text = 'Can the <b>' + colour(side) + ' ' + NAME[f.piece] + '</b> on <b>' + sqName(f.sq) + '</b> reach <b>' + sqName(q.sq2) + '</b>?';
    }
    q.answer = answerOn(q, en);
    return q;
  };
  /* take n facts, different squares first */
  const take = (facts, n) => { const out = [], used = new Set(); facts.forEach(f => { if (out.length < n && !used.has(f.sq)) { out.push(f); used.add(f.sq); } }); facts.forEach(f => { if (out.length < n && !out.includes(f)) out.push(f); }); return out; };

  const analyse = (line, rnd) => {
    const st = cellsFromFen(line.fen), en = cellsFromFen(line.endFen); let best = null;
    [1, -1].forEach(side => { const fd = factDiff(st, en, side, rnd); fd.changed = fd.changed.filter(f => askable(f, true, st, en, side)); fd.same = fd.same.filter(f => askable(f, false, st, en, side)); if (!best || fd.changed.length > best.fd.changed.length) best = { side, fd, st, en }; });
    return best;
  };
  const makeRound = (level, rnd, only) => {
    const c = cfg(), L = c.levels[Math.max(1, Math.min(c.levels.length, level | 0)) - 1];
    let best = null, pass = null;
    const basic = a => a.fd.changed.length >= c.ghostQs && a.fd.same.length >= c.controlQs;
    for (let t = 0; t < c.tries * 3 && !pass; t++) {
      const line = only || (t < c.tries ? kitLine(L.plies, rnd, { startMin: c.startMin }) : null) || randomLine(L.plies, rnd);
      if (!only && line.sans.length !== L.plies) continue;
      const a = analyse(line, rnd); a.line = line;
      if (basic(a) && a.fd.changed.length >= L.minChanged) pass = a;
      else if (basic(a) && (!best || !basic(best) || a.fd.changed.length > best.fd.changed.length)) best = a;
      else if (!best) best = a;
      if (only || t === c.tries - 1 && best && basic(best)) break;      // tries used up: the line with the most changed facts
    }
    const a = pass || best, line = a.line, parts = line.fen.split(' ');
    const g = take(a.fd.changed, c.ghostQs).map(f => buildQ(f, true, a.st, a.en, a.side, rnd));
    const k = take(a.fd.same, c.controlQs).map(f => buildQ(f, false, a.st, a.en, a.side, rnd));
    return { level, fen: line.fen, sans: line.sans, endFen: line.endFen, real: line.real, src: line.src, who: line.who, side0: parts[1] === 'b' ? -1 : 1, num0: +parts[5] || 1, plies: line.sans.length, changed: a.fd.changed.length, factSide: a.side, questions: shuffle(g.concat(k), rnd) };
  };
  /* reveal: the board after each ply (start first), the box and arrows that show one answer, and its plain reason */
  const steps = it => { const pos = new window.Chess.Pos().setFen(it.fen), out = [cellsFromFen(it.fen)]; it.sans.forEach(s => { const m = pos.fromSan(s); if (m != null) pos.make(m); out.push(cellsFromFen(pos.fen())); }); return out; };
  const marks = (q, en) => {
    const box = q.kind === 'check' ? en.indexOf(6 * q.side) : q.sq, G = '#3a3', R = '#d33';
    if (q.kind === 'reach') return { box, arrows: [{ from: q.sq, to: q.sq2, color: q.answer ? G : R, style: q.answer ? 'solid' : 'dashed' }] };
    return { box, arrows: q.answer ? attackers(en, box, q.kind === 'check' ? -q.side : q.side).map(a => ({ from: a, to: box, color: G })) : [] };
  };
  const who = (en, i) => colour(en[i]) + ' ' + NAME[Math.abs(en[i])] + ' on ' + sqName(i);
  const why = (q, en) => {
    const m = marks(q, en), from = m.arrows.length ? who(en, m.arrows[0].from) : '';
    if (q.kind === 'reach') return q.answer ? 'Yes: the way is open.' : 'No: the way is blocked, or it does not move like that.';
    if (q.kind === 'check') return q.answer ? 'Yes: the ' + from + ' attacks the king.' : 'No: nothing attacks the king.';
    return q.answer ? 'Yes: the ' + from + ' could take there.' : 'No: no ' + colour(q.side) + ' piece could take there.';
  };
  /* answers: array of booleans, one per question */
  const score = (qs, answers) => {
    let ghostOk = 0, controlOk = 0, gn = 0; qs.forEach((q, i) => { const ok = answers[i] === q.answer; if (q.ghost) { gn++; if (ok) ghostOk++; } else if (ok) controlOk++; });
    return { score: gn ? ghostOk / gn : 0, ok: gn > 0 && ghostOk === gn, ghostOk, controlOk };
  };
  /* ghost vs control accuracy over the last rounds that carry the counts */
  const progress = rounds => {
    const c = cfg(), a = (rounds || BS.rounds('ghost')).filter(r => r.knobs && typeof r.knobs.ghostOk === 'number' && typeof r.knobs.controlOk === 'number').slice(-c.window), n = a.length;
    const gh = a.reduce((s, r) => s + r.knobs.ghostOk, 0), co = a.reduce((s, r) => s + r.knobs.controlOk, 0);
    const ghost = n ? gh / (c.ghostQs * n) : 0, control = n ? co / (c.controlQs * n) : 0;
    return { n, ghost, control, gap: control - ghost };
  };
  const progressHtml = () => {
    const p = progress(), pc = x => Math.round(x * 100) + '%', bar = (lab, v, col) => '<div class="row" style="gap:8px;align-items:center;margin:3px 0"><span class="small" style="width:150px">' + lab + '</span><div style="flex:1;max-width:240px;height:10px;background:var(--line,#555);border-radius:5px"><div style="width:' + Math.round(v * 100) + '%;height:10px;background:' + col + ';border-radius:5px"></div></div><b class="small" style="width:40px">' + pc(v) + '</b></div>';
    if (!p.n) return '<div class="small mute">Ghost accuracy vs control accuracy shows here after your first round.</div>';
    return '<div class="small" style="margin-bottom:2px"><b>Ghost accuracy vs control accuracy</b> <span class="mute">(last ' + p.n + ' round' + (p.n === 1 ? '' : 's') + ')</span></div>' + bar('Ghost questions', p.ghost, '#d33') + bar('Control questions', p.control, '#3a3') +
      '<div class="small mute">' + (p.gap > 0.05 ? 'You get the unchanged facts right more often than the changed ones: your picture of the board goes stale as moves are played. The gap is ' + Math.round(p.gap * 100) + ' points. Make it smaller.' : 'No gap to speak of: your picture keeps up with the moves.') + '</div>';
  };

  /* ----- the game ----- */
  const ghost = {
    id: 'ghost', name: 'Ghost Piece', icon: '', skill: 'visualization', levels: 10, step: 100, systems: ['image'], ownNext: true,
    desc: 'A real position and a few moves written out; the board stays still. Five yes/no questions about the board after the moves. Then the moves are played out and the answers are marked. Longer lines at higher levels.',
    custom: { needs: ['fen', 'line'], make: (pos, c) => { const lv = cfg().levels[Math.max(1, Math.min(cfg().levels.length, c.level | 0)) - 1], line = BS.kit.custom.lineOf(pos, lv.plies), r = line && makeRound(c.level, c.rnd, line); return r && r.questions.length >= 2 ? Object.assign(r, { seed: c.seed }) : null; } },   // B15: your own position and the engine's best line; null (a normal round) when the line gives too few questions
    make(L, rnd, seed) { lazyReset(); return Object.assign(makeRound(L, rnd), { seed }); },
    mount(host, it, done) {
      lazyReset();
      let alive = true, over = false, i = 0, stops = [], timer = null; const t0 = Date.now(), got = [];
      host.innerHTML = '<div class="small" style="margin-bottom:6px">' + (it.real ? 'From ' + esc(it.src) + (it.who ? ' (' + esc(it.who) + ')' : '') + '. ' : '') + sideName(it.side0) + ' to move. The board below stays still. Play these moves in your head:</div>' +
        '<div class="card" style="margin:0 0 8px;padding:10px;max-width:460px"><div style="font-size:17px;line-height:1.5">' + esc(movesText(it.sans, it.side0, it.num0)) + '</div></div>' +
        '<div class="bs-fb gh-b">' + grid(cellsFromFen(it.fen)) + '</div><div class="gh-q" style="margin-top:10px"></div><div class="gh-p card" style="margin:12px 0 0;padding:10px;max-width:460px">' + progressHtml() + '</div>';
      fit(host.querySelector('.gh-b'));
      const area = () => host.querySelector('.gh-q');
      const ask = () => {
        const q = it.questions[i];
        area().innerHTML = '<div class="small mute">Question ' + (i + 1) + ' of ' + it.questions.length + ' &middot; about the board after all the moves. "Defended" or "reach" means a piece could take there if an enemy stood on that square.</div><div style="margin:6px 0 8px;font-size:16px">' + q.text + '</div>' +
          '<div class="row" style="gap:6px"><button class="ib" data-a="y" style="min-width:80px">Yes</button><button class="ib" data-a="n" style="min-width:80px">No</button></div>';
      };
      const reveal = () => {
        over = true; const r = score(it.questions, got), en = cellsFromFen(it.endFen), bs = steps(it);
        area().innerHTML = '<div class="vz-nm gh-nm"></div><div class="small gh-cap" style="margin:6px 0" aria-live="polite"></div><div class="bs-fb gh-pb"></div><div class="gh-ex" style="line-height:1.6;margin:8px 0"></div>';
        const pb = area().querySelector('.gh-pb'), cap = area().querySelector('.gh-cap');
        const show = (cells, mk, ar) => { pb.innerHTML = grid(cells, { mark: mk }); fit(pb); if (ar && ar.length) { const acb = pb.querySelector('.acb'); acb.style.position = 'relative'; acb.insertAdjacentHTML('beforeend', arrowsSvg(ar)); } };
        const next = done({ ok: r.ok, score: r.score, ms: Date.now() - t0, ownNext: true, note: 'Ghost ' + r.ghostOk + ' / ' + cfg().ghostQs + ', control ' + r.controlOk + ' / ' + cfg().controlQs + '.', knobs: { plies: it.plies, ghostOk: r.ghostOk, controlOk: r.controlOk } });
        const answers = () => {                                                  // after the play-out: boxes (sign + colour) and arrows on the right answers
          const mk = {}, ar = []; it.questions.forEach((q, k) => { const m = marks(q, en); mk[m.box] = got[k] === q.answer ? '#3a3' : '#d33'; ar.push(...m.arrows); });
          show(en, mk, ar); cap.textContent = 'Green box with a tick: you were right. Red box with a cross: you missed it. Green arrows show why it is Yes; a dashed red arrow shows a No.';
          area().querySelector('.gh-ex').innerHTML = it.questions.map((q, k) => (got[k] === q.answer ? '&#10003; ' : '&#10007; ') + q.text.replace(/<\/?b>/g, '') + ' <b>' + esc(why(q, en)) + '</b> <span class="mute">(' + (q.ghost ? 'the moves changed this' : 'same as before') + ')</span>').join('<br>');
          stops.push(nearMiss(area().querySelector('.gh-nm'), { right: r.ghostOk, total: cfg().ghostQs, onNext: next }));
          host.querySelector('.gh-p').innerHTML = progressHtml();
          try { area().querySelector('.gh-nm').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { }
        };
        let n = 0; const play = () => {                                          // play the line out, one move at a time
          if (!alive) return; show(bs[n], null); cap.textContent = n ? 'Move ' + n + ' of ' + it.plies + ': ' + it.sans[n - 1] : 'The start. Watch the moves.';
          if (n >= bs.length - 1) { timer = setTimeout(() => { if (alive) answers(); }, cfg().playMs); return; }
          n++; timer = setTimeout(play, cfg().playMs);
        };
        stops.push(() => clearTimeout(timer)); play();
        try { pb.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { }
      };
      host.onclick = e => {
        if (!alive || over) return; const a = e.target.closest('[data-a]'); if (!a) return;
        got.push(a.dataset.a === 'y'); if (++i < it.questions.length) ask(); else reveal();
      };
      ask();
      return () => { alive = false; stops.forEach(f => f && f()); stops = []; host.onclick = null; };
    }
  };

  BS.register(ghost);
  BS.ghost = { makeRound, score, progress, resetOnce, answerOn, steps, marks, why };
})();
