// First-run setup for the Windows desktop app.
//
// The installer carries the program itself (the window, the server, the web pages), but the pieces that make it useful are
// too big to put in an installer: the app's own copy of Ollama (about 1 GB), the small Qwen 3.5 family (about 4 GB) and
// the offline library reader (43 MB). A fresh install used to have none of them, and nothing went and got them, so a
// person who installed Moundshroud from GitHub was left with an AI chat that had no engine and a library nothing could
// open. This module does that one-time download through the app's own backend, which is the same code the
// Prepare > Stock up page uses, so there is one implementation and one progress display.
//
// It is safe to run on every launch:
//   - everything already in place: it touches nothing;
//   - a setup that finished once: remembered in desktop-setup.json in the app's data folder, never repeated (a model the
//     person later removes can still be fetched again from Prepare > Stock up);
//   - an interrupted download: picked up again on the next launch, because Ollama only fetches what is missing.
// Nothing here can stop the app opening: every failure is recorded and reported, never thrown.

const fs = require('fs');
const path = require('path');

const STATE_FILE = 'desktop-setup.json';
const ATTEMPT_GAP_MS = 10 * 60 * 1000;        // do not hammer the download servers if someone relaunches quickly
const LIBRARY_RETRY_MS = 24 * 3600 * 1000;    // the 43 MB reader is retried at most once a day
const POLL_MS = 4000;
const MAX_WAIT_MS = 4 * 3600 * 1000;          // a very slow line still finishes; after this the next launch carries on
const LIBRARY_WAIT_MS = 2 * 60 * 1000;        // 43 MB, from a mirror that is usually quick

const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const message = e => String((e && e.message) || e);

function readState(file) {
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    return s && typeof s === 'object' ? s : {};
  } catch (e) { return {}; }
}

function writeState(file, state) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state, null, 1));
  } catch (e) { }
}

/* the folders the app writes its downloads into (a fresh install has only the files the installer copied) */
function ensureFolders(root) {
  for (const dir of [path.join(root, 'nomad', 'library'), path.join(root, 'runtime', 'ollama')]) {
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { }
  }
}

