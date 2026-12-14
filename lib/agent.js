// The local coding agent: Claude Code's tools driven by a model that runs in Ollama on this PC.
// This module reports whether it is set up, lists the Ollama models that can drive it, and opens its launcher in a
// window of its own; it never runs commands for the agent. Nothing leaves this PC.
// The launcher lives in the user's home folder (gemma-agent\start-gemma-agent.cmd).
const runtime = require('./mserver');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');

const platform = require('./platform');
const safeDir = require('./safe-dir');
const modelOrder = require('./model-order');
const freeCatalog = require('./free-api-catalog');
const hosted = require('./mcode-providers');
const DATA = path.join(__dirname, '..', 'data');
const DIR = process.env.MOUNDSHROUD_AGENT_DIR || path.join(os.homedir(), 'gemma-agent');
const CMD = path.join(DIR, 'start-gemma-agent.cmd');
const SH = path.join(DIR, 'start-gemma-agent.sh');
const BASE = 'gemma4:e4b', MODEL = 'gemma4-agent';
/* a model that is not on this PC at all: the free pool, served to the harness through lib/agentbridge.js */
const FREE = 'free-agent';
/* the three tiers of whole-PC access: runs unasked, asks first, always refused (Claude Code reads it through --settings) */
const GUARD = path.join(__dirname, 'agent-guard.json');
const OLLAMA = { host: '127.0.0.1', port: 11434 };

const isDir = p => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } };
const bare = n => String(n || '').replace(/:latest$/, '');

/* Claude Code supplies the agent's tools: look in its usual home and on the PATH */
function claudePath() {
  return platform.which('claude', [path.join(platform.home(), '.local', 'bin')]);
}
const claudeFound = () => !!claudePath();

/* Each model the agent uses is a copy with a 32,000-token memory, made by the launcher on first use.
   Gemma keeps the copy it has always had; any other model gets "<its name>-agent". */
/* The memory window is how much of a session the model can hold at once, in tokens. 32k is the default; the larger
   sizes let a session run longer and cost more of this PC's memory. Each size is its own copy ("-64k", "-128k"). */
const CTX = [32768, 65536, 131072], CTX_DEFAULT = 32768;
const ctxTag = ctx => +ctx && +ctx !== CTX_DEFAULT ? '-' + Math.round(+ctx / 1024) + 'k' : '';
function agentName(base, ctx) {
  const b = bare(base);
  if (b === BASE || b === MODEL) return MODEL + ctxTag(ctx);
  return b.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '') + '-agent' + ctxTag(ctx);
}
const isCopy = n => /-agent(-\d+k)?$/.test(bare(n));

/* asks Ollama which models it has; cb(up, [{name, size}]) */
function tags(cb) {
  let done = false; const fin = (up, list) => { if (!done) { done = true; cb(up, list); } };
  /* five seconds: Ollama answers slowly while a picture or video is being made */
  const r = http.get({ ...OLLAMA, path: '/api/tags', timeout: 5000 }, res => {
    let b = ''; res.on('data', c => { b += c; });
    res.on('end', () => { try { fin(true, (JSON.parse(b).models || []).filter(m => m && m.name).map(m => ({ name: m.name, size: m.size || 0 }))); } catch (e) { fin(true, []); } });
  });
  r.on('error', () => fin(false, [])); r.on('timeout', () => { r.destroy(); fin(false, []); });
}

