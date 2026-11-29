// Turns the move text of a book into real moves: modern ("Nf3", "exd5", "O-O") and old-style "descriptive" notation ("P-K4", "Kt-KB3", "KtPxKt", "Castles", "R-K sq").
// Every move is played on the rules engine, so an illegal or unreadable move is caught and reported instead of guessed.
//   BookNotation.parse(text, fen?, lastUci?, { repair })  ->  { moves: [{ san, uci, raw, guess? }], ok, failed: { i, raw, why } | null, fen, unsure }
//     repair: a token that is not a legal move (OCR damage: "BcS", "B-84") is read as the closest legal move, if it is very close. Such moves are marked guess: 'fixed' and the line unsure.
//     letters: { B: 'KQ', Q: 'R' } (OCR letter -> piece letters it may stand for; 'P' = no letter / pawn). A swap like that costs 0.3 (a missing or extra "x" too). Such moves stay guess: 'fixed', with rawLetter / letter set.
//     suspect: [bool per token] (the converter marked that token's piece letter as unsure): its letter may be any piece letter, no learned map needed. The move stays guess: 'fixed'.
//     ctoks: the tokens of text already made by BookNotation.tokens(text, true) (a caller that parses the same text many times).
//     alts: per token, the converter's other readings of that word (or null): when the printed move is illegal, a legal alternative is taken before any spelling repair (guess: 'fixed', alt: the reading);
//           an alternative is read as a printed token would be (strictly, by the letters map, as a glyph placeholder), never by edit distance.
//     anyLetter: (learn mode) any piece-letter swap costs 0.3, but the move is marked guess: 'letter' (with rawLetter / letter) so a caller can count which swaps a book makes.
//     A token whose piece letter is a glyph placeholder (see symbols) with no learned letter is read as any piece that could make that move (one legal move fits: taken, guess 'fixed'; several: the later moves decide).
//     A real piece letter that is not legal but whose square is ("Qd7" for Kd7, "f6" for Nf6) is read the same way, marked lenient, and kept only when LENIENT_AFTER more moves play after it (lenientOk: always kept).
//   BookNotation.tokens(text)       ->  the move tokens found in a piece of text
//   BookNotation.useDigits(text)    ->  per book: digits the OCR used as figurines ("8xh4" = Qxh4), see DIGIT below. Call it with the whole text before symbols / parse.
//   BookNotation.reach / fits       ->  a piece that could make a named move (for mentions in prose), a quick "could this token be played" (see below)
(function (root) {
  const FILE = { QR: 0, QN: 1, QB: 2, Q: 3, K: 4, KB: 5, KN: 6, KR: 7 };            // descriptive file names -> file index (a..h)
  const PIECE = { P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6 };
  const SQ = '(QR|QN|QB|Q|KR|KN|KB|K)', SQB = '(QR|QN|QB|Q|KR|KN|KB|K|R|N|B)';
  const qfiles = n => !n ? null : FILE[n] !== undefined ? [FILE[n]] : [FILE['Q' + n], FILE['K' + n]];     // bare R / Kt / B = either side

  /* ----- OCR symbols -----
     symbols(text, keepEval): the same text with garbled move marks read right, every replacement the SAME LENGTH (callers map moves back by offset). Only move-shaped tokens are touched.
       castling 0-0 / O-0 / 0-O -> O-O;  "b7+-" "a4-+" "g3=" (evaluation signs glued to a move) -> blanked, unless keepEval;  "Ne5t" "h4f" (check mark read as t / f) -> "+";
       £ ¢ € before a rank digit -> f c e ("£5");  right after a move number or a move, a look-alike rank character: "Kel" -> Ke1, "KbS" -> Kb5, "Nbé" -> Nb6 */
  /* Figurine glyphs that came out of the OCR as symbols (seen in Dvoretsky and Nimzowitsch: "&c6", "®g3", "¥xa3", "@d1") are an unknown piece. symbols() turns one that stands before a square into its own
     placeholder capital (a letter no notation uses), the move regexes accept it as a piece letter, and the learn pass in book-compile.js finds which real piece each one means in this book (letters map, e.g. { Z: 'N', J: 'Q' }).
     A placeholder that is never learned stays an unreadable move. At a promotion (b8¥, b1%) the glyph is a queen. */
  const GLYPH = { '&': 'Z', '%': 'V', '®': 'U', '¥': 'J', '$': 'G', '£': 'M', '@': 'Y', '©': 'T' }, DIGIT = { '0': 'A', '2': 'W', '3': 'C', '4': 'D', '5': 'E', '6': 'F', '7': 'H', '8': 'L', '9': 'X' };
  const PH = 'ACDEFGHIJLMSTUVWXYZ', PL = '[KQRBN' + PH + ']';   // every capital that is no piece letter: a figurine the OCR wrote as a letter ("Hc8", "Ee1"), a symbol (GLYPH) or a digit (DIGIT) is an unknown piece
  /* A figurine the OCR wrote as a digit ("8xh4t" = Qxh4+, "2c7" = Kc7 in the Woodpecker scan) is a glyph too, but only for the digits this book uses that way: a move number never stands right before an x,
     so a digit seen DIGIT_MIN times as <digit>x<square> in the whole book is a figurine all through it. The same digit stands for different pieces (8 = Q, B or N), so it is never learned as one letter: parse reads it as any piece. */
  const DIGIT_MIN = 5; let DIGIT_RE = null, DIGIT_PH = '';
  function useDigits(text) {
    const n = {}; for (const m of String(text || '').matchAll(/(?<![A-Za-z0-9])([0-9])(?=x[a-h][1-8](?![0-9]))/g)) n[m[1]] = (n[m[1]] || 0) + 1;
    const d = Object.keys(DIGIT).filter(k => n[k] >= DIGIT_MIN).join('');
    DIGIT_RE = d ? new RegExp('(?<![A-Za-z0-9])[' + d + '](?=x?[a-h][1-8](?![0-9]))', 'g') : null; DIGIT_PH = d.replace(/./g, k => DIGIT[k]); return d;
  }
  const digitLetters = () => DIGIT_PH;      // the placeholder letters in use for this book
  /* Short pawn captures ("gh" = the g-pawn takes on the h-file, "gh=Q", "gh8Q"; Dvoretsky prints them so): read only for a book that was seen to use them (book-compile.js learns the switch per book and sets it
     before each link, like useDigits). Then such a token is the ONE legal pawn capture from that file to the next (else illegal), and "cd" / "ed" after a move are not the rank look-alike "c4" / "e4". */
  let SHORT = false; const SHORT_RE = /^(ab|ba|bc|cb|cd|dc|de|ed|ef|fe|fg|gf|gh|hg)([18])?=?([QRBN])?$/;
  const useShortCaps = v => { if (v !== undefined) SHORT = !!v; return SHORT; };
  const MOVE_TOK = new RegExp('^[("\\[]*(?:\\d{1,3}\\.{1,3})?(?:O-O(?:-O)?|' + PL + '[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x?[a-h]?[1-8](?:=?[QRBN])?)[+#!?]*[.,;:)\\]]*$'), LOOK_TOK = new RegExp('^([("\\[]*(?:\\d{1,3}\\.{1,3})?)(' + PL + '?)([a-h]?x?[a-h])([lI|Ssé?&dGBZz])((?:[+#]|ch|mate)?[!?]*[.,;:)\\]]*)$'), GLYPH_RE = new RegExp('(?<![A-Za-z0-9])[' + Object.keys(GLYPH).join('') + '](?=x?[a-h][1-8](?![0-9]))', 'g'), NUM_TOK = /^[("\[]*\d{1,3}\.{0,3}$|^\.{2,}$|^\d{1,3}\.{3}[("\[]*$/;
  const RANK_LOOK = { l: '1', I: '1', '|': '1', S: '5', s: '5', é: '6', '?': '7', '&': '8', d: '4', G: '6', B: '8', Z: '2', z: '2' };   // "Bd?" "Kd&" "bd" "xcG" (scans): a rank digit read as a mark or a letter
  /* ----- long-form descriptive (English books 1830-1900): "P. to K. fourth", "K. takes Q.", "Castles (K. R.)", "K. B. P. one"; Blue Book "K. P. to K's 4th", "Q's Pawn takes Pawn", "her" / "his" = the piece's own file -----
     longForm(t) turns each such move into the short form the rest of this file reads ("P-K4", "KtxP", "O-O"), padded with spaces to the SAME LENGTH (so offsets hold); "(check)" / "(ch.)" -> " ch", "en passant" -> " e.p.",
     a footnote "(a)" blanked. Two-column rows ("1. P. to K. fourth 1. P. to K. fourth", White then Black, the same number twice) get ".." on the second number: Black's move. A move whose pieces cannot be read exactly stays as printed (no guess). */
  const LF_TOK = "(?:Kt|Kl|Ki|Et|Rt|EK|RK|Pawn|Knight|Bishop|Rook|Queen|King|[QK](?:Kt|R|B)|[QKRBPE])(?![A-Za-z])(?:['’]s)?[.,]?\\s*", LF_PHR = '(?:' + LF_TOK + '){1,3}';
  const LF_ORD = '(?:square|sq|first|second|third|fourth|fifth|sixth|seventh|eighth|[1-8](?:st|nd|rd|th|d))(?![A-Za-z0-9])';
  const LF_TGT = "(?:(?:her|his)\\s+)?(?:[QK](?:Kt|R|B)?(?![A-Za-z])(?:['’]s)?[.,]?\\s*)?(?:(?:Kt|Kl|Ki|Rt|R|B)(?![A-Za-z])(?:['’]s)?[.,]?\\s*)?" + LF_ORD + '\\.?';
  const LF_TAIL = '((?:\\s*\\((?:check|ch\\.?|dis\\.?\\s*ch\\.?|mate|[a-f]|[1-9])?\\s*\\)|\\s*en passant)*)';
  const LF_RE = {
    to: new RegExp('(?<![A-Za-z])(' + LF_PHR + ')(?:to|fo|io)(?![A-Za-z])\\s*(' + LF_TGT + ')' + LF_TAIL, 'g'),
    takes: new RegExp('(?<![A-Za-z])(' + LF_PHR + ')(?:takes|tukes|takos|tales)(?![A-Za-z])\\.?\\s*(' + LF_PHR + ')' + LF_TAIL, 'g'),
    step: new RegExp('(?<![A-Za-z])(' + LF_PHR + ')(one|two)(?![A-Za-z])\\.?' + LF_TAIL, 'g'),
    castles: new RegExp('(?<![A-Za-z])Castles(?![A-Za-z])(?:\\s*\\(\\s*(Q|K)\\.\\s*R?\\.?\\s*\\))?' + LF_TAIL, 'g') };
  const LF_ORDN = { first: 1, sq: 1, square: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, '1st': 1, '2d': 2, '2nd': 2, '3d': 3, '3rd': 3 }, LF_NAME = { Kl: 'Kt', Ki: 'Kt', Et: 'Kt', Rt: 'Kt', EK: 'K', RK: 'K', E: 'K', Knight: 'Kt', Bishop: 'B', Rook: 'R', Queen: 'Q', King: 'K', Pawn: 'P' };
  const lfWords = s => [].concat(...(s.match(/[A-Za-z0-9]+(?:['’]s)?/g) || []).map(w => w.replace(/['’]s$/, '')).map(w => /^[QK](Kt|R|B)$/.test(w) ? [w[0], w.slice(1)] : [w])).map(w => LF_NAME[w] || w);   // "QB" -> Q, B
  function lfPiece(s) {                                                           // "K. B. P." -> { q: 'KB', p: 'P' }; null when it is not a piece
    const w = lfWords(s), n = w.length, QK = x => x === 'Q' || x === 'K', RB = x => x === 'R' || x === 'Kt' || x === 'B';
    if (n === 1 && /^(Q|K|R|B|Kt|P)$/.test(w[0])) return { q: '', p: w[0] };
    if (n === 2 && QK(w[0]) && (RB(w[1]) || w[1] === 'P')) return { q: w[0], p: w[1] };
    if (n === 2 && RB(w[0]) && w[1] === 'P') return { q: w[0], p: 'P' };                  // "Kt. P.", "R. P.": that file's pawn, either side
    if (n === 3 && QK(w[0]) && RB(w[1]) && w[2] === 'P') return { q: w[0] + w[1], p: 'P' };
    return null;
  }
  function lfSquare(s, pc) {                                                      // "K. B. fourth" -> "KB4"; "her 5th" -> the piece's own file
    const w = lfWords(s); let i = 0, own = false, q = '', f = '';
    if (/^(her|his)$/.test(w[0])) { own = true; i++; }
    if (w[i] === 'Q' || w[i] === 'K') q = w[i++];
    if (/^(R|Kt|B)$/.test(w[i])) f = w[i++];
    const o = w[i], d = LF_ORDN[o] || (/^[1-8]/.test(o) ? +o[0] : 0); if (!d || i !== w.length - 1) return null;
    if (own) {                                                                    // "his sq": the piece's own file (Q. B. -> QB); "her R's 8th": its side + R
      const side = pc.q ? pc.q[0] : /^[QK]$/.test(pc.p) ? pc.p : ''; if (!side) return null;
      if (q || f) q = q || side; else return (pc.q ? pc.q + (pc.p === 'P' ? '' : pc.p) : pc.p) + d;
    }
    if (!q && !f) return null; return q + f + d;
  }
  function longForm(t) {
    if (!/\b(?:to|fo|io|takes|tukes|takos|tales|one|two|Castles)\b/.test(t)) return t;
    const spans = []; let hit = false;
    const put = (m, off, str, tail) => {
      const out = str + (/\((?:check|ch|dis|mate)/i.test(tail) ? ' ch' : '') + (/en passant/.test(tail) ? ' e.p.' : '');
      if (out.length > m.length) return m; spans.push({ s: off, e: off + m.length }); hit = true; return out.padEnd(m.length);
    };
    const named = (m, off, s) => /[QKRBP]\./.test(m) || /\d\s*\.\s*$/.test(s.slice(Math.max(0, off - 8), off));   // full words ("Pawn takes Pawn") only after a move number: prose says "the Bishop takes Pawn"
    t = t.replace(LF_RE.to, (m, a, b, tail, off, s) => { const pc = named(m, off, s) && lfPiece(a), sq = pc && lfSquare(b, pc); return sq ? put(m, off, pc.q + pc.p + '-' + sq, tail) : m; })
      .replace(LF_RE.takes, (m, a, b, tail, off, s) => { const pc = named(m, off, s) && lfPiece(a), v = pc && lfPiece(b); return v ? put(m, off, pc.q + pc.p + 'x' + v.q + v.p, tail) : m; })
      .replace(LF_RE.step, (m, a, n, tail, off, s) => { const pc = named(m, off, s) && lfPiece(a); return pc && pc.p === 'P' && pc.q ? put(m, off, pc.q + 'P-' + pc.q + (n === 'one' ? 1 : 2), tail) : m; })   // a pawn step: the file is named, the square is not ("KBP-KB1" = one step; a real pawn never moves to its own first or second rank)
      .replace(LF_RE.castles, (m, side, tail, off) => { if (!side) { spans.push({ s: off, e: off + 7 }); return m; } return put(m, off, side === 'Q' ? 'O-O-O' : 'O-O', tail); });
    if (!hit) return t;
    spans.sort((x, y) => x.s - y.s); const c = t.split('');
    for (let i = 1; i < spans.length; i++) {                                       // a row "N. White N. Black": the second number, followed by one space, becomes "N.."
      const a = spans[i - 1], b = spans[i], n1 = /(\d{1,3})\.\s+$/.exec(t.slice(Math.max(0, a.s - 8), a.s)), mid = /^\s*(\d{1,3})\.(\s)\s*$/.exec(t.slice(a.e, b.s));
      if (n1 && mid && n1[1] === mid[1]) c[a.e + t.slice(a.e, b.s).indexOf('.') + 1] = '.';
    }
    return c.join('');
  }
  /* A two-column table scanned without dots ("1 P-K 4 1 P-K 4 2 Kt-KB 3 2 Kt-QB 3"): every number comes twice, White's move then Black's. Only when 3+ doubled numbers follow each other (N, N+1, N+2 ..., from any start number; one short move between the two copies and one after) the second number's space becomes "‥" (Black's mark; the compiler reads it as "N.."). Same length. Anything shorter or with dotted numbers stays as printed. An OPTIONAL rule (RULES): symbols() leaves it out; the linker (compile, readFix) tries it per block and keeps it only where more moves play. */
  function dupNum(t) {
    const re = /(?<!\S)(\d{1,2}) +(?=[A-Z])((?:(?!\d{1,3}[.:‥])\S+ +){1,4}?)\1 +(?=[A-Z])/g, ms = []; let m; while ((m = re.exec(t))) ms.push({ n: +m[1], s: m.index, e: m.index + m[0].length });
    if (ms.length < 3) return t; let c = null;
    for (let i = 0, k; i < ms.length; i = k + 1) {
      for (k = i; k + 1 < ms.length && ms[k + 1].n === ms[k].n + 1 && /^(?:\S+ +){1,4}$/.test(t.slice(ms[k].e, ms[k + 1].s)); k++);
      if (k - i >= 2) { c = c || t.split(''); for (let j = i; j <= k; j++) c[ms[j].e - 1] = '‥'; }
    }
    return c ? c.join('') : t;
  }
  const RULES = [{ id: 'dupNum', fn: dupNum }];   // optional linker-only reading rules: fn(normalised text) -> text of the same length; compile() tries them per block (readFix). A new rule = one more entry.
  function symbols(text, keepEval) {
    let t = longForm(String(text || ''));
    if (DIGIT_RE) t = t.replace(/(?<![A-Za-z0-9])([0-9])[0-9](?=x?[a-h][1-8])/g, ' $1');   // "00h6" "21d2": a figurine digit read as two characters
    if (/\b[KQRBN]?[a-h]x?[a-h]?[1-8]\b/.test(t)) t = t.replace(/(?<![\w-])[0O]\s?-\s?[0O](?:\s?-\s?[0O])?(?![\w-])/g, m => /0/.test(m) ? m.replace(/\s/g, '').replace(/0/g, 'O').padEnd(m.length, ' ') : m);   // (a score like 0-0 in a text with no squares is no castling)
    if (!keepEval) t = t.replace(/((?:\b[KQRBN]?[a-h]?x?[a-h][1-8]|O-O(?:-O)?)[+#]?[!?]{0,2})(\+\/?-|-\/?\+|=\/?\+|\+\/?=|=|∞)(?![\w])/g, (m, a, b) => a + ' '.repeat(b.length));   // "Nxe5++-": a check, then the sign
    if (!keepEval) t = t.replace(/((?<![A-Za-z])[KQRBN]?[a-h]?x?[a-h][1-8](?:=[QRBN])?[+#]?[!?]{0,2})(?:[0O©]{1,2}|\s[O©])(?:\+\/?-|-\/?\+|=\/?\+|\+\/?=|=|∞)?(?![A-Za-z0-9]|-[0O\d])/g, (m, a, o, s) => /^(?:[a-h]x)?[a-h][18]$/.test(a) || (/^\s/.test(m.slice(a.length)) && /^\s*[KQRBN]?[a-h]?x?[a-h][1-8]/.test(s.slice(o + m.length))) ? m : a + ' '.repeat(m.length - a.length));   // JUNK: the book's zugzwang sign glued to a full move ("Kb5©" "Kc50" "Ke7O" "Be3!O", or lone "Kc7 O;", with an evaluation sign after it) is blanked; never before "-" + O / digit (castling O-O, 0-0, results 1-0, 0-1), never a lone 0; not a pawn move to the 1st / 8th rank ("a1©" = a promotion figurine), not a lone sign with a move right after ("a3 © b3": it stands for a move)
    if (!keepEval) t = t.replace(/([A-Za-z0-9]+)(\s?[-–—]{2,}\s?)(?=[A-Z0-9])/g, (m, a, b) => ' '.repeat(b.length - 1) + a + '-');   // T1 (VERSION 17): "Kt--Q B 3" "P-- K 4" = one hyphen; the word shifts right, so the length stays
    if (!keepEval) t = t.replace(/(?<=(?<![A-Za-z0-9])(?:[a-h]x)?[a-h][18])[¥%](?![A-Za-z0-9])/g, 'Q');   // a glyph right after a promotion square is the queen (before the check marks: "f1%" = f1=Q, "2d8%" = Kd8+)
    t = t.replace(/(?<![A-Za-z0-9])([A-Z0-9]?[a-h]?x?[a-h][1-8])(?:[tf{}|%iF7](?=[\s.,;:!?)\]]|$)|1(?=[\s,;:!?)\]]|\.(?!\d)|$))/g, '$1+')   // "Rxe87" "h47!" "2xd4F": a + read as 7 or F
      .replace(/(?<![A-Za-z0-9])([A-Z0-9]?[a-h]?x?[a-h][1-8][+#]?[!?]*)2(?=[\s.,;:!?)\]]|$)/g, '$1?')                                     // "8b72" "Kf8!2": a ? read as 2
      .replace(/(?<![A-Za-z0-9])[0-9][)\]|](?=x?[a-h][1-8])/g, ' H')                                                               // "2)xe4" "4)c3": a figurine read as a digit and a bracket: some piece
      .replace(/[£¢€](?=[1-8](?![0-9]))/g, c => c === '£' ? 'f' : c === '¢' ? 'c' : 'e');   // "Rf71" "g51!": a + read as 1
    t = t.replace(/([a-h])é([1-8])/g, '$1$2 ');                                           // "Kdé6": a stray accent before the rank
    if (!keepEval) { t = t.replace(GLYPH_RE, c => GLYPH[c]); if (DIGIT_RE) t = t.replace(DIGIT_RE, c => DIGIT[c]); }   // (the converter keeps the glyphs in the stored text)
    let prev = false;
    return t.replace(/\S+/g, w => {
      const m = LOOK_TOK.exec(w);
      if (m && prev && !(m[4] === 's' && !m[2] && /[ae]$/.test(m[3])) && !(SHORT && m[4] === 'd' && !m[2] && /^[ce]$/.test(m[3]))) { prev = true; return m[1] + m[2] + m[3] + RANK_LOOK[m[4]] + m[5]; }   // "as" / "es" are words
      prev = MOVE_TOK.test(w) || NUM_TOK.test(w); return w;
    });
  }

  /* ----- text -> tokens ----- */
  const tidy = (s, keepCheck) => symbols(String(s || '').replace(/[–—−]/g, '-'))
    .replace(/½/g, '').replace(/[!?]+/g, '')
    .replace(/\be\.p\.?/gi, '').replace(/\s*\bch\.?(?=\W|$)/gi, keepCheck ? '+' : '').replace(/\+/g, keepCheck ? '+' : '')   // keepCheck: "ch" becomes a "+" glued to its move (parse uses it)
    .replace(/\bKt\b/g, 'N').replace(/Kt/g, 'N')                                      // Kt = knight
    .replace(/(?<![\w.])00(?![\w.])/g, 'O-O')                                          // "00" = castles (0-0 and the like: symbols())
    .replace(/\b([QK])\s*sq\b/gi, '$11').replace(/\b([QKNBR])\s*sq\b/gi, '$11')        // "R-K sq" = R-K1
    .replace(/\b(Q|K)\s+(R|N|B|P)\b/g, '$1$2')                                         // "Q Kt3" = "QKt3"
    .replace(/(?<![A-Za-z-])(P|N|B|R|Q|K)(?=(?:QR|QN|QB|Q|KR|KN|KB|K|R|N|B)[1-8]\b)/g, '$1-')   // "PK4" (the hyphen lost) = P-K4; not inside a square name ("N-QB3")
    .replace(/\bmate\b/gi, '').replace(/\u00d7/g, 'x')
    .replace(/(^|[^A-Za-z0-9])([A-Z]?)([a-h])([1-8])([-x:])([a-h][1-8])/g, (m, p, L, f, r, sep, to) => p + (L || (sep === '-' ? '' : f)) + (sep === '-' ? '' : 'x') + to)   // long form "Qc4-d5" "e2-e4" "e4xd5" -> Qd5 e4 exd5
    .replace(/(^|[^A-Za-z0-9])((?:[a-h]x)?[a-h][18])([QRBN])(?![A-Za-z0-9])/g, '$1$2=$3')            // "b8Q" = b8=Q
    .replace(/([A-Z])\s+(?=[1-8]\b(?!\s*\.))/g, '$1')                                      // "K B 3" = "KB3"
    .replace(/\s*-\s*(?=[A-Za-z0-9(])/g, '-').replace(/([PNBRQK1-8])\s*x\s*(?=[PNBRQKa-h(])/g, '$1x');   // B x P = BxP
  /* "ed5" (a pawn capture printed with no x, neighbouring files only) is the SAN "exd5"; "gh8Q" is "gxh8=Q". Always on, except in a book that prints short captures (SHORT): there "ef7" is "ef" and a damaged check mark. Read in move(), where the board is known: a lowercase "ba4" that is no pawn capture may be the OCR's Bishop a4 */
  const PAWN_CAP = /^([a-h])([a-h])([1-8])(=?[QRBN])?$/, ffr = x => { const m = !SHORT && PAWN_CAP.exec(x); return m && Math.abs(m[1].charCodeAt(0) - m[2].charCodeAt(0)) === 1 ? m[1] + 'x' + m[2] + m[3] + (m[4] ? '=' + m[4].replace('=', '') : '') : null; };
  const TOK_MEMO = new Map();   // the same text is tokenised again for every board tried under it; the key holds the two switches tidy() reads
  function tokens(text, keepCheck) {
    const k = (keepCheck ? 1 : 0) + (SHORT ? 'S' : '') + (DIGIT_RE ? DIGIT_RE.source : '') + '|' + text; let r = TOK_MEMO.get(k);
    if (!r) { r = tokensOf(text, keepCheck); if (k.length < 3000) { if (TOK_MEMO.size > 4000) TOK_MEMO.clear(); TOK_MEMO.set(k, r); } }
    return r.slice();
  }
  function tokensOf(text, keepCheck) {
    let t = tidy(text, keepCheck).replace(/\b(\d{1,3})\.\.(?=(?:[QK](?:Kt|N|R|B)?)?[PNBRQK][-x][A-Za-z0-9]|O-O)/g, '$1. ').replace(/\b\d{1,3}\s*(?:\.(?:\.\.)?|‥)/g, ' ')   // "1.." right before a descriptive move = longForm's Black mark (a row "1. White 1. Black").replace(/\.\.\./g, ' ').replace(/\s+/g, ' ').replace(/\s+\(/g, '(').trim();
    t = t.replace(/Castles(?:\s+(QR|KR))?/gi, (m, w) => w && /^Q/i.test(w) ? ' O-O-O ' : ' O-O ').replace(/\s+/g, ' ').trim();
    return t.split(' ').filter(x => /[A-Za-z]/.test(x) || /O-O/.test(x));
  }

  /* ----- one token on one position ----- */
  const ALG = new RegExp('^(O-O(-O)?|(' + PL + ')?([a-h])?([1-8])?x?([a-h][1-8])(=[QRBN])?)$');       // (a placeholder letter matches here but is no legal move: only the letters map can read it)
  /* a descriptive square ("KB3", "Q4", or just "B3" / "Kt5" / "R5" when only one side is meant) -> the real square(s); the rank counts from the mover's side */
  const descSq = (m, side) => { const mm = /^(QR|QN|QB|Q|KR|KN|KB|K|R|N|B)([1-8])$/.exec(m); if (!mm) return []; const r = +mm[2], rank = side > 0 ? r : 9 - r, names = FILE[mm[1]] !== undefined ? [mm[1]] : ['Q' + mm[1], 'K' + mm[1]]; return names.map(n => (8 - rank) * 8 + FILE[n]); };
  /* Pos.san(m, legal) without its + / # (the engine adds them with a make, a check test and, for a check, a legal(), on every call): callers that strip the mark get the same text from this.
     legal: pos.legal() of the same position, made once by the caller. */
  const FILES_ = 'abcdefgh';
  function sanQ(pos, m, legal) {
    const b = pos.b, f = m & 63, t = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, p = Math.abs(b[f]), tn = FILES_[t & 7] + (8 - (t >> 3));
    if (fl & 2) return t > f ? 'O-O' : 'O-O-O';
    const cap = b[t] || (fl & 1);
    if (p === 1) return (cap ? FILES_[f & 7] + 'x' : '') + tn + (pr ? '=' + 'NBRQ'[pr - 2] : '');
    let d = ''; const o = (legal || pos.legal()).filter(x => x !== m && ((x >> 6) & 63) === t && Math.abs(b[x & 63]) === p);
    if (o.length) { if (!o.some(x => (x & 7) === (f & 7))) d = FILES_[f & 7]; else if (!o.some(x => ((x & 63) >> 3) === (f >> 3))) d = String(8 - (f >> 3)); else d = FILES_[f & 7] + (8 - (f >> 3)); }
    return 'NBRQK'[p - 2] + d + (cap ? 'x' : '') + tn;
  }
  /* Pos.fromSan, same answer: the first legal move whose SAN, marks stripped, is the wanted text. The engine builds the full SAN of every legal move for it; here a piece move is only built when its target
     square ends the wanted text (a SAN always ends with its target square, or =Q for a promotion; castling is O-O / O-O-O and pawn moves are cheap to build). */
  function fromSanQ(pos, s, legal) {
    legal = legal || pos.legal(); const want = String(s).replace(/[+#!?]/g, '').replace(/0/g, 'O'), b = pos.b;
    for (let i = 0; i < legal.length; i++) {
      const m = legal[i], t = (m >> 6) & 63;
      if (!(m >> 15 & 2) && Math.abs(b[m & 63]) !== 1 && !want.endsWith(FILES_[t & 7] + (8 - (t >> 3)))) continue;
      if (sanQ(pos, m, legal) === want) return m;
    }
    return null;
  }
  function move(pos, raw, lastTo, check) {
    const C = root.Chess, legal = pos.legal(); let s = raw.replace(/\(.*?\)/g, ''), hint = (/\((.*?)\)/.exec(raw) || [])[1] || '', promo = 0;
    const pm = /(?:=|\()\s*([QRBN])\s*\)?$/.exec(raw); if (pm) promo = PIECE[pm[1]];
    const fc = ffr(s); if (fc) { const m = fromSanQ(pos, fc, legal); if (m) return { m }; const mb = s[0] === 'b' && fromSanQ(pos, 'B' + s.slice(1), legal); return mb ? { m: mb, lenient: true } : { why: 'illegal here' }; }
    if (ALG.test(s.replace(/=([QRBN])$/, '$&'))) { const m = fromSanQ(pos, s, legal); return m ? { m } : { why: 'illegal here' }; }
    const sc = SHORT && SHORT_RE.exec(s);
    if (sc) { const f1 = sc[1].charCodeAt(0) - 97, f2 = sc[1].charCodeAt(1) - 97, pr = sc[3] ? PIECE[sc[3]] : 0;   // "gh": the one pawn capture from file g to file h (a promotion: the piece named, else the queen)
      const c = legal.filter(m => Math.abs(pos.b[m & 63]) === 1 && (m & 7) === f1 && ((m >> 6) & 7) === f2 && (!sc[2] || 8 - (((m >> 6) & 63) >> 3) === +sc[2]) && (pr ? ((m >> 12) & 7) === pr : !((m >> 12) & 7) || ((m >> 12) & 7) === 5));
      return c.length === 1 ? { m: c[0] } : { why: c.length ? 'more than one pawn can take' : 'illegal here' }; }
    /* descriptive: [file-name]piece - or x - target */
    const d = new RegExp('^' + SQB + '?([PNBRQK])([-x])(.+)$').exec(s); if (!d) return { why: 'not a move I can read' };
    const pc = PIECE[d[2]], qual = pc !== 1 && (d[1] === 'Q' || d[1] === 'K') ? (d[1] === 'Q' ? [0, 1, 2, 3] : [4, 5, 6, 7]) : qfiles(d[1]),   /* QR, KKt: the queen's / king's side piece */
      cap = d[3] === 'x', tgt = d[4], side = pos.side;
    let c = legal.filter(m => Math.abs(pos.b[m & 63]) === pc);
    if (qual) {
      const exact = c.filter(m => qual.includes(m & 7)); if (exact.length) c = exact;
      else if (qual.length === 1) { const half = c.filter(m => (qual[0] < 4) === ((m & 7) < 4)); if (half.length) c = half; }   // queen's side / king's side
    }
    const isCap = m => pos.b[(m >> 6) & 63] !== 0 || (pc === 1 && ((m >> 6) & 7) !== (m & 7));
    c = c.filter(m => isCap(m) === cap);
    const as = descSq(tgt, side);
    if (pc === 1 && !cap && d[1] && (tgt === d[1] + '1' || tgt === d[1] + '2')) {   // long form "K. B. P. one" (KBP-KB1) / "two" (KBP-KB2): the file is named, the step is counted; a pawn never moves to its own first or second rank, so this is no real square
      const n = +tgt.slice(-1); c = c.filter(m => Math.abs(((m >> 3) & 7) - ((m >> 9) & 7)) === n);
    } else if (as.length) c = c.filter(m => as.includes((m >> 6) & 63));
    else if (cap) {                                                                        // x + captured piece, e.g. KtxP, PxBP
      const t = new RegExp('^(?:' + SQB + '(P|N|B|R|Q)|(P|N|B|R|Q))$').exec(tgt); if (!t) return { why: 'cannot read the capture "' + tgt + '"' };
      const want = PIECE[t[2] || t[3]], wf = want !== 1 && (t[1] === 'Q' || t[1] === 'K') ? (t[1] === 'Q' ? [0, 1, 2, 3] : [4, 5, 6, 7]) : qfiles(t[1]);
      c = c.filter(m => { const to = (m >> 6) & 63, victim = (pc === 1 && pos.b[to] === 0) ? Math.abs(pos.b[(m & 56) + (to & 7)]) : Math.abs(pos.b[to]); return victim === want && (!wf || wf.includes(to & 7)); });
    } else return { why: 'cannot read the square "' + tgt + '"' };
    if (c.length > 1 && hint) {                                                              // a hint like (Q4) or (from Q2)
      const h = hint.replace(/^from\s*/i, '').replace(/\s/g, ''), hs = descSq(h, side).concat(descSq(h, -side));
      const f = c.filter(m => hs.includes(m & 63) || hs.includes((m >> 6) & 63)); if (f.length) c = f;
    }
    if (c.length > 1) { const pr = c.filter(m => ((m >> 12) & 7) === (promo || 5)); if (pr.length && pr.length < c.length) c = pr; }   // promotions: default to a queen
    if (c.length > 1 && check) { const ck = c.filter(m => { pos.make(m); const k = pos.inCheck(); pos.unmake(); return k; }); if (ck.length) c = ck; }   // "R-B7 ch": the reading that gives check
    if (c.length > 1 && cap && lastTo >= 0) { const rc = c.filter(m => ((m >> 6) & 63) === lastTo); if (rc.length === 1) return { m: rc[0], guess: 'recapture' }; }   /* the usual reading of an unclear capture: take back on the square just moved to */
    if (c.length === 1) return { m: c[0] };
    return c.length ? { why: 'more than one move fits', cands: c } : { why: 'no legal move fits' };
  }

  /* ----- OCR damage -----
     A token that is not a legal move is compared with the spelling of every legal move (modern and old style). The closest wins only if it is very close:
     look-alike characters (S for 5, 8 for B, l for 1 ...) and stray marks cost little, anything else costs a full edit. A tie goes to the later moves to decide. */
  const SIMILAR = ['1lIi|', '0Oo', '5Ss', '8B', '6Gb', '2Zz', 'ce', 'bh', '38', '56'], JUNK = '.,;:\'"`~_';
  const SIM_PAIRS = new Set(); SIMILAR.forEach(g => { for (const x of g) for (const y of g) SIM_PAIRS.add(x + y); });   // every two characters of one group
  const subCost = (a, b) => a === b ? 0 : SIM_PAIRS.has(a + b) ? 0.4 : 1;
  function wdist(a, b, cx) {                                                             // cx: a missing or extra "x" costs 0.3
    const m = a.length, n = b.length, ins = [0]; let prev = [0], cur = [];   // two rows of the table instead of all of it; every sum and min is made in the order it always was
    for (let j = 1; j <= n; j++) { ins[j] = cx && b[j - 1] === 'x' ? 0.3 : 1; prev[j] = prev[j - 1] + ins[j]; }
    for (let i = 1; i <= m; i++) {
      const ca = a[i - 1], dl = JUNK.includes(ca) || (cx && ca === 'x') ? 0.3 : 1; cur[0] = prev[0] + dl;
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + dl, cur[j - 1] + ins[j], prev[j - 1] + subCost(ca, b[j - 1]));
      const t = prev; prev = cur; cur = t;
    }
    return prev[n];
  }
  const LETTER_COST = 0.3, LEAD = new RegExp('^' + PL), lead = t => (LEAD.exec(t) || ['P'])[0];                // leading piece letter ('P' = none = pawn)
  const NAMES = ['QR', 'QN', 'QB', 'Q', 'K', 'KB', 'KN', 'KR'];
  const spellings = (pos, m, legal) => {
    const from = m & 63, to = (m >> 6) & 63, p = Math.abs(pos.b[from]), L = 'PNBRQK'[p - 1], out = [sanQ(pos, m, legal)];
    const sq = NAMES[to & 7] + (pos.side > 0 ? 8 - (to >> 3) : (to >> 3) + 1), short = sq.replace(/^[QK](?=[RNB])/, '');
    const victim = pos.b[to] ? 'PNBRQK'[Math.abs(pos.b[to]) - 1] : (p === 1 && (to & 7) !== (from & 7) ? 'P' : '');
    if (victim) out.push(L + 'x' + victim, L + 'x' + sq, L + 'x' + short); else out.push(L + '-' + sq, L + '-' + short);
    return out;
  };
  const SPELL = new Map();
  function repair(pos, raw, o) {
    o = o || {}; const s = raw.replace(/\(.*?\)/g, ''); if (s.length < (o.anyLetter || o.here || o.any || (o.letters && o.letters.P) ? 2 : 3)) return null;      // "d3" (letter lost) is only tried when letters may be missing
    const cx = !!(o.letters || o.anyLetter || o.here || o.any), ok = (a, b) => o.anyLetter || o.here ? true : !!(o.letters && o.letters[a] && o.letters[a].includes(b)), ls = lead(s);   // any: the letter is a glyph nobody learned, so any piece may be meant
    const fk = pos.fen(); let SP = SPELL.get(fk); if (!SP) { if (SPELL.size > 4000) SPELL.clear(); const lg = pos.legal(); SP = lg.map(m => ({ m, sp: spellings(pos, m, lg) })); SPELL.set(fk, SP); }   // the spellings of a position's moves, kept: many tokens are tried at the same point
    const scored = SP.map(({ m, sp }) => {
      let d = Math.min.apply(null, sp.map(x => wdist(s, x, cx))), sw = null;
      if (cx && s[0] !== 'O') {                                                          // same move, but the piece letter was misread
        const lp = lead(sp[0]); if (lp !== ls && sp[0][0] !== 'O' && (ok(ls, lp) || o.any) && !(PH.includes(ls) && lp === 'P')) { const d2 = (ok(ls, lp) ? LETTER_COST : 2 * LETTER_COST) + wdist(s.slice(ls === 'P' ? 0 : 1), sp[0].slice(lp === 'P' ? 0 : 1), cx); if (d2 < d - 0.001) { d = d2; sw = { raw: ls, real: lp }; } }
      }
      if (lead(sp[0]) !== ls && sp[0][0] !== 'O' && s[0] !== 'O' && !PH.includes(ls) && lastSq(s) && lastSq(s) !== lastSq(sp[0])) d = Infinity;   // the piece AND the square both differ from the print ("e2" as Kc2, "f5" as Nf6): two errors in one word, not a reading (Nov 7)
      return { m, d, sw };
    }).sort((x, y) => x.d - y.d), top = scored[0];
    if (!top || top.d > (s.length < 5 ? 0.9 : 1.2)) return null;
    const tied = scored.filter(x => x.d <= top.d + 0.001); return tied.length > 3 ? null : { moves: tied.map(x => x.m), sw: tied.map(x => x.sw), lenient: top.d > 0.35 && !o.anyLetter && !o.here };   // more than a stray mark or a lost x changed: the moves after it must bear it out
  }

  /* the usual OCR damage: the right square, but the piece letter wrong or missing ("Qd7" for Kd7, "f6" for Nf6, "Lxh7" for Bxh7). The legal moves of the other pieces to that square: one = taken, two or three = the later moves decide.
     lenient marks a swap of a real letter (or a bare square) that no learned map backs: parse keeps it only when LENIENT_AFTER more moves play after it. Not for pawn captures ("exd5") or promotions. */
  const LENIENT_AFTER = 2;
  const lastSq = s => (/[a-h][1-8](?=[^a-h1-8]*$)/.exec(s || '') || [])[0];
  const shifted = m => !!m.lenient && (lastSq(m.raw) !== lastSq(m.san) || (/^[A-Z]/.test(m.raw || '') && /^[a-h]/.test(m.san)));   // a lenient reading on another square, or a printed piece move read as a pawn move (not a letter swap on the same square)
  function quick(pos, raw, o) {
    const s = raw.replace(/\(.*?\)/g, ''), a = ALG.exec(s); if (!a || !a[6] || a[7] || s[0] === 'O' || (!a[3] && a[4])) return null;
    const to = (8 - +a[6][1]) * 8 + a[6].charCodeAt(0) - 97, df = a[4] ? a[4].charCodeAt(0) - 97 : -1, dr = a[5] ? 8 - +a[5] : -1, ls = a[3] || 'P';
    const c = pos.legal().filter(m => ((m >> 6) & 63) === to && (ls !== 'P' || Math.abs(pos.b[m & 63]) !== 1) && (df < 0 || (m & 7) === df) && (dr < 0 || ((m >> 3) & 7) === dr)).sort((x, y) => (Math.abs(pos.b[x & 63]) === 1) - (Math.abs(pos.b[y & 63]) === 1));
    if (!c.length || c.length > 3) return null;
    const real = m => 'PNBRQK'[Math.abs(pos.b[m & 63]) - 1], same = c.filter(m => real(m) === ls);
    if (same.length) return { moves: same, sw: same.map(() => null), lenient: false };                 // the piece named: only an x or a file letter was off
    const bk = o.letters && o.letters[ls] ? c.filter(m => o.letters[ls].includes(real(m))) : [];                     // this book was seen to print this letter for those pieces: they come first, and need no proof
    if (bk.length) return { moves: bk, sw: bk.map(m => ({ raw: ls, real: real(m) })), lenient: false };
    return { moves: c, sw: c.map(m => ({ raw: ls, real: real(m) })), lenient: !PH.includes(ls) && !o.anyLetter && !o.here };
  }

  /* ----- a whole line -----
     When a move could be read two ways ("B - Kt 5" with both Bishops able to go there), both readings are tried and the later moves decide.
     The result lists every reading that works to the end (alts); if there is more than one, the line is marked unsure. */
  function parse(text, fen, lastUci, o) {
    o = o || {};
    const C = root.Chess, pos = new C.Pos().setFen(fen || C.START), ctoks = o.ctoks || tokens(text, true), checks = ctoks.map(x => /[+#]/.test(x)), toks = ctoks.map(x => x.replace(/[+#]/g, '')), start = pos.fen();   // "#" (mate) is a check mark too: left on, "Rxg4#" was no move, the line stopped before it and guessed moves stood (Chernev: 15 Rxe7 ... 19 Bh7#)
    const full = [], best = { moves: [], failed: { i: 0, raw: toks[0], why: 'no moves' } }, counted = new Set(); let steps = 0;
    const walk = (i, lastTo, acc) => {
      if (full.length >= 4 || ++steps > 4000) return;
      if (i === toks.length) {                                                            // a lenient reading must be borne out by the moves after it, unless the caller vouches for the position (lenientOk)
        const k = o.lenientOk ? -1 : acc.findIndex((it, j) => it.lenient && toks.length - 1 - j < LENIENT_AFTER);
        if (k === toks.length - 1 && k >= 2 && !acc.slice(0, k).some((it, j) => shifted(it) && k - 1 - j < LENIENT_AFTER)) { pos.unmake(); const f = pos.fen(); pos.make(pos.fromUci(acc[k].uci)); full.push({ moves: acc.slice(0, k), fen: f, cut: 1 }); return; }   // only the last move is unproven: the line is read up to it (cut: 1), when the moves kept bear out their own lenient readings
        if (k >= 0) { if (k >= best.moves.length) { best.moves = acc.slice(0, k); best.failed = { i: k, raw: toks[k], why: 'illegal here' }; best.fen = null; } return; }
        full.push({ moves: acc.slice(), fen: pos.fen() }); return;
      }
      let r = move(pos, toks[i], lastTo, checks[i]);
      if (o.stats && i >= 1 && !counted.has(i)) {                                        // how this book's letters behave: legal as written, or only as another piece (compile learns from it); not the first move, whose position is least sure
        counted.add(i); const ls = lead(toks[i]), st = o.stats[ls] = o.stats[ls] || { ok: 0, as: {} };
        if (r.m) st.ok++; else { const q = quick(pos, toks[i], {}); if (q) { if (q.sw[0] === null) st.ok++; else q.sw.forEach(w => { st.as[w.real] = (st.as[w.real] || 0) + 1 / q.sw.length; }); } }
      }
      if (!r.m && !(r.cands && r.cands.length) && o.alts && o.alts[i] && o.alts[i].length && !PH.includes(toks[i][0])) {   // the converter's other readings of this word: a legal one comes before any spelling repair (not for a figurine glyph: its letter choices are noise, the placeholder rules read it)
        const vs = [], add = (m, v) => { if (!vs.some(x => x.m === m)) vs.push({ m, alt: v }); };
        for (const v of o.alts[i]) {
          const vt = tokens(v.replace(/^((?:\d{1,3}\.{1,3})?)([kqrbn])(?=[a-h]?[1-8]?x?[a-h][1-8])/, (m, n, L) => n + L.toUpperCase()))[0]; if (!vt) continue;
          const rv = move(pos, vt, lastTo, checks[i]); if (rv.m) { add(rv.m, v); continue; }
          const q = quick(pos, vt, PH.includes(vt[0]) ? { any: true, letters: o.letters } : { letters: o.letters }); if (q && !q.lenient) q.moves.forEach(m => add(m, v));   // the book's letters, a glyph placeholder: as for the printed token; no edit-distance guessing
        }
        if (vs.length) r = vs.length === 1 ? { m: vs[0].m, guess: 'fixed', alt: vs[0].alt } : { cands: vs.map(x => x.m), guess: 'fixed', altOf: vs.map(x => x.alt) };
      }
      if (o.repair && !r.m && !(r.cands && r.cands.length) && !(SHORT && SHORT_RE.test(toks[i]))) {   // (a short capture that does not play is never an OCR-damaged square: "ab" is not "a6")
        const sus = o.suspect && o.suspect.length === toks.length && o.suspect[i], oo = sus ? Object.assign({}, o, { here: true }) : PH.includes(toks[i][0]) ? Object.assign({}, o, { any: true }) : o;
        let f = quick(pos, toks[i], oo); if (!f) f = repair(pos, toks[i], oo);
        if (f) r = f.moves.length === 1 ? { m: f.moves[0], guess: f.sw[0] && o.anyLetter ? 'letter' : 'fixed', sw: f.sw[0], lenient: f.lenient } : { cands: f.moves, guess: 'fixed', sws: f.sw, lenient: f.lenient };
      }
      const opts = r.m ? [r.m] : (r.cands || []);
      if (!opts.length || (!r.m && opts.length > 4)) { if (acc.length >= best.moves.length) { best.moves = acc.slice(); best.failed = { i, raw: toks[i], why: r.why || 'illegal' }; best.fen = pos.fen(); } return; }
      for (const m of opts) {
        const san = pos.san(m), uci = pos.uci(m), item = { san, uci, raw: toks[i] }, sw = r.sw || (r.sws && r.sws[opts.indexOf(m)]); if (r.guess) item.guess = r.guess; if (r.alt || r.altOf) item.alt = r.alt || r.altOf[opts.indexOf(m)]; if (sw) { item.rawLetter = sw.raw; item.letter = sw.real; } if (r.lenient) item.lenient = true; if (!r.m) item.guess = r.guess === 'fixed' ? 'fixed' : 'two readings';
        pos.make(m); acc.push(item); walk(i + 1, (m >> 6) & 63, acc); acc.pop(); pos.unmake();
      }
    };
    try { walk(0, lastUci && C.sqIndex ? C.sqIndex(lastUci.slice(2, 4)) : -1, []); } catch (e) { }   // a diagram read wrongly can hold an impossible position (a pawn on the last rank) that breaks the engine: whatever was read so far stands
    if (full.length && full[0].moves.some(m => m.alt)) {                              // a line read through an alternative, then a move two pieces could make: no second guess on top of the first, the line stops there (cut)
      const f = full[0]; let k = 0; while (k < f.moves.length && full.every(x => x.moves[k] && x.moves[k].uci === f.moves[k].uci) && !(f.moves[k].guess && !f.moves[k].alt && f.moves.slice(0, k).some(m => m.alt))) k++;
      if (k < f.moves.length && !f.moves[k].alt && f.moves.slice(0, k).some(m => m.alt)) { const p2 = new C.Pos().setFen(start); for (let j = 0; j < k; j++) p2.make(p2.fromUci(f.moves[j].uci)); return { moves: f.moves.slice(0, k), ok: k > 0, failed: null, fen: p2.fen(), cut: toks.length - k, unsure: true, alts: null }; }
    }
    if (full.length) { const f = full.find(x => !x.cut) || full[0]; return { moves: f.moves, ok: f.moves.length > 0, failed: null, fen: f.fen, cut: f.cut || 0, unsure: full.length > 1 || f.moves.some(x => x.guess === 'fixed' || x.guess === 'letter'), alts: full.length > 1 && !f.cut ? full.filter(x => !x.cut) : null }; }   // (the first reading is the one with the cheapest repairs: opts come in that order)
    return { moves: best.moves, ok: false, failed: best.failed, fen: best.fen || start };
  }
  /* ----- a move named in prose: reach(fen, tok) -> { from, to } (square names) when a piece of that type, either colour, could reach the target (blockers ignored), else null */
  const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
  const board = fen => { const b = []; for (const ch of fen.split(' ')[0]) { if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) b.push(''); else if (ch !== '/') b.push(ch); } return b; };
  const place = b => { let s = ''; for (let r = 0; r < 8; r++) { let e = 0; for (let f = 0; f < 8; f++) { const c = b[r * 8 + f]; if (!c) e++; else { if (e) s += e; e = 0; s += c; } } if (e) s += e; if (r < 7) s += '/'; } return s; };
  const want = (t, w) => {                                                                  // what a token asks for: { pc, tgts, vic, cap, df, dr, qual, promo } or { castle }
    if (/^O-O(-O)?$/.test(t)) return { castle: t.length > 3 ? 'q' : 'k' };
    const promo = (/(?:=|\()\s*([QRBN])\s*\)?$/.exec(t) || [])[1] || '', s = t.replace(/\(.*?\)/g, '').replace(/=[QRBN]$/, ''), a = /^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])$/.exec(s);
    if (a) return { pc: a[1] || 'P', tgts: [(8 - +a[5][1]) * 8 + a[5].charCodeAt(0) - 97], cap: !!a[4], df: a[2] ? a[2].charCodeAt(0) - 97 : null, dr: a[3] ? 8 - +a[3] : null, promo };
    const d = new RegExp('^' + SQB + '?([PNBRQK])([-x])(.+)$').exec(s); if (!d) return null;
    const pc = d[2], qual = pc !== 'P' && (d[1] === 'Q' || d[1] === 'K') ? (d[1] === 'Q' ? [0, 1, 2, 3] : [4, 5, 6, 7]) : qfiles(d[1]), tg = descSq(d[4], w ? 1 : -1), q = { pc, tgts: tg, cap: d[3] === 'x', qual, promo };
    if (tg.length) return q; if (!q.cap) return null;
    const v = new RegExp('^(?:' + SQB + '(P|N|B|R|Q)|(P|N|B|R|Q))$').exec(d[4]); if (!v) return null;
    q.vic = { pc: v[2] || v[3], files: (v[2] || v[3]) !== 'P' && (v[1] === 'Q' || v[1] === 'K') ? (v[1] === 'Q' ? [0, 1, 2, 3] : [4, 5, 6, 7]) : qfiles(v[1]) }; return q;
  };
  const reachOk = (pc, f, to, w, cap) => {
    const a = Math.abs((to & 7) - (f & 7)), r = Math.abs((to >> 3) - (f >> 3)), up = w ? (f >> 3) - (to >> 3) : (to >> 3) - (f >> 3), line = (a === 0) !== (r === 0), diag = a === r && a > 0;
    return pc === 'N' ? a * r === 2 : pc === 'B' ? diag : pc === 'R' ? line : pc === 'Q' ? diag || line : pc === 'K' ? Math.max(a, r) === 1 : cap ? a === 1 && up === 1 : a === 0 && (up === 1 || (up === 2 && (f >> 3) === (w ? 6 : 1)));
  };
  const pick = (b, w, q) => {                                                              // the nearest { from, to } a piece of the kind named could make on board b (blockers ignored), or null
    const me = w ? q.pc : q.pc.toLowerCase(), own = []; b.forEach((c, i) => { if (c === me) own.push(i); }); if (!own.length) return null;
    const tgts = q.vic ? b.map((c, i) => c && c === (w ? q.vic.pc.toLowerCase() : q.vic.pc) && (!q.vic.files || q.vic.files.includes(i & 7)) ? i : -1).filter(i => i >= 0) : q.tgts;
    let best = null;
    for (const f of own) for (const to of tgts) {
      const ok = reachOk(q.pc, f, to, w, q.cap || !!(q.pc === 'P' && b[to])), a = Math.abs((to & 7) - (f & 7)), up = w ? (f >> 3) - (to >> 3) : (to >> 3) - (f >> 3);
      if (!ok) continue;
      const sc = (q.df != null && (f & 7) !== q.df ? 50 : 0) + (q.dr != null && (f >> 3) !== q.dr ? 50 : 0) + (q.qual && !q.qual.includes(f & 7) ? 50 : 0) + Math.max(a, Math.abs((to >> 3) - (f >> 3)));
      if (!best || sc < best.sc) best = { from: f, to, sc };
    }
    return best;
  };
  function reach(fen, tok, side) {                                                         // side 'w' / 'b': only that colour's pieces
    const b = board(fen), s = side ? side !== 'b' : fen.split(' ')[1] !== 'b', t = tokens(tok)[0] || '';
    for (const w of side ? [s] : [s, !s]) { const q = t && want(t, w), mv = q && !q.castle && pick(b, w, q); if (mv) return { from: sqName(mv.from), to: sqName(mv.to) }; }
    return null;
  }
  const fits = (pos, tok) => {                                                              // could this one token be played here? a quick test before a full parse (a modern move: a legal move of that piece to that square)
    const a = ALG.exec(tok); if (a && a[6]) { const to = (8 - +a[6][1]) * 8 + a[6].charCodeAt(0) - 97, pc = PIECE[a[3] || 'P']; return pos.gen(false).some(m => ((m >> 6) & 63) === to && (!pc || Math.abs(pos.b[m & 63]) === pc)); }   // (no pc: a glyph letter, any piece)
    if (a) return true; const r = move(pos, tok, -1); return !!(r.m || (r.cands && r.cands.length));
  };
  /* A cheap, exact "no" for the first move of a line (fill() in book-compile.js asks it at every leaf of its search, and most leaves die right there).
     cantPlay(pos, prep(tokens), generic) is true only when one of the tokens, read one after the other from pos as parse() reads them, gives no move at all (move() would return { why } for it).
     A modern N / B / R / Q / pawn move: it finds the movers by looking back from the target square, tests each for legality, and builds the SAN the way Pos.san does (sanQ), so it answers as move() does.
     Any other token (a king move, castling, an old-style or damaged token, a glyph letter) is asked of move() itself on pos when generic (after a cheap test on the not-yet-legal move list for an old-style move), else it answers
     "maybe" (undefined / false) and the caller goes on as before. ready(pos) says whether pos is safe for it: one king each, the side not to move not in check
     (so no legal move ever takes a king), no pawn on a first or last rank (the engine's move list is not sound there). On such a position the position after make / unmake is what Pos.setFen(pos.fen()) would give, as far as legality goes (board, side, ep, king squares). */
  const NJ = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], DR = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
  function ready(pos) {
    const b = pos.b; let wk = 0, bk = 0;
    for (let i = 0; i < 64; i++) { const v = b[i]; if (v === 6) wk++; else if (v === -6) bk++; else if ((v === 1 || v === -1) && ((i >> 3) === 0 || (i >> 3) === 7)) return false; }
    return wk === 1 && bk === 1 && !pos.attacked(pos.ksq[pos.side > 0 ? 1 : 0], pos.side);
  }
  function prep(ctoks) {   // the tokens as parse reads them (BookNotation.tokens(text, true)), each once: { tok: without its +, check: had a +, f: for a modern N / B / R / Q / pawn move { L: its piece letter (P = pawn), t: target square, tn: its name, want: the text a SAN must equal }, else null }
    return ctoks.map(c => {
      const tok = c.replace(/[+#]/g, ''), check = c !== tok, s = tok.replace(/\(.*?\)/g, ''), a = ALG.exec(s), fc = ffr(s), L = a && a[6] && !(fc && s[0] === 'b') ? a[3] || 'P' : '';
      if (L.length !== 1 || !'NBRQP'.includes(L)) {
        let dq = null;                                                                  // an old-style (descriptive) move that names its target square: what move() will ask of the legal moves, to test on the move list that is not yet checked for legality
        if (!a && !(SHORT && SHORT_RE.test(s))) {
          const d = new RegExp('^' + SQB + '?([PNBRQK])([-x])(.+)$').exec(s);
          if (d) { const pc = PIECE[d[2]], cap = d[3] === 'x', tgt = d[4]; if (!(pc === 1 && !cap && d[1] && (tgt === d[1] + '1' || tgt === d[1] + '2'))) { const w = descSq(tgt, 1); if (w.length) dq = { pc, cap, w, b: descSq(tgt, -1) }; } }
        }
        return { tok, check, f: null, dq };
      }
      const t = (8 - +a[6][1]) * 8 + a[6].charCodeAt(0) - 97; return { tok, check, f: { L, t, tn: FILES_[t & 7] + (8 - (t >> 3)), want: fc || s.replace(/[+#!?]/g, '').replace(/0/g, 'O') } };
    });
  }
  function matchMove(pos, p0, generic) {   // the one move p0 (see prep) names on pos (as the number the engine's make takes), null when none, undefined when this function does not know
    const p = p0.f;
    if (!p) {                                                                           // any other token (a king move, descriptive, a damaged one): move() itself on pos, which is what parse's first step does on the position as a FEN. Only when generic: castles() in tryParse adds castling rights for a printed O-O, which pos does not have
      if (!generic) return;
      if (p0.dq) {   // move() keeps, of the legal moves, those of the piece, with the capture mark, to the squares named (its other filters only take away more): none even among the moves not yet checked for legality = no move
        const q = p0.dq, as = pos.side > 0 ? q.w : q.b, bd = pos.b; let any = false;
        for (const m of pos.gen(false)) { if (Math.abs(bd[m & 63]) !== q.pc) continue; const to = (m >> 6) & 63; if (as.includes(to) && (bd[to] !== 0 || (q.pc === 1 && (to & 7) !== (m & 7))) === q.cap) { any = true; break; } }
        if (!any) return null;
      }
      const r = move(pos, p0.tok, -1, p0.check); return r.m !== undefined ? r.m : r.cands && r.cands.length ? undefined : null;   // (lastTo only picks among several moves, it never makes a move out of none)
    }
    const L = p.L, t = p.t, tn = p.tn, want = p.want, b = pos.b, side = pos.side, cand = [];   // cand: [from, promotion piece, flag]
    if (L === 'P') {
      const dir = side > 0 ? -8 : 8, start = side > 0 ? 6 : 1, last = side > 0 ? 0 : 7, add = (f, fl) => { if ((t >> 3) === last) { for (const pr of [5, 2, 4, 3]) cand.push([f, pr, 0]); } else cand.push([f, 0, fl]); };
      if (!b[t]) {
        const f1 = t - dir; if (f1 >= 0 && f1 < 64 && b[f1] === side) add(f1, 0);
        const f2 = t - 2 * dir; if (f2 >= 0 && f2 < 64 && (f2 >> 3) === start && b[f2] === side && !b[f1]) cand.push([f2, 0, 4]);
      }
      for (const dc of [-1, 1]) { const c = (t & 7) - dc, f = t - dir - dc; if (c < 0 || c > 7 || f < 0 || f > 63 || b[f] !== side) continue; if (b[t] * side < 0) add(f, 0); else if (t === pos.ep) cand.push([f, 0, 1]); }
    } else {
      if (b[t] * side > 0) return null;                                                  // the target holds a piece of the mover's own: nothing can go there
      const pc = PIECE[L];
      if (pc === 2) { for (const [dr, dc] of NJ) { const r = (t >> 3) + dr, c = (t & 7) + dc; if (r >= 0 && r < 8 && c >= 0 && c < 8 && b[r * 8 + c] === side * 2) cand.push([r * 8 + c, 0, 0]); } }
      else for (let d = pc === 3 ? 4 : 0; d < (pc === 4 ? 4 : 8); d++) { let r = (t >> 3) + DR[d][0], c = (t & 7) + DR[d][1]; while (r >= 0 && r < 8 && c >= 0 && c < 8) { const v = b[r * 8 + c]; if (v) { if (v === side * pc) cand.push([r * 8 + c, 0, 0]); break; } r += DR[d][0]; c += DR[d][1]; } }
    }
    const ok = [];
    for (const c of cand) {                                                                // the legal ones (the same test as Pos.legal)
      pos.make(c[0] | t << 6 | c[1] << 12 | c[2] << 15); const bad = pos.attacked(pos.ksq[pos.side > 0 ? 1 : 0], pos.side); pos.unmake(); if (!bad) ok.push(c);
    }
    for (const c of ok) {
      const f = c[0], pr = c[1], fl = c[2]; let str;
      if (L === 'P') str = (b[t] || (fl & 1) ? FILES_[f & 7] + 'x' : '') + tn + (pr ? '=' + 'NBRQ'[pr - 2] : '');
      else {
        let d = ''; const o = ok.filter(x => x !== c);
        if (o.length) { if (!o.some(x => (x[0] & 7) === (f & 7))) d = FILES_[f & 7]; else if (!o.some(x => (x[0] >> 3) === (f >> 3))) d = String(8 - (f >> 3)); else d = FILES_[f & 7] + (8 - (f >> 3)); }
        str = L + d + (b[t] ? 'x' : '') + tn;
      }
      if (str === want) return f | t << 6 | pr << 12 | fl << 15;
    }
    return null;
  }
  function cantPlay(pos, preps, generic) {   // the prepared tokens, one after the other: true when one of them gives no move (those before it are played on pos, and taken back). generic: tokens outside the fast path are asked of move() (see matchMove)
    const len = pos.stack.length; let made = 0, no = false;
    try {
      for (let i = 0; i < preps.length; i++) { const m = matchMove(pos, preps[i], generic); if (m === undefined) break; if (m === null) { no = true; break; } pos.make(m); made++; }
    } catch (e) { no = false; }                                                          // (a position the engine chokes on: not known)
    while (pos.stack.length > len) pos.unmake();
    return no;
  }
  root.BookNotation = { parse, tokens, reach, fits, symbols, RULES, useDigits, useShortCaps, shifted, digitLetters, PH, prep, cantPlay, ready, wdist };
})(typeof window !== 'undefined' ? window : globalThis);