/* the AI engine and the small Qwen family: ask the backend to set them up, then watch the job until it stops */
async function installAi(request, ctx, state) {
  const { now, sleep, pollMs, maxWaitMs, log } = ctx;
  let status = null;
  try { status = await request('/api/ollama'); } catch (e) { log('first-run: the AI status could not be read: ' + message(e)); }

  if (status && status.ready) return 'ready';                                  // engine up and every model here
  if (state.aiReadyAt) return 'ready';                                          // set up on an earlier launch: leave it alone
  if (state.aiAttemptAt && now() - state.aiAttemptAt < ATTEMPT_GAP_MS) return 'waiting';

  state.aiAttemptAt = now(); state.aiError = '';
  writeState(ctx.stateFile, state);

  try {
    const started = await request('/api/ollama/setup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (started && started.error) throw new Error(started.error);
  } catch (e) {
    state.aiError = message(e) || 'The AI engine could not be downloaded.';
    log('first-run: the AI setup could not start: ' + state.aiError);
    return 'error';
  }

  const until = now() + maxWaitMs;
  const maxPolls = Math.max(1, Math.min(5000, Math.ceil(maxWaitMs / Math.max(1, pollMs))));
  let job = null, misses = 0;
  for (let i = 0; i < maxPolls; i++) {
    await sleep(pollMs);
    try {
      status = await request('/api/ollama');
      misses = 0;
    } catch (e) {
      if (++misses >= 5) { state.aiError = 'The app stopped answering while the AI was being set up.'; return 'error'; }
      continue;
    }
    job = (status && status.job) || null;
    if (!job || !job.running) break;
    if (now() > until) { log('first-run: the AI download is still going; the next launch continues it.'); return 'downloading'; }
  }

  if (job && job.error) { state.aiError = job.error; log('first-run: the AI setup stopped: ' + job.error); return 'error'; }
  if (status && status.ready) {
    state.aiReadyAt = now();
    state.aiError = '';
    log('first-run: the AI engine and the small Qwen family are ready.');
    return 'ready';
  }
  log('first-run: the AI setup ended but not every part is here yet; the next launch carries on.');
  return 'incomplete';
}

/* the offline library reader (kiwix-tools): without it no downloaded book can be opened */
async function installLibraryReader(root, request, ctx, state) {
  const exe = path.join(root, 'nomad', 'kiwix-tools', process.platform === 'win32' ? 'kiwix-serve.exe' : 'kiwix-serve');
  const there = () => { try { return fs.existsSync(exe); } catch (e) { return false; } };
  if (there()) return 'ready';
  if (state.libraryTriedAt && ctx.now() - state.libraryTriedAt < LIBRARY_RETRY_MS) return 'waiting';
  state.libraryTriedAt = ctx.now();
  writeState(ctx.stateFile, state);
  try {
    const r = await request('/api/inv/get', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'kiwix-tools' })
    });
    if (r && r.error) { state.libraryError = r.error; state.libraryTriedAt = 0; return 'error'; }
    state.libraryError = '';
    if (r && r.status === 'installed') return 'ready';
    /* the backend downloads it in a job of its own; watch the folder rather than the page, so a failure is noticed and
       the next launch tries again instead of waiting a day for nothing */
    const attempts = Math.max(1, Math.min(120, Math.ceil((Number(ctx.libraryWaitMs) || LIBRARY_WAIT_MS) / Math.max(1, ctx.pollMs))));
    for (let i = 0; i < attempts; i++) {
      await ctx.sleep(ctx.pollMs);
      if (there()) { state.libraryError = ''; return 'ready'; }
    }
    state.libraryTriedAt = 0;
    state.libraryError = 'The offline library reader did not finish downloading.';
    return 'error';
  } catch (e) {
    state.libraryTriedAt = 0;
    state.libraryError = message(e);
    return 'error';
  }
}

/**
 * Install what a fresh desktop install is missing.
 * @param {object} opts
 * @param {(path: string, init?: object) => Promise<any>} opts.request  calls the app's own backend (app://moundshroud)
 * @param {string} opts.root        the unpacked program folder (resources/app-core)
 * @param {string} opts.stateDir    the app's data folder, where desktop-setup.json is kept
 * @param {function} [opts.log]
 * @param {function} [opts.sleep]   injectable for tests
 * @param {function} [opts.now]     injectable for tests
 */
async function provision(opts) {
  const options = opts || {};
  const { request, root, stateDir } = options;
  if (typeof request !== 'function' || !root || !stateDir) {
    return { ok: false, error: 'first-run: request, root and stateDir are required', ai: 'skipped', library: 'skipped' };
  }
  const log = typeof options.log === 'function' ? options.log : () => { };
  const ctx = {
    log,
    stateFile: path.join(stateDir, STATE_FILE),
    sleep: typeof options.sleep === 'function' ? options.sleep : defaultSleep,
    now: typeof options.now === 'function' ? options.now : Date.now,
    pollMs: Math.max(0, Number(options.pollMs) || POLL_MS),
    maxWaitMs: Math.max(0, Number(options.maxWaitMs) || MAX_WAIT_MS),
    libraryWaitMs: Math.max(0, Number(options.libraryWaitMs) || LIBRARY_WAIT_MS)
  };

  ensureFolders(root);
  const state = readState(ctx.stateFile);
  const result = { ok: true, ai: 'skipped', library: 'skipped', aiError: '', libraryError: '' };

  try { result.ai = await installAi(request, ctx, state); } catch (e) { result.ai = 'error'; state.aiError = message(e); }
  try { result.library = await installLibraryReader(root, request, ctx, state); } catch (e) { result.library = 'error'; state.libraryError = message(e); }

  result.aiError = state.aiError || '';
  result.libraryError = state.libraryError || '';
  writeState(ctx.stateFile, state);
  return result;
}

module.exports = { provision, STATE_FILE, ensureFolders, installAi, installLibraryReader };