/* asks Ollama what one model can do ("tools" is the one the agent needs); cb(list) */
function capsOf(name, cb) {
  let done = false; const fin = (v, ctx) => { if (!done) { done = true; cb(v, ctx); } };
  const body = JSON.stringify({ model: name });
  const r = http.request({ ...OLLAMA, path: '/api/show', method: 'POST', timeout: 8000, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, res => {
    let b = ''; res.on('data', c => { b += c; });
    res.on('end', () => {
      try {
        const j = JSON.parse(b), info = j.model_info || {}, k = Object.keys(info).find(x => /\.context_length$/.test(x));
        fin(j.capabilities || [], k ? +info[k] || 0 : 0);
      } catch (e) { fin([], 0); }
    });
  });
  r.on('error', () => fin([], 0)); r.on('timeout', () => { r.destroy(); fin([], 0); });
  r.end(body);
}

/* The picker's list: every model except the agent copies, each marked with whether it can use tools
   and whether its copy is already made. caps maps a model name to its list of capabilities. */
function pickable(list, caps, ctxs) {
  const have = new Set(list.map(m => bare(m.name)));
  return list.filter(m => !isCopy(m.name)).map(m => ({
    name: m.name, size: m.size || 0,
    tools: ((caps && caps[m.name]) || []).includes('tools'),
    vision: ((caps && caps[m.name]) || []).includes('vision'),         // it can look at a picture the person attaches
    embedding: ((caps && caps[m.name]) || []).includes('embedding'),   // it turns text into vectors: /find, not chat
    ready: have.has(agentName(m.name)),
    maxCtx: (ctxs && ctxs[m.name]) || CTX_DEFAULT,                        // the largest memory window the model supports
    readyCtx: CTX.filter(c => have.has(agentName(m.name, c))),            // the sizes whose copy is already made
  })).sort((a, b) => (b.size || 0) - (a.size || 0));
}

/* the live list; cb(up, models) */
/* models are sorted largest-first, unless the user chose a default model in Settings (which goes first) */
const FREE_ENTRY = { name: FREE, size: 0, tools: true, ready: true, free: true, label: '✦ Free frontier (free, no key)', maxCtx: 131072, readyCtx: CTX };
const featuredEntries = () => freeCatalog.featuredModels().map(model => ({
  ...model, size: 0, tools: true, ready: true, free: true, maxCtx: CTX.at(-1), readyCtx: CTX,
}));
/* "follow Chat" (modelOrder.LAST) pins no model here: the agent list simply stays largest-first */
const agentDefault = () => { const d = modelOrder.getDefault(DATA); return d === 'free-auto' ? FREE : (d === modelOrder.LAST ? '' : d); };
/* Moundshroud Server's models (lib/mserver.js) join the list: files outside Ollama and models too big for the
   graphics card. They run as they are, so every memory size is ready and no agent copy is made. */
const runtimeList = () => runtime.agentModels().catch(() => []).then(list => list.map(m => Object.assign(m, { readyCtx: CTX.filter(c => c <= m.maxCtx) })));
function list(cb) {
  tags((up, all) => {
    const base = all.filter(m => !isCopy(m.name)), caps = {}, ctxs = {}; let left = base.length;
    const finish = local => runtimeList().then(extra => cb(up, modelOrder.sortModels(
      [Object.assign({}, FREE_ENTRY), ...local, ...extra, ...(hosted.catalogOffline() ? [] : featuredEntries())], agentDefault())));
    if (!left) return finish([]);
    base.forEach(m => capsOf(m.name, (c, ctx) => { caps[m.name] = c; ctxs[m.name] = ctx; if (--left === 0) finish(pickable(all, caps, ctxs)); }));
  });
}

/* Naming a model in a hurry: its number in the list, its whole name, the start of it, or any part of it.
   "3" is the third in the list, "qwen" is the first model with qwen in its name, "qwen 7b" needs both words. */
function pick(models, want) {
  const list = (models || []).filter(m => m && m.name);
  const w = String(want == null ? '' : want).trim().replace(/^hf\.co\//i, '');
  if (!w || !list.length) return null;
  if (/^\d+$/.test(w) && +w >= 1 && +w <= list.length) return list[+w - 1];
  const nrm = s => bare(s).toLowerCase();
  let m = list.find(x => x.name === w) || list.find(x => nrm(x.name) === nrm(w));
  if (!m) m = list.find(x => nrm(x.name).startsWith(nrm(w)));
  if (!m) m = list.find(x => nrm(x.name).includes(nrm(w)));
  if (!m) {
    const parts = nrm(w).split(/[\s/:]+/).filter(Boolean);
    if (parts.length > 1) m = list.find(x => parts.every(p => nrm(x.name).includes(p)));
  }
  /* "smollm q2" also finds the copy once it is made: the parts may be in any order */
  return m || null;
}

/* what the page shows: is the launcher there, is Ollama up, which models can drive the agent */
function status(cb) {
  list((up, models) => cb({
    installed: platform.isWin() ? fs.existsSync(CMD) : (fs.existsSync(SH) || claudeFound()), dir: DIR, ollama: up, claude: claudeFound(), jcode: fs.existsSync(jcodeExe()),
    model: models.some(m => bare(m.name) === BASE && m.ready), models, defaultModel: modelOrder.getDefault(DATA), base: BASE, guard: fs.existsSync(GUARD), ctx: CTX, ctxDefault: CTX_DEFAULT,
    offlineFeaturedModels: hosted.catalogOffline() ? featuredEntries() : [],
  }));
}

/* The model and the guard switch come from the page, so they are checked against the live list:
   the model must be one Ollama has, must be able to use tools, and must hold no command-line characters. */
function check(opts, models) {
  const o = opts || {}, want = String(o.model == null || o.model === '' ? BASE : o.model).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,119}$/.test(want)) return { ok: false, error: 'That model name cannot be used.' };
  const ctxOf = () => o.ctx == null || o.ctx === '' ? CTX_DEFAULT : +o.ctx;
  if (freeCatalog.isCatalogModel(want)) {
    const entry = featuredEntries().find(model => model.name === want);
    if (!entry) return { ok: false, error: 'That hosted model is not available in Agent.' };
    if (hosted.catalogOffline()) return { ok: false, error: 'App Offline Lockdown is on. Choose a local model.' };
    if (o.guard && !fs.existsSync(GUARD)) return { ok: false, error: 'The rule file for whole-PC access is missing (' + GUARD + ').' };
    const ctx = ctxOf();
    if (!CTX.includes(ctx)) return { ok: false, error: 'That memory size cannot be used.' };
    return { ok: true, model: want, agentModel: want, ctx, free: true, hosted: true, guard: o.guard ? GUARD : '' };
  }
  /* the free pool: no Ollama model to make ready, no copy to check, and it can use tools */
  if (want === FREE) {
    if (o.guard && !fs.existsSync(GUARD)) return { ok: false, error: 'The rule file for whole-PC access is missing (' + GUARD + ').' };
    const ctx = ctxOf();
    if (!CTX.includes(ctx)) return { ok: false, error: 'That memory size cannot be used.' };
    return { ok: true, model: FREE, agentModel: FREE, ctx, free: true, guard: o.guard ? GUARD : '' };
  }
  /* An empty list means Ollama is asleep, not that the model is missing. The launcher wakes Ollama and makes or
     downloads the standard model itself, so that one may start; any other model needs the list to be checked. */
  if (!(models || []).length) {
    if (bare(want) !== BASE || ctxOf() !== CTX_DEFAULT) return { ok: false, error: 'Ollama is not running, so ' + want + ' cannot be checked. Open the agent once with the standard model (' + BASE + ', 32k) and it starts Ollama.' };
    if (o.guard && !fs.existsSync(GUARD)) return { ok: false, error: 'The rule file for whole-PC access is missing (' + GUARD + ').' };
    return { ok: true, model: BASE, agentModel: MODEL, ctx: CTX_DEFAULT, guard: o.guard ? GUARD : '' };
  }
  const m = (models || []).find(x => x.name === want || bare(x.name) === bare(want));
  if (!m) return { ok: false, error: 'Ollama does not have the model ' + want + '.' };
  if (m.runtime) {
    if (o.guard && !fs.existsSync(GUARD)) return { ok: false, error: 'The rule file for whole-PC access is missing (' + GUARD + ').' };
    const ctx = ctxOf();
    if (!m.tools) return { ok: false, error: bare(m.name) + ' cannot use tools, so it cannot drive the agent. Pick another model.' };
    return { ok: true, model: m.name, agentModel: m.name, ctx: Math.min(ctx, m.maxCtx || ctx), guard: o.guard ? GUARD : '', vision: !!m.vision, runtime: true };
  }
  if (!m.tools) return { ok: false, error: bare(m.name) + ' cannot use tools, so it cannot drive the agent. Pick another model.' };
  if (o.guard && !fs.existsSync(GUARD)) return { ok: false, error: 'The rule file for whole-PC access is missing (' + GUARD + ').' };
  const ctx = o.ctx == null || o.ctx === '' ? CTX_DEFAULT : +o.ctx;
  if (!CTX.includes(ctx)) return { ok: false, error: 'That memory size cannot be used.' };
  if (ctx > (m.maxCtx || CTX_DEFAULT)) return { ok: false, error: bare(m.name) + ' cannot hold a memory that large.' };
  return { ok: true, model: m.name, agentModel: agentName(m.name, ctx), ctx, guard: o.guard ? GUARD : '', vision: !!m.vision };
}

