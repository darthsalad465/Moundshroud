/* GitHub (lib/github.js) — a real GitHub account, linked once, and a real push.

   MoundHub keeps repositories in the page's own store. This module is the only thing that talks to api.github.com:
   the person links their account with a personal access token, the token is kept in data/github.json on this PC
   (never in the page, never in localStorage, never sent back to it), and a push uploads the repository tree as one
   commit to github.com. Nothing here runs unless the person presses Push to GitHub. */
'use strict';
const fs = require('fs');
const path = require('path');
const winsecret = require('./winsecret');

const API = 'https://api.github.com';
const USER_AGENT = 'MoundHub';
const TIMEOUT = 30000;
const MAX_FILES = 800;
const MAX_BYTES = 20 * 1024 * 1024;
/* a classic token (ghp_), a fine-grained one (github_pat_), or the short-lived kinds the CLI makes */
const TOKEN_RE = /^(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;
const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function noreplyFor(id, login) {
  if (!login || !LOGIN_RE.test(login)) return '';
  return id ? (String(id) + '+' + login + '@users.noreply.github.com') : (login + '@users.noreply.github.com');
}

function formatCoAuthors(list, selfLogin) {
  if (!Array.isArray(list) || !list.length) return [];
  const seen = new Set();
  const self = String(selfLogin || '').toLowerCase();
  const lines = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const login = String(raw.login || '').trim().replace(/^@/, '');
    if (self && login && login.toLowerCase() === self) continue;
    const addr = String(raw.noreply || raw.email || '').trim();
    const email = EMAIL_RE.test(addr) ? addr : (LOGIN_RE.test(login) ? noreplyFor(raw.id, login) : '');
    if (!email) continue;
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const cleanName = String(raw.name || login || 'Collaborator').replace(/[\r\n<>]+/g, ' ').trim().slice(0, 80) || 'Collaborator';
    lines.push('Co-authored-by: ' + cleanName + ' <' + email + '>');
    if (lines.length >= 64) break;
  }
  return lines;
}

