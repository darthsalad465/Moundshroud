// Bot roster: the DATA for the Bots tab. Simple bots (name, Elo, engine, one style, one-line bio); every number is edited here. Sets window.BotRoster. Self-check: node tools/bot-roster-test.js
//   cats = [{ id, name }]   bots = [{ id, name, cat, elo, scale, engine, style, bio, group, mark, pic?, boss?, years?, opening?, k? }]
//   elo is on `scale` ('rapid' = chess.com rapid, the default; historic bots are 'classical'). engine 'auto' = the best one available (EngineHub). style = an Opponents id (opponents.js: its play style, weak spot and opening).
//   mark = 1-2 letter monogram for the avatar (no emoji). opening (historic only, optional) = an Opponents id whose opening book the bot uses instead of its style's. k (old cast only) = the frozen save key of that ChessBots character (chess-bots.js), so saved tuning is kept.
//   list(cat) -> bots of that category sorted by elo. get(id) -> bot | null.
//   spec(id) -> what the existing bot layer plays, or null:
//     (cfg rating is capped at 3000 by MyBots, the rest goes in cfg.up)
//     { id, name, elo (shown = the TRUE rating, on `scale`), scale, level (the BASE: the rapid rating the brain plays at, solved under the style's traits), true (the listed rating as rapid), engine, type (= style), trick, opening, cfg (a MyBots cfg, null when my-bots.js is not loaded),
//       char: { n, e, k, type, trick, eng, cfg } }  the ChessBots.R shape, for BotMove.resolve / BotMove.charFor-style callers (an old-cast bot keeps its saved tuning through k); cfg = the same cfg: BotMove.resolve gives the brain its traits
//     Play it:  BotMove.moveFor(eng, pos, { elo: s.level, char: s.char, engine: s.engine, ms })  (or BotMove.play(pos, { elo: s.level, style, engine: s.engine, ms }) for a bare engine move).
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const cats = [{ id: 'mythic', name: 'Mythic' }, { id: 'historic', name: 'Historic players' }, { id: 'modes', name: 'Game modes' }, { id: 'dragons', name: 'Dragons' }];
  /* rows: [id, name, elo, style, group, mark, bio, extra?]   (extra: boss, k, trick, years, opening) */
  const W1 = 'World 1', W2 = 'World 2', W3 = 'World 3';
  const mythic = [
    ['bubbles', 'Bubbles', 25, 'plain', W1, 'Bu', 'A little bubble spirit that has just learned how the pieces move.', { k: 100 }],
    ['sprout', 'Sprout', 50, 'plain', W1, 'Sp', 'A tiny seedling that wiggles through its first games.', { k: 150 }],
    ['brownie', 'Brownie', 200, 'dropper', W1, 'Br', 'A Celtic house spirit who tidies the board and forgets which piece is which.'],
    ['fennel', 'Fennel', 275, 'scholar', W1, 'Fe', 'A young fox who knows one trick, the four-move queen attack on f7, and tries it nearly every game.', { k: 275, trick: 'scholar' }],
    ['kikimora', 'Kikimora', 350, 'backrankblind', W1, 'Ki', 'A Slavic swamp spirit who guards her cosy back row and forgets it has a window.'],
    ['puca', 'Puca', 425, 'grabber', W1, 'Pu', 'A Celtic shape-shifter who cannot resist grabbing whatever piece is loose.'],
    ['domovoi', 'Domovoi', 500, 'wall', W1, 'Do', 'A Slavic hearth spirit who builds a pawn wall and waits behind it.'],
    ['nisse', 'Nisse', 575, 'trader', W1, 'Ni', 'A Norse farm gnome who is always up for a fair swap.'],
    ['selkie', 'Selkie', 650, 'hopechess', W1, 'Se', 'A seal-folk from Orkney who plays on hope and the tide.'],
    ['kobold', 'Kobold', 800, 'scandikid', W1, 'Ko', 'A German mine sprite who answers the first move with a quick pawn jump.'],
    ['bannik', 'Bannik', 875, 'pinlover', W1, 'Ba', 'A Slavic bathhouse spirit who loves to pin things down in the steam.'],
    ['bridgetroll', 'Bridge Troll', 975, 'grinder', W1, 'Tr', 'A Norse troll under a bridge who grinds you down one slow move at a time.'],
    ['babayaga', 'Baba Yaga', 1300, 'viper', W1, 'BY', 'The Slavic witch of the hut on chicken legs: the big bad of World 1.', { boss: true }],
    ['harpy', 'Harpy', 1050, 'hustler', W2, 'Ha', 'A Greek wind-spirit who swoops fast and hates waiting.'],
    ['gorgon', 'Gorgon', 1125, 'fortress', W2, 'Go', 'A Greek monster with a stony stare who turns the game to a locked fortress.'],
    ['satyr', 'Satyr', 1200, 'gambit', W2, 'Sa', 'A Greek forest reveller who throws a pawn away for a good time.'],
    ['minotaur', 'Minotaur', 1275, 'attacker', W2, 'Mi', 'The bull of the labyrinth: charges straight at your king.'],
    ['draugr', 'Draugr', 1350, 'ruygrinder', W2, 'Dr', 'A Norse undead warrior who never tires and never lets go.'],
    ['grendel', 'Grendel', 1425, 'overpresser', W2, 'Gr', 'The Anglo-Saxon marsh monster who presses too hard and sometimes breaks.'],
    ['theseus', 'Theseus', 1500, 'bishoppair', W2, 'Th', 'The Greek hero who loves two bishops sweeping the long diagonals.'],
    ['cuchulainn', 'Cuchulainn', 1575, 'kidstormer', W2, 'Cu', 'An Irish hero of the hound, a fierce young attacker.'],
    ['beowulf', 'Beowulf', 1650, 'egwizard', W2, 'Be', 'The Geatish hero who wins the endgame with his bare hands.'],
    ['sphinx', 'Sphinx', 1725, 'calculator', W2, 'Sx', 'An Egyptian riddler who calculates every line before she answers.'],
    ['gilgamesh', 'Gilgamesh', 1800, 'prepmonster', W2, 'Gi', 'The Mesopotamian king who prepares every line to the end.'],
    ['ilya', 'Ilya Muromets', 1875, 'nimzostrat', W2, 'IM', 'A Slavic folk hero who plays slow, strong, positional chess.'],
    ['hydra', 'Hydra', 1950, 'hustler', W2, 'Hy', 'A Greek many-headed beast: cut off one threat and two more appear.'],
    ['fenrir', 'Fenrir', 2100, 'attacker', W2, 'Fn', 'The great wolf of Norse myth: the big bad of World 2.', { boss: true }],
    ['heracles', 'Heracles', 2250, 'egwizard', W3, 'He', 'A Greek demigod of twelve labours who never gives up a hard ending.'],
    ['achilles', 'Achilles', 2400, 'viper', W3, 'Ac', 'A Greek demigod, fast and deadly, with one weak spot.'],
    ['sigurd', 'Sigurd', 2550, 'nimzostrat', W3, 'Si', 'A Norse dragon-slayer who plays calm, deep chess.'],
    ['perseus', 'Perseus', 2650, 'prepmonster', W3, 'Pe', 'A Greek demigod who comes prepared with a mirror for every trap.'],
    ['anubis', 'Anubis', 2800, 'calculator', W3, 'An', 'The Egyptian guide of the dead, weighing every move.'],
    ['thoth', 'Thoth', 2900, 'nimzostrat', W3, 'To', 'The Egyptian god of writing and wisdom, who plans many moves ahead.'],
    ['marduk', 'Marduk', 3000, 'prepmonster', W3, 'Ma', 'The Mesopotamian storm-king who slew the sea dragon.'],
    ['odin', 'Odin', 3100, 'calculator', W3, 'Od', 'The Norse all-father, who gave an eye for wisdom.'],
    ['zeus', 'Zeus', 3200, 'calculator', W3, 'Ze', 'The Greek king of the gods at full engine strength: the big bad of World 3.', { boss: true }],
  ];
  const dragons = [
    ['dragon-cinder', 'Cinder', 500, 'grabber', 'Dragons', 'Ci', 'A young ember dragon who snaps up any loose piece.'],
    ['dragon-glacier', 'Glacier', 1000, 'fortress', 'Dragons', 'Gl', 'An ice dragon who freezes the position into a fortress.'],
    ['dragon-verdant', 'Verdant', 1500, 'viper', 'Dragons', 'Ve', 'A forest dragon who coils and strikes from the shadows.'],
    ['dragon-stormcall', 'Stormcall', 2000, 'nimzostrat', 'Dragons', 'St', 'A storm dragon who builds slowly, then breaks the sky.'],
    ['dragon-obsidian', 'Obsidian', 2500, 'prepmonster', 'Dragons', 'Ob', 'A volcanic dragon who arrives with every line prepared.'],
    ['dragon-aurelian', 'Aurelian', 3000, 'calculator', 'Dragons', 'Au', 'An old golden dragon who calculates like a machine.'],
  ];
  /* historic: elo = classical (FIDE-style) strength at the peak, years = the playing years. All simulated: they play in the style of, they are not the players. */
  const historic = [
    ['anderssen', 'Adolf Anderssen', 2600, 'gambit', '1850-1879', 'Ad', 'Plays in the style of the German master of the Immortal Game: a bold attacker who gives up pieces.', { years: '1851-1878', opening: 'gambit' }],
    ['morphy', 'Paul Morphy', 2650, 'kingwalker', '1850-1879', 'Mo', 'Plays in the style of the American prodigy: quick development and open lines.', { years: '1857-1859', opening: 'kingwalker' }],
    ['steinitz', 'Wilhelm Steinitz', 2650, 'wall', '1880-1899', 'WS', 'Plays in the style of the first world champion: slow, solid, positional.', { years: '1866-1894', opening: 'ruygrinder' }],
    ['lasker', 'Emanuel Lasker', 2720, 'hustler', '1900-1919', 'EL', 'Plays in the style of the long-reigning champion: practical, tough, hard to beat.', { years: '1894-1921', opening: 'cantconvert' }],
    ['capablanca', 'Jose Capablanca', 2725, 'egwizard', '1920-1939', 'JC', 'Plays in the style of the Cuban natural: clean, simple, strong in the ending.', { years: '1909-1927', opening: 'ruygrinder' }],
    ['alekhine', 'Alexander Alekhine', 2720, 'attacker', '1920-1939', 'AA', 'Plays in the style of the great attacker: sharp, deep combinations.', { years: '1921-1946', opening: 'scandikid' }],
    ['botvinnik', 'Mikhail Botvinnik', 2730, 'nimzostrat', '1940-1959', 'MB', 'Plays in the style of the patriarch of Soviet chess: prepared, strategic, scientific.', { years: '1938-1963', opening: 'nimzostrat' }],
    ['tal', 'Mikhail Tal', 2705, 'viper', '1940-1959', 'MT', 'Plays in the style of the magician from Riga: wild sacrifices and tricky attacks.', { years: '1957-1969', opening: 'viper' }],
    ['petrosian', 'Tigran Petrosian', 2640, 'fortress', '1960-1979', 'TP', 'Plays in the style of Iron Tigran: safe, patient, nearly impossible to hurt.', { years: '1952-1978', opening: 'london' }],
    ['fischer', 'Bobby Fischer', 2785, 'ruygrinder', '1960-1979', 'BF', 'Plays in the style of the American champion: clear, hard-hitting, perfect technique.', { years: '1958-1972', opening: 'ruygrinder' }],
    ['karpov', 'Anatoly Karpov', 2780, 'grinder', '1980-1999', 'AK', 'Plays in the style of the Soviet python: squeezes you slowly until you run out of room.', { years: '1975-1990', opening: 'grinder' }],
    ['kasparov', 'Garry Kasparov', 2851, 'prepmonster', '2000-2009', 'GK', 'Plays in the style of the Russian giant: deep preparation and fierce energy.', { years: '1985-2005', opening: 'prepmonster' }],
  ];
  /* modes: group = the mode's visible name (Café, School, Career, Night Express) */
  const modes = [
    ['cafe-gus', 'Old Gus', 400, 'trader', 'Café', 'OG', 'A friendly café regular who trades pieces over a long coffee.'],
    ['cafe-celeste', 'Madame Celeste', 1500, 'petroffmirror', 'Café', 'MC', 'The café table champion, calm and very even.'],
    ['school-pip', 'Pip the First-Year', 325, 'forkmagnet', 'School', 'Pi', 'A shy first-year who loves knight jumps.'],
    ['school-ryo', 'Ryo the Rival', 1120, 'viper', 'School', 'Ry', 'The proud, fast top of the class.'],
    ['career-rookie', 'Local Rookie', 900, 'endgameslipper', 'Career', 'LR', 'A club newcomer in a first local event.'],
    ['career-seed', 'Top Seed', 2200, 'prepmonster', 'Career', 'TS', 'The top seed of the season finals, well prepared.'],
    ['express-porter', 'Night Porter', 600, 'timetrouble', 'Night Express', 'NP', 'A sleepy porter who runs short on time.'],
    ['express-conductor', 'The Conductor', 1900, 'hustler', 'Night Express', 'Co', 'A stern conductor who keeps the game right on schedule.'],
  ];
  /* pictures (optional): game-icons.net icons (CC BY 3.0) and public-domain portraits, credits in each vendor folder CREDITS.json; no pic = the monogram */
  const PORTRAITS = ['anderssen', 'morphy', 'steinitz', 'lasker', 'capablanca', 'alekhine'];
  const picOf = (cat, id) => cat === 'historic' ? (PORTRAITS.includes(id) ? '/web/vendor/bot-portraits/' + id + '.jpg' : null) : '/web/vendor/bot-icons/' + id + '.svg';
  const mk = (cat, scale) => r => Object.assign({ id: r[0], name: r[1], cat, elo: r[2], scale: scale || 'rapid', engine: 'auto', style: r[3], bio: r[6], group: r[4], mark: r[5] }, picOf(cat, r[0]) ? { pic: picOf(cat, r[0]) } : {}, r[7]);
  const bots = [].concat(mythic.map(mk('mythic')), dragons.map(mk('dragons')), historic.map(mk('historic', 'classical')), modes.map(mk('modes')));
  const get = id => bots.find(b => b.id === id) || null;
  const list = cat => bots.filter(b => b.cat === cat).sort((a, b) => a.elo - b.elo);
  /* the rapid rating the engine plays at: the shown rating on its own scale, converted (Chess.rating), kept below the no-handicap 3200 unless the bot is the 3200 one */
  const levelOf = b => { const C = root.Chess; const r = b.scale !== 'rapid' && C && C.rating ? Math.round(C.rating(b.elo, b.scale, 'rapid')) : b.elo; return Math.max(25, Math.min(b.elo >= 3200 && b.scale === 'rapid' ? 3200 : 3199, r)); };
  /* the listed rating is the TRUE one: the style's traits (clamped to the warm limit, so no shipped bot is "too far") come from its Opponents type, and the base under them is solved (MyBots.baseFor) so it plays at its listed rating. Cached per bot and engine kind. */
  const bases = new Map();
  function spec(id) {
    const b = get(id); if (!b) return null; let level = levelOf(b); const M = root.MyBots, listed = level;   // listed = the true rapid rating; level = the base the brain gets
    let cfg = null; if (M && M.newCfg && root.Opponents) {
      cfg = M.newCfg(b.style); if (b.opening && b.opening !== b.style) cfg.book = M.newCfg(b.opening).book; cfg = M.normCfg(Object.assign(cfg, { from: b.style, rating: Math.min(b.elo, 3000), up: Math.max(0, b.elo - 3000), scale: b.scale, engine: b.engine }));
      const C = root.Chess, hot = C && C.BRAIN && C.BRAIN.trait ? C.BRAIN.trait.warm : 0; if (hot) Object.keys(cfg.trait).forEach(k => { cfg.trait[k] = Math.max(-hot, Math.min(hot, cfg.trait[k])); });   // the warm limit (300 a trait, so the spread max - min stays within spreadWarm 600; Nov 20, method review item 4: was hot 600, phase spreads up to 900 have no human twin)
      if (listed < 3200 && M.baseFor && C && C.rating) {
        const kind = M.engKind(cfg), key = id + '|' + kind; if (!bases.has(key)) { const r0 = M.baseFor(listed, cfg.trait, kind); bases.set(key, r0.reach ? null : r0.base); }   // shortcut: a rating the traits cannot reach (the top of the scale) plays plain, the listing wins over the style's weak spot
        if (bases.get(key) === null) Object.keys(cfg.trait).forEach(k => { cfg.trait[k] = 0; });
        const base = bases.get(key) === null ? listed : bases.get(key), r = b.scale !== 'rapid' ? Math.round(C.rating(base, 'rapid', b.scale)) : base; cfg.rating = Math.min(3000, r); cfg.up = Math.max(0, r - 3000); cfg = M.normCfg(cfg); level = M.levelOf(cfg);
      }
    }
    return { id: b.id, name: b.name, elo: b.elo, scale: b.scale, level, true: listed, engine: b.engine, type: b.style, trick: b.trick, opening: b.opening, cfg,
      char: { n: b.name, e: b.elo, k: b.k !== undefined ? b.k : b.elo, sc: b.scale, type: b.style, trick: b.trick, eng: b.engine, cfg } };   // cfg: BotMove.resolve plays its traits (style.trait) at this base
  }
  root.BotRoster = { cats, bots, list, get, spec };
})();