/* Moundshroud Code must open no matter what: even if gemma4:e4b (or a remembered model) is absent, only chat-only
   models exist, or Ollama is asleep. Resolves to the requested model when present, otherwise falls back to the best
   available model from the user's current list (ordered by Settings default / largest first) or free-agent. */
function resolveNative(opts, models) {
  const o = opts || {}, list = (Array.isArray(models) ? models : []).filter(m => m && m.name);
  const wantRaw = String(o.model == null ? '' : o.model).trim();
  const wantCtx = CTX.includes(+o.ctx) ? +o.ctx : CTX_DEFAULT;
  const guard = (o.guard && fs.existsSync(GUARD)) ? GUARD : '';
  const chosenModel = freeCatalog.isCatalogModel(wantRaw) ? wantRaw : pick(list, wantRaw)?.name;
  if (freeCatalog.isCatalogModel(chosenModel)) {
    const c = check({ model: chosenModel, guard: !!guard, ctx: wantCtx }, list);
    if (c.ok) c.hostedAsk = hosted.createAsk(hosted.modelRef(chosenModel), '');
    return c;
  }
  const fitCtx = m => {
    const cap = (m && m.maxCtx) || CTX_DEFAULT;
    if (wantCtx <= cap) return wantCtx;
    const fits = CTX.filter(c => c <= cap);
    return fits.length ? fits[fits.length - 1] : CTX_DEFAULT;
  };
  const build = (m, extra) => {
    if (!m) return Object.assign({ ok: true, model: FREE, agentModel: FREE, ctx: wantCtx, free: true, guard, noLocal: true }, extra);
    if (m.free || m.name === FREE) return Object.assign({ ok: true, model: FREE, agentModel: FREE, ctx: wantCtx, free: true, guard }, extra);
    const ctx = fitCtx(m);
    if (m.runtime) return Object.assign({ ok: true, model: m.name, agentModel: m.name, ctx, free: false, guard, vision: !!m.vision, runtime: true }, m.tools ? {} : { chat: true, noTools: true }, extra);
    if (m.tools) return Object.assign({ ok: true, model: m.name, agentModel: agentName(m.name, ctx), ctx, free: false, guard, vision: !!m.vision }, extra);
    return Object.assign({ ok: true, model: m.name, agentModel: m.name, ctx, free: false, guard, chat: true, noTools: true, vision: !!m.vision }, extra);
  };
  if (wantRaw === FREE) return build(FREE_ENTRY);
  if (wantRaw && list.length) {
    const hit = list.find(x => x.name === wantRaw || bare(x.name) === bare(wantRaw)) || pick(list, wantRaw);
    if (hit) return build(hit);
  }
  /* an embedding model cannot talk, so it is never the fallback */
  const fallback = list.filter(m => !m.freeCatalog);
  const chosen = fallback.find(m => m.tools) || fallback.find(m => !m.free && !m.embedding) || fallback.find(m => !m.embedding) || fallback[0] || null;
  const fell = wantRaw && (!chosen || (chosen.name !== wantRaw && bare(chosen.name) !== bare(wantRaw))) ? wantRaw : '';
  const noLocal = !list.some(m => !m.free);
  const extra = {};
  if (fell) extra.fellBackFrom = fell;
  if (noLocal) extra.noLocal = true;
  return build(chosen, extra);
}