function create(opts) {
  const dataDir = (opts && opts.dataDir) || path.join(__dirname, '..', 'data');
  const file = path.join(dataDir, 'github.json');

  function saved() {
    try {
      const j = JSON.parse(fs.readFileSync(file, 'utf8'));
      return j && (j.tokenBlob || j.token) ? j : null;
    } catch (e) { return null; }
  }
  async function readToken(rec) {
    if (!rec) return '';
    if (rec.tokenBlob) return await winsecret.unprotect(rec.tokenBlob);
    if (rec.token) {
      /* transparently upgrade legacy plain-text token to OS-encrypted storage */
      try {
        const blob = await winsecret.protect(rec.token);
        const plain = rec.token;
        const upgraded = Object.assign({}, rec, { tokenBlob: blob });
        delete upgraded.token;
        remember(upgraded);
        return plain;
      } catch (e) { return rec.token; }
    }
    return '';
  }
  function remember(rec) {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(rec, null, 1), 'utf8');
    try { fs.chmodSync(file, 0o600); } catch (e) { }
  }
  function forget() {
    const rec = saved();
    if (rec && rec.tokenBlob && winsecret.forget) winsecret.forget(rec.tokenBlob).catch(() => { });
    try { fs.unlinkSync(file); } catch (e) { }
  }

  /* one request to GitHub; every answer is either data or a sentence a person can act on */
  async function call(token, method, route, body) {
    let res;
    try {
      res = await fetch(API + route, {
        method,
        headers: Object.assign({
          Accept: 'application/vnd.github+json',
          Authorization: 'Bearer ' + token,
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': USER_AGENT
        }, body ? { 'Content-Type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT)
      });
    } catch (e) {
      return { status: 0, error: 'GitHub could not be reached (' + String(e && e.message || e) + '). Check the internet connection and try again.' };
    }
    const text = await res.text().catch(() => '');
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    if (!res.ok) return { status: res.status, data, error: explain(res.status, data, token) };
    return { status: res.status, data };
  }

  function explain(status, data, token) {
    const said = data && (data.message || (data.errors && data.errors[0] && data.errors[0].message)) || '';
    if (status === 401) return 'GitHub did not accept that token. It may be expired or revoked — link the account again in Settings.';
    if (status === 403) {
      if (/rate limit/i.test(said)) return 'GitHub is rate limiting this account for now. Wait a minute and try again.';
      if (/scope|permission|forbidden/i.test(said) || !said) return 'That token is missing a permission GitHub needs. A classic token needs the repo scope; a fine-grained one needs Contents (read and write) and Administration (read and write) on the repositories you push to.';
      return 'GitHub refused the request: ' + said;
    }
    if (status === 404) return 'GitHub says that repository or token does not exist (404).' + (said ? ' ' + said : '');
    if (status === 409) return 'The repository on GitHub is empty, so its branch cannot be read yet.';
    if (status === 422) return 'GitHub refused the change (422)' + (said ? ': ' + said : '.') + ' A branch of the same name may have moved on since this repository was last pushed.';
    return 'GitHub answered ' + status + (said ? ': ' + said : '.');
  }

  /* what the page is allowed to know: never the token */
  function profile(rec) {
    if (!rec) return { ok: true, linked: false };
    const login = rec.login || '';
    const id = rec.id || 0;
    return {
      ok: true, linked: true, id, login, name: rec.name || '', avatar: rec.avatar || '',
      noreply: rec.noreply || noreplyFor(id, login),
      encrypted: Boolean(rec.tokenBlob),
      scopes: rec.scopes || '', at: rec.at || 0
    };
  }

  function account() { return profile(saved()); }

  /* public GitHub username lookup (zero token required) so collaborators can share their noreply address safely */
  async function lookupUser(rawLogin) {
    const clean = String(rawLogin || '').trim().replace(/^@/, '');
    if (!LOGIN_RE.test(clean)) return { ok: false, error: 'Enter a valid GitHub username (letters, numbers, hyphens).' };
    try {
      const res = await fetch(API + '/users/' + encodeURIComponent(clean), {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT, 'X-GitHub-Api-Version': '2022-11-28' },
        signal: AbortSignal.timeout(15000)
      });
      if (!res.ok) return { ok: false, error: res.status === 404 ? ('GitHub user "' + clean + '" was not found.') : ('GitHub answered HTTP ' + res.status) };
      const u = await res.json();
      const login = u.login || clean;
      const id = u.id || 0;
      return { ok: true, id, login, name: u.name || login, avatar: u.avatar_url || '', noreply: noreplyFor(id, login) };
    } catch (e) {
      return { ok: false, error: 'Could not reach GitHub to verify that username.' };
    }
  }

  async function link(token) {
    const clean = String(token == null ? '' : token).trim();
    if (!TOKEN_RE.test(clean)) {
      return { ok: false, error: 'That does not look like a GitHub token. It starts with ghp_ (classic) or github_pat_ (fine-grained).' };
    }
    const r = await call(clean, 'GET', '/user');
    if (r.error) return { ok: false, error: r.error };
    const u = r.data || {};
    const login = u.login || '';
    const id = u.id || 0;
    let tokenBlob = '';
    try { tokenBlob = await winsecret.protect(clean); } catch (e) { tokenBlob = ''; }
    const rec = {
      id, login, name: u.name || '', avatar: u.avatar_url || '',
      noreply: noreplyFor(id, login), scopes: '', at: Date.now()
    };
    if (tokenBlob) rec.tokenBlob = tokenBlob; else rec.token = clean;
    remember(rec);
    return profile(rec);
  }

  function unlink() { forget(); return { ok: true, linked: false }; }

  /* ---- push ------------------------------------------------------------------------------------------------ */

  /* a name GitHub will accept, from the MoundHub repository's own name */
  function repoName(raw) {
    const s = String(raw == null ? '' : raw).trim().toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-').replace(/-{2,}/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 100);
    return REPO_RE.test(s) ? s : '';
  }
  function branchName(raw) {
    const s = String(raw == null ? '' : raw).trim().replace(/^refs\/heads\//, '');
    if (!s || s.length > 200) return '';
    if (/[\s~^:?*\[\\]/.test(s) || s.includes('..') || /^[-/]|[./]$/.test(s)) return '';
    return s;
  }
  /* only plain repository paths: no absolute names, no stepping out, nothing under .git */
  function cleanPath(rel) {
    const p = String(rel == null ? '' : rel).replace(/\\/g, '/').replace(/^\/+/, '');
    if (!p || p.length > 400) return '';
    const parts = p.split('/');
    if (parts.some(x => !x || x === '.' || x === '..' || x === '.git')) return '';
    return p;
  }

  async function push(req) {
    const rec = saved();
    if (!rec) return { ok: false, error: 'No GitHub account is linked yet. Open MoundHub › Settings › GitHub and link one first.' };
    let token = '';
    try { token = await readToken(rec); } catch (e) { return { ok: false, error: 'Could not unlock the saved GitHub token: ' + (e.message || e) }; }
    if (!token) return { ok: false, error: 'No GitHub token is saved. Link your account again in MoundHub › Settings › GitHub.' };
    const b = req || {};
    const name = repoName(b.name);
    if (!name) return { ok: false, error: 'That is not a repository name GitHub will accept. Use letters, numbers, dots, dashes or underscores.' };
    const branch = branchName(b.branch || 'main');
    if (!branch) return { ok: false, error: '“' + String(b.branch || '') + '” is not a branch name GitHub will accept.' };

    const files = b.files && typeof b.files === 'object' ? b.files : {};
    const entries = [];
    let bytes = 0;
    for (const rel of Object.keys(files)) {
      const p = cleanPath(rel);
      if (!p) continue;
      const text = files[rel];
      if (text == null) continue;                       /* a deletion is simply a path the tree does not hold */
      const value = String(text);
      bytes += Buffer.byteLength(value, 'utf8') + p.length;
      entries.push({ path: p, mode: '100644', type: 'blob', content: value });
    }
    if (!entries.length) return { ok: false, error: 'There is nothing to push: this repository has no files at its newest commit.' };
    if (entries.length > MAX_FILES) return { ok: false, error: 'That is ' + entries.length + ' files. GitHub pushes from here carry at most ' + MAX_FILES + ' files at a time.' };
    if (bytes > MAX_BYTES) return { ok: false, error: 'The files come to ' + Math.round(bytes / 1048576) + ' MB. GitHub pushes from here carry at most ' + Math.round(MAX_BYTES / 1048576) + ' MB of text at a time.' };

    const me = await call(token, 'GET', '/user');
    if (me.error) return { ok: false, error: me.error };
    const login = me.data && me.data.login;
    if (!login) return { ok: false, error: 'GitHub did not say which account that token belongs to. Link the account again.' };

    /* the token may be for an account other than the one saved: keep the saved profile true */
    const uid = (me.data && me.data.id) || rec.id || 0;
    if (login !== rec.login || uid !== rec.id) {
      rec.id = uid; rec.login = login; rec.name = me.data.name || ''; rec.avatar = me.data.avatar_url || '';
      rec.noreply = noreplyFor(uid, login);
      remember(rec);
    }

    const base = '/repos/' + encodeURIComponent(login) + '/' + encodeURIComponent(name);
    let created = false;
    let repo = await call(token, 'GET', base);
    if (repo.error) {
      if (repo.status !== 404) return { ok: false, error: repo.error };
      const made = await call(token, 'POST', '/user/repos', {
        name,
        description: String(b.description || '').slice(0, 350),
        private: b.private !== false,
        auto_init: false,
        has_issues: true,
        has_wiki: false
      });
      if (made.error) return { ok: false, error: made.error };
      repo = made;
      created = true;
    }

    /* the branch as it stands on GitHub; an empty repository has none yet */
    const ref = await call(token, 'GET', base + '/git/ref/heads/' + encodeURIComponent(branch));
    const parent = ref.data && ref.data.object && ref.data.object.sha ? ref.data.object.sha : null;

    /* one tree for the whole snapshot: this is the repository as it stands at its newest commit */
    const tree = await call(token, 'POST', base + '/git/trees', { tree: entries });
    if (tree.error) return { ok: false, error: tree.error };

    const coAuthors = formatCoAuthors(b.collaborators, login);
    let message = String(b.message == null ? '' : b.message).trim().slice(0, 3500) || 'Push from MoundHub';
    if (coAuthors.length) message += '\n\n' + coAuthors.join('\n');
    const made = await call(token, 'POST', base + '/git/commits', {
      message,
      tree: tree.data.sha,
      parents: parent ? [parent] : []
    });
    if (made.error) return { ok: false, error: made.error };
    const sha = made.data && made.data.sha;
    if (!sha) return { ok: false, error: 'GitHub made the commit but did not return its hash.' };

    const moved = parent
      ? await call(token, 'PATCH', base + '/git/refs/heads/' + encodeURIComponent(branch), { sha, force: false })
      : await call(token, 'POST', base + '/git/refs', { ref: 'refs/heads/' + branch, sha });
    if (moved.error) {
      return { ok: false, error: 'The commit was made on GitHub but the ' + branch + ' branch was not moved: ' + moved.error };
    }

    const html = (repo.data && repo.data.html_url) || ('https://github.com/' + login + '/' + name);
    return {
      ok: true,
      url: html,
      cloneUrl: html + '.git',
      sha,
      branch,
      login,
      name,
      private: !!(repo.data && repo.data.private),
      created,
      coAuthors: coAuthors.length,
      files: entries.length,
      bytes
    };
  }

  return { account, link, unlink, lookupUser, push, formatCoAuthors, noreplyFor, FILE: file };
}

module.exports = { create };
