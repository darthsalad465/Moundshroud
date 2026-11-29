// Board Sense P6: motif mastery tier per tactic theme, from bs:roundEnd knobs.theme. Learning, Solid (solidRate over the last window non-curveball attempts),
// Automatic (Solid + BoardSense.auto.isAuto, the B5 fast-median rule), Unshakeable (Automatic + cbRate over the last cbWindow curveballs, hit 'best').
// Up: at once (one bus event bs:motifTierUp { theme, tier, from }). Down: one tier after dropAfter wrong attempts in a row. Store bs-motif. Self-check: tools/motif-test.js.
// window.BSMotif = BoardSense.motif: tier(theme) -> name|null (null = unseen), tiers() -> { theme: name }, counts() -> { Learning, Solid, Automatic, Unshakeable, unseen }, open() = Motif Collection.
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  BS.addConfig('motif', { solidRate: 0.85, window: 20, cbRate: 0.8, cbWindow: 10, dropAfter: 20,
    themes: ['Mate in 1', 'Mate in 2', 'Mate in 3', 'Mate in 4', 'Back-rank mate', 'Smothered mate', 'Arabian mate', 'Hook mate', 'Double check', 'Fork', 'Pin', 'Skewer', 'X-ray', 'Discovered attack', 'Hanging piece', 'Trapped piece', 'Capturing the defender', 'Deflection', 'Attraction', 'Clearance', 'Interference', 'Intermezzo', 'Quiet move', 'Defensive move', 'Sacrifice', 'Exposed king', 'Advanced pawn', 'Promotion', 'Zugzwang', 'Endgame'] });
  const TIERS = ['Learning', 'Solid', 'Automatic', 'Unshakeable'], KEY = 'bs-motif', C = () => BS.config.motif; let st = null;
  const A = () => root.ChessApp, load = () => { if (!st) { try { st = A() && A().store && A().store.get(KEY, null); } catch (e) { } if (!st || typeof st !== 'object') st = {}; } return st; };
  const save = () => { try { A() && A().store && A().store.set(KEY, st); } catch (e) { } };
  const rate = a => a.reduce((s, x) => s + x, 0) / a.length;
  const target = (theme, t) => { const K = C(); if (t.r.length < K.window || rate(t.r) < K.solidRate) return 0; if (!(BS.auto && BS.auto.isAuto(theme))) return 1; return t.cb.length >= K.cbWindow && rate(t.cb) >= K.cbRate ? 3 : 2; };
  const track = (theme, ok, curveball) => {
    const K = C(), t = load()[theme] || (st[theme] = { r: [], cb: [], tier: 0, bad: 0 }), a = curveball ? t.cb : t.r, n = curveball ? K.cbWindow : K.window;
    a.push(ok ? 1 : 0); if (a.length > n) a.shift();
    if (!curveball) t.bad = ok ? 0 : t.bad + 1;
    const g = target(theme, t), from = t.tier;
    if (g > t.tier) t.tier = g; else if (t.bad >= K.dropAfter && g < t.tier) { t.tier--; t.bad = 0; }
    save();
    if (t.tier > from) { try { A() && A().bus && A().bus.emit('bs:motifTierUp', { theme, tier: TIERS[t.tier], from: TIERS[from] }); } catch (e) { } }
  };
  const onRound = e => { const k = e && e.knobs; if (k && k.theme) track(k.theme, k.curveball ? k.hit === 'best' : !!e.correct, !!k.curveball); };
  try { const bus = A() && A().bus; if (bus && bus.on) bus.on('bs:roundEnd', onRound); else if (root.addEventListener) root.addEventListener('load', () => { try { A().bus.on('bs:roundEnd', onRound); } catch (e) { } }); } catch (e) { }
  const tier = theme => load()[theme] ? TIERS[st[theme].tier] : null;
  const tiers = () => { const o = {}; Object.keys(load()).forEach(t => { o[t] = TIERS[st[t].tier]; }); return o; };
  const counts = () => { const o = { Learning: 0, Solid: 0, Automatic: 0, Unshakeable: 0 }, s = load(); Object.keys(s).forEach(t => o[TIERS[s[t].tier]]++); o.unseen = C().themes.filter(t => !s[t]).length; return o; };
  // Motif Collection: a card per theme, unseen ones face down. A plain overlay so it needs nothing from the screen that opens it.
  const open = () => {
    const d = root.document; if (!d) return; const esc = BS.kit ? BS.kit.esc : x => String(x), s = load(), all = C().themes.concat(Object.keys(s).filter(t => !C().themes.includes(t)));
    const c = counts();
    // tier look from tokens (--t): colour, a stronger border and glow per tier, pips (filled = tier reached) and the tier name, so colour is never the only sign
    const css = '#bs-motif .mt{--t:var(--mute);margin:0;padding:10px;text-align:center;border:1px solid var(--line);border-top:4px solid var(--t);transition:box-shadow .25s ease-out,transform .25s ease-out}#bs-motif .mt1{--t:var(--acc);border-color:var(--t);box-shadow:0 0 6px color-mix(in srgb,var(--t) 40%,transparent)}#bs-motif .mt2{--t:var(--ok);border-color:var(--t);box-shadow:0 0 12px color-mix(in srgb,var(--t) 55%,transparent)}#bs-motif .mt3{--t:var(--warn);border:2px solid var(--t);box-shadow:0 0 18px 2px color-mix(in srgb,var(--t) 70%,transparent)}#bs-motif .mtn{color:var(--t);font-weight:700}#bs-motif .pip{display:inline-block;width:10px;height:10px;margin:0 2px;border-radius:50%;border:2px solid var(--t);box-sizing:border-box}#bs-motif .pip.on{background:var(--t)}#bs-motif .mt3 .pip.on{border-radius:2px;transform:rotate(45deg)}@media (prefers-reduced-motion:reduce){#bs-motif .mt{transition:none}}';
    const pips = n => '<div aria-hidden="true" style="margin:4px 0">' + [0, 1, 2, 3].map(i => '<span class="pip' + (i <= n ? ' on' : '') + '"></span>').join('') + '</div>';
    const card = t => { const x = s[t]; if (!x) return '<div class="card" style="margin:0;padding:10px;text-align:center;opacity:.6;border:1px dashed var(--line)"><b>?</b><div class="small mute">Not seen yet</div></div>';
      return '<div class="card mt mt' + x.tier + '"><b>' + esc(t) + '</b><div class="small mtn">' + TIERS[x.tier] + ' (tier ' + (x.tier + 1) + ' of 4)</div>' + pips(x.tier) + '<div class="small mute">' + (x.r.length ? Math.round(rate(x.r) * 100) + '% of last ' + x.r.length : 'curveballs only') + '</div></div>'; };
    const el = d.createElement('div'); el.id = 'bs-motif';
    el.style.cssText = 'position:fixed;inset:0;z-index:1000;background:color-mix(in srgb,var(--bg) 75%,transparent);overflow:auto;padding:24px';
    el.innerHTML = '<style>' + css + '</style><div class="card" style="max-width:820px;margin:0 auto;padding:14px"><div class="row" style="justify-content:space-between;align-items:center"><h2 class="pbh" style="margin:0">Motif Collection</h2><button class="ib" id="bs-motif-x">Close</button></div>'
      + '<div class="small mute" style="margin:6px 0 10px">' + TIERS.map(n => c[n] + ' ' + n).join(' &middot; ') + ' &middot; ' + c.unseen + ' not seen. Solid: ' + Math.round(C().solidRate * 100) + '% of your last ' + C().window + '. Automatic: Solid and fast. Unshakeable: Automatic and ' + Math.round(C().cbRate * 100) + '% of your last ' + C().cbWindow + ' Curveballs.</div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px">' + all.map(card).join('') + '</div></div>';
    const close = () => el.remove(); el.addEventListener('click', e => { if (e.target === el || e.target.id === 'bs-motif-x') close(); });
    d.body.appendChild(el); return el;
  };
  root.BSMotif = BS.motif = { TIERS, tier, tiers, counts, open, track, _reset: () => { st = {}; save(); } };
})(typeof window !== 'undefined' ? window : globalThis);