/* ---- the console window: the same agent, model, memory, folder and reach that the app has selected ---- */
const jcodeExe = () => path.join(__dirname, '..', 'runtime', 'jcode', platform.exe('jcode'));
const JCODE = path.join(__dirname, '..', 'runtime', 'jcode', platform.exe('jcode'));
const freeLauncher = path.join(DIR, 'start-free-agent.ps1');
/* Opens a program inside a Linux terminal emulator (GNOME Terminal, Konsole, Xfce, Alacritty, Kitty, xterm, etc.) */
function spawnInLinuxTerminal(title, cmd, args, opts) {
  const term = platform.firstOf(['x-terminal-emulator', 'gnome-terminal', 'konsole', 'xfce4-terminal', 'mate-terminal', 'lxterminal', 'alacritty', 'kitty', 'wezterm', 'foot', 'xterm']);
  if (!term) return cp.spawn(cmd, args, Object.assign({ detached: true, stdio: 'ignore' }, opts || {}));
  const base = path.basename(term).toLowerCase();
  let targs;
  if (base === 'gnome-terminal') targs = ['--title', title, '--', cmd, ...args];
  else if (base === 'xfce4-terminal' || base === 'mate-terminal') targs = ['--title', title, '-x', cmd, ...args];
  else if (base === 'kitty' || base === 'foot') targs = [cmd, ...args];
  else if (base === 'wezterm') targs = ['start', '--', cmd, ...args];
  else targs = ['-e', cmd, ...args];
  return cp.spawn(term, targs, Object.assign({ detached: true, stdio: 'ignore' }, opts || {}));
}
function claudeEnv(c, baseUrl, token) {
  const e = Object.assign({}, process.env, {
    ANTHROPIC_BASE_URL: baseUrl,
    ANTHROPIC_AUTH_TOKEN: token,
    ANTHROPIC_API_KEY: token,
    ANTHROPIC_MODEL: c.agentModel,
    ANTHROPIC_DEFAULT_OPUS_MODEL: c.agentModel,
    ANTHROPIC_DEFAULT_SONNET_MODEL: c.agentModel,
    ANTHROPIC_DEFAULT_HAIKU_MODEL: c.agentModel,
    CLAUDE_CONFIG_DIR: path.join(DIR, c.free ? 'config-free' : 'config'),
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    CLAUDE_CODE_MAX_OUTPUT_TOKENS: String(Math.min(64000, Math.floor((c.ctx || CTX_DEFAULT) / 2))),
  });
  if ((c.ctx || 0) >= 131072) e.CLAUDE_CODE_AUTO_COMPACT_WINDOW = '120000'; else delete e.CLAUDE_CODE_AUTO_COMPACT_WINDOW;
  try { fs.mkdirSync(e.CLAUDE_CONFIG_DIR, { recursive: true }); } catch (err) { }
  return e;
}
/* The free pool has no model on this PC, so the Ollama launcher cannot drive it. This is the same console with the
   free pool behind it: nothing is saved, every setting applies to that one window. */
