'use strict';

// Renders collaboration chat, participants, and project activity.
const CollabRoomView = (() => {
  const R = CollabRoom;
  const time = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' });
  const count = new Intl.NumberFormat();
  function node(tag, value, className) {
    const element = document.createElement(tag);
    if (value != null) element.textContent = value;
    if (className) element.className = className;
    return element;
  }
  function button(label, action, value, key = 'value') {
    const element = node('button', label, 'ib');
    element.type = 'button';
    element.dataset.collab = action;
    if (value !== undefined) element.dataset[key] = value;
    return element;
  }
  const initials = name => name.split(/\s+/).slice(0, 2).map(part => Array.from(part)[0] || '').join('').toUpperCase();
  function avatar(name, id, bot = false) {
    const symbol = node('span', bot ? 'AI' : initials(name) || '…', 'cw-avatar' + (bot ? ' cw-avatar-model' : ''));
    if (!bot) {
      const hue = Array.from(id || name).reduce((sum, char) => (sum * 33 + char.codePointAt(0)) % 360, 0);
      symbol.style.setProperty('--cw-avatar-hue', hue);
    }
    symbol.setAttribute('aria-hidden', 'true');
    return symbol;
  }

  function personLabel(person, people) {
    if (!person.name) return 'Joining…';
    const duplicate = people.some(other => other !== person && other.name && other.name.toLocaleLowerCase() === person.name.toLocaleLowerCase());
    return duplicate ? person.name + ' · ' + person.id.slice(0, 4) : person.name;
  }

  function make(root) {
    const el = name => root.querySelector('[data-collab="' + name + '"]');
    let rosterKey = '', chatKey = '', analyticsKey = '', mapKey = '', graphFiles, graph;
    let renderedChat = new Map();

    function roster(room, me, filter, followingId = '') {
      const active = room.people.filter(person => person.online);
      const knownFps = new Set((window.MoundFriends ? window.MoundFriends.getFriends() : []).map(f => f.fp));
      const next = JSON.stringify([active.map(({ id, name, model, focus, cursorLine, cursorCol, fp, typing, thinking }) =>
        [id, name, model, focus, cursorLine || 0, cursorCol || 0, fp || '', knownFps.has(fp || ''), typing > Date.now(), thinking]), me, filter, followingId]);
      if (rosterKey === next) return;
      rosterKey = next;
      const search = filter.toLocaleLowerCase();
      const matches = active.filter(person => [person.name, person.model, person.focus].some(value => value.toLocaleLowerCase().includes(search)));
      const list = el('roster');
      list.replaceChildren();
      el('roster-count').textContent = count.format(active.length);
      for (const person of matches) {
        const info = node('div', null, 'cw-person-info');
        const name = node('strong', personLabel(person, active));
        if (person.id === me) name.append(node('span', ' You', 'cw-self-label'));
        if (person.fp && knownFps.has(person.fp)) name.append(node('span', ' ✓ Friend', 'lg-friend-badge'));
        const focusLabel = person.focus ? (person.cursorLine ? person.focus + ':' + person.cursorLine : person.focus) : '';
        const detail = [person.id === 'host' ? 'Host' : '', person.thinking ? 'Model thinking' :
          person.typing > Date.now() ? 'Typing…' : focusLabel].filter(Boolean).join(' · ');
        info.append(name);
        if (detail) info.append(node('span', detail, 'small mute'));
        if (person.model) info.append(node('span', person.model, 'cw-model-chip'));
        const row = node('li', null, 'cw-person');
        row.append(avatar(person.name, person.id), info);
        if (person.id !== me) {
          const isFollowing = followingId === person.id;
          const fb = button(isFollowing ? '👁 Following' : '👁 Follow', 'follow-peer', person.id, 'peer');
          if (isFollowing) fb.classList.add('on');
          row.append(fb);
          if (person.fp && !knownFps.has(person.fp)) {
            const af = button('＋ Friend', 'add-peer-friend', person.id, 'peer');
            af.title = 'Add ' + person.name + ' as a verified friend across Workspace & MoundLounge';
            row.append(af);
          }
        }
        list.append(row);
      }
      if (!matches.length) list.append(node('li', search ? 'No matching participants.' : 'Names appear when people join.', 'cw-empty'));
      const working = active.filter(person => person.id !== me && (person.typing > Date.now() || person.thinking));
      const names = working.slice(0, 3).map(person => personLabel(person, active));
      el('typing-line').textContent = names.length ? names.join(', ') + (working.length > names.length ? ' and ' + (working.length - names.length) + ' more' : '') +
        (working.length === 1 ? (working[0].thinking ? ' is using a model…' : ' is typing…') : ' are writing…') : '';
    }

    function chat(room, me, pending, options) {
      const { query, filter, connected, reply } = options;
      const next = JSON.stringify([room.floor, room.messages.at(-1)?.seq, room.totals.taskState, pending, query, filter, connected, me, reply]);
      if (chatKey === next) return;
      chatKey = next;
      const list = el('timeline'), nearEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 96;
      const oldTop = list.scrollTop, history = new Map(room.messages.map(entry => [entry.seq, entry]));
      const filterText = query.toLocaleLowerCase();
      const entries = [...room.messages, ...pending].filter(entry => {
        if (filter === 'model' && entry.speaker !== 'model') return false;
        if (filter === 'person' && entry.speaker === 'model') return false;
        if (Object.hasOwn(R.kinds, filter) && entry.kind !== filter) return false;
        return !filterText || [entry.body, entry.name, entry.file, entry.model].some(value => String(value || '').toLocaleLowerCase().includes(filterText));
      });
      const renderedNext = new Map();
      let cursor = list.firstChild;
      if (!entries.length) {
        const empty = !connected && !room.messages.length ? 'Host or join a room to start the conversation.' :
          (query || filter !== 'all') ? 'No messages match these filters.' : 'Send a message, propose a task, or ask your model to join the conversation.';
        list.replaceChildren(node('p', empty, 'cw-empty'));
        cursor = null;
      }
      for (const entry of entries) {
        const key = entry.seq || entry.clientId;
        const done = !!room.totals.taskState[entry.seq];
        const signature = JSON.stringify([entry, done, connected, me, history.has(entry.replyTo)]);
        const previous = renderedChat.get(key);
        if (previous?.signature === signature) {
          if (previous.article !== cursor) list.insertBefore(previous.article, cursor);
          cursor = previous.article.nextSibling;
          renderedNext.set(key, previous);
          continue;
        }
        const own = entry.author === me;
        const isModel = entry.speaker === 'model';
        const article = node('article', null, 'cw-chat-message' + (own ? ' cw-chat-own' : '') + (isModel ? ' cw-chat-model' : ''));
        if (entry.seq) article.dataset.message = entry.seq;
        const details = node('div', null, 'cw-chat-content');
        const byline = node('div', null, 'cw-chat-byline');
        byline.append(node('strong', isModel ? entry.model : entry.name));
        if (isModel) byline.append(node('span', 'Model · ' + entry.name, 'cw-model-chip'));
        if (own && !isModel) byline.append(node('span', 'You', 'cw-self-label'));
        if (entry.seq) {
          const when = node('time', time.format(entry.at), 'small mute');
          when.dateTime = new Date(entry.at).toISOString();
          byline.append(when);
        } else byline.append(node('span', 'Sending…', 'small mute'));
        if (entry.kind !== 'message') {
          const pill = node('span', R.kinds[entry.kind], 'cw-topic');
          pill.dataset.kind = entry.kind;
          byline.append(pill);
        }
        if (entry.assignedName) {
          const asgn = node('span', 'Assigned to ' + entry.assignedName, 'cw-topic');
          asgn.dataset.kind = 'assign';
          byline.append(asgn);
        }
        details.append(byline);
        const parent = history.get(entry.replyTo);
        if (parent) details.append(node('p', 'Reply to ' + parent.name + ' · ' + parent.body.slice(0, 85), 'cw-chat-quote'));
        details.append(node('p', entry.body, 'cw-chat-text'));
        if (entry.file || entry.seq && connected) {
          const actions = node('div', null, 'cw-chat-actions');
          if (entry.seq && connected) actions.append(button('Reply', 'reply-message', entry.seq));
          if (entry.file) actions.append(button(entry.file, 'open-file', entry.file, 'file'));
          if (isModel && entry.seq && connected && /```[\s\S]+```/.test(entry.body || '')) {
            actions.append(button('⚡ Apply Patch' + (entry.file ? ' → ' + entry.file.split(':')[0] : ''), 'apply-patch', entry.seq));
          }
          if (entry.kind === 'task' && entry.seq) {
            if (connected && (own || me === 'host' || me === entry.assignee)) actions.append(button(done ? 'Reopen task' : 'Mark done', 'finish-task', entry.seq));
            if (done) {
              const dp = node('span', '✓ Done', 'cw-topic');
              dp.dataset.kind = 'done';
              actions.append(dp);
            }
          }
          details.append(actions);
        }
        article.append(avatar(entry.name, entry.author, isModel), details);
        list.insertBefore(article, cursor);
        renderedNext.set(key, { article, signature });
      }
      while (cursor) { const following = cursor.nextSibling; cursor.remove(); cursor = following; }
      renderedChat = renderedNext;
      if (nearEnd) list.scrollTop = list.scrollHeight;
      else list.scrollTop = oldTop;
      const replyEntry = history.get(reply);
      el('reply-preview').hidden = !replyEntry;
      el('reply-label').textContent = replyEntry ? 'Replying to ' + replyEntry.name + ' · ' + replyEntry.body.slice(0, 60) : '';
    }

    function fileGraph(files) {
      if (files !== graphFiles) { graphFiles = files; graph = R.projectMap(files); }
      return graph;
    }
    function statsGrid(items) {
      const grid = node('dl', null, 'cw-stats');
      for (const [label, value] of items) {
        const row = node('div', null, 'cw-stat');
        row.append(node('dt', label), node('dd', typeof value === 'number' ? count.format(value) : value));
        grid.append(row);
      }
      return grid;
    }

    function analytics(room, files, me, connected) {
      const project = fileGraph(files);
      const tasks = room.messages.filter(message => message.kind === 'task' && !room.totals.taskState[message.seq]);
      const next = JSON.stringify([room.started, room.people.map(({ id, name, online, human, models, edits, conflicts }) =>
        [id, name, online, human, models, edits, conflicts]), room.totals, room.activity, project, tasks, me, connected]);
      if (analyticsKey === next) return;
      analyticsKey = next;
      const panel = el('analytics-data'), { totals } = room;
      panel.replaceChildren(
        statsGrid([['People online', room.people.filter(person => person.online).length], ['Human messages', totals.human],
          ['Model replies', totals.models], ['Shared edits', totals.edits], ['Open tasks', tasks.length],
          ['Decisions', totals.decisions], ['Edit conflicts', totals.conflicts], ['Project lines', project.reduce((sum, file) => sum + file.lines, 0)]]));
      const ranked = room.people.filter(person => person.name)
        .sort((a, b) => b.edits + b.human + b.models - a.edits - a.human - a.models || a.name.localeCompare(b.name));
      const sections = node('div', null, 'cw-analytics-columns');
      const contributors = node('section', null, 'cw-card');
      contributors.append(node('h4', 'Contributors'));
      const scale = Math.max(1, ...ranked.map(p => p.edits + p.human + p.models));
      const breakdown = node('ul', null, 'cw-breakdown');
      for (const person of ranked) {
        const row = node('li');
        row.append(node('strong', personLabel(person, ranked)), node('span',
          person.human + ' messages · ' + person.models + ' model replies · ' + person.edits + ' edits · ' + person.conflicts + ' conflicts', 'small mute'));
        const progress = document.createElement('progress');
        progress.max = scale;
        progress.value = person.human + person.models + person.edits;
        progress.setAttribute('aria-label', person.name + ' total messages, replies, and edits');
        row.append(progress);
        breakdown.append(row);
      }
      if (!ranked.length) breakdown.append(node('li', 'Contributor activity appears when a room is active.', 'cw-empty'));
      contributors.append(breakdown);
      const activity = node('section', null, 'cw-card');
      activity.append(node('h4', 'Recent activity'));
      const log = node('ul', null, 'cw-breakdown');
      for (const item of room.activity.slice().reverse()) {
        const row = node('li');
        row.append(node('strong', item.name), node('span', item.description + (item.file ? ' · ' + item.file : ''), 'small'));
        row.append(node('span', time.format(item.at), 'small mute'));
        log.append(row);
      }
      if (!room.activity.length) log.append(node('li', 'Edits, conflicts, tasks, and decisions appear here.', 'cw-empty'));
      activity.append(log, node('h4', 'Most edited files'));
      const hot = node('ul', null, 'cw-breakdown');
      const edited = project.filter(file => totals.files['$' + file.name]).sort((a, b) => totals.files['$' + b.name] - totals.files['$' + a.name]);
      for (const file of edited.slice(0, 8)) {
        const row = node('li');
        row.append(button(file.name, 'open-file', file.name, 'file'), node('span', totals.files['$' + file.name] + ' shared edits', 'small mute'));
        hot.append(row);
      }
      if (!edited.length) hot.append(node('li', 'No shared edits yet.', 'cw-empty'));
      activity.append(hot);
      sections.append(contributors, activity);
      panel.append(sections);
      const taskPanel = node('section', null, 'cw-card');
      taskPanel.append(node('h4', 'Open tasks in recent chat'),
        node('p', count.format(totals.closed) + ' completed this session', 'small mute'));
      const taskList = node('ul', null, 'cw-breakdown');
      for (const task of tasks) {
        const row = node('li');
        row.append(node('strong', task.body.slice(0, 170)), node('span', task.assignedName ?
          'Assigned to ' + task.assignedName : 'Unassigned · added by ' + task.name, 'small mute'));
        const actions = node('div', null, 'cw-chat-actions');
        actions.append(button('View in chat', 'view-message', task.seq));
        if (connected && (me === 'host' || me === task.author || me === task.assignee)) {
          actions.append(button('Mark done', 'finish-task', task.seq));
        }
        row.append(actions);
        taskList.append(row);
      }
      if (!tasks.length) taskList.append(node('li', 'No open tasks in the conversation.', 'cw-empty'));
      taskPanel.append(taskList);
      panel.append(taskPanel);
    }

    function project(files, selection, filter, totals) {
      const items = fileGraph(files);
      const next = JSON.stringify([items, selection, filter, totals.files]);
      if (mapKey === next) return;
      mapKey = next;
      const tree = el('map-tree'), details = el('map-detail');
      const query = filter.toLocaleLowerCase();
      const visible = items.filter(item => item.name.toLocaleLowerCase().includes(query));
      const selected = items.find(item => item.name === selection) || visible[0] || items[0];
      tree.replaceChildren();
      details.replaceChildren();
      el('map-counts').textContent = items.length + ' files · ' + items.reduce((sum, item) => sum + item.outgoing.length, 0) + ' internal links';
      const folders = new Set();
      for (const item of visible.slice().sort((a, b) => a.name.localeCompare(b.name))) {
        let parent = '';
        const segments = item.name.split('/');
        for (const [depth, part] of segments.slice(0, -1).entries()) {
          parent += '/' + part;
          if (folders.has(parent)) continue;
          folders.add(parent);
          const folder = node('div', part, 'cw-folder');
          folder.style.setProperty('--depth', depth);
          tree.append(folder);
        }
        const control = button(segments.at(-1), 'map-select', item.name, 'file');
        control.classList.add('cw-tree-file');
        control.style.setProperty('--depth', segments.length - 1);
        control.setAttribute('aria-current', item === selected ? 'true' : 'false');
        tree.append(control);
      }
      if (!visible.length) tree.append(node('p', 'No matching files.', 'cw-empty'));
      if (!selected) return;
      const heading = node('div', null, 'cw-heading');
      heading.append(node('h4', selected.name), button('Open in editor', 'open-file', selected.name, 'file'),
        button('Discuss file', 'discuss-file', selected.name, 'file'));
      details.append(heading, statsGrid([['Lines', selected.lines], ['Bytes', selected.bytes], ['Shared edits', totals.files['$' + selected.name] || 0]]));
      const links = node('div', null, 'cw-map-links');
      if (selected.incoming.length) links.classList.add('cw-map-has-in');
      if (selected.outgoing.length) links.classList.add('cw-map-has-out');
      for (const [title, names, className] of [
        ['Referenced by', selected.incoming, 'cw-map-in'], ['Selected file', [selected.name], 'cw-map-center'], ['References', selected.outgoing, 'cw-map-out']
      ]) {
        const column = node('section', null, className);
        column.append(node('h5', title));
        for (const file of names) column.append(button(file, 'map-select', file, 'file'));
        if (!names.length) column.append(node('p', 'None detected', 'small mute'));
        links.append(column);
      }
      details.append(links);
      for (const [title, values] of [['External imports', selected.packages], ['Unresolved local references', selected.missing]]) {
        if (!values.length) continue;
        const list = node('ul', null, 'cw-breakdown');
        for (const value of values) list.append(node('li', value));
        details.append(node('h5', title), list);
      }
    }
    return { roster, chat, analytics, project };
  }
  return { make };
})();
