'use strict';

// Defines the shared room's messages, participant state, and activity records.
const CollabRoom = (() => {
  const kinds = { message: 'Message', idea: 'Idea', task: 'Task', decision: 'Decision', review: 'Review', terminal: 'Terminal' };
  const MESSAGE_LIMIT = 6000;
  const encoder = new TextEncoder();
  const clean = (value, max) => typeof value === 'string' ? value.trim().replace(/\r\n?/g, '\n').slice(0, max) : '';
  const label = (value, max) => clean(value, max).replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
  const name = value => label(value, 40);
  const model = value => label(value, 96);
  const ghLogin = value => { const s = String(value || '').trim().replace(/^@/, ''); return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(s) ? s : ''; };
  const ghNoreply = value => { const s = String(value || '').trim(); return /^[0-9]*\+?[A-Za-z0-9-]+@users\.noreply\.github\.com$/i.test(s) ? s : ''; };
  const uuid = value => typeof value === 'string' && /^[a-f0-9-]{36}$/.test(value);
  const identity = id => id === 'host' || (typeof id === 'string' && /^[A-Za-z0-9_-]{43}$/.test(id));
  const metric = () => ({ human: 0, models: 0, edits: 0, conflicts: 0 });
  const empty = () => ({ type: 'room-state', started: 0, people: [], messages: [], totals: { ...metric(), tasks: 0, closed: 0, decisions: 0, files: {}, taskState: {} }, activity: [], floor: 1 });

  function host(clock = Date.now) {
    const state = empty();
    state.started = clock();
    const people = new Map();
    const seen = new Set();
    let sequence = 0, messageBytes = 0;
    const newPerson = id => ({ id, name: id === 'host' ? 'Host' : '', model: '', focus: '', cursorLine: 0, cursorCol: 0, fp: '', ghLogin: '', ghNoreply: '', online: true,
      typing: 0, thinking: false, joined: clock(), ...metric() });

    function members(ids) {
      const active = new Set(ids.filter(identity));
      let changed = false;
      for (const value of people.values()) {
        if (value.online !== active.has(value.id)) {
          value.online = active.has(value.id);
          if (!value.online) { value.typing = 0; value.thinking = false; }
          changed = true;
        }
      }
      for (const id of active) if (!people.has(id)) { people.set(id, newPerson(id)); changed = true; }
      for (const [id, value] of people) if (people.size > 320 && !value.online) people.delete(id);
      return changed;
    }

    function profile(id, proposal) {
      const person = people.get(id);
      if (!person?.online) return false;
      const next = {
        name: name(proposal.name) || person.name, model: model(proposal.model), focus: label(proposal.focus, 120),
        cursorLine: Math.max(0, Math.min(999999, Math.trunc(Number(proposal.cursorLine) || 0))),
        cursorCol: Math.max(0, Math.min(9999, Math.trunc(Number(proposal.cursorCol) || 0))),
        fp: typeof proposal.fp === 'string' && /^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/i.test(proposal.fp.trim()) ? proposal.fp.trim().toUpperCase() : (person.fp || ''),
        ghLogin: proposal.ghLogin !== undefined ? ghLogin(proposal.ghLogin) : (person.ghLogin || ''),
        ghNoreply: proposal.ghNoreply !== undefined ? ghNoreply(proposal.ghNoreply) : (person.ghNoreply || ''),
        typing: proposal.typing === true ? clock() + 3600 : 0, thinking: proposal.thinking === true
      };
      if (Object.keys(next).every(key => next[key] === person[key])) return false;
      Object.assign(person, next);
      return true;
    }

    function record(id, field, file, description) {
      const person = people.get(id);
      if (!person || !Object.hasOwn(metric(), field)) return false;
      person[field]++;
      state.totals[field]++;
      if (field === 'edits' && file) {
        const key = '$' + file;
        state.totals.files[key] = (state.totals.files[key] || 0) + 1;
      }
      if (description) {
        state.activity.push({ at: clock(), name: person.name || 'Participant', file, description });
        if (state.activity.length > 30) state.activity.shift();
      }
      return true;
    }

    function post(id, proposal) {
      const person = people.get(id);
      if (!person?.online || !person.name || !uuid(proposal.clientId)) return false;
      const tag = id + ':' + proposal.clientId;
      if (seen.has(tag)) return false;
      const body = clean(proposal.body, MESSAGE_LIMIT);
      if (!body) return false;
      const speaker = proposal.speaker === 'model' && !!model(proposal.model) ? 'model' : 'person';
      const kind = speaker === 'person' && Object.hasOwn(kinds, proposal.kind) ? proposal.kind : 'message';
      const parent = state.messages.find(item => item.seq === proposal.replyTo ||
        (item.author === id && item.clientId === proposal.replyClientId));
      const replyTo = parent?.seq ?? null;
      const assignee = kind === 'task' && people.get(proposal.assignee)?.online ? proposal.assignee : '';
      const entry = { seq: ++sequence, author: id, name: person.name, clientId: proposal.clientId, at: clock(), body, speaker, kind,
        model: speaker === 'model' ? model(proposal.model) : '', file: label(proposal.file, 120), replyTo, assignee,
        assignedName: assignee ? people.get(assignee).name : '' };
      seen.add(tag);
      if (seen.size > 512) seen.delete(seen.values().next().value);
      state.messages.push(entry);
      messageBytes += encoder.encode(JSON.stringify(entry)).length;
      if (kind === 'task') state.totals.tasks++;
      if (kind === 'decision') state.totals.decisions++;
      record(id, speaker === 'model' ? 'models' : 'human', entry.file,
        kind === 'task' ? 'Added a task' : kind === 'decision' ? 'Recorded a decision' : '');
      while (state.messages.length > 140 || messageBytes > 155_000) {
        const oldest = state.messages.shift();
        messageBytes -= encoder.encode(JSON.stringify(oldest)).length;
        delete state.totals.taskState[oldest.seq];
      }
      state.floor = state.messages[0]?.seq ?? sequence + 1;
      return true;
    }

    function task(id, proposal) {
      const item = state.messages.find(message => message.seq === proposal.seq && message.kind === 'task');
      const person = people.get(id);
      if (!item || !person?.online || (id !== 'host' && id !== item.author && id !== item.assignee) || typeof proposal.done !== 'boolean') return false;
      const complete = Boolean(state.totals.taskState[item.seq]);
      if (complete === proposal.done) return false;
      if (proposal.done) state.totals.taskState[item.seq] = true;
      else delete state.totals.taskState[item.seq];
      state.totals.closed += proposal.done ? 1 : -1;
      state.activity.push({ at: clock(), name: person.name || 'Participant', file: item.file, description: proposal.done ? 'Completed a task' : 'Reopened a task' });
      if (state.activity.length > 30) state.activity.shift();
      return true;
    }

    function snapshot() {
      return {
        ...state, people: [...people.values()].map(person => ({ ...person })),
        messages: state.messages.slice(), activity: state.activity.slice(),
        totals: { ...state.totals, files: { ...state.totals.files }, taskState: { ...state.totals.taskState } }
      };
    }

    return { members, profile, post, task, record, snapshot };
  }

  function apply(current, update) {
    if (update?.type === 'room-state') return update;
    if (update?.type !== 'room-update') return current;
    const { type, messages = [], ...rest } = update;
    const last = current.messages.at(-1)?.seq || 0;
    const floor = rest.floor ?? current.floor;
    const history = [...current.messages, ...messages.filter(item => item.seq > last)].filter(item => item.seq >= floor);
    return { ...current, ...rest, messages: history };
  }

  const basename = value => value.split('/').at(-1);
  const dirname = value => value.split('/').slice(0, -1).join('/');
  const extension = value => /\.([^.]+)$/.exec(basename(value))?.[1].toLowerCase() || '';

  function references(file) {
    const ext = extension(file.name), found = [];
    const add = (value, kind) => { if (value) found.push({ value, kind }); };
    if (/^(?:[cm]?[jt]sx?|vue|svelte)$/.test(ext)) {
      const source = file.text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
      const importPath = /(?:^[ \t]*(?:import|export)\s+(?:[\w{},*$\s]{1,400}?\bfrom\s*)?|\b(?:require|import)\s*\(\s*)['"]([^'"\n]+)['"]/gm;
      for (const match of source.matchAll(importPath)) {
        add(match[1], match[1].startsWith('.') || match[1].startsWith('/') ? 'path' : 'package');
      }
    }
    if (ext === 'py') {
      for (const line of file.text.split('\n')) {
        const from = /^\s*from\s+(\.+[\w.]*|[\w.]+)\s+import\s+([\w, ]+)/.exec(line);
        const direct = /^\s*import\s+([\w., ]+)/.exec(line);
        if (from) {
          if (/^\.+$/.test(from[1])) for (const item of from[2].split(',')) add(from[1] + item.trim().split(/\s+/)[0], 'python');
          else add(from[1], 'python');
        } else if (direct) for (const item of direct[1].split(',')) add(item.trim().split(/\s+/)[0], 'python');
      }
    }
    if (/^(html?|css|scss|md|markdown|vue|svelte)$/.test(ext)) {
      const source = file.text.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '');
      for (const match of source.matchAll(/\b(?:src|href)\s*=\s*['"]([^'"]+)['"]|@import\s+(?:url\(\s*)?['"]([^'"]+)['"]|\[[^\]\n]+\]\(<?([^\s)>]+)>?\)/g)) {
        const value = match[1] || match[2] || match[3];
        if (!/^(?:#|\/\/|[a-z][a-z0-9+.-]*:)/i.test(value)) add(value.replace(/[?#].*$/, ''), 'path');
      }
    }
    return [...new Map(found.map(ref => [ref.kind + ':' + ref.value, ref])).values()];
  }

  function resolve(file, ref, byName) {
    const dir = dirname(file.name);
    let candidate = ref.value;
    if (ref.kind === 'python') {
      const dots = /^\.+/.exec(candidate)?.[0].length || 0;
      candidate = (dots ? [dir, '../'.repeat(dots - 1) + candidate.slice(dots).replace(/\./g, '/')].filter(Boolean).join('/') : candidate.replace(/\./g, '/'));
    } else if (ref.kind === 'path' && !candidate.startsWith('/')) {
      candidate = (dir ? dir + '/' : '') + candidate;
    }
    const path = [];
    for (const piece of candidate.split('/')) {
      if (!piece || piece === '.') continue;
      if (piece === '..') { if (!path.length) return null; path.pop(); }
      else path.push(piece);
    }
    const base = path.join('/');
    const choices = ref.kind === 'python' ? [base + '.py', base + '/__init__.py'] :
      [base, ...['.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx', '.json', '.css', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'].map(suffix => base + suffix)];
    return choices.map(choice => byName.get(choice)).find(Boolean) || null;
  }

  function projectMap(files) {
    const byName = new Map(files.map(file => [file.name, file.name]));
    return files.map(file => {
      const outgoing = [], missing = [], packages = [];
      for (const ref of references(file)) {
        const target = resolve(file, ref, byName);
        if (target && target !== file.name) outgoing.push(target);
        else if (!target && (ref.kind === 'path' || (ref.kind === 'python' && ref.value.startsWith('.')))) missing.push(ref.value);
        else if (!target) packages.push(ref.value);
      }
      return { name: file.name, folder: dirname(file.name), ext: extension(file.name), outgoing: [...new Set(outgoing)], missing,
        packages, lines: file.text ? file.text.replace(/\n$/, '').split('\n').length : 0, bytes: encoder.encode(file.text).length };
    }).map((item, _, list) => ({ ...item, incoming: list.filter(source => source.outgoing.includes(item.name)).map(source => source.name) }));
  }

  return { empty, host, apply, projectMap, name, model, kinds, MESSAGE_LIMIT };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CollabRoom;
