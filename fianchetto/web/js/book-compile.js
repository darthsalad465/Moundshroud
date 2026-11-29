// Finds the chess moves in a book's text and works out the position for every one of them, so the reader can step through the book on a board.
// Input is the book as a list of blocks in reading order:  { kind: 'head' | 'para' | 'fig' | 'table', text, src }
// Output: contexts (one per diagram or game: the starting position and its main line) and, per block, the runs of moves found with their positions.
// No AI here. Diagram positions come from outside (figs: { 'images/Fig1.jpg': 'fen' }); a move that does not fit is left unlinked or flagged, never guessed.
// A solution printed far from its puzzle ("165. Karpov — Shirov, Tallinn (rapid) 2006 30.Bb5! ...") gets a context of its own on that diagram: ctx.sol = { bi, s } (block and offset of the header), ctx.of = the diagram's context; the diagram's context gets the same sol.
// Run fields besides ok / bad / needsFig / loose / threat / unsure: bridged = half-moves filled in (moves { san, uci, fill: true }; at = index in run.moves of each text item), across = continues the line from before a diagram, square = 'e4' (a square named in prose), mention = { from, to } (a move named, not played).
// Game records (opts.games = BookGames.index): pass 2 gives a confirmed game's boards to the red runs that are its moves (run.record = true); res.games = { contexts, matched, runsFromRecord }.
// A run is linked only by the rules of chess from a known position (a diagram, a position in words, the start, or a line read before it): never an approximate board.
(function (root) {
  const FQ = '(?:(?:Q|K)\\s?(?:R|Kt|B|N)?|R|Kt|B|N)', PC = '(?:P|Kt|N|B|R|Q|K)';
  const NEXT = '\\.\\s*(?:\\.{2}|O\\s?-|(?:[PKQRBN]|Kt)\\s?(?:-|x|(?:R|B|Kt|N|P)\\b))';            // "8. P x Kt": the 8 is a move number, not part of a square
  const SQ = FQ + '\\s?(?:[1-8](?!' + NEXT + ')|sq)\\b';
  const VICTIM = '(?:(?:Q|K)\\s?(?:R|Kt|B|N)?\\s?P|(?:R|Kt|B|N)\\s?P|(?:Q|K)\\s?(?:R|Kt|B|N)|P|Kt|N|B|R|Q|K)\\b';   // KBP, Kt P, Q R, P, B ...
  const DM = '(?:Castles(?:\\s(?:Q|K)\\s?R)?|O\\s?-\\s?O(?:\\s?-\\s?O)?|(?:' + FQ + '\\s?)?' + PC + '(?:\\s?\\(\\s?' + SQ + '\\s?\\))?\\s?(?:-?\\s?' + SQ + '|x\\s?(?:' + SQ + '|' + VICTIM + '))(?:\\s?\\((?:Q|R|B|Kt|N)\\))?(?:\\s?e\\.\\s?p\\.)?(?:\\s?(?:ch|mate)\\b\\.?)?)';
  const AM = '(?:O-O(?:-O)?|[KQRBNACDEFGHIJLMSTUVWXYZ]?[a-h][1-8][-x:][a-h][1-8](?:=[QRBN])?[+#]?|[KQRBNACDEFGHIJLMSTUVWXYZ][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN]|(?<=[18])[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN]|(?<=[18])[QRBN])?[+#]?)';   // long form "Qc4-d5" first   // a capital that is no piece letter: a figurine the OCR wrote as a letter, symbol or digit (BookNotation.PH, symbols() in book-notation.js)
  const FFR = '(?:a(?=b)|b(?=[ac])|c(?=[bd])|d(?=[ce])|e(?=[df])|f(?=[eg])|g(?=[fh])|h(?=g))[a-h][1-8](?:=[QRBN]|(?<=[18])[QRBN])?[+#]?';   // VERSION 38: "ed5", a pawn capture printed with no x (neighbouring files only; the reader makes it "exd5"). Not in a book that prints short captures ("gh", Dvoretsky): there "ef7" is "ef" and a damaged check mark, and the old reading was right on the board
  const symbols = t => root.BookNotation && root.BookNotation.symbols ? root.BookNotation.symbols(t) : t;   // OCR marks read right, same length (see book-notation.js)
  const norm = t => symbols(String(t || '').replace(/ /g, ' ').replace(/[×]/g, 'x').replace(/[–—]/g, '-').replace(/\{\d+\}/g, m => ' '.repeat(m.length))   // {12} = page numbers in Gutenberg books
    .replace(/(\d{1,3})\s?\.\s*\.{3,}\s?/g, (m, n) => (n + '...').padEnd(m.length, ' '))
    .replace(/(?:\b[PKQRBN]|Kt)\s?X\s?(?=[PKQRBN]|Kt)/g, m => m.replace('X', 'x')));   // a few books print captures as a capital X; "2. ........ Kt - B 3" = Black's 2nd move (same length, so positions in the text stay right)
  const THREAT_CUE = /\b(threat\w*|idea|intend\w*|plan\w*|wants? to|hoping|followed by|preparing|would (?:be|play)|if (?:it were|he could))\W*$/i;   // words before a move that mean "the same side moves again"
  const PHS = 'ACDEFGHIJLMSTUVWXYZ';  // unknown-piece letters (BookNotation.PH). Their swaps are learned more loosely than other letters (a glyph is always a piece, but its moves seldom run on):
  const PH_AFTER = 0, PH_MIN = 3, PH_SHARE = 0.3;   // a sighting counts with 0 legal moves after it; kept when seen >= 3 times and >= 30% of that glyph's sightings
  const BROKEN_MIN = 100, BROKEN_LEGAL = 0.4, BROKEN_SHARE = 0.1, BROKEN_OTHERS = 2;   /* a BROKEN piece letter (the converter named every piece picture one letter: every piece a Q, every piece an N): seen BROKEN_MIN+ times, legal as written in under BROKEN_LEGAL of them, and BROKEN_OTHERS or more other pieces each take BROKEN_SHARE+ of them: it may stand for any piece, like a glyph nobody named */
  const LABEL_WORDS = 'Diagram|Diagramm|Position|Fig(?:ure|\\.)?|No\\.?', LABEL_BASE_MIN = 2, LABEL_BASE_PLIES = 3, LABEL_WINDOW = 8;   /* label order map: the label words of a label-only block ("Diagram 3-4"); a (word, chapter) base needs LABEL_BASE_MIN labels that agree, or one proof line of LABEL_BASE_PLIES+ half-moves; the proof line is looked for in the LABEL_WINDOW blocks after a label */
  const ANSWER_LIST_MIN = 6, ANSWER_GAP = 3, ANSWER_LINE_SHARE = 0.5, ANSWER_PICS_MIN = 6, ANSWER_SPAN = 6, ANSWER_LISTS_MAX = 12, ANSWER_DENSITY = 0.6, LABEL_SPAN = 60, ANSWER_WHOLE_MAX = 3, ANSWER_SCAN_BUDGET = 2000000;   /* answer map: a list needs ANSWER_LIST_MIN+ headers whose numbers rise with gaps of at most ANSWER_GAP (an OCR-lost number), at least ANSWER_LINE_SHARE of them followed by a numbered line (else they are numbered paragraphs, not answers), and ANSWER_PICS_MIN+ pictures in the book; an answer's text is looked for in ANSWER_SPAN blocks; anchors are lines that play whole from exactly one picture. The map is a second pass on the answers only (answerPass): each tied answer whose lines are red in the base is linked alone against its picture, and kept only if more of its lines play and none that played stops playing */
  const MIN_SWAPS = 2, LETTER_SHARE = 0.03;     // a piece-letter swap (OCR letter -> real letter) is learned for a book when it was seen this many times, and (a real letter) in this share of that letter's moves
  const GLUED = '(?=[\\s,;.!?)]|$|\\d{1,3}(?=[\\s.]|[KQRBNa-h])|O(?![A-Za-z0-9-])|[KQRBNACDEFGHIJLMSTUVWXYZ][a-h]?[1-8]?x?[a-h][1-8])';   // what may follow a modern move: a space or mark, or glued (read in place, nothing inserted): the next move number ("Qc44 Ka3"), a zugzwang sign ("Kh3O", also inside a run), the next piece move ("Ke2Kf4"); a move may also start right after a digit ("12Re6+")
  const NUM_BEFORE = /(\d{1,3})\s?(\.\s?\.\s?\.|\.{2,}|\.?\s?…|\.|‥)?\s*$/;
  const SQ_CUE = /\b(on|at|square|the|to|from|via|towards|pawn|knight|bishop|rook|queen|king)\s*$/i;   // "a pawn on e4": e4 is a square, not a move
  const LONE_ALL = false;   // VERSION 29: an unnumbered 1-2 move run is lone even when it plays (false = lone only for runs that fail)
  const ENDS = 3000,ENDS_NEAR = 8, ENDS_TRY = 150;   /* ENDS (Nov 17): a context keeps 3,000 line ends at most (the biggest real game book holds 895: The Life and Games of Mikhail Tal; with no limit The Petroff Defence ran out of memory at 4 GB after 9 minutes; 3,000 = 1 GB and under a minute, 12,000 links 2% more of its lines). ENDS_TRY (Nov 17): a run tries the newest 150 line ends at its move number (a real game holds up to 86: The Life and Games of Mikhail Tal; 40 lost 39 of its lines). Every end was tried, and every other end that fits is kept as one more end, so an opening book multiplied them (The Petroff Defence: 2,832 ends after 380 blocks, the link never finished) */   // every line end is kept per context, so a side line can be taken up again any number of runs later (D1, VERSION 14); a branch off the middle of an old line looks at the newest ENDS_NEAR only
  const SHORT_CAP = 'ab|ba|bc|cb|cd|dc|de|ed|ef|fe|fg|gf|gh|hg', SHORT_TOK = new RegExp('^(?:' + SHORT_CAP + ')(?:[18]?=?[QRBN])?[+#]?$'), SC_MIN = 20, SC_SHARE = 0.15;   // short pawn captures ("gh"): read when the book's learn pass saw SC_MIN+ of them inside linked runs with a move after, SC_SHARE+ of all seen
  const PUZZLE_CUE = /^(white|black)\s+to\s+(play|move)\b|\bto play and (win|draw)\b|^(find|what|how|which|can|where|should)\b.*\?$/i;   // a short line by a diagram that asks for a move

  /* which notation does this book use? */
  function detect(text) { const t = norm(text), d = (t.match(new RegExp(DM, 'g')) || []).length, a = (t.match(new RegExp('\\b' + AM + '(?=[\\s,;.!?)]|$)', 'g')) || []).length; return d >= a ? 'desc' : 'alg'; }
  /* a block's own notation (VERSION 23): its moves decide when it has 3+ and one form has more; else the book's (a descriptive book with algebraic annotated games, or the other way round) */
  function detectBlock(text, book) { const t = norm(text), d = (t.match(new RegExp(DM, 'g')) || []).length, a = (t.match(new RegExp('\\b' + AM + '(?=[\\s,;.!?)]|$)', 'g')) || []).length; return d + a >= 3 && d !== a ? (d > a ? 'desc' : 'alg') : book; }

  /* runs of moves in one block of text: [{ s, e, items: [{ s, e, raw, num, black }] }]. Offsets are into the original text. */
  function findRuns(text, notation) {
    const t = norm(text), sc = root.BookNotation && root.BookNotation.useShortCaps && root.BookNotation.useShortCaps(), re = new RegExp(notation === 'alg' ? '(?:\\b|(?<=\\d))' + (sc ? AM.slice(0, -1) + '|(?:' + SHORT_CAP + ')(?:[18]?=?[QRBN])?[+#]?)' : AM.slice(0, -1) + '|' + FFR + ')') + GLUED : '(?<![A-Za-z])' + DM, 'g'), ms = []; let m, prevEnd = 0;
    while ((m = re.exec(t))) {
      if (/^[a-h][a-h][1-8]/.test(m[0]) && /[0-9]/.test(text.charAt(m.index + m[0].length))) continue;   // "gh20.Rh4": the 20 is a move number glued to a short capture, not the rank of "gh2" (the printed digit is looked at: norm() blanks a 0)
      const before = t.slice(Math.max(prevEnd, m.index - 24), m.index), nb = NUM_BEFORE.exec(before);   // a move number, but never the digit of the move before
      let num = null, black = false, s = m.index, dirty = false;
      if (nb && !/[A-Za-z]$/.test(before.slice(0, before.length - nb[0].length))) { num = +nb[1]; black = !!nb[2] && nb[2].replace(/\s/g, '').replace('‥', '..').replace('…', '...').length >= 2; s = m.index - nb[0].length; dirty = /[^\s(\["'“‘]$/.test(before.slice(0, before.length - nb[0].length)); }   // dirty: glued to what comes before ("22.24 Rd1+", "8£71 Kd6"): OCR noise, not a move number to trust
      let raw = m[0];
      if (/[x-]/.test(raw) && /\sP$/.test(raw) && /^\s?[x-]/.test(t.slice(m.index + raw.length))) { raw = raw.replace(/\s?P$/, ''); re.lastIndex = m.index + raw.length; }   // "Kt x B P x Kt": the last P starts the next move
      ms.push({ s, ms: m.index, e: m.index + raw.length, raw, num, black, dirty }); prevEnd = m.index + raw.length;
    }
    const runs = []; let cur = null, seq = null;   // seq: the move number and side the run has reached (explicit or implied)
    for (const x of ms) {
      const gap = cur ? t.slice(cur.e, x.s) : null, sp = seq ? seq.num * 2 + (seq.black ? 1 : 0) : null, xp = x.num != null ? x.num * 2 + (x.black ? 1 : 0) : null;
      const back = !!(sp != null && xp != null && xp <= sp && !x.dirty);   // "11.Ndb5! 11.Ncb5", "28.Qxf3 Rxc4 27...Rxc4": a number that does not go on is another line, a run of its own
      if (cur && !back && /^[\s,;!?()]*$/.test(gap.replace(/^O(?![A-Za-z0-9-])/, '')) && !(gap.includes(')') && cur.items[0].num != null && /\(\s*$/.test(t.slice(Math.max(0, cur.s - 4), cur.s)))) { if (x.num == null && cur.items.length) x.implied = true; cur.items.push(x); cur.e = x.e; }   // (a numbered side line opened by "(" ends at its ")": the move after it belongs to the line before the bracket; a bare square "Kc3(b3)" is another reading of the move, not a side line)
      else { cur = { s: x.s, e: x.e, items: [x] }; runs.push(cur); seq = null; }
      if (x.num != null) seq = { num: x.num, black: x.black }; else if (seq) seq = seq.black ? { num: seq.num + 1, black: false } : { num: seq.num, black: true };
    }
    /* move numbers inside a run: after a White move comes Black's at the same number. The numbered move that most other numbered moves agree with anchors the run; a number that breaks the
       sequence ("22.24 Rd1+", "2 Bc7 2 b6") is OCR noise and is overruled (numOff); moves before the first number get theirs from it ("Qf8 27.Qh7": Qf8 is Black's 26th) */
    for (const r of runs) {
      const nums = r.items.map((it, i) => it.num != null ? i : -1).filter(i => i >= 0); if (!nums.length) continue;
      const plyOf = it => it.num * 2 + (it.black ? 1 : 0), agree = i => nums.filter(j => plyOf(r.items[j]) - plyOf(r.items[i]) === j - i).length;
      const a = nums.reduce((b, i) => agree(i) > agree(b) ? i : b, nums[0]), p0 = plyOf(r.items[a]) - a;
      const pr = r.items.map(it => it.num != null ? { num: it.num, black: it.black } : null);   // the numbers as printed, before the sequence overrules them
      r.items.forEach((it, i) => { const p = p0 + i, num = Math.floor(p / 2), black = p % 2 === 1; if (it.num != null && (it.num !== num || it.black !== black)) it.numOff = true; it.num = num; it.black = black; });
      for (let i = 1; i < r.items.length; i++) { if (!pr[i]) continue; const g = plyOf(pr[i]) - (p0 + i); if (g === 0) continue; if (g >= 1 && g <= 2 && pr.every((q, j) => j <= i || !q || plyOf(q) - (p0 + j) === g)) r.items[i].hole = g; break; }   // hole: g half-moves are missing before this item (the printed numbers jump), every later printed number agrees
    }
    return runs;
  }

  /* the main job */
  /* A book with figurine pieces is misread the same way all through (king read as B, rook as Q ...). With repair on, one extra pass lets any piece letter be swapped and counts the swaps that worked
     (single candidate, and at least 2 more moves read legally after it); the swaps seen MIN_SWAPS times become the letter map for the real pass. Result: res.letters (map) and res.letterCounts. */
  /* A descriptive book whose OCR reads the digit 3 as 8 (VERSION 26: Mason, rank 8 = 14.6% of its squares, 2-4% elsewhere): learned per book, only when rank 8 is above DIGIT_SHARE of >= DIGIT_MIN descriptive squares. Length-preserving rewrites ("Kt-KB8" -> 3, "K B 38" -> "K B 3 ", "K+-" / "Rt" / "Kl" -> Kt) so every offset stays. null when the book is clean. */
  const DIGIT_SHARE = 0.10, DIGIT_MIN = 100, SQ_DESC = /(?:[-x]|--)\s?(?:Q|K)?\s?(?:Kt|B|R)?\s?([1-8])\b/g;
  function digitFix(blocks) {
    const all = blocks.map(b => b.text || '').join('\n'); if (detect(all) !== 'desc') return null;
    let n = 0, n8 = 0, m; SQ_DESC.lastIndex = 0; while ((m = SQ_DESC.exec(all))) { n++; if (m[1] === '8') n8++; }
    if (n < DIGIT_MIN || n8 < DIGIT_SHARE * n) return null;
    const fix = t => t.replace(/\bK\+(?=\s?-)/g, 'Kt').replace(/\bRt\b/g, 'Kt').replace(/\b(K)[liI](?=\s?[-x])/g, 'Kt').replace(/\bEt(?=\s?-)/g, 'Kt')
      .replace(/((?:[-x]|--)\s?(?:Q|K)?\s?(?:Kt|B|R)?\s?)8\b/g, '$13').replace(/((?:[-x]|--)\s?(?:Q|K)?\s?(?:Kt|B|R)?\s?)([1-7])8\b(?=\s)/g, (s, a, d) => a + d + ' ');
    return blocks.map(b => b.text ? Object.assign({}, b, { text: fix(b.text) }) : b);
  }
  /* readFix (the chooser, VERSION 31): optional reading rules (BookNotation.RULES, e.g. a table printed without dots) are tried per block and kept only where more moves play. The reader saves res.readFix per book in booklet:<id> next to pickSig(); passed back as opts.readFix (an array, [] = none) the picks are taken without any trial, one compile; a caller without saved picks pays the extra passes. shortcut: all rules that fire in a block are tried together, not one by one; split when two rules meet in one block. */
  const READFIX = { MINRUN: 5, MARGIN: 3, LONG: 8, ROUNDS: 5 };   // MINRUN: a run counts from this many strict moves; MARGIN: credit a block must gain; LONG: a base run this long that is lost vetoes; ROUNDS: most passes
  const strictLen = r => { let k = 0; while (k < r.moves.length && !(r.moves[k].guess || r.moves[k].lenient || r.moves[k].fill || r.moves[k].alt)) k++; return k; };   // leading moves with no repair, lenient reading, fill or alternative
  const credit = b => b.runs.reduce((a, r) => { if (!r.ok || r.threat || r.loose || r.bridged || !r.moves) return a; const k = strictLen(r); return k >= READFIX.MINRUN ? a + k - 2 : a; }, 0);   // short fragments add 0: chance links are short
  function readFix(blocks) {   // Map block index -> printed text with only the characters a rule changed replaced (same length, offsets stay true), or null
    const R = root.BookNotation && root.BookNotation.RULES; if (!R || !R.length) return null; const tx = new Map();
    blocks.forEach((b, i) => { if (!b.text) return; const o = String(b.text), n = norm(o); let m = n; for (const r of R) { const x = r.fn(m); if (typeof x === 'string' && x.length === m.length) m = x; } if (m === n || o.length !== n.length) return; const c = o.split(''); for (let j = 0; j < n.length; j++) if (m[j] !== n[j]) { let k = j; while (k >= 0 && j - k <= 3 && !(n[k] === n[j] && (o[k] === n[k] || /\s/.test(o[k]) && n[k] === ' '))) k--; if (k >= 0 && j - k <= 3) c[k] = m[j]; } tx.set(i, c.join('')); });   // norm shifts a word right in places ("Kt--Q": " Kt-Q"): an edit that lands on a printed character norm moved slides left (up to 3) to where print and norm agree
    return tx.size ? tx : null;
  }
  function compile(blocks, figs, opts) {
    opts = opts || {};
    if (opts._inner || opts._learn) return compileCore(blocks, figs, opts);
    const res = compileCore(blocks, figs, Object.assign({}, opts, { _inner: true, labelMap: false }));   // the chooser and the fixes inside link whole books several times: the label map and the answer map run once, on the book they settle on (the base has neither)
    if (opts.labelMap !== false) labelPass(res, figs);
    return opts.answerMap === false ? stripAnswerSrc(res) : answerPass(res, figs);
  }
  const stripAnswerSrc = r => { delete r.compiledBlocks; delete r.compiledOpts; return r; };
  function compileCore(blocks, figs, opts) {
    opts = opts || {};
    if (!opts.noReadFix && !opts._learn) {   // the chooser: compile the printed text, compile with the rules applied in their blocks, take back every block that does not gain MARGIN (or whose rewrite loses a long base line)
      const tx = readFix(blocks); if (tx) {
        if (Array.isArray(opts.readFix)) { const keep = opts.readFix.filter(i => tx.has(i)), res = compile(blocks.map((b, i) => keep.includes(i) ? Object.assign({}, b, { text: tx.get(i) }) : b), figs, Object.assign({}, opts, { noReadFix: true })); res.readFix = keep; return res; }   // saved picks: no trial
        const o3 = Object.assign({}, opts, { noReadFix: true }), withTx = c => blocks.map((b, i) => c.includes(i) ? Object.assign({}, b, { text: tx.get(i) }) : b), base = compile(blocks, figs, o3), total = r => r.blocks.reduce((a, b) => a + credit(b), 0); const o4 = base.letters && !opts.letters ? Object.assign({}, o3, { letters: base.letters, shortCaps: base.shortCaps }) : o3, pass = c => { const r = compile(withTx(c), figs, o4); if (o4 !== o3) { r.letters = base.letters; r.letterCounts = base.letterCounts; r.letterStats = base.letterStats; } return r; }; let cand = [...tx.keys()], res;   // the rounds reuse the letters and short-capture choice learned on the printed text (one pass each, not three)
        const dropOf = (res, cand) => { const drop = new Set();
          cand.forEach(bi => { if (credit(res.blocks[bi]) < credit(base.blocks[bi]) + READFIX.MARGIN) drop.add(bi); });
          base.blocks.forEach((rb, bi) => rb.runs.forEach(r0 => { if (!r0.ok || !r0.moves || strictLen(r0) < READFIX.LONG || res.blocks[bi].runs.some(r1 => r1.ok && r1.s <= r0.s && r0.s < r1.e)) return; let k = cand.length - 1; while (k >= 0 && cand[k] > bi) k--; if (k >= 0) drop.add(cand[k]); }));   // a long line the print linked and the rewrite lost: the nearest rewritten block at or before it is blamed
          return drop; };
        for (let it = 0; it < READFIX.ROUNDS && cand.length; it++) {
          res = pass(cand); const drop = dropOf(res, cand);
          if (!drop.size) { res.readFix = cand.slice(); return res; }
          cand = cand.filter(bi => !drop.has(bi));
        }
        if (!cand.length) return base;
        res = pass(cand); if (total(res) > total(base) && !dropOf(res, cand).size) { res.readFix = cand.slice(); return res; }
        return base;
      }
    }
    if (!opts.noDigitFix) {   // (VERSION 28) per run: the rewritten text replaces the printed text only over runs that were red and then link; a run the printed text linked is never touched, and a rewrite that costs one is taken back (the author's lines never decrease)
      const fx = digitFix(blocks); if (fx) {
        const o2 = Object.assign({}, opts, { noDigitFix: true, noReadFix: true }), base = compile(blocks, figs, o2), san = r => r.moves ? r.moves.map(m => m.san).join(' ') : '', cand = [];   // cand: spans { bi, s, e } in reading order
        base.blocks.forEach((rb, bi) => { if (fx[bi] === blocks[bi] || fx[bi].text === blocks[bi].text) return; rb.runs.forEach(r => { if (!r.square && !r.mention && fx[bi].text.slice(r.s, r.e) !== blocks[bi].text.slice(r.s, r.e)) cand.push({ bi, s: r.s, e: r.e }); }); });
        for (let it = 0; it < 8 && cand.length; it++) {
          const tx = new Map(); cand.forEach(c => { if (!tx.has(c.bi)) tx.set(c.bi, blocks[c.bi].text); tx.set(c.bi, tx.get(c.bi).slice(0, c.s) + fx[c.bi].text.slice(c.s, c.e) + tx.get(c.bi).slice(c.e)); });
          const res = compile(blocks.map((b, i) => tx.has(i) ? Object.assign({}, b, { text: tx.get(i) }) : b), figs, o2), drop = new Set();
          base.blocks.forEach((rb, bi) => { const now = new Map(res.blocks[bi].runs.map(r => [r.s, r])); rb.runs.forEach(r0 => { if (!r0.ok) return; const r1 = now.get(r0.s); if (!r1 || !r1.ok) { let k = cand.length - 1; while (k >= 0 && (cand[k].bi > bi || (cand[k].bi === bi && cand[k].s > r0.s))) k--; drop.add(k); } }); });
          cand.forEach((c, k) => { const r1 = res.blocks[c.bi].runs.find(r => r.s === c.s); if (!r1 || !r1.ok) drop.add(k); });   // a rewrite that links nothing is not kept
          if (!drop.size) { res.digitFix = true; return res; }
          if (drop.has(-1)) return base;
          for (let k = cand.length - 1; k >= 0; k--) if (drop.has(k)) cand.splice(k, 1);
        }
        return base;
      }
    }
    if (!opts.repair || opts.letters || opts._learn || opts.noLearn) { const r0 = compileOnce(blocks, figs, opts); r0.compiledBlocks = blocks; r0.compiledOpts = opts; return r0; }
    const ghText = (norm(blocks.map(b => b.text || '').join('\n')).match(new RegExp('(?<![A-Za-z0-9])(?:' + SHORT_CAP + ')(?:[18]?=?[QRBN])?[+#]?(?=[\\s,;.!?)]|$)', 'g')) || []).length;   // short captures in the text at all: fewer than SC_MIN and the learn pass does not read them (so they cannot sway the letters)
    const sc0 = opts.shortCaps != null ? !!opts.shortCaps : ghText >= SC_MIN, learn = sc => {   // the learn pass (sc: short captures read in it)
    const ev = new Map(), stats = {}, lr = compileOnce(blocks, figs, Object.assign({}, opts, { anyLetter: true, _learn: ev, _stats: stats, _statsSeen: new Set(), shortCaps: sc }));   // (no solution cache between the passes: the second pass must give the same links as a pass with saved letters)
    const counts = {}, letters = {}; ev.forEach(e => { counts[e.k] = (counts[e.k] || 0) + 1; });
    const tot = {}; Object.keys(counts).forEach(k => { tot[k[0]] = (tot[k[0]] || 0) + counts[k]; });
    const all = norm(blocks.map(b => b.text || '').join('\n')), seen = {}; for (const L of 'KQRBN') seen[L] = (all.match(new RegExp('(?<![A-Za-z0-9])' + L + '[a-h]?[1-8]?x?[a-h][1-8]', 'g')) || []).length;   // how often each real letter leads a move
    Object.keys(counts).forEach(k => { if (counts[k] >= MIN_SWAPS && (PHS.includes(k[0]) ? counts[k] >= PH_MIN && counts[k] >= PH_SHARE * tot[k[0]] : counts[k] >= LETTER_SHARE * (seen[k[0]] || 0))) { const a = k.split('>'); letters[a[0]] = (letters[a[0]] || '') + a[1]; } });   // a glyph placeholder keeps only its dominant targets; a real letter's swap must be common for that letter
    /* a letter that is seldom legal as written but mostly as one other piece is how this scan prints that piece (Shereshevsky: every king a Q); each run counts once, at its first try */
    for (const L of Object.keys(stats)) { const s = stats[L], tot = s.ok + Object.values(s.as).reduce((a, b) => a + b, 0); for (const X of Object.keys(s.as)) if (X !== L && s.as[X] >= 5 && s.as[X] >= 0.25 * tot && s.as[X] >= 2 * s.ok && !(letters[L] || '').includes(X)) letters[L] = (letters[L] || '') + X; }
    for (const L of 'KQRBN') { const s = stats[L]; if (!s) continue; const tot = s.ok + Object.values(s.as).reduce((a, b) => a + b, 0), others = 'KQRBN'.split('').filter(X => X !== L);   // a broken letter (BROKEN_*) gets every other piece: its moves are read as guesses (fixed, amber), never as proven
      if (tot >= BROKEN_MIN && s.ok < BROKEN_LEGAL * tot && others.filter(X => (s.as[X] || 0) >= BROKEN_SHARE * tot).length >= BROKEN_OTHERS) letters[L] = Array.from(new Set(((letters[L] || '') + others.join('')).split(''))).join(''); }
    return { lr, letters, counts, stats }; };
    let { lr, letters, counts, stats } = learn(sc0);
    let gs = 0, go = 0; lr.blocks.forEach(rb => rb.runs.forEach(r => r.items.forEach((it, k) => { if (!SHORT_TOK.test(it.raw)) return; gs++; if (r.ok && !r.cut && k < r.items.length - 1) go++; })));   // short captures seen, and inside a linked run with a move after them
    const shortCaps = opts.shortCaps != null ? !!opts.shortCaps : go >= SC_MIN && go >= SC_SHARE * gs; if (sc0 && !shortCaps) ({ letters, counts, stats } = learn(false)); if (shortCaps) letters.gh = 1;   // a book that does not use them: its letters as learned without them   // kept with the letters (the reader caches those)
    const fo = Object.assign({}, opts, { letters, shortCaps }), res = compileOnce(blocks, figs, fo); res.compiledBlocks = blocks; res.compiledOpts = fo;
    res.letters = letters; res.letterCounts = counts; res.letterStats = stats; return res;
  }
  /* ANSWER PASS: the base book is linked once as it is (compileOnce, which only PLANS the answer ties: res.answerPlan). Then each tied answer whose own lines are red in the base is linked ALONE: a small compileOnce over its blocks with its tied picture in front. The new runs of an answer are put into the base result only if more of its lines play and none that played in the base stops playing; otherwise the answer stays exactly as in the base. Text after an answer is never touched. */
  function answerPass(res, figs) {
    const blocks = res.compiledBlocks, opts = res.compiledOpts, t0 = Date.now(); stripAnswerSrc(res); if (!blocks || !opts) return res;
    const pr = compileOnce(blocks, figs || {}, Object.assign({}, opts, { answerPlan: true, answerPlanOnly: true })), plan = pr.answerPlan, st = pr.answerMap; if (!plan || !st) return res; res.answerMap = st;
    const tied = { text: 'tiedText', label: 'tiedLabel', anchor: 'tiedAnchor', count: 'tiedCount', gap: 'tiedGap' }; Object.keys(tied).forEach(k => { st[tied[k]] = 0; }); st.ctxs = 0; st.lines = 0; st.subCompiles = 0; st.blocksCompiled = 0; st.msBase = Date.now() - t0; const t1 = Date.now();
    const real = r => !r.lone && !r.square && !r.mention;
    plan.forEach(e => {
      const inWin = (j, r) => (j !== e.bi || r.s >= e.off) && (e.lastOff == null || j !== e.lastBi || r.s < e.lastOff);
      const baseRuns = [], baseAll = []; for (let j = e.bi; j <= e.lastBi; j++) (res.blocks[j].runs || []).forEach(r => { if (!inWin(j, r)) return; baseAll.push({ j, r }); if (real(r)) baseRuns.push({ j, r }); });   // (baseAll: every run of the window, one-move and prose runs too: a move linked there must stay linked)
      if (!baseRuns.some(x => !x.r.ok && x.r.items[0] && x.r.items[0].num != null)) return;   // its lines play in the base: stays as it is
      if (!e.plays) return;   // its first line does not play from the tied picture: nothing to gain there (the link would only cost time)
      const sb = [{ kind: 'fig', src: e.src }];
      for (let j = e.bi; j <= e.lastBi; j++) { const bj = blocks[j], tx = bj.text || '', lo = j === e.bi ? e.off : 0, hi = j === e.lastBi && e.lastOff != null ? e.lastOff : tx.length; sb.push(lo > 0 || hi < tx.length ? Object.assign({}, bj, { text: tx.slice(lo, hi) }) : bj); }
      const o2 = Object.assign({}, opts, { answerMap: false, answerPlan: false, games: undefined, fixes: undefined, runFens: undefined, alts: opts.alts && opts.alts[e.src] ? { [e.src]: opts.alts[e.src] } : undefined, unsure: opts.unsure && opts.unsure[e.src] ? { [e.src]: opts.unsure[e.src] } : undefined });
      let sub; try { sub = compileOnce(sb, { [e.src]: figs[e.src] }, o2); } catch (err) { return; }
      st.subCompiles++; st.blocksCompiled += sb.length;
      const newRuns = [], newAll = []; for (let j = e.bi; j <= e.lastBi; j++) (sub.blocks[j - e.bi + 1].runs || []).forEach(r => { newAll.push({ j, r }); if (real(r)) newRuns.push({ j, r, key: j + ':' + (r.s + (j === e.bi ? e.off : 0)) }); });
      const nk = new Map(newRuns.map(x => [x.key, x.r])), okBase = baseRuns.filter(x => x.r.ok), okNew = newRuns.filter(x => x.r.ok).length;
      const mvKeys = (list, shift) => { const set = new Set(); list.forEach(x => { const r = x.r; if (!r.ok || !r.moves) return; r.items.forEach((it, k) => { const ix = r.at ? r.at[k] : k; if (ix != null && ix < r.moves.length) set.add(x.j + ':' + (it.s + shift(x.j))); }); }); return set; };
      const mvBase = mvKeys(baseAll, () => 0), mvNew = mvKeys(newAll, j => j === e.bi ? e.off : 0); let mvLost = false; mvBase.forEach(k => { if (!mvNew.has(k)) mvLost = true; });
      if (okNew <= okBase.length || mvLost || mvNew.size <= mvBase.size) return;   // not more lines, or a move that was linked in the base is not linked any more (a line shorter, split or gone), or not more moves: stays as in the base
      // kept: its contexts and runs go into the base result
      const idMap = {}, mapCtx = id => { if (!(id in idMap)) { const c = Object.assign({}, sub.ctxs[id]); c.id = res.ctxs.length; if (c.bi0 >= 0) c.bi0 += e.bi - 1; res.ctxs.push(c); idMap[id] = c.id; } return idMap[id]; };
      const c0 = sub.ctxs.findIndex(c => c.kind === 'fig' && c.fig === e.src); if (c0 >= 0) { mapCtx(c0); const c = res.ctxs[idMap[c0]]; c.byAnswer = e.text; if (e.how === 'count') c.byAnswerCount = true; c.bi = e.bi; st.ctxs++; }
      for (let j = e.bi; j <= e.lastBi; j++) { const sr = (sub.blocks[j - e.bi + 1].runs || []), off = j === e.bi ? e.off : 0, keep = (res.blocks[j].runs || []).filter(r => !inWin(j, r));
        const add = sr.map(r => { const n = Object.assign({}, r); n.s += off; n.e += off; if (off) n.items = r.items.map(it => { const m = Object.assign({}, it); for (const f of ['s', 'e', 'ms', 'me', 'numOff']) if (typeof m[f] === 'number') m[f] += off; return m; });   /* every offset of an item moves with the slice */ if (n.ctx != null && n.ctx >= 0) n.ctx = mapCtx(n.ctx); if (e.how === 'count' && n.ok) { n.unsure = true; n.answerTie = 'count'; } if (n.ok && real(n)) st.lines++; return n; });
        res.blocks[j].runs = keep.concat(add).sort((p, q) => p.s - q.s); }
      st[tied[e.how]]++;
    });
    st.msSubs = Date.now() - t1;
    const kept = st.tiedText + st.tiedAnchor + st.tiedCount + st.tiedGap; st.notTied = st.answers - kept;
    return res;
  }
  /* LABEL PASS: the base book has no label ties (labelMap off). compileOnce only PLANS them (labelPlan). Each planned label is then linked ALONE: its window (the label block up to the next label, picture or chapter head, LABEL_SPAN blocks at most) with the mapped picture in front. The small link is kept only if every move linked in the base inside the window (any run, one-move and prose runs too) is still linked at the same block and item start, more moves are linked in all, and lines that play are not fewer; otherwise the window stays exactly as in the base. */
  function labelPass(res, figs) {
    const blocks = res.compiledBlocks, opts = res.compiledOpts; if (!blocks || !opts) return res;
    const pr = compileOnce(blocks, figs || {}, Object.assign({}, opts, { labelMap: true, labelPlan: true, labelPlanOnly: true })), plan = pr.labelPlan, st = pr.labelMap; if (!st || !st.chapters) return res;
    st.ctxs = 0; st.lines = 0; st.refused = 0; st.subCompiles = 0; res.labelMap = st;
    const keptTies = [], real = r => !r.lone && !r.square && !r.mention, labSet = new Set(pr.labBis);
    const mvKeys = list => { const set = new Set(); list.forEach(x => { const r = x.r; if (!r.ok || !r.moves) return; r.items.forEach((it, k) => { const ix = r.at ? r.at[k] : k; if (ix != null && ix < r.moves.length) set.add(x.j + ':' + it.s); }); }); return set; };
    plan.forEach(e => {
      let end = e.bi + 1; while (end < blocks.length && end < e.bi + LABEL_SPAN && !labSet.has(end) && blocks[end].kind !== 'fig' && !(blocks[end].kind === 'head' && /\b(CHAPTER|PART)\b/i.test(blocks[end].text || ''))) end++;
      if (end <= e.bi + 1) return;
      { let pf = e.bi - 1; while (pf >= 0 && blocks[pf].kind !== 'fig') pf--; const kb = keptTies.filter(k => k.bi > pf && k.bi < e.bi).pop(), cur = kb ? kb.src : (pf >= 0 ? blocks[pf].src : null); if (cur === e.src) return; }   // the text already sits on the mapped picture (the last picture, or the last kept tie after it): nothing to do
      const baseAll = []; for (let j = e.bi; j < end; j++) (res.blocks[j].runs || []).forEach(r => baseAll.push({ j, r }));
      const sb = [{ kind: 'fig', src: e.src }]; for (let j = e.bi; j < end; j++) sb.push(blocks[j]);
      const o2 = Object.assign({}, opts, { labelMap: false, answerMap: false, answerPlan: false, games: undefined, fixes: undefined, runFens: undefined, alts: opts.alts && opts.alts[e.src] ? { [e.src]: opts.alts[e.src] } : undefined, unsure: opts.unsure && opts.unsure[e.src] ? { [e.src]: opts.unsure[e.src] } : undefined });
      let sub; try { sub = compileOnce(sb, { [e.src]: figs[e.src] }, o2); } catch (err) { st.refused++; return; }
      st.subCompiles++; const newAll = []; for (let j = e.bi; j < end; j++) (sub.blocks[j - e.bi + 1].runs || []).forEach(r => newAll.push({ j, r }));
      const lines = l => l.filter(x => real(x.r) && x.r.ok).length, mvBase = mvKeys(baseAll), mvNew = mvKeys(newAll); let mvLost = false; mvBase.forEach(k => { if (!mvNew.has(k)) mvLost = true; });
      if (mvLost || mvNew.size < mvBase.size || mvNew.size < 1 || lines(newAll) < lines(baseAll)) { st.refused++; return; }   // a linked move would be lost, or fewer moves, or no move linked at all (no evidence), or fewer lines: the window stays as in the base. A tie confirmed by play that adds nothing is kept
      const idMap = {}, mapCtx = id => { if (!(id in idMap)) { const c = Object.assign({}, sub.ctxs[id]); c.id = res.ctxs.length; if (c.bi0 >= 0) c.bi0 += e.bi - 1; res.ctxs.push(c); idMap[id] = c.id; } return idMap[id]; };
      const c0 = sub.ctxs.findIndex(c => c.kind === 'fig' && c.fig === e.src); if (c0 >= 0) { mapCtx(c0); const c = res.ctxs[idMap[c0]]; c.byLabel = e.text; c.bi = e.bi; st.ctxs++; } keptTies.push(e);
      for (let j = e.bi; j < end; j++) res.blocks[j].runs = (sub.blocks[j - e.bi + 1].runs || []).map(r => { const n = Object.assign({}, r); if (n.ctx != null && n.ctx >= 0) n.ctx = mapCtx(n.ctx); if (n.ok && real(n)) st.lines++; return n; });
    });
    return res;
  }
  function compileOnce(blocks, figs, opts) {
    const C = root.Chess, BN = root.BookNotation; opts = opts || {}; figs = figs || {};
    { const cut = o => { const n = {}; Object.keys(o).forEach(k => { if (!/^[^\/ ]*p|p[^\/ ]*(?: |$)/i.test(String(o[k]))) n[k] = o[k]; }); return n; };   // a pawn on rank 1 or 8: its moves leave the board and crash the gap filler (the scan never ended: Marshall, Excelling at Positional Chess), so that diagram counts as not read, for every caller
      figs = cut(figs); if (opts.alts) opts = Object.assign({}, opts, { alts: cut(opts.alts) }); }
    const all = blocks.map(b => b.text || '').join('\n'); if (BN.useDigits) BN.useDigits(all);   // digits this book's OCR used as figurines
    const shortCaps = opts.shortCaps != null ? !!opts.shortCaps : !!(opts.letters && opts.letters.gh); if (BN.useShortCaps) BN.useShortCaps(shortCaps);   // "gh" read as a pawn capture in this book (learned in compile())
    const notation = opts.notation || detect(all), noteAt = [], noteOf = i => noteAt[i];   // noteAt: a block's notation = its own moves' when they decide (3+, one form has more), else the block before it's (the book's at the start)
    { blocks.forEach((b, i) => { const n = opts.notation ? null : detectBlock(b.text || '', null); noteAt[i] = n || notation; }); }
    const ctxs = [], out = []; let ctx = null, last = null, inGame = false, gameNo = null;
    const chainStat = { accepted: { a: 0, b: 0, c: 0 }, single: 0, tied: 0, refused: { noWay: 0, under2: 0, tiedDiff: 0, capped: 0 }, tried: 0 }, lookCache = {};   // chain repair counts (res.chainStat when opts.chainRepair)
    const newCtx = (kind, fen, fig) => { ctx = { id: ctxs.length, kind, fig: fig || null, fen0: fen || null, alt: (opts && opts.alts && fig && opts.alts[fig]) || null, side0: null, n0: null, main: null, ends: [], prev: null, bi0: curBi }; ctxs.push(ctx); last = null; return ctx; };
    const fenSide = (fen, side) => { const p = fen.split(' '); p[1] = side; if (p.length < 4) { p[2] = p[2] || '-'; p[3] = '-'; p[4] = '0'; p[5] = '1'; } return p.slice(0, 6).join(' '); };
    let uctx = null;                                          // the context of the reader's board that the red runs after its line are still tried from (opts.runFens)
    const ply = (it, c) => { c = c || ctx; return (it.num - c.n0) * 2 + (it.black ? 1 : 0) - (c.side0 === 'b' ? 1 : 0); };
    /* one tidy token per move: "R - Q B 7 ch" -> "R-QB7+" (BookNotation.parse uses the + to pick the reading that gives check) */
    const tkOf = it => it.fix || tok(it.raw);                 // what a text item reads as: the reading the reader confirmed (opts.fixes), else its printed token
    const tok = raw => { const r = raw.replace(/\s*e\.\s?p\./, '').replace(/\s*\b(ch|mate)\b\.?/g, '+').replace(/\.$/, ''); if (/^Castles/i.test(r)) return /Q\s?R/.test(r) ? 'O-O-O' : 'O-O'; return r.replace(/\s+/g, ''); };
    const fixes = opts.fixes || {};                          // readings the reader confirmed, by block and offset (tap-to-confirm)
    const unsureOf = opts.unsure || {}, figFixes = {};      // unsureOf: the scanner's doubtful squares per diagram ({ src: { sq: [...], alt: { sq: letter } } }); figFixes: diagrams repaired by the line under them ({ src: { fen, fixes } })
    let altsOff = false;                                     // while a solution's diagram is being looked for: the printed moves must play there, the converter's alternatives do not count
    let curBi = -1, curFx = new Set(), curAlts = {};         // curFx: offsets of piece letters the converter marked unsure (data-fx on the paragraph); curAlts: its other readings of move words, by offset (data-alts)
    const MEMO_MAX = 50000, memo = new Map();                                  // (pass, position, text) -> parse result: a run is often tried at the same point more than once
    /* D2 (VERSION 15): a printed O-O / O-O-O shows that the king and that rook had not moved: that right is added when both stand at home on the board the line starts from (scans and text diagrams carry "-"), nothing more */
    const castles = (fen, toks) => { if (!toks.some(t => /^[O0]-[O0]/.test(t || ''))) return fen; const a = fen.split(' '); if (a.length < 3) return fen; const rows = a[0].split('/').map(r => r.replace(/\d/g, d => '.'.repeat(+d))), at = s => (rows[8 - +s[1]] || '')[s.charCodeAt(0) - 97], want = new Set(a[2] === '-' ? [] : a[2].split('')); toks.forEach((t, i) => { t = (t || '').replace(/0/g, 'O'); if (!/^O-O/.test(t)) return; const w = (a[1] === 'w') === (i % 2 === 0), q = /^O-O-O/.test(t), r = w ? '1' : '8'; if (at('e' + r) === (w ? 'K' : 'k') && at((q ? 'a' : 'h') + r) === (w ? 'R' : 'r')) want.add(w ? (q ? 'Q' : 'K') : (q ? 'q' : 'k')); }); const cr = 'KQkq'.split('').filter(c => want.has(c)).join('') || '-'; if (cr === a[2]) return fen; a[2] = cr; return a.join(' '); };
    const tryParse = (fen, items, lastUci, rep, lx) => { fen = castles(fen, items.map(tkOf));   // lx: the position is vouched for (a solution matched to its diagram by name), so a lenient reading needs no moves after it
      const key = opts._learn ? null : (rep ? 1 : 0) + (lx ? 'v' : '') + (altsOff ? 'n' : '') + '|' + fen + '|' + (lastUci || '') + '|' + items.map(i => i.fix || i.raw).join(' ') + (curFx.size || items.some(i => i.alts) ? '|' + curBi : '');
      if (key && memo.has(key)) return memo.get(key);
      const r = tryParse1(fen, items, lastUci, rep, lx); if (key) { if (memo.size >= MEMO_MAX) memo.clear(); memo.set(key, r); } return r;   // emptied when full (Nov 17): it only saves work, and The Petroff Defence filled 4 GB with it
    };
    const tryParse1 = (fen, items, lastUci, rep, lx) => {
      const po = rep ? { repair: true, letters: opts.letters, anyLetter: opts.anyLetter, lenientOk: !!lx, suspect: curFx.size ? items.map(i => curFx.has(i.ms)) : undefined, alts: !opts._learn && !altsOff && items.some(i => i.alts) ? items.map(i => i.alts || null) : undefined } : {};   // (not in the learning pass: the letters map must not depend on them)
      if (opts._stats && rep) { const sk = curBi + ':' + items[0].s; if (!opts._statsSeen.has(sk)) { opts._statsSeen.add(sk); po.stats = opts._stats; } }   // letter statistics: each run once, at its first repair try (the pass that reads on through swaps)
      const r = BN.parse(items.map(tkOf).join(' '), fen, lastUci, po);
      { const s0 = fen.split(' ')[1] === 'b' ? 1 : 0, k = r.moves.findIndex((m, i) => m.guess && items[i] && items[i].num != null && !items[i].numOff && (items[i].black ? 1 : 0) !== (s0 + i) % 2); if (k >= 0) return { moves: r.moves.slice(0, k), ok: k > 0, failed: { i: k, raw: items[k].raw, why: 'illegal here' }, cut: 0, unsure: true }; }   // a guessed move where the printed number says the other side is to move (a lost move before it): the line is read up to it (VERSION 15)
      if (rep && opts._learn) r.moves.forEach((mv, i) => { const after = r.moves.length - 1 - i; if (mv.guess === 'letter' && after >= (PHS.includes(mv.rawLetter) ? PH_AFTER : 1) && items[i] && mv.raw === tok(items[i].raw).replace(/\+/g, '')) { const k = curBi + ':' + items[i].s, old = opts._learn.get(k); if (!old || old.after < after) opts._learn.set(k, { k: mv.rawLetter + '>' + mv.letter, after }); } });
      return r;
    };
    const passes = opts.repair ? [0, 1] : [0];          // pass 1 (only when asked): a move damaged by OCR may be read as the closest legal move. Every position is tried strictly first.
    /* a diagram the scan was unsure about: over its unsure squares (the scan's piece, its runner-up, empty) the ONE position from which the whole first line plays by the rules; none or several -> null (no guessing, never an approximate board) */
    const textFix = (fen0, u, side, items) => {
      const g = fen0.split(' ')[0].split('/').map(r => r.replace(/\d/g, d => '.'.repeat(+d)).split('')); if (g.length !== 8 || g.some(r => r.length !== 8)) return null;
      const sqs = (u.sq || []).filter(s => /^[a-h][1-8]$/.test(s)).slice(0, 4), at = s => [8 - +s[1], s.charCodeAt(0) - 97], was = s => g[at(s)[0]][at(s)[1]];   // at most 4 squares: at most 81 positions
      let combos = [[]]; sqs.forEach(s => { const a = u.alt && u.alt[s], o = [...new Set([was(s), /^[pnbrqkPNBRQK.]$/.test(a || '') ? a : '.', '.'])]; combos = [].concat(...combos.map(cb => o.map(p => cb.concat(p)))); });
      const cands = [];
      for (const cb of combos) {
        if (cb.every((p, k) => p === was(sqs[k]))) continue;                                   // the scan itself already failed
        const h = g.map(r => r.slice()), fixes = {}; cb.forEach((p, k) => { const [r, c] = at(sqs[k]); h[r][c] = p; if (p !== was(sqs[k])) fixes[sqs[k]] = p; });
        const pl = h.map(r => r.join('')).join('/'), n = ch => pl.split(ch).length - 1; if (n('K') !== 1 || n('k') !== 1 || /[pP]/.test(h[0].join('') + h[7].join(''))) continue;
        const a = fenSide(fen0, side).split(' '); a[0] = pl.replace(/\.+/g, m => m.length); const ff = a.join(' ');
        let legal = false; try { const p = new C.Pos().setFen(ff); legal = !p.inCheck(-p.side); } catch (e) { } if (!legal) continue;   // the side not to move may not be in check
        cands.push({ ff, fixes, fen: [a[0]].concat(fen0.split(' ').slice(1)).join(' ') });
      }
      for (const pass of passes) { const hits = []; for (const c of cands) { const r = tryParse(c.ff, items, undefined, pass); if (r.ok && !r.failed) { hits.push(Object.assign({ r }, c)); if (hits.length > 1) return null; } } if (hits.length === 1) return hits[0]; }   // strict pass first
      return null;
    };
    /* moves all played by the side that just moved, as if the other side passed each time: one strict reading per move, no repair, no guesses */
    const sameSide = (fen, items) => {
      const side = fen.split(' ')[1] === 'w' ? 'b' : 'w', fens = [], moves = []; let cur = fen;
      for (const it of items) {
        const f = fenSide(cur, side).split(' '); f[3] = '-'; const f0 = f.join(' '), r = BN.parse(tkOf(it), f0);   // after a pass there is no en passant
        if (!r.ok || r.failed || r.unsure || r.moves.length !== 1) return null;
        if (!fens.length) fens.push(f0); moves.push(r.moves[0]); cur = posAfter(f0, r.moves)[1]; fens.push(cur);
      }
      return moves.length ? { moves, fens } : null;
    };
    const borne = ms => { const k = ms.findIndex((m, i) => BN.shifted(m) && ms.length - 1 - i < 2); return k < 0 ? ms : ms.slice(0, k); };   // a line read only in part: it stops before a lenient repair onto another square (or a piece move read as a pawn move) that fewer than 2 moves after it bear out
    const posAfter = (fen, moves) => { fen = castles(fen, moves.map(m => m.san)); const p = new C.Pos().setFen(fen), f = [fen]; for (const m of moves) { const x = p.fromUci(m.uci); if (!x) break; p.make(x); f.push(p.fen()); } return f; };
    /* where a run may start in context c: kept line ends whose ply passes ok(), and the main line at ply mp. Order: the newest end if it is in this block, the main line, the other ends (newest first) */
    const points = (c, ok, mp) => {
      const out = [], E = c.ends.filter(e => ok(e.endPly)).slice(0, keyR ? 40 : ENDS_TRY), mf = mp != null && mp >= 0 && c.main && mp < c.main.fens.length ? c.main.fens[mp] : null;
      const add = e => { if (e.endFen !== mf && !out.some(x => x.fen === e.endFen)) out.push({ fen: e.endFen, from: 'prev', lu: e.lastUci, ply: e.endPly, ds: e.dsync || e.ds }); };
      if (E[0] && E[0].bi === curBi) add(E[0]);
      if (mf) out.push({ fen: mf, from: 'main', lu: mp > 0 && c.main.moves[mp - 1] ? c.main.moves[mp - 1].uci : null, ply: mp });
      E.forEach(add);
      if (mp != null) for (const e of c.ends.slice(0, ENDS_NEAR)) { const k = mp - e.startPly; if (e.fens && e.startPly != null && k >= 0 && k < e.fens.length - 1 && e.fens[k] !== mf && !out.some(x => x.fen === e.fens[k])) out.push({ fen: e.fens[k], from: 'prev', lu: k > 0 ? e.moves[k - 1].uci : null, ply: mp, ds: e.ds }); }   // inside a line read before: a side line branching off it ("4.Qb1+ Ba5 (or 4...Qa3 5.Qb3)")
      return out;
    };
    /* k unknown half-moves from fen, then the items read strictly: { fills, r } when exactly one way works or every way ends in the same position, else null */
    const key = f => f.split(' ').slice(0, 4).join(' ');
    const fill = (fen, k, lu, items) => {
      const pos = new C.Pos().setFen(fen), seq = [], t1 = BN.tokens(tkOf(items[0]))[0], side = items[0].black ? 'b' : 'w'; let steps = 0, got = null, no = false;
      if (!t1 || (k >= 2 && items.length < 2)) return null;                           // two unknown moves before a lone move: never certain
      /* the first move of the line is what the first parse of a leaf reads first: a leaf where it gives no move at all fails that parse, so it is dropped before any FEN or parse is made (BN.cantPlay: exact, or "maybe") */
      const txt = items.slice(0, items.length > 2 ? 2 : items.length).map(tkOf), ft = BN.prep(BN.tokens(txt.join(' '), true)), fast = ft.length > 0 && BN.ready(pos), gen = !txt.some(x => /^[O0]-[O0]/.test(x || ''));   // (gen: no printed castling there, so tryParse adds no castling right that pos lacks)
      const go = d => {
        if (++steps > 1500) { no = true; return; }                                     // too many to be sure: no bridge
        if (d === k) {
          if (fast && BN.cantPlay(pos, ft, gen)) return; if (!BN.fits(pos, t1)) return; const f = pos.fen(), lu2 = seq.length ? pos.uci(seq[seq.length - 1]) : lu;
          if (items.length > 2) { const r2 = tryParse(f, items.slice(0, 2), lu2, 0); if (!r2.ok || r2.failed) return; }   // the first two moves first: cheap, and most ways fail there
          const r = tryParse(f, items, lu2, 0); if (r.ok && !r.failed) { if (!got) got = { fills: seq.map(x => ({ uci: pos.uci(x), fill: true })), r }; else if (key(got.r.fen) !== key(r.fen)) no = true; } return;
        }
        if ((k - d) % 2 === 1 && !BN.reach(pos.fen(), t1, side)) return;             // the other side moves next, so the mover's pieces stay put: the first move must be in reach already (blockers aside)
        for (const m of pos.gen(false)) { pos.make(m); if (pos.attacked(pos.ksq[pos.side > 0 ? 1 : 0], pos.side)) { pos.unmake(); continue; } seq.push(m); go(d + 1); pos.unmake(); seq.pop(); if (no) return; }   // (the legal moves, in the order pos.legal() lists them; a move is made once, not twice)
      };
      go(0); if (no || !got) return null;
      const q = new C.Pos().setFen(fen); got.fills = got.fills.map(f => { const m = q.fromUci(f.uci), san = q.san(m); q.make(m); return { san, uci: f.uci, fill: true }; });   // names only for the fill kept (san is slow)
      return got;
    };
    /* CHAIN REPAIR (opts.chainRepair, default off): like fill(), but returns EVERY way (not only a certain one): k unknown half-moves from fen, then the items read strictly. null when the search is cut off (steps or 60 ways): no guess then */
    const fillAll = (fen, k, lu, items) => {
      const pos = new C.Pos().setFen(fen), seq = [], t1 = BN.tokens(tkOf(items[0]))[0], s0 = fen.split(' ')[1] === 'b' ? 'b' : 'w', side = k % 2 === 1 ? (s0 === 'w' ? 'b' : 'w') : s0, ways = []; let steps = 0, cut = false;
      if (!t1 || k < 1 || k > 2) return null; const gen = !items.slice(0, 2).some(x => /^[O0]-[O0]/.test(tkOf(x) || ''));
      const go = d => {
        if (cut) return; if (++steps > 1500) { cut = true; return; }
        if (d === k) { if (!BN.fits(pos, t1)) return; const f = pos.fen(), lu2 = seq.length ? pos.uci(seq[seq.length - 1]) : lu; const r = tryParse(f, items, lu2, 0); if (r.ok && !r.failed) { if (ways.length >= 60) { cut = true; return; } ways.push({ fills: seq.map(x => ({ uci: pos.uci(x), fill: true })), r }); } return; }
        if ((k - d) % 2 === 1 && !BN.reach(pos.fen(), t1, side)) return;
        for (const m of pos.gen(false)) { pos.make(m); if (pos.attacked(pos.ksq[pos.side > 0 ? 1 : 0], pos.side)) { pos.unmake(); continue; } seq.push(m); go(d + 1); pos.unmake(); seq.pop(); if (cut) return; }
      };
      go(0); if (cut) return null;
      ways.forEach(w => { const q = new C.Pos().setFen(fen); w.fills = w.fills.map(f => { const m = q.fromUci(f.uci), san = q.san(m); q.make(m); return { san, uci: f.uci, fill: true }; }); });   // names only for the ways kept
      return ways;
    };
    /* A puzzle book keeps its solutions in a chapter of their own: "165. Karpov — Shirov, Tallinn (rapid) 2006 30.Bb5! ..." (or that header alone in the paragraph before the moves).
       The solution's diagram is the one with those names (and year) printed by it, else the next diagram after the last solution's; taken only if the solution's first moves play from it. */
    const SOL_HEAD = /^\s*(\d{1,4})[.)]\s+(\S.*)$/s, SOL_STRONG = /\s[-—–]\s|\b(1[89]\d\d|20\d\d)\b/, SOL_CUE = /\b(white|black|to (play|move)|wins?|draws?|mate|study)\b/i, figList = [], offs = [];   // figList: diagram contexts in book order; offs: diagram index minus puzzle number, from name matches
    const SOL_LONG = s => /[-—–]\s?\p{Lu}/u.test(s) && /\b(1[89]\d\d|20\d\d)\b/.test(s);   // a long paragraph is a header only with "Name - Name" and a year at its start: a dash or a year alone is prose and cut a line off its diagram
    const solHead = (t, b) => { if (b.kind !== 'para' && b.kind !== 'head') return null; const m = SOL_HEAD.exec(t.slice(0, 160).trim()); if (!m || (m[2].length > 140 && !SOL_LONG(m[2].slice(0, 90))) || !(SOL_STRONG.test(m[2]) || SOL_CUE.test(m[2]))) return null; return { n: +m[1], head: m[2], strong: SOL_STRONG.test(m[2]) }; };
    const normName = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const caption = c => { if (c.cap == null) { const side = d => { const t = []; for (let j = c.bi + d, n = 0; j >= 0 && j < blocks.length && n < 3 && blocks[j].kind !== 'fig'; j += d, n++) t.push(blocks[j].text || ''); return normName(t.join(' ')); }; c.capB = side(-1); c.capA = side(1); c.cap = c.capB + ' ' + c.capA; } return c.cap; };   // the text printed by a diagram: capB above it, capA below (3 blocks each way)
    const capSide = { B: 0, A: 0 };                                                       // does this book print the names above or below its diagrams? (votes from unambiguous matches)
    /* Tests and their solutions in sections of their own (Leif, Nov 4): a heading "Tests" / "Easy Exercises" opens a test section, "TEST 3" marks test 3 in it (the diagram after it); "Solutions to Easy Exercises" / "SOLUTION 3"
       opens a solution section, paired with the test section of that name, else the last one. When the nearby search finds nothing, solution N takes the N-th diagram of its test section, only when its line plays there */
    const SEC_TEST = /\b(tests?|exercises?|quiz(?:zes)?|puzzles?|problems?)\b\s*(?:no\.?\s*)?(\d{1,4})?/i, SEC_SOL = /\b(solutions?|answers?)\b\s*(?:no\.?\s*)?(\d{1,4})?/i, tGroups = [];   // tGroups: { name, anchors: [{ k: test number, fi: figList index of its diagram }], end, numbered, base }
    let solSec = null;                                                                    // the solution section being read: { g: its test group, n: the number in its heading, used }
    const secName = t => normName(t).replace(/[^a-z]+/g, ' ').trim();
    const secHead = t => {
      t = t.trim(); const so = t.length <= 60 && SEC_SOL.exec(t), te = !so && t.length <= 40 && SEC_TEST.exec(t), last = tGroups[tGroups.length - 1];
      if (te) { const k = te[2] != null ? +te[2] : null; if (k == null || !last || last.end != null) { if (last && last.end == null) last.end = figList.length; tGroups.push({ name: secName(t), anchors: [], end: null, numbered: false, base: null }); }
        const g = tGroups[tGroups.length - 1]; if (k != null) g.numbered = true; g.anchors.push({ k: k == null ? 1 : k, fi: figList.length }); solSec = null; return; }
      if (so) { const nm = (/\b(?:solutions?|answers?)\s+(?:to|for)\s+(?:the\s+)?(.+)/i.exec(t) || [])[1], want = nm ? secName(nm) : '', rev = tGroups.slice().reverse();
        const g = (want && (rev.find(g => g.name === want) || rev.find(g => g.name && (g.name.includes(want) || want.includes(g.name))))) || tGroups[tGroups.length - 1] || null;
        if (g && g.end == null) g.end = figList.length; solSec = g ? { g, n: so[2] != null ? +so[2] : null, used: false } : null; return; }
      solSec = null;                                                                      // any other heading ends a solution section
    };
    const testFig = (sec, n, items) => {                                                  // solution n -> { c, by: 'test' } or null
      const g = sec && sec.g; if (!g || n == null || !g.anchors.length) return null;
      if (!g.numbered) n = n - g.base + 1;                                                // "Solutions to Easy Exercises" numbered through the book: counted from its first solution
      const a = g.anchors.slice().sort((x, y) => Math.abs(n - x.k) - Math.abs(n - y.k))[0], i = a.fi + n - a.k, lo = Math.max(0, Math.min(...g.anchors.map(x => x.fi - x.k + 1))), hi = g.end == null ? figList.length : g.end;
      const c = i >= lo && i < hi ? figList[i] : null; if (!c || !c.fen0 || c.bi == null || (c.sol && c.sol.by === 'name')) return null;
      for (const pass of passes) for (const f of (c.alt && c.alt !== c.fen0 ? [c.fen0, c.alt] : [c.fen0])) { const r = tryParse(fenSide(f, items[0].black ? 'b' : 'w'), items, undefined, pass); if (r.ok && !r.failed && r.moves.length >= 2) return { c, by: 'test' }; }
      return null;                                                                        // never another test's diagram: red with a reason
    };
    let lastSol = -1, pend = null;
    const solFig = (head, items, key, n, sec) => {                                             // -> { c, by: 'name' | 'index' } or null
      if (sec && sec.g && n != null && sec.g.base == null) sec.g.base = n; const SC = opts._sol; if (SC && SC.has(key)) { const v = SC.get(key), c = v && ctxs.find(c => c.kind === 'fig' && c.fig === v.fig && c.fen0 && !(c.sol && c.sol.by === 'name')); return c ? { c, by: v.by } : null; }
      const OS = ordSol.get(key); if (OS) { const c = ctxs.find(c => c.kind === 'fig' && c.fig === OS.fig && c.fen0 && !(c.sol && c.sol.by === 'name')); if (c) return { c, by: OS.by }; }   // paired by the rules and the book order ("c/k." headers)
      altsOff = true; let m = null; try { m = solFig1(head, items, n, +String(key).split(':')[0]) || testFig(sec, n, items); } finally { altsOff = false; } if (SC) SC.set(key, m ? { fig: m.c.fig, by: m.by } : null); return m;
    };
    const solFig1 = (head, items, n, sbi) => {
      const h = normName(head), year = (/\b(1[89]\d\d|20\d\d)\b/.exec(h) || [])[1];
      const names = h.split(',')[0].split(/\s[-—–]\s/).map(x => x.trim().split(/\s+/).pop().replace(/[^a-z]/g, '')).filter(x => x.length >= 3);   // "Anatoly Karpov — Alexei Shirov" -> karpov, shirov
      const game = (/\((\d{1,3})\)/.exec(h) || [])[1], place = (h.split(',')[1] || '').replace(/\(.*?\)|(1[89]\d\d|20\d\d)|[^a-z ]/g, ' ').split(/\s+/).filter(x => x.length >= 4 && !/^(simul|rapid|blitz|corr|match|game|round)$/.test(x));   // "(8)": game 8 of a match (the same players and year may be two puzzles); place words break remaining ties
      const usable = c => c.fen0 && c.bi != null && !(c.sol && c.sol.by === 'name');
      const fits = t => names.every(nm => t.includes(nm)) && (!year || t.includes(year)) && (!game || t.includes('(' + game + ')'));
      const hit = c => { caption(c); const b = fits(c.capB), a = fits(c.capA); return b && a ? 'BA' : b ? 'B' : a ? 'A' : ''; };
      let byName = names.length ? figList.filter(c => usable(c) && hit(c)) : [];
      if (byName.length > 1 && place.length) { const sc = c => place.filter(w => c.cap.includes(w)).length, best = Math.max(...byName.map(sc)); if (best > 0) byName = byName.filter(c => sc(c) === best); }
      if (byName.length === 1 && /^[BA]$/.test(hit(byName[0]))) capSide[hit(byName[0])]++;
      if (byName.length > 1) { const pref = capSide.B >= capSide.A ? 'B' : 'A', p = byName.filter(c => hit(c).includes(pref)); if (p.length) byName = p; }   // the names stand between two diagrams: the side this book prints them on decides
      const after = byName.filter(c => c.id > lastSol), named = after.length ? after : byName, cands = named.map(c => ({ c, by: 'name' }));
      if (named.length === 1 && (names.length >= 2 || year)) return cands[0];           // one diagram with these names: that is the puzzle, whether or not its scan lets the moves play
      if (n != null && offs.length) { const o = offs.slice().sort((x, y) => x - y)[offs.length >> 1]; for (const d of [0, 1, -1]) { const c = figList[n + o + d]; if (c && usable(c) && !c.sol && !cands.some(x => x.c === c)) cands.push({ c, by: 'index' }); } }   // puzzle N = the N-th diagram (plus the offset)
      if (n != null && offs.length >= 5 && new Set(offs).size === 1) { const c = figList[n + offs[0]]; if (c && usable(c) && !c.sol) { cands.length = 0; cands.push({ c, by: 'index' }); if (!names.length || !cands.some(x => x.by === 'name')) { const r = tryParse(fenSide(c.fen0, items[0].black ? 'b' : 'w'), items, undefined, passes[passes.length - 1]); if (r.moves.length >= 1) return cands[0]; } } }   // the numbering has been in step for a while: puzzle N is that diagram when its first move at least plays there
      for (const pass of passes) for (const x of cands) for (const f of (x.c.alt && x.c.alt !== x.c.fen0 ? [x.c.fen0, x.c.alt] : [x.c.fen0])) {
        const r = tryParse(fenSide(f, items[0].black ? 'b' : 'w'), items, undefined, pass); if (r.ok && !r.failed && r.moves.length >= 2) return x;
      }
      /* a short solution (one move plays): the next free diagram after the last solution, when the numbering points at it (within 1). Not for numbered text right under a diagram: that is about that diagram (rook endings book) */
      const ls = figList.find(c => c.id === lastSol), near = ls && ls.sol && ls.sol.n != null && sbi - ls.sol.bi <= 20 && n - ls.sol.n >= 1 && n - ls.sol.n <= 3;   // only in a run of solutions: within 20 blocks of the last one and the next number or close (a numbered point chapters later is prose: Complete Book of Chess Strategy)
      if (n != null && near && offs.length && ![1, 2, 3].some(k => blocks[sbi - k] && blocks[sbi - k].kind === 'fig')) { const o = offs.slice().sort((x, y) => x - y)[offs.length >> 1], nx = figList.find(c => c.fen0 && c.bi != null && (!c.sol || (c.sol.n != null && Math.abs(figList.indexOf(c) - (c.sol.n + o)) > 3)) && c.id > lastSol);
        if (nx && Math.abs(figList.indexOf(nx) - (n + o)) <= (n - ls.sol.n === 1 ? 1 : 0)   /* after a skipped solution the next free diagram is the skipped puzzle's: then only the exact one */ && (nx.bi > sbi || blocks.slice(nx.bi + 1, sbi).some(b => b.kind === 'fig') || figList.some(c => c.sol && c.sol.bi > nx.bi && c.sol.bi < sbi))) for   /* never the nearest diagram above with no solution in between: numbered points in its prose are not a solution (Think Like a Grandmaster) */ (const f of (nx.alt && nx.alt !== nx.fen0 ? [nx.fen0, nx.alt] : [nx.fen0])) { const r = tryParse(fenSide(f, items[0].black ? 'b' : 'w'), items, undefined, passes[passes.length - 1]); if (r.moves.length >= 1) return { c: nx, by: 'index' }; } }
      return null;
    };

    /* The next diagram as proof. When the line read before a diagram passes through the diagram's position, those moves are proven (run.sure). When it does not reach it, the moves since the last
       proof are read again with the diagram as the goal: the one reading by the rules of chess (repairs allowed, even a move that could not be read at all) that ends exactly in the diagram's
       position replaces the line and corrects its runs (run.corrected). Nothing changes when no reading, or more than one, reaches the diagram. No engine: a bad move in the book is still the move. */
    const ORACLE_STEPS = 500, ORACLE_COST = 6, ORACLE_WILD = 2, ORACLE_MAX = 40;   // search steps per diagram; doubt points (a lenient reading 1, an unreadable or lost move 3; a swap this book's letters map backs 0); unreadable or lost moves; half-moves looked at
    const placing = f => f.split(' ')[0];
    const squares = p => { const b = []; for (const ch of p) { if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) b.push(''); else if (ch !== '/') b.push(ch); } return b; };
    const GAP = { gap: true };                                                           // a lost half-move (nothing readable printed, or a gap filled before): any legal move, if the diagram then proves it
    const oracle = (fen0, items, lu, T, bud) => {                                        // the moves of items from fen0 that end in placing T: one reading, else null. bud: the step budget of this diagram
      const n = items.length; if (!n || n > ORACLE_MAX) return null;
      const tb = squares(T), tn = tb.filter(Boolean).length, sols = []; let best = ORACLE_COST;
      const ct = items.map(it => it.gap ? null : BN.tokens(tkOf(it), true));   // each item's tokens, made once
      const hard = []; for (let i = n - 1, c = 0; i >= 0; i--) { if (items[i].gap || (notation === 'alg' && !items[i].fix && !/[a-h][1-8]|O-O/.test(tok(items[i].raw)))) c++; hard[i] = c; }   // hard[i]: tokens from i on that can only be a wild move (a gap, or no square in them; castling has none)
      const like = (pos, mv, tk) => { const L = /^[A-Z]/.test(tk) ? tk[0] : 'P', sq = (/([a-h][1-8])(?:=[QRBN])?[+#]?$/.exec(tk) || [])[1], pc = 'PNBRQK'[Math.abs(pos.b[mv & 63]) - 1], to = (mv >> 6) & 63, nm = 'abcdefgh'[to & 7] + (8 - (to >> 3)); return !!sq && (nm === sq || (pc === L && (nm[0] === sq[0] || nm[1] === sq[1]))); };   // a move to the token's square by any piece, or by its piece to a square one character off the one printed
      const diff = p => { const b = squares(p); let d = 0, aw = 0, ab = 0; for (let i = 0; i < 64; i++) if (b[i] !== tb[i]) { d++; if (tb[i]) { if (tb[i] < 'a') aw++; else ab++; } } return { d, aw, ab }; };   // squares that differ; white / black pieces still to arrive
      const go = (i, fen, lu2, acc, cost, wild) => {
        if (++bud.steps > ORACLE_STEPS || cost > best || (i < n && hard[i] > ORACLE_WILD - wild)) return;
        const p = placing(fen);
        if (i === n) { if (p === T) { if (cost < best) { best = cost; sols.length = 0; } sols.push(acc.slice()); } return; }
        const rem = n - i, pn = squares(p).filter(Boolean).length, df = diff(p), fp = fen.split(' '), wm = fp[1] === 'w' ? Math.ceil(rem / 2) : Math.floor(rem / 2), cr = fp[2] || '-'; if (pn < tn || pn - tn > rem || df.d > 2 * rem + 4 || df.aw > wm + (/[KQ]/.test(cr) ? 1 : 0) || df.ab > rem - wm + (/[kq]/.test(cr) ? 1 : 0)) return;   // pieces only leave the board; a move changes two squares (castling four) and brings one piece of its side (castling two)
        const tk = items[i].gap ? null : tkOf(items[i]), r = tk && BN.parse(tk, fen, lu2, { repair: true, letters: opts.letters, anyLetter: opts.anyLetter, lenientOk: true, ctoks: ct[i] });
        const cands = r && r.ok && !r.failed ? (r.alts || [{ moves: r.moves }]).map(a => a.moves[0]) : [];
        if (tk && !PHS.includes(BN.tokens(tk)[0] ? BN.tokens(tk)[0][0] : "")) for (const v of items[i].alts || []) { const rv = BN.parse(v, fen, lu2, { repair: true, letters: opts.letters, lenientOk: true }); if (rv.ok && !rv.failed && rv.moves.length === 1 && !rv.moves[0].lenient && !cands.some(c => c.uci === rv.moves[0].uci)) cands.push(Object.assign(rv.moves[0], { guess: 'fixed', alt: v, lenient: true })); }   // the converter's other readings of the word: the diagram may prove one of them
        for (const m of cands) { const pos = new C.Pos().setFen(fen), mv = pos.fromUci(m.uci); if (!mv) continue; pos.make(mv); acc.push(m); go(i + 1, pos.fen(), m.uci, acc, cost + (m.lenient ? 1 : 0), wild); acc.pop(); }
        if (wild < ORACLE_WILD && !items[i].fix && cands.every(m => m.lenient)) { const pos = new C.Pos().setFen(fen), legal = pos.legal(), seen = new Set(cands.map(m => m.uci)); for (const mv of legal) { if (seen.has(pos.uci(mv)) || (tk && /[a-h][1-8]/.test(tk) && !like(pos, mv, tk))) continue; const m = tk ? { uci: pos.uci(mv), raw: tk, guess: 'diagram' } : { uci: pos.uci(mv), fill: true }; pos.make(mv); acc.push(m); go(i + 1, pos.fen(), m.uci, acc, cost + 3, wild + 1); acc.pop(); pos.unmake(); } }   // unreadable, lost or only guessed: any other move, if the diagram then proves it
      };
      try { go(0, fen0, lu, [], 0, 0); } catch (e) { return null; }
      if (!sols.length || bud.steps > ORACLE_STEPS) return null;
      const key = a => a.map(m => m.uci).join(' '); if (!sols.every(a => key(a) === key(sols[0]))) return null;
      const pos = new C.Pos().setFen(fen0); for (const m of sols[0]) { const mv = pos.fromUci(m.uci); if (!m.san) m.san = pos.san(mv); pos.make(mv); } return sols[0];   // names for the wild moves of the reading that won
    };
    /* A numbered solutions key at the back (Polgar 5334, VERSION 23): entries "3197 1.c3 [threat] 1...Kd3 ( ...Kf4 2.Qf5# ) 2.Qd4", several glued in a paragraph, in columns so not in order. The diagrams are the pictures from the first run of 20+ with no text between them
       up to the first entry; entry N = the N-th of them. Taken only when the entry's own line (brackets left out) plays from that scanned board (strict, or repaired) and, under a "mate in N" / "mates" heading or with a printed "#", ends in checkmate within N moves; else 2+ half-moves.
       Never another board, no engine. The line is sure (a proof of the board, like a diagram proven by the text) when the strict reading mates. res.key = { entries, linked, sure } */
    const KEY_E = /(?:^|[\s\])])(\d{1,4})\s+1(?:\.\.\.|\.)(?=[A-Za-z0])/g, KEY_MATE = /\bmates?\b(?:\s+in\s+(\w+))?/i, KEY_W = { one: 1, two: 2, three: 3, four: 4, five: 5 }, keyStat = { entries: 0, linked: 0, sure: 0, byNumber: 0, why: {} }, keyNo = k => { keyStat.why[k] = (keyStat.why[k] || 0) + 1; return null; };   // why: entries not linked, by reason
    const KEY_MARK = /(?:[a-h][1-8]|[1-8][QRBN]|O)m(?=[\s)\]]|$)/g;   // a text-layer key prints a capture as "X" and mate as "m" (1.QXg7m)
    const keyScan = () => {                                                             // -> { from, start, mate: { picture block: null | { n } }, marks, cap: number -> picture block, capNo: picture block -> number } or null
      const cap = new Map(), capNo = new Map(), dup = new Set(); for (let i = 1; i < blocks.length; i++) { const p = blocks[i - 1]; if (blocks[i].kind === 'fig' && p.kind === 'para' && /^\s*\d{1,4}\s*$/.test(p.text || '')) { const n = +p.text; capNo.set(i, n); if (cap.has(n)) dup.add(n); else cap.set(n, i); } }   // the problem number printed in a paragraph right before its picture
      dup.forEach(n => cap.delete(n));
      let from = -1, k = 0; if (cap.size >= 100) from = Math.min(...cap.values()); else for (let i = 0; i < blocks.length && from < 0; i++) { k = blocks[i].kind === 'fig' ? k + 1 : 0; if (k >= 20) from = i - 19; }
      if (from < 0) return null;
      const eb = [], seen = new Set(); let marks = 0; for (let i = from; i < blocks.length; i++) { const t = blocks[i].kind === 'para' ? blocks[i].text || '' : ''; let m, hit = false; KEY_E.lastIndex = 0; while ((m = KEY_E.exec(t))) { seen.add(+m[1]); hit = true; } if (hit) { eb.push(i); marks += (t.match(KEY_MARK) || []).length; } }
      const j = eb.findIndex((b, i) => i + 9 < eb.length && eb[i + 9] - b <= 60); if (seen.size < 100 || j < 0) return null;   // 100+ numbers, the first ten entries within 60 blocks
      const mate = []; let st = null; for (let i = 0; i < eb[j]; i++) { const b = blocks[i]; if (b.kind === 'fig') { mate[i] = st; continue; } const t = (b.text || '').trim(); if (t.length > 80 || (b.kind !== 'head' && b.kind !== 'para')) continue; const m = KEY_MATE.exec(t), h = /#\s*(\d)\b/.exec(t); if (m || h) st = { n: m ? KEY_W[(m[1] || '').toLowerCase()] || +m[1] || null : +h[1] }; else if (b.kind === 'head' && /[a-z]{3}/i.test(t) && !/^(chapter|part|move|page)\b/i.test(t)) st = null; }   // the section a picture is in: the last short heading / line that says mate (or "#2")
      return { from, start: eb[j], mate, marks: marks >= 30, cap, capNo };
    };
    const keyR = keyScan(), inKeyAt = bi => !!keyR && bi >= keyR.start, keyTx = t => (keyR.marks ? t.replace(/(?<=[KQRBNa-h])X(?=[a-h][1-8])/g, 'x').replace(/(?<=[a-h][1-8]|[1-8][QRBN]|O)m(?=[\s)\]]|$)/g, '+') : t).replace(/#/g, '+');   // in the key (same length): "#" and, in a key that prints them, "m" (mate) and "X" (capture) read as the check sign / x; whether a move was printed as mate is looked up in the printed text (keyLine)
    const keyFigs = () => { if (!keyR.pf) keyR.pf = figList.filter(c => c.bi != null && c.bi >= keyR.from && c.bi < keyR.start); return keyR.pf; };   // the problem diagrams in book order
    const KEY_SPAN = 10, brk = t => (t.match(/[(\[]/g) || []).length - (t.match(/[)\]]/g) || []).length;   // KEY_SPAN: blocks an entry may run on into (the converter breaks the key into lines)
    const keyLine = (c, text, r, bi) => {                                               // the entry whose line starts with run r (and runs on into the next blocks) -> { c, by: 'key', sure, end: its last block } or null
      if (!c || !c.fen0 || c.sol) return keyNo(!c ? 'no diagram' : !c.fen0 ? 'no scan' : 'number twice');
      const re = new RegExp(KEY_E.source, 'g'), seg = [text.slice(r.s)]; let last = bi; re.lastIndex = 2; const m1 = re.exec(seg[0]); if (m1) seg[0] = seg[0].slice(0, m1.index);   // the entry ends where the next one starts
      else for (let j = bi + 1; j < blocks.length && j <= bi + KEY_SPAN && blocks[j].kind === 'para'; j++) { const tj = keyTx(blocks[j].text || ''); re.lastIndex = 0; const m2 = re.exec(tj); if (/^\s*1\.[A-Za-z]/.test(tj) && brk(seg.join(' ')) <= 0) break; seg.push(m2 ? tj.slice(0, m2.index) : tj); last = j; if (m2) break; }   // an unnumbered "1." outside brackets starts another entry
      const own = r.s + seg[0].length; let d = 0, cl = ' '.repeat(r.s) + seg.join('\n'); const w = cl.split(''); for (let i = r.s; i < w.length; i++) { const ch = w[i]; if (ch === '(' || ch === '[') d++; if (d > 0 || ch === ')' || ch === ']') w[i] = ' '; if (ch === ')' || ch === ']') d = Math.max(0, d - 1); } cl = w.join('');   // brackets and what is inside them blanked (offsets stay)
      const rr = findRuns(cl, noteOf(bi))[0]; if (!rr || rr.items[0].ms !== r.items[0].ms || rr.items[0].num !== 1) return keyNo('no run');
      const items = rr.items.map(i => ({ s: i.s, ms: i.ms, e: i.e, raw: i.raw, num: i.num, black: i.black, numOff: i.numOff, dirty: i.dirty, alts: i.ms < own ? curAlts[i.ms] || curAlts[i.s] : undefined, fix: i.ms < own ? fixes[bi + ':' + i.ms] : undefined })), f = fenSide(c.fen0, rr.items[0].black ? 'b' : 'w'), mt = keyR.mate[c.bi], wantMate = !!mt || (items[items.length - 1].ms < own && /[m#]/.test((blocks[bi].text || '').charAt(items[items.length - 1].e - 1)));
      let ok = null; altsOff = true;   // (a mate section: the legal part of the line must END in mate, whatever junk follows; the strict reading first, then the repaired one)
      try { for (const pass of passes) { const x = tryParse(f, items, undefined, pass); if (!x.moves || !x.moves.length || x.cut || (!wantMate && (!x.ok || x.failed || x.moves.length !== items.length))) continue; const fe = posAfter(f, x.moves), q = new C.Pos().setFen(fe[fe.length - 1]), mated = fe.length === x.moves.length + 1 && q.inCheck() && !q.legal().length; if (wantMate ? mated && !(mt && mt.n && x.moves.length > 2 * mt.n - 1) : x.moves.length >= 2) { ok = { pass, mated }; break; } } } finally { altsOff = false; }
      if (!ok) return keyNo(wantMate ? 'no mate' : 'does not play');
      return { c, by: 'key', sure: ok.pass === 0 && ok.mated, end: last };
    };
    const keyHd = (bi, text, r, first) => {                                              // a run "N 1.move" in the key -> a solution header for puzzle N (m: its diagram, null when the line does not fit)
      if (!keyR || bi < keyR.start || first.num !== 1) return null;
      const nm = /(?:^|[\s\])])(\d{1,4})\s+$/.exec(text.slice(Math.max(0, r.s - 12), r.s)); if (!nm) return null;
      const n = +nm[1], byBi = keyR.byBi || (keyR.byBi = new Map(figList.map(x => [x.bi, x]))); let c = keyR.cap.has(n) ? byBi.get(keyR.cap.get(n)) : null; if (c) keyStat.byNumber++; else { c = keyFigs()[n - 1]; if (c && keyR.capNo.has(c.bi) && keyR.capNo.get(c.bi) !== n) c = null; } keyStat.entries++;   // the picture with the number n printed before it, else the n-th picture (never one that carries another number)
       return { n, head: '', strong: true, key: true, m: keyLine(c, text, r, bi) };
    };
    const PAREN = /\([^)]{0,12}$/;                                                       // a run right after "(" ("(or ", "(if "): a side line
    const anchor = (pv, F, fc) => {                                                       // pv: the context whose line runs up to the diagram; F: the diagram's position; fc: the diagram's own context (if any)
      if (!pv || !pv.main || !F || !pv.main.fens.length) return;
      const T = placing(F), fens = pv.main.fens, base = pv.proven || 0;
      /* the runs of this line since the last proof, in reading order: main-line runs, the ok runs that go on from the one before, and after a break the red runs; side lines in brackets left out */
      const cands = [];
      for (let j = pv.bi0 >= 0 ? pv.bi0 : 0; j < out.length; j++) for (const r of out[j].runs) {
        if (r.ctx !== pv.id || r.items[0].num == null || !(r.ok || r.bad) || r.loose || r.threat || r.across || PAREN.test((blocks[j].text || '').slice(Math.max(0, r.s - 14), r.s))) continue;
        const p0 = r.ok ? r.start : ply(r.items[0], pv), n = r.ok && !r.cut ? r.moves.length : r.items.length;
        if (p0 == null || p0 + n <= base) continue;
        cands.push({ r, bi: j, p0, n, end: p0 + n });
      }
      let k = -1; for (let i = fens.length - 1; i >= 0; i--) if (placing(fens[i]) === T) { k = i; break; }
      if (k >= 0) { for (const c of cands) if (c.r.main && c.end <= k && !c.r.bridged && !(c.r.moves || []).some(m => m.fill)) { c.r.sure = true; c.r.unsure = false; }   /* a line with a guessed move stays amber: the next diagram is a link aid, not a proof */ pv.proven = Math.max(base, k); if (fc) fc.anch = { ctx: pv.id, ply: k }; return; }
      /* chains: the candidates taken up one after the other from base, each starting where the one before ended (an ok run from that very position; a red run by its move numbers, a gap of one or two lost half-moves
         allowed before it). A side line at the same move, not in brackets, makes two chains: the one that reaches the diagram wins. A run the last proof covers half-way is taken from there (skip). */
      const items = c => { const r = c.r; if (!r.ok || r.cut || !r.bridged) return r.items; const at = r.at || []; return r.moves.map((m, i) => { const t = at.indexOf(i); return t >= 0 ? r.items[t] : GAP; }); };   // a run's half-moves as text, GAP where a move was filled in
      const chains = [];
      const walk = (at, fen, from, acc) => {
        let more = false;
        for (let i = from; i < cands.length && chains.length < 6; i++) {
          const c = cands[i], gap = c.p0 - at; if (gap < 0 || gap > 2 || (gap && !c.r.bad) || (c.r.ok && (!fen || placing(c.r.fens[0]) !== fen))) continue;
          more = true; acc.push({ c, gap, skip: 0 }); walk(c.end, c.r.ok && !c.r.cut ? placing(c.r.fens[c.r.fens.length - 1]) : null, i + 1, acc); acc.pop();
        }
        if (!more && acc.length) chains.push(acc.slice());
      };
      const half = cands.filter(c => c.p0 < base && c.r.ok && !c.r.cut && placing(c.r.fens[base - c.p0]) === placing(fens[base]));
      if (half.length) for (const c of half) walk(c.end, placing(c.r.fens[c.r.fens.length - 1]), cands.indexOf(c) + 1, [{ c, gap: 0, skip: base - c.p0 }]); else walk(base, placing(fens[base]), 0, []);
      if (!chains.length) return;
      const known = ch => { const mv = [], fs = [fens[base]]; for (const e of ch) { const r = e.c.r; if (e.gap || !r.ok) break; for (let i = e.skip; i < r.moves.length; i++) { mv.push(r.moves[i]); fs.push(r.fens[i + 1]); } if (r.cut) break; } return { mv, fs }; };   // the line along a chain as far as it is known
      const apply = (ch, moves, upto) => {                                                // the moves read along the chain replace the main line from base and relink the chain's runs to it; those ending by ply upto are proven
        const nf = posAfter(fens[base], moves); if (nf.length !== moves.length + 1) return;
        pv.main.moves = pv.main.moves.slice(0, base).concat(moves); pv.main.fens = fens.slice(0, base).concat(nf); pv.main.alts = null; pv.ends = pv.ends.filter(e => e.startPly == null || e.startPly < base);
        let o = 0;
        for (const e of ch) {
          const r = e.c.r, len = e.gap + items(e.c).length - e.skip; if (o + len > moves.length) break;
          const mv = e.skip ? r.moves.slice(0, e.skip).concat(moves.slice(o, o + len)) : moves.slice(o, o + len), st = e.c.p0 - e.gap, was = (r.moves || []).map(m => m.uci).join(' '), sure = st + mv.length <= upto && !mv.some(m => m.fill); o += len;
          delete r.bad; delete r.cut; delete r.needsFig; delete r.at; delete r.bridged;
          Object.assign(r, { ok: true, main: true, ctx: pv.id, start: st, moves: mv, fens: pv.main.fens.slice(st, st + mv.length + 1), unsure: sure ? false : !!r.unsure }); if (sure) r.sure = true;
          const fills = mv.filter(m => m.fill).length; if (fills) { r.bridged = fills; r.at = []; mv.forEach((m, i) => { if (!m.fill) r.at.push(i); }); }
          if (was !== mv.map(m => m.uci).join(' ')) r.corrected = true;
          pv.ends.unshift({ bi: e.c.bi, endFen: r.fens[r.fens.length - 1], beforeLast: r.fens[r.fens.length - 2], endPly: st + mv.length, lastUci: mv[mv.length - 1].uci, fens: r.fens, moves: mv, startPly: st }); if (pv.ends.length > ENDS) pv.ends.length = ENDS;
        }
        pv.proven = upto; if (fc) fc.anch = { ctx: pv.id, ply: upto };
      };
      for (const ch of chains) { const { mv, fs } = known(ch), j = fs.findIndex(f => placing(f) === T); if (j > 0) { apply(ch, mv, base + j); return; } }   // proof: the diagram's position is on the chain
      if (opts._learn) return;                                                           // (the learning pass only counts letters: no repair there)
      const got = [], bud = { steps: 0 }, doubt = m => m.lenient || m.fill || m.alt || m.guess === 'two readings';   // repair: the one chain with the one reading that ends in the diagram, re-reading only what is in doubt
      for (const ch of chains) {
        const pre = []; let k = 0, fen = fens[base], lu = base > 0 ? pv.main.moves[base - 1].uci : null;
        for (; k < ch.length; k++) { const e = ch[k], r = e.c.r; if (e.gap || !r.ok || r.cut || r.bridged || r.moves.some(doubt) || r.items.some(it => it.alts)) break; for (let i = e.skip; i < r.moves.length; i++) pre.push(r.moves[i]); fen = r.fens[r.fens.length - 1]; lu = r.moves[r.moves.length - 1].uci; }
        if (k === ch.length) continue;
        const toks = [].concat(...ch.slice(k).map(e => Array(e.gap).fill(GAP).concat(items(e.c).slice(e.skip)))); if (toks.length > ORACLE_MAX) continue;
        const mv = oracle(fen, toks, lu, T, bud); if (mv) got.push({ ch, mv: pre.concat(mv) });
      }
      if (got.length === 1) apply(got[0].ch, got[0].mv, base + got[0].mv.length);
    };

    /* look-ahead (A3 step 6): runs printed before their diagram ("In the next diagram ... 1 Kg3? Ke1 2 Kg2") wait in that diagram's context, made ahead of time (aheadAt: fig block -> context).
       At the picture, a one-move run nothing chained on from is taken back (red again, as it was) */
    const AHEAD_BLOCKS = 12, aheadAt = {};
    const ownAt = {}, ownStart = fb => { if (fb in ownAt) return ownAt[fb]; let o = null; for (let j = fb + 1; j < blocks.length && j <= fb + AHEAD_BLOCKS && !o; j++) { const k = blocks[j]; if (k.kind === 'fig' || k.kind === 'head') break; const x = findRuns(k.text || '', noteOf(j)).find(r => r.items[0].num != null); if (x) o = { num: x.items[0].num, black: x.items[0].black }; } return (ownAt[fb] = o); };   // the first numbered run after a picture: where the diagram's own line starts
    const aheadDone = ac => { for (const q of ac.pend || []) if (q.ahead1) { const fl = q.fens; ac.ends = ac.ends.filter(e => e.fens !== fl); ['ok', 'main', 'start', 'moves', 'fens', 'unsure', 'cut', 'ahead', 'ahead1', 'across', 'sure'].forEach(k => delete q[k]); Object.assign(q, q.undo); } delete ac.pend; if (!ac.main) ac.side0 = ac.n0 = null; };
    /* Solutions in a chapter of their own under "c/k." headers (Dvoretsky: "1/1. C. Salvioli, 1887" = exercise k of chapter c), no names by the diagrams: paired by the rules and the book order before the main pass.
       Anchors = solutions whose first 4+ chained half-moves play strictly from exactly one diagram before the first header (scan or turned board), kept in book order (the longest increasing chain); any other
       solution takes the one untaken diagram between its neighbouring pairs from which 3+ half-moves play strictly (again while new pairs come), then the same with 2+ (SOL_WIN; leave-one-out on Dvoretsky's anchors: 2 half-moves picked 39 back right, 0 wrong). Unpaired: an empty context (red), never the last board read */
    const SOL_CK = /^\s*(\d{1,2})\s?\/\s?(\d{1,3})\.\s/, SOL_WIN = [3, 2], ordSol = new Map(), ordHd = new Map(), solOrder = { heads: 0, anchors: 0, outOfOrder: 0, window: {}, loo: {} };   // ordHd: key of a solution's first numbered run -> its header; ordSol: key -> { fig, by: 'order' }; solOrder: counts for the benches (loo: each anchor hidden, does the window rule at 2 / 3 half-moves pick it back?)
    if (!opts._learn) {
      const S = [], F = []; let cur = null;
      blocks.forEach((b, bi) => {
        if (b.kind === 'fig') { if (!S.length && figs[b.src]) F.push(b.src); return; }
        const t = b.text || '', h = (b.kind === 'para' || b.kind === 'head') && SOL_CK.exec(t); if (h) S.push(cur = { head: t.slice(h[0].length), key: null, items: [], next: null, stop: false, d: null });
        if (!cur || cur.stop) return;
        for (const r of findRuns(t, noteOf(bi))) { if (r.items[0].num == null) continue; if (cur.key == null) cur.key = bi + ':' + r.s;   // the solution's line: its first numbered run, on through the runs that go on from it move by move
          for (const it of r.items) { const p = it.num * 2 + (it.black ? 1 : 0); if (cur.next != null && p !== cur.next) { cur.stop = true; break; } if (cur.items.length < 6) cur.items.push({ raw: it.raw, black: it.black, fix: fixes[bi + ':' + it.ms] }); cur.next = p + 1; }
          if (cur.stop) break; }
      });
      if (S.length >= 3) {
        const A0 = opts.alts || {};
        S.forEach(s => { const tx = s.items.map(tkOf), sd = s.items.length && s.items[0].black ? 'b' : 'w', geo = /^[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]/.test(tx[0] || '');   // geo: a plain first move, so a diagram whose pieces cannot even reach its square (blockers aside) is skipped unparsed
          s.pl = F.map(src => { let k = 0; if (s.items.length >= 2) for (const f of new Set([figs[src], A0[src] || figs[src]])) { const fs = fenSide(f, sd); if (!geo || BN.reach(fs, tx[0], sd)) k = Math.max(k, BN.parse(tx.join(' '), fs, null, {}).moves.length); } return k; });   // half-moves played strictly from each diagram
          for (const n of [4, 6]) { if (s.items.length < n) break; const c = []; s.pl.forEach((k, d) => { if (k >= n) c.push(d); }); if (c.length === 1) { s.d = c[0]; break; } } });
        const A = S.filter(s => s.d != null), len = A.map(() => 1), prv = A.map(() => -1), keep = new Set();
        A.forEach((s, i) => { for (let j = 0; j < i; j++) if (A[j].d < s.d && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prv[i] = j; } });
        for (let j = A.length ? len.indexOf(Math.max(...len)) : -1; j >= 0; j = prv[j]) keep.add(A[j]);
        A.forEach(s => { if (!keep.has(s)) s.d = null; }); Object.assign(solOrder, { heads: S.length, anchors: keep.size, outOfOrder: A.length - keep.size });
        const pick = (i, n) => { let lo = -1, hi = F.length; for (let j = i - 1; j >= 0; j--) if (S[j].d != null) { lo = S[j].d; break; } for (let j = i + 1; j < S.length; j++) if (S[j].d != null) { hi = S[j].d; break; }
          const taken = new Set(S.filter((x, j) => j !== i).map(x => x.d)), c = []; S[i].pl.forEach((k, d) => { if (k >= n && d > lo && d < hi && !taken.has(d)) c.push(d); }); return c.length === 1 ? c[0] : null; };
        for (const n of [2, 3]) { const L = solOrder.loo[n] = { same: 0, other: 0, none: 0 }; S.forEach((s, i) => { if (s.d == null) return; const d = pick(i, n); L[d == null ? 'none' : d === s.d ? 'same' : 'other']++; }); }
        for (const n of SOL_WIN) for (let more = true; more;) { more = false; S.forEach((s, i) => { if (s.d != null) return; const d = pick(i, n); if (d != null) { s.d = d; solOrder.window[n] = (solOrder.window[n] || 0) + 1; more = true; } }); }
        S.forEach(s => { if (!s.key) return; ordHd.set(s.key, { n: null, head: '', strong: true }); if (s.d != null) ordSol.set(s.key, { fig: F[s.d], by: 'order' }); });   // head '': no name search (the text after the last diagram holds these very headers)
      }
    }
    /* Solutions with no heads (any book; the "c/k." pairing above found nothing): under a heading that says solutions, each paragraph's first numbered line is a unit; the exercises are the diagrams with no line of their own since the last solutions chapter (a chapter ends at the next such diagram). Anchors = units that play 4+ half-moves strictly from exactly one of those diagrams (then 6 if several), kept in book order (the longest rising chain); a unit between two anchors takes the one untaken diagram between them from which 3+ then 2+ half-moves play, only when no other unfilled unit there plays that far from it too (mutual). Fewer than SOLP.MIN anchors (20: PYC chapters have 31-46, a silman test-solutions chapter 13 and paired 22 lines nobody verified) in a chapter, or fewer than 1 in SOLP.SHARE of its diagrams: nothing. Not a context of its own: it only works as a fallback for a line that is red after everything else (solPair, read where opts.runFens is). A leave-one-out count is in solPair.loo */
    const SOLP = { HEAD: /^\W*(?:solutions?|answers?\s+(?:to|for)|keys?\s+to\s+(?:the\s+)?(?:exercises?|problems?|puzzles?|tests?|quizz?(?:es)?|solutions?))\b/i, MIN: 20, SHARE: 5, WORK: 200000, WIN: [3, 2] }, OTH = { MIN: 3, WIN: 30, CAP: 40 }, solPair = new Map(), solPairRej = new Set(), solPairStat = { chapters: 0, units: 0, anchors: 0, window: {}, loo: {}, list: [] };
    if (!opts._learn && !ordHd.size) {
      const A0 = opts.alts || {}, noLine = j => blocks[j].kind === 'fig' && !ownStart(j) && !/\(D\)/.test((blocks[j - 1] && blocks[j - 1].text || '') + (blocks[j - 2] && blocks[j - 2].text || '')); let end = -1;   // a picture the text asks for with "(D)" just before it is part of the solution
      blocks.forEach((hb, hi) => {
        if (hi <= end || hb.kind !== 'head' || (hb.text || '').length > 80 || !SOLP.HEAD.test(hb.text || '')) return;
        let e = hi + 1; while (e < blocks.length && !noLine(e)) e++;
        const F = []; for (let j = end + 1; j < hi; j++) if (noLine(j) && figs[blocks[j].src]) F.push(blocks[j].src); end = e - 1;
        const U = []; for (let j = hi + 1; j < e; j++) { if (blocks[j].kind !== 'para') continue; const r = findRuns(blocks[j].text || '', noteOf(j)).find(x => x.items[0].num != null); if (r) U.push({ key: j + ':' + r.items[0].ms, items: r.items.slice(0, 6).map(it => ({ raw: it.raw, black: it.black, fix: fixes[j + ':' + it.ms] })), d: null }); }
        if (F.length < SOLP.MIN || U.length < SOLP.MIN) return; if (F.length * U.length > SOLP.WORK) { solPairStat.list.push({ head: (hb.text || '').slice(0, 40), figs: F.length, units: U.length, skipped: 'too big' }); return; }   // every unit is played from every diagram: a book with thousands of both (a numbered problem book) is not this case, and costs minutes
        U.forEach(s => { const tx = s.items.map(tkOf), sd = s.items.length && s.items[0].black ? 'b' : 'w', geo = /^[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]/.test(tx[0] || '');
          s.pl = F.map(src => { let k = 0; if (s.items.length >= 2) for (const f of new Set([figs[src], A0[src] || figs[src]])) { const fs = fenSide(f, sd); if (!geo || BN.reach(fs, tx[0], sd)) k = Math.max(k, BN.parse(tx.join(' '), fs, null, {}).moves.length); } return k; });
          for (const n of [4, 6]) { if (s.items.length < n) break; const c = []; s.pl.forEach((k, d) => { if (k >= n) c.push(d); }); if (c.length === 1) { s.d = c[0]; break; } } });
        const A = U.filter(s => s.d != null), len = A.map(() => 1), prv = A.map(() => -1), keep = new Set();
        A.forEach((s, i) => { for (let j = 0; j < i; j++) if (A[j].d < s.d && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prv[i] = j; } });
        for (let j = A.length ? len.indexOf(Math.max(...len)) : -1; j >= 0; j = prv[j]) keep.add(A[j]);
        A.forEach(s => { if (!keep.has(s)) s.d = null; });
        const pick = (i, n) => { let lo = -1, hi = F.length, li = -1, hj = U.length; for (let j = i - 1; j >= 0; j--) if (U[j].d != null) { lo = U[j].d; li = j; break; } for (let j = i + 1; j < U.length; j++) if (U[j].d != null) { hi = U[j].d; hj = j; break; }
          const taken = new Set(U.filter((x, j) => j !== i).map(x => x.d)), c = []; U[i].pl.forEach((k, d) => { if (k >= n && d > lo && d < hi && !taken.has(d)) c.push(d); }); if (c.length !== 1) return null;
          for (let j = li + 1; j < hj; j++) if (j !== i && U[j].d == null && U[j].pl[c[0]] >= n) return null; return c[0]; };   // mutual: no other unfilled unit between the same anchors plays that far from the same diagram
        solPairStat.chapters++; solPairStat.units += U.length; solPairStat.list.push({ head: (hb.text || '').slice(0, 40), figs: F.length, units: U.length, anchors: keep.size }); if (keep.size < SOLP.MIN || keep.size * SOLP.SHARE < F.length) return;
        solPairStat.anchors += keep.size; for (const n of [2, 3]) { const L = solPairStat.loo[n] = solPairStat.loo[n] || { same: 0, other: 0, none: 0 }; U.forEach((s, i) => { if (s.d == null) return; const d = pick(i, n); L[d == null ? 'none' : d === s.d ? 'same' : 'other']++; }); }
        for (const n of SOLP.WIN) for (let more = true; more;) { more = false; U.forEach((s, i) => { if (s.d != null) return; const d = pick(i, n); if (d != null) { s.d = d; solPairStat.window[n] = (solPairStat.window[n] || 0) + 1; more = true; } }); }
        U.forEach(s => { if (s.d != null) solPair.set(s.key, F[s.d]); else solPairRej.add(s.key); });   // an unpaired unit is a solution of its own: the line of the paired one before it does not run on into it
      });
    }
    /* NUMBER MAP (VERSION 39, Leif Nov 20: "we use the numbers to create a map of the lines"): a short caption by a diagram, "AFTER 59. ...Kg5" / "Position after 23.Rxe6", says whose move it is and which number. The nearest one (after the diagram first, then before; none across another diagram) is the diagram's
       number and side. It does not give way to the first numbered line below the diagram (Fig210 of The Practical Endgame: "23. Be3!" above, the diagram, "23. ... Rxf1+" below, caption "AFTER 22. ...N7g6" after it). */
    const capAt = {}, CAPN = /^\W*(?:position\s+)?after\s+(\d{1,3})\s*\.?\s*(\.\.\.|…|\.\.)?\s*[A-Za-z]/i;
    blocks.forEach((b, bi) => { if (b.kind !== 'fig') return; for (const dir of [1, -1]) { for (let k = 1; k <= 3 && !capAt[bi]; k++) { const bj = blocks[bi + dir * k]; if (!bj || bj.kind === 'fig') break; const t = (bj.text || '').trim(), m = bj.kind === 'para' && t.length <= 40 ? CAPN.exec(t) : null; if (m && !/\b\d{1,3}\s*(?:\.{1,3}|…)\s*[A-Za-z]/.test(t.slice(m[0].length))) {   /* one move named: "Position after 32 Rb5+ FISCHER 32... Kc4" names two, the position is after the last, so it is not taken */ const black = !!m[2], n = +m[1]; capAt[bi] = { n0: black ? n + 1 : n, side0: black ? 'w' : 'b', j: bi + dir * k }; } } } });
    /* ANSWER MAP (puzzle books): numbered answers far from their puzzle's picture. (b) by text: the header text ("Navara - Babula, Czech Republic 2011") equals a short paragraph right before / after exactly one picture; (c) by number and order:
       anchors = answers whose first numbered line (2+ half-moves) plays WHOLE, strictly, from exactly one picture, or a caption number standing at a picture; the longest chain that rises in answer order and picture order is kept; between two
       anchors, when the answer numbers and the picture counts agree, each answer takes its picture by counting (not firm: amber); else an answer is tied only if its own line plays whole from exactly one picture between them.
       Never worse than today: the mapped picture needs a board, and an answer whose line plays from the context it has today but not from the mapped picture stays as today. ctx.byAnswer = the header; ctx.byAnswerCount = tied by counting only (its lines are amber, run.answerTie = 'count'). */
    let scanWork = 0; const posCache = new Map(), answerPlan = [], answerStat = { lists: 0, answers: 0, tiedText: 0, tiedLabel: 0, tiedAnchor: 0, tiedCount: 0, tiedGap: 0, notTied: 0, ctxs: 0, lines: 0 };
    if (opts.answerPlan === true && !opts._learn) {
      const picsA = []; blocks.forEach((b, bi) => { if (b.kind === 'fig') picsA.push({ bi, src: b.src, fen: figs[b.src] || null, alt: (opts.alts && opts.alts[b.src]) || null }); });
      if (picsA.length >= ANSWER_PICS_MIN) {
        const MOVE0 = /^(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x?[a-h]?[1-8](?![0-9])|O-O)(?![a-z])/, INLB = /(?:^|\s)(\d{1,4})\s+(?=1\.{1,3}\s*[A-Za-z])/g, HEADM = /^\s*(\d{1,4})\s+\d{1,3}\.{1,3}\s*[A-Za-z]/, HEAD0 = /^\s*(?:\((\d{1,4})\)|(\d{1,4})[).])\s+(\S[\s\S]*)$/, INL = /(?:^|[\s.;,])\((\d{1,4})\)\s+(?=\S)/g, cands = [], runCache = {};
        const runsOf = j => runCache[j] || (runCache[j] = findRuns(blocks[j].text || '', noteOf(j)));
        blocks.forEach((b, bi) => { if (b.kind !== 'para') return; const t = b.text || '', m = HEAD0.exec(t);
          const m4 = !m && HEADM.exec(t);
          if (m && !MOVE0.test(m[3])) cands.push({ n: +(m[1] || m[2]), bi, off: 0, title: m[3], form: m[1] ? 'q' : 'p' }); else if (m4) cands.push({ n: +m4[1], bi, off: 0, title: '', form: 'b' });   /* form 4: a bare number, then the line from move 1 */ else if (!m) { }
          INLB.lastIndex = 0; let qb; while ((qb = INLB.exec(t))) { const off = qb.index + qb[0].indexOf(qb[1]); if (off > 0) cands.push({ n: +qb[1], bi, off, title: '', form: 'b' }); }   /* form 4 inside one block: "1554 1.Qa2 Kf1 2.Qf2 1555 1.Qc4 ..." */
          INL.lastIndex = 0; let q; while ((q = INL.exec(t))) { const off = q.index + q[0].indexOf('('); if (off > 0) cands.push({ n: +q[1], bi, off, title: t.slice(INL.lastIndex).trim(), form: 'q' }); } });
        cands.sort((a, b) => a.bi - b.bi || a.off - b.off);
        // lists: the longest chains with rising numbers (gap <= ANSWER_GAP), repeatedly; a misread number is skipped, not a split
        const used = new Set(), lists = [];
        for (const form of ['p', 'q', 'b', 'i']) { const mine = cands.filter(c => c.form === form);   /* one form per list: "N)" / "(N)" / "N 1.e4" / inline "(N)"; a list's numbers must also be dense (ANSWER_DENSITY) */
          for (let round = 0; round < ANSWER_LISTS_MAX; round++) {
            const rest = mine.filter(c => !used.has(c)); if (rest.length < ANSWER_LIST_MIN) break; const best = new Array(rest.length).fill(1), prv = new Array(rest.length).fill(-1); let top = 0;
            for (let j = 0; j < rest.length; j++) { for (let i = Math.max(0, j - 400); i < j; i++) if (rest[j].n > rest[i].n && rest[j].n - rest[i].n <= ANSWER_GAP && best[i] + 1 > best[j]) { best[j] = best[i] + 1; prv[j] = i; } if (best[j] > best[top]) top = j; }
            if (best[top] < ANSWER_LIST_MIN) break; const chain = []; for (let j = top; j >= 0; j = prv[j]) chain.unshift(rest[j]); chain.forEach(c => used.add(c));
            if (chain.length >= ANSWER_DENSITY * (chain[chain.length - 1].n - chain[0].n + 1)) lists.push(chain); }
        }
        const normT = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), paraKey = [], capRe = /^\s*(?:(\d{1,4})[.)]?\s+)?(?:White|Black)\s+to\s+(?:play|move)\b/i;
        picsA.forEach((p, pi) => { const keys = []; for (const j of [p.bi - 1, p.bi + 1]) { if (keys.length) break; const bj = blocks[j]; if (bj && bj.kind === 'para') { const t = (bj.text || '').trim(); if (t.length >= 8 && t.length <= 120 && !/^\d/.test(t) && !capRe.test(t)) keys.push(normT(t)); } } paraKey[pi] = keys; });
        // caption numbers: a clump of pictures followed by as many captions: the k-th caption is the k-th picture
        const capPic = {}; for (let i = 0; i < picsA.length;) { let j = i; while (j + 1 < picsA.length && picsA[j + 1].bi === picsA[j].bi + 1) j++; const size = j - i + 1; let k = 0;   /* the k-th numbered caption after a clump of pictures belongs to its k-th picture */
          for (let bi = picsA[j].bi + 1; bi < Math.min(blocks.length, picsA[j].bi + 1 + 2 * size + 8); bi++) { const bk = blocks[bi]; if (bk.kind === 'fig') break; const m = capRe.exec(bk.text || ''); if (m && m[1]) { if (k < size && capPic[+m[1]] === undefined) capPic[+m[1]] = i + k; k++; } }
          i = j + 1; }
        /* bare number under a picture ("97" after its picture): counts only when such numbers rise by one under consecutive pictures, in a stretch of ANSWER_LIST_MIN or more (page numbers and years do not) */
        { const bn = []; picsA.forEach((p, pi) => { const nb = blocks[p.bi + 1]; if (nb && nb.kind === 'para' && /^\s*\d{1,4}\s*$/.test(nb.text || '')) bn.push({ pi, n: +nb.text }); });
          for (let i = 0; i < bn.length;) { let j = i; while (j + 1 < bn.length && bn[j + 1].n === bn[j].n + 1 && bn[j + 1].pi === bn[j].pi + 1) j++; if (j - i + 1 >= ANSWER_LIST_MIN) for (let k = i; k <= j; k++) if (capPic[bn[k].n] === undefined) capPic[bn[k].n] = bn[k].pi; i = j + 1; } }
        const FASTTOK = /^([KQRBN])?[a-h]?[1-8]?x?([a-h][1-8])(?:=[QRBN])?$/, PCN = { P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6 };
        const fitsFast = (pc, t1) => { const a = FASTTOK.exec(t1); if (!a) return BN.fits(pc.pos, t1);   /* BN.fits for a modern move: some move of that piece to that square; the moves of a board are listed once */
          if (!pc.dset) pc.dset = new Set(pc.pos.gen(false).map(m => Math.abs(pc.pos.b[m & 63]) * 64 + ((m >> 6) & 63))); return pc.dset.has(PCN[a[1] || 'P'] * 64 + (8 - +a[2][1]) * 8 + a[2].charCodeAt(0) - 97); };
        const playsAt = (h, pi) => { if (!h.run) return true; const side = h.run.items[0].black ? 'b' : 'w', p = picsA[pi]; for (const fen of new Set([p.fen, p.alt || p.fen])) { const x = tryParse(fenSide(fen, side), h.run.items, undefined, 0); if (x.ok && !x.failed && x.moves.length === h.run.items.length) return true; } return false; };   /* does the answer's first line play whole from this picture (used when it plays from too many to list them) */
        for (const list of lists) {
          list.forEach((h, k) => { h.end = k + 1 < list.length ? list[k + 1] : null; h.run = null; const last = h.end ? h.end.bi : h.bi + ANSWER_SPAN;
            for (let j = h.bi; j <= Math.min(last, h.bi + ANSWER_SPAN) && !h.run; j++) { if (!blocks[j] || blocks[j].kind === 'fig') break; for (const q of runsOf(j)) { if (j === h.bi && q.s < h.off) continue; if (h.end && j === h.end.bi && q.s >= h.end.off) continue; if (q.items[0].num != null && !q.square) { h.run = q; break; } } if (h.end && j >= h.end.bi) break; } });
          if (list.filter(h => h.run).length < ANSWER_LINE_SHARE * list.length) continue;
          answerStat.lists++; answerStat.answers += list.length;
          /* a huge book (the budget counts pictures looked at over all answers): its pictures are not scanned for every answer (no play anchors, no gap); caption numbers and text still tie, and each is tried on its own picture only */
          list.forEach(h => { h.whole = []; h.many = false; if (!h.run || h.run.items.length < 1) return; if (capPic[h.n] != null && picsA[capPic[h.n]].fen) { h.many = true; return; } if (scanWork > ANSWER_SCAN_BUDGET) { h.many = true; return; } scanWork += picsA.length;   /* a caption number stands at a picture: only that picture is tried (playsAt), the book's pictures are not scanned */ const side = h.run.items[0].black ? 'b' : 'w', t1 = BN.tokens(tkOf(h.run.items[0]))[0];
            const fitsAt = []; picsA.forEach((p, pi) => { if (!p.fen) return; for (const fen of new Set([p.fen, p.alt || p.fen])) { const key = side + fen, pc = posCache.get(key) || (posCache.set(key, { f2: fenSide(fen, side), pos: new C.Pos().setFen(fenSide(fen, side)) }), posCache.get(key)); if (t1 && fitsFast(pc, t1)) fitsAt.push([pi, pc.f2]); } });
            for (const [pi, f2] of fitsAt) { if (h.whole[h.whole.length - 1] === pi) continue; const x = tryParse(f2, h.run.items, undefined, 0); if (x.ok && !x.failed && x.moves.length === h.run.items.length) { h.whole.push(pi); if (h.whole.length >= ANSWER_WHOLE_MAX) { h.many = true; break; } } } });   /* a line that plays whole from that many boards proves nothing: no play anchor, no gap (and the scan stops, which keeps the pass cheap) */
          // text ties
          list.forEach(h => { const cut = h.title.search(/\d{1,3}\.{1,3}\s*[A-Za-z]/), title = normT(cut > 0 ? h.title.slice(0, cut) : h.title); h.pic = null; if (title.length < 8) return; const hit = []; picsA.forEach((p, pi) => { if (p.fen && paraKey[pi].some(k => k.length >= 8 && (title.startsWith(k) || k.startsWith(title)))) hit.push(pi); }); if (hit.length === 1) { h.pic = hit[0]; h.how = 'text'; } });
          // anchors: text ties, a line that plays whole from exactly one picture, a caption number at a picture
          list.forEach(h => { if (h.pic != null) return; if (h.run && h.run.items.length >= 2 && h.whole.length === 1) { h.pic = h.whole[0]; h.how = 'anchor'; } else if (capPic[h.n] != null && picsA[capPic[h.n]].fen && (h.many ? playsAt(h, capPic[h.n]) : (!h.whole.length || h.whole.includes(capPic[h.n])))) { h.pic = capPic[h.n]; h.how = 'anchor'; } });
          const A = list.map((h, k) => h.pic != null ? k : -1).filter(k => k >= 0), len = new Array(A.length).fill(1), pv = new Array(A.length).fill(-1); let tp = -1;
          for (let j = 0; j < A.length; j++) { for (let i = 0; i < j; i++) if (list[A[i]].pic < list[A[j]].pic && len[i] + 1 > len[j]) { len[j] = len[i] + 1; pv[j] = i; } if (tp < 0 || len[j] > len[tp]) tp = j; }
          const keep = new Set(); for (let j = tp; j >= 0; j = pv[j]) keep.add(A[j]); list.forEach((h, k) => { if (h.pic != null && !keep.has(k)) { h.pic = null; h.how = null; } });
          const ak = A.filter(k => keep.has(k));
          for (let q = 0; q + 1 < ak.length; q++) { const a = list[ak[q]], b2 = list[ak[q + 1]];
            for (let k = ak[q] + 1; k < ak[q + 1]; k++) { const h = list[k]; if (h.pic != null) continue;
              if (b2.n - a.n === b2.pic - a.pic) { const pi = a.pic + (h.n - a.n); if (pi > a.pic && pi < b2.pic && picsA[pi].fen) { h.pic = pi; h.how = 'count'; } continue; }
              const inGap = h.run && h.run.items.length >= 2 && !h.many ? h.whole.filter(pi => pi > a.pic && pi < b2.pic) : []; if (inGap.length === 1) { h.pic = inGap[0]; h.how = 'gap'; } } }
          list.forEach((h, hk) => { const nx = list[hk + 1]; if (h.pic == null || !picsA[h.pic].fen) { answerStat.notTied++; return; }
            let lastBi = nx ? nx.bi : Math.min(blocks.length - 1, h.bi + ANSWER_SPAN), lastOff = nx ? nx.off : null; if (nx && nx.off === 0 && nx.bi > h.bi) { lastBi = nx.bi - 1; lastOff = null; }
            if (nx && nx.bi === h.bi && nx.off <= h.off) { answerStat.notTied++; return; }
            for (let j = h.bi + 1; j <= lastBi; j++) if (blocks[j].kind === 'fig') { lastBi = j - 1; lastOff = null; break; }
            answerPlan.push({ plays: !h.run || h.whole.includes(h.pic) || (h.many && playsAt(h, h.pic)), bi: h.bi, off: h.off, lastBi, lastOff, n: h.n, src: picsA[h.pic].src, how: h.how, text: ('(' + h.n + ') ' + h.title).slice(0, 60) }); });
        }
        /* LABEL PAIRS (Dvoretsky-style books): an exercise and its solution carry the same bare two-part label ("1-35 Ligterink - Keene"), no label word, far apart. The label printed beside a picture (the side the book prints them on, by vote) is the exercise's; the same label printed again later and with no picture beside it is the header of its solution. A label counts only with a list: ANSWER_LIST_MIN or more solution headers with the same chapter number whose numbers rise by small steps. N = 0 is never a label ("1-0", "0-1"). A text tie: it goes through the same per-answer pass as the others. */
        { const LABRE = /^\s*(?:(?:Exercises?|Ex\.|No\.|Problem|Puzzle|Position|Test)\s+)?(\d{1,2})\s?[-–]\s?(\d{1,3})(?![\d-])\s*([\s\S]*)$/i, labs = [], picAt = new Map(); picsA.forEach((p, pi) => picAt.set(p.bi, pi));
          blocks.forEach((b, bi) => { if (b.kind !== 'para' && b.kind !== 'head') return; const m = LABRE.exec(b.text || ''); if (!m || +m[1] < 1 || +m[2] < 1) return; labs.push({ bi, c: +m[1], n: +m[2], key: +m[1] + '-' + +m[2], title: (m[3] || '').trim() }); });
          if (labs.length >= 2 * ANSWER_LIST_MIN) {
            const isLab = new Set(labs.map(l => l.bi)), figSide = (bi, dir) => { for (let d = 1; d <= 2; d++) { const j = bi + dir * d; if (j < 0 || j >= blocks.length || isLab.has(j)) return -1; if (picAt.has(j)) return picAt.get(j); } return -1; };
            const byKey = {}; labs.forEach(l => { (byKey[l.key] = byKey[l.key] || []).push(l); });
            /* the side the book prints its pictures on (before or after their label): a picture that sits on both sides of the labels (label, picture, label, picture) is no vote; the vote is the solutions: over the labels printed twice, on which side's picture does the solution's first numbered line play whole? */
            const labBis = labs.map(l => l.bi), nextLab = bi => { for (const x of labBis) if (x > bi) return x; return blocks.length; }; let vPlus = 0, vMinus = 0;
            Object.keys(byKey).forEach(k => { const occ = byKey[k]; if (occ.length < 2) return; const ex = occ[0], so = occ[occ.length - 1], pa = figSide(ex.bi, 1), pb = figSide(ex.bi, -1); if (pa < 0 || pb < 0 || so.bi <= ex.bi) return;
              let run = null; for (let j = so.bi; j < Math.min(nextLab(so.bi), so.bi + ANSWER_SPAN) && !run; j++) { if (blocks[j].kind === 'fig') break; for (const q of runsOf(j)) { if (q.items[0].num != null && !q.square) { run = q; break; } } }
              if (!run) return; const hh = { run, many: false }, a = picsA[pa].fen && playsAt(hh, pa), b = picsA[pb].fen && playsAt(hh, pb); if (a && !b) vPlus++; else if (b && !a) vMinus++; });
            const side = vPlus >= vMinus ? 1 : -1;
            const sols = []; Object.keys(byKey).forEach(k => { const occ = byKey[k]; if (occ.length < 2) return; const ex = occ[0], sol = occ[occ.length - 1], pe = figSide(ex.bi, side); if (pe < 0 || !picsA[pe].fen || figSide(sol.bi, side) >= 0) return; sols.push({ c: sol.c, n: sol.n, bi: sol.bi, off: 0, title: sol.title, pic: pe }); });   // (a solution with a picture beside its label, on the side the book prints them, reprints the board: left alone)
            const byC = {}; sols.forEach(h => { (byC[h.c] = byC[h.c] || []).push(h); }); const chosen = [];
            Object.keys(byC).forEach(c => { let rest = byC[c].sort((a, b) => a.bi - b.bi);
              for (let round = 0; round < 3 && rest.length >= ANSWER_LIST_MIN; round++) { const best = new Array(rest.length).fill(1), prv = new Array(rest.length).fill(-1); let top = 0;
                for (let j = 0; j < rest.length; j++) { for (let i = 0; i < j; i++) if (rest[j].n > rest[i].n && rest[j].n - rest[i].n <= ANSWER_GAP && best[i] + 1 > best[j]) { best[j] = best[i] + 1; prv[j] = i; } if (best[j] > best[top]) top = j; }
                if (best[top] < ANSWER_LIST_MIN) break; const chain = []; for (let j = top; j >= 0; j = prv[j]) chain.unshift(rest[j]); rest = rest.filter(h => !chain.includes(h));
                if (chain.length >= ANSWER_DENSITY * (chain[chain.length - 1].n - chain[0].n + 1)) chain.forEach(h => { h.chain = chain; chosen.push(h); }); } });
            chosen.sort((a, b) => a.bi - b.bi);
            chosen.forEach((h, k) => { h.run = null; const nx = chosen[k + 1], last = nx ? nx.bi : h.bi + ANSWER_SPAN;
              for (let j = h.bi; j <= Math.min(last, h.bi + ANSWER_SPAN) && !h.run; j++) { if (!blocks[j] || blocks[j].kind === 'fig') break; for (const q of runsOf(j)) { if (j === h.bi && q.s < h.off) continue; if (nx && j === nx.bi && q.s >= nx.off) continue; if (q.items[0].num != null && !q.square) { h.run = q; break; } } if (nx && j >= nx.bi) break; } });
            const seenChain = new Set();
            chosen.forEach((h, k) => { if (!seenChain.has(h.chain)) { seenChain.add(h.chain); if (h.chain.filter(g => g.run).length < ANSWER_LINE_SHARE * h.chain.length) { h.chain.forEach(g => { g.drop = true; }); return; } answerStat.lists++; answerStat.answers += h.chain.length; } });
            chosen.forEach((h, k) => { if (h.drop || !h.run || answerPlan.some(e => e.bi === h.bi)) return; const nx = chosen[k + 1]; let lastBi = nx ? nx.bi : Math.min(blocks.length - 1, h.bi + ANSWER_SPAN), lastOff = null; if (nx && nx.bi > h.bi) lastBi = nx.bi - 1;
              for (let j = h.bi + 1; j <= lastBi; j++) if (blocks[j].kind === 'fig') { lastBi = j - 1; break; }
              if (lastBi < h.bi) return;
              answerPlan.push({ plays: playsAt(h, h.pic), bi: h.bi, off: 0, lastBi, lastOff, n: h.n, src: picsA[h.pic].src, how: 'label', text: (h.c + '-' + h.n + ' ' + h.title).slice(0, 60) }); });
          } }
      }
    }
    if (opts.answerPlanOnly) return { answerPlan: answerStat.lists ? answerPlan : undefined, answerMap: answerStat.lists ? answerStat : undefined };
    /* LABEL ORDER MAP: books whose pictures come in clumps apart from the text that names them ("Diagram 1-9", "Diagram 1-10" under three pictures in a row). Inside a chapter (picture index in the book, every fig block counted) minus
       (label number) is constant. Proof per label: the first numbered line of 2+ half-moves after it plays WHOLE, strictly, from exactly one picture of the book. A (label word, chapter) has a BASE when LABEL_BASE_MIN labels agree on it, or
       its one proof line has LABEL_BASE_PLIES+ half-moves. At a label-only block of such a chapter whose mapped picture has a board, the text after it gets a context on the MAPPED picture, as if that fig block stood right there (ctx.byLabel).
       Never worse than today: a label whose line plays from the most recent picture but not from the mapped one keeps today's context; the text already sits on the mapped picture: nothing to do; no base: nothing to do. No check is weakened: the line must play from that picture as any line does. */
    const labelAt = {}, labelPlanList = [], labelStat = { chapters: 0, labels: 0, noBase: 0, kept: 0, ctxs: 0, lines: 0, refused: 0 }; let labBisAll = [];
    if (!opts._learn && opts.labelMap !== false) {
      const LAB_RE = new RegExp('^\\s*(' + LABEL_WORDS + ')\\s*(\\d+)(?:\\s?[-.–]\\s?(\\d+))?\\s*[.:]?\\s*$', 'i'), figsAll = [], labs = [], labCache = {};
      blocks.forEach((b, bi) => { if (b.kind === 'fig') { figsAll.push({ bi, src: b.src, fen: figs[b.src] || null, alt: (opts.alts && opts.alts[b.src]) || null }); return; } if (b.kind !== 'para' && b.kind !== 'head') return; const m = LAB_RE.exec((b.text || '').trim()); if (m) labs.push({ bi, text: (b.text || '').trim(), word: m[1].toLowerCase().replace(/[^a-z]/g, '').slice(0, 3), ch: m[3] != null ? +m[2] : 0, n: m[3] != null ? +m[3] : +m[2], before: figsAll.length }); });
      if (labs.length >= 2 && figsAll.length >= 2) {
        labBisAll = labs.map(l => l.bi); const rows = {};
        labs.forEach((lb, li) => {
          const end = Math.min(li + 1 < labs.length ? labs[li + 1].bi : lb.bi + LABEL_WINDOW, lb.bi + LABEL_WINDOW); let run = null;
          for (let j = lb.bi + 1; j < end && !run; j++) { const bj = blocks[j]; if (!bj || bj.kind === 'fig') break; const rj = labCache[j] || (labCache[j] = findRuns(bj.text || '', noteOf(j))); run = rj.find(q => q.items.length >= 2 && q.items[0].num != null && !q.square) || null; }
          if (!run) return; const side = run.items[0].black ? 'b' : 'w', whole = [];
          figsAll.forEach((fg, fi) => { if (!fg.fen) return; for (const fen of new Set([fg.fen, fg.alt || fg.fen])) { const fs2 = fenSide(fen, side), pos = new C.Pos().setFen(fs2), t1 = BN.tokens(tkOf(run.items[0]))[0]; if (!t1 || !BN.fits(pos, t1)) continue; const x = tryParse(fs2, run.items, undefined, 0); if (x.ok && !x.failed && x.moves.length === run.items.length) { whole.push(fi); break; } } });
          lb.whole = whole; if (whole.length === 1) { const k = lb.word + '|' + lb.ch; (rows[k] = rows[k] || []).push({ d: whole[0] - lb.n, plies: run.items.length }); }
        });
        const base = {}; Object.keys(rows).forEach(k => { const c = {}; rows[k].forEach(r => { c[r.d] = (c[r.d] || 0) + 1; }); const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; if (best[1] >= LABEL_BASE_MIN) base[k] = +best[0]; else if (rows[k].length === 1 && rows[k][0].plies >= LABEL_BASE_PLIES) base[k] = rows[k][0].d; });
        labelStat.chapters = Object.keys(base).length; labelStat.labels = labs.length;
        labs.forEach(lb => { const k = lb.word + '|' + lb.ch; if (base[k] == null) { labelStat.noBase++; return; } const idx = lb.n + base[k], fg = figsAll[idx];
          if (!fg || !fg.fen) { labelStat.kept++; return; }
          if (lb.whole && lb.whole.length && !lb.whole.includes(idx)) { labelStat.kept++; const rc = figsAll[lb.before - 1]; if (rc && rc.fen && lb.whole.includes(lb.before - 1)) labelAt[lb.bi] = { src: rc.src, text: null }; return; }   // its own line does not play from the mapped picture: today's context (the most recent picture, when the earlier labels moved the text away from it)
          labelAt[lb.bi] = { src: fg.src, text: lb.text }; labelPlanList.push({ bi: lb.bi, src: fg.src, text: lb.text }); });
      }
    }
    if (opts.labelPlanOnly) return { labelPlan: labelPlanList, labelMap: labelStat, labBis: labBisAll };
    blocks.forEach((b0, bi) => {
      const b = labelAt[bi] && !(ctx && ctx.kind === 'fig' && ctx.fig === labelAt[bi].src) ? { kind: 'fig', src: labelAt[bi].src, byLabel: labelAt[bi].text } : b0;   // a label-only block with a mapped picture (unless the text already sits on it): handled as if that fig block stood here
      curBi = bi; const inKey = inKeyAt(bi); const res = { runs: [] }; out.push(res); const text = inKey ? keyTx(b.text || '') : b.text || ''; curFx = new Set(b.fx || (b.el && b.el.getAttribute ? (b.el.getAttribute('data-fx') || '').split(',').filter(Boolean).map(Number) : [])); curAlts = b.alts || (b.el && b.el.getAttribute ? altsOf(b.el.getAttribute('data-alts')) : {});
      if (b.kind === 'fig') { if (!inGame) { const pv = ctx && (ctx.main ? ctx : ctx.prev); if (aheadAt[bi]) { ctx = aheadAt[bi]; last = null; aheadDone(ctx); } else newCtx('fig', figs[b.src] || null, b.src); ctx.prev = pv || null; ctx.bi = bi; ctx.capNum = capAt[bi] || null; if (b.byLabel) ctx.byLabel = b.byLabel; figList.push(ctx); anchor(pv, figs[b.src], ctx); } else { res.fig = { ctx: ctx && ctx.id }; anchor(ctx && ctx.main ? ctx : null, figs[b.src], null);
            /* G1 (VERSION 19): a diagram inside a game is a known board at a known ply: the ply after the last numbered item of the 3 blocks before it (no heading or other diagram between); a chain end of the same ply always comes first (pushed to the END of the ends), and the next numbered run of 2+ moves is offered the board at its own ply (dnext). Runs from it are unsure (amber) */
            if (ctx && figs[b.src]) { const dfs = [figs[b.src]].concat(opts.alts && opts.alts[b.src] && opts.alts[b.src] !== figs[b.src] ? [opts.alts[b.src]] : []); ctx.dpend = { bi, f: dfs }; if (ctx.main && ctx.n0 != null) { for (let j = out.length - 2; j >= 0 && j >= bi - 3; j--) { if (blocks[j].kind === 'head' || blocks[j].kind === 'fig') break; const rs = out[j].runs.filter(r => r.items[0] && r.items[0].num != null && !r.square && !r.mention); if (!rs.length) continue; const lr = rs[rs.length - 1], it = lr.items[lr.items.length - 1], gp = ply(it, ctx) + 1; if (gp < 1) break; dfs.forEach(f0 => ctx.ends.push({ bi, endFen: fenSide(f0, it.black ? 'w' : 'b'), beforeLast: null, endPly: gp, lastUci: null, fens: null, moves: null, startPly: null, dsync: true })); break; } } } } return; }
      if (/^\s*GAME\s+\d+/i.test(text) && (b.kind === 'head' || b.kind === 'para')) { const gn = +/\d+/.exec(text)[0]; if (!inGame || gn !== gameNo || /^\s*GAME\s+\d+\s*\./i.test(text)) { gameNo = gn; newCtx('game', C.START); inGame = true; return; } }   // the number of the running game again: a page header, the game goes on; "Game 6.-If now" (a period after the number) is a note to a game printed elsewhere and starts over
      if (b.kind === 'head' && /\b(CHAPTER|PART)\b/i.test(text)) { inGame = false; }
      if (b.kind === 'head') secHead(text);
      if (/^\s*Example\s+\d+/i.test(text) && !inGame) { const pv = ctx && ctx.kind === 'fig' && !ctx.main ? ctx : null; newCtx('example', pv ? pv.fen0 : null, pv ? pv.fig : null); }   // "Example 8. In the above position ...": the diagram just before is its position
      /* a position written out in words ("White: Kg1, Rd1; Black: Ke8"): a full one starts a new context like a diagram; a partial one is only shown */
      const tps = !inGame && b.kind === 'para' && root.BookTextPos ? root.BookTextPos.find(text, { letters: opts.letters }) : []; if (tps.length) res.textPos = tps;
      let ti = 0; const takeTp = upto => { while (ti < tps.length && tps[ti].s < upto) { const t = tps[ti++]; if (!t.partial) { newCtx('text', t.fen); t.ctx = ctx.id; } } };
      const RS = findRuns(text, noteOf(bi)); if (!RS.length) { const h = solHead(text, b); if (h) pend = Object.assign(h, { bi }); }
      for (const r of RS) {
        if (tps.some(t => r.s < t.e && r.e > t.s)) continue;     // "Kg1" inside the list is a piece, not a move
        takeTp(r.s);
        const run = { s: r.s, e: r.e, items: r.items.map(i => ({ s: i.s, ms: i.ms, e: i.e, raw: i.raw, num: i.num, black: i.black, numOff: i.numOff, hole: i.hole, dirty: i.dirty, alts: curAlts[i.ms] || curAlts[i.s], fix: fixes[bi + ':' + i.ms] })), ctx: ctx ? ctx.id : null, ok: false };
        res.runs.push(run);
        if (!ctx) newCtx('start', null), run.ctx = ctx.id;
        const first = run.items[0];
        const kh = keyHd(bi, text, r, first);   // a key entry "N 1.move": puzzle N; in the key every other block / "1." starts an empty context (no shared one that grows with every red run), and nothing starts from the initial position
        if (inKey && !kh && ((res.runs.length === 1 && !(ctx && ctx.keyEnd >= bi)) || (first.num === 1 && !first.black && !/[(\[]\s*$/.test(text.slice(Math.max(0, r.s - 6), r.s))))) { newCtx('start', null); run.ctx = ctx.id; }
        /* a solution far from its puzzle: its own context on that diagram. A header with names or a year that fits no diagram starts an empty context (not another puzzle's board) */
        const hd = kh || first.num != null && !res.runs.slice(0, -1).some(x => x.items[0].num != null) && (ordHd.get(bi + ':' + r.s) || solHead(text.slice(0, r.s), b) || (pend && bi - pend.bi <= 2 ? pend : null) || (solSec && solSec.n != null && !solSec.used && (solSec.used = true) ? { n: solSec.n, head: '', strong: true } : null)); if (first.num != null) pend = null;   // a square named in prose before the moves does not use the waiting header up (Woodpecker: 136 solutions)   // "SOLUTION 3" as a heading: its first numbered run (strong: when no test diagram fits, an empty context, never the last solution's board)   // only the first numbered run of the block (a square named before it does not count): the later runs of a solution continue its line
        if (hd) { const m = hd.key ? hd.m : solFig(hd.head, run.items, bi + ':' + r.s, hd.n, solSec); if (m) { const c = m.c, o = newCtx('fig', c.fen0, c.fig); o.bi = c.bi; o.cap = c.cap; o.of = c.id; o.sol = c.sol = { bi, s: r.s, n: hd.n, by: m.by }; if (hd.key) { o.keySure = !!m.sure; o.keyEnd = m.end; keyStat.linked++; if (m.sure) keyStat.sure++; } lastSol = c.id; run.ctx = ctx.id; if (m.by === 'name' && hd.n != null) { offs.push(figList.indexOf(c) - hd.n); if (offs.length > 7) offs.shift(); }
            /* "... 1918 20.00h61! Kh8 21.Qxe5": a move number whose move could not be read right before the run: the solution's first move is lost. The line starts there with an empty main line, so the run needs a bridge (or stays red), and is never taken as the first move */
            const lm = /(?:^|\s)(\d{1,3})(\.{1,3})\s*(\S+)[\s!?]*$/.exec(text.slice(0, r.s)); if (lm && !/^\d/.test(lm[3]) && lm.index > 0) { o.n0 = +lm[1]; o.side0 = lm[2].length >= 2 ? 'b' : 'w'; o.main = { fens: [fenSide(c.fen0, o.side0)], moves: [] }; o.lost = true; } }
          else if (hd.strong) { newCtx('start', null); run.ctx = ctx.id; } }
        let tries = [];
        /* the run read as r from point cd of context c, at ply p: take it, and grow c's main line when the run is on it */
        const accept = (c, cd, p, r) => {
          const fens = posAfter(cd.fen, r.moves); Object.assign(run, { ok: true, start: p, moves: r.moves, fens, unsure: !!r.unsure || !!cd.ds, _ds: !!cd.ds }); if (r.cut) run.cut = r.cut;   // cut: that many moves at the end of the text were not read (unproven repairs)
          if (c !== ctx) Object.assign(run, { ctx: c.id, across: true });
          if (cd.from === 'main') {                       // on the main line? extend it if it goes further
            const mm = c.main.moves; let same = true; for (let i = 0; i < r.moves.length && p + i < mm.length; i++) if (mm[p + i].uci !== r.moves[i].uci) { same = false; break; }
            if (same) {
              run.main = true;
              if (c.kind === 'game' && b.kind !== 'table') { if (p + r.moves.length > mm.length) run.main = false; }
              else { const grew = p + r.moves.length > mm.length; for (let i = mm.length - p; i < r.moves.length; i++) { if (i < 0) continue; mm.push(r.moves[i]); c.main.fens.push(fens[i + 1]); } if (grew) c.main.alts = r.alts && p + r.moves.length === mm.length ? { at: p, list: r.alts, run, f0: cd.fen } : null; }
            }
          }
          return true;
        };
        const attempt = (c, p) => {
          const cands = points(c, e => e === p, p);
          for (const pass of passes) for (const cd of (pass ? cands.slice(0, 2) : cands)) { const r = tryParse(cd.fen, run.items, cd.lu, pass); if (r.ok && !r.failed) { const okk = accept(c, cd, p, r); if (okk) { run._alt = []; const k4 = f => f.split(' ').slice(0, 4).join(' '), e1 = k4(run.fens[run.fens.length - 1]); for (const cd2 of cands) { if (cd2 === cd || cd2.fen === cd.fen) continue; const r2 = tryParse(cd2.fen, run.items, cd2.lu, pass); if (r2.ok && !r2.failed && r2.moves.length === r.moves.length) { const f2 = posAfter(cd2.fen, r2.moves); if (k4(f2[f2.length - 1]) !== e1 && !run._alt.some(a => k4(a.endFen) === k4(f2[f2.length - 1]))) run._alt.push({ bi, endFen: f2[f2.length - 1], beforeLast: f2[f2.length - 2], endPly: p + r2.moves.length, lastUci: r2.moves[r2.moves.length - 1].uci, fens: f2, moves: r2.moves, startPly: p, ds: cd2.ds }); } } } return okk; } tries.push(r); }   // T2 (VERSION 18): alt ends, see lab/r3-p-altends.js
          return false;
        };
        /* an opening line ("1.e4 e5 2.Nf3") that fits no diagram starts from the initial position, in a context of its own */
        const fromStart = cutOk => {
          if (first.num !== 1 || first.black || run.items.length < 2) return false;
          let r = null, cutN = 0; for (const pass of passes) { r = tryParse(C.START, run.items, undefined, pass); if (r.ok && !r.failed) break; }   // VERSION 37: the repair reading too (a book that prints captures without x: "3.Ne5"), strict first
          if (!r.ok || r.failed) { if (!cutOk) return false; let best = null; for (const pass of passes) { const rr = tryParse(C.START, run.items, undefined, pass), mv = borne(rr.moves); if (mv.length >= 2 && (!best || mv.length > best.length)) best = mv; } if (!best) return false; r = { moves: best, unsure: true }; cutN = run.items.length - best.length; }   // R1 (VERSION 20): a "1." line that plays 2+ half-moves from the start and then fails is linked as a cut prefix (the partial() rule)
          const old = ctx, oldLast = last; newCtx('start', C.START); ctx.prev = old.main ? old : old.prev; ctx.side0 = 'w'; ctx.n0 = 1; ctx.main = { fens: posAfter(C.START, r.moves), moves: r.moves.slice() };
          run.ctx = ctx.id; Object.assign(run, { ok: true, main: true, start: 0, moves: r.moves, unsure: !!r.unsure }); if (cutN > 0) { run.cut = cutN; run.cutStart = true; run.fens = posAfter(C.START, r.moves); ctx = old; last = oldLast; } return true;   // a cut start is a side show: the text goes on in the context it was in (a failed guess must not take over the chain)
        };
        /* nothing links the whole run: its longest legal start from a point at ply p (two moves at least) is linked and the rest stays red (cut). A run broken by one unreadable move still shows the board up to it */
        const partial = (c, p) => {
          let best = null;
          for (const pass of passes) for (const cd of points(c, e => e === p, p)) { const r = tryParse(cd.fen, run.items, cd.lu, pass), mv = borne(r.moves); if (mv.length >= 2 && (!best || mv.length > best.mv.length)) best = { cd, r, mv }; }
          if (!best) return false;
          accept(c, best.cd, p, { moves: best.mv, unsure: true }); run.cut = run.items.length - best.mv.length; return true;
        };
        /* nothing fits at ply p of context c: fill in a missing move or two (exact, only when the fill is certain). Never an approximate board: a run that cannot be followed by the rules stays unlinked */
        /* CHAIN REPAIR, the last stage of rescue() (opts.chainRepair, default off). The certain fills failed. Enumerate the ways to read the run: (a) one or two half-moves missing before it, (b) a hole inside it shown by the
           printed numbers ("7 O-O 8 b3": Black's 7th is not printed), (c) one token that cannot be read or is illegal. Then ask the later text of the same game: the next numbered runs (and the diagrams between them) are tried, strictly,
           at their printed ply from the positions each way leaves; a way counts the runs it links that nothing links without it. The best way is taken only when it links 2+ such runs; ties only when they link the same runs. The run is amber and bridged,
           carries run.look, is no end of the main line (never extends it) and passes its doubt on (ds). */
        const lookRescue = (c, p) => {
          if (!opts.chainRepair || opts._learn || (c.lookN || 0) >= 30 || !c.main) return null; c.lookN = (c.lookN || 0) + 1; chainStat.tried++;
          const n = run.items.length, ri = RS.indexOf(r), L = c.main.fens.length - 1, ways = []; let capped = false;
          const aligned = BN.tokens(run.items.map(tkOf).join(' ')).length === n;
          const push = (cd, ply, moves, nfill, at, kase) => ways.push({ cd, ply, moves, nfill, at, kase });
          for (const cd of points(c, e => p - e >= 1 && p - e <= 2, p - L >= 1 && p - L <= 2 ? L : null).sort((x, y) => (p - x.ply) - (p - y.ply)).slice(0, 3)) {      // (a)
            const k = p - cd.ply, arr = fillAll(cd.fen, k, cd.lu, run.items); if (arr === null) { capped = true; continue; } arr.forEach(w => push(cd, cd.ply, w.fills.concat(w.r.moves), k, run.items.map((x, i) => k + i), 'a'));
          }
          const hi = run.items.findIndex(it => it.hole);
          if (hi > 0) for (const cd of points(c, e => e === p, p)) {                                                                                               // (b)
            const pre = tryParse(cd.fen, run.items.slice(0, hi), cd.lu, 0); if (!pre.ok || pre.failed || pre.moves.length !== hi) continue; const gap = run.items[hi].hole, fp = posAfter(cd.fen, pre.moves)[hi];
            const arr = fillAll(fp, gap, pre.moves[hi - 1].uci, run.items.slice(hi)); if (arr === null) { capped = true; continue; }
            arr.forEach(w => push(cd, p, pre.moves.concat(w.fills, w.r.moves), gap, run.items.map((x, i) => i < hi ? i : i + gap), 'b'));
          }
          if (aligned && hi <= 0) for (const cd of points(c, e => e === p, p)) {                                                                                   // (c)
            const r0 = tryParse(cd.fen, run.items, cd.lu, passes[passes.length - 1]), i = r0.failed ? r0.failed.i : -1; if (i < 0 || r0.moves.length !== i || n - i - 1 < 1) continue;
            const arr = fillAll(posAfter(cd.fen, r0.moves)[i], 1, i ? r0.moves[i - 1].uci : cd.lu, run.items.slice(i + 1)); if (arr === null) { capped = true; continue; }
            arr.forEach(w => push(cd, p, r0.moves.concat(w.fills, w.r.moves), 1, run.items.map((x, k) => k), 'c'));
          }
          if (capped) { chainStat.refused.capped++; return null; } if (!ways.length) { chainStat.refused.noWay++; return null; }
          // the later text of this game
          const fol = []; const addRuns = (rs, j) => rs.forEach(q => { if (fol.length < 24 && q.items && q.items[0].num != null && !q.square) fol.push({ items: q.items, bi: j }); });
          addRuns(RS.slice(ri + 1), bi);
          for (let j = bi + 1; j < blocks.length && j <= bi + 60 && fol.length < 24; j++) { const bj = blocks[j]; if (bj.kind === 'fig') { fol.push({ fig: figs[bj.src] || null, bi: j }); continue; } const tj = bj.text || ''; if (bj.kind === 'head' || /^\s*GAME\s+\d+/i.test(tj)) break;
            const rj = lookCache[j] || (lookCache[j] = findRuns(tj, noteOf(j))); if (rj.some(q => q.items[0].num === 1 && !q.items[0].black && q.items.length >= 2)) break; addRuns(rj, j); }
          const k4 = f => f.split(' ').slice(0, 4).join(' '), plc = f => f.split(' ')[0];
          const base = new Map(), add = (m, ply, fen, lu) => { if (!m.has(ply)) m.set(ply, []); const a = m.get(ply); if (a.length < 80 && !a.some(x => x.fen === fen)) a.push({ fen, lu }); };
          c.main.fens.forEach((f, i) => add(base, i, f, i > 0 && c.main.moves[i - 1] ? c.main.moves[i - 1].uci : null));
          c.ends.slice(0, ENDS_TRY).forEach(e => { if (e.endFen && e.endPly != null) add(base, e.endPly, e.endFen, e.lastUci); if (e.fens && e.startPly != null) e.fens.forEach((f, k) => add(base, e.startPly + k, f, k > 0 && e.moves && e.moves[k - 1] ? e.moves[k - 1].uci : null)); });
          const linkFrom = extra => { const linked = new Set(); let fig = 0, cur = null; const get = ply => (base.get(ply) || []).concat(extra.get(ply) || []);
            fol.forEach((q, idx) => {
              if (q.fig !== undefined) { if (q.fig && cur != null) { const pl = plc(q.fig); for (let d = 0; d <= 2; d++) if (get(cur + d).some(x => plc(x.fen) === pl)) { fig++; break; } } return; }
              const pj = ply(q.items[0], c); if (pj < 0) return; for (const cd of get(pj).slice(0, 60)) { const x = tryParse(cd.fen, q.items, cd.lu, 0); if (x.ok && !x.failed && x.moves.length === q.items.length) { linked.add(idx); const fs = posAfter(cd.fen, x.moves); fs.forEach((f, k) => { if (k > 0) add(extra, pj + k, f, x.moves[k - 1].uci); }); cur = pj + x.moves.length; break; } } });
            return { linked, fig }; };
          const Sb = linkFrom(new Map()).linked;
          const scored = ways.map(w => { const fs = posAfter(w.cd.fen, w.moves), ex = new Map(); fs.forEach((f, k) => { if (k > 0) add(ex, w.ply + k, f, w.moves[k - 1].uci); }); const lf = linkFrom(ex), nw = [...lf.linked].filter(i => !Sb.has(i)); return { w, fens: fs, nw, score: nw.length + 3 * lf.fig, end: fs[fs.length - 1] }; });
          const best = Math.max(...scored.map(x => x.score)), top = scored.filter(x => x.score === best), sameRuns = top.every(x => x.nw.join() === top[0].nw.join());
          if (top[0].nw.length < 2) { chainStat.refused.under2++; return null; }
          if (!sameRuns) { chainStat.refused.tiedDiff++; return null; }
          const ends = new Set(top.map(x => k4(x.end))); let sq = [];
          if (ends.size > 1) { const g = f => { const o = []; for (const ch of f.split(' ')[0]) { if (ch === '/') continue; if (ch >= '1' && ch <= '8') for (let i = 0; i < +ch; i++) o.push(''); else o.push(ch); } return o; }, gs = top.map(x => g(x.end)); for (let i = 0; i < 64; i++) if (gs.some(a => a[i] !== gs[0][i])) sq.push('abcdefgh'[i & 7] + (8 - (i >> 3))); }
          const t = top[0], w = t.w, cd2 = Object.assign({}, w.cd, { from: 'prev' }); accept(c, cd2, w.ply, { moves: w.moves, unsure: true }); run._ds = true;
          chainStat.accepted[w.kase]++; if (top.length === 1) chainStat.single++; else chainStat.tied++;
          return Object.assign(run, { bridged: w.nfill, at: w.at, look: { ways: ways.length, runs: t.nw.length, plies: t.nw.reduce((a, i) => a + fol[i].items.length, 0), tie: top.length, sq, kase: w.kase } });
        };
        const rescue = (c, p) => {
          if (keyR && (c.rescueMiss || 0) >= 25) return null;   // a book with a numbered key (VERSION 23): a context where 25 gap bridges failed tries no more (a games listing of 1000 runs against one context took minutes)
          const L = c.main.fens.length - 1, n = run.items.length, toks = run.items.map(tkOf), aligned = BN.tokens(toks.join(' ')).length === n;
          for (const cd of points(c, e => p - e >= 1 && p - e <= 2, p - L >= 1 && p - L <= 2 ? L : null).sort((x, y) => (p - x.ply) - (p - y.ply)).slice(0, 2)) {          // (a) a move or two left out before the run (one-move gaps first, two tries)
            const f = fill(cd.fen, p - cd.ply, cd.lu, run.items);
            if (f) { accept(c, cd, cd.ply, { moves: f.fills.concat(f.r.moves), unsure: true }); return Object.assign(run, { bridged: f.fills.length, at: run.items.map((x, i) => f.fills.length + i) }); }
          }
          if (aligned) for (const cd of points(c, e => e === p, p)) {                                                // (b) one move of the run that cannot be read
            const r = tryParse(cd.fen, run.items, cd.lu, passes[passes.length - 1]), i = r.failed ? r.failed.i : -1; if (i < 0 || r.moves.length !== i) continue;
            if (n - i - 1 >= 2) { const f = fill(posAfter(cd.fen, r.moves)[i], 1, i ? r.moves[i - 1].uci : cd.lu, run.items.slice(i + 1)); if (f) { accept(c, cd, p, { moves: r.moves.concat(f.fills, f.r.moves), unsure: true }); return Object.assign(run, { bridged: 1, at: run.items.map((x, k) => k) }); } }
          }
          if (opts.chainRepair) { const lr = lookRescue(c, p); if (lr) return lr; }
          c.rescueMiss = (c.rescueMiss || 0) + 1; return null;   // (counted: see the top of rescue)
        };
        /* look-ahead: a numbered run with no position to start from (or that fits nothing under its diagram) may be about the NEXT diagram: the next fig block (no heading between, at most AHEAD_BLOCKS on)
           when its position plays the whole run (strict first; the turned board with 3 moves, as at a diagram), 2+ half-moves; a one-move run from the diagram only when the next run chains on from it.
           A diagram right after that one which the run also plays from: nothing (two candidates, no guess). The run joins the diagram's context (run.ahead); the first one from its position sets main */
        const ahead = () => {
          let fb = -1, fb2 = -1; for (let j = bi + 1; j < blocks.length && j <= bi + AHEAD_BLOCKS; j++) { const k = blocks[j]; if (k.kind === 'head' || /^\s*GAME\s+\d+/i.test(k.text || '')) break; if (k.kind === 'fig') { if (fb < 0) fb = j; else { fb2 = j; break; } } }
          if (fb < 0 || !figs[blocks[fb].src]) return;
          const own = ownStart(fb); if (own && (own.num !== first.num || own.black !== first.black) && !aheadAt[fb]) return;   // the diagram's own line starts at another move ("11...Kg8" before a diagram whose text goes on "12...Rc8"): the run leads up to it, not from it
          const side = first.black ? 'b' : 'w', src = blocks[fb].src, fresh = (fen, alt) => { for (const pass of passes) for (const f0 of (alt && alt !== fen ? [fen, alt] : [fen])) { const f = fenSide(f0, side), r = tryParse(f, run.items, undefined, pass); if (r.ok && !r.failed && (f0 === fen || r.moves.length >= 3)) return { f0, f, r }; } return null; };
          if (fb2 >= 0 && figs[blocks[fb2].src] && fresh(figs[blocks[fb2].src], opts.alts && opts.alts[blocks[fb2].src])) return;   // a second diagram it plays from: no guess
          const undo = { ctx: run.ctx }, t0 = tries.length; if (ctx.main || ctx.fen0) { undo.bad = (tries[0] && tries[0].failed) || { why: ctx.main ? 'no position fits' : 'does not fit the diagram' }; if (tries[0] && tries[0].failed && tries[0].fen) undo.badFen = tries[0].fen; } else undo.needsFig = true;   // as it would be marked today (taken back at the picture)
          let ac = aheadAt[fb]; const p = ac && ac.n0 != null ? ply(first, ac) : -1; if (p >= 0) attempt(ac, p);   // on from a run before that already linked there
          if (!run.ok && (!ac || !ac.main) && (!own || (own.num === first.num && own.black === first.black))) { const h = fresh(ac ? ac.fen0 : figs[src], ac ? ac.alt : opts.alts && opts.alts[src]); if (h) {
            if (!ac) { const keep = ctx, kl = last; newCtx('fig', figs[src], src); ac = aheadAt[fb] = ctx; ctx = keep; last = kl; }
            const r = h.r, fens = posAfter(h.f, r.moves); if (h.f0 !== ac.fen0) ac.fen0 = h.f0; ac.side0 = side; ac.n0 = first.num; if (r.moves.length >= 2) ac.main = { fens: fens.slice(), moves: r.moves.slice() }; Object.assign(run, { ok: true, main: r.moves.length >= 2, start: 0, moves: r.moves, fens, unsure: !!r.unsure, ctx: ac.id }); if (r.cut) run.cut = r.cut; } }
          if (!run.ok) { tries.length = t0; return; }
          delete run.across; run.ahead = true; run.undo = undo; (ac.pend = ac.pend || []).push(run);
          if (run.start === 0 && run.moves.length < 2) run.ahead1 = true;   // waits for a run that goes on from it
          const q = ac.pend.find(x => x.ahead1 && x !== run && run.start === x.start + x.moves.length && placing(run.fens[0]) === placing(x.fens[x.fens.length - 1]));
          if (q) { q.ahead1 = false; if (!ac.main && q.start === 0) { ac.main = { fens: q.fens.concat(run.fens.slice(1)), moves: q.moves.concat(run.moves) }; q.main = run.main = true; } }
        };
        if (first.num != null) {
          if (!ctx.main) {                                  // first run of this context: it fixes the side to move and the numbering
            if (ctx.kind === 'fig' && ctx.capNum && ctx.fen0 && !opts._learn && !inKey && ctx.capNum.j !== bi) {   // the caption decides the diagram's number and side (number map)
              const cp = ctx.capNum, pq = (first.num - cp.n0) * 2 + (first.black ? 1 : 0) - (cp.side0 === 'b' ? 1 : 0);
              if (pq === 1) {   // the line starts one half-move after the diagram: the move between is printed near it ("23. Be3!" above the diagram) and is played
                const fS = fenSide(ctx.fen0, cp.side0); let pm = null;
                for (let j = Math.max(0, (ctx.bi != null ? ctx.bi : bi) - 4); j < bi && !pm; j++) { if (blocks[j].kind === 'head') continue; for (const q of findRuns(blocks[j].text || '', noteOf(j))) { const it = q.items[0]; if (q.items.length !== 1 || it.num !== cp.n0 || (it.black ? 'b' : 'w') !== cp.side0) continue; for (const pass of passes) { const r1 = tryParse(fS, q.items, undefined, pass); if (r1.ok && !r1.failed && r1.moves.length === 1) { pm = r1; break; } } if (pm) break; } }
                if (pm) { const f1 = posAfter(fS, pm.moves)[1]; for (const pass of passes) { const r2 = tryParse(f1, run.items, undefined, pass); if (r2.ok && !r2.failed) { const mv = pm.moves.concat(r2.moves); ctx.side0 = cp.side0; ctx.n0 = cp.n0; ctx.premove = true; ctx.main = { fens: posAfter(fS, mv), moves: mv.slice() }; Object.assign(run, { ok: true, main: true, start: 1, moves: r2.moves, unsure: true }); if (r2.cut) run.cut = r2.cut; break; } } }
              }
              if (!run.ok && pq !== 0) ctx.capConflict = true;   // the caption and the first line disagree and replay cannot show which is right: the lines of this diagram stay amber
            }
            const starts = ctx.fen0 ? [ctx.fen0] : []; if (ctx.fen0 && ctx.alt && ctx.alt !== ctx.fen0) starts.push(ctx.alt);   /* a diagram printed with Black at the bottom: the turned board is the second reading, taken only with three moves of proof */
            if (first.num === 1 && !first.black && ctx.kind !== 'fig' && !inKey) starts.push(C.START);   // never guess the start position for a diagram
            if (ctx.kind === 'fig' && ctx.anch && first.num === 1 && !first.black && !inKey && !opts._learn && run.items.length >= 2 && (() => { const a = ctxs[ctx.anch.ctx]; return !!a && a.n0 != null && (a.n0 - 1) * 2 + (a.side0 === 'b' ? 1 : 0) + ctx.anch.ply > 0; })()) { if (fromStart()) run.one = true; }
            /* a caption's move ("AFTER 22. ...N7g6") led TO the diagram: it is never the first move of a line from it */
            starts: for (const pass of (run.ok || (ctx.kind === 'fig' && ctx.capNum && ctx.capNum.j === bi && run.items.length === 1 && !opts._learn) ? [] : passes)) for (const f0 of starts) { const f = fenSide(f0, first.black ? 'b' : 'w'), r = tryParse(f, run.items, undefined, pass); if (r.ok && !r.failed && (f0 !== ctx.alt || ctx.fen0 === ctx.alt || r.moves.length >= 3)) { if (f0 === ctx.alt && ctx.fen0 !== ctx.alt) ctx.fen0 = ctx.alt; if (f0 === C.START && ctx.fen0 !== C.START) { ctx.fen0 = C.START; if (ctx.kind !== 'game') ctx.kind = 'start'; } ctx.side0 = first.black ? 'b' : 'w'; ctx.n0 = first.num; ctx.main = { fens: posAfter(f, r.moves), moves: r.moves.slice() }; Object.assign(run, { ok: true, main: true, start: 0, moves: r.moves, unsure: !!r.unsure }); if (r.cut) run.cut = r.cut; if (r.alts) ctx.main.alts = { at: 0, list: r.alts, run, f0: f }; break starts; } else tries.push(r); }
            if (!run.ok && ctx.kind === 'fig' && ctx.fen0 && ctx.fig && unsureOf[ctx.fig] && !figFixes[ctx.fig]) {   // the scan had doubtful squares: the one repair the line plays from (the run is then proven: sure)
              const u = textFix(ctx.fen0, unsureOf[ctx.fig], first.black ? 'b' : 'w', run.items);
              if (u) { const r = u.r; ctx.fen0 = u.fen; ctx.side0 = first.black ? 'b' : 'w'; ctx.n0 = first.num; ctx.main = { fens: posAfter(u.ff, r.moves), moves: r.moves.slice() }; Object.assign(run, { ok: true, main: true, start: 0, moves: r.moves, unsure: true }); if (r.cut) run.cut = r.cut; figFixes[ctx.fig] = { fen: u.fen, fixes: u.fixes }; }   /* the one-square repair that makes the line play: the line stays amber (a repair that fits one line is a guess) */
            }
            /* a diagram in the middle of a game (no GAME header): a run that does not fit it may go on with the line before the diagram */
            if (!run.ok && ctx.prev) { const pp = ply(first, ctx.prev); if (pp >= 1) attempt(ctx.prev, pp); }
            if (!run.ok && !opts._learn && !inKey) fromStart();
            if (!run.ok && ctx.fen0 && !opts._learn) {                                     // the diagram's line, as far as it can be read (two moves at least): the rest stays red
              const f = fenSide(ctx.fen0, first.black ? 'b' : 'w'); let bp = null; for (const pass of passes) { const r = tryParse(f, run.items, undefined, pass), mv = borne(r.moves); if (mv.length >= 2 && (!bp || mv.length > bp.moves.length)) bp = { moves: mv }; }
              if (bp) { ctx.side0 = first.black ? 'b' : 'w'; ctx.n0 = first.num; ctx.main = { fens: posAfter(f, bp.moves), moves: bp.moves.slice() }; Object.assign(run, { ok: true, main: true, start: 0, moves: bp.moves, unsure: true, cut: run.items.length - bp.moves.length }); }
            }
            if (!run.ok && !opts._learn && !inKey) fromStart(true);   // R1: the last resort, after the diagram's own partial line
            if (!run.ok && ctx.kind === 'fig' && ctx.fen0 && !ctx.main && run.items.length === 1 && !opts._learn && ctx.bi != null && bi > ctx.bi && bi - ctx.bi <= 3) { const pre = text.slice(0, r.s), post = text.slice(r.e), cue = /\b(?:after|position after)\W*$/i.test(pre) || (/^\W*$/.test(pre) && /^[\s!?+#.]*$/.test(post) && text.trim().length <= 24);
              const t0 = tkOf(first), sq = /^[O0]-[O0]-[O0]/.test(t0) ? (first.black ? 'c8' : 'c1') : /^[O0]-[O0]/.test(t0) ? (first.black ? 'g8' : 'g1') : (/([a-h][1-8])(?:=?[QRBN])?[+#]?$/.exec(t0) || [])[1], pr = (/[1-8]=?([QRBN])[+#]?$/.exec(t0) || [])[1], pc = /^[O0]/.test(t0) ? 'K' : pr || (/^[KQRBN]/.test(t0) ? t0[0] : 'P');
              if (cue && sq) for (const f0 of (ctx.alt && ctx.alt !== ctx.fen0 ? [ctx.fen0, ctx.alt] : [ctx.fen0])) { const rows = f0.split(' ')[0].split('/').map(x => x.replace(/\d/g, d => '.'.repeat(+d))), at = (rows[8 - +sq[1]] || '')[sq.charCodeAt(0) - 97]; if (at === (first.black ? pc.toLowerCase() : pc)) { run.led = true; run.mention = { from: null, to: sq, led: true }; break; } } }
            if (run.led) { ctx.side0 = first.black ? 'w' : 'b'; ctx.n0 = first.black ? first.num + 1 : first.num; ctx.led = { num: first.num, black: first.black }; }
            else if (!run.ok && ctx.fen0 && !ctx.main) { ctx.side0 = first.black ? 'b' : 'w'; ctx.n0 = first.num; }
            if (ctx.kind === 'fig' && ctx.capNum && ctx.capNum.j === bi && !ctx.main && !opts._learn) { ctx.side0 = ctx.capNum.side0; ctx.n0 = ctx.capNum.n0; }   // the caption line itself: the number it names is the diagram's, whatever the old guess said
          } else {
            const p = ply(first);
            if (ctx.dpend) { const dp = ctx.dpend; ctx.dpend = null; if (bi - dp.bi <= 3 && run.items.length >= 2 && p >= 1) dp.f.forEach(f0 => ctx.ends.push({ bi, endFen: fenSide(f0, first.black ? 'b' : 'w'), beforeLast: null, endPly: p, lastUci: null, fens: null, moves: null, startPly: null, dsync: true })); }   // G1 dnext: the diagram's board at this run's own ply, runs of 2+ moves only
            /* a move that could be read two ways earlier on: if this line only works with the other reading, switch the main line to it */
            if (!attempt(ctx, p) && ctx.main.alts) {
              const A = ctx.main.alts;
              for (const alt of A.list) {
                if (ctx.main.moves.length !== A.at + alt.moves.length) break;
                const moves = ctx.main.moves.slice(0, A.at).concat(alt.moves), fens = ctx.main.fens.slice(0, A.at + 1).concat(posAfter(A.f0, alt.moves).slice(1));
                const keep = { moves: ctx.main.moves, fens: ctx.main.fens }; ctx.main.moves = moves; ctx.main.fens = fens; tries = [];
                if (attempt(ctx, p)) { A.run.moves = alt.moves; A.run.fens = posAfter(A.f0, alt.moves); A.run.unsure = false; A.run.fixed = true; if (ctx.main.alts === A) ctx.main.alts = null; break; }
                ctx.main.moves = keep.moves; ctx.main.fens = keep.fens;
              }
            }
            if (run.ok) { }
            else if (!opts._learn && !inKey && fromStart()) { }
            else if (first.num === 1 && (p < 0 || ctx.n0 !== 1)) {                  // "1." before the line's start: the diagram with the other side to move, else a puzzle whose picture was not found
              if (ctx.fen0) { const f = fenSide(ctx.fen0, first.black ? 'b' : 'w'); for (const pass of passes) { const r = tryParse(f, run.items, undefined, pass); if (r.ok && !r.failed) { accept(ctx, { fen: f, from: 'fig' }, p, r); break; } } }
              if (!run.ok) { const old = ctx; newCtx('start', null); ctx.prev = old.main ? old : old.prev; run.ctx = ctx.id; }
            } else if (!opts._learn && !rescue(ctx, p)) {
              const e = ctx.ends[0];                                                        // the end of the line just before (this block or the one before); only when the numbers look like noise
              if (e && e.bi >= bi - 1 && (first.dirty || run.items.some(i => i.numOff))) for (const pass of passes) { const r = tryParse(e.endFen, run.items, e.lastUci, pass); if (r.ok && !r.failed && r.moves.length >= 2) { accept(ctx, { fen: e.endFen, from: 'prev', lu: e.lastUci, ply: e.endPly }, e.endPly, r); run.numOff = true; run.unsure = true; break; } }
              if (!run.ok) partial(ctx, p);
              if (!run.ok && !inKey) fromStart(true);   // R1: the last resort, after the partial line from the chain
            }
          }
        } else {
          const t0 = tkOf(first), sq = run.items.length === 1 && /^[a-h][1-8]$/.test(t0) ? t0 : null; let lone = false;
          if (sq && SQ_CUE.test(text.slice(Math.max(0, r.s - 24), r.s))) run.square = sq;
          else {                                            // a lone move in the text ("Not K - B 6"): try after, then instead of, the last move
            const cue = THREAT_CUE.test(text.slice(Math.max(0, r.s - 40), r.s)); lone = LONE_ALL && !cue && run.items.length <= 2 && run.items.every(i => i.num == null);   // lone (VERSION 29, Leif Nov 9): 1-2 unnumbered moves are an idea of the position, never a line: they never link and never move the chain, even when they play
            for (const lt of [last].filter(x => x && x.endFen && !lone)) {
              /* a threat: the side that just moved moves again ("threatening Rh2"). Tried first when the words before it say so, else only when nothing else fits */
              const threat = () => { const t = sameSide(lt.endFen, run.items); if (t) Object.assign(run, { ok: true, loose: true, threat: true, moves: t.moves, fens: t.fens }); };
              if (cue) threat();
              if (!run.ok) for (const f of [lt.endFen, lt.beforeLast].filter(Boolean)) { const r = tryParse(f, run.items); if (r.ok && !r.failed) { Object.assign(run, { ok: true, loose: true, moves: r.moves, fens: posAfter(f, r.moves) }); if (lt.endPly != null) run.start = f === lt.endFen ? lt.endPly : lt.endPly - 1; break; } }   // start: its ply, so the position after it is kept for the numbered lines that follow
              if (!run.ok && !cue) threat();
              if (run.ok) break;
            }
            /* an unnumbered line of two moves or more ("If R - Kt 1; 28 Kt x P ..."): any line end kept, or one of the last few positions of the main line */
            if (!run.ok && run.items.length >= 2 && !cue && !lone) for (const cd of points(ctx, () => true, null).concat(ctx.main ? ctx.main.fens.slice(-6, -1).map((f, i, a) => ({ fen: f, from: 'main', lu: null, ply: ctx.main.fens.length - 1 - a.length + i })) : [])) {
              const r = tryParse(cd.fen, run.items, cd.lu, 0); if (r.ok && !r.failed && r.moves.length >= 2) { Object.assign(run, { ok: true, loose: true, moves: r.moves, fens: posAfter(cd.fen, r.moves) }); if (cd.ply != null) run.start = cd.ply; break; }
            }
          }
          /* fits nowhere: a bare square is a square named in the text; a piece move that some piece could make is a move named, not played (the reader draws it) */
          const lt = last;
          const plays = lone && !run.ok && !run.square && !!lt && [lt.endFen, lt.beforeLast].some(f => f && tryParse(f, run.items).ok);   // a lone move that plays from the line's end stays lone (not a square, not a mention)
          if (!run.ok && !run.square && !plays) { if (sq) run.square = sq; else if (run.items.length === 1 && lt && lt.endFen && /^(?:[KQRBNP]|Kt)|x/.test(t0)) { const mn = BN.reach(lt.endFen, t0); if (mn) run.mention = mn; } }
        }
        if (!run.ok && !run.led && first.num != null && !opts._learn && !inGame && ctx.of == null && ctx.kind !== 'game' && !(ctx.kind === 'fig' && !ctx.fen0)) ahead();   // (a diagram with no position keeps its runs: they are about it)
        if (!opts._learn && !run.threat) {   // opts.runFens: boards the reader set up for lines with no diagram. Only a fallback, tried after the normal path: a red line that plays from its board is linked in a context of its own, and the red numbered runs after it are tried from that board until a run links normally or any new context starts (a diagram, a game, ...). The current context and the chain stay as without the option; run.userFig marks these runs
          if (run.ok) { if (!run.userFig && !run.solPair) uctx = null; }
          else { const pk = bi + ':' + first.ms, uf = opts.runFens && opts.runFens[pk], sc = !uf && first.num != null && solPair.has(pk) ? ctxs.find(c => c.kind === 'fig' && c.fig === solPair.get(pk) && c.fen0 && !(c.sol && c.sol.by === 'name')) : null, nt = tries.length;   // sc: the exercise diagram the solution was paired to (solPair): the same fallback, but a real pairing (of, sol), not marked as the reader's board
            const pairTo = (sc, by, gs) => { for (const g of gs || (uf ? [uf] : sc.alt && sc.alt !== sc.fen0 ? [sc.fen0, sc.alt] : [sc.fen0])) { if (run.ok) break; const f = fenSide(g, first.black ? 'b' : 'w'); for (const pass of passes) { const r = tryParse(f, run.items, undefined, pass); if (r.ok && !r.failed && (uf || r.moves.length >= 2)) { const old = ctx, oldLast = last, o = newCtx('fig', g, uf ? null : sc.fig); if (uf) o.userFig = pk; else { o.bi = sc.bi; o.cap = sc.cap; o.of = sc.id; if (by) { o.sol = { bi, s: run.s, n: null, by }; o.paired = true; } else run.other = true; } o.side0 = first.black ? 'b' : 'w'; o.n0 = first.num != null ? first.num : 1; o.main = { fens: posAfter(f, r.moves), moves: r.moves.slice() }; Object.assign(run, { ok: true, main: true, start: 0, moves: r.moves, fens: o.main.fens.slice(), unsure: !!r.unsure, ctx: o.id }); if (uf) run.userFig = o.userFig; else run.solPair = true; delete run.mention; delete run.square; if (r.cut) run.cut = r.cut; ctx = old; last = oldLast; uctx = o; uctx.ver = ctxs.length; break; } } } }; if (uf || sc) pairTo(sc, 'order');
            else { if (uctx && uctx.ver === ctxs.length && first.num != null) { const p = ply(first, uctx); if (p >= 1 && (uctx.userFig || (run.items.length >= 2 && !solPairRej.has(bi + ':' + first.ms))) && attempt(uctx, p)) { if (uctx.userFig) run.userFig = uctx.userFig; else run.solPair = true; delete run.mention; delete run.square; } else tries.length = nt; }
              /* (VERSION 36) the line's diagram is not the last one (pictures in a row, their text after): a red numbered line of OTH.MIN+ moves that plays as printed, whole, from exactly one board of the ROW it follows (2+ diagrams with nothing or one label of at most OTH.CAP letters between them, OTH.WIN at most; an earlier diagram anywhere in the book took good game lines away from the chain repair and linked damaged lines wrongly) is linked to that diagram (run.other; no puzzle mark); two different boards play it: no guess. Not for a line with a solution header, in a solution section or in a paired solutions chapter: there the header or the order says which diagram, and a line that does not play from that one stays red */
              if (!run.ok && first.num != null && !inGame && ctx.kind !== 'game' && run.items.length >= OTH.MIN && !hd && !solSec && !solPairRej.has(pk)) { const side = first.black ? 'b' : 'w', t1 = tkOf(run.items[0]); let hit = null, n = 0, nb = null;
                for (let j = figList.length - 1; j >= 0 && n < OTH.WIN && hit !== 0; j--) { const c = figList[j]; if (nb != null && !(nb - c.bi <= 1 || (nb - c.bi === 2 && (blocks[c.bi + 1].text || '').length <= OTH.CAP))) break; nb = c.bi; n++; if (!c.fen0 || c.of != null) continue; for (const g of c.alt && c.alt !== c.fen0 ? [c.fen0, c.alt] : [c.fen0]) { const f = fenSide(g, side); if (!BN.reach(f, t1)) continue; const r = tryParse(f, run.items, undefined, 0); if (r.ok && !r.failed && !r.cut && r.moves.length >= OTH.MIN) { hit = hit && hit.g.split(' ')[0] !== g.split(' ')[0] ? 0 : hit || { c, g }; break; } } }
                if (hit && n > 1) pairTo(hit.c, null, [hit.g]); } } } }
        if (run.ok && run.moves && ctxs[run.ctx] && ctxs[run.ctx].keySure && !run.cut && !run.bridged && !run.loose && !run.moves.some(m => m.fill) && (kh || !run.unsure)) { run.sure = true; run.unsure = false; }   // a key line that mates from the scanned board: proof of the board
        if (run.ok && run.moves && ctxs[run.ctx] && ctxs[run.ctx].capConflict) run.unsure = true;   // caption and first line disagree (number map)
        if (run.ok && run.moves) run.items.forEach((it, k) => { if (!it.fix) return; const m = run.moves[run.at ? run.at[k] : k]; if (m) { m.fix = true; run.sure = true; run.unsure = false; } });   // a confirmed reading is certain
        if (run.ok && run.threat) { }                       // a threat is not played: the text goes on from where it was
        else if (run.ok) {
          if (!run.fens) run.fens = run.main && run.start === 0 && !ctx.main.fens0 ? ctx.main.fens.slice(0, run.moves.length + 1) : posAfter(ctx.main && run.start != null && run.main ? ctx.main.fens[run.start] : run.fens[0], run.moves);
          const rc = ctxs[run.ctx], endPly = run.start == null ? null : run.start + run.moves.length;
          const lastNew = { bi, endFen: run.fens[run.fens.length - 1], beforeLast: run.fens[run.fens.length - 2], endPly, lastUci: run.moves[run.moves.length - 1].uci, fens: run.fens, moves: run.moves, startPly: run.start, ds: run._ds }; if (!run.cutStart && !run.userFig && !run.solPair) last = lastNew;
          if (endPly != null) { rc.ends.unshift(lastNew); if (run._alt && run._alt.length) { rc.ends.push(...run._alt); } if (rc.ends.length > ENDS) rc.ends.length = ENDS; }
        } else if (run.led) { } else if (first.num != null && (ctx.main || ctx.fen0)) { run.bad = (tries[0] && tries[0].failed) || { why: ctx.main ? 'no position fits' : 'does not fit the diagram' }; if (tries[0] && tries[0].failed && tries[0].fen) run.badFen = tries[0].fen; }   // badFen: the position where the reading failed (the reader's confirm strip shows it)
        else if (first.num != null && !ctx.fen0) run.needsFig = true;
      }
      takeTp(Infinity);
    });
    /* puzzles or instructive positions: a diagram is a puzzle when its solution is printed elsewhere (sol), when a short line by it asks for a move ("White to play"), or when its chapter is one of exercises;
       an inline puzzle's solution is the first move line after it (sol.inline). The reader hides solutions until clicked and offers a jump to far ones */
    ctxs.forEach(o => { if (o.paired && ctxs[o.of] && !ctxs[o.of].sol) ctxs[o.of].sol = o.sol; });   // solPair: the first solution paired to a diagram is its sol
    let chap = ''; const chapOf = [];
    blocks.forEach((b, bi) => { if (b.kind === 'head') chap = (b.text || '').trim(); chapOf[bi] = chap; });
    for (const c of ctxs) {
      if (c.kind !== 'fig' || c.of != null || c.bi == null) continue;
      const after = []; for (let j = c.bi + 1; j < blocks.length && j <= c.bi + 3 && blocks[j].kind !== 'fig'; j++) after.push(j);
      const cue = after.some(j => { const t = (blocks[j].text || '').trim(); return t.length <= 60 && PUZZLE_CUE.test(t) && !/[KQRBN]?[a-h][1-8]/.test(t); }), ch = chapOf[c.bi] || '', exer = ch.length <= 60 && /(^|\s)(exercises?|puzzles?|problems?|tests?|quiz(zes)?)\s*$/i.test(ch);   // a short "White to play" line (no moves in it), or a chapter of exercises
      if (c.sol || cue || exer) c.puzzle = true;
      if (c.puzzle && !c.sol) for (const j of after) { const r = out[j].runs.find(x => x.ctx === c.id && x.items[0].num != null); if (r) { c.sol = { bi: j, s: r.s, inline: true }; break; } }
    }
    /* Part B of the game-record twin (VERSION 22), pass 2 over everything pass 1 linked (opts.games = BookGames.index). A context takes a recorded game as its record when two numbered runs of it are that game's own moves at their printed plies
       (strict reading, 4+ half-moves together) and the game is the only one that fits: candidates by the names printed with the context (BookGames.byNames, the year within 1 when printed), else, with no name matching anything, by a direct scan for the
       context's main-line moves. A game context then has the record as its main line (fens by ply). Red numbered runs of the context that ARE the record's moves at their printed ply link from its boards (run.record; a side line that only plays from the record's board is not linked: its true board is mostly another one).
       Never an approximate board; a run pass 1 linked stays as it was (the book text is the truth where the two disagree); a context with no confirmed game is not touched. res.games = { contexts, matched, runsFromRecord } */
    const recStat = opts.games && !opts._learn && root.BookGames ? { contexts: 0, matched: 0, runsFromRecord: 0, side12: 0, sideLines: 0, shortHeads: 0, sideFollow: 0 } : null;
    if (recStat) {
      const G = opts.games, recs = new Map(), plain = s => String(s || '').replace(/[+#]/g, ''), absPly = it => (it.num - 1) * 2 + (it.black ? 1 : 0), numd = ctxs.map(() => []);
      const recOf = gi => { if (!recs.has(gi)) recs.set(gi, root.BookGames.record(G.games[gi], C)); return recs.get(gi); };
      const luOf = (rec, p) => p > 0 ? rec.moves[p - 1].uci : null;
      const onRecord = (rec, r) => { const p = absPly(r.items[0]); if (p < 0 || p + r.items.length > rec.moves.length) return false; const x = tryParse(rec.fens[p], r.items, luOf(rec, p), 0); return x.ok && !x.failed && x.moves.length === r.items.length && x.moves.every((m, i) => m.uci === rec.moves[p + i].uci); };   // the run IS the record's moves there
      const scan = L => { const k = []; L.forEach(r => { if (r.ok && r.main && r.moves && !r.bridged && !r.cut && r.moves.length === r.items.length) r.moves.forEach((m, i) => k.push([absPly(r.items[0]) + i, plain(m.san)])); }); if (k.length < 8 || G.games.length > 20000) return []; const o = []; G.games.forEach((g, gi) => { let a = 0; for (const [p, s] of k) { if (p >= g.moves.length) continue; if (plain(g.moves[p]) !== s) return; a++; } if (a >= 8) o.push(gi); }); return o; };   // shortcut: a scan of every game, fine for a shipped subset or a player file, off above 20,000 games
      out.forEach(rb => rb.runs.forEach(r => { if (r.ctx != null && r.items[0].num != null && !r.square && !r.mention) numd[r.ctx].push(r); }));
      for (const c of ctxs) {
        const L = numd[c.id]; if (L.length < 2) continue; recStat.contexts++;
        const txt = blocks.slice(c.kind === 'game' ? c.bi0 : Math.max(0, c.bi0 - 2), c.bi0 + 3).map(b => b.kind === 'fig' ? '' : (b.text || '').slice(0, 200)).join(' '), yr = +(/\b(1[5-9]\d\d|20\d\d)\b/.exec(txt) || [])[1];
        let cand = G.byNames(txt); if (yr && cand.length) { const f = cand.filter(i => !G.games[i].year || Math.abs(G.games[i].year - yr) <= 1); if (f.length) cand = f; }
        const byName = cand.length > 0; if (!byName) cand = scan(L);
        if (!cand.length || cand.length > 200) continue;
        let best = null, tie = false;
        const pick = cs => { for (const gi of cs) { const rec = recOf(gi), hit = L.filter(r => onRecord(rec, r)), n = hit.reduce((s, r) => s + r.items.length, 0); if (hit.length < 2 || n < 4) continue; if (!best || n > best.n) { best = { gi, rec, n }; tie = false; } else if (n === best.n) tie = true; } };
        pick(cand); if (!best && byName) { const sc = scan(L).filter(gi => !cand.includes(gi)); if (sc.length <= 200) pick(sc); }   // the names named only other games (a big shipped set holds many by the same players): the printed moves still find the game, same two-run confirmation
        if (!best || tie) continue;   // none, or two games fit equally: no guess
        const rec = best.rec, same = c.main && c.n0 === 1 && c.side0 === 'w' && c.main.moves.every((m, i) => rec.moves[i] && rec.moves[i].uci === m.uci);
        recStat.matched++; c.record = { game: best.gi }; const oldMain = c.main && c.n0 === 1 && c.side0 === "w" ? c.main : null;
        if (c.kind === 'game') { if (!same) L.forEach(r => { r.main = false; }); c.main = { fens: rec.fens, moves: rec.moves }; c.n0 = 1; c.side0 = 'w'; }   // (a diagram's context keeps its own main line: it starts at the diagram)
        for (const r of L) {
          if (r.ok) continue; const p = absPly(r.items[0]); if (p < 0 || p + r.items.length > rec.moves.length) continue;
          for (const pass of passes) {   // the run must BE the record's moves there (a repair may read a damaged word as the record's move): a side line that merely plays from the record's board is left red, its true board is mostly another one (Tal: 24-46% of the side lines pass 1 linked start from the record's board at their ply)
            const x = tryParse(rec.fens[p], r.items, luOf(rec, p), pass); if (!x.ok || x.failed || x.cut || x.moves.length !== r.items.length || !x.moves.every((m, i) => m.uci === rec.moves[p + i].uci)) continue;
            ['bad', 'badFen', 'needsFig', 'across', 'cut'].forEach(k => { delete r[k]; });
            Object.assign(r, { ok: true, start: p, moves: x.moves, fens: rec.fens.slice(p, p + x.moves.length + 1), unsure: !!x.unsure, ctx: c.id, record: true, main: c.kind === 'game' }); recStat.runsFromRecord++; break;
          }
        }
        /* Limited side lines from the record (VERSION 27, Leif Nov 8: only if the author's own lines never decrease, so ADDITIVE: only a run still red after everything above, never a link the text gave). A game context with a record; a numbered run of 3+ moves that plays whole and strictly (pass 0) from the record's board at its printed ply and from no other board of the context (chain ends, their inner boards) links from there, amber (unsure, recSide). 1-2 move runs are only counted (recStat.side12): chance fits. */
        const heads = []; for (const [li, r] of L.entries()) {   // (VERSION 30) every context with a record, not only game ones; a run that plays from an accepted side line's board (continues it or branches inside it) is taken the same way
          if (r.ok || r.square || r.mention) continue; const p = absPly(r.items[0]), n = r.items.length; if (p < 0) continue;
          const k4 = f => f.split(' ').slice(0, 4).join(' '), others = [], c0 = c.n0 != null ? (c.n0 - 1) * 2 + (c.side0 === 'b' ? 1 : 0) : 0; c.ends.slice(-60).forEach(e => { if (e.endFen) others.push(e.endFen); if (e.fens && e.startPly != null) { const k = p - c0 - e.startPly; if (k >= 0 && k < e.fens.length - 1) others.push(e.fens[k]); } }); if (c.fen0) others.push(c.fen0); if (oldMain && oldMain.fens) { others.push(oldMain.fens[oldMain.fens.length - 1]); if (p < oldMain.fens.length) others.push(oldMain.fens[p]); }
          const uniq = (fen, extra) => { const seen = new Set([k4(fen)]); return !others.concat(extra).some(f => { const kk = k4(f); if (seen.has(kk)) return false; seen.add(kk); const y = tryParse(f, r.items, null, 0); return y.ok && !y.failed && !y.cut && y.moves.length === n; }); };   // no other board of the context plays the run
          let hit = null; for (const h of heads.slice(-3)) { const k = p - h.p; if (k < 1 || k > h.moves.length) continue; const y = tryParse(h.fens[k], r.items, h.moves[k - 1].uci, 0); if (y.ok && !y.failed && !y.cut && y.moves.length === n) { hit = { fen: h.fens[k], x: y }; break; } }
          if (hit && uniq(hit.fen, p < rec.fens.length ? [rec.fens[p]] : [])) { {['bad', 'badFen', 'needsFig', 'across', 'cut'].forEach(k => { delete r[k]; }); const hf = posAfter(hit.fen, hit.x.moves); Object.assign(r, { ok: true, start: p, moves: hit.x.moves, fens: hf, unsure: true, ctx: c.id, record: true, recSide: true, main: false }); heads.push({ p, moves: hit.x.moves, fens: hf }); recStat.sideFollow++; } continue; }
          if (p >= rec.fens.length) continue;
          const x = tryParse(rec.fens[p], r.items, luOf(rec, p), 0); if (!x.ok || x.failed || x.cut || x.moves.length !== n) continue;
          // the text's own chain before the record replaced it
          const dup = !uniq(rec.fens[p], []);
          if (dup) continue;
          if (n < 3) { const hf = posAfter(rec.fens[p], x.moves); if (!L.slice(li + 1, li + 4).some(r2 => { if (r2.ok || r2.square || r2.mention) return false; const k = absPly(r2.items[0]) - p; if (k < 1 || k > n) return false; const y = tryParse(hf[k], r2.items, x.moves[k - 1].uci, 0); return y.ok && !y.failed && !y.cut && y.moves.length === r2.items.length; })) { recStat.side12++; continue; } recStat.shortHeads++; }   // (VERSION 30) a 1-2 move head that is the record's unique board is taken when a red run right after it plays from it
          ['bad', 'badFen', 'needsFig', 'across', 'cut'].forEach(k => { delete r[k]; });
          Object.assign(r, { ok: true, start: p, moves: x.moves, fens: posAfter(rec.fens[p], x.moves), unsure: true, ctx: c.id, record: true, recSide: true, main: false }); recStat.sideLines++; heads.push({ p, moves: x.moves, fens: r.fens });
        }
      }
    }
    /* LEVERS (VERSION 30), additive: a red numbered run of 3+ moves that no board tried so far plays, read again against the context's earlier line positions (ends before it, the main line) at its ply.
       B: exactly one distinct board plays it whole (strict) -> linked from it, amber (unsure, chainSide = 'chain'); a linked run is never touched. */
    if (!opts._learn) out.forEach((rb, bi) => rb.runs.forEach(r => {
      if (r.ok || r.square || r.mention || r.threat || r.lone || r.items.length < 3 || r.items[0].num == null || r.ctx == null) return;
      const c = ctxs[r.ctx], n = r.items.length; if (!c || c.n0 == null) return;
      const k4 = f => f.split(' ').slice(0, 4).join(' '), p0 = ply(r.items[0], c);
      const boardsAt = p => { const o = [], seen = new Set(), add = (fen, lu) => { if (!fen || seen.has(k4(fen))) return; seen.add(k4(fen)); o.push({ fen, lu }); };
        c.ends.forEach(e => { if (e.bi >= bi) return; if (e.endFen && e.endPly === p) add(e.endFen, e.lastUci); if (e.fens && e.startPly != null) { const k = p - e.startPly; if (k >= 0 && k < e.fens.length - 1) add(e.fens[k], k > 0 ? e.moves[k - 1].uci : null); } });
        if (c.main && c.main.fens && p >= 0 && p < c.main.fens.length - 1) add(c.main.fens[p], p > 0 ? c.main.moves[p - 1].uci : null); return o; };
      const plain = (p, items) => boardsAt(p).map(b => ({ b, x: tryParse(b.fen, items, b.lu, 0) })).filter(h => h.x.ok && !h.x.failed && !h.x.cut && h.x.moves.length === n);
      const take = (h, p, kind, extra) => { ['bad', 'badFen', 'needsFig', 'across', 'cut'].forEach(k => { delete r[k]; }); Object.assign(r, { ok: true, start: p, moves: h.x.moves, fens: posAfter(h.b.fen, h.x.moves), unsure: true, ctx: c.id, chainSide: kind, main: false }, extra || {}); };
      const h0 = plain(p0, r.items); if (h0.length) { if (h0.length === 1) take(h0[0], p0, 'chain'); return; }
    }));
    /* REWIND (VERSION 40, Leif Nov 21: "a wrong one could have a chain reaction"): a red numbered line of 3+ plies that nothing took plays when read again, strictly, at its OWN number and side against the positions of the lines the text followed before it:
       this context's main line and line ends, the main lines of the 8 contexts before it, and the end of a line this pass rewound a few blocks before. Additive and last: a line that plays is never touched, so nothing that links today moves, is re-read or changes colour.
       A rewound line is amber (unsure), marked rew, and proves nothing (usedSquares skips it, it makes no anchor, no figFix, it is never sure). It needs the position to exist before it (the main line had reached that ply in the blocks above),
       and exactly ONE distinct board must play it whole: two boards that play it (same number and side) leave it red (ambiguous). rewStat counts what was done, by where the chain is rooted (start position / a diagram) and by length (1-2 plies / 3+). */
    const REW_MIN = 3, rewStat = { attach: { start: { p12: 0, p3: 0 }, diagram: { p12: 0, p3: 0 } }, ambiguous: { p12: 0, p3: 0 }, none: 0, tried: 0, short: 0 };   /* 1-2 plies stay out: 55 to 100% of them also play from another node of the book's map (chance), measured Nov 21 */
    if (!opts._learn && opts.rewind !== false) {
      const reach = {}, branches = [], kf = f => f.split(' ').slice(0, 4).join(' '), rootOf = c => placing(c.fen0 || '') === placing(C.START) ? 'start' : 'diagram';
      out.forEach((rb, bi) => {
        rb.runs.forEach(r => {
          if (r.ok || r.square || r.mention || r.threat || r.lone || !r.items || !r.items.length || r.items[0].num == null || r.ctx == null || !(r.bad || r.needsFig)) return;
          const first = r.items[0], n = r.items.length, cls = n >= 3 ? 'p3' : 'p12', nodes = [], seen = new Set(); if (n < REW_MIN) { rewStat.short++; return; }
          const add = (fen, lu, c, root, endPly, ctxId) => { if (!fen) return; const key = kf(fen); if (seen.has(key)) return; seen.add(key); nodes.push({ fen, lu, c, root, ctxId }); };
          rewStat.tried++;
          let c = ctxs[r.ctx];
          for (let d = 0; c && d <= 8; c = c.prev, d++) {
            if (c.n0 == null || c.side0 == null) continue; const p = ply(first, c); if (p < 1) continue; const rc = reach[c.id] || 0, root = rootOf(c);
            if (c.main && c.main.moves && p <= c.main.moves.length && p <= rc) add(c.main.fens[p], c.main.moves[p - 1].uci, c, root);
            if (d === 0) (c.ends || []).forEach(e => { if (e.bi >= bi || !e.endFen) return; if (e.endPly === p) add(e.endFen, e.lastUci, c, root); else if (e.fens && e.startPly != null) { const k = p - e.startPly; if (k >= 1 && k < e.fens.length) add(e.fens[k], e.moves && e.moves[k - 1] ? e.moves[k - 1].uci : null, c, root); } });
          }
          branches.forEach(b => { if (bi - b.bi <= 3 && first.num === b.num && (first.black ? 'b' : 'w') === b.side) add(b.fen, b.lu, ctxs[b.ctxId], b.root, null, b.ctxId); });
          const hits = nodes.map(nd => ({ nd, x: tryParse(nd.fen, r.items, nd.lu, 0) })).filter(h => h.x.ok && !h.x.failed && !h.x.cut && h.x.moves.length === n);
          if (hits.length > 1) { rewStat.ambiguous[cls]++; return; }
          if (!hits.length) { rewStat.none++; return; }
          const h = hits[0], cc = h.nd.c; ['bad', 'badFen', 'needsFig', 'across', 'cut'].forEach(k => { delete r[k]; });
          Object.assign(r, { ok: true, start: ply(first, cc), moves: h.x.moves, fens: posAfter(h.nd.fen, h.x.moves), unsure: true, rew: true, ctx: cc.id, chainSide: 'rew', main: false, rewRoot: h.nd.root, rewCls: cls });
          rewStat.attach[h.nd.root][cls]++;
          const last = r.items[r.items.length - 1]; branches.push({ fen: r.fens[r.fens.length - 1], lu: h.x.moves.length ? h.x.moves[h.x.moves.length - 1].uci : null, bi, ctxId: cc.id, root: h.nd.root, num: last.black ? last.num + 1 : last.num, side: last.black ? 'w' : 'b' });
        });
        rb.runs.forEach(r => { if (r.ok && !r.rew && r.main && r.ctx != null && r.moves && r.start != null) reach[r.ctx] = Math.max(reach[r.ctx] || 0, r.start + r.moves.length); });
      });
    }
    /* LEVERS C (one-edit repair of the first failing token) and D (one whole move off): built and removed, WRONG gate: D 332 -> 341, C +1 (shelf lv2 had lost 0 / CHANGED 0, gains ~ +30-110 per game book); no more tries without a better proof than "plays from one board" */
    /* M (VERSION 21, Leif's ruling): a numbered single move that finds no board at its ply (no diagram in its context, or no kept line end at that ply) is a mention, like a lone move: never green, no board guessed. Done last, so the look-ahead, the diagrams' proofs and the chains had every chance first */
    if (!opts._learn) out.forEach(rb => rb.runs.forEach(r => { if (!r.ok && !r.square && !r.mention && r.items.length === 1 && (r.items[0].num != null ? (r.needsFig || (r.bad && r.bad.why === 'no position fits')) : !r.bad && (r.needsFig || !ctxs[r.ctx] || (!ctxs[r.ctx].main && !ctxs[r.ctx].fen0)))) {  /* J1 (VERSION 25): an unnumbered lone move no chain took is a mention too; one a board rejects ("illegal here") stays red */ r.mention = { from: null, to: null, noBoard: true }; delete r.needsFig; delete r.bad; delete r.badFen; } }));
    /* LONE (VERSION 29, Leif Nov 9): one or two unnumbered moves that link nowhere are an idea of the position, not a line: flagged lone (not red); the reader draws the move as an arrow on whatever board is shown, while it is legal there. Only runs that are red or unlinked; a linked run is never touched */
    if (!opts._learn) out.forEach(rb => rb.runs.forEach(r => { if (!r.ok && !r.square && !r.mention && !r.threat && r.items.length <= 2 && r.items.every(it => it.num == null && BN.tokens(it.raw).length === 1)) { r.lone = true; delete r.bad; delete r.badFen; delete r.needsFig; } }));
    if (BN.useShortCaps) BN.useShortCaps(false);   // (other callers of findRuns / parse, like the converter, never see it)
    labelStat.ctxs = ctxs.filter(c => c.byLabel).length; labelStat.lines = out.reduce((a, rb) => a + rb.runs.filter(r => r.ok && !r.square && !r.mention && !r.lone && ctxs[r.ctx] && ctxs[r.ctx].byLabel).length, 0);
    return { notation, ctxs, blocks: out, labelMap: labelStat.chapters ? labelStat : undefined, answerMap: answerStat.lists ? answerStat : undefined, answerPlan: answerStat.lists && opts.answerPlan ? answerPlan : undefined, rewStat, chainStat: opts.chainRepair ? chainStat : undefined, figFixes, solOrder, solPair: solPairStat, shortCaps, games: recStat, key: keyR ? keyStat : null };
  }
  const altsOf = s => { const o = {}; String(s || '').split(',').forEach(e => { const k = e.indexOf(':'); if (k > 0) o[+e.slice(0, k)] = e.slice(k + 1).split('|').filter(Boolean); }); return o; };   // data-alts "16:Kc6|Kb6,40:Rxf7" -> { 16: ['Kc6', 'Kb6'], 40: ['Rxf7'] }
  /* pickSig: a short hash of everything the saved readFix picks depend on (block kinds, texts, src, fx and alts, figs, alts, fixes, runFens, unsure, notation); not games, letters or readFix */
  function pickSig(blocks, figs, opts) {
    opts = opts || {}; const s = JSON.stringify([blocks.map(b => [b.kind, b.text, b.src, b.fx, b.alts]), figs, opts.alts, opts.fixes, opts.runFens, opts.unsure, opts.notation]); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length.toString(36);
  }
  /* usedSquares (Leif, Nov 16: a board whose lines play can still be wrong on a square no move used). The squares of each diagram that its playing lines prove: the square
     a piece moves from, the empty squares it passes over or lands on, the rook of a castling; a square counts only while it still holds what the diagram shows.
     NOT proven: a captured piece (the move plays whatever stands there), a square that only matters for a check or a pin, a filled-in move.
     res = a compile result -> { src: { fen0, sq: { e4: 1 } } }, squares named on the board the linker used (fen0, maybe the picture turned round). */
  const cellsOf = fen => { const o = []; for (const ch of String(fen).split(' ')[0]) { if (ch === '/') continue; if (ch >= '1' && ch <= '8') for (let i = 0; i < +ch; i++) o.push(''); else o.push(ch); } return o; };
  function usedSquares(res) {
    const out = {}, ix = s => (8 - +s[1]) * 8 + s.charCodeAt(0) - 97, nm = i => 'abcdefgh'[i % 8] + (8 - (i >> 3)), figOf = c => !c ? null : c.fig ? c : (c.of != null ? figOf(typeof c.of === 'object' ? c.of : res.ctxs[c.of]) : null);
    res.blocks.forEach(rb => rb.runs.forEach(r => { if (!r.ok || r.rew || r.square || r.mention || r.lone || !r.fens || !r.moves) return; const c = figOf(res.ctxs[r.ctx]); if (!c || !c.fen0) return;
      const o = out[c.fig] || (out[c.fig] = { fen0: c.fen0, sq: {} }), b0 = cellsOf(c.fen0);
      r.moves.forEach((m, i) => { if (!m.uci || m.fill || !r.fens[i]) return; const b = cellsOf(r.fens[i]), a = ix(m.uci.slice(0, 2)), z = ix(m.uci.slice(2, 4)), list = [a], pc = (b[a] || '').toLowerCase();
        if (pc !== 'n') { const st = Math.sign((z >> 3) - (a >> 3)) * 8 + Math.sign(z % 8 - a % 8); for (let s = a + st, n = 0; s !== z && n < 7; s += st, n++) list.push(s); }
        if (!b[z]) list.push(z);
        if (pc === 'k' && Math.abs(z - a) === 2) list.push(...(z > a ? [a + 3] : [a - 4, a - 3]));   // castling: the rook, and b1 / b8 on the long side
        list.forEach(s => { if (b[s] === b0[s]) o.sq[nm(s)] = 1; }); }); }));
    return out;
  }
  /* the doubtful squares of a saved diagram (pi = its positions.json entry) that nobody answered. Nov 21 (Leif: "no line proves the board, there could always be a noncombatant piece that's wrong; the lines assist the scanner, they do not decide for it"):
     a playing line NEVER takes a square off this list any more (it did: a square a line used was called proven). u is only read by usedUnsure() below. Names as saved in pi. */
  function unproven(pi, u) {
    if (!pi || !pi.fen) return []; const fx = pi.fixes || {};
    return (pi.unsureSq || []).filter(s => /^[a-h][1-8]$/.test(s) && fx[s] === undefined);
  }
  /* extra information for the card: the doubtful squares (as unproven() lists them) that the moves of the playing lines use and play on. It ranks them lower (the lines are a little evidence), it never clears them.
     u = usedSquares(res)[src]; the picture may be the linker's board turned round (the nearer of the two boards decides, so one corrected square does not confuse it). */
  function usedUnsure(pi, u) {
    if (!pi || !pi.fen || !u) return []; const rot = s => 'abcdefgh'[104 - s.charCodeAt(0)] + (9 - +s[1]); const a = cellsOf(u.fen0), b = cellsOf(pi.fen), far = x => a.filter((c, i) => c !== x[i]).length, tn = far(b.slice().reverse()) < far(b);
    return unproven(pi).filter(s => u.sq[tn ? rot(s) : s]);
  }
  root.BookCompile = { compile, pickSig, findRuns, detect, norm, alts: altsOf, usedSquares, unproven, usedUnsure, VERSION: 40 };   // VERSION: bump when the linker changes, so saved per-book letters are learned again (35, Nov 18: a red line that plays from one earlier diagram of a row; 34, Nov 16: solution headers and short solutions, the mate mark; 23: numbered solutions key N -> N-th / captioned diagram, res.key; notation per block, detectBlock)
})(typeof window !== 'undefined' ? window : globalThis);
