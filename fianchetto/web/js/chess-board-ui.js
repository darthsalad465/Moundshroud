// Chess hub > Board settings: a live preview board with every look-and-feel control (size, board theme, pieces, coordinates, highlights, motion, sound).
(() => {
  const CS = window.ChessSet, UI = window.ChessUI, C = Chess; if (!CS || !UI) return;
  /* course and review marks: a letter chip on the square as well as the colour (hint !, good +, bad x), so no state is colour alone */ if (!document.getElementById('mkshape')) { const mk = document.createElement('style'); mk.id = 'mkshape'; mk.textContent = '.acb .chs.hint::before,.acb .chs.good::before,.acb .chs.bad::before{position:absolute;top:1px;left:1px;z-index:3;pointer-events:none;font:700 max(11px,calc(var(--sz)*.28))/1 system-ui,sans-serif;padding:1px 3px;border-radius:3px;background:#fff;color:#000;border:1px solid #000}.acb .chs.hint::before{content:"!"}.acb .chs.good::before{content:"+"}.acb .chs.bad::before{content:"x"}'; document.head.appendChild(mk); }
  const FEN = 'r1bqkb1r/pppp1Bpp/2n2n2/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4';
  const seg = (id, opts, cur) => '<div class="row" id="' + id + '" style="gap:6px;flex-wrap:wrap">' + opts.map(o => '<button class="ib' + (o[0] === cur ? ' on' : '') + '" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
  const slider = (id, label, min, max, step, val, fmt) => '<div class="row" style="gap:4px 10px;margin:6px 0;flex-wrap:wrap"><span style="width:140px;flex:none">' + label + '</span><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" style="flex:1 1 100px;min-width:100px"><b id="' + id + 'v" style="width:70px;text-align:right">' + fmt(val) + '</b></div>';
  const OPEN = ['Looks', 'Board colours', '♞ Pieces'];   // open the first time; after that each card remembers (localStorage chset-open)
  const opened = () => { try { return JSON.parse(localStorage.getItem('chset-open')) || null; } catch (e) { return null; } };
  const card = (t, body, note) => { const o = opened(), on = o ? o.some(x => x === t || x.replace(/^[^\sA-Za-z♞]+\s*/, '') === t) : OPEN.includes(t);
    return '<details class="card sbc" style="margin:0"' + (on ? ' open' : '') + '><summary style="cursor:pointer;font-weight:700">' + t + '</summary>' + (note ? '<div class="small mute" style="margin:2px 0 6px">' + note + '</div>' : '<div style="height:6px"></div>') + body + '</details>'; };
  const lockChip = (n, what) => n ? '<span class="chip" style="color:var(--mute);cursor:default" title="' + what + '">' + n + ' locked</span>' : '';   // locked items: one small chip, not one tile each
  // Piece state: the tiers earned on Your journey (one per full army, staircase-ui.js army()); Original is the same as the set as made, so it is not listed twice
  // Army reward: unlocked by the 4th (Original) full army; before that, a Preview button shows it until the page reloads
  const reward = c => { const J = window.Staircase, a = J && J.ui && J.load ? J.ui.army(J.load()) : null, has = a && a.unlocked >= 4;
    return lab('Army reward') + (has ? '<label class="chk"><input type="checkbox" id="srw"' + (c.reward ? ' checked' : '') + '> Special board and capture effect</label>' : '<div class="small mute">Fill the Original army (the 4th) on Your journey to unlock a special board and a capture effect. <button class="ib" id="srwp">' + (CS.rewardOn() ? 'Stop preview' : 'Preview') + '</button></div>'); };
  const pstate = c => { const J = window.Staircase, a = J && J.ui && J.load ? J.ui.army(J.load()) : null, n = a ? a.unlocked : 0, T = CS.TIERS || [];
    return lab('Piece state') + (n ? seg('spst', [['', 'As made']].concat(T.slice(0, n).map((t, i) => [String(i), t.name]).filter(o => o[1] !== 'Original')), String(c.pstate || '')) : '<div class="small mute">Fill a whole army on Your journey to unlock its look: Broken first, Legendary last.</div>'); };
  const lab = t => '<div class="small mute" style="margin:8px 0 4px">' + t + '</div>';
  const cell = (set, p) => { const D = CS.SETD[set] || CS.SETD.glyph, c = CS.cfg(); return '<div class="acb" style="display:flex;grid-template:none;box-shadow:none!important;border-radius:0;overflow:visible;width:46px;height:46px;--sz:46px;--pw:' + (c.pw || D.pw) + ';--pb:' + (c.pb || D.pb) + ';align-items:center;justify-content:center;background:' + (p > 0 ? 'var(--sqL)' : 'var(--sqD)') + '">' + CS.html(p, set) + '</div>'; };
  // Pieces picker: one tile per family, the opened family shows its styles, a tag filter, the drawn sets as their own group (window.PieceSets from tools/piece-sets-index.js)
  const pk = { f: '', g: '' };
  const pickerHtml = () => {
    const P = window.PieceSets || [], cur = CS.cfg().pieces, ids = new Set(P.map(s => s.id)), byF = {};
    const fam = s => s.id === 'fianchetto' ? 'fianchetto' : s.family, cap = x => x.charAt(0).toUpperCase() + x.slice(1);
    P.forEach(s => (byF[fam(s)] = byF[fam(s)] || []).push(s));
    const curS = P.find(s => s.id === cur), curF = curS ? fam(curS) : '', open = pk.f && byF[pk.f] ? pk.f : curF;
    const rep = f => byF[f].find(s => s.style === 'original' || s.style === 'glossy') || byF[f][0], tags = [...new Set(P.flatMap(s => s.tags))].sort((a, b) => (b === '3d') - (a === '3d') || (b === 'simple') - (a === 'simple') || (a < b ? -1 : a > b ? 1 : 0));   // 3D, then Simple first (Leif, Nov 20, 22)
    const bd = on => 'padding:6px;border-radius:10px;border:2px solid ' + (on ? 'var(--acc)' : 'var(--line)') + ';background:var(--panel2);color:var(--text);text-align:center;min-width:0';
    const tile = (id, name, title, on, f) => '<button class="thm" data-s="' + id + '"' + (f !== undefined ? ' data-f="' + f + '"' : '') + ' aria-pressed="' + !!on + '" title="' + title + '" style="' + bd(on) + '"><div style="display:flex;justify-content:center">' + cell(id, 2) + cell(id, -5) + '</div><span class="small">' + name + '</span></button>';
    const grid = h => '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px">' + h + '</div>';
    const fams = Object.keys(byF).filter(f => !pk.g || f === curF || byF[f].some(s => s.tags.includes(pk.g)));
    const chip = (g, label) => '<button class="chip" data-g="' + g + '" aria-pressed="' + (pk.g === g) + '" style="border:2px solid ' + (pk.g === g ? 'var(--acc)' : 'var(--line)') + '">' + label + '</button>';
    const drawn = CS.SETS.filter(s => !ids.has(s[0]));
    return (window.PieceMakerUI ? PieceMakerUI.pickerHtml(cell) : '') + (P.length ? '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">' + chip('', 'All') + tags.map(g => chip(g, g === '3d' ? '3D' : cap(g))).join('') + '</div>' +
      '<div class="small mute" style="margin-bottom:6px">' + Object.keys(byF).length + ' families, ' + P.length + ' sets. Now: ' + (curS ? curS.name : esc(((CS.mine ? CS.mine() : []).find(s => s.id === cur) || {}).name || (CS.SETS.find(s => s[0] === cur) || [0, cur])[1])) + '</div>' +
      grid(fams.map(f => { const r = rep(f); return tile(r.id, f === 'fianchetto' ? 'Fianchetto' : r.name, r.name, f === curF, f); }).join('')) : '') +
      (open && byF[open].length > 1 ? lab(cap(open) + ' styles') + '<div class="row" style="gap:6px;flex-wrap:wrap">' + byF[open].map(s => '<button class="thm" data-s="' + s.id + '" aria-pressed="' + (s.id === cur) + '" title="' + s.name + '" style="' + bd(s.id === cur) + '"><div style="display:flex;justify-content:center">' + cell(s.id, 2) + '</div><span class="small">' + (s.style === 'original' ? 'Original' : cap(s.style)) + '</span></button>').join('') + '</div>' : '') +
      (drawn.length ? lab('Drawn sets (colours follow your pickers)') + grid(drawn.map(s => tile(s[0], s[1], s[2], s[0] === cur, '')).join('')) : '');
  };

  UI.sections.settings = (host, api) => {
    const st = () => CS.cfg();
    let board = null;
    const build = () => {
      const c = st(), sizeVal = c.size ? c.size : c.maxsz, boardPx = v => v * 8 + ' px';
      host.innerHTML = '<div class="acw" style="align-items:flex-start"><div style="display:flex;flex-direction:column;gap:8px;align-items:center" id="sbcol"><div id="sbd" style="--csz:min(62px,calc((100vw - 56px)/8))"></div><div class="row" style="gap:6px;flex-wrap:wrap;justify-content:center">' +
        '<button class="ib" id="sflip">⇅ Flip board</button><button class="ib" id="sreset">↺ Reset position</button><button class="ib" id="ssnd">Test move sound</button></div><div class="small mute" style="max-width:360px;text-align:center">A live preview (a little smaller than your real boards). Click or drag a piece to see move hints, the last-move highlight, sounds and animation.</div></div>' +
        '<div style="flex:1;min-width:260px;max-width:560px;display:flex;flex-direction:column;gap:10px">' +
        card('Looks', '<div class="row" id="slooks" style="gap:6px;flex-wrap:wrap">' + CS.LOOKS.map((l, i) => '<button class="chip" data-i="' + i + '" title="' + l[1] + '">' + l[0] + '</button>').join('') + (CS.LOCKED ? lockChip(CS.LOCKED.length + 1, 'Locked looks: ' + CS.LOCKED.join(', ') + ' (beat that bot with no help), and a secret one') : '') + '</div>', 'One click sets the board, pieces and coordinates together. You can then change anything below.') +
        card('Board size', seg('smode', [['auto', 'Fit the window'], ['fixed', 'Fixed size']], c.size ? 'fixed' : 'auto') + slider('ssz', c.size ? 'Square size' : 'Largest square', 36, 150, 2, sizeVal, v => 'board ' + boardPx(v)), 'Fit the window makes the board as large as the window allows, up to your chosen limit. Fixed always uses the same size.') +
        card('Board colours', '<div id="sthemes" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px">' + CS.THEMES.filter(t => !(CS.themeLock && CS.themeLock(t[0]))).map(t => { const L = t[0] === 'custom' ? c.lightC : t[2], D = t[0] === 'custom' ? c.darkC : t[3]; const lk = CS.themeLock ? CS.themeLock(t[0]) : 0; return '<button class="thm" data-t="' + t[0] + '"' + (lk ? ' disabled title="Beat a ' + lk + ' bot to unlock"' : '') + ' style="' + (lk ? 'opacity:.4;cursor:not-allowed;' : '') + 'text-align:left;padding:6px;border-radius:10px;border:2px solid ' + (c.theme === t[0] ? 'var(--acc)' : 'var(--line)') + ';background:var(--panel2);color:var(--text)"><span style="display:grid;grid-template-columns:repeat(4,1fr);height:28px;border-radius:6px;overflow:hidden;margin-bottom:4px">' + [0, 1, 0, 1, 1, 0, 1, 0].map(x => '<i style="background:' + (L && D ? (x ? D : L) : (x ? 'var(--sqD)' : 'var(--sqL)')) + '"></i>').join('') + '</span><span class="small">' + (lk ? 'Beat a ' + lk + ' bot to unlock' : t[1]) + '</span></button>'; }).join('') + '</div>' + (() => { const lk = CS.THEMES.filter(t => CS.themeLock && CS.themeLock(t[0])); return lk.length ? '<div style="margin-top:8px">' + lockChip(lk.length, 'Locked colours: ' + lk.map(t => t[1] + ' (beat a ' + CS.themeLock(t[0]) + ' bot)').join(', ')) + '</div>' : ''; })() +
          '<div id="scust" class="row" style="gap:12px;margin-top:8px;' + (c.theme === 'custom' ? '' : 'display:none') + '"><label class="row" style="gap:6px">Light squares <input type="color" id="scl" value="' + c.lightC + '"></label><label class="row" style="gap:6px">Dark squares <input type="color" id="scd" value="' + c.darkC + '"></label></div>' +
          lab('Surface') + seg('stex', [['flat', 'Flat'], ['soft', 'Soft shade'], ['grain', 'Grain'], ['wood', 'Wood lines']], c.tex) + lab('Frame') + seg('sframe', [['none', 'None'], ['thin', 'Thin'], ['thick', 'Thick'], ['box', 'Gray box'], ['boxdark', 'Charcoal box'], ['wood', 'Wood'], ['glow', 'Glow']], c.frame) +
          slider('srad', 'Corner roundness', 0, 28, 1, c.radius, v => v + ' px') + '<label class="chk"><input type="checkbox" id="sgrid"' + (c.grid ? ' checked' : '') + '> Thin lines between squares</label>') +
        card('♞ Pieces', '<div id="ssets">' + pickerHtml() + '</div>' +
          '<div class="row" style="gap:12px;flex-wrap:wrap;margin-top:10px"><label class="row" style="gap:6px">White pieces <input type="color" id="spw" value="' + (c.pw || (CS.SETD[c.pieces] || CS.SETD.glyph).pw) + '"></label><label class="row" style="gap:6px">Black pieces <input type="color" id="spb" value="' + (c.pb || (CS.SETD[c.pieces] || CS.SETD.glyph).pb) + '"></label><button class="ib" id="spx">Use the set\'s colours</button></div>' +
          lab('Outline') + seg('sout', [['none', 'None'], ['auto', 'Normal'], ['bold', 'Bold']], c.outline) + slider('spsc', 'Piece size', 70, 118, 2, c.pscale, v => v + '%') + '<label class="chk"><input type="checkbox" id="spsh"' + (c.pshadow ? ' checked' : '') + '> Soft shadow under pieces</label>' + pstate(c) + reward(c)) +
        card('Square names', seg('scoords', [['off', 'Hidden'], ['in', 'Inside squares (like chess.com)'], ['out', 'Outside the board']], c.coords) + slider('sco', 'Letter size', 60, 170, 5, c.coordSize, v => v + '%'), 'Shows a to h along the bottom and 1 to 8 up the side. They follow the board when it is flipped. This applies to every board in the chess section.') +
        card('Highlights', lab('Last move') + '<div class="row" id="shl" style="gap:8px;flex-wrap:wrap">' + Object.keys(CS.HL).map(k => '<button class="ib" data-v="' + k + '" title="' + k + '" style="width:36px;height:30px;padding:0;border-radius:8px;border:2px solid ' + (c.hl === k ? 'var(--acc)' : 'var(--line)') + ';background:' + (k === 'off' ? 'var(--panel2)' : CS.HL[k]) + '">' + (k === 'off' ? '✕' : '') + '</button>').join('') + '</div>' +
          lab('Move hints') + seg('sdots', [['dot', 'Dots'], ['ring', 'Rings'], ['big', 'Big dots'], ['square', 'Squares']], c.dots) + '<label class="chk" style="margin-top:6px"><input type="checkbox" id="sleg"' + (c.legal ? ' checked' : '') + '> Show where the selected piece can go</label><label class="chk"><input type="checkbox" id="schk"' + (c.check ? ' checked' : '') + '> Glow on a king in check</label><label class="chk"><input type="checkbox" id="spre"' + (c.premove ? ' checked' : '') + '> Premoves against bots (queue a move while it thinks)</label>') +
        card('Motion and sound', lab('Piece movement') + seg('sanim', [['off', 'Instant'], ['fast', 'Fast'], ['normal', 'Normal'], ['slow', 'Slow']], c.anim) + '<label class="chk" style="margin-top:8px"><input type="checkbox" id="ssnon"' + (c.sound ? ' checked' : '') + '> Play move sounds (made on the spot, nothing to download)</label>' + slider('svol', 'Volume', 5, 100, 5, c.vol, v => v + '%') + '<label class="chk" style="margin-top:8px"><input type="checkbox" id="svoice"' + (window.ChessVoice && ChessVoice.cfg.on ? ' checked' : '') + '> Voice moves and blindfold (speak moves, hide pieces; also in Ways to play > Blindfold)</label>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="ib" data-k="move">Move</button><button class="ib" data-k="capture">Capture</button><button class="ib" data-k="castle">Castle</button><button class="ib" data-k="check">Check</button><button class="ib" data-k="promote">Promote</button><button class="ib" data-k="win">Victory</button></div>') +
        card('Keep or reset', '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="ib" id="sexp">Copy my board settings</button><button class="ib" id="simp">Paste settings</button><span class="sp"></span><button class="ib dang" id="srst">Reset all</button></div>') +
        '</div></div>';
      preview(); wire(); pin();
    };
    /* the board stays in view while you scroll the settings, but only when the two sit side by side. When the window is too narrow they stack, and a pinned board would sit on top of the settings. */
    const pin = () => {
      const col = host.querySelector('#sbcol'); if (!col) return; const rest = col.nextElementSibling; if (!rest) return;
      const fit = () => { const side = Math.abs(rest.offsetTop - col.offsetTop) < 8 && col.offsetHeight < innerHeight - 80; col.style.position = side ? 'sticky' : 'static'; col.style.top = side ? '0' : ''; col.style.zIndex = side ? '2' : ''; };
      fit(); try { const ro = new ResizeObserver(fit); ro.observe(host); (host.__ro || []).forEach(r => r.disconnect()); host.__ro = [ro]; } catch (e) { }
    };
    const preview = () => { if (board) board.destroy(); const sb = host.querySelector('#sbd'), W = host.clientWidth; if (W >= 560 || innerWidth >= 600) sb.style.setProperty('--csz', Math.max(26, Math.min(62, Math.floor((W - 18 - 260 - 8) / 8))) + 'px');   // Leif Nov 6: board beside the settings, so changes show without scrolling
      board = new UI.Board(sb); board.set(FEN, { who: 2, last: [C.sqIndex('c4'), C.sqIndex('f7')], anim: false }); };
    const wire = () => {
      host.querySelectorAll('details.sbc').forEach(d => d.addEventListener('toggle', () => { try { localStorage.setItem('chset-open', JSON.stringify([...host.querySelectorAll('details.sbc[open] > summary')].map(x => x.textContent))); } catch (e) { } }));
      const q = id => host.querySelector('#' + id), set = CS.set;
      const sg = (id, key, after) => { q(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; set(key, b.dataset.v); q(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); if (after) after(); }; };
      const sl = (id, key, fmt) => { const e = q(id); e.oninput = () => { set(key, +e.value); q(id + 'v').textContent = fmt(+e.value); }; };
      q('slooks').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; CS.look(CS.LOOKS[+b.dataset.i][2]); try { ChessAch.event('look', { name: CS.LOOKS[+b.dataset.i][0] }); } catch (e) { } build(); A.toast('Look: ' + CS.LOOKS[+b.dataset.i][0]); };
      q('smode').onclick = e => { const b = e.target.closest('button'); if (!b) return; const v = +q('ssz').value; if (b.dataset.v === 'fixed') CS.setMany({ size: v }); else CS.setMany({ size: 0, maxsz: v }); build(); };
      q('ssz').oninput = () => { const v = +q('ssz').value; if (st().size) CS.set('size', v); else CS.set('maxsz', v); q('sszv').textContent = 'board ' + v * 8 + ' px'; };
      q('sthemes').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; set('theme', b.dataset.t); q('sthemes').querySelectorAll('[data-t]').forEach(x => { x.style.borderColor = x === b ? 'var(--acc)' : 'var(--line)'; }); q('scust').style.display = b.dataset.t === 'custom' ? '' : 'none'; };
      q('scl').oninput = () => { CS.set('lightC', q('scl').value); }; q('scd').oninput = () => { CS.set('darkC', q('scd').value); };
      sg('stex', 'tex'); sg('sframe', 'frame'); sl('srad', 'radius', v => v + ' px'); q('sgrid').onchange = () => set('grid', q('sgrid').checked ? 1 : 0);
      const paintSets = fo => { q('ssets').innerHTML = pickerHtml(); const x = fo && q('ssets').querySelector(fo); if (x) x.focus(); };
      q('ssets').onclick = e => { if (window.PieceMakerUI && PieceMakerUI.pickerClick(e, () => paintSets())) return; const g = e.target.closest('[data-g]'); if (g) { pk.g = g.dataset.g; paintSets('[data-g="' + pk.g + '"]'); return; } const b = e.target.closest('[data-s]'); if (!b) return; const s = b.dataset.s; pk.f = b.dataset.f !== undefined ? b.dataset.f : pk.f; CS.setMany({ pieces: s, pw: '', pb: '' }); paintSets('[data-s="' + s + '"]'); const D = CS.SETD[s] || CS.SETD.glyph; q('spw').value = D.pw; q('spb').value = D.pb; };   // your own sets (my-...) have no SETD row
      q('spw').oninput = () => set('pw', q('spw').value); q('spb').oninput = () => set('pb', q('spb').value); q('spx').onclick = () => { CS.setMany({ pw: '', pb: '' }); const D = CS.SETD[st().pieces] || CS.SETD.glyph; q('spw').value = D.pw; q('spb').value = D.pb; };
      sg('sout', 'outline'); if (q('spst')) sg('spst', 'pstate'); if (q('srw')) q('srw').onchange = () => set('reward', q('srw').checked ? 1 : 0); if (q('srwp')) q('srwp').onclick = () => { CS.rewardPreview(!CS.rewardOn()); q('srwp').textContent = CS.rewardOn() ? 'Stop preview' : 'Preview'; }; sl('spsc', 'pscale', v => v + '%'); q('spsh').onchange = () => set('pshadow', q('spsh').checked ? 1 : 0);
      sg('scoords', 'coords'); sl('sco', 'coordSize', v => v + '%');
      q('shl').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; set('hl', b.dataset.v); q('shl').querySelectorAll('button').forEach(x => { x.style.borderColor = x === b ? 'var(--acc)' : 'var(--line)'; }); };
      sg('sdots', 'dots'); q('sleg').onchange = () => set('legal', q('sleg').checked ? 1 : 0); q('schk').onchange = () => set('check', q('schk').checked ? 1 : 0); q('spre').onchange = () => set('premove', q('spre').checked ? 1 : 0);
      sg('sanim', 'anim'); q('ssnon').onchange = () => { set('sound', q('ssnon').checked ? 1 : 0); if (q('ssnon').checked) CS.sound('move'); }; sl('svol', 'vol', v => v + '%'); if (q('svoice')) q('svoice').onchange = () => { if (window.ChessVoice) ChessVoice.setEnabled(q('svoice').checked); };
      host.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const was = st().sound; CS.cfg().sound = 1; CS.sound(b.dataset.k); CS.cfg().sound = was; });
      q('sflip').onclick = () => { board.flipped = !board.flipped; board.draw(); }; q('sreset').onclick = () => board.set(FEN, { who: 2, last: [C.sqIndex('c4'), C.sqIndex('f7')], anim: false });
      q('ssnd').onclick = () => { const was = st().sound; CS.cfg().sound = 1; CS.sound('capture'); CS.cfg().sound = was; };
      q('sexp').onclick = () => { A.copy ? A.copy(CS.exportJson()) : navigator.clipboard.writeText(CS.exportJson()); A.toast('Board settings copied'); };
      q('simp').onclick = () => { const s = prompt('Paste the board settings you copied earlier:'); if (!s) return; try { CS.importJson(s); build(); A.toast('Board settings loaded'); } catch (e) { A.toast('That does not look like board settings'); } };
      q('srst').onclick = () => { if (!window.A || !A.confirm) { if (!confirm('Put every board setting back to the defaults?')) return; } else return A.confirm('Put every board setting back to the defaults?', () => { CS.reset(); build(); }, 'Reset'); CS.reset(); build(); A.toast('Board settings reset'); };
    };
    build(); return () => { if (board) board.destroy(); board = null; };
  };
})();
// Narrow rows (ui2.css "Board never below 44px"): a game / puzzle / analysis row with a side column gets a Board | panel switch; CSS shows it only when board + side column do not fit.
(() => {
  let q = 0;
  const label = a => a.querySelector(':scope>.pbside2') ? 'Bots' : a.querySelector('#anside') ? 'Analysis' : a.querySelector('#pml,#anml') ? 'Moves' : 'Info';
  const sig = a => [...a.querySelectorAll(':scope>.acside .acmsg,:scope>.pbside2 .acmsg,:scope>#anside .acmsg')].map(x => x.textContent).join('|');
  const run = () => { q = 0; document.querySelectorAll('.acw').forEach(a => {
    const T = a.querySelector(':scope>.bptabs'), has = a.querySelector(':scope>.acside,:scope>.pbside2,:scope>#anside');
    if (T && !has) { T.remove(); delete a.dataset.bpv; return; }   // the screen dropped its side column
    if (T) { const s = sig(a), pb = T.children[1]; if (a._bps !== s) { a._bps = s; if (a.dataset.bpv !== 'p' && !pb.dataset.nw) { pb.dataset.nw = 1; pb.textContent += ' (new)'; } } return; }   // text marker, not colour alone, when the hidden panel changed
    if (!has) return; a._bps = sig(a);
    const t = document.createElement('div'); t.className = 'bptabs'; t.setAttribute('role', 'tablist');
    t.innerHTML = '<button class="ib on" role="tab" aria-selected="true" data-bp="b">Board</button><button class="ib" role="tab" aria-selected="false" data-bp="p">' + label(a) + '</button>';
    a.insertBefore(t, a.firstChild);
    if (a.classList.contains('pbacw')) { a.dataset.bpv = 'p'; t.children[0].classList.remove('on'); t.children[1].classList.add('on'); t.children[0].setAttribute('aria-selected', false); t.children[1].setAttribute('aria-selected', true); }   // Play > Bots setup: the Play button is in the panel, so that view opens first
  }); };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.bptabs button'); if (!b) return;
    const a = b.parentElement.parentElement; a.dataset.bpv = b.dataset.bp; b.parentElement.querySelectorAll('button').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
    if (b.dataset.nw) { delete b.dataset.nw; b.textContent = b.textContent.replace(' (new)', ''); }
    requestAnimationFrame(() => window.ChessSet && ChessSet.fitAll && ChessSet.fitAll()); });   // a hidden board is skipped by the fit: measure again when it shows
  new MutationObserver(() => { if (!q) q = requestAnimationFrame(run); }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  run();
})();
