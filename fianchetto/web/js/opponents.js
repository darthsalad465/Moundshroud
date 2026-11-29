// Opponent types (design: docs/bots/OPPONENTS.md): one table of who a bot is (its opening, where it slips, what it does to you, which lessons follow) and pure helpers. Sets window.Opponents. Self-check: node tools/opponents-test.js
//   TYPES / list() -> [type] (table order: Plain, Beginner, Improver, Intermediate, Advanced)       get(id) -> type | null
//   type = { id, label, band:[lo,hi], tags, weak, weakText, threat, threatText, hint, hit:[squares], book:{ w:[line], b:[line] }, knobs:{ phase:{op,mid,end}, slip:{...}, style?, bl? }, lessons:{ prep, beat, defend }, skills, lines:{ hi, win, lose }, trick?, struct? }
//     book line = { name, san:[...], w }: a full line from the start position; the type plays its own side's plies (book.w: White, book.b: Black) while the game follows it, and leaves the book as soon as you leave it. w = weight.
//     knobs.phase = slip rate per phase (1 = normal, 3 = often; op defaults to 0 = no slips in the opening, the engine reads op > 0 as "may slip there", so only opening-weak types set it); knobs.slip[kind] 0-3 (1 = normal): hang geo struct king backrank greed trade notrade attack queen copy clock; style 'aggressive'|'solid'; bl = chance multiplier of the human-like slips
//     knobs.sit { quiet ... } = slip rate by position type (Chess.situation); skill { time } = a Bot labs ratio; kingTo = no slip.king from that rating (BotMove.resolve); speed = the think-time speed (BotMove.waitFor; MyBots.newCfg); prep = follows the book table deeper (Chess.openMove).
//     Type fixes Nov 20 (method review item 4, Leif Q2: every bot of the type): gambit no greed, viper weak in quiet positions (was the whole middlegame), wall no struct, attacker kingTo 1200, hustler fast, timetrouble time skill 2 (a -300 time trait), prepmonster prep .5 (design number).
//     weak = where it slips: a phase ('op'|'mid'|'end'), a slip kind, a position type of knobs.sit ('quiet'), or 'random' (Plain only). hit = squares where its trap mates (matches game.matedOn in after()). trick = 'scholar' (Chess.trick, built in chess-engine.js)
//     texts may hold {name}: fill(text, name) puts the character's name in (preGame and after do it); {open} in a hint is the type's main opening
//     ref = { kind, id, label, course? }: kind 'course' (chess-courses.js lesson id), 'opening' / 'endgame' (chess-study-data.js id), 'start' (Start here lesson id), 'tool' (ModeTools id), 'bs' (Board Sense game id)
//     struct = the type's favourite pawn structure (a window.Structures id, structures.js): its book lines lead there where they can (tools/opponents-test.js lists the exceptions) and shapeOf makes the engine lean to its pawn squares. Beginner and tactics types have none.
//   shapeOf(type) -> { w: [squares], b: [squares], level: 1 } | null   the engine's `shape` knob for the type's struct (Structures.shape: pattern.a on the owner's colour, pattern.b on the other), level 1 = a lean, not a script. null without a struct or without structures.js. Looked up when asked (structures.js loads after this file). Call sites pass it in the extras of Chess.typeStyle: chess-play.js engineMove, chess-online.js oppTurn.
//   likes(type) -> { id, name, text: 'Likes the London / Colle triangle structure.', ref: course lesson ps-<id> } | null   (the card line on the Play bots screen; the lesson is only reachable inside the folded Scouting report)
//   practiceBot(structId, rating, bots) -> the Play bots character (ChessBots.R) for a practice game from a course position: one whose type likes the structure and sits within 300 of the rating, else the nearest to the rating; never the 3200 Stockfish; null for no bots (chess-play.js reads ChessUI.pendingPlay = { fen, side, struct?, bot? } and uses it)
//   forRating(r) -> types whose band holds r (ends included)      forMode(modeId, n = 8) -> n types for a mode's cast, spread over the ladder, the same every time for the same modeId (never Plain)
//   preGame(type, botSide?, name?) -> { hint, prep: [ref] }        botSide 'w'|'b' picks which opening {open} names
//   after(type, game) -> { report, reveal, lessons: [ref, max 2] } game = { result:'win'|'draw'|'loss', plies, endPhase:'op'|'mid'|'end', matedOn?:'f7' (square of the mating move), lostMaterialPly?, firstGame, name? }
//       report = the weak spot text (stays on the card); reveal = true on the first game (show it as news). Lost to its trap -> its defend lesson first; won or reached its weak phase -> its beat lesson; nothing clear -> beat, else prep.
//   phaseOf(x) -> 'op'|'mid'|'end'    x = a FEN, a number of rooks/minors/queens on the board (both sides), or { fen | pieces | material, ply? } (material = both sides' non-pawn value, 62 at the start)
//   weakPhase(type) -> 'op'|'mid'|'end'|null (the phase with a slip rate of 1.5 or more)
//   open(ref, ctx?) -> true if something opened. ctx = { show(tab), toast(text), host, done }. Never throws.
//       course: ChessUI.pendingCourse then the Courses tab (opens that lesson). start: with ctx.host the lesson is drawn there (StartLessons.open), else a toast.
//       opening / endgame: ChessUI.pendingOpening / pendingEndgame (the id) then the Openings / Endgames tab (play-chess-study.js opens that exact one); an id the study data does not have = the tab and a toast naming it.
//       tool: ModeTools.open(id). bs: BoardSense.open(id) then the Games tab (starts that game).
//   seen(key) -> true if the player has met this opponent (store 'opp-seen' = { key: time }; key 'bot:<elo>' for a Play bots character, which also counts a finished game vs that elo in the saved list 'chgames'). markSeen(key) -> true if saved. Neither throws; no store = false.
//   Scouting report (after a bot game; the lessons live on the bot's card, the end screen only says "updated" on the first game):
//   facts(moves, human, startFen?) -> { plies, endPhase, mid (FEN after 24 plies), matedOn?, lostMaterialPly? } from a finished game (uci list, human 1|-1); {} if it cannot replay. Needs window.Chess.
//   report(type, game, seen) -> { title, name, result, weak, reveal, lessons: [ref max 2], hint ('to ...', '' after a win), structure: { name, ref } | null, likes: { name, ref } | null (the type's favourite structure when the game's structure is another one or none) } | null (no type). game as for after() plus mid; seen = met before this game (read seen(key) BEFORE the game is saved to chgames). structure only when window.Structures.detect names one for game.mid.
//   saveReport(key, report) -> true | false   lastReport(key) -> { t, name, result, weak, hint, lessons, structure, likes } | null   (store 'opp-last', newest per key, 80 keys; key as for seen: 'bot:<elo>')
//   reportHtml(key, { open? }) -> html of the folded "Scouting report" for the card ('' if none): last result, rematch hint, the game's structure, the favourite structure, lesson buttons (no weak spot line: the card shows it) [data-sck=key][data-sc=index]; [data-sch] = host for a Start here lesson.   openRef(key, index, ctx) -> open() of that button's lesson (ctx as for open)
//   Hidden bot info (Leif, Nov 10): one record per bot (store 'opp-rec' = { key: { n, won, result, name, seen: { plays, trick, weak, likes }, structure, hint, lessons, t } }; numbers in Opponents.config.rec). Every screen asks here, none has its own rule:
//   keyOf(bot) -> 'bot:<k or elo>' (ChessBots character, also as { cast }) | 'roster:<id>' (roster bot without an old key) | null (a bot the user built, a learning bot: never hidden)
//   record(key, { result, name?, saw? }) -> the record | null   merges what a game showed (saw = report().saw); saveReport calls it, so call it yourself only for a game with no report (a bot with no type)
//   level(key) -> 0 never played (name, picture, rating and HIDDEN = 'Play once to learn more') | 1 played (bio + what was seen) | 2 beaten (all); a My bot's 'mine:<id>' is always 2 and never 'beaten'     can(key, 'bio'|'report'|'plays'|'likes'|'weak'|'trick'|'beaten') -> bool
//   bio(key, text) -> the text or HIDDEN     beatenHtml(key) -> ' <span>✓ Beaten</span>' | ''     reportHtml / openRef follow the level: none, partial (only seen things, adds up over games), full
//   Openings memory (Nov 15; Settings > Bots "Bots remember your openings", BotMove.on('memory')): facts().open = { u: the first plies (UCI), side: the bot's colour, name: ChessAna.opening } goes into the record as mem = { side, u, res: the BOT's result } after a decisive game,
//     and beat = the opening's name after you win. memOf(key) -> mem | null (Chess.openMove reads it); memLine(key) -> 'Remembers the Sicilian Defence you beat it with.' | '' (bio() adds it); keyFor(char) -> the record key of a game character (a roster bot's spec char under its roster key).
//   First use migrates once (store 'opp-rec-v'): a bot met before (opp-seen, opp-last, a finished game in chgames or the Profile log) = played and keeps what its card showed; a win in the Profile log against that bot = beaten (a saved game with no log row, or one whose rating scale is unknown, = played only).
(function (root) {
  const ref = (kind, id, label) => ({ kind, id, label });
  const C = (id, label) => ref('course', id, label), O = (id, label) => ref('opening', id, label), E = (id, label) => ref('endgame', id, label);
  const S = (id, label) => ref('start', id, label), K = (id, label) => ref('tool', id, label), B = (id, label) => ref('bs', id, label);
  const ln = (name, san, w, x) => Object.assign({ name, san: san.split(' '), w: w || 1 }, x);   // x: { sac: true } = the engine plays it even though a quick check says it loses material
  const P = (op, mid, end) => ({ op, mid, end });
  const B1 = [50, 400], B2 = [400, 950], B3 = [950, 1625], B4 = [1625, 2975];   // chess.com rapid scale (Nov 9 scale-down; was 150-600 / 600-1200 / 1200-1800 / 1800-3000)
  const ty = (id, label, band, o) => Object.assign({ id, label, band, tags: [], hit: [] }, o, {
    book: Object.assign({ w: [], b: [] }, o.book), knobs: Object.assign({ phase: P(0, 1, 1), slip: {} }, o.knobs),
    lessons: Object.assign({ prep: [], beat: [], defend: [] }, o.lessons), skills: o.skills || []
  });

  const TYPES = [
    /* ---------- Plain + Beginner (50-400) ---------- */
    ty('plain', 'Plain', B1, { tags: ['plain'], weak: 'random', weakText: '{name} makes random slips, nothing special.', threat: 'none', threatText: 'Nothing special. Just play good chess.', hint: '{name} plays anything.',
      skills: ['evaluation'], lines: { hi: 'Good luck.', win: 'Good game.', lose: 'Well played.' } }),
    ty('scholar', 'One-trick fox', [100, 325], { trick: 'scholar', tags: ['opening', 'trap'], hit: ['f7', 'f2'], weak: 'op', weakText: '{name} only knows one trick. Once you stop it, {name} plays plainly.',
      threat: 'trap', threatText: 'Queen and bishop go for f7 (or f2) to mate in four moves.', hint: '{name} knows one trick with the queen. Learn to stop it first?',
      book: { w: [ln("Scholar's Mate", 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', 3), ln("Scholar's Mate (queen first)", 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#')], b: [ln("Scholar's Mate (Black)", 'e4 e5 Nc3 Bc5 a3 Qh4 h3 Qxf2#')] },
      knobs: { phase: P(1.5, 1, 1) }, lessons: { prep: [S('scholar', "Start here: Scholar's Mate"), C('scholars', "Fool's mate and Scholar's mate")], beat: [C('develop', 'Development and tempo')], defend: [S('scholar', "Start here: Scholar's Mate"), C('scholars', "Fool's mate and Scholar's mate")] },
      skills: ['defence', 'openings'], lines: { hi: 'I know a secret move!', win: 'My trick worked!', lose: 'Next time I will find a new trick.' } }),
    ty('earlyqueen', 'Early queen', B1, { tags: ['opening', 'queen'], hit: ['f7', 'f2'], weak: 'queen', weakText: '{name} brings the queen out at once and loses time when you chase it.',
      threat: 'queen', threatText: 'The queen comes out early and lines up with a bishop on f7.', hint: '{name} brings the queen out very early. Learn to develop with tempo first?',
      book: { w: [ln('Early queen (Qh5)', 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7', 2), ln('Early queen (Qf3)', 'e4 e5 Qf3 Nc6 Bc4 Nf6 Ne2 Bc5 O-O O-O')], b: [ln('Early queen (Black)', 'e4 e5 Nf3 Nc6 Bc4 Qf6 O-O Bc5 d3 Nge7')] },
      knobs: { phase: P(1.5, 1, 1), slip: { queen: 3, hang: 1.5 }, bl: 1.2 }, lessons: { prep: [C('develop', 'Development and tempo'), C('opening', 'Your first opening principles')], beat: [C('develop', 'Development and tempo')], defend: [S('scholar', "Start here: Scholar's Mate"), C('scholars', "Fool's mate and Scholar's mate")] },
      skills: ['openings', 'defence'], lines: { hi: 'Queen first, always!', win: 'The queen does it again.', lose: 'My poor queen...' } }),
    ty('dropper', 'Piece dropper', B1, { tags: ['tactics'], weak: 'hang', weakText: '{name} leaves pieces hanging. Look for a free piece every move.', threat: 'none', threatText: 'No plan, just lucky moments.', hint: '{name} plays anything. Warm up on free pieces first?',
      knobs: { slip: { hang: 3 }, bl: 1.4 }, lessons: { prep: [C('hanging', 'Free pieces: spot what is undefended'), C('values', 'What the pieces are worth')], beat: [C('hanging', 'Free pieces: spot what is undefended'), C('blunders', 'Avoiding blunders')] },
      skills: ['tactics', 'vision'], lines: { hi: 'Let us play!', win: 'I got lucky.', lose: 'Oops, where did my piece go?' } }),
    ty('grabber', 'Pawn grabber', B1, { tags: ['opening', 'pawns'], weak: 'greed', weakText: '{name} takes every pawn and forgets to develop. Develop fast and punish it.', threat: 'pawns', threatText: 'Takes your pawns, then hopes you run out of ideas.',
      hint: '{name} loves to take pawns. Learn to develop first?',
      book: { w: [ln('Scandinavian (grab)', 'e4 d5 exd5 Nf6 c4 c6 dxc6 Nxc6 d4 e5')], b: [ln("King's Gambit accepted", 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6', 2), ln("Queen's Gambit accepted", 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5')] },
      knobs: { phase: P(1.5, 1, 1), slip: { greed: 3 } }, lessons: { prep: [C('develop', 'Development and tempo')], beat: [C('traps', 'Opening traps to know (and avoid)'), O('kg', "King's Gambit")], defend: [C('develop', 'Development and tempo')] },
      skills: ['openings', 'evaluation'], lines: { hi: 'Is that pawn free?', win: 'Pawns win games.', lose: 'I was too busy eating pawns.' } }),
    ty('kingwalker', 'King walker', B1, { tags: ['king'], weak: 'king', weakText: '{name} never castles and leaves the king in the middle. Open the centre and attack it.', threat: 'none', threatText: 'Calm moves, but the king stays out.',
      hint: '{name} plays calm moves. Brush up on castling first?',
      book: { w: [ln('Quiet Italian', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 Nc3 d6')], b: [ln('Quiet Italian (Black)', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6')] },
      knobs: { phase: P(1, 1, 1), slip: { king: 3 } }, lessons: { prep: [C('castle', 'Castle early, castle correctly')], beat: [C('kingsafety', 'King safety and attacking the castled king'), C('castle', 'Castle early, castle correctly')] },
      skills: ['tactics', 'evaluation'], lines: { hi: 'My king is fine here.', win: 'See? No need to castle.', lose: 'I should have castled.' } }),
    ty('copycat', 'Copycat', B1, { tags: ['opening'], weak: 'copy', weakText: '{name} copies your moves. Break the symmetry and it gets lost.', threat: 'copy', threatText: 'Mirrors your moves, so you cannot gain an edge by waiting.',
      hint: '{name} likes to copy. Learn to fight for the centre first?',
      book: { w: [ln('Four Knights (mirror)', 'e4 e5 Nf3 Nf6 Nc3 Nc6 Bb5 Bb4 O-O O-O')], b: [ln('Four Knights (mirror, Black)', 'e4 e5 Nf3 Nf6 Nc3 Nc6 Bb5 Bb4 O-O O-O')] },
      knobs: { slip: { copy: 3 } }, lessons: { prep: [C('center', 'Controlling the centre')], beat: [C('breaks', 'Pawn breaks and the centre'), C('center', 'Controlling the centre')] },
      skills: ['evaluation', 'openings'], lines: { hi: 'I like your moves.', win: 'I did what you did, and won.', lose: 'You changed the game!' } }),
    ty('foolsmate', "Fool's mate fan", [50, 325], { tags: ['opening', 'trap', 'king'], hit: ['h4'], weak: 'king', weakText: '{name} moves the f and g pawns early. A quick queen can mate it.',
      threat: 'trap', threatText: "If you play f3 and g4, the black queen mates you on h4 (Fool's mate).", hint: '{name} plays odd f and g pawn moves. Learn the Fool\'s mate first?',
      book: { w: [ln("Fool's mate set-up", 'f3 e5 Kf2 d5 e4 dxe4 fxe4 Qh4+')], b: [ln("Fool's mate (Black)", 'e4 f6 d4 g5 Qh5#'), ln("Fool's mate trap", 'f3 e5 g4 Qh4#', 2)] },
      knobs: { phase: P(2, 1, 1), slip: { king: 2 }, bl: 1.2 }, lessons: { prep: [C('scholars', "Fool's mate and Scholar's mate")], beat: [C('scholars', "Fool's mate and Scholar's mate")], defend: [C('scholars', "Fool's mate and Scholar's mate")] },
      skills: ['defence', 'openings'], lines: { hi: 'Pawns forward!', win: 'Mate in two!', lose: 'My king had no pawns left.' } }),
    ty('backrankblind', 'Back-rank blind', B1, { tags: ['king', 'tactics'], weak: 'backrank', weakText: '{name} never makes room for its king. Look for back-rank mates.', threat: 'none', threatText: 'Nothing special, but your own back rank still needs care.',
      hint: '{name} plays anything. Brush up on back-rank mates first?',
      knobs: { slip: { backrank: 3 } }, lessons: { prep: [C('backrank', 'Back-rank tactics')], beat: [C('backrankm', 'Back-rank mate'), C('backrank', 'Back-rank tactics')] },
      skills: ['tactics', 'vision'], lines: { hi: 'My rooks are happy at home.', win: 'Solid and safe.', lose: 'Where was my king supposed to go?' } }),
    ty('forkmagnet', 'Fork magnet', B1, { tags: ['tactics'], weak: 'geo', weakText: '{name} walks into forks and skewers. Check every knight jump.', threat: 'none', threatText: 'Plays knights with joy, and sometimes forks you first.',
      hint: '{name} loves knights. Brush up on forks first?',
      book: { w: [ln('Scotch Four Knights', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6')], b: [ln('Four Knights', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6')] },
      knobs: { slip: { geo: 3 } }, lessons: { prep: [C('fork', 'The fork')], beat: [C('fork', 'The fork'), B('lines', 'Lines of Force')] },
      skills: ['tactics', 'vision'], lines: { hi: 'Knights are the best!', win: 'Hop, hop, fork!', lose: 'I did not see that fork.' } }),

    /* ---------- Improver (600-1200) ---------- */
    ty('friedliver', 'Fried Liver fan', B2, { tags: ['opening', 'trap'], hit: ['f7'], weak: 'attack', weakText: '{name} sends the knights too far. Defend f7, then take over.', threat: 'trap', threatText: 'Ng5 and Nxf7 against your king in the Italian.',
      hint: '{name} goes for the {open}. Learn how to meet it first?',
      book: { w: [ln('Fried Liver attack', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7', 3, { sac: true }), ln('Italian Game', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+')], b: [ln('Two Knights Defence', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6')] },
      knobs: { phase: P(.5, 1.5, 1), slip: { attack: 2 }, style: 'aggressive' }, lessons: { prep: [O('italian', 'Italian Game'), C('traps', 'Opening traps to know (and avoid)')], beat: [C('develop', 'Development and tempo')], defend: [O('italian', 'Italian Game'), C('traps', 'Opening traps to know (and avoid)')] },
      skills: ['openings', 'defence'], lines: { hi: 'Knight to g5!', win: 'The Fried Liver is served.', lose: 'The liver was overcooked.' } }),
    ty('legaltrap', "Legal's trap setter", B2, { tags: ['opening', 'trap'], hit: ['d5'], weak: 'mid', weakText: "{name} counts on the trap. When you don't fall for it, {name} has no plan.", threat: 'trap', threatText: "A free queen that is bait for Legal's mate.",
      hint: "{name} likes to set Legal's trap. Learn it first, so you know the bait?",
      book: { w: [ln("Legal's mate", 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#', 3)], b: [ln('Quiet Italian (Black)', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4')] },
      knobs: { phase: P(0, 2, 1), slip: { greed: 1.5 } }, lessons: { prep: [C('legal', "Légal's mate"), C('traps', 'Opening traps to know (and avoid)')], beat: [C('traps', 'Opening traps to know (and avoid)')], defend: [C('legal', "Légal's mate")] },
      skills: ['openings', 'defence'], lines: { hi: 'Want a free queen?', win: 'You took the bait!', lose: 'You did not take the bait.' } }),
    ty('london', 'London robot', B2, { tags: ['opening', 'solid'], struct: 'londontri', weak: 'mid', weakText: '{name} plays the same set-up every time and has no plan after it.', threat: 'none', threatText: 'A solid wall that is hard to crack quickly.',
      hint: '{name} always plays the {open}. Learn it first?',
      book: { w: [ln('London', 'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O', 3), ln('London (triangle)', 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6', 2), ln('London (vs King\'s Indian)', 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O h3 d6', 2)], b: [ln('Reverse London', 'd4 d5 Nf3 Nf6 e3 Bf5 Bd3 Bxd3 Qxd3 e6')] },
      knobs: { phase: P(0, 2, 1), style: 'solid' }, lessons: { prep: [O('london', 'London System'), C('plans', 'How to make a plan')], beat: [C('breaks', 'Pawn breaks and the centre'), C('center', 'Controlling the centre')] },
      skills: ['openings', 'evaluation'], lines: { hi: 'Bf4, as always.', win: 'The London never fails.', lose: 'I had no plan B.' } }),
    ty('pinlover', 'Pin lover', B2, { tags: ['tactics'], weak: 'geo', weakText: '{name} loves pins but falls for tricks that break them.', threat: 'pins', threatText: 'Bg5 and Bb4 pin your knights to your queen or king.',
      hint: '{name} pins your pieces a lot. Learn how pins work first?',
      book: { w: [ln('Trompowsky', 'd4 Nf6 Bg5 Ne4 Bf4 d5 e3 c5 c3 Nc6', 2), ln('Pin on f6', 'd4 d5 Nf3 Nf6 Bg5 Nbd7 e3 e6 Nbd2 Be7')], b: [ln('Nimzo-Indian', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5')] },
      knobs: { slip: { geo: 2 }, phase: P(0, 1.5, 1) }, lessons: { prep: [C('pin', 'The pin')], beat: [C('discovered', 'Discovered attacks and checks'), C('pin', 'The pin')], defend: [C('pin', 'The pin')] },
      skills: ['tactics', 'vision'], lines: { hi: 'Is that piece pinned?', win: 'Pinned and gone.', lose: 'You broke my pin.' } }),
    ty('endgameslipper', 'Endgame slipper', B2, { tags: ['endgame', 'solid'], struct: 'londontri', weak: 'end', weakText: '{name} stays equal, then slips in endgames.', threat: 'none', threatText: 'Solid and calm, so you must find the edge yourself.',
      hint: '{name} always plays the {open}. Learn it first?',
      book: { w: [ln('London', 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6', 3)], b: [ln("Queen's Gambit Declined", 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6', 2)] },
      knobs: { phase: P(0, .5, 3), style: 'solid' }, lessons: { prep: [O('london', 'London System')], beat: [C('eg-kp1', 'King and pawn vs king: key squares'), C('eg-square', 'The rule of the square'), C('eg-rook', 'Rook endings: general rules'), E('kpk', 'King and pawn vs king')] },
      skills: ['conversion', 'evaluation'], lines: { hi: 'A calm game, please.', win: 'I held on to the end.', lose: 'I knew the ending would hurt.' } }),
    ty('trader', 'The trader', B2, { tags: ['endgame'], struct: 'exfrench', weak: 'trade', weakText: '{name} trades everything, even when it hurts, and is weak in king and pawn endings.', threat: 'trade', threatText: 'Swaps pieces until the game is a draw.',
      hint: '{name} trades pieces all the time. Learn when to trade first?',
      book: { w: [ln('Exchange Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 d4 exd4 Qxd4 Qxd4')], b: [ln('Exchange French', 'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6')] },
      knobs: { phase: P(0, 1, 2), slip: { trade: 3 } }, lessons: { prep: [C('trades', 'When to trade pieces')], beat: [C('eg-kp1', 'King and pawn vs king: key squares'), C('eg-square', 'The rule of the square'), E('kpk', 'King and pawn vs king')] },
      skills: ['conversion', 'evaluation'], lines: { hi: 'Shall we swap?', win: 'All trades, no risk.', lose: 'There was nothing left to trade.' } }),
    ty('attacker', 'The attacker', B2, { tags: ['king', 'sharp'], struct: 'dragon', weak: 'end', weakText: '{name} attacks too early and has bad endings.', threat: 'kingattack', threatText: 'Pawn storms and sacrifices against your king.',
      hint: '{name} attacks your king with pawns. Learn king safety first?',
      book: { w: [ln('English Attack', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5')], b: [ln('Dragon', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7')] },
      knobs: { phase: P(0, 1, 2), slip: { attack: 3, king: 1.5 }, kingTo: 1200, style: 'aggressive' }, lessons: { prep: [C('kingsafety', 'King safety and attacking the castled king')], beat: [C('trades', 'When to trade pieces'), C('eg-intro', 'Why endgames matter')], defend: [C('kingsafety', 'King safety and attacking the castled king'), C('prophylaxis', 'Prophylaxis and restricting your opponent')] },
      skills: ['defence', 'conversion'], lines: { hi: 'Pawns, go!', win: 'Your king never had a chance.', lose: 'The attack ran out of steam.' } }),
    ty('timetrouble', 'Time trouble Tom', B2, { tags: ['clock'], weak: 'clock', weakText: '{name} thinks too long, then rushes and blunders. Keep the game going.', threat: 'clock', threatText: 'Plays slowly and wants you to rush too.',
      hint: '{name} thinks for a long time. Watch your own clock too.',
      book: { w: [ln('Quiet Italian', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O')], b: [ln('Quiet Italian (Black)', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O')] },
      knobs: { slip: { clock: 3 }, skill: { time: 2 } }, lessons: { prep: [C('think', 'How to think during a game')], beat: [K('bots', 'Play a game with a clock')] },
      skills: ['clock', 'candidates'], lines: { hi: 'Let me think...', win: 'I found it just in time.', lose: 'My flag fell!' } }),
    ty('scandikid', 'Scandi kid', B2, { tags: ['opening'], weak: 'queen', weakText: '{name} brings the queen out early. Gain time by hitting it.', threat: 'none', threatText: 'An early d5 and an active queen.',
      hint: '{name} answers 1.e4 with ...d5. Learn the Scandinavian first?',
      book: { b: [ln('Scandinavian', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6', 3), ln('Scandinavian (Nf6)', 'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 c4 Nb6')] },
      knobs: { phase: P(1.5, 1, 1), slip: { queen: 2 } }, lessons: { prep: [O('scand', 'Scandinavian Defence')], beat: [C('develop', 'Development and tempo'), C('center', 'Controlling the centre')] },
      skills: ['openings'], lines: { hi: 'd5 right away!', win: 'My queen was ready.', lose: 'My queen was chased around.' } }),
    ty('gambit', 'Gambit Gary', B2, { tags: ['opening', 'sharp'], weak: 'attack', weakText: '{name} gives pawns away for the attack and can lose too much.', threat: 'pawns', threatText: 'Gives you a pawn and takes your time and your king.',
      hint: '{name} gives pawns away on purpose. Learn the {open} first?',
      book: { w: [ln("King's Gambit", 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6', 3), ln('Danish Gambit', 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5')], b: [ln('Albin Counter-Gambit', 'd4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Be6')] },
      knobs: { phase: P(1, 1, 1), slip: { attack: 1.5 }, style: 'aggressive' }, lessons: { prep: [O('kg', "King's Gambit"), C('develop', 'Development and tempo')], beat: [C('develop', 'Development and tempo')], defend: [O('kg', "King's Gambit"), C('traps', 'Opening traps to know (and avoid)')] },
      skills: ['openings', 'defence'], lines: { hi: 'A pawn for you!', win: 'The gambit paid off.', lose: 'That pawn cost too much.' } }),
    ty('hopechess', 'Hope-chess', B2, { tags: ['tactics'], weak: 'attack', weakText: '{name} makes a cheap threat every move, and most of them are empty.', threat: 'bluff', threatText: 'A threat every move to make you slip.',
      hint: '{name} makes a threat every move. Brush up on checks and threats first?',
      book: { w: [ln('Bishop\'s Opening', 'e4 e5 Bc4 Nf6 Qe2 Nc6 f4 exf4 Nf3 Bc5')], b: [ln('Blackburne-Shilling Gambit', 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+')] },
      knobs: { slip: { attack: 2, hang: 1.5 }, bl: 1.3 }, lessons: { prep: [C('checks', 'Checks, captures, threats')], beat: [C('candidates', 'Candidate moves'), C('blunders', 'Avoiding blunders')], defend: [C('checks', 'Checks, captures, threats')] },
      skills: ['candidates', 'defence'], lines: { hi: 'I threaten something!', win: 'My threat was real, this time.', lose: 'That threat was empty.' } }),
    ty('wall', 'The wall', B2, { tags: ['structure', 'solid'], struct: 'french', weak: 'mid', weakText: '{name} plays passively and has no space.', threat: 'none', threatText: 'A very closed position that is hard to break.',
      hint: '{name} plays the {open}. Learn it first?',
      book: { w: [ln('Colle System', 'd4 d5 e3 Nf6 Bd3 e6 Nf3 Bd6 O-O O-O')], b: [ln('French', 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7', 2), ln('Caro-Kann', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6')] },
      knobs: { phase: P(0, 1.5, 1), style: 'solid' }, lessons: { prep: [O('french', 'French Defence'), O('caro', 'Caro-Kann Defence')], beat: [C('breaks', 'Pawn breaks and the centre'), C('structure', 'Pawn structure basics'), C('plans', 'How to make a plan')] },
      skills: ['structure', 'evaluation'], lines: { hi: 'You shall not pass.', win: 'The wall held.', lose: 'The wall fell.' } }),

    /* ---------- Intermediate (1200-1800) ---------- */
    ty('structureblind', 'Structure blind', B3, { tags: ['structure'], weak: 'struct', weakText: '{name} is sharp in tactics but ignores pawn structure. Aim at weak pawns and outposts.', threat: 'none', threatText: 'Tactically fine, so do not give it a tactic.',
      hint: '{name} plays sound chess. Brush up on pawn structure first?',
      book: { w: [ln('Scotch Game', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7')], b: [ln('Taimanov Sicilian', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7')] },
      knobs: { phase: P(0, 1.5, 1), slip: { struct: 3 } }, lessons: { prep: [C('structure', 'Pawn structure basics')], beat: [C('outpost', 'Outposts and weak squares'), C('bishops', 'Good and bad bishops, the bishop pair'), B('structure', 'Structure Scan')] },
      skills: ['structure', 'evaluation'], lines: { hi: 'Pawns are just pawns.', win: 'Tactics beat structure.', lose: 'Those weak pawns hurt.' } }),
    ty('viper', 'The viper', B3, { tags: ['sharp'], struct: 'boleslavsky', weak: 'quiet', weakText: '{name} loves sharp play and is weak in quiet positions.', threat: 'kingattack', threatText: 'Sharp counter-attacks if the game opens.',
      hint: '{name} plays the {open}. Learn it first?',
      book: { w: [ln('Najdorf (as White)', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6')], b: [ln('Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5', 3)] },
      knobs: { phase: P(0, 1, 1.5), sit: { quiet: 2 }, style: 'aggressive' }, lessons: { prep: [O('najdorf', 'Najdorf Sicilian')], beat: [C('prophylaxis', 'Prophylaxis and restricting your opponent'), C('plans', 'How to make a plan')], defend: [C('calc', 'Calculating variations')] },
      skills: ['calculation', 'evaluation'], lines: { hi: 'Let us make it sharp.', win: 'Poison in every line.', lose: 'It got too quiet for me.' } }),
    ty('grinder', 'The grinder', B3, { tags: ['endgame', 'grind'], struct: 'catalan', weak: 'geo', weakText: '{name} wins small edges and plays long. It slips when the game gets sharp.', threat: 'grind', threatText: 'A small edge, then hours of pressure. You must hold.',
      hint: '{name} plays for small edges and long games. Brush up on rook endings first?',
      book: { w: [ln('English Four Knights', 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5')], b: [ln('Catalan', 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O')] },
      knobs: { phase: P(0, .7, .5), slip: { geo: 1.5 }, style: 'solid' }, lessons: { prep: [C('eg-rook', 'Rook endings: general rules')], beat: [K('smart', 'Smart puzzles')], defend: [C('eg-rook', 'Rook endings: general rules'), C('eg-zug', 'Zugzwang and triangulation')] },
      skills: ['conversion', 'defence'], lines: { hi: 'We have all day.', win: 'Slowly, but surely.', lose: 'You were too sharp for me.' } }),
    ty('cantconvert', "Can't-convert", B3, { tags: ['endgame'], weak: 'end', weakText: '{name} wins positions, then lets them go. Never resign: look for stalemate and a fortress.', threat: 'none', threatText: 'Gets a big edge, but may not finish it.',
      hint: 'Brush up on stalemate before you play {name}?',
      book: { w: [ln('Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5')], b: [ln('Semi-Slav', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7')] },
      knobs: { phase: P(0, .8, 2.5) }, lessons: { prep: [S('stalemate', 'Start here: Stalemate')], beat: [S('stalemate', 'Start here: Stalemate'), C('eg-zug', 'Zugzwang and triangulation'), E('lucena', 'Lucena position')] },
      skills: ['conversion'], lines: { hi: 'Winning is easy.', win: 'Finally, the win.', lose: 'I had it, and lost it.' } }),
    ty('bishoppair', 'Bishop-pair snob', B3, { tags: ['structure'], weak: 'struct', weakText: '{name} trades knights for bishops but does not know what to do with them.', threat: 'none', threatText: 'Two bishops that sweep an open board.',
      hint: '{name} loves bishops. Learn about the bishop pair first?',
      book: { w: [ln('Scotch Classical', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7')], b: [ln('Nimzo-Indian', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5')] },
      knobs: { phase: P(0, 1.3, 1), slip: { struct: 2 } }, lessons: { prep: [C('bishops', 'Good and bad bishops, the bishop pair')], beat: [C('bishops', 'Good and bad bishops, the bishop pair'), C('outpost', 'Outposts and weak squares')] },
      skills: ['structure', 'evaluation'], lines: { hi: 'I like bishops.', win: 'The pair did it.', lose: 'My bishops had no room.' } }),
    ty('kidstormer', 'KID stormer', B3, { tags: ['king', 'sharp'], struct: 'kid', weak: 'king', weakText: '{name} storms your king and leaves its own king open for a counter-punch.', threat: 'kingattack', threatText: 'Pawns march against your king while you play on the other wing.',
      hint: '{name} plays the {open} and storms with pawns. Learn it first?',
      book: { w: [ln("King's Indian (Samisch)", 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5')], b: [ln("King's Indian", 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5', 3)] },
      knobs: { phase: P(0, 1.2, 2), slip: { attack: 2, king: 1.5 }, style: 'aggressive' }, lessons: { prep: [O('kid', "King's Indian Defence")], beat: [C('breaks', 'Pawn breaks and the centre'), C('center', 'Controlling the centre')], defend: [C('kingsafety', 'King safety and attacking the castled king'), O('kid', "King's Indian Defence")] },
      skills: ['defence', 'structure'], lines: { hi: 'g5, h5, and on we go.', win: 'The storm broke through.', lose: 'The storm hit my own king.' } }),
    ty('overpresser', 'Overpresser', B3, { tags: ['tactics', 'sharp'], weak: 'attack', weakText: '{name} sacrifices pieces that are not really sound. Take the piece, then defend.', threat: 'sacrifice', threatText: 'Gives up a piece for an attack that may be real.',
      hint: '{name} sacrifices pieces. Brush up on calculation first?',
      book: { w: [ln('Jerome Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 Bxf7+ Kxf7 Nxe5+ Nxe5 d4 Bd6', 1, { sac: true })], b: [ln('Traxler Counter-attack', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5 Nxf7 Bxf2+ Kxf2 Nxe4+', 1, { sac: true })] },
      knobs: { phase: P(0, 1.5, 1.5), slip: { attack: 3 }, bl: 1.3, style: 'aggressive' }, lessons: { prep: [C('calc', 'Calculating variations')], beat: [C('calc', 'Calculating variations'), C('blunders', 'Avoiding blunders')], defend: [C('calc', 'Calculating variations'), B('threat', 'Threat Spotter')] },
      skills: ['calculation', 'defence'], lines: { hi: 'Take it, if you dare.', win: 'The sacrifice worked.', lose: 'That sacrifice was too much.' } }),
    ty('fortress', 'Fortress builder', B3, { tags: ['endgame', 'solid'], struct: 'londontri', weak: 'trade', weakText: '{name} trades pieces and offers draws, but has no way to win.', threat: 'trade', threatText: 'A closed, drawish position, and draw offers.',
      hint: '{name} trades pieces and offers draws. Learn how to make a plan first?',
      book: { w: [ln('Colle System', 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6')], b: [ln('Caro-Kann Exchange', 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6')] },
      knobs: { slip: { trade: 3 }, style: 'solid' }, lessons: { prep: [C('plans', 'How to make a plan')], beat: [C('plans', 'How to make a plan'), C('eg-minor', 'Bishops, knights and opposite-coloured bishops')] },
      skills: ['evaluation', 'conversion'], lines: { hi: 'A draw is a fine result.', win: 'You could not break through.', lose: 'The fortress cracked.' } }),
    ty('petroffmirror', 'Petroff mirror', B3, { tags: ['endgame', 'solid'], struct: 'exfrench', weak: 'end', weakText: '{name} keeps it dull and equal, and slips in the ending.', threat: 'none', threatText: 'Symmetry and trades: very little to hit.',
      hint: '{name} plays the {open}. Learn it first?',
      book: { w: [ln('Petroff', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6')], b: [ln('Petroff', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6', 2)] },
      knobs: { phase: P(0, .8, 2), slip: { trade: 1.5 }, style: 'solid' }, lessons: { prep: [O('petroff', 'Petroff Defence')], beat: [C('activity', 'Piece activity'), C('plans', 'How to make a plan')] },
      skills: ['conversion', 'evaluation'], lines: { hi: 'Symmetry is beautiful.', win: 'An even game, a lucky end.', lose: 'The ending was too much.' } }),
    ty('ruygrinder', 'Ruy grinder', B3, { tags: ['opening', 'solid'], struct: 'ruyclosed', weak: 'geo', weakText: '{name} squeezes slowly but misses tactics early in the game.', threat: 'grind', threatText: 'A slow squeeze on the e5 pawn and the centre.',
      hint: '{name} plays the {open}. Learn it first?',
      book: { w: [ln('Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5', 3)], b: [ln('Berlin Defence', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6')] },
      knobs: { phase: P(0, 1.5, .8), slip: { geo: 2 }, style: 'solid' }, lessons: { prep: [O('ruy', 'Ruy Lopez')], beat: [K('smart', 'Smart puzzles'), C('sacrifice', 'Sacrifices for attack')] },
      skills: ['openings', 'tactics'], lines: { hi: 'Bb5, as ever.', win: 'The squeeze worked.', lose: 'You struck first.' } }),

    /* ---------- Advanced (1800+) ---------- */
    ty('prepmonster', 'Prep monster', B4, { tags: ['opening'], weak: 'mid', weakText: '{name} knows a lot of theory, but is weaker once out of the book.', threat: 'theory', threatText: 'Deep preparation in the main lines.',
      hint: '{name} knows a lot of theory. Build your repertoire first?',
      book: { w: [ln('Berlin Defence', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6')], b: [ln('Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5')] },
      knobs: { phase: P(0, 1.8, 1.5), bl: .6, prep: .5 }, lessons: { prep: [C('repertoire', 'Building a repertoire'), K('openings', 'Openings: My repertoire')], beat: [C('repertoire', 'Building a repertoire'), K('openings', 'Openings: My repertoire')] },
      skills: ['openings', 'study'], lines: { hi: 'I have prepared for this.', win: 'It was all in the book.', lose: 'You left my book.' } }),
    ty('nimzostrat', 'Nimzo strategist', B4, { tags: ['structure'], weak: 'geo', weakText: '{name} plays slow, deep chess and slips in sharp lines.', threat: 'grind', threatText: 'Quiet pressure on your pawn structure.',
      hint: '{name} plays the {open}. Learn it first?',
      book: { w: [ln('Nimzo-Indian (Classical)', 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6')], b: [ln('Nimzo-Indian', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5', 3), ln("Queen's Gambit Declined", 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6')] },
      knobs: { phase: P(0, 1, 1), slip: { geo: 1.5 }, style: 'solid' }, lessons: { prep: [O('nimzo', 'Nimzo-Indian Defence'), O('qgd', "Queen's Gambit Declined")], beat: [C('calc', 'Calculating variations'), C('sacrifice', 'Sacrifices for attack')] },
      skills: ['structure', 'calculation'], lines: { hi: 'Structure is everything.', win: 'Slowly squeezed.', lose: 'It got sharp too fast.' } }),
    ty('egwizard', 'Endgame wizard', B4, { tags: ['endgame'], struct: 'exruy', weak: 'mid', weakText: '{name} trades into endings and is weak in sharp middlegames.', threat: 'trade', threatText: 'Trades into a better ending, step by step.',
      hint: '{name} trades into endings. Brush up on rook endings first?',
      book: { w: [ln('Exchange Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4')], b: [ln('Berlin Defence', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6')] },
      knobs: { phase: P(0, 2, .2), slip: { trade: 2 } }, lessons: { prep: [C('eg-rook', 'Rook endings: general rules')], beat: [C('sacrifice', 'Sacrifices for attack'), C('trades', 'When to trade pieces')], defend: [C('eg-rook', 'Rook endings: general rules'), C('eg-practice', 'Endgame practice')] },
      skills: ['conversion', 'calculation'], lines: { hi: 'Queens off, please.', win: 'The ending was easy.', lose: 'You kept it too sharp.' } }),
    ty('calculator', 'Calculator', B4, { tags: ['tactics', 'sharp'], struct: 'sveshnikov', weak: 'struct', weakText: '{name} is very accurate in sharp play, but weaker at long plans and pawn structure.', threat: 'sharp', threatText: 'Calculates deep lines and wins every tactic.',
      hint: '{name} plays sharp and accurate chess. Brush up on calculation first?',
      book: { w: [ln('Sveshnikov Sicilian', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6')], b: [ln('Sveshnikov Sicilian', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6', 2)] },
      knobs: { phase: P(0, .8, 1.2), slip: { struct: 1.5 }, bl: .6 }, lessons: { prep: [C('calc', 'Calculating variations')], beat: [C('plans', 'How to make a plan'), C('prophylaxis', 'Prophylaxis and restricting your opponent')], defend: [C('calc', 'Calculating variations')] },
      skills: ['calculation', 'structure'], lines: { hi: 'I see eight moves ahead.', win: 'It was all forced.', lose: 'I missed the long plan.' } }),
    ty('hustler', 'The hustler', B4, { tags: ['clock', 'tactics'], weak: 'end', weakText: '{name} is fast and tricky, but weak in long games.', threat: 'speed', threatText: 'Cheap traps and fast moves that make you hurry.',
      hint: '{name} plays fast and tricky. Brush up on avoiding blunders first?',
      book: { w: [ln('Halloween Gambit', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Nxe5 Nxe5 d4 Ng6 e5 Ng8', 1, { sac: true })], b: [ln('Blackburne-Shilling Gambit', 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+', 2), ln('Englund Gambit', 'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4')] },
      knobs: { phase: P(0, 1, 2), slip: { hang: 1.5 }, bl: .8, speed: 'fast' }, lessons: { prep: [C('blunders', 'Avoiding blunders')], beat: [C('blunders', 'Avoiding blunders'), K('bots', 'Play a longer game')], defend: [C('traps', 'Opening traps to know (and avoid)')] },
      skills: ['clock', 'defence'], lines: { hi: 'Fast game, fast hands.', win: 'Too slow!', lose: 'You took your time, and it worked.' } })
  ];
  const BY = {}; TYPES.forEach(t => { BY[t.id] = t; });

  /* ---------- pure helpers ---------- */
  const get = id => BY[id] || null;
  const res = t => typeof t === 'string' ? get(t) : t && t.lessons && t.knobs ? t : null;   // a type or its id
  const fill = (s, name) => String(s == null ? '' : s).split('{name}').join(name || 'This opponent');
  const sideOf = s => /^b/i.test(String(s)) || s === -1 ? 'b' : 'w';
  const mainOpen = (t, side) => { const s = sideOf(side), o = s === 'w' ? 'b' : 'w'; const top = a => a.slice().sort((x, y) => y.w - x.w)[0]; const l = top(t.book[s]) || top(t.book[o]); return l ? l.name : ''; };
  const countPieces = fen => (String(fen).split(' ')[0].match(/[rnbqRNBQ]/g) || []).length;   // as ProgSources.endgamePhase: rooks, minors, queens of both sides
  const phaseOf = x => {
    let n = null, ply = null;
    if (typeof x === 'number') n = x; else if (typeof x === 'string') n = countPieces(x);
    else if (x) { ply = x.ply == null ? null : +x.ply; n = x.pieces != null ? +x.pieces : x.fen ? countPieces(x.fen) : x.material != null ? +x.material / 4.4 : null; }
    if (n == null || isNaN(n)) return ply == null ? 'mid' : ply <= 20 ? 'op' : ply <= 70 ? 'mid' : 'end';
    return n <= 6 ? 'end' : n >= 12 && (ply == null || ply <= 20) ? 'op' : 'mid';
  };
  const weakPhase = t => { t = res(t); if (!t) return null; let k = null, v = 1.49; ['op', 'mid', 'end'].forEach(p => { if (t.knobs.phase[p] > v) { v = t.knobs.phase[p]; k = p; } }); return k; };
  const list = () => TYPES.slice();
  const forRating = r => { r = Math.max(50, Math.min(2975, +r || 0)); return TYPES.filter(t => r >= t.band[0] && r <= t.band[1]); };
  const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  const forMode = (modeId, n) => {   // every k-th type of the table (so the cast climbs the ladder), starting at a place that depends on the mode
    const all = TYPES.filter(t => t.id !== 'plain'); n = Math.max(1, Math.min(all.length, Math.floor(+n) || 8));
    const step = Math.floor(all.length / n), off = hash(String(modeId)) % all.length, at = [];
    for (let i = 0; i < n; i++) at.push((off + i * step) % all.length);
    return at.sort((a, b) => a - b).map(i => all[i]);
  };
  const preGame = (t, side, name) => {
    t = res(t); if (!t) return { hint: '', prep: [] };
    return { hint: fill(t.hint, name || t.label).split('{open}').join(mainOpen(t, side)), prep: t.lessons.prep.slice() };
  };
  /* ---------- favourite structures: window.Structures (structures.js) loads after this file, so it is looked up when asked ---------- */
  const SHAPE_LEVEL = 1, PRACTICE_NEAR = 300;   // a lean, not a script: 40 cp per pawn on its squares (Chess.PERSONA.shape); a practice bot fits the rating within this
  const shapeOf = t => { t = res(t); const S = root.Structures; if (!t || !t.struct || !S || !S.shape) return null; const x = S.shape(t.struct); return x && x.w.length && x.b.length ? { w: x.w, b: x.b, level: SHAPE_LEVEL } : null; };
  const likes = t => {   // { id, name, text, ref }: the card line "Likes the London / Colle triangle structure." and the Pawn structures lesson ps-<id>
    t = res(t); const S = root.Structures, st = t && t.struct && S && S.get ? S.get(t.struct) : null; if (!st) return null;
    return { id: st.id, name: st.name, text: 'Likes the ' + st.name.replace(/\s*\(.*$/, '') + ' structure.', ref: C('ps-' + st.id, st.name) };
  };
  const practiceBot = (structId, rating, bots) => {   // the Play bots character (ChessBots.R) for a practice game: one whose type likes the structure and sits within PRACTICE_NEAR of the rating, else the one nearest the rating (a tie goes up); never the 3200 Stockfish
    const R = (bots || []).filter(b => b && b.e < 3200); rating = +rating || 1000;
    const near = a => a.reduce((x, y) => Math.abs(y.e - rating) <= Math.abs(x.e - rating) ? y : x), fans = R.filter(b => structId && (get(b.type) || {}).struct === structId && Math.abs(b.e - rating) <= PRACTICE_NEAR);
    return R.length ? near(fans.length ? fans : R) : null;
  };
  const EARLY = 24;   // plies: a piece lost before this in a lost game counts as "its trap worked"
  const after = (t, g) => {
    t = res(t); g = g || {}; if (!t) return { report: '', reveal: false, lessons: [] };
    const L = t.lessons, win = g.result === 'win';
    const hit = g.result === 'loss' && L.defend.length > 0 && (g.matedOn ? !t.hit.length || t.hit.includes(g.matedOn) : g.lostMaterialPly != null && g.lostMaterialPly <= EARLY);
    const weakNow = !!g.endPhase && g.endPhase === weakPhase(t), out = [];
    const add = r => { if (r && !out.some(x => x.kind === r.kind && x.id === r.id)) out.push(r); };
    if (hit) add(L.defend[0]);
    if (win || weakNow) add(L.beat[0]);
    if (!out.length) add(L.beat[0] || L.prep[0]);   // nothing clear happened: how to beat it
    (hit ? L.defend : L.beat).slice(1).forEach(add);
    return { report: fill(t.weakText, g.name || t.label), reveal: !!g.firstGame, lessons: out.slice(0, 2), hit };
  };

  /* ---------- open: where a lesson lives (see the header) ---------- */
  const courseOf = r => { const cs = root.CHESS_COURSES || []; return r.course ? cs.find(c => c.id === r.course) : cs.find(c => (c.lessons || []).some(l => l.id === r.id)); };
  const open = (r, ctx) => {
    try {
      ctx = ctx || {}; if (!r || !r.kind) return false;
      const CU = root.ChessUI, show = ctx.show ? ctx.show.bind(ctx) : CU && CU.show;
      const say = m => { try { const T = root.ThemeKit; if (ctx.toast) ctx.toast(m); else if (T && T.toast) T.toast(m, { icon: '📖' }); else if (typeof A !== 'undefined' && A.toast) A.toast(m, 4000); } catch (e) { } };
      const go = (tab, note) => { if (!show) return false; show(tab); if (note) say(note); return true; };
      if (r.kind === 'start') {
        const SL = root.StartLessons; if (ctx.host && SL && SL.open) { SL.open(r.id, ctx.host, ctx.done); return true; }
        say('Start here lesson: ' + r.label + '. Find it in the Staircase or the Classroom.'); return false;
      }
      if (r.kind === 'course') { const c = courseOf(r); if (c && CU) CU.pendingCourse = { course: c.id, lesson: r.id }; return go('courses', c ? '' : 'Course lesson: ' + r.label); }
      if (r.kind === 'opening' || r.kind === 'endgame') {   // play-chess-study.js reads the pending id when the tab draws
        const op = r.kind === 'opening', S = root.CHESS_STUDY, list = S && (op ? S.openings : S.endgames), has = !!(CU && show && list && list.some(x => x.id === r.id));
        if (has) CU[op ? 'pendingOpening' : 'pendingEndgame'] = r.id;
        return go(op ? 'openings' : 'endgames', has ? '' : (op ? 'Opening: ' : 'Endgame: ') + r.label + '. Pick it from the list.');
      }
      if (r.kind === 'bs') { const BS = root.BoardSense; const ok = !!(BS && BS.open && BS.open(r.id)); return go('gameshub', ok ? '' : 'Game: ' + r.label); }
      if (r.kind === 'tool') { const MT = root.ModeTools; return !!(show && MT && MT.open && MT.open(r.id, ctx)); }
      return false;
    } catch (e) { return false; }
  };

  /* ---------- seen: has the player met this opponent (the card shows the weak spot only after the first game) ---------- */
  const SEEN = 'opp-seen';
  const store = () => { try { const s = root.ChessApp && root.ChessApp.store; return s && s.get && s.set ? s : null; } catch (e) { return null; } };
  const rd = (k, d) => { try { let v = store().get(k, d); if (typeof v === 'string') v = JSON.parse(v); return v == null ? d : v; } catch (e) { return d; } };   // as staircase-milestones.js: a saved list may come back as text
  const seenMap = () => { const o = rd(SEEN, {}); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
  const seen = key => {
    try {
      key = String(key); if (seenMap()[key]) return true;
      const m = /^bot:(\d+)$/.exec(key), g = m && rd('chgames', []);   // a finished game vs that bot in the saved list counts too (same test as staircase-milestones.js facts())
      return !!(m && Array.isArray(g) && g.some(x => x && x.human && x.src === 'moundshroud' && (x.elo | 0) === +m[1] && x.result && x.result !== '*'));
    } catch (e) { return false; }
  };
  const markSeen = key => { try { const s = store(); if (!s || key == null) return false; migrate(); key = String(key); const o = seenMap(); if (!o[key]) { o[key] = Date.now(); s.set(SEEN, o); } return true; } catch (e) { return false; } };

  /* ---------- the Scouting report: the facts of a finished game, the report, and the last report per opponent (shown on the bot's card) ---------- */
  const VAL = [0, 1, 3, 3, 5, 9, 0], MIDPLY = 24, LAST = 'opp-last', KEEP = 80;
  const facts = (moves, human, startFen) => {
    try {
      const Ch = root.Chess; if (!Ch || !Array.isArray(moves) || !moves.length) return {};
      const p = new Ch.Pos().setFen(startFen || Ch.START), bal = [], sans = [], OP = Ch.BRAIN && Ch.BRAIN.open ? Ch.BRAIN.open.plies : 24; let mid = null;
      for (let i = 0; i < moves.length; i++) {
        const m = p.fromUci(moves[i]); if (!m) return {}; if (i < OP) sans.push(p.san(m)); p.make(m);
        let s = 0; for (let k = 0; k < 64; k++) if (p.b[k]) s += Math.sign(p.b[k]) * VAL[Math.abs(p.b[k])];
        bal.push(s * human); if (i + 1 === Math.min(MIDPLY, moves.length)) mid = p.fen();
      }
      const A = root.ChessAna, on = A && A.opening ? A.opening(sans.map(x => x.replace(/[+#]/g, ''))) : null;
      const out = { plies: moves.length, endPhase: phaseOf({ fen: p.fen(), ply: moves.length }), mid, open: !startFen || startFen === Ch.START ? { u: moves.slice(0, OP), side: -human, name: on ? on.name : '' } : undefined }, lost = bal.findIndex((b, i) => b <= -3 && (i + 2 >= bal.length || bal[i + 2] <= -3));   // lost = 3+ points down and still down two plies later (a trade is not a loss)
      if (lost >= 0) out.lostMaterialPly = lost + 1;
      if (p.side === human && p.inCheck() && !p.legal().length) out.matedOn = moves[moves.length - 1].slice(2, 4);
      return out;
    } catch (e) { return {}; }
  };
  const HINT = { op: 'to hit hard in the opening', mid: 'to make the middlegame sharp', end: 'to trade down into an ending', hang: 'to look for a free piece on every move', geo: 'to set up forks and pins', struct: 'to aim at its pawn structure', king: 'to open the centre and go after its king',
    backrank: 'to look for a back-rank mate', greed: 'to develop fast and punish the grabbed pawns', trade: 'to keep the pieces on and make a plan', attack: 'to stay solid, take what it gives and trade down', queen: 'to hit its queen and gain time', copy: 'to break the symmetry early', quiet: 'to keep the position quiet and make a slow plan', clock: 'to keep the game going until its clock runs low' };
  const structureOf = (fen, prefer) => {   // window.Structures is optional (structures.js): detect(fen) -> [id] (the first one, or `prefer` when the position has it: the type's own favourite), or an object with a name and a lesson id
    try {
      const S = root.Structures; if (!S || !S.detect || !fen) return null;
      let d = S.detect(fen); d = Array.isArray(d) ? (prefer && d.includes(prefer) ? prefer : d[0]) : d; if (typeof d === 'string') d = (S.get && S.get(d)) || { id: d }; if (!d) return null;
      const name = d.name || d.id; return name ? { name, ref: C(String(d.lesson || 'ps-' + d.id), name) } : null;
    } catch (e) { return null; }
  };
  const report = (t, g, seen) => {   // g as for after(), plus mid = a FEN of the game's middle (facts().mid); seen = met before this game
    t = res(t); if (!t) return null; g = g || {};
    const a = after(t, Object.assign({}, g, { firstGame: !seen })), name = g.name || t.label, structure = structureOf(g.mid, t.struct), lk = likes(t);
    const hint = g.result === 'win' ? '' : a.hit ? 'to stop its trap before it starts' : HINT[t.weak] || '', s = sawOf(t, g, a.hit), L = t.lessons, inL = (list, l) => list.some(x => x.kind === l.kind && x.id === l.id);
    // saw = what this one game showed (saveReport merges it into the bot's record): a lesson only for a thing that was seen (defend: its trick, beat: its weak spot, prep: its opening); the hint names the trick or the weak spot, so it needs that one
    const saw = Object.assign(s, { open: g.open, likes: !!(structure && lk && structure.ref.id === lk.ref.id), structure, hint: hint && (a.hit ? s.trick : s.weak) ? hint : '', lessons: a.lessons.filter(l => (inL(L.defend, l) && s.trick) || (inL(L.beat, l) && s.weak) || (inL(L.prep, l) && s.plays)) });
    return { title: 'Scouting report: ' + name, name, result: g.result, weak: a.report, reveal: a.reveal, lessons: a.lessons, hint, structure, likes: lk && !(structure && structure.ref.id === lk.ref.id) ? { name: lk.name, ref: lk.ref } : null, saw };
  };
  const lastMap = () => { const o = rd(LAST, {}); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
  const saveReport = (key, r) => {   // the newest report per opponent key, at most KEEP of them
    try {
      const s = store(); if (!s || key == null || !r) return false; migrate(); const o = lastMap(), at = k => (o[k] && o[k].t) || 0, mx = Math.max(0, ...Object.keys(o).map(at));
      o[String(key)] = { t: Math.max(Date.now(), mx + 1), name: r.name, result: r.result, weak: r.weak, hint: r.hint, lessons: r.lessons, structure: r.structure, likes: r.likes, traits: r.traits, tw: r.tw, tb: r.tb };
      Object.keys(o).sort((a, b) => at(b) - at(a)).slice(KEEP).forEach(k => { delete o[k]; }); s.set(LAST, o); record(key, { result: r.result, name: r.name, saw: r.saw }); return true;   // every saved report also counts in the bot's record (hidden bot info)
    } catch (e) { return false; }
  };
  const lastReport = key => { try { const r = lastMap()[String(key)]; return r && typeof r === 'object' && Array.isArray(r.lessons) ? r : null; } catch (e) { return null; } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const refsOf = r => r.lessons.concat(r.structure ? [r.structure.ref] : [], r.likes ? [r.likes.ref] : []);   // the buttons' order: lessons, the game's structure lesson, the type's favourite structure lesson
  // reportHtml(key, { open? }) -> the card's folded "Scouting report" ('' when there is none, or nothing to offer). The weak spot is not repeated here: the card already shows it (ChessBots.infoHtml). Buttons carry data-sck (key) and data-sc (index): the screen calls openRef on a click. [data-sch] = where a Start here lesson is drawn (ctx.host).
  const reportHtml = (key, o) => {
    const r = view(key); if (!r || !(r.part || r.lessons.length || r.hint || r.structure || r.likes || r.traits)) return '';
    const b = (x, i) => '<button class="ib" data-sck="' + esc(key) + '" data-sc="' + i + '">' + esc(x.label) + '</button>';
    return '<details class="pbscout" style="margin-top:6px"' + (o && o.open ? ' open' : '') + '><summary class="small"><b>Scouting report' + (r.part ? ' (partial)' : '') + '</b></summary><div class="small mute">Last game: ' + ({ win: 'you won', draw: 'you drew', loss: 'you lost' }[r.result] || 'played') + '.' + (r.part ? ' Beat ' + esc(r.name || 'this bot') + ' to see the full report.' : '') + '</div>' +
      (r.traits ? '<div class="small">' + esc(r.traits) + '</div>' : '') + (r.hint ? '<div class="small">Rematch: try ' + esc(r.hint) + '.</div>' : '') + (r.structure ? '<div class="small">Structure: <b>' + esc(r.structure.name) + '</b> ' + b({ label: 'Lesson' }, r.lessons.length) + '</div>' : '') +
      (r.likes ? '<div class="small">Favourite structure: <b>' + esc(r.likes.name) + '</b> ' + b({ label: 'Lesson' }, r.lessons.length + (r.structure ? 1 : 0)) + '</div>' : '') +
      (r.lessons.length ? '<div class="small" style="margin-top:4px">Lessons for next time:</div><div class="row" style="gap:6px;flex-wrap:wrap">' + r.lessons.map(b).join('') + '</div>' : '') + '<div data-sch></div></details>';
  };
  const openRef = (key, i, ctx) => { const r = view(key), x = r && Number.isInteger(i) ? refsOf(r)[i] : null; return x ? open(x, ctx) : false; };

  /* ---------- hidden bot info (Leif, Nov 10): never played = name, picture and rating only; played = the bio and what the games showed so far; beaten = everything. One record per bot, one rule for every screen (can / bio / beatenHtml / reportHtml). ---------- */
  const REC = 'opp-rec', RECV = 'opp-rec-v', HIDDEN = 'Play once to learn more', PHI = { op: 0, mid: 1, end: 2 };
  const config = { rec: { minPlies: 4, openPlies: 20, trickPlies: 8, slipPlies: 40, lessonsMax: 4, keep: 400, blindLosses: 3 } };   // blindLosses: tactic-kind weaknesses (blind spots, report tb) stay out of a partial report until this many losses to the bot with no win (Leif, Nov 15: "only unlock if youre really struggling or once you beat the bot")   // plies: a game shorter than minPlies does not count (callers); past openPlies the opening was seen; a trick type has tried its trick by trickPlies; a weak spot that is a slip kind (not a phase) shows by slipPlies. lessonsMax = lessons kept in a partial report; keep = bots remembered
  const sawOf = (t, g, hit) => {   // what one game showed of the type: its opening (the game got past it), its trick (it worked, or a trick type had time to try it), its weak spot (you won, the game reached its weak phase, or it was long enough for a slip kind)
    const c = config.rec, pl = g.plies | 0, ph = g.endPhase in PHI ? PHI[g.endPhase] : pl > c.openPlies ? 1 : 0;
    return { plays: ph > 0 || pl > c.openPlies, trick: !!hit || (!!t.trick && pl >= c.trickPlies), weak: g.result === 'win' || (t.weak in PHI ? ph >= PHI[t.weak] && pl >= c.trickPlies : pl >= c.slipPlies) };
  };
  const keyOf = b => {   // the record key of a bot in any of its shapes: a ChessBots character { e, k? }, the same in the Bots list { cast }, a roster bot { id, cat, k? } (an old cast character keeps its key), a roster game's chat head { special: 'roster:<id>', rbot }. null = no record and never hidden: a bot the user built, a learning bot
    try {
      if (!b || b.mybot) return null; if (b.cast) b = b.cast;
      if (b.special) { const m = b.rbot && /^roster:(.+)$/.exec(b.special), rb = m && root.BotRoster && root.BotRoster.get(m[1]); return rb ? keyOf(rb) : null; }
      if (typeof b.id === 'string' && b.cat) return b.k !== undefined ? 'bot:' + b.k : 'roster:' + b.id;
      return b.e != null ? 'bot:' + (b.k !== undefined ? b.k : b.e) : null;
    } catch (e) { return null; }
  };
  const objOf = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  const SCALE = [Date.parse('2026-11-09T00:00:00-07:00'), Date.parse('2026-11-09T14:31:00-07:00')];   // the Nov 9 rating scale-down: a game before [0] holds the old rating (= the frozen key k), one after [1] the new rating (e); in between, or with no date, nobody knows
  const migrate = () => {   // once: a bot met before this feature counts as played and keeps what its card showed then (opening, favourite structure, weak spot, its last report); a recorded win counts as beaten. Step 2 (review, Nov 10) runs once more for a profile the first step already marked: it rebuilds the first step's guesses and only adds
    const s = store(); if (!s || rd(RECV, 0) >= 2) return;
    try {
      const o = objOf(rd(REC, {})), last = lastMap(), R = (root.ChessBots && root.ChessBots.R) || [], g = rd('chgames', []);
      Object.keys(o).forEach(k => { if (objOf(o[k]).legacy) delete o[k]; });   // the first step's records that no game touched since: made again below (it matched old games to the wrong character)
      const put = (k, won) => { if (k == null) return; const l = objOf(last[k]), r = o[k] && typeof o[k] === 'object' ? o[k] : (o[k] = { n: 1, won: 0, legacy: 1, seen: { plays: 1, weak: 1, likes: 1 }, hint: l.hint || '', lessons: Array.isArray(l.lessons) ? l.lessons : [], structure: l.structure || null }); if (won) r.won = Math.max(1, r.won | 0); };   // the old report's hint, lessons and structure go into the record, so they stay when the next game ends the legacy state
      const vs = (elo, t, won) => { if (!(elo > 0)) return; const cs = t >= SCALE[1] ? R.filter(b => b.e === elo) : []; if (cs.length) cs.forEach(b => put(keyOf(b), won)); else put('bot:' + elo, won && (t < SCALE[0] || t >= SCALE[1])); };   // a saved game holds the rating: after the scale-down the character with that rating, under its own key; before it the rating is the key (as seen() reads it). Unknown scale = played at most, never beaten
      Object.keys(seenMap()).forEach(k => put(k)); Object.keys(last).forEach(k => put(k, !!last[k] && last[k].result === 'win'));
      let pl = []; try { const L = typeof ls !== 'undefined' ? ls : root.ls; pl = JSON.parse(L.get('chprof', '[]')); } catch (e) { }   // the Profile log (chess-profile.js) says who it was: kind 'bot' (a character, with the rating) or 'roster:<id>'; a bot you built or a learning bot has its own kind. ls is a top-level const of core.js, not on window (as mode-frame.js reads it)
      pl = (Array.isArray(pl) ? pl : []).filter(x => x && typeof x === 'object'); const logged = {}; pl.forEach(x => { if (x.gid != null) logged[x.gid] = 1; });
      (Array.isArray(g) ? g : []).forEach(x => { if (x && x.human && x.src === 'moundshroud' && x.result && x.result !== '*' && !logged[x.id]) vs(x.elo | 0, Date.parse(x.date), false); });   // a saved game with no log row: it may have been a roster bot or your own bot at that rating, so played at most
      pl.forEach(x => { if (!/^[WDL]$/.test(x.r)) return; const m = /^roster:(.+)$/.exec(x.kind || ''); if (m) put(keyOf({ special: x.kind, rbot: 1 }), x.r === 'W'); else if (x.kind === 'bot' && x.oe) vs(x.oe | 0, +x.t, x.r === 'W' && x.id !== 'b' + x.gid); });   // id 'b<gid>' = a row backfill() made from the saved list (it writes 'bot' for any game): played at most
      s.set(REC, o);
    } catch (e) { }
    s.set(RECV, 2);
  };
  const recMap = () => { migrate(); return objOf(rd(REC, {})); };
  // Bots may change (Leif, Nov 10): the record keeps no bot text, only a short mark of each trait as it was when you saw it (ids, not wording). A trait that is different now hides again until a game shows it; the rest, and Beaten, stay.
  const TRAITS = ['plays', 'trick', 'weak', 'likes'];
  const botOf = key => { try { const m = /^roster:(.+)$/.exec(key); if (m) return (root.BotRoster && root.BotRoster.get(m[1])) || null; return ((root.ChessBots && root.ChessBots.R) || []).find(b => keyOf(b) === key) || null; } catch (e) { return null; } };
  const sigOf = key => { try { const b = botOf(String(key)), t = b && b.type ? res(b.type) : null; if (!t) return null; const bk = t.book || {}, top = [].concat(bk.w || [], bk.b || []).reduce((a, l) => !a || l.w > a.w ? l : a, null);
    return { plays: top ? String(top.name) : '', trick: (t.trick || '') + '|' + (t.threat || ''), weak: String(t.weak || ''), likes: String(t.struct || '') }; } catch (e) { return null; } };
  const same = (key, r, what) => {   // is the trait still what you saw? A record from before the marks takes today's as seen (once)
    const g = sigOf(key); if (!g || TRAITS.indexOf(what) < 0) return true;
    if (!r.sig || r.sig[what] === undefined) { try { const s = store(), o = objOf(rd(REC, {})), x = o[String(key)]; if (s && x && typeof x === 'object') { x.sig = objOf(x.sig); x.sig[what] = g[what]; s.set(REC, o); } } catch (e) { } return true; }
    return r.sig[what] === g[what]; };
  const record = (key, x) => {   // x = { result: 'win'|'draw'|'loss'|'' (played, no result), name?, saw?: report().saw } -> the bot's record { n, won, result, name, seen: { plays, trick, weak, likes }, structure, hint, lessons, t }; what earlier games showed stays. null = not saved
    try {
      const s = store(); if (!s || key == null || !x) return null; key = String(key);
      const o = recMap(), r = o[key] && typeof o[key] === 'object' ? o[key] : { n: 0, won: 0, seen: {}, lessons: [] }, w = x.saw || {};   // a damaged entry starts again
      if (r.legacy) r.n = 0; delete r.legacy; r.n = (r.n | 0) + 1; if (x.result === 'win') r.won = (r.won | 0) + 1; if (x.result === 'loss') r.lost = (r.lost | 0) + 1; if (x.result) r.result = x.result; if (x.name) r.name = x.name; r.t = Date.now(); r.seen = objOf(r.seen);
      const g = sigOf(key); r.sig = objOf(r.sig); TRAITS.forEach(k => { if (w[k]) r.seen[k] = 1; if (g && (w[k] || x.result === 'win')) r.sig[k] = g[k]; }); if (w.structure) r.structure = w.structure; if (w.hint) r.hint = w.hint;
      if (w.open && Array.isArray(w.open.u) && (x.result === 'win' || x.result === 'loss') && memOn()) { r.mem = { side: w.open.side, u: w.open.u.slice(0, 24), res: x.result === 'win' ? 'loss' : 'win' }; if (x.result === 'win') r.beat = String(w.open.name || ''); }   // bots remember your openings (Chess.openMove): res = the BOT's result; beat = the opening you last beat it with (the bio line)   // a win shows everything as it is now
      r.lessons = (w.lessons || []).concat(Array.isArray(r.lessons) ? r.lessons : []).filter((l, i, a) => l && a.findIndex(y => y && y.kind === l.kind && y.id === l.id) === i).slice(0, config.rec.lessonsMax);
      o[key] = r; Object.keys(o).sort((a, b) => (o[b].t || 0) - (o[a].t || 0)).slice(config.rec.keep).forEach(k => { delete o[k]; }); s.set(REC, o); return r;
    } catch (e) { return null; }
  };
  const recOf = key => { try { const r = recMap()[String(key)]; return r && typeof r === 'object' ? r : null; } catch (e) { return null; } };
  const mineK = key => /^mine:/.test(String(key));   // a My bot's key (BotGame state 'mine:<id>'): a bot the user built, so never hidden and never a Beaten mark, whatever is recorded under it
  const level = key => { if (key == null || mineK(key) || !store()) return 2; const r = recOf(key); return r ? (r.won ? 2 : 1) : 0; };   // 0 never played, 1 played, 2 beaten. No key or a My bot's key (a bot the user built) or no store (nothing could ever be recorded) = never hidden
  // can(key, what): may the screen show it? what = 'bio' | 'report' (once played) | 'plays' (its opening) | 'likes' (its favourite structure) | 'weak' | 'trick' (once a game showed it, or once beaten) | 'beaten' (the mark)
  const can = (key, what) => { if (what === 'beaten') return key != null && !mineK(key) && !!store() && level(key) === 2; const lv = level(key); if (!lv) return false; if (what === 'bio' || what === 'report') return true; const r = recOf(key); if (!r) return lv === 2; return (lv === 2 || !!(r.seen && r.seen[what])) && same(key, r, what); };
  const memOn = () => { try { return !root.BotMove || !root.BotMove.on || root.BotMove.on('memory'); } catch (e) { return true; } };   // Settings > Bots "Bots remember your openings"
  const memLine = key => { const r = memOn() && can(key, 'bio') ? recOf(key) : null; return r && r.beat !== undefined ? 'Remembers the ' + (r.beat || 'opening') + ' you beat it with.' : ''; };
  const memOf = key => { const r = memOn() && key != null ? recOf(key) : null; return r && r.mem && Array.isArray(r.mem.u) ? r.mem : null; };   // what Chess.openMove reads (BotMove.moveFor)
  const keyFor = ch => { try { const R = root.BotRoster, rb = ch && R && R.bots ? R.bots.find(b => b.name === ch.n && (b.elo === ch.e || (b.k !== undefined && b.k === ch.k))) : null; return keyOf(rb || ch); } catch (e) { return null; } };   // a roster bot's game character (BotRoster.spec char) has its record under the roster key
  const bio = (key, text) => { if (!can(key, 'bio')) return HIDDEN; const t = String(text == null ? '' : text), m = memLine(key); return m ? (t ? t + ' ' : '') + m : t; };   // the text a card shows where the bio goes (the caller escapes it)
  const beatenHtml = key => can(key, 'beaten') ? ' <span class="pbboss pbbeat" title="You have beaten this bot">&#10003;&#xFE0E; Beaten</span>' : '';   // a tick and the word: never colour alone
  function view(key) {   // the report a card may show: none (never played), the last report (beaten, or met before this feature), else only what the games so far showed (part: 1)
    const lv = level(key), last = lastReport(key), r = lv ? recOf(key) : null; if (!lv) return null;
    if (lv === 2 || !r || r.legacy) return last || (r && r.result ? { result: r.result, name: r.name, hint: '', lessons: [] } : null);
    return { part: 1, name: r.name || (last && last.name), result: r.result || (last && last.result), hint: r.hint || '', lessons: Array.isArray(r.lessons) ? r.lessons : [], structure: r.structure || null, likes: null, traits: [last && last.tw && can(key, 'weak') ? last.tw : '', last && last.tb && !r.won && (r.lost | 0) >= config.rec.blindLosses ? last.tb : ''].filter(Boolean).join(' ') };   // played only: the weak side of the traits, once a game showed its weak spot (the same rule as the weak line); blind spots (tb) only when really struggling
  }

  /* Rating scale (Leif, Nov 15; Settings > Bots "Rating scale for bot ratings", ChessApp.store 'botscale' = 'chess.com' (default) | 'lichess' | 'fide'). The app keeps every rating on its own scale, chess.com rapid
     (Lichess games are converted to it when the bots are fitted: tools/ladder-stats.js bandOf, 'lichess-rapid'); the choice only converts the number people see, never a saved or fitted one. One table: Chess.RATING (chess-engine.js, source ChessGoals.com rating comparison).
     scale() -> { id, name }   shown(r, id?) -> r on the chosen scale (rounded; not a number = as it was)   fromShown(v, id?) -> back to the app's scale (a number the player types)   ratingText(r) -> '1200' or '1290 Lichess' (the default chess.com adds no word)
     Lichess = Chess.rating to 'lichess-rapid' exactly (the inverse of the fit, so a bot fitted on Lichess 800 players shows 800). FIDE-like = Chess.rating to 'classical' (FIDE) inside the table's FIDE rows;
     shortcut: outside them (under chess.com 1350, over 2535: FIDE has no data there) a point is a point from the end row, not the end rows' slope (0.2 at the bottom would put a chess.com 400 at FIDE 1470); replace when a source covers FIDE beginners.
     vsYou(key, rating) -> { n, w, d, l, perf } | null: your games against this bot from its record (opp-rec n / won / lost; draws = the rest), null for no record, an old migrated one or under config.vs.min games.
       perf = rating + config.vs.per x (wins - losses) / games: the linear performance ("algorithm of 400"; FIDE's own uses a table, this is its usual short form), on the app's scale (show it with shown). */
  config.vs = { min: 5, per: 400 };   // min: a guess (one game moves the number by up to 400); per: the algorithm of 400
  const SCALES = { 'chess.com': { name: 'chess.com', col: 'rapid' }, lichess: { name: 'Lichess', col: 'lichess-rapid' }, fide: { name: 'FIDE-like', col: 'classical' } };
  const scaleId = id => { if (SCALES[id]) return id; try { const S = root.ChessApp && root.ChessApp.store, v = S && S.get('botscale', 'chess.com'); return SCALES[v] ? v : 'chess.com'; } catch (e) { return 'chess.com'; } };
  const scale = id => { const k = scaleId(id); return { id: k, name: SCALES[k].name }; };
  const conv = (r, a, b) => { const C = root.Chess; if (typeof r !== 'number' || !isFinite(r) || a === b || !C || !C.rating) return typeof r === 'number' && isFinite(r) ? Math.round(r) : r;
    if (a !== 'classical' && b !== 'classical') return C.rating(r, a, b);
    const T = C.RATING, i = T.cols.indexOf(a), j = T.cols.indexOf(b), P = T.rows.filter(x => x[i] != null && x[j] != null), lo = P[0], hi = P[P.length - 1];
    return r < lo[i] ? Math.round(r + lo[j] - lo[i]) : r > hi[i] ? Math.round(r + hi[j] - hi[i]) : C.rating(r, a, b); };
  const shown = (r, id) => conv(r, 'rapid', SCALES[scaleId(id)].col), fromShown = (v, id) => conv(v, SCALES[scaleId(id)].col, 'rapid');
  const ratingText = r => { const s = scale(); return String(shown(r)) + (s.id === 'chess.com' ? '' : ' ' + s.name); };
  const vsYou = (key, rating) => { let r = null; try { r = key == null ? null : recMap()[String(key)]; } catch (e) { } if (!r || typeof r !== 'object' || r.legacy || !(typeof rating === 'number')) return null; const n = r.n | 0, w = Math.min(n, r.won | 0), l = Math.min(n - w, r.lost | 0); if (n < config.vs.min) return null; return { n, w, d: n - w - l, l, perf: Math.round(rating + config.vs.per * (w - l) / n) }; };
  root.Opponents = { TYPES, list, get, forRating, forMode, preGame, after, phaseOf, weakPhase, fill, open, seen, markSeen, facts, report, saveReport, lastReport, reportHtml, openRef, shapeOf, likes, practiceBot, config, HIDDEN, keyOf, keyFor, record, level, can, bio, beatenHtml, memOf, memLine, scale, shown, fromShown, ratingText, vsYou };
})(typeof window !== 'undefined' ? window : globalThis);
