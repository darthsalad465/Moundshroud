// Moundshroud Code extras (used by lib/harness-native.js): the parts an install-ready coding agent needs beyond the
// file tools.
//   · projectRules: the project's own instructions file (AGENTS.md, MOUNDSHROUD.md, CLAUDE.md), read at session start;
//   · checkpoints: a copy of every file before the agent changes it, so /undo puts the last turn's changes back;
//   · pageView + webSearch: a web page as a short numbered list (headings, text, links) that the model can follow by
//     number, and a DuckDuckGo search; both send an honest Moundshroud-Code user agent and never pose as a browser;
//   · checkFile: a syntax check after each edit (node --check, JSON.parse, python py_compile, the project's tsc/eslint);
//   · mcp: a client for Model Context Protocol servers over stdio, so any published MCP server's tools can be used.
const fs = require('fs'), path = require('path'), cp = require('child_process');

const UA = 'Moundshroud-Code/1.0 (+local coding agent)';
const cut = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 40) + '\n... (the rest is not shown)' : s; };

/* ---- project instructions ---- */
const RULE_FILES = ['AGENTS.md', 'MOUNDSHROUD.md', path.join('.moundshroud', 'rules.md'), 'CLAUDE.md'];
const RULES_CAP = 8000;
function projectRules(dir) {
  if (!dir) return null;
  for (const name of RULE_FILES) {
    const f = path.join(dir, name);
    try {
      const st = fs.statSync(f);
      if (!st.isFile() || st.size > 200000) continue;
      const text = fs.readFileSync(f, 'utf8').trim();
      if (text) return { file: f, name, text: cut(text, RULES_CAP) };
    } catch (e) { }
  }
  return null;
}

