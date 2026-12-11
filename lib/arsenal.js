// Arsenal-ng command cheat sheet library (254 tools, 3016 actions from halilkirazkaya/arsenal-ng v2.1).
// Loads engines/arsenal-ng/arsenal.json and provides search, list and tool lookup.
const fs = require('fs');
const path = require('path');

function create(dataDir) {
  const file = path.join(__dirname, '..', 'engines', 'arsenal-ng', 'arsenal.json');
  let db = null;

  function load() {
    if (db) return db;
    if (!fs.existsSync(file)) return null;
    db = JSON.parse(fs.readFileSync(file, 'utf8'));
    return db;
  }

  function status() {
    const d = load();
    if (!d) return { ready: false, error: 'arsenal.json not found' };
    return { ready: true, version: d.version, tools: d.tools.length, actions: d.tools.reduce((s, t) => s + t.actions.length, 0) };
  }

  function search(query, limit) {
    const d = load();
    if (!d) return [];
    limit = Math.min(limit || 50, 200);
    const q = (query || '').toLowerCase().trim();
    if (!q) return d.tools.slice(0, limit).map(brief);
    const results = [];
    for (const t of d.tools) {
      const inName = t.tool.toLowerCase().includes(q);
      const inTags = t.tags.some(tag => tag.toLowerCase().includes(q));
      const matchingActions = t.actions.filter(a =>
        a.title.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q) || a.cmd.toLowerCase().includes(q)
      );
      if (inName || inTags || matchingActions.length) {
        results.push({
          tool: t.tool, tags: t.tags,
          score: (inName ? 10 : 0) + (inTags ? 5 : 0) + matchingActions.length,
          actions: matchingActions.length ? matchingActions.slice(0, 10) : t.actions.slice(0, 3),
          total: t.actions.length
        });
      }
      if (results.length >= limit * 3) break;
    }
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, limit);
  }

  function tool(name) {
    const d = load();
    if (!d) return null;
    const n = (name || '').toLowerCase();
    return d.tools.find(t => t.tool.toLowerCase() === n) || null;
  }

  function tags() {
    const d = load();
    if (!d) return [];
    const counts = {};
    for (const t of d.tools) for (const tag of t.tags) counts[tag] = (counts[tag] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count }));
  }

  function brief(t) { return { tool: t.tool, tags: t.tags, actions: t.actions.length }; }

  return { status, search, tool, tags };
}

module.exports = { create };
