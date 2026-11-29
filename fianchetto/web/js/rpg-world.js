// rpg-world.js: RPG mode logic with no screen (runs in node: tools/rpg-world-test.js). Sets window.RpgWorld. Load before rpg-town.js.
// Character level comes from the real skill levels (Progression.totalLevel(), 12 skills): no second XP system. levelNeed(L) = total skill level needed.
// Hero save (store 'rpg-hero', made by fresh(), cleaned by migrate()): { v, gold, equip { slot: gearId }, bought { id: t }, title, wins { npcId: n }, log [{ npc, res, t }], story { ch: chapters done, start: t (0 = not started) }, claimed { questId: t }, stats, seen { level, gear [] } (for the level-up / new gear notes) }
//   Gold is the only RPG-only reward (fights, chapters, side quests). Gear unlocks: { level } | { ch } (chapters done) | { win: npcId } | { price } (buy in a shop) | { quest: questId } (side quest claimed).
//   Chapter tasks: { t: 'tool', tool, n } counted with ModeTools.count(tool, story.start) (deps.count), or { t: 'win', npc, n } fights won since story.start (hero.log).
//   Gates on map exits: need { ch, level, skills: [{ skill, level }] }: open when (story.ch >= ch OR level >= level) AND every skill is at its level.
// SKILLS ARE THE CORE (RuneScape style): the 12 Progression skills gate tile gates (bridges, thorns, runes), chests, gear (to wear), chapter starts and some doors. A skill level is read through lv(skillId) -> level (Progression.level in the app).
//   Map extras: gates [{ id, cells, need { skill, level }, kind, label, hint }], chests [{ id, x, y, need?, gold, text }], stones [{ id, name, x, y }] (fast travel, attuned by visiting), signs.
//   Hero extras: chests { id: t }, stones { id: t }, visited { map: t }, fog { map: packed explored bits }, seen.skills { skill: level last shown } (level-up fanfares).
// GATE LEVELS are set in ONE place: GATE_TABLE (below). The maps (web/rpg/build-maps.js), the signs and each chapter's `req` are all made from it. Also here: trainerOf, questReward, chapterReward, shadows (words shown before you take a quest).
// Round 5: storyArt(h) says what the story changes in the pictures (ghost ship, stolen chess sets, keep lamps, snow; rpg-art.js reads it), sketch(h, maps) is the Elder's sketch map (the four lairs as "?" on the Map tab).
(function (root) {
  const K = { lvBase: 12, lvMul: 3, lvPow: 1.6, lvMax: 40, goldPerElo: 25, firstMult: 2, bossMult: 3, drawFrac: 0.25, questGold: 15, logCap: 300 };
  try { if (root.BoardSense && root.BoardSense.addConfig) Object.assign(K, root.BoardSense.addConfig('rpg', K)); } catch (e) { }

  /* ----- level from total skill level ----- */
  const levelNeed = L => L <= 1 ? 0 : K.lvBase + Math.round(K.lvMul * Math.pow(L - 1, K.lvPow));
  const charLevel = total => { total = +total || 0; let L = 1; while (L < K.lvMax && levelNeed(L + 1) <= total) L++; return L; };
  const levelInfo = total => { total = +total || 0; const level = charLevel(total), max = level >= K.lvMax, from = levelNeed(level), to = max ? from : levelNeed(level + 1); return { level, total, from, to, max, frac: max ? 1 : Math.max(0, Math.min(1, (total - from) / (to - from))) }; };

  /* ----- titles ----- */
  const RANKS = [[1, 'Wanderer'], [3, 'Pawn Squire'], [6, 'Knight of Pawnford'], [10, "Bishop's Ward"], [15, 'Rook Warden'], [20, "Queen's Champion"], [30, 'Grandmaster of the Realm'], [40, 'Legend of Fianchetto']].map(a => ({ level: a[0], id: 'rank-' + a[0], label: a[1] }));
  const BOSS_TITLES = { bandit: 'Glade Breaker', captain: 'Tide Turner', darkbishop: 'Light of the Keep', greyking: "King's Bane" };
  const rankTitle = level => RANKS.filter(r => r.level <= level).pop() || RANKS[0];
  const titlesOwned = (h, level, prog) => RANKS.filter(r => r.level <= level).map(r => ({ id: r.id, label: r.label }))
    .concat(Object.keys(BOSS_TITLES).filter(id => h.wins[id]).map(id => ({ id: 'boss-' + id, label: BOSS_TITLES[id] })))
    .concat(h.story.ch >= CHAPTERS.length ? [{ id: 'story-end', label: 'Hero of the Realm' }] : [])
    .concat((prog || []).map(t => ({ id: 'prog-' + t.id, label: t.label })));
  const titleLabel = (h, level, prog) => { const t = h.title && titlesOwned(h, level, prog).find(x => x.id === h.title); return t ? t.label : rankTitle(level).label; };

  /* ----- gear (look = how the sprite draws it, see rpg-art.js) ----- */
  const SLOTS = ['hat', 'cloak', 'staff', 'board'];
  const GEAR = [
    { id: 'hat-cap', slot: 'hat', name: 'Feather Cap', look: 'cap', color: '#2e7d4f', unlock: { level: 3 } },
    { id: 'hat-straw', slot: 'hat', name: 'Straw Hat', look: 'straw', color: '#e2c35a', unlock: { price: 40 } },
    { id: 'hat-helm', slot: 'hat', name: 'Knight Helm', look: 'helm', color: '#b8c0cc', unlock: { win: 'bandit' } },
    { id: 'hat-tricorn', slot: 'hat', name: "Captain's Tricorn", look: 'tricorn', color: '#2b2b3a', unlock: { win: 'captain' } },
    { id: 'hat-wizard', slot: 'hat', name: 'Wizard Hat', look: 'wizard', color: '#4b3bb0', unlock: { level: 12 } },
    { id: 'hat-crown', slot: 'hat', name: 'Crown of Pawnford', look: 'crown', color: '#f2c230', unlock: { win: 'greyking' } },
    { id: 'cloak-travel', slot: 'cloak', name: 'Travel Cloak', color: '#7a5230', unlock: { level: 2 } },
    { id: 'cloak-forest', slot: 'cloak', name: 'Forest Cloak', color: '#2f6b35', unlock: { ch: 4 } },
    { id: 'cloak-sea', slot: 'cloak', name: 'Sea Cloak', color: '#2a5d9c', unlock: { price: 90 } },
    { id: 'cloak-shadow', slot: 'cloak', name: 'Shadow Cloak', color: '#3a2a4a', unlock: { ch: 8 } },
    { id: 'cloak-royal', slot: 'cloak', name: 'Royal Cloak', color: '#a02040', unlock: { level: 20 } },
    { id: 'staff-stick', slot: 'staff', name: 'Walking Stick', look: 'stick', color: '#8a5a2e', unlock: { level: 4 } },
    { id: 'staff-oak', slot: 'staff', name: 'Oak Staff', look: 'orb', color: '#6b4a24', gem: '#7fd36b', unlock: { quest: 'q-woods-smart' } },
    { id: 'staff-crozier', slot: 'staff', name: "Bishop's Crozier", look: 'crook', color: '#e8e0c8', gem: '#d8b040', unlock: { win: 'darkbishop' } },
    { id: 'staff-ice', slot: 'staff', name: 'Frost Staff', look: 'orb', color: '#9ab8d8', gem: '#bff0ff', unlock: { win: 'warden' } },
    { id: 'staff-star', slot: 'staff', name: 'Star Staff', look: 'orb', color: '#3a3a6a', gem: '#ffe14a', unlock: { level: 16 } },
    { id: 'board-pocket', slot: 'board', name: 'Pocket Board', color: '#c89a5a', dark: '#6b4423', unlock: { ch: 1 } },
    { id: 'board-travel', slot: 'board', name: 'Travel Board', color: '#e8d8b0', dark: '#4a7a3a', unlock: { price: 60 } },
    { id: 'board-oak', slot: 'board', name: 'Oak Board', color: '#d8b07a', dark: '#7a4a24', unlock: { level: 8 } },
    { id: 'board-marble', slot: 'board', name: 'Marble Board', color: '#f0f0f0', dark: '#6a6a7a', unlock: { level: 25 } },
    { id: 'board-gold', slot: 'board', name: 'Golden Board', color: '#ffe48a', dark: '#b8860b', unlock: { ch: 10 } },
    // skill-gated gear: owned by chest or shop, worn only at the skill level
    { id: 'hat-circlet', slot: 'hat', name: 'Eagle Circlet', look: 'crown', color: '#9ad0ff', unlock: { chest: 'ch-grove' }, need: { skill: 'vision', level: 30 } },
    { id: 'hat-scholar', slot: 'hat', name: "Scholar's Cap", look: 'wizard', color: '#2e6a8a', unlock: { price: 150 }, need: { skill: 'study', level: 25 } },
    { id: 'cloak-mist', slot: 'cloak', name: 'Mist Cloak', color: '#8aa0b8', unlock: { chest: 'ch-crypt' }, need: { skill: 'defence', level: 30 } },
    { id: 'cloak-frost', slot: 'cloak', name: 'Frost Cloak', color: '#bfe0f4', unlock: { price: 220 }, need: { skill: 'defence', level: 40 } },
    { id: 'staff-abacus', slot: 'staff', name: 'Abacus Staff', look: 'orb', color: '#8a5a2e', gem: '#ffcf4a', unlock: { chest: 'ch-pass' }, need: { skill: 'calculation', level: 30 } },
    { id: 'board-slate', slot: 'board', name: 'Slate Board', color: '#9aa6b4', dark: '#3a4452', unlock: { price: 120 }, need: { skill: 'tactics', level: 20 } },
    { id: 'board-ember', slot: 'board', name: 'Ember Board', color: '#f0b070', dark: '#8a2a18', unlock: { chest: 'ch-hermit' }, need: { skill: 'conversion', level: 35 } }
  ];
  const gearById = id => GEAR.find(g => g.id === id) || null;
  const npcName = id => { const M = root.RpgMaps || {}; for (const k in M) { const n = (M[k].npcs || []).find(x => x.id === id); if (n) return n.name; } return id; };
  const gearWhy = g => { const u = g.unlock; return u.chest ? 'Find the locked chest' + (g.need ? '' : '') + ' hidden in the world' : u.level ? 'Reach level ' + u.level : u.ch ? 'Finish chapter ' + u.ch + ' of the story' : u.win ? 'Beat ' + npcName(u.win) : u.price ? 'Buy for ' + u.price + ' gold' : u.quest ? 'A side quest reward' : 'Locked'; };
  const wearWhy = (g, lv) => g && g.need && lv && lv(g.need.skill) < g.need.level ? 'Wear it at ' + skillName(g.need.skill) + ' ' + g.need.level + ' (you have ' + lv(g.need.skill) + ')' : '';
  const canWear = (g, lv) => !g || !g.need || !lv || lv(g.need.skill) >= g.need.level;
  const has = (h, g, level) => { const u = g.unlock; return !!((u.level && level >= u.level) || (u.ch && h.story.ch >= u.ch) || (u.win && h.wins[u.win]) || (u.price && h.bought[g.id]) || (u.quest && h.claimed[u.quest]) || (u.chest && h.chests && h.chests[u.chest])); };
  const gearOwned = (h, level) => GEAR.filter(g => has(h, g, level)).map(g => g.id);
  const equip = (h, id, level, lv) => { const g = gearById(id); if (!g || !has(h, g, level) || !canWear(g, lv)) return false; h.equip[g.slot] = id; return true; };
  const unequip = (h, slot) => { delete h.equip[slot]; };
  const worn = (h, level, lv) => { const o = {}; SLOTS.forEach(s => { const g = gearById(h.equip[s]); if (g && g.slot === s && has(h, g, level) && canWear(g, lv)) o[s] = g.id; }); return o; };
  const buy = (h, id) => {
    const g = gearById(id); if (!g || !g.unlock.price) return { ok: false, why: 'Not for sale.' };
    if (h.bought[id]) return { ok: false, why: 'You have it already.' };
    if (h.gold < g.unlock.price) return { ok: false, why: 'You need ' + (g.unlock.price - h.gold) + ' more gold.' };
    h.gold -= g.unlock.price; h.bought[id] = 1; return { ok: true, why: '' };
  };

  /* ----- the story: 10 chapters across the regions ----- */
  const T = (tool, n, text) => ({ t: 'tool', tool, n, text }), Wn = (npc, text) => ({ t: 'win', npc, n: 1, text });
  // Each chapter: giver, before (why it matters, in the giver's words), after (the next step), why (one line of stakes for the Quests tab), tasks, gold.
  // The skills a chapter needs (req) are made from the gate table below: the gates on its road, plus any older fight need written here. Put a gate number in text as {g-id}: it is filled from the table.
  const CHAPTERS = [
    { id: 'c1', title: 'Shadows on the Board', map: 'town', giver: 'elder', gold: 20,
      why: 'Four shadows hold the roads. Until they fall, no trader or ship reaches Pawnford.',
      before: ['Traveller, you came at a bad time. Four shadows have fallen on the realm, and each one has shut a road.',
        "East, in Greenfile Woods, the bandit Grimble robs every traveller. South, in Port Castling, the ghost captain Brine blocks the harbour. North, in Bishop's Keep, the Black Bishop sits on the throne. And high above the woods, on Mount Zugzwang, the Grey King waits.",
        'Until they fall, no trader or ship reaches Pawnford, and we grow poorer every week. You can beat them, one by one. Once you start, my sketch map shows where each one hides (Map tab, M). But first show me your eyes are sharp.',
        'Your first step: solve three puzzles in the Tactics Dojo, the building north east of the fountain. Come back to me for 20 gold and a pocket board. Sir Knight will test you next.'],
      tasks: [T('puzzles', 3, 'Solve 3 puzzles')],
      after: ['Sharp eyes indeed. Take this pocket board: a hero should always carry one.', 'Now go and see Sir Knight, south west of the fountain. He will test your play, and the guards listen to him.'] },
    { id: 'c2', req: [{ skill: 'tactics', level: 6 }], title: 'The Sparring Match', map: 'town', giver: 'knight', gold: 25,
      why: 'The guards only open the east gate for a player who can fight.',
      before: ['So the Elder sent you. Puzzles are one thing, a real game is another.', 'The guards at the east gate listen to me. Beat me in a game and I will tell them to open the East Road to Greenfile Woods, where the bandit hides.', 'Talk to me again and pick Challenge when you are ready.'],
      tasks: [Wn('knight', 'Beat Sir Knight in a game')],
      after: ['Well fought! The east road is open. The gate is at the far east end of the main street.', 'Now find Ranger Mabel in Greenfile Woods. Follow the East Road all the way east. She knows where the bandit hides.'] },
    { id: 'c3', req: [{ skill: 'vision', level: 6 }], title: 'Into Greenfile Woods', map: 'woods', giver: 'ranger', gold: 30,
      why: 'Grimble robs travellers on the East Road. He only fears players who see the whole board.',
      before: ['You are the one the knight spoke of? Good.', 'Grimble has robbed every traveller on the East Road, so the traders now avoid Pawnford. He only fears players who see the whole board.', 'Train your board sense in my hut, the building just north of here. Then beat Hunter Hal in the south clearing to prove you can track a plan.'],
      tasks: [T('boardsense', 2, 'Play 2 Board Sense games'), Wn('hunter', 'Beat Hunter Hal')],
      after: ['Hal says you play like a fox. That will do.', 'Grimble hides in the glade in the far north east, behind the Whispering Thicket. The vines hide every turn of the trail, so you must see far: Vision {g-thicket}. Train it, then come back to me.'] },
    { id: 'c4', req: [{ skill: 'tactics', level: 12 }], title: 'The Glade Rook', map: 'woods', giver: 'ranger', gold: 50,
      why: 'Grimble keeps every chess set he stole. Beat him and the travellers get them back.',
      before: ['Grimble the Glade Rook sits in the north east glade with every chess set he stole.', 'Beat him and the woods are free again. The travellers get their sets back, and the traders will come back to Pawnford.', 'The way is the Whispering Thicket, the vine trail that runs north from the main path.'],
      tasks: [Wn('bandit', 'Beat Grimble the Glade Rook')],
      after: ['You did it! The travellers get their sets back.', 'Wear this forest cloak with pride. Now Port Castling needs you: Captain Brine and his ghost ship have shut the harbour. Take the Coast Road south from Pawnford and find Harbourmaster Nell.'] },
    { id: 'c5', req: [{ skill: 'openings', level: 6 }], title: 'Port Castling', map: 'port', giver: 'harbour', gold: 40,
      why: 'The ghost ship has shut the harbour: no fish, no trade, no ship leaves.',
      before: ['A hero from the woods? Then listen. Captain Brine and his ghost ship block the harbour. No fish, no trade, no ship in or out.', 'He plays old sea openings and grinds long endgames. Study openings twice and practise an endgame in the Chart Room, the building just north of here, before you face him.'],
      tasks: [T('openings', 2, 'Study openings 2 times'), T('endgames', 1, 'Practise an endgame')],
      after: ['You know the charts now. Captain Brine waits at the end of the east dock.', 'But the dock is broken. Its planks only hold a sailor who knows old openings: Openings {g-dock}. Train it, then come back to me.'] },
    { id: 'c6', req: [{ skill: 'clock', level: 8 }], title: 'The Ghost Captain', map: 'port', giver: 'harbour', gold: 60,
      why: 'Beat Brine and the ghost ship sails away. The harbour opens again.',
      before: ['The tide is right. Walk to the end of the east dock, south east of the pier, and challenge Captain Brine.', 'If you win, the ghost ship sails away and Port Castling lives again.'],
      tasks: [Wn('captain', 'Beat Captain Brine')],
      after: ['The ghost ship sails away into the fog. Ships can leave again!', "Word came from the north: the keep needs you. The Black Bishop sits on the throne and the guards follow him. Walk back up the Coast Road to Pawnford, then take the King's Road north to Bishop's Keep and find Castellan Oswin.", 'The keep portcullis only opens for a scholar: Study {g-portcullis}. Train it first.'] },
    { id: 'c7', title: "The Bishop's Keep", map: 'keep', giver: 'castellan', gold: 50,
      why: 'The Black Bishop holds the keep. His guards follow him until you prove yourself.',
      before: ['The Black Bishop took the throne room and the guards follow him now. I keep the last few loyal ones together.', 'Prove you are one of us. Read in the Keep Library, the building west of here, and look back at one of your own games in the War Room, east of here. Then beat Guard Brann in the courtyard, south of the portcullis.'],
      tasks: [T('books', 1, 'Read in a library book'), T('review', 1, 'Review a game'), Wn('guard', 'Beat Guard Brann')],
      after: ['Brann stands aside. He never liked the Bishop anyway.', 'The throne room is up the red carpet, behind a rune door. It only opens for those who judge a position well: Evaluation {g-throne}. Train it, then come back to me.'] },
    { id: 'c8', req: [{ skill: 'structure', level: 12 }], title: 'The Long Diagonal', map: 'keep', giver: 'castellan', gold: 75,
      why: 'The Black Bishop rules the keep. Beat him and the guards are free again.',
      before: ['The Black Bishop waits on his throne, up the red carpet. He loves long diagonals and hates closed centres.', 'Beat him and the keep is ours again.'],
      tasks: [Wn('darkbishop', 'Beat the Black Bishop')],
      after: ['The shadow lifts from the keep! Take this shadow cloak, it was his.', "Only the Grey King is left, on Mount Zugzwang. Go back down the King's Road to Pawnford, east along the East Road to Greenfile Woods, then follow the long trail at the north end of the woods up to Zugzwang Pass.", 'In the pass, a rope bridge needs Calculation {g-rope} and an ice ledge needs Defence {g-ice}. Train both first.'] },
    { id: 'c9', title: 'Mount Zugzwang', map: 'summit', giver: 'monk', gold: 60,
      why: 'A rushed mind loses to the Grey King. Calm hands come first.',
      before: ['Few climb this far. The Grey King has not lost in a hundred winters.', 'Calm your mind in the Monastery, the building next to me: do two Smart puzzles rounds and one puzzle rush. A rushed mind loses to zugzwang.'],
      tasks: [T('smart', 2, 'Do 2 Smart puzzles rounds'), T('rush', 1, 'Run a puzzle rush')],
      after: ['Your mind is clear. The Grey King waits in the hall at the top of the mountain, north of here.', 'His rune door opens for those who can convert any advantage: Conversion {g-greyrune}. Train it, then come back to me.'] },
    { id: 'c10', title: 'The Grey King', map: 'summit', giver: 'monk', gold: 120,
      why: 'The last shadow. When it falls, every road in the realm is free.',
      before: ['Go now. Climb to the top, north of here, and challenge the Grey King. Every move counts.', 'If you win, the last shadow leaves the realm.'],
      tasks: [Wn('greyking', 'Beat the Grey King')],
      after: ['The Grey King bows. The last shadow leaves the realm.', 'Pawnford will sing about you for years. Take the golden board: you are the Hero of the Realm.', 'The story is done, but every fighter will play you again, and your skills can still grow.'] }
  ];
  const chapter = h => CHAPTERS[h.story.ch] || null;
  const chapterReq = (h, lv) => { const c = chapter(h); if (!c || !c.req || !lv) return { ok: true, why: '' }; const miss = c.req.filter(r => lv(r.skill) < r.level); return miss.length ? { ok: false, why: 'Come back when you reach ' + needText(miss, lv) + '. Games and puzzles in the app train it.', miss } : { ok: true, why: '' }; };
  const chapterStarted = h => !!(chapter(h) && h.story.start);
  const startChapter = (h, now) => { if (!chapter(h) || h.story.start) return false; h.story.start = now; return true; };
  const winsSince = (h, npc, since) => h.log.filter(e => e.npc === npc && e.res === 'W' && e.t >= since).length;
  const chapterTasks = (h, deps) => { const c = chapter(h); if (!c) return []; const s = h.story.start;
    return c.tasks.map(t => { const raw = !s ? 0 : t.t === 'win' ? winsSince(h, t.npc, s) : deps && deps.count ? deps.count(t.tool, s) : 0, have = Math.min(t.n, raw); return { t: t.t, text: t.text, tool: t.tool, npc: t.npc, have, need: t.n, done: have >= t.n }; }); };
  const chapterReady = (h, deps) => chapterStarted(h) && chapterTasks(h, deps).every(t => t.done);
  // gives the chapter reward and moves on; returns { gold, chapter, gear: [ids that this chapter unlocks] } or null
  const finishChapter = (h, deps, now) => {
    const c = chapter(h); if (!c || !chapterReady(h, deps)) return null;
    h.gold += c.gold; h.story.ch++; h.story.start = 0; h.story.last = now;
    return { gold: c.gold, chapter: c, gear: GEAR.filter(g => g.unlock.ch === h.story.ch).map(g => g.id) };
  };

  /* ----- fights ----- */
  // res 'W' | 'D' | 'L'. Returns { gold, first, boss, gear: [newly unlocked ids], titles: [new titles] } or null when the npc has no bot.
  const fightResult = (h, npc, res, now) => {
    if (!npc || !npc.bot || !(npc.bot.elo > 0)) return null;
    const base = Math.round(npc.bot.elo / K.goldPerElo), first = res === 'W' && !h.wins[npc.id], boss = !!npc.boss;
    let gold = res === 'W' ? base * (first ? K.firstMult : 1) * (boss ? K.bossMult : 1) : res === 'D' ? Math.max(1, Math.round(base * K.drawFrac)) : 0;
    h.log.push({ npc: npc.id, res, t: now }); if (h.log.length > K.logCap) h.log.splice(0, h.log.length - K.logCap);
    h.stats.fights++; h.stats[res === 'W' ? 'wins' : res === 'D' ? 'draws' : 'losses']++;
    if (res === 'W') h.wins[npc.id] = (h.wins[npc.id] || 0) + 1;
    h.gold += gold;
    return { gold, first, boss, gear: first ? GEAR.filter(g => g.unlock.win === npc.id).map(g => g.id) : [], titles: first && BOSS_TITLES[npc.id] ? [{ id: 'boss-' + npc.id, label: BOSS_TITLES[npc.id] }] : [] };
  };
  const claimQuest = (h, qid, gold, now) => { if (h.claimed[qid]) return 0; h.claimed[qid] = now || 1; const g = gold == null ? K.questGold : gold; h.gold += g; return g; };

  /* ----- skills: names, needs, gates, chests, stones, fog, fanfares ----- */
  const SKILLS = ['vision', 'memory', 'calculation', 'tactics', 'defence', 'candidates', 'evaluation', 'structure', 'conversion', 'clock', 'openings', 'study'];
  const SKILL_NAMES = { vision: 'Vision', memory: 'Memory', calculation: 'Calculation', tactics: 'Tactics', defence: 'Defence', candidates: 'Candidates', evaluation: 'Evaluation', structure: 'Structure', conversion: 'Conversion', clock: 'Clock', openings: 'Openings', study: 'Study' };
  function skillName(id) { return SKILL_NAMES[id] || id; }
  const needList = n => !n ? [] : Array.isArray(n) ? n : [n];
  const needText = (need, lv) => needList(need).map(n => skillName(n.skill) + ' ' + n.level + (lv ? ' (you have ' + lv(n.skill) + ')' : '')).join(', ');
  const needsOk = (need, lv) => !lv || needList(need).every(n => lv(n.skill) >= n.level);
  // THE GATE TABLE: the one place where gate levels are set. Row = [gate id, skill, level, the chapters whose road crosses it].
  // build-maps.js makes every gate from it (and the signs that quote it); each chapter's `req` is made from it just below, so a chapter never asks for less than the wall on its road.
  // Levels use the app's skill curve: level 20 = 27 XP, 30 = 81, 40 = 224, 50 = 608, 60 = ~1650 (one round gives up to 30 XP). tools/rpg-test.js checks the table against the real maps.
  // The main road (a gate with chapters) is a gentle curve a normal player reaches by playing: 15, 18, 22, 28, 30, 32, 35. Only side gates and chests ask for more.
  const GATE_TABLE = [
    ['g-thicket', 'vision', 15, [4]], ['g-dock', 'openings', 18, [6]], ['g-portcullis', 'study', 22, [7, 8]], ['g-throne', 'evaluation', 28, [8]],
    ['g-rope', 'calculation', 30, [9, 10]], ['g-ice', 'defence', 32, [9, 10]], ['g-greyrune', 'conversion', 35, [10]],
    // side gates: no chapter needs them (shortcuts and hidden places)
    ['g-thorns-e', 'vision', 30, []], ['g-garden', 'vision', 32, []], ['g-boulder-s', 'structure', 35, []], ['g-vines-n', 'vision', 38, []], ['g-vault', 'vision', 40, []], ['g-grove', 'vision', 45, []], ['g-hermit', 'clock', 50, []]
  ];
  const GATES = {}; GATE_TABLE.forEach(([id, skill, level, ch]) => { GATES[id] = { id, skill, level, ch }; });
  const gateNeed = id => GATES[id] ? { skill: GATES[id].skill, level: GATES[id].level } : null;
  const mergeNeeds = (...lists) => { const out = []; lists.forEach(l => (l || []).forEach(n => { const o = out.find(x => x.skill === n.skill); if (o) o.level = Math.max(o.level, n.level); else out.push({ skill: n.skill, level: n.level }); })); return out; };
  const fillGates = s => s.replace(/\{(g-[\w-]+)\}/g, (a, id) => GATES[id] ? needText(gateNeed(id)) : a);
  CHAPTERS.forEach((c, i) => {
    c.road = GATE_TABLE.filter(r => r[3].includes(i + 1)).map(r => ({ id: r[0], skill: r[1], level: r[2] }));
    c.req = mergeNeeds(c.req, c.road); if (!c.req.length) delete c.req;
    c.before = c.before.map(fillGates); c.after = c.after.map(fillGates);
  });
  // what the story changes in the pictures (rpg-art.js reads this): { sets: Grimble still holds the stolen chess sets, ship: the ghost ship is in the bay, lit: the keep lamps are lit, snow: it still snows on the mountain }.
  // Each turns over when its chapter is done (chapters done = story.ch) or when its boss is beaten. Old saves just work: they only have story.ch and wins.
  const ART_STAGE = { sets: [4, 'bandit'], ship: [6, 'captain'], lit: [8, 'darkbishop'], snow: [10, 'greyking'] };
  const storyArt = h => { const ch = h.story.ch, w = h.wins || {}, done = k => ch >= ART_STAGE[k][0] || !!w[ART_STAGE[k][1]]; return { sets: !done('sets'), ship: !done('ship'), lit: done('lit'), snow: !done('snow') }; };
  // the Elder's sketch map: from the moment you take his story, the four lairs are marked on the Map tab ("?" until you reach the place). { on, open (some lair not found), lairs [{ id, role, map, found, beaten }] }
  const LAIR_ROLE = { bandit: 'The Bandit', captain: 'The Ghost Captain', darkbishop: 'The Black Bishop', greyking: 'The Grey King' };
  const sketch = (h, maps) => {
    const on = h.story.ch >= 1 || !!h.story.start; if (!on) return { on, open: false, lairs: [] };
    const lairs = []; Object.keys(BOSS_TITLES).forEach(id => { for (const k in maps || {}) if ((maps[k].npcs || []).some(n => n.id === id)) { lairs.push({ id, role: LAIR_ROLE[id], map: k, found: !!h.visited[k], beaten: !!h.wins[id] }); break; } });
    return { on, open: lairs.some(l => !l.found), lairs };
  };
  // who trains a skill (npc.trainer), and what a quest or chapter pays: shown before you take it
  const trainerOf = (skill, maps) => { for (const k in maps || {}) { const n = (maps[k].npcs || []).find(x => x.trainer === skill); if (n) return { id: n.id, name: n.name, map: k, mapName: maps[k].name, x: n.x, y: n.y }; } return null; };
  const questReward = q => ({ gold: q.gold == null ? K.questGold : q.gold, gear: GEAR.filter(g => g.unlock.quest === q.id).map(g => g.id) });
  const chapterReward = n => { const c = CHAPTERS[n - 1]; return c ? { gold: c.gold, gear: GEAR.filter(g => g.unlock.ch === n).map(g => g.id) } : null; };
  const shadows = h => { const list = Object.keys(BOSS_TITLES).map(id => ({ id, name: npcName(id), beaten: !!h.wins[id] })); return { done: list.filter(x => x.beaten).length, total: list.length, list }; };
  const GATE_TEXT = { bridge: 'The rope bridge sways and creaks. It will not hold you yet.', thorns: 'Thick thorns hide the path. You cannot see a way through yet.', hidden: 'Nothing here but a hedge.', rune: 'A rune glows on the door, but it does not open for you.', ice: 'The ice ledge is too slick to cross.', boulder: 'A huge boulder blocks the way. You do not know how to move it yet.', vines: 'Vines cover the gap. You cannot tell where the path goes.', gate: 'The gate is sealed by an old charm.' };
  // a tile gate or chest { need { skill, level } }: { ok, why }
  const skillGate = (g, lv) => { if (!g || !g.need || needsOk(g.need, lv)) return { ok: true, why: '' }; return { ok: false, why: (g.hint || GATE_TEXT[g.kind] || 'Something blocks the way.') + ' You need ' + needText(g.need, lv) + '.' }; };
  const gateCells = g => g.cells && g.cells.length ? g.cells : [[g.x, g.y]];
  // what changed at these levels: everything in the world that opens when `skill` goes from `from` to `to` (maps: name -> map)
  const skillUnlocks = (skill, maps) => {
    const out = [];
    Object.keys(maps || {}).forEach(k => { const m = maps[k];
      (m.gates || []).forEach(g => { needList(g.need).filter(n => n.skill === skill).forEach(n => out.push({ level: n.level, kind: 'gate', text: (g.label || g.kind) + ' (' + m.name + ')' })); });
      (m.chests || []).forEach(c => { needList(c.need).filter(n => n.skill === skill).forEach(n => out.push({ level: n.level, kind: 'chest', text: 'A locked chest (' + m.name + ')' })); });
      (m.doors || []).forEach(d => { if (d.need) needList(d.need.skills).filter(n => n.skill === skill).forEach(n => out.push({ level: n.level, kind: 'door', text: (d.label || 'A door') + ' (' + m.name + ')' })); });
    });
    GEAR.forEach(g => { if (g.need && g.need.skill === skill) out.push({ level: g.need.level, kind: 'gear', text: 'Wear ' + g.name }); });
    CHAPTERS.forEach((c, i) => (c.req || []).filter(n => n.skill === skill).forEach(n => out.push({ level: n.level, kind: 'chapter', text: 'Start chapter ' + (i + 1) + ': ' + c.title })));
    return out.sort((a, b) => a.level - b.level || (a.text < b.text ? -1 : 1));
  };
  // chests: opened once, remembered in h.chests
  const openChest = (h, c, lv, now) => {
    if (!c) return { ok: false, why: 'Nothing here.' };
    if (h.chests[c.id]) return { ok: false, done: true, why: 'The chest is empty.' };
    const sg = skillGate(c, lv); if (!sg.ok) return { ok: false, why: 'The lock hums and stays shut. You need ' + needText(c.need, lv) + '.' };
    h.chests[c.id] = now || 1; const gold = nonNeg(c.gold); h.gold += gold;
    return { ok: true, gold, text: c.text || '', gear: GEAR.filter(g => g.unlock.chest === c.id).map(g => g.id) };
  };
  // fast travel: a stone is attuned by visiting it; only attuned stones can be used
  const visitStone = (h, id, now) => { if (h.stones[id]) return false; h.stones[id] = now || 1; return true; };
  const stoneList = maps => { const out = []; Object.keys(maps || {}).forEach(k => ((maps[k] || {}).stones || []).forEach(s => out.push({ id: s.id, name: s.name, map: k, x: s.x, y: s.y, mapName: maps[k].name }))); return out; };
  const travelStones = (h, maps) => stoneList(maps).filter(s => h.stones[s.id]);
  const visitMap = (h, name, now) => { if (h.visited[name]) return false; h.visited[name] = now || 1; return true; };
  // old players: places they obviously saw already (story and fights), so the map and stones match what they did
  const inferVisited = (h, maps, now) => {
    const found = [];
    const seenAt = k => (maps[k] ? (maps[k].npcs || []).some(n => h.wins[n.id]) : false) || CHAPTERS.some((c, i) => c.map === k && h.story.ch > i);
    Object.keys(maps || {}).forEach(k => { if (!h.visited[k] && (k === 'town' || seenAt(k) || (h.story.ch >= 2 && ['road-e', 'woods'].includes(k) && h.story.ch > 2))) { h.visited[k] = now || 1; found.push(k); } });
    return found;
  };
  // explored tiles (the minimap fog): one byte per tile in memory, 6 bits per character when saved
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const fogNew = (w, h) => new Uint8Array(Math.max(0, w * h));
  const fogReveal = (f, w, h, cx, cy, r) => { let n = 0; for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r + 1 && !f[y * w + x]) { f[y * w + x] = 1; n++; } return n; };
  const fogPack = f => { let s = ''; for (let i = 0; i < f.length; i += 6) { let v = 0; for (let b = 0; b < 6; b++) v = (v << 1) | (f[i + b] ? 1 : 0); s += B64[v]; } return s; };
  const fogUnpack = (s, w, h) => { const f = fogNew(w, h); if (typeof s !== 'string') return f; for (let i = 0; i < s.length && i * 6 < f.length; i++) { const v = B64.indexOf(s[i]); if (v < 0) continue; for (let b = 0; b < 6; b++) if (i * 6 + b < f.length) f[i * 6 + b] = (v >> (5 - b)) & 1; } return f; };
  const fogCount = f => { let n = 0; for (let i = 0; i < f.length; i++) if (f[i]) n++; return n; };
  // skills that went up since the hero last looked: [{ skill, from, to }]. The first look only records the levels (no fanfare for old players).
  const skillNews = (h, lv) => { const out = []; SKILLS.forEach(id => { const now = Math.max(1, lv(id) || 1), was = h.seen.skills[id]; if (was != null && now > was) out.push({ skill: id, from: was, to: now }); h.seen.skills[id] = Math.max(was || 1, now); }); return out; };
  // where an old or new save puts the hero: { map, x, y, dir } to restore, or { map, spawn: true } for the map's arrival point (old saves used the small old maps)
  const startSpot = (raw, maps) => {
    if (!obj(raw) || typeof raw.map !== 'string' || !maps[raw.map]) return { map: 'town', spawn: true, dir: 'down' };
    const m = maps[raw.map];
    if (raw.v === 2 && Number.isInteger(raw.x) && Number.isInteger(raw.y) && raw.x >= 0 && raw.y >= 0 && raw.x < m.w && raw.y < m.h) return { map: raw.map, x: raw.x, y: raw.y, dir: DIRS.includes(raw.dir) ? raw.dir : 'down' };
    return { map: raw.map, spawn: true, dir: 'down' };
  };

  /* ----- gates, markers ----- */
  const gate = (need, h, level, lv) => {
    if (!need) return { ok: true, why: '' };
    const hasStory = need.ch != null || need.level != null, sk = needList(need.skills);
    if (!hasStory && !sk.length) return { ok: true, why: '' };
    const storyOk = !hasStory || (need.ch != null && h.story.ch >= need.ch) || (need.level != null && level >= need.level), skOk = !sk.length || needsOk(sk, lv);
    if (storyOk && skOk) return { ok: true, why: '' };
    const a = []; if (need.ch != null) a.push('finish chapter ' + need.ch + ' of the story'); if (need.level != null) a.push('reach level ' + need.level);
    return { ok: false, why: (!storyOk ? 'The guard shakes his head: "Come back when you ' + a.join(' or ') + '."' : 'The way is shut.') + (sk.length && !skOk ? ' You also need ' + needText(sk, lv) + '.' : '') };
  };
  // '!' = story or a finished quest waits here, '?' = a side quest to take, '' = nothing new. rec = this npc's 'rpg-quests' entry.
  const marker = (h, npc, rec, deps) => {
    const c = chapter(h); if (c && c.giver === npc.id && (!h.story.start || chapterReady(h, deps))) return '!';
    const q = npc.quest; if (!q) return '';
    if (!rec) return '?';
    if (!h.claimed[q.id] && deps && deps.count && deps.count(q.tool, rec.start) >= q.n) return '!';
    return '';
  };

  // what is new since the hero last looked: { level: new level or 0, gear: [new gear ids] }; marks them seen
  const news = (h, level) => { const out = { level: level > h.seen.level ? level : 0, gear: gearOwned(h, level).filter(id => !h.seen.gear.includes(id)) }; h.seen.level = Math.max(h.seen.level, level); h.seen.gear = h.seen.gear.concat(out.gear); return out; };

  /* ----- saves ----- */
  const fresh = () => ({ v: 1, gold: 0, equip: {}, bought: {}, title: null, wins: {}, log: [], story: { ch: 0, start: 0 }, claimed: {}, stats: { fights: 0, wins: 0, draws: 0, losses: 0 }, seen: { level: 1, gear: [], skills: {} }, chests: {}, stones: {}, visited: {}, fog: {} });
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  const nonNeg = x => Math.max(0, Math.floor(+x || 0));
  const migrate = raw => {
    const h = fresh(); if (!obj(raw)) return h;
    h.gold = nonNeg(raw.gold);
    if (obj(raw.equip)) SLOTS.forEach(s => { if (typeof raw.equip[s] === 'string' && gearById(raw.equip[s])) h.equip[s] = raw.equip[s]; });
    if (obj(raw.bought)) Object.keys(raw.bought).forEach(k => { if (gearById(k)) h.bought[k] = raw.bought[k]; });
    if (typeof raw.title === 'string') h.title = raw.title;
    if (obj(raw.wins)) Object.keys(raw.wins).forEach(k => { const n = +raw.wins[k]; if (n > 0) h.wins[k] = Math.floor(n); });
    if (Array.isArray(raw.log)) h.log = raw.log.filter(e => obj(e) && typeof e.npc === 'string' && /^[WDL]$/.test(e.res) && +e.t > 0).slice(-K.logCap);
    if (obj(raw.story)) { h.story.ch = Math.min(CHAPTERS.length, nonNeg(raw.story.ch)); h.story.start = nonNeg(raw.story.start); if (raw.story.last) h.story.last = nonNeg(raw.story.last); }
    if (obj(raw.claimed)) Object.keys(raw.claimed).forEach(k => { if (raw.claimed[k]) h.claimed[k] = raw.claimed[k]; });
    if (obj(raw.stats)) Object.keys(h.stats).forEach(k => { h.stats[k] = nonNeg(raw.stats[k]); });
    if (obj(raw.seen)) { h.seen.level = Math.max(1, nonNeg(raw.seen.level)); if (Array.isArray(raw.seen.gear)) h.seen.gear = raw.seen.gear.filter(id => gearById(id)); if (raw.seen.intro) h.seen.intro = 1; if (obj(raw.seen.skills)) SKILLS.forEach(k => { if (+raw.seen.skills[k] > 0) h.seen.skills[k] = Math.min(99, Math.floor(+raw.seen.skills[k])); }); }
    ['chests', 'stones', 'visited'].forEach(f => { if (obj(raw[f])) Object.keys(raw[f]).forEach(k => { if (raw[f][k]) h[f][k] = raw[f][k]; }); });
    if (obj(raw.fog)) Object.keys(raw.fog).forEach(k => { if (typeof raw.fog[k] === 'string' && raw.fog[k].length < 4000) h.fog[k] = raw.fog[k]; });
    return h;
  };
  const DIRS = ['down', 'up', 'left', 'right'];
  // the old 'rpg-save' { map, x, y } and the new one with dir; null when unusable
  const spot = (raw, maps) => { if (!obj(raw) || typeof raw.map !== 'string' || !(maps || []).includes(raw.map) || !Number.isInteger(raw.x) || !Number.isInteger(raw.y)) return null; return { map: raw.map, x: raw.x, y: raw.y, dir: DIRS.includes(raw.dir) ? raw.dir : 'down' }; };

  root.RpgWorld = { K, levelNeed, charLevel, levelInfo, RANKS, BOSS_TITLES, rankTitle, titlesOwned, titleLabel, SLOTS, GEAR, gearById, gearWhy, gearOwned, equip, unequip, worn, buy,
    CHAPTERS, chapter, chapterReq, chapterStarted, startChapter, chapterTasks, chapterReady, finishChapter, winsSince, fightResult, claimQuest, gate, marker, news, fresh, migrate, spot, DIRS,
    GATE_TABLE, GATES, gateNeed, trainerOf, questReward, chapterReward, shadows, storyArt, sketch,
    SKILLS, SKILL_NAMES, skillName, needList, needText, needsOk, GATE_TEXT, skillGate, gateCells, skillUnlocks, openChest, visitStone, stoneList, travelStones, visitMap, inferVisited, fogNew, fogReveal, fogPack, fogUnpack, fogCount, skillNews, startSpot, canWear, wearWhy };
})(typeof window !== 'undefined' ? window : globalThis);
