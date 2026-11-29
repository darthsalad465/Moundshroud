// rpg-town.js: the World (ChessMode 'rpg', a SPECIAL THEME: it draws the whole page). Walk a hero through Pawnford and the lands around it; the 12 Progression skills (levels 1-99) are the core:
// skill levels open bridges, paths, runes, chests, gear and story steps, so players train real skills by playing the app's games to go further.
// Needs (load before this file): rpg-maps.js (RpgMaps, built-in map copies), rpg-world.js (RpgWorld: skills, gates, chests, stones, gear, story, fights, saves), rpg-art.js (RpgArt: pixel art, light, animals, interiors).
// Maps are data: web/rpg/maps/<name>.json, made by web/rpg/build-maps.js (it also runs sync-maps.js, which refreshes the built-in copies in rpg-maps.js).
// Map: { name, w, h, rows[], legend { ch: { name, walk } }, spawn, pal, light ('day'|'cave'), ambient[], kind ('hub'|'region'|'road'|'hidden'), wm {x,y} (world map spot),
//   doors [{ x, y, label, tools[] | place ('palace'|'shop') | map+spawn (+ exit 'n'|'s'|'e'|'w', inner?, need { ch, level, skills[] }), interior }],
//   gates [{ id, cells, need { skill, level }, kind, label, hint, dir }]  shut tiles until the skill is high enough,  chests [{ id, x, y, need?, gold, text }],  stones [{ id, name, x, y }] (fast travel),  signs [{ x, y, title, text }],
//   npcs [{ id, name, glyph, look, x, y, lines[], offer, quest?, trainer? (skill id), bot? { elo, tc? }, boss?, shop?, wander? (radius), when? ('night'), rare? }] }
// RpgTown (pure, runs in node): parse, builtIn, mapNames, walkable, tileOk, move, path, stepToward, doorAt, npcAt, npcNear, interactNear, gateAt, refreshGates, wanderStep, isNight, questProgress, dirTo, trainers (TIERS, trainerFor, trainOptions, levelUpLine), links,
//   where things are (mapRoute, routeText, compass, spotOf, toolPlace, whereText), the quest tracker (questTarget, gateBlock, fastHint), the waystone ride at a chapter's end (rideTo) and the words shown before you take a quest (chapterBrief, questCard).
//   Round 6: typed duelists. npc.bot = { elo, type } where type is an Opponents id (web/js/opponents.js); the 10 `duel` spots each hold one npc (duelist: 1, duel: spot id) on the seat. Pure helpers: botSide, duelPlan (hint, lesson to learn first, trainer), duelAfter (its line, scouting report, lessons), lessonTip (the tracker's tip).
//   Round 5 map extras: duel [{ id, label, theme, x, y, tx, ty }] = marked spots for typed duelists: a chess table (tx, ty) with a seat (x, y); deco [{ k: 'pier', x, y, w, h }] = painted areas the art draws on the tiles.
// Saved in store 'rpg-save' { v: 2, map, x, y, dir } (old saves without v start at the map's arrival point); side quests 'rpg-quests'; the hero 'rpg-hero' (RpgWorld.migrate); a fight in progress 'rpg-fight'; options 'rpg-opts' { mute, time }.
// Screen: mount(root, ctx) with the shell's ctx (renderTool, open, playBot, leave...). HUD (level orb, gold, quest tracker, minimap), side panels (Skills, Gear, Quests, Map, Hero) in an RPG frame, in-world windows for buildings and fights.
// Self-checks: tools/rpg-test.js (maps, movement, gates, quests, trainers), tools/rpg-world-test.js (skills, gear, story, fights, saves), tools/rpg-art-test.js (art data).
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const builtIn = name => { const M = root.RpgMaps || {}; return M[name] ? JSON.parse(JSON.stringify(M[name])) : null; };
  const ORDER = ['town', 'road-e', 'woods', 'grove', 'road-s', 'port', 'crypt', 'road-n', 'keep', 'pass', 'summit', 'hermit'];   // list order; other maps after them
  const mapNames = () => Object.keys(root.RpgMaps || {}).sort((a, b) => ((ORDER.indexOf(a) + 1) || 99) - ((ORDER.indexOf(b) + 1) || 99) || (a < b ? -1 : 1));

  const parse = j => {
    if (!j || !j.w || !j.h || !Array.isArray(j.rows) || j.rows.length !== j.h || j.rows.some(r => typeof r !== 'string' || r.length !== j.w) || !j.legend) return null;
    const m = Object.assign({ npcs: [], doors: [], gates: [], chests: [], stones: [], signs: [], duel: [], deco: [], spawn: { x: 1, y: 1 }, pal: 'meadow', light: 'day', ambient: [], kind: 'region' }, j);
    m._gc = {}; m.gates.forEach(g => (g.cells || [[g.x, g.y]]).forEach(([x, y]) => { m._gc[y * m.w + x] = g; }));
    return m;
  };
  const night = h => { h = ((h % 24) + 24) % 24; return h >= 20.5 || h < 5.5; };
  const npcOn = (n, hour) => !n.when || (n.when === 'night' ? night(hour) : !night(hour));
  const npcAt = (m, x, y) => m.npcs.find(n => n.x === x && n.y === y && !n.hidden) || null;
  const doorAt = (m, x, y) => m.doors.find(d => d.x === x && d.y === y) || null;
  const chestAt = (m, x, y) => m.chests.find(c => c.x === x && c.y === y) || null, stoneAt = (m, x, y) => m.stones.find(c => c.x === x && c.y === y) || null, signAt = (m, x, y) => m.signs.find(c => c.x === x && c.y === y) || null;
  const objAt = (m, x, y) => chestAt(m, x, y) || stoneAt(m, x, y) || signAt(m, x, y);
  const adj1 = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
  const npcNear = (m, p) => m.npcs.find(n => adj1(n, p) && !n.hidden) || null;
  // what the hero can use from here: npc first, then chest, stone, sign. { t: 'npc'|'chest'|'stone'|'sign', o }
  const interactNear = (m, p, dir) => {
    const n = npcNear(m, p); if (n) return { t: 'npc', o: n };
    const found = [['chest', m.chests], ['stone', m.stones], ['sign', m.signs]].map(([t, l]) => l.filter(o => adj1(o, p)).map(o => ({ t, o }))).reduce((a, b) => a.concat(b), []);
    return found[0] || null;
  };
  const gateAt = (m, x, y) => (m._gc && m._gc[y * m.w + x]) || null;
  const gateOpen = (m, g) => !m._open || m._open[g.id] !== false;
  // sets which gates are open for the current skill levels (lv(skillId) -> level); returns the ids that just opened
  const refreshGates = (m, lv) => {
    const W = root.RpgWorld, was = m._open || {}, now = {}, fresh = [];
    m.gates.forEach(g => { now[g.id] = !W || W.skillGate(g, lv).ok; if (now[g.id] && was[g.id] === false) fresh.push(g.id); });
    m._open = now; return fresh;
  };
  const tileOk = (m, x, y) => { if (!(x >= 0 && y >= 0 && x < m.w && y < m.h)) return false; const g = gateAt(m, x, y); if (g) return gateOpen(m, g); return !!(m.legend[m.rows[y][x]] || {}).walk; };
  const walkable = (m, x, y) => tileOk(m, x, y) && !npcAt(m, x, y) && !objAt(m, x, y);
  const move = (m, p, dx, dy) => (Math.abs(dx) + Math.abs(dy) === 1 && walkable(m, p.x + dx, p.y + dy)) ? { x: p.x + dx, y: p.y + dy } : { x: p.x, y: p.y };
  // Breadth-first path (4 directions) as steps excluding the start; [] if already there, null if unreachable. An NPC or object tile may be the goal (the caller stops one short).
  const path = (m, from, to) => {
    if (!tileOk(m, to.x, to.y)) return null;
    const key = c => c.y * m.w + c.x, prev = new Map([[key(from), null]]); let q = [{ x: from.x, y: from.y }];
    while (q.length) {
      const nq = [];
      for (const c of q) {
        if (c.x === to.x && c.y === to.y) { const out = []; for (let k = c; prev.get(key(k)); k = prev.get(key(k))) out.unshift({ x: k.x, y: k.y }); return out; }
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const n = { x: c.x + dx, y: c.y + dy };
          if (prev.has(key(n)) || !(walkable(m, n.x, n.y) || (n.x === to.x && n.y === to.y && tileOk(m, n.x, n.y)))) continue;
          prev.set(key(n), c); nq.push(n);
        }
      }
      q = nq;
    }
    return null;
  };
  const stepToward = (m, from, to) => { const p = path(m, from, to); return p && p.length ? p[0] : null; };
  // a free walkable tile next to (x, y), nearest to `from`: where the hero lands after fast travel
  const spotNear = (m, x, y) => { for (let r = 1; r < 6; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (Math.max(Math.abs(i), Math.abs(j)) === r && walkable(m, X, Y) && !doorAt(m, X, Y)) return { x: X, y: Y }; } return null; };
  // one random step for a wandering npc: stays within `wander` tiles of home, never onto doors, stones, the hero or things, never next to a door
  const wanderStep = (m, n, rnd, hero) => {
    if (!n.wander) return null; if (n.hx == null) { n.hx = n.x; n.hy = n.y; }
    const near = c => m.doors.some(d => Math.abs(d.x - c.x) + Math.abs(d.y - c.y) <= 1) || m.stones.some(s => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) <= 1);
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: n.x + dx, y: n.y + dy })).filter(c => Math.abs(c.x - n.hx) + Math.abs(c.y - n.hy) <= n.wander && walkable(m, c.x, c.y) && !near(c) && !(hero && hero.x === c.x && hero.y === c.y));
    return opts.length ? opts[Math.floor(rnd() * opts.length) % opts.length] : null;
  };
  const questProgress = (q, rec, MT) => { const have = rec && MT ? Math.min(q.n, MT.count(q.tool, rec.start)) : 0; return { have, need: q.n, done: have >= q.n }; };
  const dirTo = (from, to) => { const dx = to.x - from.x, dy = to.y - from.y; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'up' : 'down'; };
  // how the maps join: [{ a, b, door }] one per exit door (for the world map)
  const links = maps => { const out = []; Object.keys(maps).forEach(k => (maps[k].doors || []).forEach(d => { if (d.map) out.push({ a: k, b: d.map, door: d }); })); return out; };
  // ----- where things are: roads between maps, places, the quest target (used by the tracker, quest cards and story text) -----
  // `maps` = RpgMaps-shaped data (the screen passes the live map in place of its built-in copy), `here` = { map, x, y }, a spot = { map, x, y, name }.
  const SIDE = { n: 'north', s: 'south', e: 'east', w: 'west' };
  const compass = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, ax = Math.abs(dx), ay = Math.abs(dy); if (ax + ay <= 3) return 'right here'; const v = ay * 2 < ax ? '' : dy < 0 ? 'north' : 'south', h = ax * 2 < ay ? '' : dx < 0 ? 'west' : 'east'; return v + (v && h ? ' ' : '') + h; };
  // the exit doors to walk through, as hops [{ from, to, door }] ([] = same map, null = no road)
  const mapRoute = (maps, from, to) => {
    if (!maps[from] || !maps[to]) return null; if (from === to) return [];
    const prev = { [from]: null }; let q = [from];
    while (q.length) { const nq = []; for (const k of q) for (const d of (maps[k].doors || [])) { if (!d.map || !maps[d.map] || d.map in prev) continue; prev[d.map] = { from: k, door: d }; if (d.map === to) { const out = []; for (let c = to; prev[c]; c = prev[c].from) out.unshift({ from: prev[c].from, to: c, door: prev[c].door }); return out; } nq.push(d.map); } q = nq; }
    return null;
  };
  const routeText = (hops, maps) => {
    if (!hops.length) return ''; const leg = h => (h.door.inner ? 'through the door to ' : (SIDE[h.door.exit] || 'on') + ' to ') + maps[h.to].name;
    return 'Go ' + (hops.length <= 4 ? hops : hops.slice(0, 3)).map(leg).join(', then ') + (hops.length > 4 ? ', then on to ' + maps[hops[hops.length - 1].to].name + ' (' + (hops.length - 3) + ' more places)' : '');
  };
  const spotOf = (maps, id) => { for (const k in maps) { const n = (maps[k].npcs || []).find(x => x.id === id); if (n) return { map: k, x: n.x, y: n.y, name: n.name, npc: n }; } return null; };
  // the nearest building (fewest road hops, then fewest steps) that offers a tool
  const toolPlace = (maps, here, tool) => {
    let best = null, bd = 1e9;
    Object.keys(maps).forEach(k => (maps[k].doors || []).forEach(d => { if (!(d.tools || []).includes(tool)) return; const r = mapRoute(maps, here.map, k); if (!r) return; const cost = r.length * 1000 + (r.length ? 0 : Math.abs(d.x - here.x) + Math.abs(d.y - here.y)); if (cost < bd) { bd = cost; best = { map: k, x: d.x, y: d.y, name: d.label }; } }));
    return best;
  };
  const whereText = (maps, here, spot) => {
    const hops = mapRoute(maps, here.map, spot.map); if (!hops) return ''; if (!hops.length) { const c = compass(here, spot); return c === 'right here' ? c : c + ' of here'; }
    const c = compass(hops[hops.length - 1].door.spawn, spot); return routeText(hops, maps).replace(/^Go /, 'go ') + ' (then ' + (c === 'right here' ? 'right by the entrance' : c + ' of the entrance') + ')';
  };
  // the story's next step: { kind: 'talk'|'train'|'task'|'turnin', title, todo, name, spot, hops, wp (the tile to walk to on THIS map: the person, the door, or the exit toward them), where, lock? { skill, level, have } } or null (story done)
  const questTarget = (h, deps, lv, maps, here) => {
    const W = root.RpgWorld, c = W.chapter(h); if (!c) return null;
    const title = 'Chapter ' + (W.CHAPTERS.indexOf(c) + 1) + ': ' + c.title, gv = spotOf(maps, c.giver); let kind = 'talk', spot = gv, todo = 'Talk to ' + (gv ? gv.name : c.giver), lock = null;
    if (!W.chapterStarted(h)) {
      const rq = W.chapterReq(h, lv);
      if (!rq.ok) { const need = rq.miss[0], tr = W.trainerOf(need.skill, maps); if (tr) { kind = 'train'; spot = tr; lock = { skill: need.skill, level: need.level, have: lv(need.skill) }; todo = 'Train ' + W.skillName(need.skill) + ' to level ' + need.level; } }
    } else {
      const k = W.chapterTasks(h, deps).find(x => !x.done);
      if (k) { kind = 'task'; spot = (k.t === 'win' ? spotOf(maps, k.npc) : toolPlace(maps, here, k.tool)) || gv; todo = k.t === 'win' ? k.text : k.text + ' (' + k.have + '/' + k.need + ')'; } else { kind = 'turnin'; todo = 'Report to ' + (gv ? gv.name : c.giver); }
    }
    const hops = spot && mapRoute(maps, here.map, spot.map); if (!spot || !hops) return null;
    return { kind, title, todo, name: spot.name, spot: { map: spot.map, x: spot.x, y: spot.y }, hops, wp: hops.length ? { x: hops[0].door.x, y: hops[0].door.y } : { x: spot.x, y: spot.y }, where: whereText(maps, here, spot), lock };
  };
  // closed skill gates on the way from `from` to `to` on this map (the map's gates must be refreshed for the hero's levels), in the order you reach them; [] when a way is open
  const gateBlock = (m, from, to) => {
    if (!m.gates.length || path(m, from, to)) return [];
    const was = m._open; m._open = {}; const p = path(m, from, to); m._open = was; if (!p) return [];
    const out = []; p.forEach(c => { const g = gateAt(m, c.x, c.y); if (g && !gateOpen(m, g) && !out.includes(g)) out.push(g); }); return out;
  };
  // less walking: when the next person in the story is on another map, the old waystone road can take you to that map's first waystone (offered at the end of a chapter). { map, name, stone, chapter } or null
  const rideTo = (h, maps, mapName) => {
    const W = root.RpgWorld, c = W.chapter(h); if (!c || c.map === mapName) return null; const m = maps[c.map], st = m && (m.stones || [])[0];
    return st ? { map: c.map, name: m.name, stone: { id: st.id, name: st.name, x: st.x, y: st.y }, chapter: c.title } : null;
  };
  // one line in the tracker when the target is on another map: a waystone you already touched on that map (fast travel), or a tip when the way is long
  const fastHint = (h, maps, here, spot) => {
    if (!spot || spot.map === here.map) return ''; const W = root.RpgWorld, d = s => Math.abs(s.x - spot.x) + Math.abs(s.y - spot.y);
    const st = W.travelStones(h, maps).filter(s => s.map === spot.map).sort((a, b) => d(a) - d(b))[0]; if (st) return 'Fast travel: Map tab (M), ' + st.name;
    const hops = mapRoute(maps, here.map, spot.map); return hops && hops.length >= 2 ? 'Tip: touch the waystones you pass, then fast travel back from the Map tab (M)' : '';
  };
  const payText = r => { const W = root.RpgWorld, gear = r.gear.map(id => W.gearById(id).name); return r.gold + ' gold' + (gear.length ? ' and the ' + gear.join(' and the ') : ''); };
  // a chapter before you start it: what to do, where, and the pay. [{ text, place, where }]
  const chapterBrief = (i, maps, here) => {
    const W = root.RpgWorld, c = W.CHAPTERS[i]; if (!c) return null;
    return { tasks: c.tasks.map(t => { const sp = t.t === 'win' ? spotOf(maps, t.npc) : toolPlace(maps, here, t.tool); return { text: t.text + (sp && sp.npc && sp.npc.bot ? ' (about ' + sp.npc.bot.elo + ')' : ''), place: sp ? sp.name : '', where: sp ? whereText(maps, here, sp) : '' }; }), reward: payText(W.chapterReward(i + 1)) };
  };
  // a side quest before you take it: the building, where it is, the pay and a reason
  const questCard = (q, maps, here) => { const W = root.RpgWorld, sp = toolPlace(maps, here, q.tool), r = W.questReward(q); return { place: sp ? sp.name : '', where: sp ? whereText(maps, here, sp) : '', gold: r.gold, reward: payText(r), ask: q.ask || '' }; };
  // Trainers: one NPC per skill (npc.trainer = skill id). Options come from Progression.trainedBy, best rate first; option i opens at TIERS[min(i,3)].
  const TIERS = [1, 10, 30, 60];
  const trainerFor = (m, skill) => m.npcs.find(n => n.trainer === skill) || null;
  const trainOptions = (list, lv) => (Array.isArray(list) ? list.slice().sort((a, b) => b.rate - a.rate) : []).map((g, i) => { const need = TIERS[Math.min(i, TIERS.length - 1)]; return { id: g.id, name: g.name, need, open: lv >= need }; });
  const levelUpLine = (rec, skill) => rec && rec.skill === skill ? 'You reached ' + (rec.name || skill) + ' level ' + rec.after + '. Well earned.' : '';
  // ----- typed opponents (round 6; docs/bots/OPPONENTS.md, web/js/opponents.js): every bot has bot.type. The World adds its own words around what Opponents says (hint, lessons) and names the trainer who teaches the lesson. -----
  // O = window.Opponents, passed in so node tests and a page without it both work; with no O (or no type) every helper gives null: the duel is then the plain duel it was.
  const oppOf = (n, O) => (O && n && n.bot && n.bot.type && O.get(n.bot.type)) || null;
  // the side the bot's own opening is for ('w' | 'b'; null = no book). The bot plays that side, so "she always plays the London" is always true.
  const botSide = t => { const top = a => (a || []).reduce((x, l) => Math.max(x, l.w || 1), 0), w = top(t.book && t.book.w), b = top(t.book && t.book.b); return !w && !b ? null : b > w ? 'b' : 'w'; };
  // which of the 12 skills a lesson trains (so the right trainer is named): openings and endings by kind, anything else by the type's main skill
  const refSkill = (ref, t) => ref && ref.kind === 'opening' ? 'openings' : ref && ref.kind === 'endgame' ? 'conversion' : (t.skills && t.skills[0]) || 'study';
  const SKILL_VERB = { vision: 'see the whole board', memory: 'remember it', calculation: 'calculate through it', tactics: 'spot and win with those tricks', defence: 'defend against that', candidates: 'find the right move', evaluation: 'judge those positions', structure: 'play against those pawns', conversion: 'finish those endings', clock: 'use your clock', openings: 'handle that opening', study: 'study it' };
  const trainerSpot = (skill, maps, here) => { const tr = root.RpgWorld.trainerOf(skill, maps); return tr ? Object.assign({}, tr, { skill, where: whereText(maps, here, tr) }) : null; };
  const tipRec = (n, t, ref, why) => ({ npc: n.id, name: n.name, ref, skill: refSkill(ref, t), why });
  // before a duel: { type, side, color (the HERO's colour), hint, ref (the lesson to learn first), trainer (who teaches it, with where), hi (its greeting), report (its weak spot, shown once you have met it), tip (a lesson with a done state, e.g. Start here: sets the tracker's tip when you meet it) }
  const duelPlan = (n, O, maps, here) => {
    const t = oppOf(n, O); if (!t) return null;
    const side = botSide(t), pg = O.preGame(t, side, n.name), ref = pg.prep[0] || null, plain = t.id === 'plain';
    return { type: t, side, color: side === 'w' ? 'black' : side === 'b' ? 'white' : 'random', hint: plain ? '' : pg.hint, ref: plain ? null : ref, trainer: ref && !plain ? trainerSpot(refSkill(ref, t), maps, here) : null,
      hi: plain ? '' : O.fill(t.lines.hi, n.name), report: plain ? '' : O.fill(t.weakText, n.name), tip: ref && !plain && ref.kind === 'start' ? tipRec(n, t, ref, O.fill(t.threatText, n.name)) : null };
  };
  // after a duel (res 'W' | 'D' | 'L'; first = the first game against it; isDone(ref) skips a lesson already done): { quote (its own line), report, reveal (news on the first game), lessons [{ ref, skill, verb, trainer }], tip }
  // Leif's rule: after a LOSS there are no lessons and no tip (nothing is pushed on the player); the lesson stays in the pre-duel dialogue and the scouting report.
  const duelAfter = (n, res, first, O, maps, here, isDone) => {
    const t = oppOf(n, O); if (!t) return null;
    const g = { result: res === 'W' ? 'win' : res === 'D' ? 'draw' : 'loss', firstGame: !!first, name: n.name };
    const a = O.after(t, g), plain = t.id === 'plain', lessons = plain || res === 'L' ? [] : a.lessons.filter(ref => !(isDone && isDone(ref))).map(ref => ({ ref, skill: refSkill(ref, t), verb: SKILL_VERB[refSkill(ref, t)], trainer: trainerSpot(refSkill(ref, t), maps, here) }));
    return { quote: res === 'W' ? t.lines.lose : res === 'L' ? t.lines.win : '', report: plain ? '' : a.report, reveal: !plain && a.reveal, lessons, tip: lessons[0] ? tipRec(n, t, lessons[0].ref, a.report) : null };
  };
  // the tracker's lesson tip from a saved record { npc, name, ref, skill, why }: null when there is no lesson or it is done (isDone(ref)); the trainer can be null (the lesson still shows)
  const lessonTip = (rec, maps, here, isDone) => {
    if (!rec || !rec.ref || !rec.ref.kind || (isDone && isDone(rec.ref))) return null;
    return { ref: rec.ref, name: rec.name || '', why: rec.why || '', trainer: rec.skill ? trainerSpot(rec.skill, maps, here) : null, verb: SKILL_VERB[rec.skill] || 'learn it' };
  };
  root.RpgTown = { TIERS, trainerFor, trainOptions, levelUpLine, parse, builtIn, mapNames, ORDER, walkable, tileOk, move, path, stepToward, spotNear, wanderStep, questProgress, dirTo, doorAt, npcAt, npcNear, interactNear, chestAt, stoneAt, signAt, gateAt, gateOpen, refreshGates, isNight: night, npcOn, links, compass, mapRoute, routeText, spotOf, toolPlace, whereText, questTarget, gateBlock, rideTo, fastHint, chapterBrief, questCard, botSide, duelPlan, duelAfter, lessonTip };

  /* ================= the screen (browser only) ================= */
  const P = 16, STEP = 150, KEY = 'rpg-save', QKEY = 'rpg-quests', LKEY = 'rpg-lastlevel', HKEY = 'rpg-hero', FKEY = 'rpg-fight', OKEY = 'rpg-opts';
  const store = () => root.ChessApp && root.ChessApp.store;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  try { const bus = root.ChessApp && root.ChessApp.bus; if (bus && bus.on) bus.on('prog:levelUp', e => { const s = store(); if (s && e && e.skill) { const all = s.get(LKEY, null) || {}; all[e.skill] = { skill: e.skill, name: e.name, after: e.after }; s.set(LKEY, all); } }); } catch (e) { /* no bus: no level-up line */ }
  const maps = {};
  const loadMap = async name => {
    if (maps[name]) return maps[name];
    let m = null;
    try { const r = await fetch('/web/rpg/maps/' + encodeURIComponent(name) + '.json'); if (r.ok) m = parse(await r.json()); } catch (e) { /* no server: built-in copy */ }
    m = m || parse(builtIn(name)); if (m) maps[name] = m; return m;
  };
  const F = 'font-family:"Trebuchet MS",Georgia,serif';
  const FRAME = 'background:linear-gradient(180deg,#4a3b25,#33281a);border:2px solid #0d0904;box-shadow:inset 0 0 0 2px #9a7c42,inset 0 0 0 4px #17100a,inset 0 0 14px #000b,0 3px 10px #000a';
  const CSS = 'html[data-mode=rpg]{--fab-bg:#3b2d17;--fab-fg:#f2d27a;--fab-bd:#c8a858;--fab-radius:50%}html[data-mode=rpg] #mf-root{--bg:#2a2014;--panel:#3a2c1a;--panel2:#33281a;--line:#6a5430;--text:#f1e3c0;--mute:#cdbd94;--acc:#d8a840;--onacc:#2a1a06;--sqL:#e6d3a0;--sqD:#6f8040}@media (min-width:761px){html[data-mode=rpg]{--fab-r:318px}}html[data-mode=rpg] #look-fab{box-shadow:inset 0 0 0 2px #17100a,0 2px 8px #000a;background:radial-gradient(circle at 35% 30%,#6a5330,#2e2212)}' +
    '.rw{position:absolute;inset:0;display:flex;overflow:hidden;background:#0c0a07;color:#f1e3c0;' + F + ';font-size:14px;user-select:none}.rw *{box-sizing:border-box}.rw button{font:inherit;cursor:pointer;color:inherit}' +
    '.rw-stage{position:relative;flex:1;min-width:0;overflow:hidden;background:#111}.rw-stage>canvas{position:absolute;left:0;top:0;image-rendering:pixelated;image-rendering:crisp-edges;outline:none;touch-action:manipulation}.rw-stage>canvas.rw-ui{image-rendering:auto;pointer-events:none;width:100%;height:100%}' +
    '.rw-hud{position:absolute;left:8px;top:8px;display:flex;gap:8px;align-items:center;pointer-events:none}.rw-orb{position:relative;width:58px;height:58px;border-radius:50%;background:conic-gradient(#7fd36b var(--p,0%),#241a0e 0);padding:5px;box-shadow:0 0 0 2px #0d0904,0 0 0 4px #9a7c42,0 3px 8px #000a}' +
    '.rw-orb>div{width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#6a5330,#2a1e0e);display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;box-shadow:inset 0 0 6px #000}.rw-orb b{font-size:20px;color:#ffe48a;text-shadow:0 1px 2px #000}.rw-orb small{font-size:8px;letter-spacing:.08em;color:#d8c898}' +
    '.rw-id{' + FRAME + ';padding:5px 10px 6px;border-radius:6px;min-width:150px}.rw-name{font-weight:700;color:#ffe48a;font-size:13px;text-shadow:0 1px 1px #000}.rw-bar{height:7px;background:#17100a;border:1px solid #000;border-radius:3px;overflow:hidden;margin:3px 0}.rw-bar i{display:block;height:100%;background:linear-gradient(#a6ee8c,#4fa83a)}' +
    '.rw-gold{display:flex;align-items:center;gap:5px;font-size:13px}.rw-coin{width:11px;height:11px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff2a0,#e0a820 60%,#8a5a10);box-shadow:0 0 0 1px #3a2408}' +
    '.rw-region{position:absolute;left:50%;top:8px;transform:translateX(-50%);' + FRAME + ';padding:4px 18px;border-radius:5px;font-weight:700;letter-spacing:.04em;color:#ffe9b0;text-shadow:0 1px 2px #000;pointer-events:none;white-space:nowrap}.rw-region small{display:block;font-weight:400;font-size:10px;color:#cdbd94;text-align:center;letter-spacing:.1em}' +
    '.rw-track{position:absolute;left:8px;top:78px;max-width:270px;' + FRAME + ';padding:6px 10px;border-radius:6px;font-size:12px;line-height:1.35;cursor:pointer}.rw-track:hover{filter:brightness(1.15)}.rw-track b{color:#ffe48a}.rw-track .ok{color:#8fe27a}.rw-track small{color:#cdbd94}.rw-track:empty{display:none}.rw-tip{margin-top:5px;padding-top:4px;border-top:1px solid #6a5a34}.rw-tip a{color:#8fd8ff;text-decoration:underline;cursor:pointer}' +
    '.rw-route{margin:3px 0;font-size:12px;color:#cdbd94}.rw-route .on{color:#ffe48a;font-weight:700}.rw-route b{color:#ffe48a}' +
    '.rw-drops{position:absolute;right:14px;top:14px;text-align:right;pointer-events:none;z-index:70;display:flex;flex-direction:column;align-items:flex-end;gap:3px}.rw-drops div{animation:rwdrop 3.2s forwards;color:#fff;font-weight:700;text-shadow:0 1px 2px #000,0 0 6px #000;white-space:nowrap}.rw-drops span{color:#ffe14a}@keyframes rwdrop{0%{opacity:0;transform:translateY(14px)}12%{opacity:1;transform:none}80%{opacity:1}100%{opacity:0;transform:translateY(-22px)}}' +
    '.rw-chat{display:none;position:absolute;left:50%;transform:translateX(-50%);bottom:12px;width:min(640px,calc(100% - 20px));' + FRAME + ';padding:10px 14px 10px;border-radius:8px;z-index:30}.rw-chat .who{display:inline-block;margin:-20px 0 4px -6px;padding:2px 12px;background:linear-gradient(#6a2a1c,#431a10);color:#ffe48a;font-weight:700;border:2px solid #0d0904;box-shadow:inset 0 0 0 1px #9a7c42;border-radius:4px}' +
    '.rw-chat .txt{margin:4px 0 8px;line-height:1.45;font-size:15px}.rw .rw-chat button,.rw .rw-btn{background:linear-gradient(#5a4830,#3a2c1a);border:1px solid #0d0904;box-shadow:inset 0 0 0 1px #8a6c38;border-radius:4px;padding:4px 12px;margin:0 6px 4px 0;color:#f1e3c0}.rw .rw-chat button:hover,.rw .rw-btn:hover{background:linear-gradient(#7a6040,#4a3a22)}.rw .rw-chat button.rwpri,.rw .rw-btn.pri{background:linear-gradient(#8a5a1c,#5a3a10);color:#fff2c0}.rw-btn[disabled]{opacity:.45;cursor:default}' +
    '.rw-toast{position:absolute;left:50%;top:60px;transform:translateX(-50%);display:flex;flex-direction:column;gap:4px;align-items:center;pointer-events:none;z-index:60}.rw-toast div{' + FRAME + ';color:#ffe9a8;border-radius:6px;padding:4px 14px;white-space:nowrap;animation:rwt 4.2s forwards}@keyframes rwt{0%{opacity:0;transform:translateY(-8px)}8%,85%{opacity:1;transform:none}100%{opacity:0}}' +
    '.rw-fade{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .2s;z-index:80}' +
    '.rw-fan{position:absolute;left:50%;top:14%;transform:translateX(-50%);z-index:90;pointer-events:none;display:flex;flex-direction:column;gap:8px;align-items:center}.rw-fan>div{' + FRAME + ';border-radius:10px;padding:12px 26px;text-align:center;animation:rwfan 5.5s forwards;min-width:260px}.rw-fan .ic{font-size:40px;line-height:1.1;filter:drop-shadow(0 0 8px #ffe14a)}.rw-fan h3{margin:2px 0;color:#ffe48a;font-size:20px;text-shadow:0 0 10px #f2a020,0 2px 2px #000}.rw-fan p{margin:2px 0;color:#e8dcb8;font-size:13px}.rw-fan .un{color:#8fe27a}' +
    '@keyframes rwfan{0%{opacity:0;transform:scale(.7)}8%{opacity:1;transform:scale(1.08)}14%{transform:scale(1)}88%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}' +
    '.rw-side{width:304px;flex:none;display:flex;flex-direction:column;' + FRAME + ';border-width:0 0 0 2px;padding:8px 8px 0;gap:6px;z-index:20}.rw-mmb{position:relative;display:flex;justify-content:center;align-items:center;min-height:90px;background:#0a0806;border:2px solid #0d0904;box-shadow:0 0 0 1px #9a7c42;border-radius:6px;padding:4px;overflow:hidden}.rw-mm{image-rendering:pixelated;max-width:100%;height:auto;max-height:170px}' +
    '.rw-mmn{position:absolute;left:6px;top:3px;font-size:11px;color:#ffe9b0;text-shadow:0 1px 2px #000;pointer-events:none}.rw-tabs{display:flex;gap:3px}.rw-tabs button{flex:1;padding:5px 0 4px;background:linear-gradient(#4a3a24,#2c2216);border:1px solid #0d0904;box-shadow:inset 0 0 0 1px #6a5430;border-radius:5px 5px 0 0;font-size:18px;line-height:1.1;position:relative}.rw-tabs button small{display:block;font-size:9px;color:#cdbd94;letter-spacing:.05em}.rw-tabs button.on{background:linear-gradient(#8a6a34,#5a4420);box-shadow:inset 0 0 0 1px #ffe48a}.rw-tabs .dot{position:absolute;right:4px;top:3px;width:8px;height:8px;border-radius:50%;background:#f2c230;box-shadow:0 0 6px #f2c230}' +
    '.rw-panel{flex:1;overflow:auto;background:linear-gradient(180deg,#3c3020,#2a2014);border:1px solid #0d0904;box-shadow:inset 0 0 0 1px #6a5430;padding:8px 8px 70px;margin-top:-6px;border-radius:0 0 4px 4px;font-size:13px}' +
    '.rw-panel h4{margin:10px 0 4px;color:#ffe48a;font-size:13px;letter-spacing:.06em;text-transform:uppercase;border-bottom:1px solid #6a5430;padding-bottom:2px}.rw-panel small{color:#cdbd94}.ok{color:#8fe27a}.no{color:#e88a7a}' +
    '.rw-skg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.rw-sk{position:relative;display:flex;align-items:center;gap:4px;padding:5px 5px 7px;background:linear-gradient(#4a3c26,#33281a);border:1px solid #0d0904;box-shadow:inset 0 0 0 1px #6a5430;border-radius:4px;text-align:left}.rw-sk:hover{background:linear-gradient(#665232,#42341f)}.rw-sk.on{box-shadow:inset 0 0 0 1px #ffe48a}.rw-sk .ico{font-size:19px;line-height:1}.rw-sk .lv{margin-left:auto;font-weight:700;color:#ffe48a;font-size:14px;text-shadow:0 1px 1px #000}.rw-sk .lv i{font-style:normal;color:#cdbd94;font-size:10px;font-weight:400}.rw-sk>i{position:absolute;left:4px;bottom:2px;height:3px;background:#7fd36b;border-radius:2px;max-width:calc(100% - 8px)}.rw-sk.up{animation:rwup 1.4s 3}@keyframes rwup{50%{box-shadow:inset 0 0 0 2px #ffe48a,0 0 12px #ffe14a}}' +
    '.rw-det{margin-top:8px;padding:8px;background:#00000040;border:1px solid #6a5430;border-radius:5px}.rw-det h3{margin:0 0 2px;color:#ffe48a;font-size:16px}.rw-ul{list-style:none;padding:0;margin:4px 0}.rw-ul li{padding:2px 0;display:flex;gap:6px;align-items:baseline}.rw-ul li b{min-width:34px;color:#ffe48a}.rw-ul li.done{color:#8fe27a}.rw-ul li.done b{color:#8fe27a}' +
    '.rw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:5px}.rw-card{background:#00000040;border:1px solid #5a4828;border-radius:5px;padding:5px 7px}.rw-card.lock{opacity:.55}.rw-card.on{box-shadow:inset 0 0 0 1px #ffe48a}' +
    '.rw-win{display:none;position:absolute;inset:0;background:rgba(6,4,2,.72);z-index:50;align-items:center;justify-content:center;padding:14px}.rw-wf{display:flex;flex-direction:column;width:min(1100px,100%);height:min(780px,100%);' + FRAME + ';border-radius:10px;padding:8px}.rw-wf.small{width:min(560px,100%);height:auto;max-height:100%}.rw-wt{display:flex;align-items:center;gap:8px;padding:2px 4px 6px;font-weight:700;color:#ffe48a;font-size:16px;text-shadow:0 1px 2px #000}.rw-wt span{flex:1}.rw-wt button{padding:1px 10px}' +
    '.rw-int{display:flex;gap:10px;align-items:stretch;margin-bottom:6px;flex:none}.rw-int canvas{width:300px;height:150px;image-rendering:pixelated;border:2px solid #0d0904;box-shadow:0 0 0 1px #9a7c42;border-radius:4px;flex:none;background:#222}.rw-intr{flex:1;min-width:0}.rw-intr p{margin:2px 0 8px;line-height:1.4}' +
    '.rw-wf{--bg:#2a2014;--panel:#3a2c1a;--panel2:#33281a;--line:#6a5430;--text:#f1e3c0;--mute:#cdbd94;--acc:#d8a840;--onacc:#2a1a06;--sqL:#e6d3a0;--sqD:#6f8040;--acc2:#7fd36b;--ok:#8fe27a;--bad:#e8806a;--warn:#ffc266;--user:#4a3a22}.rw-body{flex:1;min-height:0;overflow:auto;background:var(--bg,#262421);color:var(--text,#eee);border:2px solid #0d0904;box-shadow:0 0 0 1px #6a5430;border-radius:4px;padding:8px}.rw-body.nomar{padding:0}.rw-wf.small .rw-body{background:transparent;border:0;box-shadow:none;color:#f1e3c0}' +
    '.rw-wm{width:100%;background:#13100a;border:1px solid #6a5430;border-radius:5px}.rw-port{width:64px;height:80px;image-rendering:pixelated;float:left;margin:0 10px 4px 0;background:#00000040;border-radius:6px}.rw select{font:inherit;background:#2c2216;color:#f1e3c0;border:1px solid #6a5430;border-radius:4px;padding:2px 4px}.rw-help{font-size:11px;color:#cdbd94;margin-top:8px}' +
    '@media (max-width:760px){.rw{flex-direction:column}.rw-side{position:absolute;left:0;right:0;bottom:0;width:auto;border-width:2px 0 0;padding:4px 6px 0;max-height:62%;z-index:40}.rw-side .rw-panel{display:none;max-height:calc(62vh - 60px);padding-bottom:64px;margin-top:0}.rw-side.open .rw-panel{display:block}.rw-tabs{padding-right:62px}.rw-tabs button{border-radius:5px;font-size:16px}.rw-mmb{position:fixed;right:6px;top:6px;min-height:0;width:112px;padding:2px}.rw-side.open .rw-mmb{display:none}.rw-mm{max-height:96px}.rw-mmn{display:none}' +
    '.rw-stage{flex:1}.rw-id{min-width:0;padding:3px 7px}.rw-orb{width:46px;height:46px;padding:4px}.rw-orb b{font-size:16px}.rw-track{top:80px;max-width:200px;max-height:34%;overflow:auto;font-size:11px}.rw-region{top:auto;bottom:8px;font-size:12px;padding:2px 12px;display:none}.rw-chat{bottom:56px;padding:8px 10px}.rw-chat .txt{font-size:14px}.rw-int canvas{width:100%;height:auto}.rw-int{flex-direction:column}.rw-win{padding:4px}}';

  const INTRO = {
    hall: ['trainer', 'The Games Hall hums with Board Sense games. Pick a game to train your skills.'], dojo: ['knight', 'The Tactics Dojo: puzzles, smart tactics and puzzle rushes. Sharpen your Tactics.'], library: ['librarian', 'Shelves of books, courses, openings and endgames. Quiet, please.'],
    arena: ['guard', 'The Arena. Bots of every strength are happy to play you.'], study: ['queen', 'The Study: look back at your own games and learn from them.'], tavern: ['sailor', 'The Harbour Tavern. Sailors play fast and loud.'], chart: ['harbour', 'The Chart Room: sea charts, old openings and long endgames.'],
    shop: ['merchant', "Pim's Wares: hats, cloaks, staffs and boards."], palace: ['king', 'The Palace: your rooms of memory.'], challenge: ['king', 'The Challenge Hall: trophies for the brave.'], monastery: ['monk', 'The Monastery. Calm hands, calm mind.'], war: ['castellan', 'The War Room. Maps, plans and old battles.'], keep: ['librarian', 'The Keep Library. Dusty and wise.']
  };
  const SKILL_ICONS = { vision: '👁️', memory: '🧠', calculation: '🔢', tactics: '⚔️', defence: '🛡️', candidates: '🧭', evaluation: '⚖️', structure: '🏛️', conversion: '🏁', clock: '⏳', openings: '📖', study: '🎓' };

  const mount = (rootEl, ctx) => {
    const doc = root.document, W = root.RpgWorld, ART = root.RpgArt, host = rootEl;
    if (!doc.getElementById('rpgcss')) { const st = doc.createElement('style'); st.id = 'rpgcss'; st.textContent = CSS; doc.head.appendChild(st); }
    if (!W || !ART || !root.RpgMaps) { host.innerHTML = '<div class="rw"><p style="padding:20px">The World needs rpg-maps.js, rpg-world.js and rpg-art.js.</p></div>'; return () => { }; }
    ctx = ctx || {};
    const s = () => ctx.store || store();
    const Pg = () => ctx.prog || root.Progression;
    const MT = () => { const t = ctx.tools || root.ModeTools; return t && t.list ? t : null; };
    const lvf = id => { try { const p = Pg(); return p && p.level ? p.level(id) : 1; } catch (e) { return 1; } };
    const total = () => { try { const p = Pg(); return p && p.totalLevel ? p.totalLevel() : 12; } catch (e) { return 12; } };
    const level = () => W.charLevel(total());
    const deps = () => ({ count: (tool, since) => MT() ? MT().count(tool, since) : 0, level: level() });
    const loadHero = () => W.migrate(s() ? s().get(HKEY, null) : null);
    const saveHero = h => { if (s()) s().set(HKEY, h); };
    const loadOpts = () => Object.assign({ mute: false, time: '' }, (s() && s().get(OKEY, null)) || {});
    const quests = () => (s() && s().get(QKEY, null)) || {};
    const spare = {};   // parsed built-in copies of maps not loaded yet (kept: parsing a map is not free, and the tracker looks at all of them)
    const anyMap = k => maps[k] || (spare[k] = spare[k] || parse(builtIn(k)));
    const npcById = id => { for (const k of mapNames()) { const mm = anyMap(k); const n = mm && mm.npcs.find(x => x.id === id); if (n) return { n, map: k, m: mm }; } return null; };
    const titlesProg = () => { try { const p = Pg(); return p && p.titles ? p.titles() : []; } catch (e) { return []; } };
    const gearObjs = (h, lv) => { const wn = W.worn(h, lv, lvf), o = {}; Object.keys(wn).forEach(k => { o[k] = W.gearById(wn[k]); }); return o; };
    const unix = () => Date.now();

    host.innerHTML = '<div class="rw"><div class="rw-stage"><canvas class="rw-px" tabindex="0"></canvas><canvas class="rw-ui"></canvas>' +
      '<div class="rw-hud"><div class="rw-orb"><div><b>1</b><small>LEVEL</small></div></div><div class="rw-id"><div class="rw-name"></div><div class="rw-bar"><i></i></div><div class="rw-gold"><span class="rw-coin"></span><b>0</b> gold</div></div></div>' +
      '<div class="rw-region"></div><div class="rw-track"></div><div class="rw-drops"></div><div class="rw-toast"></div><div class="rw-chat"></div><div class="rw-fan"></div><div class="rw-fade"></div><div class="rw-win"></div></div>' +
      '<aside class="rw-side"><div class="rw-mmb"><canvas class="rw-mm"></canvas><span class="rw-mmn"></span></div><nav class="rw-tabs"></nav><div class="rw-panel"></div></aside></div>';
    const $ = c => host.querySelector(c), stage = $('.rw-stage'), cv = $('.rw-px'), ui = $('.rw-ui'), g = cv.getContext('2d'), u = ui.getContext('2d'), box = $('.rw-chat'), panel = $('.rw-panel'), side = $('.rw-side'), tabsEl = $('.rw-tabs'),
      toastEl = $('.rw-toast'), fade = $('.rw-fade'), winEl = $('.rw-win'), fanEl = $('.rw-fan'), dropsEl = $('.rw-drops'), mm = $('.rw-mm');
    const TABS = [['skills', '📊', 'Skills'], ['gear', '🎒', 'Gear'], ['quests', '📜', 'Quests'], ['world', '🗺️', 'Map'], ['hero', '⭐', 'Hero']];
    tabsEl.innerHTML = TABS.map(([k, ic, l]) => '<button data-t="' + k + '" title="' + l + '">' + ic + '<small>' + l + '</small></button>').join('');

    let m = null, mapName = 'town', pos = { x: 1, y: 1 }, dir = 'down', from = null, t0 = 0, route = [], goal = null, dlg = null, win = null, dead = false, raf = 0, held = null, busy = false, hero = loadHero(), opts = loadOpts(), lv = level(), faces = {}, hover = null, tab = null;
    let S = 3, fog = null, fogDirty = 0, critters = [], parts = [], marks = {}, marksT = 0, lastBump = 0, mmT = 0, stepsSince = 0, upSkills = {}, fanQ = [], dots = {}, cleanups = [];
    const rnd = Math.random;
    const hourNow = () => opts.time === 'day' ? 12 : opts.time === 'night' ? 23 : (() => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; })();
    const save = () => { if (s()) s().set(KEY, { v: 2, map: mapName, x: pos.x, y: pos.y, dir }); };
    const saveFog = () => { if (fog && m) { hero.fog[mapName] = W.fogPack(fog); saveHero(hero); } };
    const toast = t => { const d = doc.createElement('div'); d.textContent = t; toastEl.appendChild(d); setTimeout(() => d.remove(), 4300); };

    /* ---------- where things are, and what is locked (every lock says how to open it) ---------- */
    const world = () => { const o = Object.assign({}, root.RpgMaps); if (m) o[mapName] = m; return o; };   // the live map stands in for its built-in copy
    const here = () => ({ map: mapName, x: pos.x, y: pos.y });
    const lockText = (name, how) => { how = how || 'keep training'; return root.ThemeKit && root.ThemeKit.lockText ? root.ThemeKit.lockText(name, how) : esc(name) + ' is locked. To open it: ' + esc(how) + '.'; };
    const trainTip = skill => { const tr = W.trainerOf(skill, world()), by = trainedByAll(skill)[0];
      return 'Train ' + W.skillName(skill) + ' with ' + (by ? by.name : 'games in the app') + (tr ? ', or ask ' + tr.name + ' in ' + tr.mapName + (tr.map === mapName ? ' (' + whereText(world(), here(), tr) + ')' : '') : ''); };
    const needHow = need => 'reach ' + W.needText(need, lvf) + '. ' + trainTip(W.needList(need)[0].skill);
    const exitHow = need => { const a = [], storyOk = (need.ch == null && need.level == null) || (need.ch != null && hero.story.ch >= need.ch) || (need.level != null && level() >= need.level); if (!storyOk) { if (need.ch != null) a.push('finish chapter ' + need.ch + ' of the story'); if (need.level != null) a.push('reach level ' + need.level + ' (you are level ' + level() + ')'); } const sk = W.needList(need.skills).filter(x => lvf(x.skill) < x.level);
      return a.join(' or ') + (a.length && sk.length ? ', and ' : '') + (sk.length ? needHow(sk) : ''); };
    const needsHtml = list => list.map(r => '<span class="' + (lvf(r.skill) >= r.level ? 'ok' : 'no') + '">' + esc(W.skillName(r.skill)) + ' ' + r.level + (lvf(r.skill) >= r.level ? '' : ' (you have ' + lvf(r.skill) + ')') + '</span>').join(', ');
    // a short road strip: where you are -> places -> the person or building
    const strip = (spot, label) => { const hops = mapRoute(world(), mapName, spot.map); if (!hops) return ''; const W_ = world();
      return '<div class="rw-route">' + [mapName].concat(hops.map(h => h.to)).map((k, i) => '<span class="' + (i ? '' : 'on') + '">' + esc(W_[k].name) + '</span>').join(' &rarr; ') + ' &rarr; <b>' + esc(label) + '</b></div>'; };

    /* ---------- sound: a tiny arpeggio from the Web Audio API (no files) ---------- */
    let ac = null;
    const jingle = notes => { if (opts.mute) return; try { ac = ac || new (root.AudioContext || root.webkitAudioContext)(); notes.forEach((f, i) => { const o = ac.createOscillator(), gn = ac.createGain(), t = ac.currentTime + i * .13; o.type = 'triangle'; o.frequency.value = f; gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(.12, t + .02); gn.gain.exponentialRampToValueAtTime(.0001, t + .35); o.connect(gn); gn.connect(ac.destination); o.start(t); o.stop(t + .4); }); } catch (e) { /* no sound */ } };

    /* ---------- hud ---------- */
    const showHud = () => {
      const li = W.levelInfo(total()), title = W.titleLabel(hero, lv, titlesProg());
      $('.rw-orb').style.setProperty('--p', Math.round(li.frac * 100) + '%'); $('.rw-orb b').textContent = li.level; $('.rw-name').textContent = title; $('.rw-bar i').style.width = Math.round(li.frac * 100) + '%'; $('.rw-gold b').textContent = hero.gold;
      $('.rw-region').innerHTML = esc(m ? m.name : '') + '<small>' + (m ? ({ hub: 'HUB', region: 'REGION', road: 'ROAD', hidden: 'HIDDEN PLACE' }[m.kind] || '') : '') + '</small>'; $('.rw-mmn').textContent = m ? m.name : '';
      tabsEl.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.t === tab); const d = b.querySelector('.dot'); if (d) d.remove(); if (dots[b.dataset.t]) b.insertAdjacentHTML('beforeend', '<span class="dot"></span>'); });
      showTrack();
    };
    const taskLine = t => (t.done ? '<span class="ok">done:</span> ' : '') + esc(t.text) + ' (' + t.have + '/' + t.need + ')';
    // the quest tracker: the story's next step, WHERE it is (across maps too), and anything in the way. track = { t (questTarget), block [closed gates on this map], exit (a locked exit toward it) }
    const VERB = { train: 'Train it: ', talk: 'Talk to ', turnin: 'Report to ', task: 'Go to ' };
    // typed duelists (round 6): Opponents is optional. The lesson tip is one saved record ('rpg-tip'): set when you meet a duelist whose lesson has a done state (Fennel: Scholar's Mate) and after a duel; shown under the story step.
    const OPP = () => root.Opponents || null, TKEY = 'rpg-tip', metKey = n => 'rpg:' + n.id;
    const lessonDone = ref => ref.kind === 'start' && !!(root.StartLessons && root.StartLessons.done && root.StartLessons.done(ref.id));
    const canOpen = ref => !!OPP() && !!ref && (ref.kind !== 'start' || !!(root.StartLessons && root.StartLessons.open));
    let tipR = s() ? s().get(TKEY, null) : null;
    const tipView = () => { try { return lessonTip(tipR, world(), here(), lessonDone); } catch (e) { return null; } };
    const tipHtml = () => { const tp = m && tipView(); return !tp ? '' : '<div class="rw-tip"><b>Lesson tip</b> ' + esc(tp.name) + ': ' + esc(tp.why) + (canOpen(tp.ref) ? ' <a data-tip="open">Open: ' + esc(tp.ref.label) + '</a>' : '') +
      (tp.trainer ? ' &middot; <a data-tip="go">' + esc(tp.trainer.name) + '</a> can show you how to ' + esc(tp.verb) + ' <small>(' + esc(tp.trainer.where) + ')</small>' : '') + ' <a data-tip="hide">hide</a></div>'; };
    let track = null, trackHtml = '', wall = null;
    const showTrack = () => {
      const el = $('.rw-track'), t = m && questTarget(hero, deps(), lvf, world(), here()), tp = tipHtml(); track = null;
      if (!t) { if (trackHtml !== tp) { trackHtml = tp; el.innerHTML = tp; } return; }
      const c = W.chapter(hero), block = gateBlock(m, pos, t.wp), d0 = t.hops.length ? t.hops[0].door : null, exit = d0 && d0.need && !W.gate(d0.need, hero, lv, lvf).ok ? d0 : null, out = [];
      track = { t, block, exit };
      out.push('<b>' + esc(t.title) + '</b> <small>' + W.shadows(hero).done + ' of 4 shadows beaten</small>');
      if (t.kind === 'train') out.push('<span class="no">Locked: needs ' + needsHtml(c.req.filter(r => lvf(r.skill) < r.level)) + '</span>');
      else if (t.kind !== 'talk') out.push(W.chapterTasks(hero, deps()).map(taskLine).join('<br>'));
      out.push(VERB[t.kind] + '<b>' + esc(t.name) + '</b>, ' + esc(t.where));
      if (block.length) out.push('<span class="no">' + lockText(block[0].label, needHow(block[0].need)) + '</span>'); else if (exit) out.push('<span class="no">' + lockText(exit.label, exitHow(exit.need)) + '</span>');
      const fh = fastHint(hero, world(), here(), t.spot); if (fh) out.push('<small>' + esc(fh) + '</small>');
      out.push('<small>Click to walk there</small>');
      const html = out.join('<br>') + tp; if (html !== trackHtml) { trackHtml = html; el.innerHTML = html; }
    };
    // walk up to a closed gate, then say why it is shut
    const walkToWall = (g, to) => { const was = m._open; m._open = {}; const p = path(m, pos, to); m._open = was; if (!p) return; const i = p.findIndex(c => gateAt(m, c.x, c.y) === g); route = p.slice(0, Math.max(0, i)); goal = null; wall = g; if (!route.length) { wall = null; bump(g, true); } };
    // click the quest tracker: walk to the person or building, or to the exit that leads toward them (and say the road)
    const trackGo = () => {
      if (!track || dlg || win || busy || !m) return; const t = track.t;
      if (track.block.length) return walkToWall(track.block[0], t.wp);
      if (t.hops.length) toast(routeText(t.hops, world()));
      if (pos.x === t.wp.x && pos.y === t.wp.y) { const d = doorAt(m, pos.x, pos.y); if (d) return enterDoor(d); }
      tapAt(t.wp.x, t.wp.y);
    };
    // walk to a spot { map, x, y } (a trainer, a building): on this map straight there, on another map toward the exit
    // the waystone ride at the end of a chapter: to the first waystone of the next person's map (attuned on arrival, so the way back is open)
    const rideNow = async r => { if (busy) return; const nm = await loadMap(r.map); if (!nm || dead) return; const sp = root.RpgTown.spotNear(nm, r.stone.x, r.stone.y) || nm.spawn; jingle([880, 1175]); await travel(r.map, sp, 'down'); };
    const goTo = sp => { if (!m || busy) return; if (sp.map === mapName) return tapAt(sp.x, sp.y); const hops = mapRoute(world(), mapName, sp.map); if (!hops || !hops.length) return; toast(routeText(hops, world())); tapAt(hops[0].door.x, hops[0].door.y); };
    const setTip = rec => { tipR = rec || null; if (s()) { if (rec) s().set(TKEY, rec); else s().remove(TKEY); } showTrack(); };
    // open a lesson from Opponents: a Start here lesson is drawn in a World window; courses, openings and games open through the shell's jump (which lands in a window too)
    const openRef = ref => {
      if (!canOpen(ref)) return; let ok = false;
      if (ref.kind === 'start') { const w = openWin({ title: ref.label }); w.tool = 'lesson'; ok = OPP().open(ref, { host: w.body, toast, done: () => { if (win === w) closeWin(); showTrack(); } }); if (!ok && win === w) closeWin(); }
      else { ok = OPP().open(ref, { toast }); if (ok && tipR && tipR.ref && tipR.ref.id === ref.id) setTip(null); }
    };
    $('.rw-track').onclick = e => {
      const a = e && e.target && e.target.closest ? e.target.closest('[data-tip]') : null, tp = a && tipView();
      if (a && tp) { const k = a.dataset.tip; if (k === 'open') return openRef(tp.ref); if (k === 'go') return tp.trainer ? goTo(tp.trainer) : null; if (k === 'hide') return setTip(null); }
      trackGo();
    };
    const drop = gains => (gains || []).forEach(x => { if (!x || !x.xp) return; const d = doc.createElement('div'); d.innerHTML = (SKILL_ICONS[x.skill] || '') + ' <span>+' + x.xp + '</span> ' + esc(W.skillName(x.skill)) + ' xp'; dropsEl.appendChild(d); setTimeout(() => d.remove(), 3300); });
    // level-up fanfare: a card with what the new level opens, sparkles on the hero, a little tune
    const fan = ups => {
      const un = root.RpgMaps ? ups.map(up => ({ up, list: W.skillUnlocks(up.skill, root.RpgMaps).filter(x => x.level > up.from && x.level <= up.to) })) : ups.map(up => ({ up, list: [] }));
      un.forEach(({ up, list }) => {
        upSkills[up.skill] = 1; dots.skills = 1;
        const d = doc.createElement('div'); d.innerHTML = '<div class="ic">' + (SKILL_ICONS[up.skill] || '★') + '</div><h3>' + esc(W.skillName(up.skill)) + ' level ' + up.to + '!</h3><p>Congratulations, you just advanced ' + (up.to - up.from > 1 ? (up.to - up.from) + ' levels' : 'a level') + ' in ' + esc(W.skillName(up.skill)) + '.</p>' +
          list.slice(0, 4).map(x => '<p class="un">Now open: ' + esc(x.text) + '</p>').join('');
        fanEl.appendChild(d); setTimeout(() => d.remove(), 5700);
        for (let i = 0; i < 26; i++) parts.push({ x: pos.x * P + 8, y: pos.y * P + 2, vx: (rnd() - .5) * 40, vy: -20 - rnd() * 40, t: 0, life: 1.4 + rnd() * .8, c: ['#ffe14a', '#fff6c0', '#8fe27a', '#ffffff'][i % 4] });
      });
      jingle([523, 659, 784, 1047, 1319]);
    };
    // looks for skills that went up and for gates that just opened
    const checkSkills = () => {
      const ups = W.skillNews(hero, lvf); if (ups.length) { saveHero(hero); fan(ups); }
      if (m) { const opened = T_refresh(); opened.forEach(id => { const gt = m.gates.find(x => x.id === id); if (gt) toast(gt.label + ' is open to you now!'); }); }
      if (tab === 'skills' || tab === 'world' || tab === 'quests') refreshPanel();
    };
    const T_refresh = () => m ? root.RpgTown.refreshGates(m, lvf) : [];
    const news = () => {
      lv = level(); const n = W.news(hero, lv); saveHero(hero);
      if (n.level) toast('Level up! You are level ' + n.level + ': ' + W.rankTitle(n.level).label + '.');
      n.gear.forEach(id => toast('New gear: ' + W.gearById(id).name + ' (Gear tab)'));
      if (W.chapterReady(hero, deps())) { const c = W.chapter(hero), gv = npcById(c.giver); toast('Story tasks done! Talk to ' + (gv ? gv.n.name : c.giver) + '.'); }
      checkSkills(); showHud();
    };

    /* ---------- places ---------- */
    const hasMini = () => !!(mm && mm.getContext);
    const enter = async (name, at, d) => {
      const nm = await loadMap(name); if (dead) return false;
      if (!nm) { say('Map', ['This map could not be loaded.'], [{ label: 'OK' }]); return false; }
      if (m) saveFog();
      m = nm; mapName = name; T_refresh(); m.npcs.forEach(n => { n.hidden = !root.RpgTown.npcOn(n, hourNow()); if (n.hx != null) { n.x = n.hx; n.y = n.hy; } n._from = null; n._next = 0; });
      m._gr = {}; m.gates.forEach(gt => (gt.cells || []).forEach(([x, y]) => { (m._gr[y] = m._gr[y] || []).push({ gt, x, y }); }));
      const sp = at || m.spawn; pos = walkable(m, sp.x, sp.y) ? { x: sp.x, y: sp.y } : { x: m.spawn.x, y: m.spawn.y }; dir = d || dir; from = null; route = []; goal = null; faces = {}; parts = [];
      fog = W.fogUnpack(hero.fog[name], m.w, m.h); W.fogReveal(fog, m.w, m.h, pos.x, pos.y, 6);
      initCritters(); const first = W.visitMap(hero, name, unix()); saveHero(hero); save(); showHud(); if (tab === 'quests') refreshPanel(); if (first && name !== 'town') setTimeout(() => toast('Discovered: ' + m.name), 600); return true;
    };
    const travel = async (name, at, d) => { busy = true; fade.style.opacity = 1; await new Promise(r => setTimeout(r, 210)); const ok = await enter(name, at, d); fade.style.opacity = 0; busy = false; if (ok && !dead) { toast(m.name); arrive(true); } return ok; };

    /* ---------- critters: small animals that live on the map ---------- */
    const initCritters = () => {
      critters = []; const r = ART.rng(ART.hash(m.w, m.h, mapName.length)), W_ = m.w * P, H_ = m.h * P;
      const tiles = pred => { const a = []; for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (pred((m.legend[m.rows[y][x]] || {}).name, x, y)) a.push([x, y]); return a; };
      const art = W.storyArt(hero);   // the snow stops when the Grey King falls
      (m.ambient || []).filter(a => a !== 'snow' || art.snow).forEach(a => {
        const fa = ART.FAUNA[a]; if (!fa) return; const [kd, area] = fa;
        if (kd === 'snow' || kd === 'dust') { for (let i = 0; i < (kd === 'snow' ? 46 : 22); i++) critters.push({ c: kd, a: 'screen', x: r(), y: r(), s: i, sp: .03 + r() * .05 }); return; }
        if (area === 'sky') { for (let i = 0; i < 3 + Math.floor(m.w * m.h / 800); i++) critters.push({ c: kd, a: 'sky', x: r() * W_, y: r() * H_, vx: (8 + r() * 14) * (r() < .5 ? -1 : 1), s: i, ph: r() * 6 }); return; }
        if (area === 'meadow') { const ok = tiles(n => n === 'grass' || n === 'flowers' || n === 'mushroom'); for (let i = 0; i < 12 && ok.length; i++) { const [x, y] = ok[Math.floor(r() * ok.length)]; critters.push({ c: kd, a: 'float', x: x * P + 8, y: y * P + 8, s: i, ph: r() * 6 }); } return; }
        if (area === 'water') { const ok = tiles(n => n === 'water'); for (let i = 0; i < 6 && ok.length; i++) { const [x, y] = ok[Math.floor(r() * ok.length)]; critters.push({ c: kd, a: 'fish', x: x * P + 4, y: y * P + 4, s: i }); } return; }
        const ok = tiles((n, x, y) => (kd === 'crab' ? n === 'sand' : (n === 'grass' || n === 'flowers' || n === 'sand')) && root.RpgTown.walkable(m, x, y));
        for (let i = 0; i < (kd === 'chicken' ? 5 : 6) && ok.length; i++) { const [x, y] = ok[Math.floor(r() * ok.length)]; critters.push({ c: kd, a: 'ground', x, y, fx: x, fy: y, t0: 0, d: 1, s: i, next: 500 + r() * 3000, ok: kd === 'crab' ? ['sand'] : ['grass', 'flowers', 'sand'] }); }
      });
    };
    const critStep = (c, now) => {
      if (c.a !== 'ground' || now < c.next) return; c.next = now + 900 + rnd() * 3200; const dd = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rnd() * 4)], X = c.x + dd[0], Y = c.y + dd[1];
      const nm = m.legend[(m.rows[Y] || '')[X]]; if (nm && c.ok.includes(nm.name) && root.RpgTown.walkable(m, X, Y) && !root.RpgTown.doorAt(m, X, Y) && !(pos.x === X && pos.y === Y)) { c.fx = c.x; c.fy = c.y; c.x = X; c.y = Y; c.t0 = now; if (dd[0]) c.d = dd[0]; }
    };

    /* ---------- dialogue (a chat box at the bottom, like an MMO client) ---------- */
    const close = () => { dlg = null; box.style.display = 'none'; box.innerHTML = ''; cv.focus(); };
    // lines are shown one at a time with Next; the last line shows the buttons. A button: { label, act?, tool?, pri? }. Lines are HTML (escape names first).
    const say = (title, lines, buttons, extra) => {
      held = null; route = [];
      dlg = { lines: lines.filter(Boolean).slice() }; if (!dlg.lines.length) dlg.lines = [''];
      const show = () => {
        const end = dlg.lines.length <= 1, bs = end ? buttons : [{ label: 'Next', next: 1, pri: 1 }];
        box.innerHTML = '<div class="who">' + esc(title) + '</div><div class="txt">' + dlg.lines[0] + '</div>' + (end ? extra || '' : '') + bs.map((b, i) => '<button data-i="' + i + '"' + (b.pri ? ' class="rwpri"' : '') + '>' + esc(b.label) + '</button>').join('');
        box.onclick = e => { const b = e.target.closest('button[data-i]'); if (!b) return; const o = bs[+b.dataset.i]; if (o.next) { dlg.lines.shift(); show(); } else { close(); if (o.act) o.act(); else if (o.tool) openTool(o.tool); } };
      };
      box.style.display = 'block'; show();
    };

    /* ---------- in-world windows: a building interior, a tool, a duel, the shop ---------- */
    const closeWin = silent => {
      if (!win) return; const w = win; win = null; w.cleanups.forEach(f => { try { f(); } catch (e) { console.error(e); } }); winEl.style.display = 'none'; winEl.innerHTML = '';
      if (!silent && !dead) { cv.focus(); news(); }
    };
    const openWin = o => {
      closeWin(true); if (dlg) close();
      winEl.innerHTML = '<div class="rw-wf' + (o.small ? ' small' : '') + '"><div class="rw-wt"><span>' + esc(o.title) + '</span>' + (o.noclose && !o.onX ? '' : '<button class="rw-btn" data-x="1">' + (o.onX ? 'Leave game' : 'Close') + '</button>') + '</div>' +
        (o.interior ? '<div class="rw-int"><canvas width="150" height="75"></canvas><div class="rw-intr"></div></div>' : '') + '<div class="rw-body"></div></div>';
      winEl.style.display = 'flex'; held = null; route = [];
      const w = win = { el: winEl, body: winEl.querySelector('.rw-body'), intr: winEl.querySelector('.rw-intr'), cv: winEl.querySelector('.rw-int canvas'), cleanups: [], draw: null, noclose: !!o.noclose, tool: null };
      const x = winEl.querySelector('[data-x]'); if (x) x.onclick = () => o.onX ? o.onX() : closeWin();
      winEl.onclick = e => { if (e.target === winEl && !w.noclose) closeWin(); };
      return w;
    };
    // draw an app tool into a window body (the shell's ctx does the work); returns its cleanup
    const toolInto = (id, bodyEl) => {
      const T_ = MT(), tl = T_ && T_.get(id); bodyEl.innerHTML = '';
      try {
        if (ctx.open) return ctx.open(id, bodyEl);
        if (ctx.renderTool && tl) { if (T_.onOpen && T_.onOpen(tl)) T_._use(id); return ctx.renderTool(tl.tab, bodyEl); }
        if (T_) { T_.open(id, ctx); return null; }
      } catch (e) { console.error(e); bodyEl.innerHTML = '<p class="no">This part of the app could not open.</p>'; }
      bodyEl.innerHTML = '<p>This tool is not available here.</p>'; return null;
    };
    const openTool = (id, title) => {
      const T_ = MT(), tl = T_ && T_.get(id), w = openWin({ title: title || (tl ? tl.name : id) });
      w.tool = id; const cl = toolInto(id, w.body); w.cleanups.push(() => { if (typeof cl === 'function') cl(); });
    };
    const enterBuilding = d => {
      const T_ = MT(), ts = (d.tools || []).filter(id => T_ && T_.get(id)), type = d.interior || 'hall', I = INTRO[type] || INTRO.hall, w = openWin({ title: d.label || 'Building', interior: true });
      const ig = w.cv.getContext('2d'); ig.imageSmoothingEnabled = false; w.draw = now => ART.interior(ig, type, 150, 75, now, d.look || I[0]);
      w.intr.innerHTML = '<p>' + esc(d.blurb || I[1]) + '</p>' + (ts.length ? '<div class="rw-tl">' + ts.map(id => '<button class="rw-btn pri" data-tool="' + id + '">' + esc(T_.get(id).name) + '</button>').join(' ') + '</div>' : '<p>The door is locked.</p>');
      let cur = null;
      const pick = id => { w.intr.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === id)); if (typeof cur === 'function') { try { cur(); } catch (e) { } } cur = toolInto(id, w.body); };
      w.cleanups.push(() => { if (typeof cur === 'function') cur(); });
      w.intr.onclick = e => { const b = e.target.closest('[data-tool]'); if (b) pick(b.dataset.tool); };
      if (ts.length === 1) pick(ts[0]); else w.body.innerHTML = '<p>Choose what to do here.</p>';
    };
    const openPalace = d => {
      const BS = root.BoardSense, svg = BS && BS.palace && BS.palace.svg ? BS.palace.svg() : '<i>The Palace Map is not available.</i>', w = openWin({ title: d.label || 'Palace' });
      w.body.innerHTML = '<div style="background:#fff;border-radius:6px;padding:4px">' + svg + '</div>';
    };
    const openShop = () => {
      const w = openWin({ title: "Pim's Wares", small: true }), draw = () => {
        const own = W.gearOwned(hero, lv);
        w.body.innerHTML = '<p><b>Pim\'s Wares</b> <small>You have <b>' + hero.gold + '</b> gold. Win fights, finish chapters and open chests for more.</small></p><div class="rw-grid">' + W.GEAR.filter(gr => gr.unlock.price).map(gr => '<div class="rw-card' + (own.includes(gr.id) ? ' on' : '') + '"><b>' + esc(gr.name) + '</b><br><small>' + gr.slot + ', ' + gr.unlock.price + ' gold' + (gr.need ? '<br>Wear: ' + esc(W.needText(gr.need)) : '') + '</small><br>' +
          (own.includes(gr.id) ? '<small class="ok">Yours</small>' : '<button class="rw-btn" data-buy="' + gr.id + '">Buy</button>') + '</div>').join('') + '</div>';
      };
      draw(); w.body.onclick = e => { const b = e.target.closest('[data-buy]'); if (!b) return; const r = W.buy(hero, b.dataset.buy); if (r.ok) { W.equip(hero, b.dataset.buy, level(), lvf); W.news(hero, level()); saveHero(hero); toast('Bought ' + W.gearById(b.dataset.buy).name + '.'); showHud(); } else toast(r.why); draw(); };
    };

    /* ---------- people ---------- */
    const train = n => {
      const p = Pg(), sk = n.trainer, info = p && p.config && p.config.skills.find(k => k.id === sk);
      if (!info || !p.level) return say(n.name, n.lines.map(esc), [{ label: n.offer.label || 'OK' }]);
      const lvl = p.level(sk), st = s(), line = levelUpLine(st && (st.get(LKEY, null) || {})[sk], sk), os = trainOptions(p.trainedBy ? p.trainedBy(sk) : [], lvl), tn = p.toNext ? p.toNext(sk) : null;
      const nxt = W.skillUnlocks(sk, root.RpgMaps).find(x => x.level > lvl);
      const lines = [esc(info.name) + ': level ' + lvl + (tn && tn.to > tn.xp ? ', ' + (tn.to - tn.xp) + ' XP to the next level.' : '.') + (nxt ? ' Next door this skill opens: ' + esc(nxt.text) + ' at level ' + nxt.level + '.' : '')].concat(line ? [esc(line)] : [], n.lines.map(esc));
      const bs = os.map(o => o.open ? { label: 'Train: ' + o.name, act: () => { const B = root.BoardSense; if (B && B.open && B.open(o.id)) openTool('boardsense', 'Training: ' + o.name); else openTool('boardsense'); } } : { label: o.name + ': come back at level ' + o.need, act: () => talk(n) });
      say(n.name, lines, bs.concat({ label: 'Leave' }));
    };
    // the story giver: start, report or finish the chapter. true = handled; a string = progress text to add to the npc's normal talk
    // Every offer says WHAT (the jobs), WHERE (building or person, and the road there) and the pay, after the giver's reason (the chapter's own lines).
    const briefHtml = (num, c) => { const b = chapterBrief(num - 1, world(), here());
      return '<b>Your jobs</b><br>' + b.tasks.map(x => '&bull; ' + esc(x.text) + ' &ndash; ' + (x.text.includes(x.place) ? '' : '<b>' + esc(x.place) + '</b>, ') + esc(x.where)).join('<br>') + '<br><b>Reward:</b> ' + esc(b.reward) + (c.req ? '<br><b>You need:</b> ' + needsHtml(c.req) : ''); };
    const nextLine = () => { const t = questTarget(hero, deps(), lvf, world(), here()); return !t ? '<b>The story is complete.</b>' : 'Next: <b>' + esc(t.title) + '</b>.<br>' + esc(t.todo) + ' &ndash; ' + (t.todo.includes(t.name) ? '' : '<b>' + esc(t.name) + '</b>, ') + esc(t.where) + '.'; };
    const storyTalk = n => {
      const c = W.chapter(hero); if (!c || c.giver !== n.id) return false;
      const num = W.CHAPTERS.indexOf(c) + 1, head = '<i>Chapter ' + num + ': ' + esc(c.title) + '</i><br>', story = c.before.map((l, i) => (i ? '' : head) + esc(l));
      if (!W.chapterStarted(hero)) {
        const rq = W.chapterReq(hero, lvf);
        if (!rq.ok) { const tr = W.trainerOf(rq.miss[0].skill, world()); say(n.name, story.concat(briefHtml(num, c), lockText('Chapter ' + num + ': ' + c.title, needHow(rq.miss))), [tr ? { label: 'Go to ' + tr.name, pri: 1, act: () => goTo(tr) } : null, { label: 'Not yet' }].filter(Boolean)); return true; }
        say(n.name, story.concat(briefHtml(num, c)), [{ label: 'Begin chapter ' + num, pri: 1, act: () => { W.startChapter(hero, unix()); saveHero(hero); showTrack(); say(n.name, [head + 'Your tasks:<br>' + W.chapterTasks(hero, deps()).map(taskLine).join('<br>') + '<br>' + nextLine() + '<br><small>Tasks count from now. See them any time under Quests.</small>'], [{ label: 'On my way', pri: 1 }]); } }, { label: 'Not yet' }]);
        return true;
      }
      if (W.chapterReady(hero, deps())) {
        const r = W.finishChapter(hero, deps(), unix()); saveHero(hero); news();
        const got = ['<b>Chapter ' + num + ' done!</b> +' + r.gold + ' gold' + (r.gear.length ? ', new gear: ' + r.gear.map(id => esc(W.gearById(id).name)).join(', ') : '') + '.'];
        const ride = rideTo(hero, world(), mapName), rideLine = ride ? 'The old waystone road can take you straight to ' + esc(ride.name) + ' now, with no long walk. Or stay here and train first.' : '';
        say(n.name, c.after.map((l, i) => (i ? '' : head) + esc(l)).concat(got, nextLine(), rideLine), ride ? [{ label: 'Ride the waystones to ' + ride.name, pri: 1, act: () => rideNow(ride) }, { label: 'Stay here' }] : [{ label: 'Thanks', pri: 1 }]);
        return true;
      }
      return head + W.chapterTasks(hero, deps()).map(taskLine).join('<br>') + '<br>' + nextLine();
    };
    // typed duelists: the plan before a duel (hint, lesson to learn first, trainer) and whether you have met them (a duel logged, or Opponents' own seen list)
    const plan = n => { try { return duelPlan(n, OPP(), world(), here()); } catch (e) { return null; } };
    const met = n => hero.log.some(e => e.npc === n.id) || !!(OPP() && OPP().seen(metKey(n)));
    const lostLast = n => { const g = hero.log.filter(e => e.npc === n.id); return !!g.length && g[g.length - 1].res === 'L'; };
    const talk = n => {
      faces[n.id] = dirTo(n, pos); dir = dirTo(pos, n); n._next = performance.now() + 6000;
      if (n.trainer) return train(n);
      const sv = storyTalk(n); if (sv === true) return;
      const T_ = MT(), q = T_ && n.quest, all = quests(), rec = q && all[q.id], lines = n.lines.map(esc), bs = [];
      if (typeof sv === 'string') lines.push(sv);
      if (n.bot) bs.push({ label: (n.boss ? 'Boss fight' : 'Challenge') + ' (about ' + n.bot.elo + ')', pri: 1, act: () => confirmFight(n) });
      const pl = n.bot ? plan(n) : null;
      if (pl) {   // a typed opponent: the opening it plays, who teaches it, and (once you have met) what you learnt about it
        if (pl.hint) lines.push('<i>' + esc(pl.hint) + '</i>' + (pl.trainer ? ' ' + esc(pl.trainer.name) + ' teaches ' + esc(W.skillName(pl.trainer.skill)) + ' (' + esc(pl.trainer.where) + ').' : ''));
        if (pl.report && met(n)) lines.push('<b>Scouting report:</b> ' + esc(pl.report));
        if (pl.ref && canOpen(pl.ref)) bs.push({ label: 'Learn it first: ' + pl.ref.label, act: () => openRef(pl.ref) });
        if (pl.trainer) bs.push({ label: 'Find ' + pl.trainer.name, act: () => goTo(pl.trainer) });
        if (pl.tip && !lessonDone(pl.tip.ref) && !lostLast(n)) setTip(pl.tip);
      }
      if (n.shop) bs.push({ label: 'See wares', pri: 1, act: openShop });
      if (q) {
        const cd = questCard(q, world(), here()), where = cd.place ? '<b>Where:</b> ' + esc(cd.place) + ', ' + esc(cd.where) : '';
        if (!rec) { lines.push('<b>Quest:</b> ' + esc(q.text) + (cd.ask ? '<br><i>' + esc(cd.ask) + '</i>' : '') + (where ? '<br>' + where : '') + '<br><b>Reward:</b> ' + esc(cd.reward)); bs.unshift({ label: 'Accept quest', pri: 1, act: () => { all[q.id] = { start: unix() }; if (s()) s().set(QKEY, all); talk(n); } }); }
        else {
          const p = questProgress(q, rec, T_);
          if (p.done) {
            if (!rec.done) { rec.done = true; if (s()) s().set(QKEY, all); }
            const gold = W.claimQuest(hero, q.id, q.gold, unix()); if (gold) { saveHero(hero); news(); }
            lines.push('Quest done: ' + esc(q.text) + '. ' + esc(q.reward) + (gold ? ' <b>+' + gold + ' gold.</b>' : ''));
          } else lines.push('Quest: ' + esc(q.text) + ' (' + p.have + '/' + p.need + ')' + (where ? '<br>' + where : ''));
        }
      }
      if (n.offer && n.offer.tool) { bs.push({ label: n.offer.label, tool: n.offer.tool }); bs.push({ label: 'Leave' }); }
      else bs.push({ label: (n.offer && n.offer.label) || 'Leave' });
      say(n.name, lines, bs);
    };
    // chests, waystones, signs
    const attune = st => { if (W.visitStone(hero, st.id, unix())) { saveHero(hero); toast('Waystone attuned: ' + st.name + '. You can fast travel here now.'); jingle([659, 880, 1175]); for (let i = 0; i < 14; i++) parts.push({ x: st.x * P + 8, y: st.y * P, vx: (rnd() - .5) * 30, vy: -10 - rnd() * 30, t: 0, life: 1 + rnd(), c: i % 2 ? '#8ae8ff' : '#ffffff' }); return true; } return false; };
    const useStone = st => { const fresh = attune(st); say(st.name, [fresh ? 'The stone hums and glows. You can now travel back to this place from the Map tab, from any waystone you have found.' : 'A waystone. It remembers you.'], [{ label: 'Open the map', pri: 1, act: () => openPanel('world') }, { label: 'Close' }]); };
    const useSign = sg => say(sg.title || 'Signpost', String(sg.text).split('\n').map(esc), [{ label: 'OK' }]);
    const useChest = c => {
      if (hero.chests[c.id]) return say('Chest', ['The chest is empty.'], [{ label: 'OK' }]);
      const r = W.openChest(hero, c, lvf, unix());
      if (!r.ok) return say('Locked chest', c.need ? ['The lock hums and stays shut.', lockText('This chest', needHow(c.need))] : [esc(r.why)], [{ label: 'OK' }]);
      saveHero(hero); jingle([392, 523, 659, 784]); for (let i = 0; i < 20; i++) parts.push({ x: c.x * P + 8, y: c.y * P + 4, vx: (rnd() - .5) * 40, vy: -15 - rnd() * 35, t: 0, life: 1 + rnd(), c: i % 2 ? '#ffe14a' : '#fff6c0' });
      const lines = ['<b>You open the chest!</b>' + (r.gold ? ' +' + r.gold + ' gold.' : ''), esc(r.text)]; if (r.gear.length) lines.push('New gear: ' + r.gear.map(id => esc(W.gearById(id).name)).join(', ') + '. Some gear needs a skill level to wear (Gear tab).');
      news(); say('Chest', lines, [{ label: 'Great!', pri: 1 }]);
    };
    const use = it => { if (it.t === 'npc') talk(it.o); else if (it.t === 'chest') useChest(it.o); else if (it.t === 'stone') useStone(it.o); else useSign(it.o); };

    /* ---------- fights: a real bot game in a window, through the shell's ctx.playBot ---------- */
    const tcText = tc => { const a = String(tc).split('+'); return Math.round(+a[0] / 60) + ' min + ' + (+a[1] || 0) + ' s'; };
    const playFn = () => ctx.playBot || (root.ThemeKit && root.ThemeKit.playBot ? (h, o) => root.ThemeKit.playBot(h, o) : null);
    const confirmFight = n => {
      if (!playFn()) return say(n.name, ['Games cannot start here right now.'], [{ label: 'OK' }]);
      const pl = plan(n), w = hero.wins[n.id] || 0, base = Math.round(n.bot.elo / W.K.goldPerElo) * (n.boss ? W.K.bossMult : 1);
      say(n.name, [(pl && pl.hi ? '<i>&ldquo;' + esc(pl.hi) + '&rdquo;</i><br>' : '') + (n.boss ? '<b>Boss fight.</b> ' : '') + 'A real game against ' + esc(n.name) + ', rated about ' + n.bot.elo + '. Clock ' + tcText(n.bot.tc || '600+5') + '.' + (pl && pl.side ? ' You play ' + pl.color + ' (' + esc(n.name) + ' plays the side of its opening).' : '') + '<br>' +
        (w ? 'You have beaten ' + esc(n.name) + ' ' + w + ' time' + (w > 1 ? 's' : '') + '. A win gives ' + base + ' gold.' : 'First win: ' + base * W.K.firstMult + ' gold' + (W.GEAR.some(gr => gr.unlock.win === n.id) ? ' and new gear' : '') + (W.BOSS_TITLES[n.id] ? ' and the title "' + esc(W.BOSS_TITLES[n.id]) + '"' : '') + '.')],
      [{ label: 'Play', pri: 1, act: () => fight(n) }, { label: 'Not now' }]);
    };
    const fight = async n => {
      const play = playFn(); if (!play) return; const pl = plan(n), first = !met(n);   // before the result is logged
      if (s()) s().set(FKEY, { npc: n.id, map: mapName, t: unix() });
      const w = openWin({ title: 'Duel: ' + n.name, noclose: true, onX: ctx.stop ? () => ctx.stop(w.body) : null }); let res = null;   // stopping the host ends the game as unfinished
      try { res = await play(w.body, { name: n.name, rating: n.bot.elo, tc: n.bot.tc || '600+5', color: pl ? pl.color : 'random', type: n.bot.type, flag: n.glyph || '♟', country: m.name, label: 'World, ' + n.name, cont: 'Back to the world' }); } catch (e) { console.error(e); }
      if (dead) return; if (win === w) closeWin(true); if (s()) s().remove(FKEY); cv.focus();
      afterFight(n, res === 'win' ? 'W' : res === 'draw' ? 'D' : res === 'loss' ? 'L' : null, first);
    };
    const afterFight = (n, res, first) => {
      if (!res) return say(n.name, ['The game was left unfinished. Come back any time.'], [{ label: 'OK' }]);
      const r = W.fightResult(hero, n, res, unix()); saveHero(hero); faces[n.id] = dirTo(n, pos);
      const lines = [res === 'W' ? '<b>You won!</b> +' + r.gold + ' gold.' : res === 'D' ? 'A draw. +' + r.gold + ' gold for the effort.' : esc(n.name) + ' wins this time. Train and come back.'];
      if (r && r.gear.length) lines.push('New gear: ' + r.gear.map(id => esc(W.gearById(id).name)).join(', ') + '. Wear it under the Gear tab.');
      if (r && r.titles.length) lines.push('New title: ' + r.titles.map(t => '"' + esc(t.label) + '"').join(', ') + '. Pick it under the Hero tab.');
      const c = W.chapter(hero); if (res === 'W' && c && W.chapterStarted(hero) && c.tasks.some(t => t.npc === n.id)) { const gv = npcById(c.giver); lines.push(W.chapterReady(hero, deps()) && c.giver !== n.id ? 'Story tasks done! Talk to ' + esc(gv ? gv.n.name : c.giver) + '.' : 'Story task done.'); }
      const da = duelAfter(n, res, first, OPP(), world(), here(), lessonDone), ls = da && da.lessons[0], more = [];   // a typed opponent: its own words, the scouting report (news on the first game), the lesson and its trainer
      if (da) {
        const said = [da.quote ? '<i>' + esc(n.name) + ': &ldquo;' + esc(da.quote) + '&rdquo;</i>' : '', da.reveal && da.report ? '<b>Scouting report:</b> ' + esc(da.report) : ''].filter(Boolean).join('<br>'); if (said) lines.push(said);
        if (ls) { lines.push('<b>Lesson:</b> ' + esc(ls.ref.label) + (ls.trainer ? '. ' + esc(ls.trainer.name) + ' can show you how to ' + esc(ls.verb) + ' (' + esc(ls.trainer.where) + ').' : '.'));
          if (canOpen(ls.ref)) more.push({ label: 'Open the lesson', act: () => openRef(ls.ref) }); if (ls.trainer) more.push({ label: 'Go to ' + ls.trainer.name, act: () => goTo(ls.trainer) }); }
        if (da.tip) setTip(da.tip); else if (res === 'L') setTip(null);   // a loss pushes nothing: the tip is dropped, the lesson waits in the dialogue
        OPP().markSeen(metKey(n));
      }
      W.news(hero, level()); saveHero(hero); showHud(); checkSkills();
      const giverHere = c && c.giver === n.id && W.chapterReady(hero, deps());
      say(n.name, lines, [{ label: giverHere ? 'Continue' : 'OK', pri: 1, act: giverHere ? () => talk(n) : null }].concat(more));
    };

    /* ---------- side panels ---------- */
    let selSkill = null;
    const trainedByAll = skill => {
      const p = Pg(), C = p && p.config; if (!C) return []; const BS = root.BoardSense, live = {}; (BS && BS.list ? BS.list() : []).forEach(x => { live[x.id] = x.name; });
      return Object.keys(C.sources).filter(k => k.indexOf(':') < 0 && C.sources[k][skill]).map(k => ({ id: k, rate: C.sources[k][skill], name: live[k] || (C.sourceNames || {})[k] || ({ tactic: 'Smart puzzles', botgame: 'Bot games' }[k]) || k[0].toUpperCase() + k.slice(1) })).sort((a, b) => b.rate - a.rate);
    };
    const skillDetail = id => {
      const p = Pg(), info = p && p.config && p.config.skills.find(k => k.id === id); if (!info) return '';
      const L = lvf(id), tn = p.toNext ? p.toNext(id) : { xp: 0, to: 0, frac: 0 }, un = W.skillUnlocks(id, root.RpgMaps), tr = npcById('trainer-' + id);
      return '<div class="rw-det"><h3>' + (SKILL_ICONS[id] || '') + ' ' + esc(info.name) + '</h3><small>' + esc(info.desc || '') + '</small><div style="margin-top:4px">Level <b>' + L + '</b> / 99</div><div class="rw-bar"><i style="width:' + Math.round((tn.frac || 0) * 100) + '%"></i></div>' +
        '<small>' + Math.floor(tn.xp) + ' XP' + (L < 99 && tn.to > tn.xp ? ' &middot; ' + Math.ceil(tn.to - tn.xp) + ' XP to level ' + (L + 1) : '') + '</small>' +
        '<h4>Trained by</h4><small>' + (trainedByAll(id).map(x => esc(x.name)).join(', ') || 'Games in the app') + '</small>' + (tr ? '<br><small>Trainer: ' + esc(tr.n.name) + ' in ' + esc(tr.m.name) + '</small>' : '') +
        '<h4>Opens</h4>' + (un.length ? '<ul class="rw-ul">' + un.map(x => '<li class="' + (L >= x.level ? 'done' : '') + '"><b>' + x.level + '</b><span>' + esc(x.text) + (L >= x.level ? ' &#10003;' : '') + '</span></li>').join('') + '</ul>' : '<small>Nothing yet. Skill levels also raise your rank.</small>') + '</div>';
    };
    const portrait = () => { const c = doc.createElement('canvas'); c.width = 16; c.height = 20; c.className = 'rw-port'; ART.person(c.getContext('2d'), 'hero', 'down', 0, 0, 4, gearObjs(hero, lv)); return c; };
    const worldSvg = () => {
      const R = root.RpgMaps, vis = hero.visited, sk = W.sketch(hero, R), lair = {}, onRoad = new Set(), COL = { meadow: '#6fb04a', forest: '#2f7a3a', coast: '#d6bd80', highland: '#8aa070', keep: '#9a98b0', mountain: '#dfe8f4', crypt: '#7a7488', grove: '#3aa078' }, seen = new Set(), SZ = { hub: 5.2, region: 4.2, road: 2.1, hidden: 2.8 }, unk = {}, edges = [];
      root.RpgTown.links(R).forEach(l => { const key = [l.a, l.b].sort().join('|'); if (seen.has(key)) return; seen.add(key); const av = vis[l.a], bv = vis[l.b]; if (!av && !bv) return; if (!(av && bv) && l.door.inner) return; edges.push({ a: R[l.a].wm, b: R[l.b].wm, both: av && bv }); if (!(av && bv)) unk[av ? l.b : l.a] = 1; });
      // the Elder's sketch: the road from Pawnford to each lair you have not found, and the lair itself as a red ?
      sk.lairs.forEach(l => { lair[l.map] = l; if (l.found) return; (mapRoute(R, 'town', l.map) || []).forEach(hp => { if (hp.door.inner) return; onRoad.add(hp.to); const a = R[hp.from].wm, b = R[hp.to].wm; if (!edges.some(e => (e.a === a && e.b === b) || (e.a === b && e.b === a))) edges.push({ a, b, both: false }); }); });
      const shown = Object.keys(R).filter(k => vis[k] || (unk[k] && R[k].kind !== 'hidden') || onRoad.has(k));
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; shown.forEach(k => { const w = R[k].wm; x0 = Math.min(x0, w.x); y0 = Math.min(y0, w.y); x1 = Math.max(x1, w.x); y1 = Math.max(y1, w.y); });
      if (!shown.length) { x0 = y0 = 40; x1 = y1 = 60; } x0 -= 12; y0 -= 12; x1 += 12; y1 += 12;
      let vw = Math.max(50, x1 - x0), vh = Math.max(44, y1 - y0); x0 -= (vw - (x1 - x0)) / 2; y0 -= (vh - (y1 - y0)) / 2; const fs = Math.max(2.8, Math.min(vw, 70) / 15);
      let sv = '<svg class="rw-wm" viewBox="' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' ' + vw.toFixed(1) + ' ' + vh.toFixed(1) + '"><rect x="' + (x0 - 5) + '" y="' + (y0 - 5) + '" width="' + (vw + 10) + '" height="' + (vh + 10) + '" fill="#171208"/>';
      edges.forEach(e => { sv += '<line x1="' + e.a.x + '" y1="' + e.a.y + '" x2="' + e.b.x + '" y2="' + e.b.y + '" stroke="' + (e.both ? '#b89a58' : '#6a5a38') + '" stroke-width="' + (e.both ? 1.2 : .9) + '"' + (e.both ? '' : ' stroke-dasharray="1.6 1.6"') + '/>'; });
      shown.forEach(k => { const mw = R[k], w = mw.wm, r = SZ[mw.kind] || 3;
        if (vis[k]) { sv += '<circle cx="' + w.x + '" cy="' + w.y + '" r="' + r + '" fill="' + (COL[mw.pal] || '#999') + '" stroke="#0d0904" stroke-width=".7"/>' + (mw.stones.some(s => hero.stones[s.id]) ? '<path d="M' + (w.x + r * .7) + ' ' + (w.y - r - .8) + 'l1.2 1.7l-1.2 1.7l-1.2-1.7z" fill="#8ae8ff"/>' : '') + ((mw.kind !== 'road' || k === mapName) ? '<text x="' + w.x + '" y="' + (w.y + r + fs) + '" font-size="' + fs + '" fill="#f1e3c0" stroke="#0d0904" stroke-width=".5" paint-order="stroke" text-anchor="middle">' + esc(mw.name) + '</text>' : '');
          if (k === mapName) sv += '<circle cx="' + w.x + '" cy="' + w.y + '" r="' + (r + 1.6) + '" fill="none" stroke="#fff" stroke-width=".8"><animate attributeName="opacity" values="1;.15;1" dur="1.4s" repeatCount="indefinite"/></circle>'; }
        else if (lair[k]) sv += '<circle class="rw-lair" cx="' + w.x + '" cy="' + w.y + '" r="' + r + '" fill="#2a1814" stroke="#c8503a" stroke-width=".8" stroke-dasharray="1.2 1"/><text x="' + w.x + '" y="' + (w.y + fs * .45) + '" font-size="' + fs * 1.3 + '" fill="#e87a5a" font-weight="700" text-anchor="middle">?</text><text x="' + w.x + '" y="' + (w.y + r + fs) + '" font-size="' + fs + '" fill="#e8c8a8" stroke="#0d0904" stroke-width=".5" paint-order="stroke" text-anchor="middle">' + esc(lair[k].role) + '</text>';
        else sv += '<circle cx="' + w.x + '" cy="' + w.y + '" r="' + r * .8 + '" fill="#2a2418" stroke="#6a5a38" stroke-width=".6" stroke-dasharray="1 1"/><text x="' + w.x + '" y="' + (w.y + fs / 3) + '" font-size="' + fs + '" fill="#8a7a58" text-anchor="middle">?</text>'; });
      return sv + '</svg>';
    };
    const panelHtml = t => {
      lv = level(); const p = Pg();
      if (t === 'skills') { const li = W.levelInfo(total());
        return '<div class="rw-skh"><b style="font-size:15px;color:#ffe48a">Skills</b> <small style="float:right">Total level <b>' + total() + '</b> &middot; rank ' + li.level + '</small></div><div class="rw-skg" style="margin-top:6px">' + W.SKILLS.map(id => { const L = lvf(id), tn = p && p.toNext ? p.toNext(id) : { frac: 0 };
          return '<button class="rw-sk' + (selSkill === id ? ' on' : '') + (upSkills[id] ? ' up' : '') + '" data-sk="' + id + '" title="' + esc(W.skillName(id)) + '"><span class="ico">' + (SKILL_ICONS[id] || '') + '</span><span class="lv">' + L + '<i>/99</i></span><i style="width:' + Math.round((tn.frac || 0) * 100) + '%"></i></button>'; }).join('') + '</div>' +
          (selSkill ? skillDetail(selSkill) : '<div class="rw-help">Tap a skill: its XP, what trains it and what it opens. Skill levels open bridges, paths, runes, chests, gear and story steps. Play the app\'s games to raise them.</div>'); }
      if (t === 'hero') {
        const li = W.levelInfo(total()), own = W.titlesOwned(hero, lv, titlesProg()), cur = hero.title && own.some(x => x.id === hero.title) ? hero.title : '';
        return '<button class="rw-btn" data-leave="1" style="float:right">Leave world</button><div class="rw-portw"></div><b style="font-size:16px;color:#ffe48a">Rank ' + li.level + '</b> ' + esc(W.titleLabel(hero, lv, titlesProg())) + '<div class="rw-bar" style="max-width:220px"><i style="width:' + Math.round(li.frac * 100) + '%"></i></div>' +
          '<small>' + (li.max ? 'Top rank reached.' : 'Total skill level ' + li.total + ' of ' + li.to + ' for rank ' + (li.level + 1) + '.') + '</small><br><b style="color:#ffe48a">' + hero.gold + '</b> gold &middot; Fights: ' + hero.stats.wins + ' won, ' + hero.stats.draws + ' drawn, ' + hero.stats.losses + ' lost<br>Story: ' + hero.story.ch + ' of ' + W.CHAPTERS.length + ' chapters &middot; Chests: ' + Object.keys(hero.chests).length + ' &middot; Places found: ' + Object.keys(hero.visited).length + '/' + mapNames().length +
          '<div style="clear:both;margin-top:6px">Title: <select data-title="1"><option value="">' + esc(W.rankTitle(lv).label) + ' (rank)</option>' + own.filter(x => !/^rank-/.test(x.id)).map(x => '<option value="' + esc(x.id) + '"' + (x.id === cur ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('') + '</select></div>' +
          '<h4>Ranks</h4><small>' + W.RANKS.map(r => (r.level <= lv ? '<span class="ok">' : '') + 'Rank ' + r.level + ': ' + esc(r.label) + (r.level <= lv ? '</span>' : '')).join(' &middot; ') + '</small>' +
          '<h4>Options</h4><label><input type="checkbox" data-opt="mute"' + (opts.mute ? ' checked' : '') + '> Mute sounds</label><br>Time of day: <select data-opt="time"><option value="">Real clock</option><option value="day"' + (opts.time === 'day' ? ' selected' : '') + '>Always day</option><option value="night"' + (opts.time === 'night' ? ' selected' : '') + '>Always night</option></select>' +
          '<div class="rw-help">Keys: arrows or WASD walk, E or Space use, K skills, G gear, Q quests, M map, C hero. Or tap where to go.</div>';
      }
      if (t === 'gear') {
        const own = W.gearOwned(hero, lv);
        return '<div class="rw-portw"></div><small>Gear shows on your character. Earn it with ranks, the story, boss wins, chests and side quests, or buy it from Merchant Pim in Port Castling. Some pieces need a skill level to wear.</small>' + W.SLOTS.map(sl => '<h4 style="clear:both">' + sl[0].toUpperCase() + sl.slice(1) + '</h4><div class="rw-grid">' + W.GEAR.filter(gr => gr.slot === sl).map(gr => {
          const has = own.includes(gr.id), on = hero.equip[sl] === gr.id, ww = has ? W.wearWhy(gr, lvf) : '';
          return '<div class="rw-card' + (has ? '' : ' lock') + (on ? ' on' : '') + '"><b>' + esc(gr.name) + '</b><br><small>' + (has ? (on ? 'Wearing' : 'Yours') : esc(W.gearWhy(gr))) + (gr.need ? '<br>Needs ' + esc(W.skillName(gr.need.skill)) + ' ' + gr.need.level : '') + '</small>' + (ww ? '<br><small class="no">' + esc(ww) + '</small>' : '') + '<br>' + (has && !ww ? '<button class="rw-btn" data-eq="' + gr.id + '">' + (on ? 'Take off' : 'Wear') + '</button>' : '') + '</div>';
        }).join('') + '</div>').join('');
      }
      if (t === 'quests') {
        const c = W.chapter(hero), done = W.CHAPTERS.slice(0, hero.story.ch), sh = W.shadows(hero), tg = m ? questTarget(hero, deps(), lvf, world(), here()) : null; let story = '';
        if (!c) story = '<div class="rw-card on">The story is complete. You are the Hero of the Realm.</div>';
        else { const num = W.CHAPTERS.indexOf(c) + 1;
          story = '<div class="rw-card on"><b>Chapter ' + num + ' of ' + W.CHAPTERS.length + ': ' + esc(c.title) + '</b><br><small>' + esc(c.why) + '</small><br>' + (c.req ? '<small>Skills: ' + needsHtml(c.req) + '</small><br>' : '') +
            (W.chapterStarted(hero) ? W.chapterTasks(hero, deps()).map(taskLine).join('<br>') + '<br>' : '') +
            (tg ? VERB[tg.kind] + '<b>' + esc(tg.name) + '</b>, ' + esc(tg.where) + strip(tg.spot, tg.name) : '') + '<small>Reward: ' + esc(payText(W.chapterReward(num))) + '</small></div>'; }
        const shadow = '<div class="rw-card">The four shadows (' + sh.done + ' of ' + sh.total + '): ' + sh.list.map(x => '<span class="' + (x.beaten ? 'ok' : '') + '">' + esc(x.name) + (x.beaten ? ' &#10003;' : '') + '</span>').join(', ') + '</div>';
        const all = quests(), T_ = MT(), side = [];
        mapNames().forEach(k => { const mm = anyMap(k); (mm ? mm.npcs : []).forEach(n => { if (!n.quest) return; const q = n.quest, rec = all[q.id], pr = questProgress(q, rec, T_), fin = hero.claimed[q.id] || (rec && rec.done); if (!rec && !hero.visited[k]) return;
          const cd = questCard(q, world(), here()), sp = toolPlace(world(), here(), q.tool);
          side.push('<div class="rw-card' + (fin ? '' : rec ? ' on' : ' lock') + '"><b>' + esc(q.text) + '</b><br><small>' + esc(n.name) + ', ' + esc(mm.name) + '</small><br>' + (fin ? '<span class="ok">Done</span>' : rec ? pr.have + '/' + pr.need + (pr.done ? ' - talk to ' + esc(n.name) : '') : 'Not taken yet') +
            (fin ? '' : '<br><small>' + (cd.place ? esc(cd.place) + ', ' + esc(cd.where) + '. ' : '') + 'Reward: ' + esc(cd.reward) + '</small>' + (rec ? (pr.done ? strip({ map: k }, n.name) : sp ? strip(sp, sp.name) : '') : '')) + '</div>'); }); });
        return '<h4>Story</h4>' + story + shadow + (done.length ? '<small>Finished: ' + done.map((d, i) => (i + 1) + '. ' + esc(d.title)).join(' &middot; ') + '</small>' : '') + '<h4>Side quests</h4><div class="rw-grid" style="grid-template-columns:1fr">' + side.join('') + '</div>';
      }
      // map
      const R = root.RpgMaps, stones = W.travelStones(hero, R).sort((a, b) => ((root.RpgTown.ORDER.indexOf(a.map) + 1) || 99) - ((root.RpgTown.ORDER.indexOf(b.map) + 1) || 99));
      const regs = mapNames().filter(k => hero.visited[k]).map(k => { const mm = anyMap(k); const gs = mm.gates.map(gt => { const ok = W.skillGate(gt, lvf).ok; return '<small class="' + (ok ? 'ok' : 'no') + '">' + esc(gt.label) + ' (' + esc(W.needText(gt.need)) + ')' + (ok ? ' open' : ' shut') + '</small>'; }).join('<br>'), boss = mm.npcs.find(n => n.boss);
        return '<div class="rw-card' + (k === mapName ? ' on' : '') + '"><b>' + esc(mm.name) + '</b>' + (k === mapName ? ' <small>(you are here)</small>' : '') + (boss ? '<br><small>Boss: ' + esc(boss.name) + ' (' + boss.bot.elo + ')' + (hero.wins[boss.id] ? ' - beaten' : '') + '</small>' : '') + (gs ? '<br>' + gs : '') + '</div>'; }).join('');
      return worldSvg() + (W.sketch(hero, R).open ? '<div class="rw-help"><b>The Elder\'s sketch:</b> the four shadows hide where you see a red ?. Find each place to fill it in.</div>' : '') + '<div class="rw-help">Places show up when you reach them. Touch a waystone to be able to come back to it.</div><h4>Fast travel</h4>' + (stones.length ? stones.map(st => '<div style="display:flex;gap:6px;align-items:center;margin:3px 0"><span style="flex:1">' + esc(st.name) + '<br><small>' + esc(st.mapName) + '</small></span><button class="rw-btn" data-go="' + st.id + '">Travel</button></div>').join('') : '<small>No waystones yet. Find the stone in Pawnford.</small>') + '<h4>Places</h4><div class="rw-grid">' + regs + '</div>';
    };
    const isNarrow = () => (host.clientWidth || 1000) < 760;
    const refreshPanel = () => {
      if (!tab) return; panel.innerHTML = panelHtml(tab); upSkills = {};
      const pw = panel.querySelector('.rw-portw'); if (pw) pw.replaceWith(portrait());
      const sel = panel.querySelector('select[data-title]'); if (sel) sel.onchange = () => { hero.title = sel.value || null; saveHero(hero); showHud(); };
      panel.querySelectorAll('[data-opt]').forEach(el => { el.onchange = () => { opts[el.dataset.opt] = el.type === 'checkbox' ? el.checked : el.value; if (s()) s().set(OKEY, opts); }; });
    };
    const openPanel = t => { tab = t; if (t === 'skills') dots.skills = 0; side.classList.add('open'); refreshPanel(); showHud(); };
    const closePanel = () => { side.classList.remove('open'); cv.focus(); };
    const panelBlocks = () => isNarrow() && side.classList.contains('open');
    const fastTravel = async id => {
      const st = W.stoneList(root.RpgMaps).find(x => x.id === id); if (!st || !hero.stones[id] || busy) return;
      if (isNarrow()) closePanel(); const nm = await loadMap(st.map); if (!nm) return; const sp = root.RpgTown.spotNear(nm, st.x, st.y) || nm.spawn; jingle([880, 1175]); await travel(st.map, sp, 'down');
    };
    panel.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.sk) { selSkill = selSkill === d.sk ? null : d.sk; return openPanel('skills'); }
      if (d.eq) { const gr = W.gearById(d.eq); if (hero.equip[gr.slot] === gr.id) W.unequip(hero, gr.slot); else if (!W.equip(hero, gr.id, level(), lvf)) toast(W.wearWhy(gr, lvf) || 'You cannot wear that yet.'); saveHero(hero); return openPanel('gear'); }
      if (d.go) return fastTravel(d.go);
      if (d.leave) { if (ctx.leave) ctx.leave(); }
    };
    tabsEl.onclick = e => { const b = e.target.closest('button[data-t]'); if (!b) return; if (isNarrow() && tab === b.dataset.t && side.classList.contains('open')) closePanel(); else openPanel(b.dataset.t); };

    /* ---------- doors, steps and input ---------- */
    const enterDoor = d => {
      route = []; goal = null; held = null;
      if (d.map) {
        const gt = W.gate(d.need, hero, level(), lvf);
        if (!gt.ok) return say(d.label || 'The road', [esc(gt.why), lockText(d.label || 'The road', exitHow(d.need))], [{ label: 'OK' }]);
        return travel(d.map, d.spawn, d.exit === 'n' ? 'up' : d.exit === 's' ? 'down' : d.exit === 'w' ? 'left' : d.exit === 'e' ? 'right' : dir);
      }
      if (d.place === 'palace') return openPalace(d);
      if (d.place === 'shop') return openShop();
      enterBuilding(d);
    };
    const arrive = quiet => {
      if (!m) return;
      if (fog && W.fogReveal(fog, m.w, m.h, pos.x, pos.y, 6)) { fogDirty++; if (fogDirty > 14) { fogDirty = 0; saveFog(); } }
      const st = m.stones.find(x => Math.abs(x.x - pos.x) <= 1 && Math.abs(x.y - pos.y) <= 1); if (st) attune(st);
      const d = doorAt(m, pos.x, pos.y); if (d && !dlg && !win && !quiet) return enterDoor(d);
      if (goal && !route.length && !dlg && !win) { const it = interactNear(m, pos); if (it && it.o === goal.o) use(it); }
      if (!route.length) goal = null;
      if (wall && !route.length && !dlg && !win) { const g2 = wall; wall = null; bump(g2, true); }
    };
    const bump = (gt, force) => {
      const now = performance.now(); if (!force && now - lastBump < 900) return; lastBump = now; const tr = W.trainerOf(gt.need.skill, world());
      say(gt.label, [esc(gt.hint || W.GATE_TEXT[gt.kind] || 'Something blocks the way.'), lockText(gt.label, needHow(gt.need))], [{ label: 'OK' }, tr ? { label: 'Go to ' + tr.name, pri: 1, act: () => goTo(tr) } : null, { label: 'Show the skill', act: () => { selSkill = gt.need.skill; openPanel('skills'); } }].filter(Boolean));
    };
    const step = (dx, dy) => {
      dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'up' : 'down';
      const np = move(m, pos, dx, dy);
      if (np.x === pos.x && np.y === pos.y) { const gt = gateAt(m, pos.x + dx, pos.y + dy); if (gt && !gateOpen(m, gt)) bump(gt); return false; }
      from = { x: pos.x, y: pos.y }; t0 = performance.now(); pos = np; save(); return true;
    };
    const tapAt = (x, y) => {
      if (!m || dlg || win || busy) return; wall = null;
      if (panelBlocks()) return closePanel();
      const gt = gateAt(m, x, y); if (gt && !gateOpen(m, gt)) { if (Math.abs(pos.x - x) + Math.abs(pos.y - y) <= 3) return bump(gt); toast('Walk closer to see what blocks the way.'); return; }
      const n = npcAt(m, x, y), ob = chestAt(m, x, y) ? { t: 'chest', o: chestAt(m, x, y) } : stoneAt(m, x, y) ? { t: 'stone', o: stoneAt(m, x, y) } : signAt(m, x, y) ? { t: 'sign', o: signAt(m, x, y) } : null, target = n ? { t: 'npc', o: n } : ob;
      goal = target;
      if (target && adj1(target.o, pos)) return use(target);
      if (x === pos.x && y === pos.y) { const d = doorAt(m, x, y); if (d) enterDoor(d); return; }
      const r = path(m, pos, { x, y }); if (r && target) r.pop();
      route = r || [];
    };
    const DIR = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    const KTAB = { k: 'skills', g: 'gear', q: 'quests', m: 'world', c: 'hero' };
    const onKey = e => {
      if (!m || busy || !host.isConnected || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase(), dv = DIR[k];
      if (win) { if (k === 'escape' && !win.noclose) { e.preventDefault(); closeWin(); } return; }
      if (dv) { e.preventDefault(); if (dlg) return; if (panelBlocks()) closePanel(); route = []; goal = null; wall = null; held = dv; if (!from && !e.repeat) step(dv[0], dv[1]); }
      else if (k === 'e' || k === ' ' || k === 'enter') { e.preventDefault(); if (e.repeat) return; if (!dlg) { const it = interactNear(m, pos); if (it) use(it); else { const d = doorAt(m, pos.x, pos.y); if (d) enterDoor(d); } } else { const b = box.querySelector('button.rwpri') || box.querySelector('button'); if (b) b.click(); } }
      else if (k === 'escape') { if (dlg) close(); else if (panelBlocks()) closePanel(); }
      else if (!dlg && KTAB[k]) { e.preventDefault(); if (isNarrow() && tab === KTAB[k] && side.classList.contains('open')) closePanel(); else openPanel(KTAB[k]); }
    };
    const onUp = e => { const dv = DIR[e.key.toLowerCase()]; if (held && dv === held) held = null; };
    const onBlur = () => { held = null; };
    // camera: follows the drawn (sliding) position; maps smaller than the view are centred
    const camAxis = (p, size, view) => size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, p + P / 2 - view / 2));
    const drawPos = now => { if (!from) return { x: pos.x * P, y: pos.y * P, k: 1 }; const k = Math.min(1, (now - t0) / STEP); return { x: Math.round((from.x + (pos.x - from.x) * k) * P), y: Math.round((from.y + (pos.y - from.y) * k) * P), k }; };
    const tileFromEvent = e => { const r = cv.getBoundingClientRect(), dp = drawPos(performance.now()), cx = Math.round(camAxis(dp.x, m.w * P, cv.width)), cy = Math.round(camAxis(dp.y, m.h * P, cv.height)); return { x: Math.floor(((e.clientX - r.left) / r.width * cv.width + cx) / P), y: Math.floor(((e.clientY - r.top) / r.height * cv.height + cy) / P) }; };
    cv.onclick = e => { if (!m) return; cv.focus(); const t = tileFromEvent(e); tapAt(t.x, t.y); };
    cv.onmousemove = e => { if (!m) return; const t = tileFromEvent(e); hover = npcAt(m, t.x, t.y) || chestAt(m, t.x, t.y) || stoneAt(m, t.x, t.y) || signAt(m, t.x, t.y) || doorAt(m, t.x, t.y); cv.style.cursor = hover ? 'pointer' : 'default'; };
    const markerOf = n => { const mk = W.marker(hero, n, quests()[n.quest && n.quest.id], deps()); return mk || (n.boss && !hero.wins[n.id] ? 'boss' : n.bot && !hero.wins[n.id] ? 'fight' : ''); };
    const npcPos = (n, now) => { if (n._from && now - n._t0 < STEP * 1.5) { const k = (now - n._t0) / (STEP * 1.5); return { x: Math.round((n._from.x + (n.x - n._from.x) * k) * P), y: Math.round((n._from.y + (n.y - n._from.y) * k) * P), walk: 1 + (Math.floor(now / 120) % 2) }; } return { x: n.x * P, y: n.y * P, walk: 0 }; };
    let lastDraw = 0;

    /* ---------- drawing ---------- */
    const draw = now => {
      const fr = Math.floor(now / 450) % 4;
      g.fillStyle = '#0c0a07'; g.fillRect(0, 0, cv.width, cv.height); if (!m) return;
      const dt = Math.min(.1, (now - lastDraw) / 1000); lastDraw = now;
      ART.setStory(m, W.storyArt(hero));   // the story changes the pictures: ghost ship, stolen chess sets, keep lamps
      const tn = ART.tint(hourNow(), ART.lightOf(m)), dp = drawPos(now), cx = Math.round(camAxis(dp.x, m.w * P, cv.width)), cy = Math.round(camAxis(dp.y, m.h * P, cv.height));
      cam.x = cx; cam.y = cy; g.drawImage(ART.layer(m, fr), -cx, -cy);
      m.doors.forEach(d => { if (d.exit && !d.inner) ART.arrow(g, d.exit, d.x * P - cx, d.y * P - cy, !W.gate(d.need, hero, lv, lvf).ok, now); });
      if (route.length) { const t = route[route.length - 1]; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.strokeRect(t.x * P - cx + 2.5, t.y * P - cy + 2.5, P - 5, P - 5); }
      if (now - marksT > 500) { marksT = now; marks = {}; m.npcs.forEach(n => { marks[n.id] = markerOf(n); }); showTrack(); }
      const x0 = Math.max(0, Math.floor(cx / P) - 1), x1 = Math.min(m.w - 1, Math.ceil((cx + cv.width) / P) + 1), y0 = Math.max(0, Math.floor(cy / P) - 1), y1 = Math.min(m.h - 1, Math.ceil((cy + cv.height) / P) + 2);
      const heroRow = Math.max(y0, Math.min(y1, Math.ceil(dp.y / P))), gear = gearObjs(hero, lv), walkStep = from && dp.k < 1 ? (Math.floor(now / 110) % 2) + 1 : 0, hasG = m.gates.length > 0;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) { if (hasG) { const gt = gateAt(m, x, y); if (gt && gt.kind === 'hidden' && gateOpen(m, gt)) continue; } ART.object(g, m, x, y, x * P - cx, y * P - cy, fr); }
        if (m._gr[y]) m._gr[y].forEach(q => { if (q.x >= x0 && q.x <= x1) ART.gate(g, q.gt.kind, gateOpen(m, q.gt), q.x * P - cx, q.y * P - cy, now, q.gt.dir, m, q.gt.look); });
        m.chests.forEach(c => { if (c.y === y && c.x >= x0 && c.x <= x1) ART.chest(g, c.x * P - cx, c.y * P - cy, !!hero.chests[c.id], c.need && !W.needsOk(c.need, lvf)); });
        m.stones.forEach(st => { if (st.y === y && st.x >= x0 && st.x <= x1) ART.stone(g, st.x * P - cx, st.y * P - cy, !!hero.stones[st.id], now); });
        m.signs.forEach(sg => { if (sg.y === y && sg.x >= x0 && sg.x <= x1) ART.sign(g, sg.x * P - cx, sg.y * P - cy); });
        m.npcs.forEach(n => { if (n.hidden || n.y !== y || n.x < x0 - 1 || n.x > x1 + 1) return; const np = npcPos(n, now), X = np.x - cx, Y = np.y - cy; if (n.boss) { g.fillStyle = 'rgba(200,40,60,' + (0.25 + 0.12 * Math.sin(now / 300)) + ')'; g.beginPath(); g.ellipse(X + 8, Y + 15, 9, 3, 0, 0, 7); g.fill(); } ART.person(g, n.look || 'trainer', faces[n.id] || 'down', np.walk, X, Y, null, n.id); });
        if (y === heroRow) ART.person(g, 'hero', dir, walkStep, dp.x - cx, dp.y - cy, gear);
      }
      m.npcs.forEach(n => { const mk = marks[n.id]; if (!n.hidden && (mk === 'boss' || mk === 'fight')) ART.badge(g, mk, n.x * P - cx, n.y * P - cy, now); });
      // animals
      const night = tn.night;
      critters.forEach(c => {
        if (c.a === 'screen') { const Y = ((c.y + now * c.sp / 1000) % 1) * cv.height, X = ((c.x * cv.width + Math.sin(now / 900 + c.s) * 6 + (c.c === 'snow' ? now * .004 : 0)) % cv.width + cv.width) % cv.width; ART.critter(g, c.c, X, Y, now, 1, c.s); return; }
        if ((c.c === 'bird' || c.c === 'butterfly' || c.c === 'gull') && night > .5) return; if (c.c === 'firefly' && night < .2) return;
        let X, Y, d = 1;
        if (c.a === 'sky') { const wr = m.w * P + 60; X = (((c.x + c.vx * now / 1000) % wr) + wr) % wr - 30; Y = c.y + Math.sin(now / 700 + c.ph) * 3; d = c.vx > 0 ? 1 : -1; }
        else if (c.a === 'float') { X = c.x + Math.sin(now / 800 + c.ph) * 9 + Math.cos(now / 1300 + c.s) * 5; Y = c.y + Math.cos(now / 900 + c.ph) * 7; }
        else if (c.a === 'fish') { X = c.x; Y = c.y; }
        else { const k = Math.min(1, (now - c.t0) / 260); X = (c.fx + (c.x - c.fx) * k) * P + 4; Y = (c.fy + (c.y - c.fy) * k) * P + 6; d = c.d; }
        X -= cx; Y -= cy; if (X < -12 || Y < -12 || X > cv.width + 12 || Y > cv.height + 12) return; ART.critter(g, c.c, X, Y, now, d, c.s);
      });
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 40 * dt; if (q.t > q.life) { parts.splice(i, 1); continue; } g.globalAlpha = 1 - q.t / q.life; g.fillStyle = q.c; g.fillRect(Math.round(q.x - cx), Math.round(q.y - cy), 2, 2); g.globalAlpha = 1; }
      // day and night
      if (tn.mul[0] < .97 || tn.mul[2] < .93) { g.globalCompositeOperation = 'multiply'; g.fillStyle = tn.css; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'source-over'; }
      ART.drawLights(g, m, cx, cy, cv.width, cv.height, tn.night, now, hero.stones);
      drawUi(cx, cy, dp, now);
    };
    // labels on the sharp overlay canvas
    const drawUi = (cx, cy, dp, now) => {
      const dpr = root.devicePixelRatio || 1, W2 = Math.round(stage.clientWidth * dpr), H2 = Math.round(stage.clientHeight * dpr);
      if (ui.width !== W2 || ui.height !== H2) { ui.width = W2; ui.height = H2; }
      u.clearRect(0, 0, ui.width, ui.height); if (!W2) return;
      const k = S * dpr, fs = Math.max(10, Math.round(3.4 * k)), vw = cv.width * S * dpr, vh = cv.height * S * dpr;
      const label = (t, x, y, col) => { if (x < -fs || x > vw + fs || y < -fs || y > vh + 2 * fs) return; u.font = '600 ' + fs + 'px "Trebuchet MS",system-ui,sans-serif'; u.textAlign = 'center'; u.textBaseline = 'bottom'; const w = u.measureText(t).width; x = Math.max(w / 2 + 4, Math.min(W2 - w / 2 - 4, x)); y = Math.max(fs + 4, Math.min(H2 - 4, y)); u.lineWidth = Math.max(2, fs / 4); u.lineJoin = 'round'; u.strokeStyle = 'rgba(0,0,0,.85)'; u.strokeText(t, x, y); u.fillStyle = col || '#fff'; u.fillText(t, x, y); };
      m.doors.forEach(d => {
        if (!d.label || d.x * P - cx < -P || d.x * P - cx > cv.width || d.y * P - cy < -P || d.y * P - cy > cv.height) return; const locked = d.need && !W.gate(d.need, hero, lv, lvf).ok, X = (d.x * P - cx + 8) * k;
        let Y = (d.y * P - cy - 1) * k, X2 = X;
        if (d.exit === 'n' && !d.inner) Y = (d.y * P - cy + P + 2) * k + fs; else if (d.exit === 's' && !d.inner) Y = (d.y * P - cy - 2) * k; else if (d.exit === 'e') X2 = X - 6 * fs; else if (d.exit === 'w') X2 = X + 6 * fs;
        label((locked ? 'Locked: ' : d.exit && !d.inner ? 'To ' : '') + d.label, X2, Y, locked ? '#ff9a9a' : d.exit ? '#bfe8ff' : '#ffe9a8');
      });
      m.gates.forEach(gt => { const c = (gt.cells || [])[0]; if (!c) return; const dist = Math.abs(c[0] * P - dp.x) + Math.abs(c[1] * P - dp.y); if (dist > 6 * P) return; const ok = gateOpen(m, gt); label(gt.label + (ok ? '' : ' (' + W.needText(gt.need) + ')'), (c[0] * P - cx + 8) * k, (c[1] * P - cy - 6) * k, ok ? '#a8f08c' : '#ff9a9a'); });
      m.chests.forEach(c => { if (Math.abs(c.x * P - dp.x) + Math.abs(c.y * P - dp.y) <= 4 * P) label(hero.chests[c.id] ? 'Empty chest' : c.need && !W.needsOk(c.need, lvf) ? 'Locked chest (' + W.needText(c.need) + ')' : 'Chest', (c.x * P - cx + 8) * k, (c.y * P - cy - 6) * k, '#ffe9a8'); });
      m.stones.forEach(st => { if (Math.abs(st.x * P - dp.x) + Math.abs(st.y * P - dp.y) <= 4 * P) label(st.name + (hero.stones[st.id] ? '' : ' (touch)'), (st.x * P - cx + 8) * k, (st.y * P - cy - 6) * k, '#8ae8ff'); });
      m.npcs.forEach(n => {   // '!' story or reward waiting, '?' a side quest to take: crisp bubbles
        if (n.hidden) return; const mk = marks[n.id]; if (mk !== '!' && mk !== '?') return;
        const X = (n.x * P - cx + 8) * k, Y = (n.y * P - cy - 8 + Math.sin(now / 250)) * k, rr = fs * 0.75;
        u.beginPath(); u.arc(X, Y, rr, 0, 7); u.fillStyle = mk === '!' ? '#f2c230' : '#f4f4f8'; u.fill(); u.lineWidth = Math.max(2, fs / 6); u.strokeStyle = '#241a1e'; u.stroke();
        u.font = '800 ' + Math.round(fs * 1.05) + 'px system-ui,sans-serif'; u.textAlign = 'center'; u.textBaseline = 'middle'; u.fillStyle = '#241a1e'; u.fillText(mk, X, Y + 1);
      });
      m.npcs.forEach(n => { if (n.hidden) return; const near = Math.abs(n.x * P - dp.x) + Math.abs(n.y * P - dp.y) <= 2.5 * P || hover === n; if (near) label(n.name + (n.bot ? ' (' + n.bot.elo + ')' : ''), (n.x * P - cx + 8) * k, (n.y * P - cy - (marks[n.id] ? 15 : 5)) * k, n.boss ? '#ff8a8a' : n.rare ? '#c8b0ff' : '#fff'); });
      if (track && !dlg && !win) {   // the quest target: a gold arrow above it, or on the screen edge pointing to it
        const w = track.t.wp, r = fs * 0.9, X = (w.x * P - cx + 8) * k, Y = (w.y * P - cy - 14 + Math.sin(now / 220) * 2) * k; let ax = X, ay = Y, ang = Math.PI / 2;
        if (X < 16 || X > W2 - 16 || Y < 16 || Y > H2 - 16) { const dx = X - W2 / 2, dy = Y - H2 / 2, sc = Math.min((W2 / 2 - 24) / Math.abs(dx || 1e-6), (H2 / 2 - 24) / Math.abs(dy || 1e-6)); ax = W2 / 2 + dx * sc; ay = H2 / 2 + dy * sc; ang = Math.atan2(dy, dx); }
        u.save(); u.translate(ax, ay); u.rotate(ang - Math.PI / 2); u.beginPath(); u.moveTo(0, r); u.lineTo(-r * .8, -r * .7); u.lineTo(r * .8, -r * .7); u.closePath(); u.fillStyle = '#f2c230'; u.fill(); u.lineWidth = Math.max(2, fs / 6); u.lineJoin = 'round'; u.strokeStyle = '#241a1e'; u.stroke(); u.restore();
      }
      if (!dlg && !win) { const it = interactNear(m, pos); if (it) { u.font = '600 ' + fs + 'px system-ui,sans-serif'; u.textAlign = 'left'; u.textBaseline = 'bottom'; u.lineWidth = 3; u.strokeStyle = '#000'; const tx = 'E: ' + (it.t === 'npc' ? 'talk' : it.t === 'chest' ? 'open' : it.t === 'stone' ? 'touch' : 'read'); u.strokeText(tx, 10, H2 - 8 - (isNarrow() ? 56 : 0)); u.fillStyle = '#fff'; u.fillText(tx, 10, H2 - 8 - (isNarrow() ? 56 : 0)); } }
    };
    // the minimap: only tiles you have been near are drawn
    const miniCols = {};
    const drawMini = now => {
      if (!m || !fog || !mm.getContext) return; const ts = Math.max(2, Math.min(4, Math.floor(150 / Math.max(m.w, m.h))));
      mm.width = m.w * ts; mm.height = m.h * ts; const k = Math.max(1, Math.min(3, Math.floor(262 / mm.width), Math.floor(170 / mm.height))); mm.style.width = mm.width * k + 'px';
      const mg = mm.getContext('2d'); mg.fillStyle = '#0a0806'; mg.fillRect(0, 0, mm.width, mm.height);
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (fog[y * m.w + x]) { const ch = m.rows[y][x]; const nm = (m.legend[ch] || {}).name, ck = ch + (m._sk || ''); mg.fillStyle = miniCols[ck] || (miniCols[ck] = ART.miniColor((m._alias && m._alias[nm]) || nm)); mg.fillRect(x * ts, y * ts, ts, ts); }
      const dot = (x, y, col, big) => { mg.fillStyle = col; mg.fillRect(x * ts - (big ? 1 : 0), y * ts - (big ? 1 : 0), ts + (big ? 2 : 0), ts + (big ? 2 : 0)); }, seen = (x, y) => fog[y * m.w + x];
      m.gates.forEach(gt => (gt.cells || []).forEach(([x, y]) => { if (seen(x, y)) dot(x, y, gateOpen(m, gt) ? '#f2c230' : '#e04a3a', true); }));
      m.doors.forEach(d => { if (seen(d.x, d.y)) dot(d.x, d.y, '#ffd24a', true); }); m.chests.forEach(c => { if (seen(c.x, c.y)) dot(c.x, c.y, hero.chests[c.id] ? '#7a5a2a' : '#e8902a', true); });
      m.stones.forEach(st => { if (hero.stones[st.id] || seen(st.x, st.y)) dot(st.x, st.y, '#8ae8ff', true); });
      m.npcs.forEach(n => { if (!n.hidden && seen(n.x, n.y)) dot(n.x, n.y, marks[n.id] === '!' ? '#f2c230' : '#e8e8e8'); });
      if (track) { const w = track.t.wp, g2 = Math.floor(now / 350) % 2 ? 3 : 2; mg.fillStyle = '#ffd24a'; mg.fillRect(w.x * ts - g2, w.y * ts - g2, ts + 2 * g2, ts + 2 * g2); mg.strokeStyle = '#241a1e'; mg.lineWidth = 1; mg.strokeRect(w.x * ts - g2 + .5, w.y * ts - g2 + .5, ts + 2 * g2 - 1, ts + 2 * g2 - 1); }
      mg.strokeStyle = 'rgba(255,255,255,.55)'; mg.lineWidth = 1; mg.strokeRect(Math.max(0, cam.x / P * ts) + .5, Math.max(0, cam.y / P * ts) + .5, Math.min(m.w * ts - 1, cv.width / P * ts), Math.min(m.h * ts - 1, cv.height / P * ts));
      if (Math.floor(now / 400) % 2) dot(pos.x, pos.y, '#ffffff', true); else dot(pos.x, pos.y, '#e03030', true);
    };
    const cam = { x: 0, y: 0 };

    /* ---------- the loop ---------- */
    let lastSize = '';
    const resize = () => {
      const w = stage.clientWidth || 800, h = stage.clientHeight || 500, key = w + 'x' + h; if (key === lastSize) return; lastSize = key;
      S = Math.max(2, Math.min(4, Math.round(w / (P * 22)))); cv.width = Math.ceil(w / S); cv.height = Math.ceil(h / S); cv.style.width = cv.width * S + 'px'; cv.style.height = cv.height * S + 'px'; g.imageSmoothingEnabled = false;
    };
    let hidT = 0;
    const tick = now => {
      if (dead) return; raf = requestAnimationFrame(tick); resize();
      if (m && from && now - t0 >= STEP) { from = null; arrive(); }
      if (m && !from && !dlg && !win && !busy && !panelBlocks()) {
        if (held) step(held[0], held[1]);
        else if (route.length) { const st = route[0]; if (walkable(m, st.x, st.y)) { route.shift(); step(st.x - pos.x, st.y - pos.y); } else { route = []; goal = null; } }
      }
      if (m && !dlg && !win) {
        m.npcs.forEach(n => { if (!n.wander || n.hidden) return; if (!n._next) n._next = now + 1000 + rnd() * 3000; if (now < n._next) return; n._next = now + 2200 + rnd() * 4500;
          const st = root.RpgTown.wanderStep(m, n, rnd, pos); if (st) { n._from = { x: n.x, y: n.y }; faces[n.id] = dirTo(n, st); n.x = st.x; n.y = st.y; n._t0 = now; } });
        critters.forEach(c => critStep(c, now));
      }
      if (m && now - hidT > 3000) { hidT = now; m.npcs.forEach(n => { n.hidden = !root.RpgTown.npcOn(n, hourNow()); }); }
      try { draw(now); } catch (e) { console.error(e); }
      if (win && win.draw) { try { win.draw(now); } catch (e) { console.error(e); } }
      if (now - mmT > 220) { mmT = now; try { drawMini(now); } catch (e) { console.error(e); } }
    };

    /* ---------- start ---------- */
    const onResize = () => { lastSize = ''; };
    doc.addEventListener('keydown', onKey); doc.addEventListener('keyup', onUp); root.addEventListener('blur', onBlur); root.addEventListener('resize', onResize);
    const bus = ctx.bus || (root.ChessApp && root.ChessApp.bus);
    if (bus && bus.on) {
      cleanups.push(bus.on('prog:xp', e => { if (dead) return; drop(e && e.gains); setTimeout(() => { if (!dead) { checkSkills(); showHud(); } }, 60); }));
      cleanups.push(bus.on('prog:levelUp', () => { if (!dead) setTimeout(checkSkills, 90); }));
    }
    // a jump from the app (ChessUI.show, a link inside a tool) opens in a World window, not a plain sheet; during a duel it is ignored
    if (ctx.onShow) ctx.onShow(tab => { if (dead) return false; if (win && win.noclose) return false; if (win && win.tool) return win.body; const T_ = MT(), tl = T_ && T_.list.find(x => x.tab === tab); const w = openWin({ title: tl ? tl.name : tab.charAt(0).toUpperCase() + tab.slice(1) }); w.tool = tab; w.cleanups.push(() => { if (ctx.stop) ctx.stop(w.body); }); return w.body; });
    const offUse = MT() ? MT().onUse(() => { if (!dead) news(); }) : null;
    const start = async () => {
      resize();
      const raw = s() ? s().get(KEY, null) : null, spt = W.startSpot(raw, root.RpgMaps);
      let ok = await enter(spt.map, spt.spawn ? null : { x: spt.x, y: spt.y }, spt.dir);
      if (!ok && !dead) ok = await enter('town'); if (dead || !ok) return;
      if (hero.story.ch > 0 || Object.keys(hero.wins).length) W.inferVisited(hero, root.RpgMaps, unix()).forEach(k => { const st = (root.RpgMaps[k].stones || [])[0]; if (st) W.visitStone(hero, st.id, unix()); });
      saveHero(hero); news();
      const pending = s() ? s().get(FKEY, null) : null;
      if (pending && pending.npc) { if (s()) s().remove(FKEY); const f = npcById(pending.npc); if (f) say(f.n.name, ['Our last game was left unfinished. Come back for a rematch any time.'], [{ label: 'OK' }]); }
      else if (!hero.story.ch && !W.chapterStarted(hero) && !hero.seen.intro) { hero.seen.intro = 1; saveHero(hero); dots.skills = 1; say('Pawnford', ['Welcome to the World. <b>Your goal:</b> free the realm from 4 shadows. <b>First step:</b> talk to Elder Rook, the one with the gold <b style="color:#f2c230">!</b>, just north of the fountain. The gold arrow shows the way: click the box at the top left to walk there.', 'Your <b>12 skills</b> open bridges, paths and chests, and every puzzle, game and book trains them. Open the Skills tab (K) to see them.'], [{ label: 'Let\'s go', pri: 1 }]); }
      if (!isNarrow()) openPanel(tab || 'skills'); else showHud();
      cv.focus();
    };
    start();
    raf = requestAnimationFrame(tick);
    return () => {
      dead = true; if (ctx.onShow) ctx.onShow(null); cancelAnimationFrame(raf); doc.removeEventListener('keydown', onKey); doc.removeEventListener('keyup', onUp); root.removeEventListener('blur', onBlur); root.removeEventListener('resize', onResize);
      cleanups.forEach(f => { try { f(); } catch (e) { } }); if (offUse) offUse(); try { saveFog(); } catch (e) { } closeWin(true); host.innerHTML = '';
    };
  };
  if (root.ChessMode) root.ChessMode.register({ id: 'rpg', name: 'RPG', label: 'World', icon: '🗺️', special: 1, vars: { bg: '#2a2014', panel: '#3a2c1a', panel2: '#33281a', line: '#6a5430', text: '#f1e3c0', mute: '#cdbd94', acc: '#d8a840', onacc: '#2a1a06', sqL: '#e6d3a0', sqD: '#6f8040' }, colors: ['#1f3a1f', '#5a3a1e', '#f2c230'], desc: 'A whole world to walk through. Your 12 chess skills (levels 1-99) are the core: skill levels open bridges, hidden paths, chests, gear and story steps, so you grow by playing the app.', css: CSS, mount, ways: (host, ctx) => mount(host, ctx) });
})();