/* ---- checkpoints: each entry is one file as it was before one change ---- */
function checkpoints(root) {
  const index = () => path.join(root, 'index.json');
  const load = () => { try { const j = JSON.parse(fs.readFileSync(index(), 'utf8')); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
  const store = list => { fs.mkdirSync(root, { recursive: true }); fs.writeFileSync(index(), JSON.stringify(list.slice(-400))); };
  /* turn: the turn number the change belongs to; tool: what made the change */
  function save(full, turn, tool) {
    if (!root || !full) return null;
    let existed = false, size = 0;
    try { const st = fs.statSync(full); if (st.isDirectory()) return null; existed = true; size = st.size; } catch (e) { }
    if (size > 5e6) return null;                       // very large files are not copied
    const list = load();
    const id = (list.length ? list[list.length - 1].id : 0) + 1;
    fs.mkdirSync(root, { recursive: true });
    if (existed) fs.copyFileSync(full, path.join(root, id + '.bak'));
    const e = { id, file: full, existed, turn: +turn || 0, tool: String(tool || ''), at: Date.now() };
    list.push(e); store(list);
    return e;
  }
  /* the turns that have changes, newest first: [{ turn, files: [...], at }] */
  function turns() {
    const by = new Map();
    for (const e of load()) { const t = by.get(e.turn) || { turn: e.turn, files: [], at: e.at }; if (!t.files.includes(e.file)) t.files.push(e.file); t.at = Math.max(t.at, e.at); by.set(e.turn, t); }
    return [...by.values()].sort((a, b) => b.turn - a.turn);
  }
  /* puts back every file changed in the newest `count` turns, newest change first */
  function rewind(count) {
    const list = load();
    const keep = new Set(turns().slice(0, Math.max(1, +count || 1)).map(t => t.turn));
    const undo = list.filter(e => keep.has(e.turn)).sort((a, b) => b.id - a.id);
    const restored = [], failed = [];
    for (const e of undo) {
      try {
        if (e.existed) { fs.mkdirSync(path.dirname(e.file), { recursive: true }); fs.copyFileSync(path.join(root, e.id + '.bak'), e.file); }
        else if (fs.existsSync(e.file)) fs.unlinkSync(e.file);
        if (!restored.includes(e.file)) restored.push(e.file);
      } catch (err) { failed.push(e.file + ': ' + err.message); }
      try { fs.unlinkSync(path.join(root, e.id + '.bak')); } catch (err) { }
    }
    store(list.filter(e => !keep.has(e.turn)));
    return { ok: !failed.length, restored, failed, turns: keep.size };
  }
  return { save, turns, rewind, root };
}

/* ---- the web, as a numbered list ---- */
const unescape = h => String(h).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const plain = h => unescape(String(h).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/* a link's address, quoted or not (href="a.html", href='a.html', href=a.html); "#..." jumps inside the page are skipped */
const LINK = () => /<a\b[^>]*?\bhref\s*=\s*(?:"([^"#][^"]*)"|'([^'#][^']*)'|([^\s"'>#][^\s>]*))[^>]*>([\s\S]*?)<\/a>/gi;
const linkOf = (m, base) => { const raw = m[1] || m[2] || m[3]; try { const h = new URL(unescape(raw), base).href; return /^https?:/i.test(h) ? h : ''; } catch (e) { return ''; } };
/* one page becomes items: { kind: 'head'|'text'|'link'|'menu', text, href, links } in reading order */
function pageView(html, url) {
  const src = String(html || '');
  const title = plain((src.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
  let body = (src.match(/<main[\s\S]*?<\/main>/i) || src.match(/<article[\s\S]*?<\/article>/i) || src.match(/<body[\s\S]*<\/body>/i) || [src])[0];
  body = body.replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(nav|footer|aside)[\s\S]*?<\/\1>/gi, m => m.length < 20000 ? ' ' : m);
  /* a long list that is nothing but links is a menu: it becomes one item, so the article is not buried under it */
  const menus = [];
  body = body.replace(/<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi, (whole, tag, inner) => {
    const lis = inner.match(/<li\b[\s\S]*?(?=<li\b|$)/gi) || [];
    if (lis.length < 12) return whole;
    const links = []; let words = 0;
    for (const li of lis) {
      const lr = LINK(); let l, linkText = '';
      while ((l = lr.exec(li))) { const h = linkOf(l, url), t = plain(l[4]); if (h && t) { links.push({ text: cut(t, 80), href: h }); linkText += t; } }
      words += Math.max(0, plain(li).length - linkText.length);
    }
    if (links.length < lis.length * 0.8 || words > links.length * 15) return whole;
    menus.push(links);
    return '<p>\u0001MENU' + (menus.length - 1) + '\u0001</p>';
  });
  const items = [], seen = new Set();
  const re = new RegExp(/<(h[1-6])[^>]*>([\s\S]*?)<\/\1>|/.source + LINK().source + /|<(p|li|pre|blockquote|td|dd)[^>]*>([\s\S]*?)<\/\7>/.source, 'gi');
  const addLink = (h, t) => { if (h && t && t.length > 1 && !seen.has(h)) { seen.add(h); items.push({ kind: 'link', text: cut(t, 120), href: h }); } };
  let m;
  while ((m = re.exec(body)) && items.length < 600) {
    if (m[1]) { const t = plain(m[2]); if (t) items.push({ kind: 'head', text: t }); }
    else if (m[3] || m[4] || m[5]) addLink(linkOf([null, m[3], m[4], m[5]], url), plain(m[6]));
    else {
      const inner = m[8], mk = String(inner).match(/\u0001MENU(\d+)\u0001/);
      if (mk) { const links = menus[+mk[1]]; items.push({ kind: 'menu', text: 'menu of ' + links.length + ' links: ' + links.slice(0, 6).map(x => x.text).join(', ') + (links.length > 6 ? ', ...' : ''), links }); continue; }
      /* a paragraph keeps its links as numbered items after its text */
      const t = plain(inner);
      const onlyLinks = plain(inner.replace(LINK(), ' ')).length < 3;    // its words are all link text: the links say it
      if (t && t.length > 1 && !onlyLinks) items.push({ kind: 'text', text: t });
      const lr = LINK(); let l;
      while ((l = lr.exec(inner))) addLink(linkOf(l, url), plain(l[4]));
    }
  }
  if (!items.length) { const t = plain(body); if (t) items.push({ kind: 'text', text: t }); }
  return { url, title, items };
}
/* renders items from `from` until about `budget` characters: text is shortened to one line, every item has its number */
function renderView(view, from, budget) {
  const lines = [], start = Math.max(0, +from || 0), cap = Math.max(800, +budget || 2000);
  let used = 0, i = start;
  if (!start) lines.push('# ' + (view.title || view.url), view.url);
  for (; i < view.items.length; i++) {
    const it = view.items[i], n = '[' + (i + 1) + '] ';
    const line = it.kind === 'head' ? n + '## ' + it.text : it.kind === 'link' ? n + it.text + ' -> ' + it.href : it.kind === 'menu' ? n + it.text + ' (section: ' + (i + 1) + ' lists them)' : n + cut(it.text, 240).replace(/\n... \(the rest is not shown\)$/, ' ...');
    if (used + line.length > cap && lines.length > 2) break;
    lines.push(line); used += line.length;
  }
  const left = view.items.length - i;
  lines.push(left > 0 ? '(' + left + ' more items: call web_fetch with more: true)' : '(end of page)');
  lines.push('Next: web_fetch with link: <n> to open link n, section: <n> to read item n in full, find: "words" to search this page.');
  return { text: lines.join('\n'), next: i };
}
function findInView(view, words) {
  const w = String(words || '').toLowerCase().trim(); if (!w) return 'Say what to find.';
  const hits = view.items.map((it, i) => ({ it, i })).filter(x => x.it.text.toLowerCase().includes(w)).slice(0, 15);
  if (!hits.length) return '"' + words + '" is not on this page.';
  return hits.map(x => '[' + (x.i + 1) + '] ' + cut(x.it.text, 300)).join('\n');
}
/* DuckDuckGo's no-script results page, read with an honest user agent */
function parseSearch(html) {
  const out = [], src = String(html || '');
  /* each result runs from its title link to the next title link; its snippet is inside that stretch */
  const blocks = src.split(/(?=<a[^>]*class="[^"]*result__a[^"]*")/i).slice(1);
  for (const block of blocks) {
    if (out.length >= 10) break;
    const t = block.match(/^<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!t) continue;
    const sn = block.match(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|td)>/i);
    const m = [null, t[1], t[2], sn ? sn[1] : ''];
    let href = unescape(m[1]);
    const u = href.match(/[?&]uddg=([^&]+)/); if (u) { try { href = decodeURIComponent(u[1]); } catch (e) { } }
    if (href.startsWith('//')) href = 'https:' + href;
    if (!/^https?:/i.test(href) || /duckduckgo\.com\/y\.js/.test(href)) continue;
    out.push({ title: plain(m[2]), url: href, snippet: plain(m[3] || '') });
  }
  return out;
}
async function webSearch(query, fetchFn) {
  const q = String(query || '').trim(); if (!q) return { ok: false, error: 'Say what to search for.' };
  const f = fetchFn || fetch;
  const r = await f('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q), { headers: { 'user-agent': UA, accept: 'text/html' } });
  if (!r.ok) return { ok: false, error: 'The search answered ' + r.status + '.' };
  const results = parseSearch(await r.text());
  if (!results.length) return { ok: true, results, text: 'No results for "' + q + '" (or the search page refused this agent).' };
  return { ok: true, results, text: results.map((x, i) => '[' + (i + 1) + '] ' + x.title + '\n    ' + x.url + (x.snippet ? '\n    ' + cut(x.snippet, 220) : '')).join('\n') + '\nRead one with web_fetch and its url.' };
}

/* ---- a syntax check of one file after it changes ---- */
const has = (dir, rel) => { try { return fs.existsSync(path.join(dir, rel)); } catch (e) { return false; } };
function sh(cmd, args, cwd, ms) {
  const r = cp.spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: ms || 20000, windowsHide: true, shell: false });
  if (r.error) return { missing: r.error.code === 'ENOENT', ok: false, text: String(r.error.message) };
  return { ok: r.status === 0, text: ((r.stdout || '') + (r.stderr || '')).trim() };
}
let pythonCmd;
function python() {
  if (pythonCmd !== undefined) return pythonCmd;
  for (const c of process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python']) { const r = sh(c, ['--version'], undefined, 5000); if (r.ok && /Python 3/.test(r.text)) return (pythonCmd = c); }
  return (pythonCmd = '');
}
/* fast: only the checks that take well under a second; deep also runs the project's own tsc and eslint */
function checkFile(full, opts) {
  const o = opts || {}, ext = path.extname(full).toLowerCase(), dir = o.root || path.dirname(full);
  const problems = [];
  let ran = [];
  if (['.js', '.cjs', '.mjs'].includes(ext)) {
    const r = sh(process.execPath, ['--check', full], dir, 15000); ran.push('node --check');
    if (!r.ok) problems.push(r.text.split(/\r?\n/).filter(l => l && !/^\s*at |^Node\.js v/.test(l)).slice(0, 8).join('\n'));
  } else if (ext === '.json') {
    ran.push('JSON.parse');
    try { JSON.parse(fs.readFileSync(full, 'utf8').replace(/^﻿/, '')); } catch (e) { problems.push('JSON: ' + e.message); }
  } else if (ext === '.py') {
    const py = python();
    if (py) { const r = sh(py, ['-m', 'py_compile', full], dir, 15000); ran.push('python py_compile'); if (!r.ok) problems.push(r.text.split(/\r?\n/).slice(-6).join('\n')); }
  }
  if (o.deep) {
    const bin = n => path.join(dir, 'node_modules', '.bin', n + (process.platform === 'win32' ? '.cmd' : ''));
    if (['.ts', '.tsx', '.mts', '.cts'].includes(ext) && has(dir, 'tsconfig.json') && fs.existsSync(bin('tsc'))) {
      const r = sh(process.platform === 'win32' ? 'cmd.exe' : bin('tsc'), process.platform === 'win32' ? ['/d', '/c', bin('tsc'), '--noEmit', '-p', dir] : ['--noEmit', '-p', dir], dir, 120000); ran.push('tsc --noEmit');
      if (!r.ok) problems.push(cut(r.text, 3000));
    }
    if (['.js', '.cjs', '.mjs', '.ts', '.tsx', '.jsx'].includes(ext) && fs.existsSync(bin('eslint'))) {
      const r = sh(process.platform === 'win32' ? 'cmd.exe' : bin('eslint'), process.platform === 'win32' ? ['/d', '/c', bin('eslint'), full] : [full], dir, 60000); ran.push('eslint');
      if (!r.ok && r.text) problems.push(cut(r.text, 3000));
    }
  }
  return { ok: !problems.length, ran, problems, text: !ran.length ? 'No checker for ' + (ext || 'this file') + ' files.' : problems.length ? 'Problems (' + ran.join(', ') + '):\n' + problems.join('\n') : 'No problems (' + ran.join(', ') + ').' };
}

/* ---- MCP: Model Context Protocol servers over stdio ---- */
const MCP_FILES = dir => [path.join(dir, '.moundshroud', 'mcp.json'), path.join(dir, '.mcp.json')];
/* servers from the person's own settings (dataDir\mcp.json) are trusted; a project's own list waits for a yes */
function mcpConfig(dir, dataDir) {
  const out = [];
  const read = (f, fromProject) => {
    let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return; }
    const servers = (j && (j.mcpServers || j.servers)) || {};
    for (const [name, s] of Object.entries(servers)) {
      if (!s || typeof s !== 'object' || !s.command || out.some(x => x.name === name)) continue;
      if (!/^[A-Za-z0-9_-]{1,32}$/.test(name) || s.disabled) continue;
      out.push({ name, command: String(s.command), args: Array.isArray(s.args) ? s.args.map(String) : [], env: s.env && typeof s.env === 'object' ? s.env : {}, file: f, fromProject });
    }
  };
  if (dataDir) read(path.join(dataDir, 'mcp.json'), false);
  if (dir) for (const f of MCP_FILES(dir)) read(f, true);
  return out;
}
function mcpClient(server, opts) {
  const o = opts || {};
  let proc = null, buf = '', seq = 0, dead = '';
  const waiting = new Map();
  const spawn = o.spawn || ((cmd, args, so) => cp.spawn(cmd, args, so));
  function fail(why) {
    dead = why;
    for (const [, w] of waiting) { clearTimeout(w.t); w.done({ error: { message: why } }); }
    waiting.clear();
  }
  function onData(chunk) {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let msg; try { msg = JSON.parse(line); } catch (e) { continue; }
      if (msg.id != null && waiting.has(msg.id)) { const w = waiting.get(msg.id); waiting.delete(msg.id); clearTimeout(w.t); w.done(msg); }
    }
  }
  function rpc(method, params, ms) {
    if (dead) return Promise.resolve({ error: { message: dead } });
    const id = ++seq;
    return new Promise(done => {
      const t = setTimeout(() => { waiting.delete(id); done({ error: { message: method + ' took longer than ' + Math.round((ms || 30000) / 1000) + 's' } }); }, ms || 30000);
      waiting.set(id, { done, t });
      try { proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params: params || {} }) + '\n'); } catch (e) { fail('the server is not running'); }
    });
  }
  async function start() {
    const isWin = process.platform === 'win32';
    /* npx, uvx and .cmd launchers need cmd.exe on Windows; the arguments still go in one by one */
    const viaCmd = isWin && !/\.exe$/i.test(server.command) && !path.isAbsolute(server.command);
    try {
      proc = spawn(viaCmd ? 'cmd.exe' : server.command, viaCmd ? ['/d', '/s', '/c', server.command, ...server.args] : server.args,
        { cwd: o.cwd || undefined, env: Object.assign({}, process.env, server.env), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    } catch (e) { return { ok: false, error: 'It would not start: ' + e.message }; }
    proc.stdout.setEncoding && proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', d => onData(String(d)));
    proc.stderr && proc.stderr.on('data', () => { });
    proc.on('error', e => fail('It would not start: ' + e.message));
    proc.on('exit', code => fail('It stopped (code ' + code + ').'));
    const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'moundshroud-code', version: '1.0' } }, o.startMs || 60000);
    if (init.error) { stop(); return { ok: false, error: init.error.message || 'initialize failed' }; }
    try { proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n'); } catch (e) { }
    const listed = await rpc('tools/list', {}, 30000);
    if (listed.error) { stop(); return { ok: false, error: listed.error.message || 'tools/list failed' }; }
    const tools = ((listed.result && listed.result.tools) || []).filter(t => t && /^[A-Za-z0-9_.-]{1,64}$/.test(t.name)).slice(0, 80);
    return { ok: true, tools, server: init.result && init.result.serverInfo };
  }
  async function call(name, args) {
    const r = await rpc('tools/call', { name, arguments: args || {} }, o.callMs || 120000);
    if (r.error) return { ok: false, error: 'MCP ' + server.name + ': ' + (r.error.message || 'error') };
    const res = r.result || {};
    const text = (res.content || []).map(c => c.type === 'text' ? c.text : c.type === 'resource' ? (c.resource && (c.resource.text || c.resource.uri)) || '' : '(' + c.type + ' content)').join('\n');
    return res.isError ? { ok: false, error: cut(text || 'the tool reported an error', 8000) } : { ok: true, text: cut(text || '(no output)', 12000) };
  }
  function stop() { try { proc && proc.kill(); } catch (e) { } fail('stopped'); }
  return { start, call, stop, get alive() { return !!proc && !dead; } };
}
/* an MCP tool's name as the model sees it: mcp__<server>__<tool>, cut to 64 characters */
const mcpName = (server, tool) => ('mcp__' + server + '__' + tool).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64);
function mcpDefinition(server, t) {
  const schema = t.inputSchema && typeof t.inputSchema === 'object' ? t.inputSchema : { type: 'object', properties: {} };
  return { type: 'function', function: { name: mcpName(server, t.name), description: cut('[' + server + ' MCP] ' + (t.description || t.name), 900), parameters: schema } };
}

module.exports = { projectRules, RULE_FILES, checkpoints, pageView, renderView, findInView, parseSearch, webSearch, checkFile, mcpConfig, mcpClient, mcpName, mcpDefinition, UA };
