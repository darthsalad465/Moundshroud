// Game library: every game the player has (against bots, from PGN files, later chess.com / lichess) in one place.
// Stored in IndexedDB (room for thousands of games, works with no server). Exposed as ChessApp.games.
//
// A game record: { id, source ('bot' | 'pgn' | 'chesscom' | 'lichess' | ...), white, black, whiteElo, blackElo, result, date (ISO), event, site,
//                  moves (UCI list), startFen, tags (all PGN tags), human, elo, extId (id on the other site, for de-duplication), ts }
//
// ChessApp.games.add(rec) / addMany(recs) / get(id) / remove(id) / list({q, source, sort}) / count() / importPGN(text, source) / exportPGN(recs) / setAna(id, ana)
// Games saved by the old store (ChessAna.GS, used by the analysis page) are copied in once and mirrored from then on.
(() => {
  const CA = window.ChessApp, AN = window.ChessAna; if (!CA || !AN) return;
  const DB = 'chessapp', ST = 'games';
  let dbp = null;
  const rq = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const open = () => dbp || (dbp = new Promise((ok, no) => {
    if (!window.indexedDB) return no(new Error('No IndexedDB'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore(ST, { keyPath: 'id' }); s.createIndex('date', 'date'); s.createIndex('key', 'key'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
  const store = async mode => (await open()).transaction(ST, mode).objectStore(ST);
  const keyOf = g => (g.startFen || '') + '|' + (g.moves || []).join(' ');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clean = (g, src) => {
    const t = g.tags || {};
    const iso = d => { const m = /^(\d{4})[.\-](\d{2}|\?\?)[.\-](\d{2}|\?\?)/.exec(String(d || '')); return m ? m[1] + '-' + (m[2] === '??' ? '01' : m[2]) + '-' + (m[3] === '??' ? '01' : m[3]) : ''; };
    const date = g.date && /^\d{4}-\d{2}-\d{2}T/.test(g.date) ? g.date : (iso(g.date || t.UTCDate || t.Date) || new Date().toISOString()).slice(0, 10);
    const o = { id: g.id || uid(), source: g.source || src || 'pgn', white: g.white || t.White || 'White', black: g.black || t.Black || 'Black', whiteElo: +g.whiteElo || +t.WhiteElo || 0, blackElo: +g.blackElo || +t.BlackElo || 0, result: g.result || t.Result || '*', date, event: g.event || t.Event || '', site: g.site || t.Site || '', moves: g.moves || [], startFen: g.startFen || null, tags: t, human: g.human, elo: g.elo, extId: g.extId || '' };
    if (g.unaided !== undefined) o.unaided = !!g.unaided;   /* bot game played with no coach, hint, guard or undo */
    if (g.ana) o.ana = g.ana;   /* analysis kept with the game: { rows, summary, mode, at } as made by ChessAna.analyzeGame */
    o.key = keyOf(o); o.ts = Date.parse(o.date) || 0; return o;
  };
  const sameKey = (a, b) => a.key === b.key || (a.extId && a.extId === b.extId);

  const games = {
    async all() { const s = await store('readonly'); return rq(s.getAll()); },
    async count() { const s = await store('readonly'); return rq(s.count()); },
    async get(id) { const s = await store('readonly'); return rq(s.get(id)); },
    async remove(id) { const s = await store('readwrite'); await rq(s.delete(id)); CA.bus.emit('games', { removed: id }); },
    /* adds many games at once; games already in the library (same moves, or same extId) are skipped. Returns { added, skipped } */
    async addMany(recs, src) {
      const have = await games.all(), keys = new Set(have.map(g => g.key)), ext = new Set(have.filter(g => g.extId).map(g => g.extId)); let added = 0, skipped = 0; const todo = [];
      for (const r of recs) { const g = clean(r, src); if (!g.moves.length && !g.startFen) { skipped++; continue; } if (keys.has(g.key) || (g.extId && ext.has(g.extId))) { skipped++; continue; } keys.add(g.key); if (g.extId) ext.add(g.extId); todo.push(g); }
      if (todo.length) { const d = await open(), t = d.transaction(ST, 'readwrite'), s = t.objectStore(ST); todo.forEach(g => s.put(g)); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = () => no(t.error); }); added = todo.length; }
      if (added) CA.bus.emit('games', { added }); return { added, skipped };
    },
    /* saves an analysis (ChessAna.analyzeGame result) on a game; the rest of the record stays as it is */
    async setAna(id, ana) { const g = await games.get(id); if (!g) return; g.ana = ana; await rq((await store('readwrite')).put(g)); CA.bus.emit('games', { analysed: id }); },
    async add(rec, src) { const r = await games.addMany([rec], src); return r; },
    /* keeps one game up to date (used to mirror the old store); the id stays the same */
    async upsert(rec, src) { const g = clean(rec, src), s = await store('readwrite'); const old = await rq(s.get(g.id)); if (!old) { const same = await rq(s.index('key').get(g.key)); if (same) return; } await rq((await store('readwrite')).put(Object.assign({}, old || {}, g))); },
    /* search text + source filter + sort; returns the matching games */
    async list(o) {
      o = o || {}; let a = await games.all(); const q = (o.q || '').toLowerCase().trim();
      if (o.source && o.source !== 'all') a = a.filter(g => g.source === o.source);
      if (q) a = a.filter(g => (g.white + ' ' + g.black + ' ' + g.event + ' ' + g.site).toLowerCase().includes(q));
      a.sort((x, y) => o.sort === 'old' ? x.ts - y.ts : y.ts - x.ts); return a;
    },
    /* reads PGN text (many games) and adds them. Calls onProgress(done, total). Returns { added, skipped, failed } */
    async importPGN(text, src, onProgress) {
      const parts = String(text || '').replace(/^﻿/, '').replace(/\r/g, '').split(/\n(?=\[Event\s+")/).filter(p => p.trim()); const recs = []; let failed = 0;
      for (let i = 0; i < parts.length; i += 40) {
        parts.slice(i, i + 40).forEach(p => { try { const r = AN.parsePGN(p); (r.games || []).forEach(g => { if (g.moves && g.moves.length && !g.error) recs.push(Object.assign({}, g, { tags: g.tags })); else failed++; }); } catch (e) { failed++; } });
        if (onProgress) onProgress(Math.min(parts.length, i + 40), parts.length); await new Promise(r => setTimeout(r, 0));
      }
      const r = await games.addMany(recs, src || 'pgn'); return Object.assign(r, { failed });
    },
    exportPGN(recs) { return recs.map(g => AN.toPGN({ white: g.white, black: g.black, result: g.result, moves: g.moves, startFen: g.startFen, tags: Object.assign({}, g.tags, g.whiteElo ? { WhiteElo: String(g.whiteElo) } : {}, g.blackElo ? { BlackElo: String(g.blackElo) } : {}), event: g.event || 'Game', site: g.site || 'Fianchetto', date: g.date })).join('\n'); },
    SOURCES: { bot: 'Bots', pgn: 'PGN files', chesscom: 'chess.com', lichess: 'lichess' }
  };
  CA.games = games;

  /* ---------- copy in the games from the old store, and mirror new ones ---------- */
  const GS = AN.GS, fromGS = g => ({ id: g.id, source: g.src === 'moundshroud' ? 'bot' : 'pgn', white: g.white, black: g.black, result: g.result, moves: g.moves, startFen: g.startFen, human: g.human, elo: g.elo, event: g.event, date: g.date, unaided: g.unaided, tags: g.tags || {} });
  const mirror = g => { if (g && g.moves) games.upsert(fromGS(g)).catch(() => { }); return g; };
  const oAdd = GS.add, oPatch = GS.patch;
  GS.add = function () { return mirror(oAdd.apply(this, arguments)); };
  GS.patch = function () { return mirror(oPatch.apply(this, arguments)); };
  addEventListener('load', () => { if (!CA.store.get('lib_migrated', false)) { Promise.all(GS.list().map(g => games.upsert(fromGS(g)))).then(() => CA.store.set('lib_migrated', true)).catch(() => { }); } });
})();