const FREE_PS1 = `# Starts Claude Code backed by the free frontier pool (no key), through Moundshroud's own bridge.
# Written by Moundshroud; rewritten whenever this window is opened here.
param(
  [string]$Bridge = '',
  [string]$Dir = '',
  [int]$Ctx = 32768,
  [string]$Guard = '',
  [string]$Model = 'free-agent',
  [switch]$Check
)
if ($Bridge -eq '') { Write-Host 'Moundshroud did not pass its free AI bridge address.' -ForegroundColor Red; exit 1 }
$env:ANTHROPIC_BASE_URL = $Bridge
$env:ANTHROPIC_AUTH_TOKEN = 'free-agent'
$env:ANTHROPIC_API_KEY = 'free-agent'
$env:ANTHROPIC_MODEL = $Model
$env:ANTHROPIC_DEFAULT_OPUS_MODEL = $Model
$env:ANTHROPIC_DEFAULT_SONNET_MODEL = $Model
$env:ANTHROPIC_DEFAULT_HAIKU_MODEL = $Model
$env:CLAUDE_CONFIG_DIR = (Join-Path $PSScriptRoot 'config-free')
$env:CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = '1'
$env:CLAUDE_CODE_MAX_OUTPUT_TOKENS = [string]([Math]::Min(64000, [int]($Ctx / 2)))
if ($Ctx -ge 131072) { $env:CLAUDE_CODE_AUTO_COMPACT_WINDOW = '120000' } else { Remove-Item Env:CLAUDE_CODE_AUTO_COMPACT_WINDOW -ErrorAction SilentlyContinue }
New-Item -ItemType Directory -Force $env:CLAUDE_CONFIG_DIR | Out-Null
if ($Check) { Write-Host ("Bridge: " + $env:ANTHROPIC_BASE_URL + "   Model: " + $env:ANTHROPIC_MODEL + "   Reply cap: " + $env:CLAUDE_CODE_MAX_OUTPUT_TOKENS); exit 0 }
if ($Dir -ne '') { New-Item -ItemType Directory -Force $Dir | Out-Null; Set-Location $Dir }
$common = @('--bare', '--model', $Model, '--permission-mode', 'acceptEdits', '--tools', 'Read,Write,Edit,Glob,Grep,Bash')
if ($Guard -ne '') {
  if (-not (Test-Path -LiteralPath $Guard)) { Write-Host ("The rule file was not found: " + $Guard) -ForegroundColor Red; exit 1 }
  $common += @('--settings', $Guard)
  Write-Host ("Model: " + $Model + "   Access: whole PC, guarded by " + $Guard) -ForegroundColor Yellow
} else {
  Write-Host ("Model: " + $Model + "   Access: this folder only (" + $Dir + ")")
}
Write-Host ("Memory: " + $Ctx + " tokens   Longest reply: " + $env:CLAUDE_CODE_MAX_OUTPUT_TOKENS + " tokens")
& claude @common
`;
function writeFreeLauncher() {
  try {
    let now = ''; try { now = fs.readFileSync(freeLauncher, 'utf8'); } catch (e) { }
    if (now !== FREE_PS1) fs.writeFileSync(freeLauncher, FREE_PS1, 'utf8');
    return true;
  } catch (e) { return false; }
}
const specials = /[%"^&|<>\0]/;
/* Opens the chosen agent in a console window of its own. Nothing here decides the agent: the app does. o.harness is the
   harness it is set to (Claude Code or jcode), and the model, memory, folder and reach come from the Agent tab. */
async function launch(dir, opts, models) {
  const o = opts || {}, harness = o.harness === 'jcode' ? 'jcode' : o.harness === 'native' ? 'native' : 'claude';
  const win = platform.isWin();
  /* Moundshroud Code needs no launcher of its own: its terminal view is part of this app (lib/moundshroud-code.js) */
  if (harness !== 'native' && win && !fs.existsSync(CMD)) return { ok: false, error: 'The agent is not set up on this PC yet (looked for ' + CMD + ').' };
  const c = harness === 'native' ? resolveNative(o, models) : check(o, models); if (!c.ok) return c;
  let where = '';
  if (dir != null && String(dir).trim() !== '') { const s = safeDir.check(dir); if (!s.ok) return s; where = s.dir; }
  if (c.guard && specials.test(c.guard)) return { ok: false, error: 'The rule file is in a folder whose name cannot be used.' };
  if (o.dry) return { ok: true, dry: true, harness, model: c.model, agentModel: c.agentModel, ctx: c.ctx, free: !!c.free, dir: where, chat: !!c.chat, fellBackFrom: c.fellBackFrom || '' };   /* the tests: what would open, without opening it */
  try {
    let child;
    if (harness === 'native') {
      /* node runs the terminal view in a console of its own; /k keeps the window if it ever stops with a message */
      const cli = path.join(__dirname, 'moundshroud-code.js');
      if (!fs.existsSync(cli)) return { ok: false, error: 'The terminal view is missing (looked for ' + cli + ').' };
      const a = [cli, '--app', '--model', c.model, '--agent', c.agentModel, '--ctx', String(c.ctx)];
      if (where) a.push('--dir', where);
      if (c.guard) a.push('--guard');
      if (c.free) a.push('--free');
      if (c.chat) a.push('--chat');
      if (c.fellBackFrom || c.noLocal) a.push('--pick');
      const cwd = where || (isDir(DIR) ? DIR : path.join(__dirname, '..'));
      child = win
        ? cp.spawn('cmd.exe', ['/c', 'start', 'Moundshroud Code', process.execPath, ...a], { detached: true, stdio: 'ignore', windowsHide: true, cwd })
        : spawnInLinuxTerminal('Moundshroud Code', process.execPath, a, { cwd });
    } else if (harness === 'jcode') {
      const jbin = jcodeExe();
      if (!fs.existsSync(jbin)) return { ok: false, error: 'jcode is not installed in ' + path.join('runtime', 'jcode') + '.' };
      let extra = {};
      if (c.free) {
        const url = await require('./agentbridge').ensure().catch(() => '');
        if (!url) return { ok: false, error: 'The free AI bridge could not start.' };
        cp.spawnSync(jbin, ['provider', 'add', '--overwrite', '--base-url', url + '/v1', '--model', c.agentModel, 'moundshroud-free'], { windowsHide: true, stdio: 'ignore' });
        extra = { OPENAI_COMPAT_API_KEY: 'free-agent' };
      }
      const jargs = c.free
        ? ['--provider', 'openai-compatible', '--provider-profile', 'moundshroud-free', '-m', c.agentModel, '--no-selfdev']
        : ['--provider', 'ollama', '-m', c.agentModel, '--no-selfdev'];
      const jenv = Object.assign({}, process.env, { OLLAMA_HOST: 'http://127.0.0.1:11434' }, extra);
      /* started directly and detached: Windows gives a console program its own window this way, and no quoting of
         arguments through cmd can go wrong (through cmd the window opened and jcode was never run at all) */
      child = win
        ? cp.spawn(jbin, jargs, { detached: true, stdio: 'ignore', windowsHide: false, cwd: where || DIR, env: jenv })
        : spawnInLinuxTerminal('jcode', jbin, jargs, { cwd: where || (isDir(DIR) ? DIR : process.cwd()), env: jenv });
    } else if (c.free) {
      const url = await require('./agentbridge').ensure().catch(() => '');
      if (!url) return { ok: false, error: 'The free AI bridge could not start.' };
      if (win) {
        if (!writeFreeLauncher()) return { ok: false, error: 'Could not write the free agent launcher in ' + DIR + '.' };
        const args = ['-NoExit', '-ExecutionPolicy', 'Bypass', '-File', freeLauncher, '-Bridge', url, '-Ctx', String(c.ctx), '-Model', c.agentModel];
        if (where) args.push('-Dir', where);
        if (c.guard) args.push('-Guard', c.guard);
        /* opened through start with an empty title: without one, cmd takes part of the title as the command */
        child = cp.spawn('cmd.exe', ['/c', 'start', '""', 'powershell', ...args], { detached: true, stdio: 'ignore', windowsHide: true, cwd: DIR });
      } else {
        const cl = claudePath();
        if (!cl) return { ok: false, error: 'Claude Code is not installed on PATH.' };
        const cargs = ['--bare', '--model', c.agentModel, '--permission-mode', 'acceptEdits', '--tools', 'Read,Write,Edit,Glob,Grep,Bash'];
        if (c.guard) cargs.push('--settings', c.guard);
        child = spawnInLinuxTerminal('Moundshroud agent', cl, cargs, { cwd: where || (isDir(DIR) ? DIR : process.cwd()), env: claudeEnv(c, url, 'free-agent') });
      }
    } else if (win) {
      const args = [];
      if (where) args.push('-Dir', where);
      args.push('-Model', c.model, '-AgentModel', c.agentModel, '-Ctx', String(c.ctx));
      if (c.guard) args.push('-Guard', c.guard);
      child = cp.spawn('cmd.exe', ['/c', 'start', 'Moundshroud agent', CMD, ...args], { detached: true, stdio: 'ignore', windowsHide: true, cwd: DIR });
    } else if (fs.existsSync(SH)) {
      const args = [];
      if (where) args.push('--dir', where);
      args.push('--model', c.model, '--agent-model', c.agentModel, '--ctx', String(c.ctx));
      if (c.guard) args.push('--guard', c.guard);
      child = spawnInLinuxTerminal('Moundshroud agent', '/bin/sh', [SH, ...args], { cwd: where || DIR });
    } else {
      const cl = claudePath();
      if (!cl) return { ok: false, error: 'Claude Code is not installed on PATH.' };
      const cargs = ['--bare', '--model', c.agentModel, '--permission-mode', 'acceptEdits', '--tools', 'Read,Write,Edit,Glob,Grep,Bash'];
      if (c.guard) cargs.push('--settings', c.guard);
      child = spawnInLinuxTerminal('Moundshroud agent', cl, cargs, { cwd: where || (isDir(DIR) ? DIR : process.cwd()), env: claudeEnv(c, 'http://127.0.0.1:11434', 'ollama') });
    }
    child.on('error', () => { });
    child.unref();
    return { ok: true, model: c.model, harness, guard: !!c.guard };
  } catch (e) { return { ok: false, error: 'Could not open the agent: ' + String(e.message || e) }; }
}

/* ---- headless steps, for swarms: one task, no window, always under the guard ---- */
const PS1 = path.join(DIR, 'start-gemma-agent.ps1');
const headlessArgs = (c, dir, promptFile) => ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', PS1, '-Dir', dir, '-Model', c.model, '-AgentModel', c.agentModel, '-Guard', GUARD, '-PromptFile', promptFile];
/* the lines Claude Code prints when the guard refuses a command (nobody is there to ask in a headless step) */
const refusals = out => String(out || '').split(/\r?\n/).filter(l => /Permission to use .* has been denied/.test(l)).map(l => l.trim().slice(0, 300));
/* the files in a folder with the time each was last changed, to tell what a step made (the agent's own folders are skipped) */
function snapshot(dir) {
  const out = {}, walk = (d, depth) => {
    let list = []; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of list) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === '.claude') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (depth < 4) walk(p, depth + 1); }
      else { try { out[path.relative(dir, p)] = fs.statSync(p).mtimeMs; } catch (x) { } }
      if (Object.keys(out).length > 2000) return;
    }
  };
  walk(dir, 0); return out;
}

