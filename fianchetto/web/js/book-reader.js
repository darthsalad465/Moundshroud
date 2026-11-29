// Makes a book in the Library interactive: every move in the text becomes clickable and shows the position on a board beside the book,
// with back / forward / play buttons. Diagram positions come from books\<id>\positions.json (read from the pictures, or typed in).
// Moves that don't fit get a red mark, and every position has a "Report a mistake" button.
//   BookReader.attach(iframe, panel, book)   (called by books.js when an HTML book opens)
(() => {
  const C = () => window.Chess, BC = () => window.BookCompile;
  /* the mini board; the confirm card in the board panel (outside the book page) gets the same rules */
  const BKB = '.bkb{display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);aspect-ratio:1;border:2px solid #333;border-radius:3px;overflow:hidden}.bkb i{display:flex;align-items:center;justify-content:center;font-style:normal;font-size:9.5cqw;line-height:1;min-height:0;min-width:0;overflow:hidden}' +
    '.bkb .w,.bkcf .w{color:#fff;text-shadow:0 0 1px #000,0 0 1px #000,0 0 2px #000}.bkb .k,.bkcf .k{color:#111}';
  /* the "was this square right?" card */
  const CARDCSS = '.bkcf{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;margin:6px 0;padding:6px 8px;border:1px solid #e0a040;border-radius:8px;background:#fff8e8;color:#222;font:13px/1.4 system-ui,sans-serif;text-align:left}' +
    '.bkcf .bkcfb{container-type:inline-size;width:132px;flex:none}.bkcf .bkb i.cf{box-shadow:inset 0 0 0 3px #e65100}.bkcf .bkcft{flex:1;min-width:150px}.bkcf .no{color:#777}' +
    '.bkcf button{font:inherit;padding:3px 9px;border-radius:8px;border:1px solid #2e7d32;background:#e8f5e9;color:#1b5e20;cursor:pointer;margin:2px 4px 2px 0}.bkcf .bkcfp button{padding:0 6px;min-width:30px}.bkcf .bkcfp span{font-size:20px;line-height:1.3}' +
    '.bkcf .bkcfpic{flex:none;width:150px;max-width:100%;box-sizing:border-box}.bkcf .bkcfpic img{display:block;width:100%;height:auto;border:1px solid #bbb;border-radius:3px;background:#fff}' +
    '@media(max-width:560px){.bkcf button,.bkp-menu .ib[data-n=chkorder]{min-height:44px;min-width:44px}}';
  const CSS = '.bkm{cursor:pointer;border-bottom:1px dotted #2e7d32;color:#1b5e20;border-radius:3px}.bkm:hover{background:#e8f5e9}.bkm.on{background:#ffeb3b;color:#000}' +
    '.bkm.bad{border-bottom:2px wavy #c62828;color:#b71c1c}.bkm.nofig{border-bottom:1px dotted #999;color:inherit}.bkm.unsure{border-bottom-style:dashed;border-bottom-color:#ef6c00}.bkm.threat{border-bottom:2px dotted #6a1b9a;color:#6a1b9a}.bkm.rec{border-bottom:2px solid #1565c0}' +
    '.bkfig{font:13px/1.4 system-ui,sans-serif;margin:4px auto 14px;text-align:center}.bkfig button{font:inherit;padding:4px 10px;border-radius:8px;border:1px solid #2e7d32;background:#e8f5e9;color:#1b5e20;cursor:pointer}' +
    '.bknoadd .bkadd{display:none!important}.bkfig.bkadd{border-style:dashed}.bkfig .no{color:#777}.bkfig .bkt{margin-right:8px}.bkfig{text-align:left;border:1px solid #ccd;border-radius:8px;padding:4px 8px;background:#f6f8f6}.bkfold{display:none!important}.bkfig button{margin:2px 6px 2px 0}' +
    '.bkbd{container-type:inline-size;max-width:360px;margin:6px auto 12px}' + BKB + CARDCSS +
    /* Course view: plain readable text, one column, diagrams beside it */
    'body.bkcourse{max-width:760px;margin:0 auto;padding:28px 24px 60px;background:#fbfaf6;color:#222;font:18px/1.7 Georgia,"Times New Roman",serif;text-align:left}' +
    'body.bkcourse .pg-boilerplate,body.bkcourse #pg-header,body.bkcourse #pg-footer,body.bkcourse .pagenum,body.bkcourse [class*=pagenum],body.bkcourse hr{display:none!important}' +
    'body.bkcourse h1,body.bkcourse h2,body.bkcourse h3,body.bkcourse h4{font:700 1.3em/1.3 system-ui,sans-serif;margin:1.6em 0 .5em;text-align:left;clear:both}body.bkcourse h1{font-size:1.9em}' +
    'body.bkcourse p{margin:0 0 1em;text-indent:0;text-align:left}body.bkcourse table{font-size:.9em;border-collapse:collapse;margin:0 0 1em}body.bkcourse td,body.bkcourse th{padding:2px 10px 2px 0;vertical-align:top}' +
    /* diagrams: about 65% of the text column, at most 520px and 70% of the window high; the board dock sits exactly over one */
    'body.bkcourse .bkfig{width:min(65%,520px,70vh);margin:14px auto 4px;box-sizing:border-box;background:#fff}body.bkcourse .figcenter,body.bkcourse [data-bkh]{margin:0;width:auto}' +
    'body.bkcourse [data-bkh]:not(.bkfold){width:min(65%,520px,70vh);margin:0 auto 14px;text-align:center}body.bkcourse [data-bkh]:not(.bkfold) img,body.bkcourse [data-bkh]:not(.bkfold) svg{width:100%;height:auto;max-height:70vh;object-fit:contain}' +
    'body.bkcourse .bkbd:not(.bkfold){width:min(65%,520px,70vh);max-width:none;margin:0 auto 14px}#bktocbox>summary{display:none}' +
    '@media (max-width:560px){body.bkcourse .bkfig,body.bkcourse [data-bkh]:not(.bkfold),body.bkcourse .bkbd:not(.bkfold){width:min(94%,70vh)}}' +   // phone: diagrams nearly full width
    '@media(max-width:560px){body.bkcourse .bkfig,body.bkcourse [data-bkh]:not(.bkfold),body.bkcourse .bkbd:not(.bkfold){width:auto;margin:8px 0}body.bkcourse{padding:16px 14px 40px;font-size:17px}}' +
    '.bkm.sq{border-bottom:1px dotted #999;color:inherit;cursor:pointer}.bkm.mention{border-bottom:1px dashed #888;color:inherit}.bkm.lone{border-bottom:1px dotted #555;color:inherit;cursor:help}' +
    /* state symbols: a plain glyph (never colour alone) before a run and on a diagram's fold line; the glyph is drawn by ::before so it stays out of the page text; coarse pointers get a bigger tap area */
    'button.bkg,.bkfig button.bkg{font:700 .8em/1 system-ui,sans-serif;min-width:1.5em;height:1.5em;padding:0;margin:0 3px 0 0;border:1.5px solid currentColor;border-radius:50%;background:#fff;cursor:pointer;vertical-align:baseline;position:relative;text-indent:0}button.bkg::before{content:attr(data-c)}' +
    'button.bkg-ok,button.bkg-mine{color:#1b5e20}button.bkg-unsure{color:#b26a00}button.bkg-bad{color:#b71c1c;border-radius:3px}button.bkg-lone{color:#555;border-style:dotted}button.bkg-rec{color:#1565c0}' +
    'body.bkgq button.bkg-ok,body.bkgq button.bkg-mine,body.bkgq button.bkg-rec,body.bkgq button.bkg-lone,body.bkgn button.bkg{display:none}' + '.bktm{color:#555;font-size:12px;white-space:nowrap}' +
    '@media(pointer:coarse){button.bkg,.bkfig button.bkg{min-width:1.9em;height:1.9em}button.bkg::after{content:"";position:absolute;inset:-9px}}' +
    /* puzzles: a solution is hidden until clicked; a far one can be shown under its diagram */
    '.bksol,.bksol *{color:transparent!important;text-shadow:0 0 9px rgba(0,0,0,.55)!important;user-select:none}.bksol{cursor:pointer}.bksol::before{content:"Solution — click to show";display:block;color:#1b5e20!important;text-shadow:none!important;font:13px/1.4 system-ui,sans-serif;margin-bottom:2px}' +
    'body.bkless > :not(#bklessons){display:none!important}#bklessons{font:17px/1.6 Georgia,"Times New Roman",serif;max-width:900px;margin:0 auto;padding:20px;color:#222}.bklb{font:14px/1.4 system-ui,sans-serif;padding:4px 10px;border-radius:8px;border:1px solid #2e7d32;background:#e8f5e9;color:#1b5e20;cursor:pointer}' +
    '.bkback{font:13px/1.4 system-ui,sans-serif;color:#1b5e20;cursor:pointer;margin-right:8px;text-decoration:underline dotted}.bkdone{color:#2e7d32;font:13px/1.4 system-ui,sans-serif;margin-left:6px}' +
    '.bkpop{margin:6px 0 12px;padding:8px 10px;border:1px solid #2e7d32;border-radius:8px;background:#f3faf3;clear:both}.bkpop .bkph{font:13px/1.4 system-ui,sans-serif;display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.bkpop .bkph button{font:inherit;padding:2px 8px;border-radius:8px;border:1px solid #2e7d32;background:#e8f5e9;color:#1b5e20;cursor:pointer}' +
    'img{max-width:100%;height:auto}body{overflow-wrap:break-word}';

  /* a board drawn right in the book page, from a FEN, in the colours of the app's board */
  const GL = { 1: '\u265F\uFE0E', 2: '\u265E', 3: '\u265D', 4: '\u265C', 5: '\u265B', 6: '\u265A' };
  const abs = s => { try { return new URL(s, location.href).href; } catch (e) { return s; } };   // the book page is an iframe: its own base address can differ from the app's
  const clampX = (x, w, vw) => Math.max(0, Math.min(x, vw - w));   // left edge of a panel of width w kept inside a page vw wide
  /* the colours of the app's board theme, read once per board from the CSS variables an .acb gets in the app page; the green stays if they are not there. shortcut: boards already drawn do not recolour until redrawn */
  const boardLook = () => { let lc = '#eeeed2', dc = '#769656'; try { const e = document.createElement('div'); e.className = 'acb'; e.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none'; document.body.appendChild(e); const s = getComputedStyle(e); lc = s.getPropertyValue('--sqL').trim() || lc; dc = s.getPropertyValue('--sqD').trim() || dc; e.remove(); } catch (e) { } return [lc, dc]; };
  const miniBoard = fen => {
    const [lc, dc] = boardLook(), pic = window.ChessSet && ChessSet.src ? ChessSet.src : null;   // pic(type, white): the picture of the player's piece set, null = the glyph
    let h = '<div class="bkb">', r = 0, c = 0; const LET = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
    const put = (p) => { h += '<i style="background:' + (((r + c) & 1) ? dc : lc) + '">' + (p ? (u => u ? '<img src="' + abs(u) + '" alt="" draggable="false" style="width:90%;height:90%;object-fit:contain">' : '<span class="' + (p > 0 ? 'w' : 'k') + '">' + GL[Math.abs(p)] + '</span>')(pic && pic(Math.abs(p), p > 0)) : '') + '</i>'; c++; };
    for (const ch of fen.split(' ')[0]) { if (ch === '/') { r++; c = 0; continue; } if (/\d/.test(ch)) { for (let k = 0; k < +ch; k++) put(0); continue; } put((ch === ch.toUpperCase() ? 1 : -1) * LET[ch.toLowerCase()]); }
    return h + '</div>';
  };
  const turnFen = f => { const a = f.split(' '); a[0] = a[0].split('').reverse().join(''); return a.join(' '); };   /* the same position seen from the other side of the board */
  /* the linker runs in a worker when it can (a big book takes seconds; without one, as from a file, it runs here), and the piece letters it learned for this book are kept so the next open skips the learning pass */
  /* game records (PGN): books\<id>\games and books\_games through the server, else a file picked in Tools (kept in memory for this open only, never stored) */
  const localPgn = {};
  const savedPgn = id => { try { const t = window.ChessApp && ChessApp.store.get('bookpgn:' + id, null); return typeof t === 'string' ? t : ''; } catch (e) { return ''; } };   // a picked game file kept on this device (store bookpgn:<id>, plain text)
  const gamesText = id => localPgn[id] || savedPgn(id) ? Promise.resolve(localPgn[id] || savedPgn(id)) : window.BookGames ? fetch('/api/books/games?id=' + encodeURIComponent(id), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => '') : Promise.resolve('');
  const ownPgn = env => gamesText(env.book.id).then(pgn => { env.pgn = pgn.trim()[0] === '<' ? '' : pgn; return env; });   // the scan's game proof (BookScan): the book's own game file only, never the shipped set or an online find
  const linkBook = (B, figs, alts, book, unsure) => gamesText(book.id).then(pgn => /^\s*</.test(pgn) ? '' : pgn).then(pgn => pgn || (window.BookGames ? BookGames.shipped(B) : '')).then(pgn => linkWith(B, figs, alts, book, unsure, pgn).then(res => !window.BookGames || localPgn[book.id] ? res : BookGames.online(res, B).then(more => more ? linkWith(B, figs, alts, book, unsure, (pgn ? pgn + '\n\n' : '') + more) : res).catch(() => res)));   // game contexts with no record yet: ask the online lookup by position (GET /api/games/online), link again with what it found; no server or switched off = the first result stays
  // (above) no records of the book's own: the shipped games that may be its (GET /api/games/find, '' without a server)   // a page that is not a PGN (a server that answers every address with its home page) counts as none
  const linkWith = (B, figs, alts, book, unsure, pgn) => {
    const S = window.ChessApp && ChessApp.store, key = 'booklet:' + book.id; let saved = null; try { saved = S ? S.get(key, null) : null; } catch (e) { }
    const letters = saved && saved.v === BC().VERSION ? saved.letters : null, opts = { alts, repair: true, letters: letters || undefined, unsure };
    try { const rf = S && S.get('bookrunfen:' + book.id, null); if (rf && Object.keys(rf).length) opts.runFens = rf; } catch (e) { }   // boards the person set up for lines with no diagram: the linker plays those lines (and the ones after) from them
    try { const fx = S && S.get('bookfix:' + book.id, null); if (fx && Object.keys(fx).length) opts.fixes = fx; } catch (e) { }   // readings the user confirmed (tap-to-confirm strip)
    const plain = B.map(b => ({ kind: b.kind, text: b.text, src: b.src, fx: b.el && b.el.getAttribute ? (b.el.getAttribute('data-fx') || '').split(',').filter(Boolean).map(Number) : undefined, alts: b.el && b.el.getAttribute && b.el.getAttribute('data-alts') ? BookCompile.alts(b.el.getAttribute('data-alts')) : undefined }));
    let sig = ''; try { sig = BC().pickSig(plain, figs, opts); } catch (e) { }
    if (saved && saved.v === BC().VERSION && saved.sig === sig && Array.isArray(saved.rf)) opts.readFix = saved.rf;   // the chooser's picks for this book: no trial passes
    const keep = res => { if (S && (!letters || !Array.isArray(opts.readFix)) && (letters || res.letters)) try { S.set(key, { v: BC().VERSION, letters: letters || res.letters, rf: res.readFix || [], sig }); } catch (e) { } return res; };
    const here = () => { if (pgn && window.BookGames) { try { opts.games = BookGames.index(BookGames.parsePgn(pgn)); } catch (e) { } } return keep(BC().compile(plain, figs, opts)); };   // no worker: the records are read here
    return new Promise(resolve => {
      let w = null; try { w = new Worker('/web/js/book-link-worker.js'); } catch (e) { }
      if (!w) return resolve(here());
      w.onmessage = e => { resolve(e.data && !e.data.error ? keep(e.data) : here()); };
      w.onerror = () => { w.terminate(); resolve(here()); };
      w.postMessage({ blocks: plain, figs, opts, pgn });
    });
  };
  /* squares for the confirm card: a piece is a FEN letter, '.' = empty; grid = 8 rows of 8 characters */
  const LETS = 'pnbrqk', PNAME = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const pName = p => p === '.' ? 'empty square' : (p === p.toUpperCase() ? 'white ' : 'black ') + PNAME[LETS.indexOf(p.toLowerCase())];
  const art = p => p === '.' ? 'an empty square' : 'a ' + pName(p);
  /* what the confirm card asks, by the test that made the square unsure (why: 'filled' = is a piece there at all, 'colour' = White or Black, 'look' = which piece;
     none = a file saved before the cause was kept: the old question). cp = what the scan read, alt0 = its other reading, shown only for a look square (or no cause).
     -> { text, btns: [[key, label]] }; the card adds Other piece, Skip and Fix the whole diagram. */
  const cardAsk = (cp, alt0, why, sq) => {
    const cap = t => t.replace(/^./, m => m.toUpperCase()), b = '<b>' + sq + '</b>';
    if (why === 'filled') return cp === '.' ? { text: 'The scan was not sure there is a piece on ' + b + '. It read the square as empty. Is it empty?', btns: [['yes', '&#10003; Yes, empty']] }
      : { text: 'The scan was not sure there is a piece on ' + b + '. It read ' + art(cp) + '. Is there a piece on this square?', btns: [['yes', '&#10003; Yes, ' + pName(cp)], ['.', 'No, it is empty']] };
    if (why === 'colour' && cp !== '.') { const flip = cp === cp.toUpperCase() ? cp.toLowerCase() : cp.toUpperCase();
      return { text: 'The scan was not sure of the colour of the piece on ' + b + '. It read ' + art(cp) + '. Is this piece White or Black?', btns: [['yes', '&#10003; ' + cap(pName(cp))], [flip, cap(pName(flip))]] }; }
    if (why === 'text') { const ta = alt0 && alt0 !== cp && /^[pnbrqkPNBRQK.]$/.test(alt0) ? alt0 : '';   // the book's moves and the picture read this square differently: both are shown, the person decides
      return ta ? { text: 'The picture and the book moves do not agree about ' + b + '. The board shows ' + art(cp) + '. The other reading is ' + art(ta) + '. Which is right?', btns: [['yes', '&#10003; ' + (cp === '.' ? 'Empty' : cap(pName(cp)))], [ta, ta === '.' ? 'Empty' : cap(pName(ta))]] }
        : { text: 'The book moves settled ' + b + ' as ' + art(cp) + '. Is that right?', btns: [['yes', '&#10003; Yes']].concat(cp !== '.' ? [['.', 'Empty']] : []) }; }
    if (why === 'font' && alt0 && alt0 !== cp && /^[pnbrqkPNBRQK.]$/.test(alt0))   // the whole book showed the same disagreement (book vote): the scan took the reader's piece and kept the old one as the other answer
      return { text: 'In this book the scan and a second look at the picture keep disagreeing about one piece shape. On ' + b + ' the board now shows ' + art(cp) + '; the scan first read ' + art(alt0) + '. Which is right?', btns: [['yes', '&#10003; ' + (cp === '.' ? 'Empty' : cap(pName(cp)))], [alt0, alt0 === '.' ? 'Empty' : cap(pName(alt0))]] };
    if (why === 'reader' && alt0 && alt0 !== cp && /^[pnbrqkPNBRQK.]$/.test(alt0))   // the piece reader (a second look at the picture) and the scan differ: both are shown, the person decides
      return { text: 'Two readings of the picture do not agree about ' + b + '. The board shows ' + art(cp) + '. The other reading is ' + art(alt0) + '. Which is right?', btns: [['yes', '&#10003; ' + (cp === '.' ? 'Empty' : cap(pName(cp)))], [alt0, alt0 === '.' ? 'Empty' : cap(pName(alt0))]] };
    const alt = (!why || why === 'look') && alt0 && alt0 !== cp && /^[pnbrqkPNBRQK.]$/.test(alt0) ? alt0 : '';
    return { text: 'The scan was not sure about ' + b + ': it read ' + art(cp) + '.' + (alt ? ' It could also be ' + art(alt) + '.' : '') + ' Is that right?',
      btns: [['yes', '&#10003; Yes']].concat(alt ? [[alt, alt === '.' ? 'Empty' : cap(pName(alt))]] : [], cp !== '.' && alt !== '.' ? [['.', 'Empty']] : []) };
  };
  const grid = fen => fen.split(' ')[0].split('/').map(r => r.replace(/\d/g, d => '.'.repeat(+d)));
  const sqAt = (fen, sq) => (grid(fen)[8 - +sq[1]] || '')[sq.charCodeAt(0) - 97] || '.';
  const withPlace = (fen, place) => { const a = fen.split(' '); a[0] = place; return a.join(' '); };
  const setSq = (fen, sq, p) => { const g = grid(fen), r = 8 - +sq[1], f = sq.charCodeAt(0) - 97; if (!g[r] || g[r].length !== 8) return fen; g[r] = g[r].slice(0, f) + p + g[r].slice(f + 1); return withPlace(fen, g.map(x => x.replace(/\.+/g, m => m.length)).join('/')); };
  /* state symbols (never colour alone): glyph, title. A run gets one before its first move (and a cross at the first move its tail cannot play); a diagram gets one on its fold line. Clicking opens the conflict card. */
  const GLY = { ok: ['✓', 'Plays: this line follows the rules from its board. Click for details.'], mine: ['✓', 'You marked this as right. Click to see it or undo.'], unsure: ['?', 'Unsure: the board is not certain on some squares. Click to see which, and fix it.'], bad: ['✗', 'Does not play: a move here breaks the rules from the position the app knows. Click to see why.'], lone: ['◌', 'Lone move: not part of a line. Click for details; hover the move to see it on the board.'], rec: ['r', 'From the game record: not tied to a diagram. Click for details.'] };
  const glyphSet = (b, st, run) => { const g = GLY[st], t = st === 'rec' && run && run.recSide ? 'Side line, board taken from the game record. Click for details.' : g[1]; b.className = 'bkg bkg-' + st; b.dataset.s = st; b.dataset.c = g[0]; b.title = t; b.setAttribute('aria-label', t); b.type = 'button'; };
  const gbtn = (st, extra) => '<button type="button" class="bkg bkg-' + st + '" data-s="' + st + '" data-c="' + GLY[st][0] + '" ' + extra + ' title="' + GLY[st][1] + '" aria-label="' + GLY[st][1] + '"></button>';
  /* the mark beside a scanned diagram: squares still waiting for the user, or "checked by you" */
  /* Leif, Nov 16: a board whose moves play can still be wrong on a square no move used. usedBy = the squares the open book's playing lines prove (BookCompile.usedSquares),
     so a "checked" board keeps its doubt on the squares the scan was unsure about and no line touched. */
  let usedBy = {};
  const leftOf = (pi, src) => { const f = BC() && BC().unproven; return f ? f(pi, usedBy[src]) : []; };
  const badgeOf = (pi, src) => {
    if (!pi || pi.by !== 'scan') return '';
    if (pi.verified) { const n = leftOf(pi, src).length; return !n ? ' <span class="no bkbadge" title="The moves after this diagram play through from this position">&#10003; checked</span>' :
      ' <span class="no bkbadge" style="color:#b26a00" title="The moves play from this board, but no move uses ' + (n === 1 ? 'a square' : 'squares') + ' the scan was not sure about">' + gbtn('unsure', 'data-gd="1"') + ' moves play, ' + n + (n === 1 ? ' square' : ' squares') + ' not checked</span>'; }
    const sqs = (pi.unsureSq || []).filter(s => /^[a-h][1-8]$/.test(s));
    if (sqs.length) return ' <span class="no bkbadge" style="color:#b26a00">' + gbtn('unsure', 'data-gd="1"') + ' ' + sqs.length + (sqs.length === 1 ? ' square' : ' squares') + ' to check</span>';
    if (pi.fixes && Object.keys(pi.fixes).length) return ' <span class="no bkbadge" title="You checked every square the scan was unsure about">&#10003; checked by you</span>';
    return pi.bad ? ' <span class="no bkbadge" style="color:#b71c1c">' + gbtn('bad', 'data-gd="1"') + ' check</span>' : pi.unsure ? ' <span class="no bkbadge" style="color:#b26a00">' + gbtn('unsure', 'data-gd="1"') + ' check</span>' : '';
  };

  /* the book page -> blocks in reading order, each with a map from its text back to the page's text nodes */
  /* the diagram's own name: the book's caption ("Diagram 10") in a text block next to the picture, else the number in the file name */
  const capOf = {};
  function figLabel(B, bi, ocr) {
    const src = B[bi].src, cap = t => { const m = (t || '').match(/\bDiagram\s+(\d{1,3})\b/gi); return m ? m : null; };
    for (const d of [-1, 1, -2, 2]) {
      const b = B[bi + d]; if (!b || b.kind === 'fig') continue;
      if ((d === -2 && B[bi - 1] && B[bi - 1].kind === 'fig') || (d === 2 && B[bi + 1] && B[bi + 1].kind === 'fig')) continue;
      const m = cap(b.text); if (m) return (capOf[src] = 'Diagram ' + m[d < 0 ? m.length - 1 : 0].match(/\d+/)[0]);
    }
    const n = (src.match(/(\d+)\D*$/) || [, ''])[1]; return (capOf[src] = n ? (ocr ? 'Picture ' : 'Diagram ') + n : 'Picture');   // OCR books: the file number is not the book's number
  }
  function blocks(doc) {
    const out = [], els = doc.body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,table,img');
    for (const el of els) {
      if (el.tagName !== 'TABLE' && el.closest('table')) continue;            // a paragraph inside a move table belongs to the table
      if (el.tagName === 'IMG' && el.hasAttribute('data-cover')) continue;     // the book's cover picture (pdf-convert.js): no diagram, so the scanner and the linker never see it
      if (el.tagName === 'IMG') { out.push({ kind: 'fig', src: el.getAttribute('data-bksrc') || el.getAttribute('src') || '', el }); continue; }
      if (el.tagName === 'TABLE' && el.parentElement && el.parentElement.closest('table')) continue;
      const segs = []; let text = '', lastCell = null;
      const w = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const cell = n.parentElement && n.parentElement.closest('td,th,tr'); if (el.tagName === 'TABLE' && cell !== lastCell) { text += ' '; lastCell = cell; } segs.push({ node: n, start: text.length }); text += n.nodeValue; }
      out.push({ kind: /^H\d$/.test(el.tagName) ? 'head' : el.tagName === 'TABLE' ? 'table' : 'para', text, el, segs });
    }
    return out;
  }

  const esc2 = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function attach(fr, panel, book) {
    const doc = fr.contentDocument; try { if (window.BookToc) BookToc.attach(doc); } catch (e) { }
    let fixy = false;   // true when the place after a fix is being restored (it wins over the saved reading place)
    try { const S = window.ChessApp && ChessApp.store, k = 'bookfixy:' + book.id, v = S && S.get(k, null); if (v) { fixy = true; S.set(k, null); setTimeout(() => { try { doc.defaultView.scrollTo(0, v.y || 0); } catch (e) { } }, 0); } } catch (e) { }   // back to the place after a confirmed move re-read the book
    if (!doc || !doc.body || !BC() || !window.BookNotation) return;
    const st = doc.createElement('style'); st.textContent = CSS; doc.head.appendChild(st); BookTheme.apply(doc);
    try { const S = window.ChessApp && ChessApp.store; if (!S || S.get('bookview', 'course') === 'course') doc.body.classList.add('bkcourse'); } catch (e) { doc.body.classList.add('bkcourse'); }   // the reading layout now, so the place restored below is not moved by it later
    /* top bar: a thin loading bar and a status chip while the linker runs; the chip then shows the result and reading progress */
    const stat = document.getElementById('cbstat'), sbar = document.getElementById('cbbar') && window.A && A.bar ? A.bar(document.getElementById('cbbar'), 'Linking the move lines…') : null;
    let sumTxt = 'Linking…', progTxt = ''; const chip = () => { if (stat) stat.textContent = [sumTxt, progTxt].filter(Boolean).join(' · '); }; if (stat) stat.textContent = 'Linking…';
    const base ='/books/' + book.path.split('/').slice(0, -1).map(encodeURIComponent).join('/') + (book.path.includes('/') ? '/' : '');
    let figs = {}, reports = null; const figUrl = {};
    let posFile = null;
    const done = pf => {
      posFile = pf;
      figs = {}; const alts = {}, unsure = {}; Object.keys(posFile || {}).forEach(k => { if (posFile[k] && posFile[k].fen) { figs[k] = posFile[k].fen; if (posFile[k].by === 'scan') alts[k] = turnFen(posFile[k].fen); if (posFile[k].by === 'scan' && (posFile[k].unsureSq || []).length) unsure[k] = { sq: posFile[k].unsureSq, alt: posFile[k].unsureAlt || {} }; } });   // unsure: squares the scan doubted, which the linker may settle by the moves under the diagram (res.figFixes)
      const B = blocks(doc);
      /* the boards do not wait for the linker (seconds on a big book): each picture with a read position is replaced by its board now; doneWith keeps it, or redraws it when the linker turned or repaired the position */
      if (doc.body.classList.contains('bkcourse')) B.forEach((b, bi) => { if (b.kind !== 'fig' || !b.el || !figs[b.src]) return; const host = b.el.closest('div,p') || b.el, bd = doc.createElement('div'); bd.className = 'bkbd'; bd.dataset.bkb = 'f' + bi; bd.dataset.early = figs[b.src]; bd.title = 'Show this position on the board'; bd.style.cursor = 'pointer'; bd.innerHTML = miniBoard(figs[b.src]); host.dataset.bkh = 'f' + bi; host.classList.add('bkfold'); host.after(bd); });
      /* a bookmark you came from opens now, on the plain book; linking runs on behind it and does not move the page */
      let took = false;
      try { const BM = window.BookMarks, tk = BM && BM.take && BM.take(book.id), el = tk && tk.bi != null && B[tk.bi] && B[tk.bi].el; if (tk) { took = true; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); else doc.defaultView.scrollTo(0, tk.y || 0); } } catch (e) { }
      /* open where the reader left off (saved by the scroll handler as the block at the top + the pixels into it); a bookmark or a fix place wins */
      if (!took && !fixy) try { const S = window.ChessApp && ChessApp.store, r0 = S && S.get('bookread:' + book.id, null), el = r0 && r0.rb != null && B[r0.rb] && B[r0.rb].el; if (el && el.getBoundingClientRect) { const w = doc.defaultView; w.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + w.scrollY + (+r0.ry || 0))); } } catch (e) { }
      /* the tools, contents, dock and early boards work while the linker runs (Leif Nov 22): the panel is wired once now on an empty result; doneWith upgrades it in place */
      const known = {}; Object.keys(posFile || {}).forEach(k => { if (posFile[k] && posFile[k].fen && posFile[k].by !== 'scan') known[k] = posFile[k].fen; });
      const scanEnv = { book, known, blocks: B, figs: B.filter(b => b.kind === 'fig' && b.el).map(b => ({ src: b.src, el: b.el })), compile: (f, a) => BC().compile(B, f, { alts: a, noReadFix: true }), compileOne: (src, fen) => { const i = B.findIndex(b => b.kind === 'fig' && b.src === src); if (i < 0) return { ok: 0, bad: 0 }; let j = i + 1; while (j < B.length && j < i + 40 && B[j].kind !== 'fig') j++; const r = BC().compile(B.slice(i, j), { [src]: fen }, { noReadFix: true }); let ok = 0, bad = 0, n = 0, m = 0; r.blocks.forEach(rb => rb.runs.forEach(x => { m += x.items.length; const c = r.ctxs[x.ctx]; if (!c || c.fig !== src) return; n++; if (x.ok) ok++; else if (x.bad) bad++; })); return { ok, bad, n, m }; }, reload: () => { try { fr.contentWindow.location.reload(); } catch (e) { } }, refresh: async () => { try { const S = window.ChessApp && ChessApp.store; if (S) S.set('bookfixy:' + book.id, { y: fr.contentWindow.scrollY }); } catch (e) { } try { fr.contentWindow.location.reload(); } catch (e) { } },   // between scan parts: the page links the new positions; the place is kept
        loadModel: () => fetch(base + 'scanmodel.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => j && (j.model || j)).catch(() => null),
        save: async (positions, model) => {
          let st = false, sv = false;   // what held: the browser store, the server (book-share.js tells the user)
          try { const S = window.ChessApp && ChessApp.store; if (S) { const cur = S.get('bookpos:' + book.id, {}) || {}, all = Object.assign({}, cur, positions); Object.keys(cur).forEach(k => { if (cur[k] && cur[k].by === 'user') all[k] = cur[k]; }); st = S.set('bookpos:' + book.id, all) !== false; } } catch (e) { }   // a typed position is never replaced by a scan
          try { const r = await fetch('/api/books/positions', { method: 'POST', body: JSON.stringify({ book: book.id, positions, model }) }); sv = !!(r && r.ok); } catch (e) { }
          return { store: st, server: sv };
        } };
      let ui = { upgrade: () => { }, failed: () => { } };
      try { ui = panelUI(panel, { blocks: [], ctxs: [], figFixes: {} }, [], doc, { book, puz: null, figUrl, scanEnv, B, figs, posFile, sum: (s, t) => { sumTxt = s; if (stat) stat.title = t; chip(); } }); } catch (e) { console.warn('book panel', e); }   // a broken panel never stops the link; Scan diagrams is in the top bar's Tools menu
      const keep = res => { const vis = B.find(b => b.el && b.el.getBoundingClientRect && b.el.getBoundingClientRect().bottom > 0), t0 = vis ? vis.el.getBoundingClientRect().top : 0; doneWith(B, res, ui); if (vis) { const d = vis.el.getBoundingClientRect().top - t0; if (d) doc.defaultView.scrollBy(0, d); } };
      linkBook(B, figs, alts, book, unsure).then(res => { if (sbar) sbar.done(); try { keep(res); } catch (e) { sumTxt = 'Could not show the linked moves'; chip(); ui.failed(); console.warn('book link', e); } }, e => { if (sbar) sbar.done(); sumTxt = 'Could not link the moves'; chip(); ui.failed(); console.warn('book link', e); });
    };
    const doneWith = (B, res, ui) => {
      try { usedBy = BC() && BC().usedSquares ? BC().usedSquares(res) : {}; } catch (e) { usedBy = {}; }
      const moves = [];
      /* wrap every move in a clickable span (last first, so earlier offsets stay right) */
      /* one Range for all of them: every live Range is updated on each DOM change, so 10k separate ones made big books take many seconds */
      const r = doc.createRange();
      let rok = {}; try { rok = ChessApp.store.get('bookrunok:' + book.id, {}) || {}; } catch (e) { }   // runs the user marked "Looks right": "block:offset" -> 1, per book
      const stateOf = (run, k) => {   // which symbol this move carries ('' = none)
        if (run.square || run.mention) return ''; if (run.lone) return 'lone';
        if (run.ok) { if (run.cut && k === run.items.length - run.cut) return 'bad'; return k ? '' : run.unsure ? 'unsure' : run.record ? 'rec' : 'ok'; }
        return k === 0 && run.bad && !run.needsFig ? 'bad' : '';
      };
      res.blocks.forEach((rb, bi) => {
        const blk = B[bi]; if (!blk.segs) return;
        const items = []; rb.runs.forEach(run => run.items.forEach((it, k) => items.push({ run, it, k })));
        items.sort((a, b) => b.it.ms - a.it.ms);
        for (const x of items) {
          const seg = blk.segs.slice().reverse().find(s => s.start <= x.it.ms); if (!seg || x.it.e - seg.start > seg.node.nodeValue.length) continue;
          try { r.setStart(seg.node, x.it.ms - seg.start); r.setEnd(seg.node, x.it.e - seg.start); } catch (e) { continue; }
          const sp = doc.createElement('span'); const id = moves.length; moves.push({ run: x.run, k: x.k, bi });
          sp.className = 'bkm' + (x.run.square ? ' sq' : x.run.mention ? ' mention' : x.run.lone ? ' lone' : x.run.ok ? (x.run.cut && x.k >= x.run.items.length - x.run.cut ? ' bad' : x.run.threat ? ' threat' : x.run.unsure ? ' unsure' : '') + (x.run.bridged ? ' bridged' : '') + (x.run.record && !x.run.recSide ? ' rec' : '') : x.run.needsFig ? ' nofig' : x.run.bad ? ' bad' : ' nofig'); sp.dataset.m = id; if (x.run.lone) sp.title = 'lone move: hover to see it on the current board'; if (x.run.ok && x.run.chainSide) sp.title = 'side line, board from an earlier position in the text'; if (x.run.ok && x.run.record) sp.title =x.run.recSide ? 'side line, board from the game record' : 'from the game record';
          try { r.surroundContents(sp); } catch (e) { moves.pop(); continue; }
          try { const st0 = stateOf(x.run, x.k); if (st0) { const g = doc.createElement('button'); glyphSet(g, rok[bi + ':' + x.it.ms] ? 'mine' : st0, x.run); g.dataset.o = st0; g.dataset.g = id; sp.before(g); } } catch (e) { }
        }
      });
      /* under every diagram: play it, or say it has not been read yet */
      res.blocks.forEach((rb, bi) => {
        const blk = B[bi]; if (blk.kind !== 'fig') return; const ctx = res.ctxs.find(c => c.fig === blk.src), early = doc.querySelector('[data-bkb="f' + bi + '"][data-early]');
        if (!ctx) { if (early) { const h = doc.querySelector('[data-bkh="f' + bi + '"]'); early.remove(); if (h) { h.classList.remove('bkfold'); h.removeAttribute('data-bkh'); } } return; }
        const host = blk.el.closest('div,p') || blk.el, label = figLabel(B, bi, /-ocr$/.test((book && book.id) || '')), hid = 'f' + bi;
        figUrl[blk.src] = blk.el.src || blk.src;
        /* the picture folds into one line; the arrow opens it in place, the button shows the position on the board */
        const box = doc.createElement('div'); box.className = 'bkfig'; box.dataset.fh = hid; host.dataset.bkh = hid; host.classList.add('bkfold');
        const pi = posFile && posFile[blk.src], badge = badgeOf(pi, blk.src);
        box.dataset.open = '0'; box.dataset.mode = 'board'; box.dataset.lb = label;
        box.innerHTML = '<button class="bkt" data-tg="' + hid + '" title="Show or hide this diagram">&#9656; ' + label + '</button>' +
          (ctx.fen0 ? '<button data-ctx="' + ctx.id + '">&#9654; Show on the board</button><button data-sw="' + hid + '" style="display:none" title="Swap between the board and the book\'s own picture">The book\'s picture</button>' + badge : '<span class="no">position not read yet</span>') + '<button data-ed="' + esc2(blk.src) + '" title="Edit this diagram: place the pieces yourself" style="font-size:14px">&#9998; Edit</button>' +
          (ctx.puzzle && ctx.sol && !ctx.sol.inline ? '<button data-sol="' + ctx.id + '" title="Show the solution here, without leaving this page">&#128273; Solution</button>' : '') + (ctx.puzzle ? '<span class="bkdone" data-done="' + ctx.id + '"></span>' : '');
        host.before(box);
        if (early && early.dataset.early === ctx.fen0) { early.removeAttribute('data-early'); early.removeAttribute('title'); early.style.cursor = ''; box.after(early); }   // linked: its box's "Show on the board" takes over
        else { if (early) early.remove(); if (ctx.fen0) { const bd = doc.createElement('div'); bd.className = 'bkbd bkfold'; bd.dataset.bkb = hid; bd.innerHTML = miniBoard(ctx.fen0); box.after(bd); } }
      });
      /* positions the author wrote in words: an added board, marked as not in the book; the "Added boards" switch hides them all */
      res.blocks.forEach((rb, bi) => {
        const blk = B[bi]; if (!rb.textPos || !blk.el) return; let at = blk.el;
        rb.textPos.forEach((t, k) => {
          const hid = 't' + bi + '_' + k, lb = 'Added board: ' + (t.partial ? 'only the pieces named' : 'the position in the text') + ' (not in the book)';
          const box = doc.createElement('div'); box.className = 'bkfig bkadd'; box.dataset.fh = hid; box.dataset.open = '0'; box.dataset.mode = 'board'; box.dataset.lb = lb;
          box.innerHTML = '<button class="bkt" data-tg="' + hid + '" title="Show or hide this board">&#9656; ' + lb + '</button>' + (t.ctx != null ? '<button data-ctx="' + t.ctx + '">&#9654; Show on the board</button>' : '') + (t.unsure ? ' <span class="no" style="color:#b26a00" title="The squares could be read two ways. Please check it.">&#9888; check</span>' : '');
          const bd = doc.createElement('div'); bd.className = 'bkbd bkfold bkadd'; bd.dataset.bkb = hid; bd.innerHTML = miniBoard(t.fen);
          at.after(box); box.after(bd); at = bd;
        });
      });
      /* puzzles: the solution text is hidden until clicked; a far solution gets a button under its diagram that shows it in place, and a link back from the solution. Both get marked read.
         Store bookread:<id> = { sol: { block: 1 }, pz: { picture: 1 }, pct (how far the reader scrolled), pzDone, pzTotal, nb (blocks) + h (page height px): where bookmarks sit on the Library's progress bar } */
      const S = window.ChessApp && ChessApp.store, RK = 'bookread:' + book.id; let rd = {}; try { rd = (S && S.get(RK, null)) || {}; } catch (e) { } rd.sol = rd.sol || {}; rd.pz = rd.pz || {};
      const puzzles = res.ctxs.filter(c => c.puzzle && c.fig && c.of == null), ocrBook = /-ocr$/.test(book.id || '');
      const solBlocks = c => { const o = [c.sol.bi]; for (let j = c.sol.bi + 1; j < B.length && j < c.sol.bi + 6 && B[j].kind === 'para' && !/^\s*\d{1,4}[.)]\s+\S/.test(B[j].text || ''); j++) o.push(j); return o; };
      const prog = () => { progTxt = (rd.pct ? 'Read ' + rd.pct + '%' : '') + (puzzles.length ? (rd.pct ? ' · ' : '') + 'puzzles seen ' + Object.keys(rd.pz).length + ' of ' + puzzles.length : ''); chip(); };
      const saveRd = () => { rd.pzDone = Object.keys(rd.pz).length; rd.pzTotal = puzzles.length; rd.nb = B.length; try { rd.h = doc.documentElement.scrollHeight; } catch (e) { } try { if (S) S.set(RK, rd); } catch (e) { } prog(); };
      const markDone = c => { rd.pz[c.fig] = 1; if (c.sol) solBlocks(c).forEach(j => { rd.sol[j] = 1; const el = B[j].el; if (el) el.classList.remove('bksol'); }); doc.querySelectorAll('[data-done="' + c.id + '"]').forEach(s => { s.textContent = '✓ read'; }); saveRd(); };
      if (rd.nb !== B.length) { rd.nb = B.length; try { rd.h = doc.documentElement.scrollHeight; if (S) S.set(RK, rd); } catch (e) { } }
      puzzles.forEach(c => {
        if (rd.pz[c.fig]) doc.querySelectorAll('[data-done="' + c.id + '"]').forEach(s => { s.textContent = '✓ read'; });
        if (!c.sol || !B[c.sol.bi].el) return;
        if (!rd.pz[c.fig]) solBlocks(c).forEach(j => { const el = B[j].el; if (el && !rd.sol[j]) { el.classList.add('bksol'); el.dataset.bksol = c.id; } });
        if (!c.sol.inline && c.bi != null) { const a = doc.createElement('a'); a.className = 'bkback'; a.dataset.fig = c.id; a.textContent = '⇧ ' + figLabel(B, c.bi, ocrBook); B[c.sol.bi].el.prepend(a); }
      });
      /* a far solution shown under its diagram: a copy of its paragraphs (the moves in it are clickable too), with a way to the real place */
      const showSol = (c, box) => {
        const host = doc.querySelector('[data-bkh="' + box.dataset.fh + '"]') || box, old = host.nextElementSibling; if (old && old.classList.contains('bkpop')) { old.remove(); return; }
        const pop = doc.createElement('div'); pop.className = 'bkpop'; const hd = doc.createElement('div'); hd.className = 'bkph'; hd.innerHTML = '<b>Solution</b> (printed later in the book) <button data-pgo="' + c.sol.bi + '">Go to it in the book</button><button data-pcl="1">Close</button>'; pop.appendChild(hd);
        solBlocks(c).forEach(j => { const el = B[j].el; if (!el) return; const cp = el.cloneNode(true); cp.classList.remove('bksol'); cp.querySelectorAll('.bkback').forEach(x => x.remove()); pop.appendChild(cp); });
        host.after(pop); markDone(c);
      };
      const puz = { markDone, showSol, prog, goTo: bi => { const el = B[bi] && B[bi].el; if (el) el.scrollIntoView({ block: 'center' }); }, toFig: c => { const ed = [...doc.querySelectorAll('[data-ed]')].find(x => x.dataset.ed === c.fig), bx = ed && ed.closest('.bkfig'); if (bx) bx.scrollIntoView({ block: 'center' }); } };
      { const win = fr.contentWindow; let pt = null; win.addEventListener('scroll', () => { if (pt) return; pt = setTimeout(() => { pt = null; const d = doc.documentElement, p = Math.min(100, Math.round(100 * (win.scrollY + win.innerHeight) / Math.max(1, d.scrollHeight))); let ch = false; if (p > (rd.pct || 0)) { rd.pct = p; ch = true; } const tb = B.findIndex(b => b.el && b.el.getBoundingClientRect && b.el.getBoundingClientRect().bottom > 0); if (tb >= 0) { const ry = Math.max(0, Math.round(-B[tb].el.getBoundingClientRect().top)); if (rd.rb !== tb || rd.ry !== ry) { rd.rb = tb; rd.ry = ry; ch = true; } } if (ch) saveRd(); }, 800); }); }
      const nOk = res.blocks.reduce((a, b) => a + b.runs.filter(r => r.ok).length, 0), nFig = res.blocks.reduce((a, b) => a + b.runs.filter(r => r.needsFig).length, 0), nBad = res.blocks.reduce((a, b) => a + b.runs.filter(r => r.bad).length, 0);
      const nBridged = res.blocks.reduce((a, b) => a + b.runs.filter(r => r.bridged).length, 0);
      ui.upgrade(res, moves, { nOk, nFig, nBad, nBridged, puz, figsRead: res.ctxs.filter(c => c.fig && !c.sol && figs[c.fig]).length, figsAll: res.ctxs.filter(c => c.fig && !c.sol).length });   // the panel wired before the link gets the result in place: nothing wired twice, nothing the user opened is closed
    };
    fetch(base + 'positions.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(srv => {
      let loc = {}; try { const S = window.ChessApp && ChessApp.store; if (S) loc = S.get('bookpos:' + book.id, {}) || {}; } catch (e) { }
      const all = Object.assign({}, srv); Object.keys(loc).forEach(k => { if (!all[k] || all[k].by === 'scan' || loc[k].by === 'user') all[k] = loc[k]; });     // typed-in positions beat scanned ones
      done(all);
    });
  }

  /* the dock lives inside the book page, so it scrolls with the text: a shadow root keeps the book's CSS and the app's CSS apart. The app's styles and colour variables are copied in; the stub #cbp stays (hidden) in the app */
  function dockMount(stub, doc) {
    const host = doc.createElement('div'), sr = host.attachShadow({ mode: 'open' }), css = doc.createElement('style'), panel = doc.createElement('div');
    panel.className = stub.className; host.id = 'bkdockhost'; sr.append(css, panel); doc.documentElement.appendChild(host);
    const sync = () => {
      let t = ''; const names = new Set();
      for (const sh of document.styleSheets) try { for (const r of sh.cssRules) { t += r.cssText; if (r.style) for (const n of r.style) if (n.startsWith('--')) names.add(n); } } catch (e) { }
      css.textContent = t; const cs = getComputedStyle(document.body);
      host.style.cssText = 'all:initial;position:absolute;left:0;top:0;z-index:1000'; host.style.fontFamily = cs.fontFamily; host.style.fontSize = cs.fontSize; host.style.lineHeight = cs.lineHeight; host.style.color = cs.color;
      names.forEach(n => host.style.setProperty(n, cs.getPropertyValue(n)));
    };
    sync(); return { panel, host, sync };
  }
  /* the board panel beside the book */
  function panelUI(panel, res, moves, doc, info) {
    let dockHost = null, dockSync = () => { };
    if (panel.classList.contains('bkdock')) { const m = dockMount(panel, doc); panel = m.panel; dockHost = m.host; dockSync = m.sync; }
    panel.innerHTML = '<div class="bkp-ctl"><button class="ib" data-n="engine" data-ic="1" aria-pressed="false" title="Engine analysis on this board: best lines, score and why (off by default)" aria-label="Engine analysis">' + (window.EngineTerm ? EngineTerm.icon : 'Engine') + '</button><button class="ib" data-n="big" title="Make the board large (Esc or a click outside brings it back)">&#10530;</button><button class="ib" data-n="hide" title="Close the board">&#215;</button></div><div class="bkp-bd"></div><div class="bkp-confirm"></div><div class="bkp-scan" style="display:none"><button class="ib" data-n="scan">&#9656; The book\'s picture</button><img alt="The book\'s picture of this position" style="display:none;max-width:100%;margin-top:4px;border:1px solid var(--line)"></div>' +
      '<div class="row bkp-nav" style="gap:4px;justify-content:center"><button class="ib" data-n="first" title="Start">&#9198;</button><button class="ib" data-n="back" title="Back">&#9664;</button><button class="ib" data-n="play" title="Play">&#9654; Play</button><button class="ib" data-n="fwd" title="Forward">&#9654;</button><button class="ib" data-n="last" title="End">&#9197;</button><button class="ib" data-n="flip" title="Flip the board">&#8645;</button></div><div class="small bkp-cap"></div><div class="row bkp-pg" style="display:none;gap:6px;justify-content:center;align-items:center"><button class="ib" data-n="pgp" title="Previous page (or the left arrow key in the book)">&#9664; Page</button><span class="small bkp-page"></span><button class="ib" data-n="pgn" title="Next page (or the right arrow key in the book)">Page &#9654;</button></div>' +
      '<div class="small bkp-note"></div><div class="bkp-eng"></div><div class="bkp-card"></div><div class="bkp-rep"></div>';
    /* the tools live in the reader's top bar (#cbtools, made by books.js); without it they fall back to the end of the panel */
    const tools = document.getElementById('cbtools') || panel;
    const TB = '<div class="bkp-tb"><button class="ib" data-n="toc" title="The book\'s contents">&#9776; Contents</button>' + "<button class=\"ib\" data-n=\"view\" title=\"How the book is shown: one long scroll, pages (left and right), or lessons (its chapters with boards and lines to play)\">View: scroll</button>" + '<span class="bkp-bmw">' + "<button class=\"ib\" data-n=\"mark\" title=\"Keep a bookmark at the place you are reading\">&#128278; Bookmark</button>" + '<button class="ib" data-n="marks" title="Your bookmarks in this book">&#9662;</button><div class="small bkp-marks bkp-pop" style="display:none"></div></span>' + "<button class=\"ib\" data-n=\"engine\" title=\"The app\\'s own engine shows its best move and score for the board. Off by default.\">Engine: off</button>" + "<button class=\"ib\" data-n=\"lessons\" title=\"Turn this book\\'s chapters into lessons in Academy > Courses\">&#127891; Make lessons</button>" + "<button class=\"ib\" data-n=\"pset\" title=\"Save every read diagram of this book as your own spaced-repetition puzzle set (Puzzles > Puzzle sets)\">&#129513; Make a puzzle set</button>" + '<span class="bkp-mw"><button class="ib" data-n="tools" title="More: scan diagrams, fix a position, report, translate and the rest">&#8943; Tools</button><div class="bkp-menu bkp-pop" style="display:none">' + "<button class=\"ib\" data-n=\"scandia\" id=\"bkscanitem\" title=\"Read the diagram pictures with the offline scanner\">Scan diagrams</button><button class=\"ib\" data-n=\"bsave\" id=\"bkshsave\" title=\"Writes the board of every diagram to a file you can give to someone with the same book. No book text, no pictures, no links.\">Save boards to a file</button><button class=\"ib\" data-n=\"bload\" id=\"bkshload\" title=\"Checks every board in the file against your own copy of the book. Only boards that play better are taken. Your typed boards are never replaced.\">Load boards from a file</button><button class=\"ib\" data-n=\"fix\" title=\"Correct the pieces on this diagram. The scanner learns from it and re-reads the others.\">&#9998; Fix this position</button><button class=\"ib\" data-n=\"setup\" title=\"Set up any position on the board\">Set up position</button><button class=\"ib\" data-n=\"report\" title=\"Tell us this position or move is wrong\">&#9873; Report a mistake</button><button class=\"ib\" data-n=\"bench\" title=\"Test run of the scanner in a new tab. Starts fresh, saves nothing.\">Run bench</button><button class=\"ib\" data-n=\"recpgn\" title=\"Pick a PGN file with the games of this book. The moves are checked against the games, and a line that fits is linked from the game. The file is remembered on this device.\">Add game records (PGN)</button><button class=\"ib\" data-n=\"added\" title=\"Boards the app made from positions the author wrote out in words. Off = the book as the author printed it.\">Added boards: on</button><button class=\"ib\" data-n=\"folds\" title=\"Open or fold every diagram in the book\">Open all diagrams</button><button class=\"ib\" data-n=\"course\" title=\"Plain readable text with the diagrams beside it\">Original look</button><button class=\"ib\" data-n=\"bboard\" title=\"Where the board shows: inside the page at the diagram you click, or on its own pinned (bottom of the screen on a phone, a column at the right on a computer)\">Board: in the page</button><button class=\"ib\" data-n=\"confirm\" title=\"When the scan was not sure about a square of a diagram, ask you about it right at that diagram, one square at a time.\">Ask about unsure squares: on</button>" + '</div></span></div>';
    if (tools === panel) panel.insertAdjacentHTML('beforeend', TB); else tools.innerHTML = TB;
    const q = s => panel.querySelector(s) || tools.querySelector(s);
    /* the dock (board frame, nav, caption) and the engine terminal wear the book page's own colours: paper = light dock, a dark book theme = dark dock */
    const dockTheme = () => { try { const cs = x => doc.defaultView.getComputedStyle(x), rgb = c => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c); return m && (m[4] == null || +m[4] > .05) ? [+m[1], +m[2], +m[3]] : null; };
      const bg = rgb(cs(doc.body).backgroundColor) || rgb(cs(doc.documentElement).backgroundColor) || [255, 255, 255], fg = rgb(cs(doc.body).color) || [20, 20, 20], a = al => 'rgba(' + fg.join(',') + ',' + al + ')';
      const P = (k, v) => panel.style.setProperty(k, v); P('--panel', 'rgb(' + bg.join(',') + ')'); P('--text', 'rgb(' + fg.join(',') + ')'); P('--line', a(.22)); P('--mute', a(.65)); P('--panel2', a(.08)); P('--hair', a(.16)); P('--card', a(.05)); panel.style.background = 'rgb(' + bg.join(',') + ')'; panel.style.color = 'rgb(' + fg.join(',') + ')'; } catch (e) { } };
    dockTheme();
    /* BookRank: which fixes win the most lines (upper bounds, said so). Missing file = everything as before. "Looks right" lines are read fresh from the store each time. */
    const rkNow = () => { try { if (!window.BookRank) return null; let rk = {}; try { rk = ChessApp.store.get('bookrunok:' + info.book.id, {}) || {}; } catch (e) { } return BookRank.rank(res, info.posFile, { rok: rk }); } catch (e) { return null; } };
    let ckOrder = (() => { try { const v = ChessApp.store.get('bookcheckorder', null); if (v === 'size' || v === 'page') return v; } catch (e) { } return window.BookRank && BookRank.CFG.order === 'page' ? 'page' : 'size'; })();   // Next to check: 'size' = biggest first, 'page' = page order; per viewer
    const ckWord = () => 'Order: ' + (ckOrder === 'size' ? 'biggest first' : 'page order');
    const rkSay = rk => { if (!rk) return ''; const T = rk.toTarget, pc = Math.round(100 * BookRank.CFG.target); return ' · ' + rk.ok + ' of ' + rk.denom + ' counted lines are linked. ' + (T.reached ? (T.fixes ? 'The biggest fixes first: about ' + T.fixes + (T.fixes === 1 ? ' fix' : ' fixes') + ', if every fix works fully, could take the book to ' + pc + '%.' : pc + '% of the lines are linked.') : 'Fixing boards alone cannot take this book past about ' + Math.floor(100 * T.best) + '%.'); };
    let rk0 = null, linkSt = 'linking';   // linkSt: 'linking' until upgrade() brings the result, 'failed' when the link failed, then 'done'
    const stillLinking = () => { A.toast(linkSt === 'failed' ? 'The moves could not be linked, so this is not available.' : 'Still linking the moves. This works when that is done.'); };
    if (!(window.BookScan && info.scanEnv.figs.length)) { const x = q('#bkscanitem'); if (x) x.style.display = 'none'; } else if (BookScan.pending) ownPgn(info.scanEnv).then(e => { try { BookScan.pending(e); } catch (e2) { } });   // an unfinished scan offers to go on
    { const sv = q('#bkshsave'), ld = q('#bkshload'); if (!(window.BookShare && BookShare.available(info))) { if (sv) sv.style.display = 'none'; if (ld) ld.style.display = 'none'; } }   // save/load boards as a file (book-share.js): needs the scanner pieces
    if (!doc.getElementById('bktocbox')) { const x = q('[data-n="toc"]'); if (x) x.style.display = 'none'; }
    /* the parts that need the link result: run once by upgrade() */
    const linked = () => {
    rk0 = rkNow();
    if (info.sum) info.sum(info.nOk + ' lines linked' + (rk0 ? ' (' + rk0.pct + '%)' : '') + (info.nBad ? ' · ' + info.nBad + ' to check' : ''), info.nOk + ' move lines linked' + (info.nFig ? ' · ' + info.nFig + ' have no diagram to start from (' + info.figsRead + ' of ' + info.figsAll + ' diagrams read)' : '') + (info.nBad ? ' · ' + info.nBad + ' could not be followed (to check)' : '') + (info.nBridged ? ' · ' + info.nBridged + ' gaps filled' : '') + rkSay(rk0));
    { const mn = q('.bkp-menu'); if (mn) mn.insertAdjacentHTML('beforeend', '<button class="ib" data-n="nextprob" title="Jump to the next line or diagram that needs a look. Read first, check later: nothing here blocks reading.">Next to check &#9656;</button><button class="ib" data-n="glyphs" title="Which symbols show beside the move lines: all, only the ones to check, or none">Symbols: all</button>' + (rk0 ? '<button class="ib" data-n="chkorder" title="Next to check goes biggest fix first, or in page order. Remembered.">' + ckWord() + '</button>' : ''));   // Leif Nov 9: a problem never stands in the way of reading
      const cs = document.getElementById('cbstat'); if (cs && (info.nBad || info.nFig || (rk0 && rk0.items.length))) { cs.style.cursor = 'pointer'; cs.onclick = () => nextProb(); } }
    /* the lines window (book-lines.js): every line grouped by diagram, in the panel under the board. Closed by default; Tools > Lines. It never gets the reader's board (the reader owns it): a click in the window clicks the same move in the text. */
    try { if (panel.__bkl) { try { panel.__bkl.inst.destroy(); } catch (e) { } panel.__bkl = null; }
      const mn = q('.bkp-menu'); if (mn && window.BookLines && window.MoveTree && window.MovePanel) {
        const S = window.ChessApp && ChessApp.store, phone = () => window.innerWidth <= 560, st = { inst: null }; panel.__bkl = st;
        const owner = () => { try { return MoveTree.owners(res); } catch (e) { return []; } };
        const spanOf = (bi, ms) => { const i = moves.findIndex(m => m.bi === bi && m.k === 0 && m.run.items && m.run.items[0].ms === ms); return i < 0 ? null : doc.querySelector('[data-m="' + i + '"]'); };
        const go = on => {
          if (!on) { if (st.inst) { try { st.inst.destroy(); } catch (e) { } st.inst = null; } if (st.host) st.host.style.display = 'none'; }
          else {
            if (!st.host) { st.host = document.createElement('div'); st.host.className = 'bkl-host'; panel.appendChild(st.host); }
            st.host.style.display = '';
            if (panel.classList.contains('bkp-closed')) { try { open(null); } catch (e) { panel.classList.remove('bkp-closed'); } }   // the window lives in the panel: a closed panel would hide it
            if (!st.inst) st.inst = BookLines.mount(st.host, { res, blocks: info.B, compact: true,
              onJump: ref => { const b = info.B[ref.bi]; if (b && b.el && b.el.scrollIntoView) b.el.scrollIntoView({ block: 'center' }); },
              onOpen: (g, l) => { const sp = l ? spanOf(l.ref.bi, l.ref.ms) : g && doc.querySelector('[data-ctx="' + g.ctxId + '"]'); if (sp && sp.click) sp.click(); else if (g && g.bi != null && info.B[g.bi] && info.B[g.bi].el) info.B[g.bi].el.scrollIntoView({ block: 'center' }); } });
          }
          try { size(); place(); } catch (e) { }   // the dock is laid out again with or without the lines column
          const b = q('[data-n="bklines"]'); if (b) b.textContent = on ? 'Lines: on' : 'Lines';
        };
        mn.insertAdjacentHTML('beforeend', '<button class="ib" data-n="bklines" title="List every line of the book with its diagram and whether it linked. Off by default.">Lines</button>');
        const lb = q('[data-n="bklines"]');
        if (lb) lb.addEventListener('click', e => { e.stopPropagation(); mn.style.display = 'none'; const on = !st.inst; go(on); try { if (S) S.set('bookreader:lines', on); } catch (e2) { } });
        let was = false; try { was = !!(S && S.get('bookreader:lines', false)); } catch (e) { }
        if (was && !phone()) setTimeout(() => go(true), 0);   // a phone only gets it by the button
        doc.addEventListener('click', e => { if (!st.inst) return; const sp = e.target.closest && e.target.closest('.bkm'); if (!sp || sp.classList.contains('lone')) return; const mv = moves[+sp.dataset.m]; if (!mv || !mv.run || mv.run.square || mv.run.mention || !mv.run.items || !mv.run.items.length) return;
          const rc = mv.run.ctx == null || !res.ctxs[mv.run.ctx] ? null : mv.run.ctx, ow = owner(); try { st.inst.show(rc == null ? null : (ow[rc] == null ? rc : ow[rc]), mv.bi + ':' + mv.run.items[0].ms); } catch (e2) { } });
        try { doc.defaultView.addEventListener('pagehide', () => { try { st.inst && st.inst.destroy(); } catch (e) { } st.inst = null; }); } catch (e) { }
      } } catch (e) { console.warn('book lines', e); }
    { const tr = document.getElementById('cbtr'), mn = q('.bkp-menu'); if (tr && mn) mn.appendChild(tr); }   // Translate stays last in the Tools menu
    };
    { const tr = document.getElementById('cbtr'), mn = q('.bkp-menu'); if (tr && mn) mn.appendChild(tr); }   // Translate moves into the Tools menu
    const board = new ChessUI.Board(q('.bkp-bd')); let line = null, cur = 0, flipped = false, timer = null, onSpan = null;
    /* the board must never be wider than its panel: shrink it to fit now, when it redraws, and when the window or panel changes */
    { const bd = q('.bkp-bd'), fit = () => { const el = bd.firstElementChild; if (!el) return; el.style.zoom = 1; const w = Math.max(el.offsetWidth, el.scrollWidth), a = bd.clientWidth; if (a > 40 && w > a + 1) el.style.zoom = (a / w).toFixed(3); }; let lw = 0;
      fit(); try { new MutationObserver(fit).observe(bd, { childList: true }); if (window.ResizeObserver) new ResizeObserver(() => { if (panel.clientWidth !== lw) { lw = panel.clientWidth; fit(); } }).observe(panel); } catch (e) { } window.addEventListener('resize', () => { requestAnimationFrame(fit); setTimeout(fit, 150); }); }
    /* the board dock: this panel floats over the iframe, exactly on the diagram the shown line starts from (anc = { el, mode: 'over' the diagram | 'under' a paragraph }).
       The diagram gets the dock's height as min-height (or a spacer goes under the paragraph) so the text is not covered; bigOn = enlarged and centred */
    let anc = null, held = null, heldOver = false, spacer = null, bigOn = false;
    /* Board: 'page' = the dock floats over the clicked diagram; 'separate' = pinned (phone: bottom of the screen, computer: column at the right). Unset = by screen size */
    const bbGet = () => { try { const v = ChessApp.store.get('bookboard', null); if (v === 'page' || v === 'separate') return v; } catch (e) { } return innerWidth <= 560 ? 'separate' : 'page'; };
    let sep = bbGet() === 'separate'; const isPhone = () => (doc.defaultView ? doc.defaultView.innerWidth : innerWidth) <= 560;
    const size = () => {
      if (!doc.defaultView) return;   // the page was reloaded (a scan part, a fix): this old copy is gone
      const fh = doc.defaultView.innerHeight; let w;
      if (bigOn) w = Math.min(doc.defaultView.innerWidth * 0.9, fh - (panel.offsetHeight - q('.bkp-bd').offsetHeight) - 40);   // everything under the board (nav, caption, note) is subtracted
      else if (sep) { const W = doc.defaultView.innerWidth; w = isPhone() ? Math.min(520, W - 30, Math.round(fh * 0.45)) : Math.min(420, Math.round(W * 0.32), Math.round(fh * 0.7)); }
      else { const e = anc && anc.el; w = Math.min(520, e ? (anc.mode === 'over' ? e.offsetWidth : Math.round(e.offsetWidth * (e.offsetWidth < 500 ? 0.94 : 0.65))) : 420, Math.round(fh * 0.7)); }   // a phone-narrow column: nearly full width
      w = Math.max(160, Math.round(w));
      /* the lines window (Tools > Lines): beside the board on a wide window (the board gives way, never under 240), under it on a phone; the dock stays inside the window */
      let lw = 0, stack = false; const LN = panel.__bkl;
      panel.classList.toggle('bkp-lstack', !!(LN && LN.inst && !bigOn && isPhone()));   // set first, so the height left under the board is measured as it will be
      if (LN && LN.inst && !bigOn) {
        const vw = doc.documentElement.clientWidth || doc.defaultView.innerWidth, rest = panel.offsetHeight - q('.bkp-bd').offsetHeight - (LN.host && LN.host.offsetHeight && doc.defaultView.getComputedStyle(LN.host).position !== 'absolute' ? LN.host.offsetHeight + 4 : 0);
        if (isPhone()) { stack = true; w = Math.max(248, Math.min(w, vw - 24, fh - rest - 260 - 16)); panel.style.setProperty('--lh', Math.max(200, Math.min(340, fh - rest - w - 16)) + 'px'); }
        else { lw = 300; if (w + 22 + lw > vw - 8) lw = 220; if (w + 22 + lw > vw - 8) w = vw - 8 - 22 - lw; w = Math.max(248, Math.min(w, fh - rest - 16)); }
      }
      panel.classList.toggle('bkp-2col', lw > 0); panel.classList.toggle('bkp-lstack', stack); panel.style.setProperty('--lw', lw + 'px');
      q('.bkp-bd').style.setProperty('--csz', Math.max(20, Math.floor(w / 8 - 1)) + 'px'); panel.style.width = (w + 10 + (lw ? lw + 12 : 0)) + 'px';
    };
    size(); addEventListener('resize', size);
    const scan = q('.bkp-scan'), scanImg = scan.querySelector('img'), scanBtn = scan.querySelector('button'); let scanOpen = false;
    const showScan = () => { const u = line && line.fig && info.figUrl[line.fig]; scan.style.display = u ? '' : 'none'; if (u && scanImg.getAttribute('src') !== u) scanImg.src = u; scanImg.style.display = u && scanOpen ? '' : 'none'; scanBtn.innerHTML = (scanOpen ? '&#9662; ' : '&#9656; ') + 'The book\'s picture'; };
    /* unsure squares: when the scan was not sure about a square, ask about it, one square at a time, at that diagram (box) and in the panel; switch 'bookconfirm', default on */
    if (!document.getElementById('bkcfcss')) { const s = document.createElement('style'); s.id = 'bkcfcss'; s.textContent = BKB + CARDCSS; document.head.appendChild(s); }
    const skipped = new Set(), savedAt = {}; let confirmOn = true;   // skipped: "src+square" not asked again this session
    const boxesOf = src => [...doc.querySelectorAll('.bkfig[data-fh]')].filter(bx => { const ed = bx.querySelector('[data-ed]'); return ed && ed.dataset.ed === src; });
    const persistPi = (src, pi) => {   // a diagram's entry saved: the store always, the book's positions.json when the server answers
      try { const S = window.ChessApp && ChessApp.store; if (S) { const o = S.get('bookpos:' + info.book.id, {}) || {}; o[src] = pi; S.set('bookpos:' + info.book.id, o); } } catch (e) { }
      try { fetch('/api/books/positions', { method: 'POST', body: JSON.stringify({ book: info.book.id, positions: { [src]: pi } }) }).catch(() => { }); } catch (e) { }
    };
    /* the answer is saved: fix the diagram's FEN, store it, redraw its mini board and, if the panel shows its start, that too */
    const preAns = {};
    const redrawFig = (src, old) => {   // the fixed FEN on its mini boards (early ones too) and badge; old: the FEN before; returns the shown start before
      const pi = info.posFile[src], fp = f => f.split(' ')[0];
      const c = res.ctxs.find(x => x.fig === src), turned = !!(c && c.fen0 && fp(c.fen0) !== fp(old) && fp(c.fen0) === fp(turnFen(old))), was = turned ? turnFen(old) : old, disp = turned ? turnFen(pi.fen) : pi.fen;
      boxesOf(src).forEach(bx => { const bd = doc.querySelector('[data-bkb="' + bx.dataset.fh + '"]'); if (bd) bd.innerHTML = miniBoard(disp); const bg = bx.querySelector('.bkbadge'); if (bg) bg.outerHTML = badgeOf(pi, src); });
      doc.querySelectorAll('.bkbd[data-early]').forEach(bd => { const b = info.B[+bd.dataset.bkb.slice(1)]; if (b && b.src === src) { bd.innerHTML = miniBoard(disp); bd.dataset.early = disp; } });
      if (c && c.fen0) c.fen0 = withPlace(c.fen0, fp(disp));
      return was;
    };
    const answer = (src, sq, p, auto) => {   // auto: settled by the moves under the diagram (res.figFixes), not by the user
      const pi = info.posFile[src], old = pi.fen, fp = f => f.split(' ')[0];
      pi.fixes = Object.assign(pi.fixes || {}, { [sq]: p }); pi.fen = setSq(old, sq, p); pi.unsureSq = pi.unsureSq.filter(s => s !== sq); pi.unsure = pi.unsureSq.length;
      persistPi(src, pi);
      try { if (!auto && window.ProgSources) ProgSources.give('book', { skills: { vision: 1, study: 0.5 }, difficulty: 0.3, score: 1, itemId: info.book.id + ':sq:' + src + ':' + sq }); } catch (e) { }
      /* the board the book shows may be the diagram turned round (the app picks the side the moves agree with) */
      if (linkSt !== 'done' && !(src in preAns)) preAns[src] = old;   // answered while linking: upgrade() redraws it on the linked boxes
      const was = redrawFig(src, old);
      savedAt[src] = 1; setTimeout(() => { delete savedAt[src]; [doc, document, panel].forEach(d => d.querySelectorAll('.bksv').forEach(x => x.remove())); }, 2500);
      refresh(src);
      if (line && line.fig === src && line.fens && line.fens[0]) {
        if (cur === 0 && fp(line.fens[0]) === fp(was)) { line.fens[0] = withPlace(line.fens[0], fp(disp)); show(); }   // shortcut: the moves are not re-linked until the book is reopened
        else q('.bkp-note').textContent = 'The diagram was corrected; the moves re-link when you reopen the book';
      }
      if (!pi.unsureSq.length && window.BookScan && BookScan.applyFixes) { try { BookScan.applyFixes(info.scanEnv, src, pi.fixes); } catch (e) { } }
    };
    /* the card for the first square of this diagram that has no answer yet (null when none, or when the setting is off) */
    const picOf = src => { const u = src && info.figUrl && info.figUrl[src]; return u ? '<div class="bkcfpic"><img src="' + esc2(abs(u)) + '" alt="The book\'s picture of this diagram"><div class="no">The book\'s picture</div></div>' : ''; };   // the book's own picture, next to the app's board in a card
    const confirmCard = (src, d = doc) => {
      const pi = info.posFile && info.posFile[src]; if (!confirmOn || !pi || !pi.fen || !pi.unsureSq) return null;
      const fx = pi.fixes || {}, sq = pi.unsureSq.find(s => /^[a-h][1-8]$/.test(s) && fx[s] === undefined && !skipped.has(src + s)), el = d.createElement('div');
      el.className = 'bkcf';
      if (!sq) { if (!savedAt[src]) return null; el.className += ' bksv'; el.textContent = 'Saved.'; return el; }
      const cp = sqAt(pi.fen, sq), ask = cardAsk(cp, pi.unsureAlt && pi.unsureAlt[sq], pi.unsureWhy && pi.unsureWhy[sq], sq);   // what to ask follows the test that made the square unsure
      const bt = (k, t, ttl) => '<button data-cf="' + k + '"' + (ttl ? ' title="' + ttl + '"' : '') + '>' + t + '</button>';
      const pcs = ['PNBRQK', 'pnbrqk'].map(r => '<div>' + [...r].map(ch => bt(ch, '<span class="' + (ch === ch.toUpperCase() ? 'w' : 'k') + '">' + GL[LETS.indexOf(ch.toLowerCase()) + 1] + '</span>', pName(ch))).join('') + '</div>').join('');
      el.innerHTML = '<div class="bkcfb">' + miniBoard(pi.fen) + '</div>' + picOf(src) + '<div class="bkcft">' + (savedAt[src] ? '<div class="no bksv">Saved.</div>' : '') +
        ask.text + '<div>' + ask.btns.map(x => bt(x[0], x[1])).join('') + bt('other', 'Other piece&#8230;') + bt('skip', 'Skip') + bt('edit', '&#9998; Fix the whole diagram&#8230;', 'More than one square is wrong: place every piece yourself in the editor and save') +
        '</div><div class="bkcfp" style="display:none">' + pcs + '</div></div>';
      const cell = el.querySelectorAll('.bkb i')[(8 - +sq[1]) * 8 + sq.charCodeAt(0) - 97]; if (cell) cell.classList.add('cf');
      el.onclick = ev => {
        const b = ev.target.closest('[data-cf]'); if (!b) return; const k = b.dataset.cf;
        if (k === 'other') { const pr = el.querySelector('.bkcfp'); pr.style.display = pr.style.display === 'none' ? '' : 'none'; }
        else if (k === 'skip') { skipped.add(src + sq); refresh(src); }
        else if (k === 'edit') editFig(src);                   // the whole diagram is wrong: the editor, with "Save and re-read the book"
        else answer(src, sq, k === 'yes' ? cp : k);   // k: 'yes', or the piece letter ('.' = empty)
      };
      return el;
    };
    /* the card inside a diagram's box, only while the box is open */
    const cardsIn = bx => {
      const ed = bx.querySelector('[data-ed]'), o = bx.querySelector('.bkcfh'); if (o) o.remove(); if (!ed || bx.dataset.open !== '1') return;
      const c = confirmCard(ed.dataset.ed, doc); if (c) { const h = doc.createElement('div'); h.className = 'bkcfh'; h.appendChild(c); bx.appendChild(h); }
    };
    /* the card in the panel, for the diagram the shown line starts from; it is drawn again only when that diagram changes (so stepping or Play does not close it) */
    const showCard = force => {
      const h = q('.bkp-card'), src = (line && line.fig) || ''; if (!force && h.dataset.src === src) return; h.dataset.src = src; h.textContent = '';
      const c = src && confirmCard(src, h.ownerDocument); if (c) h.appendChild(c);
    };
    const refresh = src => { boxesOf(src).forEach(bx => cardsIn(bx)); showCard(true); };
    const setConfirm = on => {
      confirmOn = on; const b = q('[data-n="confirm"]'); if (b) b.textContent = 'Ask about unsure squares: ' + (on ? 'on' : 'off');
      try { const S = window.ChessApp && ChessApp.store; if (S) S.set('bookconfirm', on); } catch (e) { }
      doc.querySelectorAll('.bkfig[data-fh]').forEach(bx => cardsIn(bx)); showCard(true);
    };
    /* an arrow over the board that is not a played move: purple for a threat (from mv.uci), or colour col from f to t (square names); sq = a square to tint; nothing given = clear */
    const threatArrow = (mv, col, f, t, sq) => {
      const has = !!(mv || f || sq);
      const draw = () => { const el = board.el; if (!el) return; const o = el.querySelector('.bkarr'); if (o) o.remove(); if (!has || !board.arrowSvg) return;
        const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('class', 'bkarr'); sv.setAttribute('viewBox', '0 0 8 8'); sv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3';
        const a = f || (mv && mv.uci.slice(0, 2)), b = t || (mv && mv.uci.slice(2, 4)); let h = '';
        if (sq) { const i = C().sqIndex(sq), j = flipped ? 63 - i : i; h += '<rect x="' + (j & 7) + '" y="' + (j >> 3) + '" width="1" height="1" fill="#f0a020" opacity=".6"/>'; }
        if (a && b) h += board.arrowSvg({ f: C().sqIndex(a), t: C().sqIndex(b), c: col || '#7b1fa2', w: .18 });
        sv.innerHTML = h; if (getComputedStyle(el).position === 'static') el.style.position = 'relative'; el.appendChild(sv); };
      draw(); setTimeout(() => { if (has && board.el && !board.el.querySelector('.bkarr')) draw(); }, 350);   // the board may redraw after its move animation
    };
    /* views: scroll (the book as it is), compact (the same, tighter: smaller text and boards, less space), pages (one screen at a time, left and right), lessons (the chapters as lessons: text, boards, lines to play). Store bookviewmode:<id> */
    let view = 'scroll', pageW = 0;
    const CPCSS = 'body{font-size:13px!important;line-height:1.3!important;max-width:none!important;padding:6px 16px!important;margin:0!important}p,li{margin:.25em 0!important}h1,h2,h3,h4{margin:.6em 0 .2em!important;line-height:1.2!important}h1{font-size:1.35em!important}h2{font-size:1.15em!important}h3,h4{font-size:1.02em!important}img{max-height:110px!important;width:auto!important}.figcenter{margin:.2em 0!important}.pagenum{margin:.4em 0!important;font-size:11px!important}' +
      /* diagrams: a small board floated right with the text running beside it, its tools one thin row, the scan questions only in the side panel */
      '.bkbd{width:120px!important;max-width:120px!important;float:right;margin:0 0 6px 12px!important;clear:right}.bkfig{width:auto!important;max-width:none!important;margin:.15em 0!important;padding:0 4px!important;border:0!important;background:none!important;font-size:11px!important;line-height:1.5!important}' +
      '.bkfig button,.bkfig a,.bkfig .no{font-size:11px!important;padding:0 5px!important;line-height:1.5!important;min-height:0!important;margin:0 2px 0 0!important}.bkcfh,.bkfig .bkcf{display:none!important}h1,h2,h3,h4{clear:both}';
    const PGCSS = 'html,body{height:100%!important;overflow:hidden!important}body{column-gap:40px;box-sizing:border-box;padding:16px 20px!important;margin:0!important;max-width:none!important;height:100%!important}body .bkfig,body [data-bkh],body .bkbd,body .bkpop{break-inside:avoid}';
    const pageNo = () => { const el = q('.bkp-page'); if (el) el.textContent = view === 'pages' ? 'Page ' + (Math.round(doc.body.scrollLeft / (pageW + 40)) + 1) + ' of ' + Math.max(1, Math.ceil(doc.body.scrollWidth / (pageW + 40))) : ''; };
    const pageTurn = d => { const b = doc.body; b.scrollLeft = Math.max(0, Math.round(b.scrollLeft / (pageW + 40)) + d) * (pageW + 40); pageNo(); };
    const lessonsView = () => {
      if (doc.getElementById('bklessons') || !window.BookLessons) return;
      const c = BookLessons.build(info.book, info.B, res, info.figs, { added: !doc.body.classList.contains('bknoadd') }), host = doc.createElement('div'); host.id = 'bklessons';
      let h = '<h1 style="font:700 1.6em/1.3 system-ui,sans-serif">' + esc2(info.book.title) + ' as lessons</h1><p style="font:14px/1.4 system-ui,sans-serif;color:#555">' + c.lessons.length + ' lessons: the chapters that have boards or move lines. ' + esc2(c.blurb) + (c.lessons.length ? '' : ' Run "Scan diagrams" first so the diagrams become positions.') + '</p>';
      c.lessons.forEach((l, li) => {
        h += '<h2 style="font:700 1.25em/1.3 system-ui,sans-serif;margin:1.4em 0 .4em">' + (li + 1) + '. ' + esc2(l.title) + '</h2>';
        l.steps.forEach((s, si) => { h += '<div style="margin:0 0 14px">' + (s.t || '') + (s.f ? '<div class="bkbd" style="max-width:240px;margin:8px 0">' + miniBoard(s.f) + '</div>' : '') + (s.quiz ? '<button class="bklb bklq" data-l="' + li + '" data-s="' + si + '">&#9654; Try this puzzle on the board</button>' : s.line ? '<button class="bklb" data-l="' + li + '" data-s="' + si + '">&#9654; Play this line (' + s.line.length + ' moves)</button>' : s.f ? '<button class="bklb" data-l="' + li + '" data-s="' + si + '">Show on the board</button>' : '') + '</div>'; });
      });
      host.innerHTML = h; host._course = c; doc.body.appendChild(host);
    };
    /* a quiz (a puzzle in the lessons view): the panel board is free to play on, both sides, with take-back; Submit judges the first move against the book's. A miss goes to Puzzle sets ("Missed in <book>"), and the book's solution shows */
    let quiz = null;
    board.onmove = m => { if (!quiz) return; const u = board.pos.uci(m); quiz.moves.push(u); board.play(m); };
    const quizNote = () => { q('.bkp-note').innerHTML = (quiz.moves.length ? 'Your line: ' + esc2(quiz.moves.map((u, i) => (i ? '' : (quiz.fen.split(' ')[1] === 'b' ? '1... ' : '1. ')) + u).join(' ')) + ' ' : 'Play out lines on the board; when you are sure of your first move, submit it. ') + '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="ib" data-n="qundo">Take back</button><button class="ib" data-n="qreset">Start again</button><button class="pri" data-n="qsubmit">Submit my first move</button></div>'; };
    const startQuiz = b => {
      const host = doc.getElementById('bklessons'), c = host && host._course, l = c && c.lessons[+b.dataset.l], s = l && l.steps[+b.dataset.s]; if (!s || !s.quiz) return; stop(); line = null; threatArrow(null); if (term) term.setFen(null);
      quiz = Object.assign({ fen: s.f, moves: [], title: l.title }, s.quiz); flipped = s.f.split(' ')[1] === 'b'; board.set(s.f, { who: 2, flipped, anim: false, sound: false });
      q('.bkp-cap').innerHTML = '<b>Puzzle</b> · ' + (flipped ? 'Black' : 'White') + ' to move. Find the best move.'; quizNote(); showScan(); open(b);
    };
    const endQuiz = () => {
      const z = quiz; if (!z) return; quiz = null; const first = z.moves[0] || null, ok = !!(first && z.ok.includes(first));
      const P = C().Pos, p = new P().setFen(z.fen), fens = [z.fen], mvs = []; for (const u of z.line) { const m = p.fromUci(u); if (!m) break; mvs.push({ san: p.san(m), uci: u }); p.make(m); fens.push(p.fen()); }
      line = { fens, moves: mvs, n0: 1, off: z.fen.split(' ')[1] === 'b' ? 1 : 0, title: 'Puzzle solution' }; cur = Math.min(1, mvs.length); show();
      const c = res.ctxs.find(x => x.fig === z.fig && x.of == null); if (c && info.puz) info.puz.markDone(c);
      const solText = z.sol != null && info.B[z.sol] ? String(info.B[z.sol].text || '').slice(0, 700) : '';
      q('.bkp-note').innerHTML = (ok ? '<b style="color:#2e7d32">✓ Right: ' + esc2(z.san) + '.</b>' : '<b style="color:#c62828">✗ ' + (first ? 'Not ' + esc2(sanOf(z.fen, first)) + '. ' : 'No move played. ') + 'The book plays ' + esc2(z.san) + '.</b>' + (window.PuzzleSets && PuzzleSets.addMissed ? ' It is now in Puzzles > Puzzle sets > Missed in this book.' : '')) + ' Step through the solution with the arrows.' + (solText ? '<div class="small" style="margin-top:6px">' + esc2(solText) + '</div>' : '');
      if (!ok && term) { term.setFen(z.fen); term.open(); }   // analysis after a missed puzzle
      if (!ok) try { if (window.PuzzleSets && PuzzleSets.addMissed) PuzzleSets.addMissed(info.book, [{ itemId: 'ps:missed-' + PuzzleSets.slug(info.book.id) + ':' + z.fig, data: { fen: z.fen, ok: z.ok, title: 'Missed in ' + (info.book.title || info.book.id) + ' · ' + z.title.slice(0, 40) } }]); } catch (e) { }
      try { if (window.ProgSources) ProgSources.give('book', { skills: { tactics: 1, calculation: 0.5 }, difficulty: 0.5, score: ok ? 1 : 0, itemId: info.book.id + ':quiz:' + z.fig }); } catch (e) { }
    };
    const playLesson = b => {
      const host = doc.getElementById('bklessons'), c = host && host._course, l = c && c.lessons[+b.dataset.l], s = l && l.steps[+b.dataset.s]; if (!s || !s.f) return; stop(); quiz = null;
      const fens = [s.f], moves = []; if (s.line) { const P = C().Pos, p = new P().setFen(s.f); for (const u of s.line) { const m = p.fromUci(u); if (!m) break; moves.push({ san: p.san(m), uci: u }); p.make(m); fens.push(p.fen()); } }
      line = { fens, moves, n0: 1, off: s.f.split(' ')[1] === 'b' ? 1 : 0, title: 'Lesson ' + (+b.dataset.l + 1) + ': ' + l.title.slice(0, 40) }; cur = 0; open(b); show();
    };
    const setView = v => {
      view = v; const b = q('[data-n="view"]'); if (b) b.textContent = 'View: ' + v; const st = doc.getElementById('bkpgcss'); if (st) st.remove(); const sc = doc.getElementById('bkcpcss'); if (sc) sc.remove(); const nav = q('.bkp-pg'); if (nav) nav.style.display = v === 'pages' ? '' : 'none';
      doc.body.classList.toggle('bkless', v === 'lessons');
      if (v === 'pages') { pageW = Math.max(300, doc.documentElement.clientWidth - 40); const s2 = doc.createElement('style'); s2.id = 'bkpgcss'; s2.textContent = PGCSS + 'body{column-width:' + pageW + 'px}'; doc.head.appendChild(s2); doc.body.scrollLeft = 0; }
      if (v === 'lessons') lessonsView();
      if (v === 'compact') { const s3 = doc.createElement('style'); s3.id = 'bkcpcss'; s3.textContent = CPCSS; doc.head.appendChild(s3); }
      BookTheme.apply(doc);
      pageNo(); try { const S = window.ChessApp && ChessApp.store; if (S) S.set('bookviewmode:' + info.book.id, v); } catch (e) { }
    };
    doc.addEventListener('keydown', e => { if (view !== 'pages') return; if (e.key === 'ArrowRight' || e.key === 'PageDown') { pageTurn(1); e.preventDefault(); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { pageTurn(-1); e.preventDefault(); } });
    /* engine: off by default (store 'bookengine'); on, the app's own engine (chess-engine.js in a worker) gives its best move and score for the board shown */
    let engOn = false, term = null;   // engine terminal (EngineTerm, web/js/engine-term.js), off by default (store 'bookengine'); one switch: dock robot button + top-bar Engine button
    const sanOf = (fen, uci) => { try { const P = C().Pos, p = new P().setFen(fen), m = p.fromUci(uci); return m ? p.san(m) : uci; } catch (e) { return uci; } };
    const engSync = () => [...document.querySelectorAll('[data-n="engine"]'), ...panel.querySelectorAll('[data-n="engine"]')].forEach(b => { if (b.dataset.ic) { b.style.background = engOn ? 'var(--acc)' : ''; b.style.color = engOn ? 'var(--onacc)' : ''; b.setAttribute('aria-pressed', engOn ? 'true' : 'false'); } else b.textContent = 'Engine: ' + (engOn ? 'on' : 'off'); });
    const engMoveNo = () => line && line.n0 > 1 ? { moveNo: line.n0 + Math.floor((cur + line.off) / 2) } : undefined;   // the real move number when the book gave one (else the terminal shows no numbers)
    const engineEval = fen => { dockTheme(); if (term) term.setFen(fen, engMoveNo()); };
    const setEngine = on => { engOn = on; if (term) { if (on) { term.open(); if (line) term.setFen(line.fens[cur], engMoveNo()); } else term.close(); } engSync(); try { const S = window.ChessApp && ChessApp.store; if (S) S.set('bookengine', on); } catch (e) { } };
    try { const eh = q('.bkp-eng'); if (eh && window.EngineTerm) term = EngineTerm.mount(eh, { board, compact: true, onToggle: o => { engOn = o; engSync(); } }); const S = window.ChessApp && ChessApp.store; engOn = !!(S && S.get('bookengine', false)) && !!term; engSync(); if (engOn) term.open(); } catch (e) { }
    /* bookmarks: store bookmarks:<id> = [{ y, label, at }]; the label is the heading above and the first words in view */
    const MK = 'bookmarks:' + info.book.id, win = doc.defaultView; let marks = []; try { const S = window.ChessApp && ChessApp.store; marks = (S && S.get(MK, [])) || []; } catch (e) { }
    /* new marks (with window.BookMarks): { bi: block index, y, kind, label, note, title, at }; old ones have no bi/kind and show grey */
    const BM = window.BookMarks, MB = info.B || []; let pend = null, lessonHit = null, marksOpen = false; const mkKind = m => BM ? BM.kind(m.kind || 'plain') : { color: '#888' };
    const flagMarks = () => { if (!BM) return; try { if (!doc.getElementById('bkflag-css')) { const st = doc.createElement('style'); st.id = 'bkflag-css'; st.textContent = '.bkflag{box-shadow:-5px 0 0 var(--mk)!important}'; doc.head.appendChild(st); } doc.querySelectorAll('.bkflag').forEach(e => { e.classList.remove('bkflag'); e.style.removeProperty('--mk'); }); marks.forEach(m => { const el = m.bi != null && MB[m.bi] && MB[m.bi].el; if (el && el.classList) { el.classList.add('bkflag'); el.style.setProperty('--mk', mkKind(m).color); } }); } catch (e) { } };
    const drawMarks = () => { const h = q('.bkp-marks'); if (!h) return; h.innerHTML = (marks.length ? '<b>Bookmarks</b> ' + marks.map((m, i) => '<button class="ib" data-n="gomark" data-i="' + i + '" style="border-left:4px solid ' + mkKind(m).color + '" title="' + esc2(m.label + (m.note ? ' - ' + m.note : '')) + '">' + esc2(m.label.slice(0, 28)) + '</button><button class="ib" data-n="delmark" data-i="' + i + '" title="Remove this bookmark">&#10005;</button>').join(' ') : '') + (pend ? '<div><b>Mark as</b> ' + BM.KINDS.map(k => '<button class="ib" data-n="pickkind" data-k="' + k.id + '" style="border-bottom:3px solid ' + k.color + (pend.kind === k.id ? ';font-weight:bold;background:' + k.color + '33' : '') + '">' + esc2(k.label) + '</button>').join(' ') + ' <input class="bkp-mknote" placeholder="Note (optional)" value="' + esc2(pend.note || '') + '" style="width:9em"> <button class="ib" data-n="savemark">Save</button><button class="ib" data-n="cancelmark">&#10005;</button></div>' : '') + (lessonHit ? '<div><button class="ib" data-n="lessonmark">Save lesson + rate</button></div>' : ''); if (marksOpen && !h.innerHTML) h.innerHTML = '<span class="mute">No bookmarks in this book yet. Press Bookmark to keep your place.</span>'; h.style.display = pend || lessonHit || marksOpen ? '' : 'none'; flagMarks(); };
    const saveMarks = () => { try { const S = window.ChessApp && ChessApp.store; if (S) S.set(MK, marks); } catch (e) { } drawMarks(); };
    const gotoMark = m => { const el = m.bi != null && MB[m.bi] && MB[m.bi].el; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); else win.scrollTo({ top: m.y, behavior: 'smooth' }); };
    const addMark = () => { const y = win.scrollY, els = [...doc.body.querySelectorAll('h1,h2,h3,h4,p')], at = els.find(el => el.getBoundingClientRect().bottom > 0), head = els.filter(el => /^H/.test(el.tagName) && el.getBoundingClientRect().top < 0).pop(); const label = ((head ? head.textContent.trim().slice(0, 30) + ': ' : '') + (at ? at.textContent.trim().slice(0, 40) : '')).trim() || 'At ' + Math.round(100 * y / Math.max(1, doc.documentElement.scrollHeight)) + '%'; if (BM) { const bi = MB.findIndex(b => b.el && b.el.getBoundingClientRect && b.el.getBoundingClientRect().bottom > 0); pend = { bi: bi < 0 ? undefined : bi, y, label, kind: BM.KINDS[0].id, note: '' }; lessonHit = null; drawMarks(); return; } marks.push({ y, label, at: Date.now() }); saveMarks(); };
    drawMarks();
    /* a bookmark you came from is opened by attach() before linking (BookMarks.take) */
    const show1 = () => {
      quiz = null; showScan(); showCard();
      if (!line) { board.set(C().START, { flipped }); threatArrow(null); q('.bkp-cap').textContent = 'Click any move in the book.'; return; }
      q('.bkp-note').style.color = '';
      const m = line.moves[cur - 1], last = m && m.uci ? [C().sqIndex(m.uci.slice(0, 2)), C().sqIndex(m.uci.slice(2, 4))] : null;
      board.set(line.fens[cur], { flipped, last: line.threat && line.moves.length === 1 ? null : last, anim: !line.threat || line.moves.length > 1, sound: false });
      engineEval(line.fens[cur]);
      threatArrow(line.threat ? (line.moves.length === 1 ? line.moves[0] : line.moves[cur]) : null);
      const n0 = line.n0 + Math.floor((cur - 1 + line.off) / 2), blk = (cur - 1 + line.off) % 2 === 1;
      if (line.threat) {
        const one = line.moves.length === 1;
        q('.bkp-cap').innerHTML = esc(line.title) + ' · ' + (one ? '<b>threat: ' + esc(line.moves[0].san) + '</b>' : '<b>' + (m ? esc(m.san) : 'before the moves') + '</b> <span class="mute">(' + cur + '/' + line.moves.length + ', the same side moves each time)</span>');
        q('.bkp-note').textContent = one ? 'Not played: the arrow shows what the side that just moved wants to do next.' : 'The other side passes between these moves, to show the idea.';
        if (onSpan) onSpan.classList.remove('on'); onSpan = line.spans ? line.spans[one ? 0 : cur] : null; if (onSpan) onSpan.classList.add('on'); return;
      }
      q('.bkp-cap').innerHTML = esc(line.title) + ' · ' + (m ? '<b>' + n0 + (blk ? '... ' : '. ') + esc(m.san) + '</b>' : 'start position') + ' <span class="mute">(' + cur + '/' + line.moves.length + ')</span>' + (line.mainCtx ? ' <button class="ib" data-n="fullgame" title="Leave this side line and step through the whole ' + (line.mainCtx.kind === 'game' ? 'game' : 'main line') + '">' + (line.mainCtx.kind === 'game' ? 'Full game' : 'Main line') + '</button>' : '') + (line.own ? ' <button class="ib" data-n="setuprun" title="Change the board this line starts from">Change its board</button>' : '');
      const notes = [];
      if (line.numOff) notes.push('The move numbers printed here do not fit the line, so the app followed the moves on from the line just before them.');
      if (m && m.fill) notes.push('This move is not in the book: the app filled a gap of ' + (line.bridged === 1 ? 'one half-move' : (line.bridged || 'some') + ' half-moves') + ' with a legal move.');
      if (m && m.guess === 'two readings') notes.push('This move could be read two ways; the app picked the one the later moves agree with.');
      else if (m && m.guess === 'fixed') notes.push('This move was damaged in the scan ("' + m.raw + '"). The app read it as the closest legal move, ' + m.san + '.');
      else if (m && m.guess === 'recapture') notes.push('The book\'s move could mean two captures; the app took the one that recaptures.');
      q('.bkp-note').textContent = notes.join(' ');
      if (onSpan) onSpan.classList.remove('on'); onSpan = line.spans ? line.spans[cur] : null; if (onSpan) { onSpan.classList.add('on'); }
    };
    /* lone moves (VERSION 29): hovering one draws its arrow on the position the board shows now (it follows the stepping), if the move is legal there */
    let loneSp = null;
    const loneDraw = () => {
      if (!loneSp) return;
      const mv = moves[+loneSp.dataset.m], fen = line && line.fens[cur]; let u = null;
      if (fen && mv) { try { const r = window.BookNotation.parse(mv.run.items[mv.k].raw, fen); if (r.ok && r.moves.length === 1) u = r.moves[0].uci; } catch (e) { } }
      loneSp.title = !fen || u ? 'lone move: hover to see it on the current board' : 'lone move: not legal on this position';
      threatArrow(u ? { uci: u } : null, '#1565c0');
    };
    const show = () => { show1(); loneDraw(); };
    doc.addEventListener('mouseover', e => { const sp = e.target.closest && e.target.closest('.bkm.lone'); if (sp && sp !== loneSp) { loneSp = sp; loneDraw(); } });
    doc.addEventListener('mouseout', e => { const sp = e.target.closest && e.target.closest('.bkm.lone'); if (sp && sp === loneSp && !sp.contains(e.relatedTarget)) { loneSp = null; threatArrow(line && line.threat ? (line.moves.length === 1 ? line.moves[0] : line.moves[cur]) : null); } });
    const ctxTitle = c => c.kind === 'game' ? 'Game' : c.kind === 'text' ? 'Position in the text' : c.fig ? (capOf[c.fig] || 'Diagram ' + (c.fig.match(/(\d+)\D*$/) || [, ''])[1]) : 'Opening';
    /* the line a clicked move belongs to: the main line of its game/diagram if it is on it, else just that run */
    /* a line with no diagram: the reader sets up the board it starts from and the app plays the line from there.
       Kept per book in the store key bookrunfen:<id> ({ "block:offset of the line's first move": FEN }) and used again when the line is clicked. */
    let noFig = null;
    const NOFIG = 'This line has no diagram to start from: its diagram was not read, or the app could not find it. <button class="ib" data-n="setuprun" title="Place the pieces as they stand before this line. The app then plays the line from your board.">Set up its board</button>';
    /* a guess for the board of a line with none: the end of the nearest earlier read line of the same context, else a board set up for another line of the same block */
    const guessRun = mv => {
      try {
        const at = moves.indexOf(mv);
        for (let i = at - 1; i >= 0; i--) { const r2 = moves[i].run; if (r2 !== mv.run && r2.ctx === mv.run.ctx && r2.ok && r2.fens && r2.fens.length) return r2.fens[r2.fens.length - 1]; }
        for (let i = at - 1; i >= 0 && moves[i].bi >= mv.bi - 6; i--) { const r2 = moves[i].run; if (r2 !== mv.run && r2.ok && r2.fens && r2.fens.length) return r2.fens[r2.fens.length - 1]; }   // else the last position that played in the six blocks before: a line with no diagram mostly goes on from the text just above
        const rf = runFens(), own = mv.bi + ':' + mv.run.items[0].ms, k = Object.keys(rf).find(x => x !== own && x.split(':')[0] === String(mv.bi) && typeof rf[x] === 'string');
        if (k) return rf[k];
      } catch (e) { }
      return null;
    };
    /* the nearest earlier read diagram (same book, up to 30 blocks back) for a diagram that was not read */
    const guessFig = src => {
      try { const B2 = info.B || [], bi = B2.findIndex(b => b.kind === 'fig' && b.src === src); for (let i = bi - 1; i >= 0 && i >= bi - 30; i--) { const p = B2[i].kind === 'fig' && info.posFile && info.posFile[B2[i].src]; if (p && p.fen) return p.fen; } } catch (e) { }
      return null;
    };
    const GUESS = ' Starting from the position just before; change what differs.';
    const runFens = () => { try { return ChessApp.store.get('bookrunfen:' + info.book.id, {}) || {}; } catch (e) { return {}; } };
    const ownLine = (mv, fen0) => {
      const run = mv.run, first = run.items[0], key = mv.bi + ':' + first.ms, fen = fen0 || runFens()[key]; if (!fen) return null;
      try {
        const f = String(fen).split(' '); if (first.num != null) f[1] = first.black ? 'b' : 'w';   // the printed number says whose move it is
        const fens = [f.join(' ')], mvs = [], p = new (C().Pos)().setFen(fens[0]), r = window.BookNotation.parse(run.items.map(it => it.raw).join(' '), fens[0]) || {};   // the whole line at once: a move two pieces could make is settled by the moves after it
           for (const m of (r.moves || []).slice(0, run.items.length)) { const x = p.fromUci(m.uci); if (!x) break; p.make(x); mvs.push(m); fens.push(p.fen()); }
           const l = { fens, moves: mvs, n0: first.num != null ? first.num : 1, off: f[1] === 'b' ? 1 : 0, title: 'Your board' + (mvs.length < run.items.length ? ', plays ' + mvs.length + ' of ' + run.items.length + ' moves' : '') + (r.unsure ? ', a move here can be read two ways' : ''), spans: {}, own: key };
        moves.forEach((m2, i) => { if (m2.run === run && m2.k < mvs.length) l.spans[m2.k + 1] = doc.querySelector('[data-m="' + i + '"]'); });
        return l;
      } catch (e) { return null; }
    };
    /* a run flagged main is stepped on the main line only when its own boards are that line's boards (BookRank.onMain): the linker can rewrite a main line after a run linked to it, and the click then showed another position, or none (74 of 5,172 moves on three books, Nov 20). Such a run is stepped on its own boards. */
    const onMainC = new WeakMap();
    const onMain = (run, ctx) => { if (!run.main || !ctx.main) return false; if (!window.BookRank || !BookRank.onMain || !run.fens) return true; let v = onMainC.get(run); if (v === undefined) { v = BookRank.onMain(run, ctx); onMainC.set(run, v); } return v; };
    const lineFor = mv => {
      const run = mv.run, ctx = res.ctxs[run.ctx]; if (!run.ok) return null;
      const off = ctx.side0 === 'b' ? 1 : 0, ix = run.at && run.at[mv.k] != null ? run.at[mv.k] : mv.k;   // run.at: where each text item sits in run.moves (gap fills add moves)
      const fl = { bridged: run.bridged, numOff: run.numOff }, sfx = run.bridged ? ' · gaps filled' : '';
      if (onMain(run, ctx)) return Object.assign({ fens: ctx.main.fens, moves: ctx.main.moves, at: run.start + ix + 1, n0: ctx.n0 || 1, off, title: ctxTitle(ctx) + sfx, fig: ctx.fig }, fl);
      const startPly = run.start != null ? run.start : null, first = run.items[0];
      const n0 = first.num != null ? first.num : (ctx.n0 || 1), o2 = first.num != null ? (first.black ? 1 : 0) : 0;
      if (run.threat) return Object.assign({ fens: run.fens, moves: run.moves, at: run.moves.length === 1 ? 0 : ix + 1, n0, off: 0, threat: true, title: ctxTitle(ctx) + (run.moves.length === 1 ? '' : ' · threat line') + sfx, fig: ctx.fig }, fl);
      return Object.assign({ fens: run.fens, moves: run.moves, at: ix + 1, n0, off: o2, title: ctxTitle(ctx) + (run.loose ? ' · side remark' : ' · variation') + sfx, fig: ctx.fig, mainCtx: ctx.main && ctx.main.moves.length ? ctx : null }, fl);   // mainCtx: the game or diagram line this side line hangs on ("Full game" in the caption)
    };
    /* a diagram is one folded line; open, it shows the board read from it (or the book's picture when there is no board yet) and a switch to the other */
    const setFig = (bx, open) => {
      bx.dataset.open = open ? '1' : '0'; const hid = bx.dataset.fh, h = doc.querySelector('[data-bkh="' + hid + '"]'), bd = doc.querySelector('[data-bkb="' + hid + '"]'), t = bx.querySelector('[data-tg]'), swb = bx.querySelector('[data-sw]');
      const board = open && bd && bx.dataset.mode === 'board', pic = open && !board;
      if (h) h.classList.toggle('bkfold', !pic); if (bd) bd.classList.toggle('bkfold', !board);
      if (t) t.innerHTML = (open ? '&#9662; ' : '&#9656; ') + bx.dataset.lb; if (swb) { swb.style.display = open ? '' : 'none'; swb.textContent = bx.dataset.mode === 'board' ? 'The book\'s picture' : 'The board'; }
      cardsIn(bx);
    };
    const allFigs = open => doc.querySelectorAll('.bkfig[data-fh]').forEach(bx => setFig(bx, open));
    let course = false;
    const setCourse = on => {
      course = on; doc.body.classList.toggle('bkcourse', on); const b = q('[data-n="course"]'); if (b) b.textContent = on ? 'Original look' : 'Course view';
      allFigs(on); const f = q('[data-n="folds"]'); if (f) { f.dataset.o = on ? '1' : '0'; f.textContent = on ? 'Fold all diagrams' : 'Open all diagrams'; }
      try { const S = window.ChessApp && ChessApp.store; if (S) S.set('bookview', on ? 'course' : 'book'); } catch (e) { }
    };
    const setAdded = on => {
      doc.body.classList.toggle('bknoadd', !on); const b = q('[data-n="added"]'); if (b) b.textContent = 'Added boards: ' + (on ? 'on' : 'off');
      try { const S = window.ChessApp && ChessApp.store; if (S) S.set('bookadded', on); } catch (e) { }
    };
    try { const S = window.ChessApp && ChessApp.store; setAdded(!S || S.get('bookadded', true) !== false); } catch (e) { }
    /* which symbols show (Leif Nov 9): all, only the ones to check, or none; kept in the store key bookglyphs */
    let glyphMode = 'all';
    const setGlyphs = m => { glyphMode = m === 'problems' || m === 'off' ? m : 'all'; doc.body.classList.toggle('bkgq', glyphMode === 'problems'); doc.body.classList.toggle('bkgn', glyphMode === 'off'); const b = q('[data-n="glyphs"]'); if (b) b.textContent = 'Symbols: ' + (glyphMode === 'problems' ? 'to check only' : glyphMode); try { const S = window.ChessApp && ChessApp.store; if (S) S.set('bookglyphs', glyphMode); } catch (e) { } };
    try { const S = window.ChessApp && ChessApp.store; setGlyphs(S ? S.get('bookglyphs', 'problems') : 'problems'); } catch (e) { }
    try { const S = window.ChessApp && ChessApp.store; setConfirm(!S || S.get('bookconfirm', true) !== false); } catch (e) { }
    /* diagrams the linker repaired by their moves (the one position over the unsure squares the line plays from): answered like the user's answers, and marked checked */
    const figFixes = () => Object.keys(res.figFixes || {}).forEach(src => { const pi = info.posFile && info.posFile[src], fx = res.figFixes[src]; if (!pi || !pi.fen || !pi.unsureSq) return; pi.verified = true; pi.unsureSq.slice(0, 4).forEach(sq => { if (/^[a-h][1-8]$/.test(sq)) answer(src, sq, sqAt(fx.fen, sq), true); }); });   // the same first 4 squares the linker tried: each now known
    let savedView = 'scroll'; try { const S = window.ChessApp && ChessApp.store; savedView = (S && S.get('bookviewmode:' + info.book.id, 'scroll')) || 'scroll'; } catch (e) { }
    if (savedView === 'compact') setTimeout(() => setView(savedView), 300);   // lessons (built from the link result) and pages (the link reflows its columns) wait: upgrade() restores those
    show();
    /* tap-to-confirm: a red or unsure move opens a strip with the legal moves that look like the printed one; one tap is kept in bookfix:<id> ({ "block:offset": san }) and the book is read again */
    const fixStrip = (mv, sp) => {
      const h = q('.bkp-confirm'); if (!h) return; h.textContent = '';
      const run = mv.run, it = run.items && run.items[mv.k]; if (!it || run.square || run.mention || run.lone) return;
      const S = window.ChessApp && ChessApp.store, key = 'bookfix:' + info.book.id, id = mv.bi + ':' + it.ms, ix = run.at && run.at[mv.k] != null ? run.at[mv.k] : mv.k;
      let fx = {}; try { fx = (S && S.get(key, null)) || {}; } catch (e) { }
      const mine = fx[id] && run.ok && run.moves[ix] && run.moves[ix].fix;
      const nofigSrc = run.needsFig && res.ctxs[run.ctx] && res.ctxs[run.ctx].fig;
      if (!mine && !nofigSrc && !sp.classList.contains('bad') && !sp.classList.contains('unsure')) return;
      const el = h.ownerDocument.createElement('div'); el.className = 'bkcf'; h.appendChild(el);
      if (nofigSrc) {   // no diagram position: the person sets it up (saved like a typed position: store always, server when it answers), then the book is read again
        el.innerHTML = '<div class="bkcft no">No diagram position. <button data-setup="1">Set up this position</button></div>';
        el.onclick = ev => {
          if (!ev.target.closest('[data-setup]')) return;
          if (!window.SetupEditor) return q('.bkp-cap').textContent = 'The position editor did not load.';
          const gf = guessFig(nofigSrc); SetupEditor.open({ title: 'Set up this position', hint: 'Set what the picture shows.' + (gf ? GUESS : ''), fen: gf || '8/8/8/8/8/8/8/8 w - - 0 1', skipChoose: true, ref: info.figUrl && info.figUrl[nofigSrc], saveLabel: 'Save and re-read the book',
            onSave: async f => {
              const pos = { [nofigSrc]: { fen: f.split(' ')[0] + ' w - - 0 1', by: 'user', verified: true } };
              try { if (S) { const o = S.get('bookpos:' + info.book.id, {}) || {}; S.set('bookpos:' + info.book.id, Object.assign(o, pos)); S.set('bookfixy:' + info.book.id, { y: doc.defaultView.scrollY }); } } catch (e2) { }
              try { await fetch('/api/books/positions', { method: 'POST', body: JSON.stringify({ book: info.book.id, positions: pos }) }); } catch (e2) { }
              try { doc.defaultView.location.reload(); } catch (e2) { }
            } });
        };
        return;
      }
      const apply = san => {
        if (san) fx[id] = san; else delete fx[id];
        try { if (S) { S.set(key, fx); S.set('bookfixy:' + info.book.id, { y: doc.defaultView.scrollY }); } } catch (e) { }
        try { doc.defaultView.location.reload(); } catch (e) { }   // the book is read again with the stored readings (same place)
      };
      if (mine) { el.innerHTML = '<div class="bkcft">You confirmed: <b>' + esc2(fx[id]) + '</b> <button data-fx="">Undo</button></div>'; el.onclick = ev => { if (ev.target.closest('[data-fx]')) apply(''); }; return; }
      let fen = null;
      if (!run.ok) { if (run.bad && run.bad.i === mv.k) fen = run.badFen || null; }
      else if (run.cut && mv.k >= run.items.length - run.cut) { if (mv.k === run.items.length - run.cut) fen = run.fens[run.moves.length]; }
      else if (run.unsure) fen = run.fens[ix];
      if (!fen) { const fr = !run.ok && run.bad && run.bad.i != null && run.bad.i !== mv.k ? moves.findIndex(m2 => m2.run === run && m2.k === run.bad.i) : -1; el.innerHTML = '<div class="bkcft no">No known position before this move; fix the first red move of this line.' + (fr >= 0 ? ' <button data-fr="' + fr + '">Go to the first red move</button>' : '') + '</div>'; el.onclick = ev => { const b = ev.target.closest('[data-fr]'); const t = b && doc.querySelector('[data-m="' + b.dataset.fr + '"]'); if (t) { t.scrollIntoView({ block: 'center' }); t.click(); } }; return; }   // the button scrolls to the first red move of the run and opens its card
      let sans = []; try { const pos = new (C().Pos)().setFen(fen), lg = pos.legal(); sans = lg.map(m => pos.san(m, lg)); } catch (e) { }
      const raw = it.raw || sp.textContent, plain = s => s.replace(/[+#!?]/g, ''), pc = s => /^[KQRBN]/.test(s) ? s[0] : /^[a-h]/.test(s) ? 'P' : 'O', dest = s => (s.match(/[a-h][1-8]/g) || []).pop() || '';
      const near = [], add = s => { if (near.indexOf(s) < 0) near.push(s); };
      (it.alts || []).forEach(a => { const s = sans.find(x => plain(x) === plain(a)); if (s) add(s); });
      sans.forEach(s => { if (pc(s) === pc(raw) || (dest(s) && dest(s) === dest(raw))) add(s); });
      const btn = s => '<button data-fx="' + esc2(s) + '">' + esc2(s) + '</button>';
      el.innerHTML = '<div class="bkcfb">' + miniBoard(fen) + '</div><div class="bkcft">Printed: <b>' + esc2(raw) + '</b>' + (run.ok && run.moves[ix] && !run.cut ? ' (read as ' + esc2(run.moves[ix].san) + ')' : '') + '<div class="bkcfm">' + near.slice(0, 12).map(btn).join('') + '<button data-more="1">More&#8230;</button></div></div>';
      el.onclick = ev => {
        const b = ev.target.closest('[data-fx]'), m = ev.target.closest('[data-more]');
        if (b) return apply(b.dataset.fx);
        if (m) { el.querySelector('.bkcfm').innerHTML = sans.map(btn).join(''); }
      };
    };
    /* symbols: the board shows the position `fen`, then steps the printed moves `items` as far as they play; the rest is told as text */
    const playFrom = (fen, items, fig) => {
      const fens = [fen], mvs = []; let cf = fen;
      for (const it of items) {
        let r = null; try { r = window.BookNotation.parse(it.raw, cf); } catch (e) { }
        if (!r || !r.ok || r.moves.length !== 1) break;
        try { const p = new (C().Pos)().setFen(cf), x = p.fromUci(r.moves[0].uci); if (!x) break; p.make(x); cf = p.fen(); } catch (e) { break; }
        mvs.push(r.moves[0]); fens.push(cf);
      }
      const f0 = items[0] || {}; stop();
      line = { fens, moves: mvs, n0: f0.num != null ? f0.num : 1, off: f0.num != null ? (f0.black ? 1 : 0) : (fen.split(' ')[1] === 'b' ? 1 : 0), title: 'Played from here', fig }; cur = 0; show();
      q('.bkp-note').textContent = items.length ? 'Printed moves: ' + items.map(i => i.raw).join(' ') + (mvs.length < items.length ? ' (stops at ' + items[mvs.length].raw + ', which does not play here)' : '') : '';
    };
    /* the conflict card (the confirm card's look): what is wrong, the position it tried, and Looks right / Fix the board / Play from here. o = { text, fen, marks, fig, right, undo, play } */
    const conflictCard = (anchor, o) => {
      const h = q('.bkp-confirm'); if (!h) return; h.textContent = '';
      const el = h.ownerDocument.createElement('div'); el.className = 'bkcf'; h.appendChild(el);
      const bt = (k, t) => '<button data-cg="' + k + '">' + t + '</button>';
      el.innerHTML = (o.fen ? '<div class="bkcfb">' + miniBoard(o.fen) + '</div>' : '') + (o.fig ? picOf(o.fig) : '') + '<div class="bkcft">' + o.text + (o.rk || '') + '<div>' + (o.undo ? bt('undo', 'Undo') : o.right ? bt('right', '&#10003; Looks right') : '') + (o.fig ? bt('fix', '&#9998; Fix the board') : '') + (o.fen ? bt('play', '&#9654; Play from here') : '') + (o.setup ? bt('setup', 'Set up its board') : '') + (o.next ? bt('next', 'Next to check &#9656;') : '') + ((o.order || (o.next && rk0)) ? bt('order', ckWord()) : '') + '</div></div>';
      el._at = anchor;   // where on the page, for the page check (document order)
      (o.marks || []).forEach(sq => { const cell = el.querySelectorAll('.bkb i')[(8 - +sq[1]) * 8 + sq.charCodeAt(0) - 97]; if (cell) cell.classList.add('cf'); });
      el.onclick = ev => {
        const b = ev.target.closest('[data-cg]'); if (!b) return; const k = b.dataset.cg;
        if (k === 'fix') editFig(o.fig); else if (k === 'play') o.play(); else if (k === 'next') nextProb(); else if (k === 'setup') { noFig = o.setup; onTool({ target: { closest: () => ({ dataset: { n: 'setuprun' } }) } }); } else if (k === 'order') setOrder(); else { (k === 'undo' ? o.undo : o.right)(); h.textContent = ''; }
      };
      open(anchor, o.fig);
    };
    /* a symbol before a run: the problem in a sentence, the position it tried. "Looks right" is kept per book in the store key bookrunok:<id> ({ "block:offset": 1 }) and read again when the book opens */
    const runCard = gl => {
      const mv = moves[+gl.dataset.g], sp = gl.nextElementSibling; if (!mv || !sp) return;
      const run = mv.run, ctx = res.ctxs[run.ctx] || {}, fig = ctx.fig && info.posFile && info.posFile[ctx.fig] ? ctx.fig : '', pi = fig && info.posFile[fig], st = gl.dataset.s === 'mine' ? gl.dataset.o : gl.dataset.s;
      const SS = window.ChessApp && ChessApp.store, key = mv.bi + ':' + run.items[mv.k].ms, raw = esc2(run.items[mv.k].raw || sp.textContent);
      let rok = {}; try { rok = (SS && SS.get('bookrunok:' + info.book.id, null)) || {}; } catch (e) { }
      const save = () => { try { if (SS) SS.set('bookrunok:' + info.book.id, rok); } catch (e) { } };
      let text = '', fen = '', from = 0, marks = [];
      if (st === 'unsure') { const fx = (pi && pi.fixes) || {}; marks = ((pi && pi.unsureSq) || []).filter(s => /^[a-h][1-8]$/.test(s) && fx[s] === undefined); text = 'The board is not sure about ' + (marks.length ? '<b>' + marks.join(', ') + '</b> (marked)' : 'some squares') + ', so this line is played from the app\'s best guess.'; fen = run.fens && run.fens[0]; }
      else if (st === 'bad') {
        const cut = run.ok && run.cut; from = cut ? run.items.length - run.cut : run.bad && run.bad.i != null ? run.bad.i : mv.k; fen = cut ? run.fens[run.moves.length] : run.badFen;
        text = 'Move <b>' + esc2((run.items[from] || {}).raw || '') + '</b> does not play from this position' + (!cut && run.bad && run.bad.why ? ' (' + esc2(run.bad.why) + ')' : '') + '. Either the printed move or the board is wrong.';
      }
      else if (st === 'lone') { text = 'Lone move <b>' + raw + '</b>: it stands alone, so it has no position of its own. Hover it to see it on the board now.'; fen = line && line.fens && line.fens[cur]; }
      else if (st === 'rec') { text = 'This line comes from the game record' + (run.recSide ? ' (a side line)' : '') + ', not from a diagram, so the board is taken from the record.'; fen = run.fens && run.fens[0]; }
      else { text = 'This line plays through by the rules from its board.'; fen = run.fens && run.fens[0]; }
      const prob = st === 'bad' || st === 'unsure'; if (prob) probAt = gl;
      conflictCard(sp, {
        text, fen, marks, fig, next: prob,
        right: st === 'ok' ? null : () => { rok[key] = 1; save(); glyphSet(gl, 'mine', run); },
        undo: gl.dataset.s === 'mine' ? () => { delete rok[key]; save(); glyphSet(gl, st, run); } : null,
        play: () => playFrom(fen, (run.items || []).slice(from), fig)
      });
      if (gl.dataset.s === 'mine') { const t = q('.bkp-confirm .bkcft'); if (t) t.insertAdjacentHTML('afterbegin', '<div class="no">You marked this as right.</div>'); }
    };
    /* jump to the next symbol that needs a look (does not play, unsure) and open its card: after the last one visited while it is still on screen, else from the top of the screen */
    /* Contents: after each chapter, how many of its lines and diagrams need a look, or a tick when none do. Words and a symbol, never colour. Counted when Contents opens. */
    const tocMarks = box => {
      const as = [...box.querySelectorAll('a[href^="#"]')].map(a => { let h = null; try { h = doc.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); } catch (e) { } return { a, h, n: 0, p: 0 }; }).filter(x => x.h);
      let i = -1; doc.querySelectorAll('button.bkg').forEach(g => { while (i + 1 < as.length && (as[i + 1].h.compareDocumentPosition(g) & 4)) i++; if (i < 0) return; as[i].n++; if (g.dataset.s === 'bad' || g.dataset.s === 'unsure') as[i].p++; });
      as.forEach(x => { let m = x.a.querySelector('.bktm'); if (!m) { m = doc.createElement('span'); m.className = 'bktm'; x.a.appendChild(m); } m.textContent = !x.n ? '' : x.p ? ' · ' + x.p + ' to check' : ' ✓'; m.title = !x.n ? '' : x.p ? x.p + ' of the ' + x.n + ' linked lines and diagrams here need a look. You can still read it all.' : 'All ' + x.n + ' linked lines and diagrams here play by the rules.'; });
    };
    let probAt = null, probXY = null;   // probXY: where the last one was on the page, for when its button was redrawn (a diagram answer redraws its box)
    const nextProb = () => {
      if (glyphMode === 'off') setGlyphs('problems');
      if (ckOrder === 'size' && nextBig()) return;
      const list = [...doc.querySelectorAll('button.bkg-bad,button.bkg-unsure')].filter(g => g.getClientRects().length);
      const r0 = probAt && probAt.isConnected ? probAt.getBoundingClientRect() : null, here = r0 && r0.bottom > 0 && r0.top < doc.defaultView.innerHeight;
      const sy = doc.defaultView.scrollY, gone = probAt && !probAt.isConnected && probXY && probXY[0] > sy && probXY[0] < sy + doc.defaultView.innerHeight;
      const g = here ? list.find(x => probAt.compareDocumentPosition(x) & 4) : gone ? list.find(x => { const r = x.getBoundingClientRect(); return r.top + sy > probXY[0] + 1 || (Math.abs(r.top + sy - probXY[0]) <= 1 && r.left > probXY[1]); }) : list.find(x => x.getBoundingClientRect().top > 0);
      if (!g) { probAt = null; A.toast(list.length ? 'No more lines to check below here.' : 'Nothing to check in this book.'); return; }
      g.scrollIntoView({ block: 'center' }); if (g.dataset.gd) figCard(g); else runCard(g); probAt = g; { const r = g.getBoundingClientRect(); probXY = [r.top + doc.defaultView.scrollY, r.left]; }
    };
    /* Next to check, biggest first (BookRank): the fix that wins the most lines, then the next. An item is a diagram (no board, its lines do not play from it, or unsure squares) or a run of lines with no board. rkAt = the last item shown. */
    let rkAt = -1;
    const setOrder = () => { ckOrder = ckOrder === 'size' ? 'page' : 'size'; try { ChessApp.store.set('bookcheckorder', ckOrder); } catch (e) { } rkAt = -1; [...panel.querySelectorAll('[data-cg="order"],[data-n="chkorder"]'), ...tools.querySelectorAll('[data-n="chkorder"]')].forEach(b => { b.textContent = ckWord(); }); };
    const nextBig = () => {
      const rk = rkNow(), L = rk ? rk.items : []; if (!L.length) return false;
      if (rkAt + 1 >= L.length) { rkAt = -1; A.toast('That was the last big one. Switch to page order for the rest.'); return true; }
      const it = L[++rkAt], rkh = (it.gain ? '<div class="bkrk-n">' + BookRank.bound(it.gain) + '</div>' : '') + '<div class="bkrk-pos small">Item ' + (rkAt + 1) + ' of ' + L.length + ', biggest first</div>';
      const seen = el => { el.scrollIntoView({ block: 'center' }); probAt = el; const r = el.getBoundingClientRect(); probXY = [r.top + doc.defaultView.scrollY, r.left]; };
      if (it.kind === 'stretch') {
        const mv = moves.find(m => m.bi === it.bi && m.k === 0 && m.run.items[0].ms === it.ms), sp = mv && doc.querySelector('[data-m="' + moves.indexOf(mv) + '"]'); if (!sp) return nextBig();
        seen(sp); conflictCard(sp, { text: 'These lines in a row have no board. Set up the board for the first one and the rest can follow.', rk: rkh, setup: mv, next: true, order: true }); return true;
      }
      const ed = [...doc.querySelectorAll('[data-ed]')].find(x => x.dataset.ed === it.fig), bx = ed && ed.closest('.bkfig'); if (!bx) return nextBig();
      const pi = info.posFile && info.posFile[it.fig], c = res.ctxs[it.ctx] || {}, fx = (pi && pi.fixes) || {}, sqs = ((pi && pi.unsureSq) || []).filter(s => /^[a-h][1-8]$/.test(s) && fx[s] === undefined), cb = bx.querySelector('[data-ctx]'), an = bx.querySelector('.bkt') || bx;
      seen(an);
      conflictCard(an, {
        fig: it.fig, fen: c.fen0 || undefined, marks: sqs, next: true, order: true, rk: rkh,   // a diagram with no board has no mini board; Fix the board still shows
        text: it.why === 'none' ? 'This diagram has no board yet. Fix the board and the lines under it can link.' : it.why === 'unsure' ? 'The scan was not sure about <b>' + (sqs.join(', ') || 'some squares') + '</b>' + (c.fen0 ? ' (marked)' : '') + '. It may have misread ' + (sqs.length === 1 ? 'it.' : 'them.') + (it.gain ? '' : ' No line waits on this one; it only makes the lines under it sure.') : 'The lines under this diagram do not play from its board.',
        right: it.why === 'unsure' && pi && pi.fen && sqs.length ? () => sqs.forEach(sq => answer(it.fig, sq, sqAt(pi.fen, sq), true)) : null,
        play: () => cb ? cb.click() : playFrom(c.fen0, [], it.fig)
      });
      return true;
    };
    /* a symbol on a diagram's fold line */
    const figCard = gl => {
      const bx = gl.closest('.bkfig'), ed = bx && bx.querySelector('[data-ed]'), src = ed && ed.dataset.ed, pi = src && info.posFile && info.posFile[src]; if (!pi || !pi.fen) return;
      const fx = pi.fixes || {}, sqs = (pi.unsureSq || []).filter(s => /^[a-h][1-8]$/.test(s) && fx[s] === undefined), cb = bx.querySelector('[data-ctx]'), left = pi.verified ? leftOf(pi, src) : [];   // left: the moves play, these squares no move used
      probAt = gl;
      conflictCard(gl, {
        fig: src, fen: pi.fen, marks: left.length ? left : sqs, next: true,
        text: left.length ? 'The moves under this diagram play from this board, but no move uses <b>' + left.join(', ') + '</b> (marked), and the scan was not sure about ' + (left.length === 1 ? 'it' : 'them') + '. Please check against the picture.' : sqs.length ? 'The scan was not sure about <b>' + sqs.join(', ') + '</b> (marked). It may have misread them.' : pi.bad ? 'The moves under this diagram do not play from this board by the rules, so a square may be wrong.' : 'This board was a close call. Please check it against the picture.',
        right: () => { if (sqs.length) sqs.forEach(sq => answer(src, sq, sqAt(pi.fen, sq), true)); else { pi.verified = true; persistPi(src, pi); boxesOf(src).forEach(b2 => { const bg = b2.querySelector('.bkbadge'); if (bg) bg.outerHTML = badgeOf(pi, src); }); } },
        play: () => cb ? cb.click() : playFrom(pi.fen, [], src)
      });
    };
    doc.addEventListener('click', e => {
      const gl = e.target.closest && e.target.closest('.bkg'); if (gl) { if (gl.dataset.gd) figCard(gl); else runCard(gl); return; }
      if (info.puz) {   // puzzles: a hidden solution, the Solution button under a diagram, the way back, the buttons of a shown solution
        const hs = e.target.closest('.bksol'), sb = e.target.closest('[data-sol]'), bk = e.target.closest('.bkback'), go = e.target.closest('[data-pgo]'), cl = e.target.closest('[data-pcl]');
        if (hs) { const c = res.ctxs[+hs.dataset.bksol]; if (c) info.puz.markDone(c); return; }
        if (sb) { const c = res.ctxs[+sb.dataset.sol]; if (c && c.sol) info.puz.showSol(c, sb.closest('.bkfig')); return; }
        if (bk) { const c = res.ctxs[+bk.dataset.fig]; if (c) info.puz.toFig(c); return; }
        if (go) { info.puz.goTo(+go.dataset.pgo); return; }
        if (cl) { const p = cl.closest('.bkpop'); if (p) p.remove(); return; }
      }
      const lb = e.target.closest('.bklb'); if (lb) { if (lb.classList.contains('bklq')) startQuiz(lb); else playLesson(lb); return; }
      const tg = e.target.closest('[data-tg]'), sw = e.target.closest('[data-sw]');
      if (tg) { const bx = doc.querySelector('[data-fh="' + tg.dataset.tg + '"]'); if (bx) { setFig(bx, bx.dataset.open !== '1'); if (bx.dataset.open === '1') bx.scrollIntoView({ block: 'nearest' }); } return; }
      if (sw) { const bx = doc.querySelector('[data-fh="' + sw.dataset.sw + '"]'); if (bx) { bx.dataset.mode = bx.dataset.mode === 'board' ? 'pic' : 'board'; setFig(bx, true); } return; }
      const ed = e.target.closest('[data-ed]');
      if (ed) { editFig(ed.dataset.ed); return; }
      const eb = e.target.closest('.bkbd[data-early]');   // a board drawn before the link: its scanned position on the panel board, like "Show on the board"
      if (eb) { const bi = +eb.dataset.bkb.slice(1), src = info.B[bi] && info.B[bi].src; stop(); line = { fens: [eb.dataset.early], moves: [], n0: 1, off: 0, title: figLabel(info.B, bi, /-ocr$/.test(info.book.id || '')), fig: src }; cur = 0; open(eb, src); show(); return; }
      const sp = e.target.closest('.bkm'), fb = e.target.closest('[data-ctx]');
      if (fb) { const c = res.ctxs[+fb.dataset.ctx]; stop(); line = c.main ? { fens: c.main.fens, moves: c.main.moves, n0: c.n0 || 1, off: c.side0 === 'b' ? 1 : 0, title: ctxTitle(c), fig: c.fig } : { fens: [c.fen0], moves: [], n0: 1, off: 0, title: ctxTitle(c), fig: c.fig }; cur = 0; open(fb, c.fig); show(); return; }
      if (!sp || sp.classList.contains('lone')) return; const mv = moves[+sp.dataset.m]; stop(); fixStrip(mv, sp);
      /* a bare square or a move only talked about: mark it on the current board, change no position */
      if (mv.run.square || mv.run.mention) {
        if (!line) show();
        if (mv.run.square) { threatArrow(null, null, null, null, mv.run.square); q('.bkp-cap').textContent = 'Square ' + mv.run.square + ' (mentioned in the text)'; }
        else { threatArrow(null, '#616161', mv.run.mention.from, mv.run.mention.to); q('.bkp-cap').innerHTML = 'Mentioned move, not played here: ' + esc(sp.textContent); }
        q('.bkp-note').textContent = ''; open(sp, line && line.fig); return;
      }
      threatArrow(null);
      if (!mv.run.ok || (mv.run.cut && mv.k >= mv.run.items.length - mv.run.cut)) { line = null; if (mv.run.needsFig) { noFig = mv; const l = ownLine(mv); if (l && l.moves.length) { line = l; cur = Math.min(mv.k + 1, l.moves.length); reportCtx = { mv, raw: sp.textContent }; open(sp); show(); return; } if (res.ctxs[mv.run.ctx] && res.ctxs[mv.run.ctx].fig) q('.bkp-cap').textContent = 'The diagram this line starts from was not read. Set it up below and the app reads the book again.'; else q('.bkp-cap').innerHTML = NOFIG; } else if (!mv.run.ok && mv.run.badFen && mv.run.bad && mv.run.bad.i != null && mv.run.items[mv.run.bad.i]) { reportCtx = { mv, raw: sp.textContent }; open(sp); try { playFrom(mv.run.badFen, mv.run.items.slice(mv.run.bad.i), ''); q('.bkp-cap').insertAdjacentHTML('beforeend', ' <span class="mute">The app could not follow ' + esc(sp.textContent) + '; the board shows the last position that played.</span>'); return; } catch (e) { line = null; } } else q('.bkp-cap').textContent = 'The app could not follow this move by the rules from any position it knows' + (mv.run.bad && mv.run.bad.why ? ' (' + mv.run.bad.why + ')' : '') + '. You can report it below.'; q('.bkp-note').textContent = ''; reportCtx = { mv, raw: sp.textContent }; open(sp); return; }
      line = lineFor(mv); cur = line.at; reportCtx = { mv, raw: sp.textContent };
      if (mv.run.userFig) { const og = moves.find(x => x.k === 0 && x.bi + ':' + x.run.items[0].ms === mv.run.userFig); if (og) { noFig = og; line.own = mv.run.userFig; line.title = 'Board set up by you · ' + line.title; } }   // a line linked from the board the person set up: said in words, and "Change its board" works (it edits the first line's board)
      /* remember which span shows which step, so the book highlights along as you step */
      line.spans = {}; moves.forEach((m2, i) => { if (m2.run === mv.run || (line.fens === (res.ctxs[m2.run.ctx].main || {}).fens && m2.run.main)) { const l2 = lineFor(m2); if (l2 && l2.fens === line.fens) line.spans[l2.at] = doc.querySelector('[data-m="' + i + '"]'); } });
      open(sp, line.fig); show();
    });
    let reportCtx = null;
    try { const S = window.ChessApp && ChessApp.store; if (!S || S.get('bookview', 'course') === 'course') setCourse(true); } catch (e) { setCourse(true); }
    const stop = () => { clearInterval(timer); timer = null; const b = q('[data-n="play"]'); if (b) b.innerHTML = '&#9654; Play'; };
    /* where the dock goes: over the visible diagram of src that comes before `from`, else under the paragraph (or lesson step) that holds `from` */
    const dockAt = (src, from) => {
      let bx = null; if (src) { const bs = boxesOf(src); bx = bs.filter(x => from && (x.compareDocumentPosition(from) & 4)).pop() || bs[0] || null; }
      if (bx) { const hid = bx.dataset.fh, d = [doc.querySelector('[data-bkb="' + hid + '"]'), doc.querySelector('[data-bkh="' + hid + '"]')].find(x => x && !x.classList.contains('bkfold') && x.offsetWidth), ih0 = doc.defaultView.innerHeight, r0 = d && d.getBoundingClientRect(); if (d && Math.min(r0.bottom, ih0) - Math.max(r0.top, 0) >= r0.height / 2) return { el: d, mode: 'over' }; if (!from && bx.offsetWidth) return { el: bx, mode: 'under' }; }
      const p = from && (from.closest('p,table,li,blockquote,h1,h2,h3,h4,h5,h6') || from.closest('div') || from); const ok = x => x && x.offsetWidth; return ok(p) ? { el: p, mode: 'under' } : ok(bx) ? { el: bx, mode: 'under' } : p || bx ? { el: p || bx, mode: 'under' } : null;   // an anchor with no size is the last choice
    };
    const clearHold = () => { if (held) { held.style.minHeight = ''; held.removeAttribute('data-bkhold'); } held = null; if (spacer) spacer.remove(); };
    const closeDock = () => { bigOn = false; panel.classList.remove('bkdock-big'); panel.classList.add('bkp-closed'); clearHold(); anc = null; if (sep) placeSep(); };
    const placeSep = () => {   // separate board: fixed in the window; the text gets padding so nothing hides under it
      if (!doc.defaultView) return; const R = doc.documentElement.style, P = panel.style;
      if (panel.classList.contains('bkp-closed')) { R.paddingRight = R.paddingBottom = ''; return; }
      if (held) clearHold();
      if (bigOn) { P.bottom = P.right = P.transform = ''; return; }   // enlarged = centred by its own CSS
      const ph = isPhone(), W = doc.defaultView.innerWidth; P.position = 'fixed'; P.transform = 'none';
      if (ph) { P.top = 'auto'; P.right = 'auto'; P.bottom = '0'; P.left = Math.max(0, Math.round((W - panel.offsetWidth) / 2)) + 'px'; R.paddingRight = ''; R.paddingBottom = (panel.offsetHeight + 12) + 'px'; }
      else { P.top = '10px'; P.bottom = 'auto'; P.left = 'auto'; P.right = '10px'; R.paddingBottom = ''; R.paddingRight = (panel.offsetWidth + 24) + 'px'; }
    };
    const place = () => {
      if (sep) { placeSep(); return; }
      if (!anc || panel.classList.contains('bkp-closed') || bigOn || !doc.defaultView) return;   // no window: the book page was reloaded
      const e = anc.el, over = anc.mode === 'over'; if (!e.isConnected) { closeDock(); return; }
      if (held && (held !== e || heldOver !== over)) clearHold();
      const H = panel.offsetHeight; held = e; heldOver = over;
      if (over) { e.style.minHeight = H + 'px'; e.setAttribute('data-bkhold', '1'); } else { if (!spacer) { spacer = doc.createElement('div'); spacer.id = 'bkspacer'; } if (spacer.previousElementSibling !== e) e.after(spacer); spacer.style.height = H + 'px'; }
      const E = e.getBoundingClientRect(), top = over ? E.top : spacer.getBoundingClientRect().top, Hr = dockHost.getBoundingClientRect();   // document coordinates: the dock scrolls with the text, so this runs on open and resize only
      const pw = panel.offsetWidth, vw = doc.documentElement.clientWidth || doc.defaultView.innerWidth;   // the whole panel stays inside the visible page width (a narrow or hidden anchor gave a negative left)
      panel.style.left = Math.round(clampX(E.left + (E.width - pw) / 2, pw, vw) - Hr.left) + 'px'; panel.style.top = Math.max(0, Math.round(top - Hr.top)) + 'px';
    };
    const bbLab = () => { const b = q('[data-n="bboard"]'); if (b) b.textContent = sep ? 'Board: separate' : 'Board: in the page'; }; bbLab();
    const setBoardMode = m => {
      sep = m === 'separate'; try { ChessApp.store.set('bookboard', m); } catch (e) { } bbLab();
      if (!sep) { const R = doc.documentElement.style, P = panel.style; R.paddingRight = R.paddingBottom = ''; P.position = P.top = P.bottom = P.right = P.left = P.transform = ''; }
      size(); place();
    };
    const open = (from, src) => { if (from && from.nodeType) anc = dockAt(src, from); if (panel.classList.contains('bkp-closed')) dockSync(); panel.classList.remove('bkp-closed'); size(); place(); };
    const unbig = () => { if (!bigOn) return; bigOn = false; panel.classList.remove('bkdock-big'); size(); place(); };
    { let rq = 0; const rp = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; place(); }); };
      win.addEventListener('resize', () => { size(); rp(); }); addEventListener('resize', rp); try { const ro = new ResizeObserver(rp); ro.observe(panel); ro.observe(doc.body); } catch (e) { }
      [document, doc].forEach(d => { d.addEventListener('keydown', e => { if (e.key === 'Escape') unbig(); else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && view !== 'pages' && line && !panel.classList.contains('bkp-closed') && !e.altKey && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName) && !(e.target || {}).isContentEditable) { const bt = q('[data-n="' + (e.key === 'ArrowLeft' ? 'back' : 'fwd') + '"]'); if (bt) { bt.click(); e.preventDefault(); } } }); d.addEventListener('mousedown', e => { if (bigOn && !e.composedPath().includes(panel)) unbig(); const m = q('.bkp-menu'); if (m && m.style.display !== 'none' && !tools.contains(e.target)) m.style.display = 'none'; if (marksOpen && !tools.contains(e.target)) { marksOpen = false; drawMarks(); } }, true); }); }
    const hideMenu = () => { const m = q('.bkp-menu'); if (m) m.style.display = 'none'; };
    tools.addEventListener('click', e => { if (e.target.closest('.bkp-menu')) hideMenu(); });
    const onTool = e => {
      const b = e.target.closest('[data-n]'); if (!b) return; const n = b.dataset.n, L = line ? line.moves.length : 0;
      if ((n === 'fix' || n === 'report') && panel.classList.contains('bkp-closed')) { A.toast('Click a move in the book first, then use this.'); return; }
      if (n === 'big') { bigOn = !bigOn; panel.classList.toggle('bkdock-big', bigOn); size(); place(); return; }
      if (n === 'toc') { const t = doc.getElementById('bktocbox'); if (t) { t.open = !t.open; if (t.open) tocMarks(t); } return; }
      if (n === 'marks') { marksOpen = !marksOpen; drawMarks(); return; }
      if (n === 'tools') { const m = q('.bkp-menu'); if (m) m.style.display = m.style.display === 'none' ? 'flex' : 'none'; return; }
      if (n === 'play') { if (timer) { stop(); return; } if (!line || !line.moves.length) return; if (cur >= line.moves.length) cur = 0; b.innerHTML = '&#10074;&#10074; Pause'; timer = setInterval(() => { if (!line || cur >= line.moves.length) { stop(); return; } cur++; show(); }, 1000); show(); return; }
      if (n === 'first') { stop(); cur = 0; } else if (n === 'back') { stop(); cur = Math.max(0, cur - 1); } else if (n === 'fwd') { stop(); cur = Math.min(L, cur + 1); } else if (n === 'last') { stop(); cur = L; }
      else if (n === 'flip') flipped = !flipped;
      else if (n === 'fullgame') { const c = line && line.mainCtx; if (!c) return; stop(); const bp = f => String(f).split(' ').slice(0, 2).join(' '), f0 = bp(line.fens[0]), at = Math.max(0, c.main.fens.findIndex(f => bp(f) === f0)); line = { fens: c.main.fens, moves: c.main.moves, at, n0: c.n0 || 1, off: c.side0 === 'b' ? 1 : 0, title: ctxTitle(c) + (c.kind === 'game' ? ', full game' : ', main line'), fig: c.fig, spans: {} }; cur = at; }   // opens at the board the side line started from when the main line has it, else at its start
      else if (n === 'setuprun') {
        const mv = noFig; if (!mv) return; if (!window.SetupEditor) { q('.bkp-cap').textContent = 'The position editor did not load.'; return; }
        const st0 = runFens()[mv.bi + ':' + mv.run.items[0].ms] || (line && line.own ? line.fens[0] : null), gs = st0 ? null : guessRun(mv);
        SetupEditor.open({ title: 'Set up the board this line starts from', hint: 'Place the pieces as they stand before the first move of this line.' + (gs ? GUESS : ''), current: st0 || gs || (board.pos && board.pos.fen && board.pos.fen()) || C().START,
          onSave: fen => {
            const l = ownLine(mv, fen); stop();
            if (!l || !l.moves.length) { line = null; board.set(fen, { flipped, anim: false, sound: false }); q('.bkp-cap').innerHTML = 'The line does not play from that board: <b>' + esc(mv.run.items[0].raw || '') + '</b> is not a legal move there. Check the pieces and whose move it is. <button class="ib" data-n="setuprun">Set up its board</button>'; return; }
            try { const o = runFens(); o[l.own] = l.fens[0]; ChessApp.store.set('bookrunfen:' + info.book.id, o); } catch (e) { }
            if (l.moves.length >= mv.run.items.length) { try { const S2 = ChessApp.store; S2.set('bookfixy:' + info.book.id, { y: doc.defaultView.scrollY }); } catch (e) { } try { doc.defaultView.location.reload(); return; } catch (e) { } }   // read the book again: the lines after this one link from the board too
            line = l; cur = Math.min(mv.k + 1, l.moves.length); show();
          } });
        return;
      }
      else if (n === 'nextprob') { nextProb(); return; }
      else if (n === 'chkorder') { setOrder(); return; }
      else if (n === 'glyphs') { setGlyphs(glyphMode === 'all' ? 'problems' : glyphMode === 'problems' ? 'off' : 'all'); return; }
      else if (n === 'scan') { scanOpen = !scanOpen; showScan(); return; }
      else if (n === 'folds') { const open = b.dataset.o !== '1'; b.dataset.o = open ? '1' : '0'; b.textContent = open ? 'Fold all diagrams' : 'Open all diagrams'; allFigs(open); return; }
      else if (n === 'course') { setCourse(!course); return; }
      else if (n === 'bboard') { setBoardMode(sep ? 'page' : 'separate'); return; }
      else if (n === 'engine') { setEngine(!engOn); return; }
      else if (n === 'view') { let v = view === 'scroll' ? 'compact' : view === 'compact' ? 'pages' : view === 'pages' ? 'lessons' : 'scroll'; if (v === 'lessons' && linkSt !== 'done') { stillLinking(); v = 'scroll'; } setView(v); return; }   // lessons are made from the link result
      else if (n === 'qundo') { if (quiz && quiz.moves.length) { board.undo(); quiz.moves.pop(); quizNote(); } return; }
      else if (n === 'qreset') { if (quiz) { quiz.moves = []; board.set(quiz.fen, { who: 2, flipped, anim: false, sound: false }); quizNote(); } return; }
      else if (n === 'qsubmit') { endQuiz(); return; }
      else if (n === 'pgp' || n === 'pgn') { pageTurn(n === 'pgn' ? 1 : -1); return; }
      else if (n === 'mark') { addMark(); return; }
      else if (n === 'gomark') { const m = marks[+b.dataset.i]; if (m) gotoMark(m); return; }
      else if (n === 'delmark') { if (BM) { marks = BM.remove(info.book.id, +b.dataset.i); drawMarks(); } else { marks.splice(+b.dataset.i, 1); saveMarks(); } return; }
      else if (n === 'pickkind' && pend) { const i = q('.bkp-mknote'); if (i) pend.note = i.value; pend.kind = b.dataset.k; drawMarks(); return; }
      else if (n === 'cancelmark') { pend = null; drawMarks(); return; }
      else if (n === 'savemark' && pend) { const i = q('.bkp-mknote'), p = pend; p.note = i ? i.value.trim() : p.note; pend = null; marks = BM.add(info.book.id, { bi: p.bi, y: p.y, kind: p.kind, label: p.label, note: p.note, title: info.book.title, at: Date.now() }); lessonHit = null;
        if ((p.kind === 'again' || p.kind === 'key') && window.LessonMarks && LessonMarks.forFen) { let fen = null; for (let j = p.bi == null ? 0 : p.bi; j < Math.min(MB.length, (p.bi || 0) + 6) && !fen; j++) if (MB[j].kind === 'fig' && info.figs && info.figs[MB[j].src]) fen = info.figs[MB[j].src]; try { lessonHit = (fen && LessonMarks.forFen(info.book.id, fen)) || null; } catch (e) { } }
        drawMarks(); return; }
      else if (n === 'lessonmark' && lessonHit) { LessonMarks.dialog(lessonHit.course, lessonHit.lesson); return; }
      else if (n === 'recpgn') { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.pgn,text/plain'; inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; try { localPgn[info.book.id] = await f.text(); } catch (e) { return; } { const t = localPgn[info.book.id]; let kept = false; try { if (t.length < 2000000) kept = ChessApp.store.set('bookpgn:' + info.book.id, t) !== false; } catch (e) { } b.title = kept ? 'Pick a PGN file with the games of this book. The file is remembered on this device.' : 'Pick a PGN file with the games of this book. This one is used for this opening of the book only; it was too big or could not be saved.'; if (!kept) { try { ChessApp.store.set('bookpgn:' + info.book.id, null); } catch (e) { } A.toast('The game file could not be remembered; it is used until you close the book.'); } } if (info.scanEnv && info.scanEnv.refresh) info.scanEnv.refresh(); }; inp.click(); return; }
      else if (n === 'added') { setAdded(doc.body.classList.contains('bknoadd')); return; }
      else if (n === 'confirm') { setConfirm(!confirmOn); return; }
      else if ((n === 'lessons' || n === 'pset') && linkSt !== 'done') { stillLinking(); return; }
      else if (n === 'lessons') { if (!window.BookLessons) return; const r = BookLessons.make(info.book, info.B, res, info.figs, { added: !doc.body.classList.contains('bknoadd') }); A.toast(r.ok ? r.lessons + ' lessons made. Find them in Academy > Courses.' + (r.stored ? '' : ' (Could not be saved on this device, so they last until you close the app.)') : r.msg); return; }
      else if (n === 'pset') { if (!window.PuzzleSets) return; const ocr = /-ocr$/.test(info.book.id || ''), r = PuzzleSets.makeFromBook(info.book, res, c => { const bi = info.B.findIndex(b => b.kind === 'fig' && b.src === c.fig); return bi < 0 ? c.fig : figLabel(info.B, bi, ocr); }); A.toast(r.msg); return; }
      else if (n === 'bsave') { if (window.BookShare) BookShare.save(info, m => A.toast(m, 9000)); return; }
      else if (n === 'bload') { if (window.BookShare) BookShare.load(info, m => A.toast(m, 9000)); return; }
      else if (n === 'scandia') { if (info.shareBusy) { A.toast('Boards from a file are being checked. Scan when that is done.', 9000); return; } if (window.BookScan && info.scanEnv) ownPgn(info.scanEnv).then(e => BookScan.open(e)); return; }
      else if (n === 'bench') { window.open('/bench?book=' + encodeURIComponent(info.book.id), '_blank'); return; }
      else if (n === 'hide') { closeDock(); return; }
      else if (n === 'report') { report(); return; }
      else if (n === 'fix') { fixPos(); return; }
      else if (n === 'setup') { setupPos(); return; }
      if (line) show(); else { board.set(C().START, { flipped }); threatArrow(null); }
    };
    panel.onclick = tools.onclick = onTool;
    /* fix a diagram's position by hand; the scanner then learns from the fix and re-reads the other diagrams */
    /* a position a person sets for a diagram is true by definition: save it; the scanner learns from it and re-reads the other diagrams */
    const saveTruth = async (src, fen0) => {
      const fen = fen0.split(' ')[0] + ' w - - 0 1', pos = { [src]: { fen, by: 'user', verified: true } };
      try { const S = window.ChessApp && ChessApp.store; if (S) { const o = S.get('bookpos:' + info.book.id, {}) || {}; S.set('bookpos:' + info.book.id, Object.assign(o, pos)); } } catch (e2) { }
      try { await fetch('/api/books/positions', { method: 'POST', body: JSON.stringify({ book: info.book.id, positions: pos }) }); } catch (e2) { }
      /* the hand-set board is the truth now: no unsure square, no card; the boxes, badge and card are drawn again before the slow re-read */
      const fp = f => f.split(' ')[0], c = res.ctxs.find(x => x.fig === src); info.posFile[src] = { fen, by: 'user', verified: true, unsure: 0, unsureSq: [] };
      boxesOf(src).forEach(bx => { const bd = doc.querySelector('[data-bkb="' + bx.dataset.fh + '"]'); if (bd) bd.innerHTML = miniBoard(fen); const bg = bx.querySelector('.bkbadge'); if (bg) bg.outerHTML = badgeOf(info.posFile[src], src); });
      if (c && c.fen0) c.fen0 = withPlace(c.fen0, fp(fen)); const h = q('.bkp-confirm'); if (h) h.textContent = ''; refresh(src);
      if (line && line.fig === src && line.fens && cur === 0) { line.fens[0] = withPlace(line.fens[0], fp(fen)); show(); }   // shortcut: the moves re-link when the re-read reloads the page
      const env = info.scanEnv;
      if (window.BookScan && env) { const truths = Object.assign({}, env.known); truths[src] = fen; env.known = truths; Promise.resolve().then(() => BookScan.recalibrate(env, truths)).then(r => { if (!r) env.reload(); }, () => env.reload()); } else if (env) env.reload();   // no result = it stopped early or failed without reloading: read the page again so the lines of this diagram re-link
    };
    /* the pencil beside each diagram: open the editor on that diagram's position (empty if it has not been read) */
    const editFig = src => {
      if (!window.SetupEditor) return q('.bkp-cap').textContent = 'The position editor did not load.';
      const c = res.ctxs.find(x => x.fig === src), fen = (c && c.fen0) || '8/8/8/8/8/8/8/8 w - - 0 1';
      SetupEditor.open({ title: 'Edit this diagram', hint: 'Set what the picture shows. Save and the scanner learns from it and re-reads the book.', fen, skipChoose: true, ref: info.figUrl && info.figUrl[src], saveLabel: 'Save and re-read the book', onSave: f => saveTruth(src, f) });
    };
    const fixPos = () => {
      const src = line && line.fig; if (!src || !line.fens || !line.fens[0]) return q('.bkp-cap').textContent = 'Click a move that follows a diagram first, then press Fix this position.';
      if (!window.SetupEditor) return q('.bkp-cap').textContent = 'The position editor did not load.';
      SetupEditor.open({ title: 'Fix this position', hint: 'The picture is the truth. Press Save and the scanner learns from your change and re-reads the other diagrams.', fen: line.fens[0], skipChoose: true, ref: info.figUrl && info.figUrl[src], saveLabel: 'Save and re-read the book', onSave: fen0 => saveTruth(src, fen0) });
    };
    /* set up any position on the board: asks Clear / Start / Current first */
    const setupPos = direct => {
      if (!window.SetupEditor) return q('.bkp-cap').textContent = 'The position editor did not load.';
      const src = line && line.fig;
      SetupEditor.open({ title: direct ? 'Edit this board' : 'Set up a position', current: (board.pos && board.pos.fen && board.pos.fen()) || C().START, fen: direct ? ((board.pos && board.pos.fen && board.pos.fen()) || C().START) : undefined, skipChoose: !!direct, ref: src && info.figUrl && info.figUrl[src], truthLabel: src ? 'Save as the TRUE POSITION of this diagram: tick this when the board matches the picture exactly (the scanner learns from it and re-reads the book)' : '',
        onSave: (fen, r) => { board.set(fen, { flipped, anim: false, sound: false }); q('.bkp-cap').textContent = 'Your own position. Click a move in the book to go back.'; if (r && r.truth && src) saveTruth(src, fen); } });
    };
    /* report a mistake: saved on this device (and in the book's folder when the server is running) */
    const report = () => {
      const box = q('.bkp-rep'), fen = line ? line.fens[cur] : '', where = reportCtx ? reportCtx.raw : '';
      box.innerHTML = '<div class="card" style="margin:6px 0 0;padding:8px"><b class="small">What is wrong?</b><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><label class="small"><input type="radio" name="bkr" value="position" checked> Wrong position</label><label class="small"><input type="radio" name="bkr" value="move"> Wrong move</label><label class="small"><input type="radio" name="bkr" value="other"> Something else</label></div>' +
        '<textarea class="bkr-t" rows="2" style="width:100%;margin-top:4px" placeholder="What should it be? (optional)"></textarea><div class="row" style="gap:6px;justify-content:flex-end;margin-top:4px"><button class="ib bkr-x">Cancel</button><button class="pri bkr-s">Send</button></div></div>';
      box.querySelector('.bkr-x').onclick = () => { box.innerHTML = ''; };
      box.querySelector('.bkr-s').onclick = () => {
        const kind = (box.querySelector('input[name=bkr]:checked') || {}).value || 'other', rep = { book: info.book.id, kind, note: box.querySelector('.bkr-t').value.trim(), move: where, fen, at: new Date().toISOString() };
        try { const S = window.ChessApp && ChessApp.store; if (S) { const a = S.get('bookreports', []); a.push(rep); S.set('bookreports', a.slice(-500)); } } catch (e) { }
        fetch('/api/books/report', { method: 'POST', body: JSON.stringify(rep) }).catch(() => { });
        box.innerHTML = '<div class="small" style="color:var(--ok);margin-top:6px">Thanks, saved. It will be checked when the book is next corrected.</div>'; setTimeout(() => { box.innerHTML = ''; }, 3500);
      };
    };
    /* the link result arrives (doneWith made the spans and boxes): the handlers above read res, moves and info live, so only the parts that need it run, once */
    const upgrade = (r, m, more) => {
      if (linkSt === 'done') return; linkSt = 'done'; res = r; moves = m; Object.assign(info, more);
      linked(); setGlyphs(glyphMode);   // the Symbols button is made by linked()
      { const f = q('[data-n="folds"]'); allFigs(f ? f.dataset.o === '1' : course); }   // the boxes are new: open or fold them as the layout (or a fold-all pressed meanwhile) says; this draws their unsure-square cards too
      Object.keys(preAns).forEach(src => redrawFig(src, preAns[src]));   // squares answered while linking: the linker had the old FEN
      figFixes(); if (info.puz) info.puz.prog();
      { const t = doc.getElementById('bktocbox'); if (t && t.open) tocMarks(t); }   // contents opened while linking: its counts now
      if (anc && !anc.el.isConnected && line && line.fig) { anc = dockAt(line.fig); const c = res.ctxs.find(x => x.fig === line.fig && x.fen0); if (c && cur === 0 && !line.moves.length) { line = c.main ? { fens: c.main.fens, moves: c.main.moves, n0: c.n0 || 1, off: c.side0 === 'b' ? 1 : 0, title: ctxTitle(c), fig: c.fig } : { fens: [c.fen0], moves: [], n0: 1, off: 0, title: ctxTitle(c), fig: c.fig }; show(); } place(); }   // the early board the dock sat on was redrawn (turned or repaired): sit on its diagram and show its linked start
      try { const S = window.ChessApp && ChessApp.store, v = S && S.get('bookviewmode:' + info.book.id, 'scroll'); if (v === 'lessons' || (v === 'pages' && view !== 'pages')) setTimeout(() => setView(v), 300); } catch (e) { }   // pages waits for the link too: its boxes and spans reflow the columns
      if (view === 'pages') pageNo();
    };
    return { upgrade, failed: () => { if (linkSt === 'linking') linkSt = 'failed'; } };
  }
  /* page themes for books (store booktheme): app = the app theme's own colours, or light / sepia / dark / night. Boards keep their colours.
     BookTheme.apply(doc) themes a book page (HTML, EPUB, Read as text); BookTheme.pdf() themes the PDF reader (dark themes turn the page pictures light-on-dark). */
  const BookTheme = (() => {
    const FIX = { light: { bg: '#fbfaf6', tx: '#222' }, sepia: { bg: '#f4ecd8', tx: '#3b2f1e', pn: '#ebe0c6', ln: '#d6c7a4' }, dark: { bg: '#1f2023', tx: '#dcdcdc' }, night: { bg: '#000', tx: '#b8b8b8', pn: '#111', ln: '#333' } };
    const get = () => { try { return (window.ChessApp && ChessApp.store.get('booktheme', 'app')) || 'app'; } catch (e) { return 'app'; } };
    const lum = c => { const m = /rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(c) || /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c); if (!m) return 1; const v = m.slice(1, 4).map(x => /^\d+$/.test(x) && m[0].startsWith('rgb') ? +x : parseInt(x, 16)); return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; };
    const pal = () => {
      const t = get(); let p;
      if (t === 'app') { const cs = getComputedStyle(document.documentElement), v = k => (cs.getPropertyValue(k) || '').trim(); p = { bg: v('--bg') || FIX.light.bg, tx: v('--text') || FIX.light.tx, pn: v('--panel') || '', ln: v('--line') || '', ac: v('--acc') || '' }; }
      else p = Object.assign({}, FIX[t] || FIX.light);
      p.dark = lum(p.bg) < 0.45; p.pn = p.pn || (p.dark ? '#2a2c30' : '#f6f8f6'); p.ln = p.ln || (p.dark ? '#44474d' : '#ccd'); p.name = t; return p;
    };
    const css = p => 'html,body,body.bkcourse,#bklessons{background:' + p.bg + '!important;color:' + p.tx + '!important}' +
      '.bkfig,.bkpop,.bkph{background:' + p.pn + '!important;border-color:' + p.ln + '!important;color:' + p.tx + '!important}' +
      (p.dark ? 'button.bkg,.bkfig button.bkg{background:transparent!important;color:#e0e0e0!important}.bkm{color:#8fd694!important;border-bottom-color:#8fd694!important}.bkm.bad{color:#ff8a80!important;border-bottom-color:#ff8a80!important}.bkm.nofig,.bkm.sq{color:inherit!important}.bkm.rec{border-bottom-color:#90caf9!important}a{color:#9ecbff}.bkback,.bkdone{color:#8fd694!important}' +
        '.bklb,.bkfig button{background:' + p.pn + '!important;color:' + p.tx + '!important;border-color:#5a8f5c!important}.bkcf{background:#3a3222!important;color:' + p.tx + '!important;border-color:#8a6a30!important}.pagenum{color:#888!important}' : '');
    const apply = doc => { try { if (!doc || !doc.head) return; let s = doc.getElementById('bkthcss'); if (!s) { s = doc.createElement('style'); s.id = 'bkthcss'; } s.textContent = css(pal()); doc.head.appendChild(s); } catch (e) { } };   // appended last, so it wins over the reader's own styles
    const pdf = () => { const p = pal(); let s = document.getElementById('bkthpdf'); if (!s) { s = document.createElement('style'); s.id = 'bkthpdf'; document.head.appendChild(s); }
      s.textContent = '.pdr-pages{background:' + (p.dark ? '#111' : p.name === 'sepia' ? '#a89878' : '#777') + '!important}' + (p.dark ? '.pdr-page{background:' + p.bg + '!important}.pdr-page canvas{filter:invert(.9) hue-rotate(180deg)}' : p.name === 'sepia' ? '.pdr-page canvas{filter:sepia(.35)}' : ''); };
    const set = t => { try { ChessApp.store.set('booktheme', t); } catch (e) { } };
    return { get, set, pal, css, apply, pdf, NAMES: [['app', 'Match app'], ['light', 'Light'], ['sepia', 'Sepia'], ['dark', 'Dark'], ['night', 'Night']] };
  })();
  window.BookTheme = BookTheme;
  window.BookReader = { attach, blocks, clampX, miniBoard, cardAsk };
})();
