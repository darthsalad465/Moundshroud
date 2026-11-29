// staircase-ui.js: the "Your journey" screens (loads after mode-staircase.js). Works in every normal theme: only the app's own CSS variables (--panel, --line, --acc ...), no fixed palette.
//   Staircase.tile(host, ctx) -> cleanup    compact Home tile: the recommended choice with its bonus, progress, "See choices"
//   Staircase.full(host, ctx) -> cleanup    the whole journey (also ChessMode 'staircase' ways): drawn stairs, today's pips, recap card, the choices (any one finishes the step), goals + recommended goals
//   Staircase.ui = { stairs, css, popupFor, popup, closePop, startFrom }   stairs = the drawn SVG; popupFor = the pure decision for the "Step done" popup; checked in tools/staircase-test.js
// Choices: Board Sense games and Start here lessons play inside the screen; puzzles, bots, books, courses, openings... open their own tab through ModeTools.open(tool, ctx, choice) (ChessUI.show when the shell gave no ctx.show).
// One global listener (installed when this file loads, once: window.__stcPopup) watches ModeTools.onUse; when a step was completed it shows a small "Step done" dialog with the next choices, unless a World theme is on or Your journey is on screen.
// tile() on Ways to play (host #wstc, inside .wpw, or ctx.full) draws the full view instead, so the shell needs one hook only. Tile button: ctx.openStaircase() if the shell gave one, else ctx.show('ways'), else the tile grows into the full view.
(function (root) {
  const S = root.Staircase, BS = root.BoardSense, D = root.document; if (!S) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ----- the journey, drawn as your army (Leif, Nov 8-9): your own two ranks, in your board's piece set. Every journey step pours molten gold (fire in the Dragon look) into the next piece;
     a piece costs its value in steps (pawn 1, knight and bishop 3, rook 5, queen 9, king 10), pawns first, the king last. A full army of 16 unlocks its tier (ChessSet.TIERS: Broken ... Legendary),
     and the next army costs twice as much and comes in the next tier. Unlocked tiers can be used on every board (Board settings > Pieces > Piece state). ----- */
  const clamp01 = x => Math.max(0, Math.min(1, +x || 0));
  const ORDER = [0, 1, 2, 3, 4, 5, 6, 7].map(f => [1, 8 + f]).concat([[2, 1], [2, 6], [3, 2], [3, 5], [4, 0], [4, 7], [5, 3], [6, 4]]);   // [piece, square]: 0-7 back rank a-h, 8-15 pawn rank
  const PNAME = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' }, VAL = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 10 };
  const TIERS = () => (root.ChessSet && root.ChessSet.TIERS) || [{ name: 'Broken' }, { name: 'Worn' }, { name: 'Restored' }, { name: 'Original' }, { name: 'Polished' }, { name: 'Gilded' }, { name: 'Legendary' }];
  const ARMY = ORDER.reduce((s, q) => s + VAL[q[0]], 0);   // 49 steps for the first army
  // army(p) from the steps climbed (p.total): k = full armies so far, tier = the tier this army is made in, placed = pieces done, have/cost = steps into the next piece
  const army = p => {
    const top = TIERS().length - 1; let s = Math.max(0, (p && p.total) | 0), k = 0;
    for (; ;) { const c = ARMY * 2 ** Math.min(k, top); if (s < c) break; s -= c; k++; }   // after the last tier the cost stops doubling
    const m = 2 ** Math.min(k, top); let placed = 0;
    while (s >= VAL[ORDER[placed][0]] * m) { s -= VAL[ORDER[placed][0]] * m; placed++; }   // s < the army's cost, so placed stays under 16
    const cost = VAL[ORDER[placed][0]] * m;
    return { k, tier: Math.min(k, top), unlocked: Math.min(k, top + 1), placed, have: s, cost, frac: s / cost };
  };
  const armyLine = p => {
    const a = army(p), T = TIERS(), left = a.cost - a.have;
    return 'Your ' + PNAME[ORDER[a.placed][0]] + ': ' + Math.floor(a.frac * 100) + '% filled, ' + left + ' more step' + (left === 1 ? '' : 's') + '. ' + T[a.tier].name + ' army (' + (a.tier + 1) + ' of ' + T.length + ').';
  };
  // a piece in the player's own board set (ChessSet.src: picture sets), else the app's drawn shape
  const piece = (t, x, y, sq) => { const C = root.ChessSet, src = C && C.src ? C.src(t, true) : null;
    return src ? '<image href="' + src + '" x="' + x + '" y="' + y + '" width="' + sq + '" height="' + sq + '"/>' : '<svg x="' + x + '" y="' + y + '" width="' + sq + '" height="' + sq + '" viewBox="0 0 45 45">' + (C && C.SV ? C.SV[t] : '') + '</svg>'; };
  let uid = 0;
  const stairs = (p, o) => {
    o = o || {}; const small = !!o.small, a = army(p), sq = 45, W = sq * 8, T = TIERS(), id = 'ja' + (++uid), t = T[a.tier] || {};
    const prev = army(Object.assign({}, p, { total: ((p && p.total) | 0) - 1 })), fresh = (o.hop || (p && p.landing)) && (p.total | 0) > 0 && (prev.k !== a.k || prev.placed !== a.placed);   // the last step finished a piece
    let h = '<svg viewBox="0 0 ' + W + ' ' + sq * 2 + '" role="img" aria-label="Your army: ' + a.placed + ' of 16 pieces. ' + armyLine(p) + '">';
    if (t.crack) h += '<defs><mask id="' + id + 'k" maskContentUnits="objectBoundingBox"><g transform="scale(' + (1 / 45).toFixed(5) + ')">' + root.ChessSet.crackMask(a.tier) + '</g></mask></defs>';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) h += '<rect class="ja-' + ((r + c) % 2 ? 'd' : 'l') + '" x="' + c * sq + '" y="' + r * sq + '" width="' + sq + '" height="' + sq + '"/>';
    ORDER.forEach((q, i) => {
      const x = (q[1] % 8) * sq, y = (q[1] < 8 ? 0 : 1) * sq, pc = piece(q[0], x, y, sq);
      if (i < a.placed) { const nw = fresh && i === a.placed - 1 ? ' ja-new' : '';   // just finished: it arcs onto its square (motion.css)
        h += '<g class="ja-pc pst-' + a.tier + nw + '"' + (t.crack ? ' mask="url(#' + id + 'k)"' : '') + '>' + pc + '</g>'; return; }
      if (i > a.placed) { h += '<g class="ja-later">' + pc + '</g>'; return; }   // pieces still to come: faint, so the empty slots pull you on
      const lv = Math.round(sq * (1 - a.frac) * 10) / 10;   // the gold's surface, from the bottom up
      h += '<g class="ja-next' + (o.hop ? ' jp-hop' : '') + '"><rect class="ja-ring" x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + (sq - 4) + '" height="' + (sq - 4) + '" rx="4"/><g class="ja-ghost">' + pc + '</g>';
      if (a.frac > 0) {   // liquid: a wavy surface (two squares wide, it slides one wave along, motion.css ja-wave); the piece's own shading stays, tinted by the look's gradient (--ja-c1..3: gold in Fianchetto, the logo's fire in Dragon)
        const L = y + lv, wave = d => 'M' + (x - sq) + ' ' + (L + d) + Array.from({ length: 8 }, (_, k) => ' q5.625 ' + (k % 2 ? 1.6 : -1.6) + ' 11.25 0').join('');
        h += '<linearGradient id="' + id + 'g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" class="ja-c1"/><stop offset=".55" class="ja-c2"/><stop offset="1" class="ja-c3"/></linearGradient><mask id="' + id + 'm" style="mask-type:alpha">' + pc + '</mask>' +
          '<clipPath id="' + id + 'f"><path class="ja-wave" d="' + wave(0) + ' V' + (y + sq) + ' H' + (x - sq) + 'Z"/></clipPath><clipPath id="' + id + 's"><path class="ja-wave" d="' + wave(-1.3) + ' v2.6' + Array.from({ length: 8 }, (_, k) => ' q-5.625 ' + (k % 2 ? -1.6 : 1.6) + ' -11.25 0').join('') + 'Z"/></clipPath>' +
          '<g class="ja-fill" clip-path="url(#' + id + 'f)"><g class="ja-shade">' + pc + '</g><rect class="ja-tint" x="' + x + '" y="' + y + '" width="' + sq + '" height="' + sq + '" fill="url(#' + id + 'g)" mask="url(#' + id + 'm)"/></g><g class="ja-surf" clip-path="url(#' + id + 's)">' + pc + '</g>';
      }
      h += '</g>';
    });
    return '<div class="jp ja ja-t' + a.tier + (small ? ' small' : '') + '">' + h + '</svg></div>';
  };

  /* ----- the card a landing shows on hover, focus or tap: that milestone, then the progress toward the next few ----- */
  const msCard = (p, key) => {
    const ms = p.milestones || [], ahead = typeof S.milestonesAhead === 'function' ? S.milestonesAhead(p, 3) : [], n = +String(key).slice(1);
    if (key[0] === 'p') { const m = ms[n]; return m ? '<b>' + esc(m.title) + '</b><div class="small mute">Reached' + (m.at ? ' ' + new Date(m.at).toLocaleDateString() : '') + '</div>' + (m.detail ? '<div class="small">' + esc(m.detail) + '</div>' : '') : ''; }
    const m = ahead[n]; if (!m) return '';
    const nm = typeof S.milestone === 'function' ? S.milestone(p) : null, fr = (x, i) => x.frac != null ? clamp01(x.frac) : !i && nm && nm.frac != null ? clamp01(nm.frac) : null;
    return '<b>' + esc(m.title) + '</b>' + (m.detail ? '<div class="small">' + esc(m.detail) + '</div>' : '') + (m.how ? '<div class="small mute">' + esc(m.how) + '</div>' : '') +
      '<div class="stc2-k jp-ch">Progress</div>' + ahead.map((x, i) => { const v = fr(x, i); return '<div class="jp-crow' + (i === n ? ' on' : '') + '"><span>' + esc(x.title) + '</span>' + (v != null ? '<b>' + pct(v) + '%</b>' : '') + '</div>' + (v != null ? '<div class="stc2-bar"><i style="width:' + pct(v) + '%"></i></div>' : ''); }).join('');
  };
  const wireCard = (host, getP) => {   // one card per picture, placed under the landing; closes on leaving, Esc, or a tap elsewhere
    const hide = () => { const c = host.querySelector('.jp-card'); if (c) c.hidden = true; };
    const show = g => {
      const jp = g.closest('.jp'); if (!jp) return; let c = jp.querySelector('.jp-card'); if (!c) { c = D.createElement('div'); c.className = 'jp-card'; c.setAttribute('role', 'status'); jp.appendChild(c); }
      const html = msCard(getP(), g.dataset.ms); if (!html) return hide(); c.innerHTML = html; c.hidden = false;
      const r = g.getBoundingClientRect(), R = jp.getBoundingClientRect(), w = Math.min(260, R.width - 8);
      c.style.width = w + 'px'; c.style.left = Math.max(4, Math.min(R.width - w - 4, r.left - R.left + r.width / 2 - w / 2)) + 'px'; c.style.top = (r.bottom - R.top + 6) + 'px';
    };
    const ms = e => e.target && e.target.closest ? e.target.closest('.jp-ms') : null;
    host.addEventListener('mouseover', e => { const g = ms(e); if (g) show(g); else if (!(e.target.closest && e.target.closest('.jp-card'))) hide(); });
    host.addEventListener('mouseleave', hide); host.addEventListener('focusin', e => { const g = ms(e); if (g) show(g); });
    host.addEventListener('focusout', e => { if (ms(e)) hide(); });
    host.addEventListener('click', e => { const g = ms(e); if (g) show(g); else if (!(e.target.closest && e.target.closest('.jp-card'))) hide(); });
    host.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); else if ((e.key === 'Enter' || e.key === ' ') && ms(e)) { e.preventDefault(); show(ms(e)); } });
  };

  /* ----- css (theme variables only) ----- */
  const css = '.stc2{max-width:500px;margin:0 auto;color:var(--text)}.stc2 *{box-sizing:border-box}.stc2-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px}.stc2-head h3{margin:0;font-size:18px}' +
    '.stc2-chip{border:1px solid var(--line);border-radius:999px;padding:2px 10px;font-size:12px;color:var(--mute);background:var(--panel)}.stc2-chip.ok{color:var(--ok);border-color:var(--ok)}.stc2-pips{display:inline-flex;gap:4px;vertical-align:middle}' +
    '.stc2-pip{width:11px;height:11px;border-radius:50%;border:2px solid var(--acc);display:inline-block}.stc2-pip.on{background:var(--acc)}' +
    '.jp{margin:6px 0 4px;position:relative}.jp-ms{cursor:pointer;outline:none}.jp-ms:hover .ja-ring,.jp-ms:focus .ja-ring,.jp-ms.ja-pc:hover .ps,.jp-ms.ja-pc:focus .ps{stroke:var(--acc2);stroke-width:2}.jp-card{position:absolute;z-index:5;background:var(--panel);border:1px solid var(--acc);border-radius:10px;padding:10px 12px;box-shadow:0 6px 20px rgba(0,0,0,.35);font-size:14px;line-height:1.35}.jp-card[hidden]{display:none}.jp-card .small{margin-top:4px}.jp-ch{margin-top:10px}.jp-crow{display:flex;justify-content:space-between;gap:8px;margin-top:6px;font-size:13px;color:var(--mute)}.jp-crow.on{color:var(--text)}.jp-crow b{color:var(--acc)}' +
    '.jp svg{display:block;width:100%;height:auto}.jp.small{min-width:110px;margin:0}.jp .jp-trk{fill:var(--line)}.jp .jp-bar{fill:var(--jpg,var(--acc))}' +
    '.ja-l{fill:color-mix(in srgb,var(--panel) 45%,white)}.ja-d{fill:color-mix(in srgb,var(--panel2) 75%,var(--text))}.ja svg svg{overflow:visible}' +
    '.ja-pc .ps{fill:var(--text);stroke:var(--panel);stroke-width:1.1}.ja-pc .pd{fill:var(--panel)}.ja-pc .pl{fill:none;stroke:var(--panel);stroke-width:1.1}' +
    '.ja-later .ps,.ja-later .pd{fill:var(--text);stroke:none;opacity:.13}.ja-later .pl{display:none}.ja-later image{opacity:.18;filter:grayscale(1)}.ja-ring{fill:color-mix(in srgb,var(--jpg,var(--acc)) 14%,transparent);stroke:var(--jpg,var(--acc));stroke-width:3}' +
    '.ja-ghost .ps,.ja-ghost .pd{fill:var(--text);stroke:none;opacity:.24}.ja-ghost .pl{display:none}.ja-ghost image{opacity:.32;filter:grayscale(1)}' +   /* the next piece: an empty mould that fills from the bottom */
    '.ja-fill{isolation:isolate}.ja-shade{filter:grayscale(1) brightness(1.15) contrast(1.1)}.ja-shade .ps{fill:white;stroke:color-mix(in srgb,var(--text) 20%,black);stroke-width:1.1}.ja-shade .pd{fill:black}.ja-shade .pl{fill:none;stroke:black}.ja-tint{mix-blend-mode:multiply}' +
    '.ja-c1{stop-color:var(--ja-c1,var(--jpg,var(--acc)))}.ja-c2{stop-color:var(--ja-c2,var(--jpg,var(--acc)))}.ja-c3{stop-color:var(--ja-c3,var(--jpg,var(--acc)))}.ja-surf image{filter:var(--ja-melt,sepia(1) saturate(3.5) hue-rotate(-8deg) brightness(1.05))}html.mo .ja-wave{animation:ja-wave 2.4s linear infinite}@keyframes ja-wave{to{transform:translateX(22.5px)}}' +
    '.ja-surf{filter:brightness(1.8) drop-shadow(0 0 2px var(--jpg,var(--acc)))}.ja-surf .ps,.ja-surf .pd{fill:var(--jpg,var(--acc));stroke:none}.ja-surf .pl{display:none}' +
    '.ja-next .ja-ring{animation:ja-pulse 1.6s ease-in-out infinite}@keyframes ja-pulse{0%,100%{opacity:.45}50%{opacity:1}}html.mo .ja-surf{animation:ja-boil 1.1s ease-in-out infinite alternate}@keyframes ja-boil{from{opacity:.65}to{opacity:1}}@media(prefers-reduced-motion:reduce){.ja-next .ja-ring{animation:none}}.stc-pull{font-size:14px;font-weight:700;margin:2px 0 4px}' +
    '@keyframes jp-hop{0%{transform:translateY(0)}35%{transform:translateY(-12px)}70%{transform:translateY(0)}85%{transform:translateY(-3px)}100%{transform:translateY(0)}}.jp-hop{animation:jp-hop .7s ease-out}@media(prefers-reduced-motion:reduce){.jp-hop{animation:none}}' +
    '.stc2-land{animation:stc2-pop .5s ease-out}@keyframes stc2-pop{from{transform:scale(.96);opacity:0}to{transform:none;opacity:1}}@media(prefers-reduced-motion:reduce){.stc2-land{animation:none}}' +
    '.stc2-card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:10px 0}.stc2-card.now{border-color:var(--acc)}.stc2-k{font-size:12px;color:var(--mute);text-transform:uppercase;letter-spacing:.05em}' +
    '.stc2-what{font-size:17px;font-weight:600;margin:3px 0}.stc2-why{font-size:13px;color:var(--mute);margin:2px 0 6px}.stc2-bar{height:8px;border-radius:99px;background:var(--panel2);border:1px solid var(--line);overflow:hidden;margin:8px 0 4px}.stc2-bar i{display:block;height:100%;background:var(--acc2)}' +
    '.stc2-btns{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 4px}.stc2-go{background:var(--acc);color:var(--onacc,#0a0c12);border:0;border-radius:10px;padding:12px 22px;font-size:16px;font-weight:700;min-height:46px;cursor:pointer}.stc2-go:hover{filter:brightness(1.1)}' +
    '.stc2-sec{background:transparent;color:var(--mute);border:1px solid var(--line);border-radius:10px;padding:10px 14px;min-height:42px;cursor:pointer}.stc2-sec:hover{color:var(--text);border-color:var(--acc)}' +
    '.stc2-note{font-size:13px;margin:10px 0;padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:var(--panel2)}.stc2-note.bad{border-color:var(--warn)}.stc2-note.good{border-color:var(--ok)}' +
    '.stc2-land{border:2px solid var(--warn);background:var(--panel);border-radius:12px;padding:14px;margin:0 0 10px}.stc2-land h4{margin:0 0 4px;font-size:17px}.stc2-land ul{margin:6px 0;padding-left:18px}.stc2-land li{margin:2px 0}' +
    '.stc2-list{margin:4px 0 0;padding:0;list-style:none;font-size:14px}.stc2-list li{display:flex;gap:8px;padding:3px 0;color:var(--mute)}.stc2-list b{color:var(--text);min-width:2em}' +
    '.stc2-bar2{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin:0 0 8px}.stc2-bar2 .t{flex:1;min-width:140px}' +
    '.stc2-work{margin-top:8px}.stc2 .small{font-size:13px}.stc2 .mute,.stc-tile .mute{color:var(--mute)}' +
    '.stc-chs{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 8px}.stc-ch{flex:1 1 160px;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;font:inherit;min-height:48px;padding:8px 12px;border-radius:10px;cursor:pointer;background:var(--panel2);color:var(--text);border:1px solid color-mix(in srgb,var(--acc) 45%,transparent)}.stc-ch.rec{border:2px solid var(--jpg,var(--acc));padding:7px 11px;position:relative;overflow:hidden;animation:stc-glow 2.4s ease-in-out infinite}' +
    '.stc-ch.rec::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(110deg,transparent 35%,color-mix(in srgb,var(--jpg,var(--acc)) 28%,transparent) 50%,transparent 65%);transform:translateX(-100%);animation:stc-shine 4.8s ease-in-out infinite}' +
    '@keyframes stc-glow{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--jpg,var(--acc)) 0%,transparent)}50%{box-shadow:0 0 0 4px color-mix(in srgb,var(--jpg,var(--acc)) 35%,transparent)}}@keyframes stc-shine{0%,60%{transform:translateX(-100%)}85%,100%{transform:translateX(100%)}}@media(prefers-reduced-motion:reduce){.stc-ch.rec,.stc-ch.rec::after{animation:none}}' +
    '.stc-ch:hover{filter:brightness(1.06)}.stc-ch b{font-size:15px}' +
    '.stc-tl{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 4px}.stc-tl .stc2-sec{padding:6px 12px;min-height:36px}' +
    '.stc-tile{display:flex;gap:12px;align-items:stretch;flex-wrap:wrap;color:var(--text);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:0 0 12px}.stc-tile{flex-direction:column}.stc-tile .art{flex:none;width:100%;max-width:560px}.stc-tile .bd{min-width:0}.stc-tile .bd{flex:1;min-width:190px}.stc-tile .stc2-what{font-size:16px}.stc-tile .stc2-go{padding:10px 18px;min-height:42px}.stc-tile .small{font-size:13px}' +
    '.stc2-ch{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0;background:var(--panel2)}.stc2-ch.rec{border-color:var(--acc)}.stc2-chh{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.stc2-pill{border:1px solid var(--acc);color:var(--acc);border-radius:999px;padding:0 8px;font-size:12px}.stc2-pill.bonus{background:var(--acc);color:var(--onacc,#0a0c12);font-weight:700}' +
    '.stc2-chips{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.stc2-x{background:transparent;border:0;color:var(--mute);font-size:18px;line-height:1;cursor:pointer;min-width:28px;min-height:28px}.stc2-x:hover{color:var(--text)}.stc2-fs{border:0;padding:0;margin:8px 0}.stc2-lb{display:inline-block;margin:2px 12px 2px 0;font-size:14px}.stc2-row{display:flex;gap:8px;align-items:flex-end;margin:6px 0}.stc2 input[type=number],.stc2 input[type=text]{background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:6px;padding:6px 8px}' +
    '.stc-pop{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:9999;width:min(94vw,460px);max-height:70vh;overflow:auto;background:var(--panel);color:var(--text);border:2px solid var(--acc);border-radius:12px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.4)}.stc-pop-h{display:flex;justify-content:space-between;align-items:center}.stc-pop-b{display:flex;flex-direction:column;gap:6px;margin:8px 0}.stc-pop-b .stc2-sec{text-align:left}.stc-pop-b .rec{border-color:var(--acc);color:var(--text)}.stc-pop-b i{font-style:normal;color:var(--acc);font-weight:700;margin-left:6px}' +
    '@media(max-width:520px){.stc2-btns>button{flex:1 1 100%}.stc-tile .art{flex:1 1 100%}.stc-tile .stc2-go{width:100%}}';
  if (D && !D.getElementById('stc2-css')) { const st = D.createElement('style'); st.id = 'stc2-css'; st.textContent = css; D.head.appendChild(st); }

  /* ----- shared: the saved journey, small texts ----- */
  const games = () => BS.list(), MT = () => root.ModeTools, pct = x => Math.round(x * 100);
  const sync = () => {   // the saved journey with its offer pinned and a finished choice counted (always from the store: other listeners may have moved the step)
    let p = S.load(); const g = games(), pr = S.profile(p); p = S.ensure(p, g, pr);
    if (MT()) p = S.check(p, g, pr);
    S.save(p); return p;
  };
  const pips = t => '<span class="stc2-pips">' + Array.from({ length: t.target }, (_, i) => '<i class="stc2-pip' + (i < t.done ? ' on' : '') + '"></i>').join('') + '</span>';
  const todayLine = t => t.met ? 'Today\'s ' + t.target + ' steps are done. Keep going if you like.' : 'Today: ' + t.done + ' of ' + t.target + ' steps.';
  const KIND = { puzzles: 'Puzzles', study: 'Study', bs: 'Board Sense', play: 'Play', read: 'Read', lesson: 'Start here', basics: 'Board basics' };
  const reason = ch => ch.rec ? ch.recWhy : ch.why;
  const progress = ch => ch.have + ' of ' + ch.need + (ch.kind === 'bs' ? ' rounds' : ' done');
  const bonusLine = b => b && b.xp > 0 ? 'Bonus: +' + b.xp + ' XP (x' + (Math.round(b.mult * 10) / 10).toFixed(1) + ').' : '';
  const doOpen = (ctx, ch) => { const M = MT(); if (M && ch.tool) M.open(ch.tool, ctx && ctx.show ? ctx : null, ch); };   // puzzles, bots, books, courses... open their own tab (ModeTools falls back to ChessUI.show)

  /* ----- the "Step done" popup: shown once after a step is completed anywhere in the app. The decision is a pure function. ----- */
  // seen = the step last looked at; special = inside a World theme (not the way to play there); viewing = Your journey is on screen (it shows the news itself); count = choices to offer
  const popupFor = o => !!(o && o.seen != null && o.step > o.seen && !o.special && !o.viewing && o.count > 0);
  const track = { seen: null, viewing: 0, el: null, un: null };
  const closePop = () => { if (track.un && D) { D.removeEventListener('keydown', track.un); track.un = null; } if (track.el && track.el.parentNode) track.el.parentNode.removeChild(track.el); track.el = null; };
  const special = () => { try { const m = root.ChessMode && root.ChessMode.cur && root.ChessMode.cur(); return !!(m && m.special); } catch (e) { return false; } };
  const startFrom = key => {   // from the popup: Board Sense and Start here lessons play inside Your journey, everything else opens its own tab
    const p = sync(), ch = S.choices(p, games(), S.profile(p)).find(x => x.key === key); if (!ch) return; S.save(S.choose(p, key)); track.seen = p.step;
    const UI = root.ChessUI;
    if (ch.kind === 'bs' || ch.tool === 'learn') { S.pending = key; if (UI && UI.show) UI.show('ways'); } else doOpen(null, Object.assign({ now: 1 }, ch));   // now: straight onto a board, no menu
  };
  const popup = p => {
    closePop(); if (!D || !D.body) return; const st = S.status(p, games(), S.profile(p)); if (!st) return;
    const el = D.createElement('div'); el.id = 'stc-pop'; el.className = 'stc-pop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Step done'); el.setAttribute('aria-live', 'polite');
    const bl = bonusLine(p.last && p.last.bonus);
    el.innerHTML = '<div class="stc-pop-h"><b>Step done' + (p.last && p.last.text ? ': ' + esc(p.last.text) : '') + (p.last && p.last.avg != null ? ' (' + pct(p.last.avg) + '%)' : '') + '</b><button class="stc2-x" data-pop="close" aria-label="Close">&times;</button></div>' + (bl ? '<div class="small">' + esc(bl) + '</div>' : '') +
      '<div class="small mute">Choose your next one:</div><div class="stc-pop-b">' + st.choices.map(ch => '<button class="stc2-sec' + (ch.rec ? ' rec' : '') + '" data-pop="' + esc(ch.key) + '">' + esc(ch.text) + (ch.rec ? ' <i>' + esc(ch.label) + '</i>' : '') + '</button>').join('') + '</div><button class="stc2-sec" data-pop="close">Later</button>';
    el.onclick = e => { const b = e.target.closest('[data-pop]'); if (!b) return; const k = b.dataset.pop; closePop(); if (k !== 'close') startFrom(k); };
    D.body.appendChild(el); track.el = el; track.un = e => { if (e.key === 'Escape') closePop(); }; D.addEventListener('keydown', track.un);
  };
  const watch = () => {   // the one global listener (installed below): any tool use may complete the step
    try {
      const was = track.seen, p = sync(); track.seen = p.step; if (was == null) return;
      const st = popupFor({ seen: was, step: p.step, special: special(), viewing: track.viewing, count: 1 }); if (st) popup(p);
    } catch (e) { console.error(e); }
  };
  const install = () => {
    if (!D || !D.body || root.__stcPopup) return !!root.__stcPopup;
    const M = MT(); if (!M || !M.onUse) return false;
    root.__stcPopup = 1; try { track.seen = S.load().step; } catch (e) { }
    M.onUse(watch); return true;
  };
  if (D && !install() && root.addEventListener) root.addEventListener('load', install, { once: true });

  /* ----- the Home tile ----- */
  const coachLine = rec => rec && rec.text ? 'I would start with: ' + String(rec.text).replace(/\.+$/, '') + '. Any pick finishes the step.' : 'Pick one. Any of them finishes the step.';   // Coach Fianchetto's line
  const tile = (host, ctx) => {
    if ((ctx && ctx.full) || host.id === 'wstc' || (host.closest && host.closest('.wpw'))) return full(host, ctx);   // the shell calls tile() on Home and on Ways to play; Ways to play gets the whole journey
    let dead = false, full_ = null;
    const coachBit = rec => { const SI = window.StartInstructor; return (SI && SI.coachAvatar ? SI.coachAvatar(undefined, 22) + ' ' : '') + esc(coachLine(rec)); };
    const addFoot = () => { const f = ctx && ctx.foot, bd = f && host.querySelector('.stc-tile .bd'); if (bd) bd.appendChild(f); };   // ctx.foot: one node the caller keeps (Home's Daily run), put back inside the card after every draw
    const draw = () => {
      if (dead || full_) return; const p = sync(), g = games(), st = S.status(p, g, S.profile(p));
      if (!st) { host.innerHTML = '<div class="stc-tile"><div class="bd"><div class="stc2-what">Your journey</div><div class="small mute">No training games loaded yet.</div></div></div>'; addFoot(); return; }
      // the choices are the buttons (Leif, Nov 8): all gray; the recommended one has a gold outline, the others a faint one
      const chBtn = ch => '<button class="stc-ch' + (ch.rec ? ' rec' : '') + '" data-stc="pick" data-key="' + esc(ch.key) + '"><span class="stc2-k">' + esc(KIND[ch.kind] || ch.kind) + (ch.rec ? ' · ' + esc(ch.label) : '') + '</span><b>' + esc(ch.text) + '</b>' +
        (ch.have ? '<span class="small">' + progress(ch) + '</span>' : '') + '</button>';
      host.innerHTML = '<div class="stc-tile"><div class="art">' + stairs(p, { small: true }) + '</div><div class="bd"><div class="stc2-k">Your journey</div>' +
        (p.landing ? '<div class="stc2-note good"><b>Milestone ' + p.landing.k + ' reached: ' + esc(p.landing.badge) + '.</b> Your recap is waiting.</div>' : '') +
        '<div class="stc-pull">' + armyLine(p) + '</div><div class="small mute">' + coachBit(st.rec) + '</div><div class="stc-chs">' + st.choices.map(chBtn).join('') + '</div>' +
        '<div class="stc-tl"><span class="small mute">Today ' + pips(st.today) + '</span><button class="stc2-sec" data-stc="go">' + (p.landing ? 'See milestone' : 'Your journey') + '</button></div>' +
        '</div></div>';
      addFoot();
    };
    host.onclick = e => {
      const pk = e.target.closest('[data-stc=pick]'); if (pk) return startFrom(pk.dataset.key);
      if (!e.target.closest('[data-stc=go]')) return;
      if (ctx && typeof ctx.openStaircase === 'function') return ctx.openStaircase();
      if (ctx && typeof ctx.show === 'function') return ctx.show('ways');
      host.onclick = null; dead = true; full_ = full(host, ctx);   // nowhere to go: the tile grows into the full view
    };
    const un = MT() && MT().onUse ? MT().onUse(draw) : null;
    draw();
    return () => { dead = true; host.onclick = null; if (un) un(); if (typeof full_ === 'function') full_(); };
  };

  /* ----- the full view ----- */
  const full = (host, ctx) => {
    const g = games(); let p = sync(), stopPlay = null, stopTool = null, working = null, shown = p.step, dead = false, coach = [], msg = '';
    track.viewing++; track.seen = p.step;
    host.innerHTML = '<div class="stc2"><div class="stc2-main"></div><div class="stc2-work" hidden></div></div>';
    const main = host.querySelector('.stc2-main'), work = host.querySelector('.stc2-work');
    if (main && main.addEventListener) wireCard(main, () => p);
    const prof = () => S.profile(p), commit = q => { p = q; S.save(p); track.seen = p.step; };
    const goalsHtml = () => {
      const gs = p.goals || [], c = BS.config.staircase, env = Object.assign(S.env(p), { coach }), sug = S.suggestGoals(p, prof(), env, 3), has = id => gs.some(x => x.id === id);
      return '<div class="stc2-card"><div class="stc2-k">Your goals</div><div class="small mute">Goals steer which choices appear and which one is recommended. Change them any time.</div>' +
        (gs.length ? '<div class="stc2-chips">' + gs.map((x, i) => '<span class="stc2-chip">' + esc(S.goalName(x)) + ' <button class="stc2-x" data-stc="gdel" data-i="' + i + '" aria-label="Remove goal: ' + esc(S.goalName(x)) + '">&times;</button></span>').join('') + '</div>' : '') +
        (sug.length ? '<div class="stc2-k" style="margin-top:8px">Recommended goals</div><ul class="stc2-list">' + sug.map(s => '<li><span><b>' + esc(s.name) + '</b> ' + esc(s.why) + '</span> <button class="stc2-sec" data-stc="gadd" data-id="' + esc(s.id) + '">Add</button></li>').join('') + '</ul>' : '') +
        '<fieldset class="stc2-fs"><legend class="small mute">Pick any</legend>' + c.goals.map(x => '<label class="stc2-lb"><input type="checkbox" data-goal="' + esc(x.id) + '"' + (has(x.id) ? ' checked' : '') + '> ' + esc(x.name) + '</label>').join('') + '</fieldset>' +
        '<div class="stc2-row"><label class="small">Reach a rating <input type="number" id="stc-gr" min="' + c.ratingMin + '" max="' + c.ratingMax + '" step="50" inputmode="numeric" style="width:90px"></label><button class="stc2-sec" data-stc="grate">Add</button></div>' +
        '<div class="stc2-row"><label class="small" style="flex:1">My own goal <input type="text" id="stc-gt" maxlength="' + c.textMax + '" style="width:100%"></label><button class="stc2-sec" data-stc="gtext">Add</button></div>' +
        (msg ? '<div class="stc2-note bad" role="status">' + esc(msg) + '</div>' : '') + '</div>';
    };
    /* start again (H4): the whole journey is saved as a snapshot before a reset, and before a restore; confirmed in the page, not in a browser box. Logic: home-journey.js */
    const HJ = root.HomeJourney, snapsGet = () => { try { const v = root.ChessApp.store.get('staircase-snaps', []); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
    let ask = null;   // null | 'reset' | a snapshot number to restore
    const resetHtml = () => {
      if (!HJ) return ''; const sn = snapsGet(), when = s => new Date(s.at).toLocaleDateString(), steps = s => (s.p && s.p.total | 0);
      const sure = ask === 'reset' ? '<div class="stc2-note bad" role="alert"><b>Start the journey again?</b> Your journey so far is saved as a snapshot first and you can restore it any time. Your skills, XP and games are not touched.<div class="stc2-btns"><button class="stc2-sec" data-stc="rstyes">Save snapshot and reset</button><button class="stc2-sec" data-stc="rstno">Cancel</button></div></div>'
        : '<button class="stc2-sec" data-stc="rst">Reset journey</button>';
      return '<div class="stc2-card"><div class="stc2-k">Start again</div><div class="small mute">Go back to step 0 and climb a new army. Nothing is lost: the old journey stays as a snapshot.</div>' + sure +
        (sn.length ? '<div class="stc2-k" style="margin-top:10px">Snapshots</div><ul class="stc2-list">' + sn.map((s, i) => '<li><span><b>' + steps(s) + '</b> steps, saved ' + esc(when(s)) + '</span>' +
          (ask === i ? ' <button class="stc2-sec" data-stc="rsryes" data-i="' + i + '">Restore (saves the current one)</button> <button class="stc2-sec" data-stc="rstno">Cancel</button>' : ' <button class="stc2-sec" data-stc="rsr" data-i="' + i + '">Restore</button>') + '</li>').join('') + '</ul>' : '') + '</div>';
    };
    const swap = r => { try { root.ChessApp.store.set('staircase-snaps', r.snaps); } catch (e) { return; } commit(S.ensure(r.p, g, prof())); ask = null; draw(); };   // snapshots are saved first: if that fails nothing changes
    const barHtml = () => {
      if (p.step > shown) return '<div class="stc2-bar2"><div class="t"><b>Step done.</b> Back to your journey when you are ready.</div><button class="stc2-go" data-stc="back">Back to your journey</button></div>';
      const st = S.status(p, g, prof()), ch = st && (st.choices.find(x => x.key === working) || st.rec); if (!ch) return '';
      return '<div class="stc2-bar2"><div class="t"><b>Your choice</b> · ' + esc(ch.text) + '<div class="stc2-bar"><i style="width:' + pct(ch.frac) + '%"></i></div><div class="small mute">' + progress(ch) + '</div></div><button class="stc2-sec" data-stc="back">Back to your journey</button></div>';
    };
    const landingHtml = (L, p) => { const m = L.milestone || {}, nx = S.milestone ? S.milestone(p) : null;
      return '<div class="stc2-land"><h4>Milestone reached: ' + esc(m.title || L.badge) + '</h4>' + (m.detail ? '<div class="small mute">' + esc(m.detail) + '</div>' : '') +
        (L.rise.length ? '<div style="margin-top:6px">Skills that rose since the last milestone:</div><ul>' + L.rise.map(r => '<li><b>' + esc(r.name) + '</b> ' + r.from + ' → ' + r.to + '</li>').join('') + '</ul>' : '') +
        (L.unlocks.length ? '<div style="margin-top:6px"><b>New next:</b> ' + esc(L.unlocks.join(', ')) + '.</div>' : '') +
        (nx ? '<div style="margin-top:6px">Next milestone: <b>' + esc(nx.title) + '</b></div>' : '') + '<div class="stc2-btns"><button class="stc2-go" data-stc="land">Keep going</button></div></div>'; };
    const choiceHtml = ch => '<div class="stc2-ch' + (ch.rec ? ' rec' : '') + '"><div class="stc2-chh"><span class="stc2-k">' + esc(KIND[ch.kind] || ch.kind) + '</span>' + (ch.rec ? '<span class="stc2-pill">Recommended</span><span class="stc2-pill bonus">' + esc(ch.label) + '</span>' : '') + '</div>' +
      '<div class="stc2-what">' + esc(ch.text) + '</div>' + (reason(ch) ? '<div class="stc2-why">' + esc(reason(ch)) + '</div>' : '') +
      (ch.have ? '<div class="stc2-bar"><i style="width:' + pct(ch.frac) + '%"></i></div><div class="small mute">' + progress(ch) + '</div>' : '') +
      '<div class="stc2-btns"><button class="' + (ch.rec ? 'stc2-go' : 'stc2-sec') + '" data-stc="go" data-key="' + esc(ch.key) + '">' + (ch.have ? 'Continue' : 'Start') + '</button></div></div>';
    const draw = () => {
      if (dead) return;
      const keep = ['stc-gr', 'stc-gt'].map(id => { const e = main.querySelector('#' + id); return e ? e.value : ''; });
      if (working) { main.innerHTML = barHtml(); return; }
      const st = S.status(p, g, prof());
      if (!st) { main.innerHTML = '<p class="mute">No training games loaded.</p>'; return; }
      const t = st.today, last = p.last && p.last.passed && p.last.step === p.step - 1 ? p.last : null, need = pct(BS.config.staircase.pass);
      let h = '<div class="stc2-head"><h3>Your journey</h3><span class="stc2-chip' + (t.met ? ' ok' : '') + '">Today ' + pips(t) + '</span></div>';
      if (p.landing) h += landingHtml(p.landing, p);
      h += stairs(p, { hop: !!(last && !p.landing) }) + '<div class="stc-pull">' + armyLine(p) + '</div>';
      if (last && !p.landing) h += '<div class="stc2-note good"><b>Step done' + (last.avg < 1 ? ' (average ' + pct(last.avg) + '%)' : '') + '.</b> ' + esc(bonusLine(last.bonus)) + ' ' + (last.dayMet ? 'That is your ' + t.target + ' steps for today. Keep going if you like.' : 'Choose your next one.') + '</div>';
      if (st.failed && st.choices.some(x => x.kind === 'bs')) h += '<div class="stc2-note bad"><b>Not quite: average ' + pct(p.last.avg) + ', you need ' + need + '%.</b> Try again, or pick another choice. No hurry.</div>';
      h += '<div class="stc2-card now"><div class="stc2-k">Choose one</div><div class="small mute">Any one of these finishes the step.' + (st.streak ? ' Recommended picks in a row: ' + st.streak + '.' : '') + '</div>' + st.choices.map(choiceHtml).join('') + (t.met ? '<div class="small mute">' + todayLine(t) + '</div>' : '') + '</div>';
      h += goalsHtml();
      h += resetHtml();
      if (p.landings && p.landings.length) h += '<div class="small mute">Milestones reached: ' + p.landings.slice(-6).map(l => esc(l.badge)).join(', ') + '. Days with all ' + t.target + ' steps: ' + (p.days | 0) + '.</div>';
      main.innerHTML = h;
      ['stc-gr', 'stc-gt'].forEach((id, i) => { const e = main.querySelector('#' + id); if (e && keep[i]) e.value = keep[i]; });
    };
    const endWork = () => {
      if (stopPlay) { try { stopPlay(); } catch (e) { } stopPlay = null; }
      if (stopTool) { try { stopTool(); } catch (e) { } stopTool = null; }
      working = null; work.innerHTML = ''; work.hidden = true; shown = p.step; draw();
    };
    const begin = kind => { working = kind; shown = p.step; work.hidden = false; work.innerHTML = ''; draw(); };
    const startBS = ch => {
      begin(ch.key);
      stopPlay = BS.play(ch.gameId, work, { maxRounds: ch.rounds - p.scores.length, pick: id => BS.next(id, { level: ch.level, seed: Math.floor(Math.random() * 1e9) }), onExit: () => { stopPlay = null; if (working) endWork(); } });
    };
    const startLesson = ch => { begin(ch.key); const r = MT() && MT().mount(ch, work, () => { endWork(); onUse(); }); if (r) { stopTool = r; return; } endWork(); };
    const go = key => {
      const ch = S.choices(p, g, prof()).find(x => x.key === key); if (!ch) return; commit(S.choose(p, key));
      if (ch.kind === 'bs') startBS(ch); else if (ch.tool === 'learn') startLesson(ch); else doOpen(ctx, ch);   // the rest open their own tab; the step counts when it is done
    };
    const onRound = d => {   // a Board Sense round played inside this step
      if (!d || !stopPlay) return; p = sync(); const ch = S.choices(p, g, prof()).find(x => x.kind === 'bs'); if (!ch || d.gameId !== ch.gameId) return;
      commit(S.add(p, d.score == null ? (d.correct ? 1 : 0) : d.score, g, prof())); if (working) draw();
    };
    const onUse = () => { if (dead) return; p = sync(); track.seen = p.step; draw(); };
    const setGoals = list => { msg = ''; commit(S.ensure(S.setGoals(p, list), g, prof())); draw(); };
    main.onclick = e => {
      const b = e.target.closest('[data-stc]'); if (!b) return; const a = b.dataset.stc, gs = p.goals || [];
      if (a === 'rst') { ask = 'reset'; draw(); } else if (a === 'rsr') { ask = +b.dataset.i; draw(); } else if (a === 'rstno') { ask = null; draw(); }
      else if (a === 'rstyes') swap(HJ.reset(p, snapsGet(), Date.now(), S.fresh())); else if (a === 'rsryes') { const r = HJ.restore(p, snapsGet(), +b.dataset.i, Date.now()); if (r) swap(r); }
      else if (a === 'go') go(b.dataset.key); else if (a === 'back') endWork(); else if (a === 'land') { commit(S.dismiss(p)); draw(); }
      else if (a === 'gdel') setGoals(gs.filter((_, i) => i !== +b.dataset.i)); else if (a === 'gadd') setGoals(gs.concat([{ id: b.dataset.id }]));
      else if (a === 'grate') {
        const v = Math.round(+(main.querySelector('#stc-gr') || {}).value), c = BS.config.staircase, now = S.env(p).playRating;
        if (!(v >= c.ratingMin && v <= c.ratingMax)) { msg = 'Enter a rating from ' + c.ratingMin + ' to ' + c.ratingMax + '.'; draw(); }
        else if (now && v <= now) { msg = 'Your play rating is already ' + now + '. Pick a higher number.'; draw(); }
        else { main.querySelector('#stc-gr').value = ''; setGoals(gs.concat([{ id: 'rating', value: v }])); }
      } else if (a === 'gtext') { const t = (main.querySelector('#stc-gt') || {}).value; if (String(t || '').trim()) { main.querySelector('#stc-gt').value = ''; setGoals(gs.concat([{ id: 'text', text: t }])); } }
    };
    main.onchange = e => { const c = e.target.closest('[data-goal]'); if (!c) return; const id = c.dataset.goal, gs = p.goals || []; setGoals(c.checked ? gs.concat([{ id }]) : gs.filter(x => x.id !== id)); };
    const bus = root.ChessApp && root.ChessApp.bus, unRound = bus && bus.on ? bus.on('bs:roundEnd', onRound) : null, unUse = MT() && MT().onUse ? MT().onUse(onUse) : null;
    draw();
    try { if (root.AICoach && root.AICoach.gather) root.AICoach.gather().then(d => { if (dead) return; coach = root.AICoach.suggest(d) || []; if (!working) draw(); }).catch(() => { }); } catch (e) { }   // the Training plan's data, when it is there
    if (S.pending) { const k = S.pending; S.pending = false; if (!p.landing) go(typeof k === 'string' ? k : ((S.status(p, g, prof()) || {}).rec || {}).key); }
    return () => { dead = true; track.viewing = Math.max(0, track.viewing - 1); if (stopPlay) { try { stopPlay(); } catch (e) { } stopPlay = null; } if (stopTool) { try { stopTool(); } catch (e) { } stopTool = null; } if (typeof unRound === 'function') unRound(); if (unUse) unUse(); main.onclick = null; main.onchange = null; };
  };

  S.tile = tile; S.full = full; S.ui = { coachLine, stairs, army, armyLine, msCard, css, popupFor, popup, closePop, startFrom };
})(typeof window !== 'undefined' ? window : globalThis);