/* Runs one task with the chosen model in dir and resolves with what it said and which files it made or changed.
   The prompt is written to a file: it is text for the model, and it must never be read as part of a command. */
async function runHeadless(o, models) {
  const fail = error => ({ ok: false, output: '', files: [], refused: [], error });
  const win = platform.isWin();
  const c = check({ model: o.model, guard: true }, models); if (!c.ok) return fail(c.error);
  if (win && !c.hosted && !fs.existsSync(PS1)) return fail('The agent is not set up on this PC yet (looked for ' + PS1 + ').');
  if (c.free && !c.hosted) return fail('Choose a specific hosted model or an Ollama model for this workflow.');
  const sdir = safeDir.check(o.dir); if (!sdir.ok) return fail(sdir.error);
  const hostedClaude = c.hosted ? claudePath() : '';
  if (c.hosted && !hostedClaude) return fail('Claude Code is required for hosted models in this workflow.');
  const bridgeUrl = c.hosted ? await require('./agentbridge').ensure().catch(() => '') : '';
  if (c.hosted && !bridgeUrl) return fail('The hosted agent bridge could not start.');
  if (o.signal?.aborted) return fail('Stopped.');
  const dir = sdir.dir;
  return new Promise(resolve => {
    const pf = path.join(os.tmpdir(), 'moundshroud-step-' + process.pid + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.txt');
    try { if (!c.hosted) fs.writeFileSync(pf, String(o.prompt || ''), 'utf8'); } catch (e) { return resolve(fail('Could not hand the task to the agent.')); }
    const before = snapshot(dir); let out = '', done = false, child = null;
    const end = r => { if (done) return; done = true; if (!c.hosted) fs.unlink(pf, () => { }); o.signal?.removeEventListener('abort', kill); resolve(r); };
    const kill = () => { if (child && child.pid) { platform.killTree(child); } };
    try {
      if (c.hosted) {
        const args = ['--bare', '--model', c.agentModel, '--permission-mode', 'acceptEdits', '--tools', 'Read,Write,Edit,Glob,Grep,Bash', '--settings', GUARD, '-p'];
        child = cp.spawn(hostedClaude, args, platform.spawnOpts({ cwd: dir, env: claudeEnv(c, bridgeUrl, 'free-agent'), stdio: ['pipe', 'pipe', 'ignore'] }));
        child.stdin.on('error', () => {});
        child.stdin.end(String(o.prompt || ''), 'utf8');
      } else if (win) {
        child = cp.spawn('powershell.exe', headlessArgs(c, dir, pf), { cwd: dir, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      } else if (fs.existsSync(SH)) {
        child = cp.spawn('/bin/sh', [SH, '--dir', dir, '--model', c.model, '--agent-model', c.agentModel, '--guard', GUARD, '--prompt-file', pf], platform.spawnOpts({ cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] }));
      } else {
        const cl = claudePath();
        if (!cl) return end({ ok: false, output: '', files: [], refused: [], error: 'Claude Code is not installed on PATH.' });
        const promptText = String(o.prompt || '');
        child = cp.spawn(cl, ['--bare', '--model', c.agentModel, '--permission-mode', 'acceptEdits', '--tools', 'Read,Write,Edit,Glob,Grep,Bash', '--settings', GUARD, '-p', promptText], platform.spawnOpts({ cwd: dir, env: claudeEnv(c, 'http://127.0.0.1:11434', 'ollama'), stdio: ['ignore', 'pipe', 'ignore'] }));
      }
    }
    catch (e) { return end({ ok: false, output: '', files: [], refused: [], error: 'Could not start the agent: ' + String(e.message || e) }); }
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', d => { out = (out + d).slice(-200000); });
    child.on('error', e => end({ ok: false, output: out, files: [], refused: [], error: 'Could not start the agent: ' + e.message }));
    child.on('close', code => {
      const after = snapshot(dir), files = Object.keys(after).filter(f => before[f] !== after[f] && f !== 'SWARM-NOTES.md').sort();
      /* the launcher's own two status lines are not part of the answer */
      const said = out.split(/\r?\n/).filter(l => !/^(Model: .* Access: |It reads anywhere and edits freely|Memory: \d+ tokens)/.test(l)).join('\n').trim();
      end({ ok: code === 0, output: said, files, refused: refusals(out), error: code === 0 ? '' : 'The agent stopped with an error.' });
    });
    if (o.signal) { if (o.signal.aborted) kill(); else o.signal.addEventListener('abort', kill); }
  });
}

module.exports = { claudePath, CTX, CTX_DEFAULT, status, list, launch, check, resolveNative, pick, pickable, agentName, headlessArgs, refusals, runHeadless, DIR, MODEL, BASE, GUARD, FREE, FREE_ENTRY, FREE_PS1, writeFreeLauncher };
