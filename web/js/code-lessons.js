// Cyber › 💻 Coding: offline courses and short coding missions for every language in the catalog.
// Each language is a map of units from first steps to expert (UNITS in code-lessons-data.js). A unit has hand-written lessons,
// 🛠 mini projects, a 👑 boss (a mixed test that unlocks the next unit) and 🤖 AI topics: the local AI teaches any topic in the unit
// and writes practice questions on it. ⚡ Speed rounds are 60 seconds of quick-fire questions. Ranks and 🎖 badges reward progress.
// Python and JavaScript run in the chat's sandbox (web/js/interp.js); HTML runs on the sandboxed Screen (web/js/code-stage.js)
// with scripts on and no network, so games can be played, and JavaScript can be run as a page there too (canvas, keyboard, games);
// the other languages use "what does it print", "fix the bug", "fill the blank" and multiple choice, checked against stored answers.
// Code boxes act like an editor: Enter is a new line that keeps the indent, Ctrl+Enter runs or checks (keyboard.js leaves [data-ownkeys] alone).
// The Playground's language catalog and workspace profiles are in code-playground-langs.js and code-playground-workspaces.js.
// Python, JavaScript, HTML, Scratch and SQL run in the browser. The built-in classic and esoteric languages use a worker.
// Like the Terminal playground it has three modes: Sandbox, 🧩 Challenges and 🌀 Code Labyrinth (puzzles from code-challenges.js).
// Progress (points, streak, lessons, bosses, badges, best speed scores) stays in this browser under 'codelearn'.
(() => {
  if (typeof window === 'undefined' || typeof A === 'undefined' || typeof CodeLessons === 'undefined') return;
  const C = CodeLessons, KEY = 'codelearn';
  const M = window.CodeMissions || (typeof CodeMissions !== 'undefined' ? CodeMissions : null);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const load = () => { let s = {}; try { s = JSON.parse(ls.get(KEY, '{}')) || {}; } catch (e) { } s = Object.assign({ xp: 0, streak: 0, last: '', done: {}, lang: '', boss: {}, badges: {}, speed: {}, ai: 0 }, s); ['done', 'boss', 'badges', 'speed'].forEach(k => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; }); return s; };
  const store = s => { try { ls.set(KEY, JSON.stringify(s)); } catch (e) { } };
  /* save, then announce any badge that was just earned */
  const save = s => { const got = C.newBadges(s); store(s); got.forEach((b, i) => setTimeout(() => { try { A.toast('🎖 New badge: ' + b.ic + ' ' + b.n + ' (' + b.d + ')', 5000); } catch (e) { } }, 300 + i * 1200)); return got; };
  const css = '.cl-wrap{max-width:min(1260px,100%);width:100%;margin:0 auto}.cl-card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px;margin:0 0 12px}.cl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}' +
    '.cl-lang{cursor:pointer;margin:0}.cl-lang:hover{border-color:var(--acc)}.cl-bar{height:7px;border-radius:5px;background:var(--line);overflow:hidden;margin:8px 0 2px}.cl-bar>div{height:100%;background:var(--acc)}' +
    '.cl-ed{width:100%;box-sizing:border-box;min-height:180px;font:13px/1.5 Consolas,"Cascadia Mono",monospace;tab-size:4;white-space:pre;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--panel2);color:var(--fg,inherit);resize:vertical}' +
    '.cl-pre{font:13px/1.5 Consolas,"Cascadia Mono",monospace;white-space:pre-wrap;word-break:break-word;background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:10px;margin:8px 0;overflow-x:auto}' +
    '.cl-figs{display:grid;gap:10px;margin:8px 0}' +
    '.cl-fig{margin:0;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:8px;text-align:center}' +
    '.cl-fig img{max-width:100%;height:auto;border-radius:6px;background:#fff;cursor:zoom-in}' +
    '.cl-fig figcaption{margin-top:4px}' +
    '.cl-pre .ln{display:inline-block;width:2.2em;color:var(--mute);user-select:none}.cl-pre .bug{background:color-mix(in srgb,var(--bad,#c33) 22%,transparent)}.cl-pre input{font:inherit;width:7em;padding:1px 4px;border-radius:4px;border:1px solid var(--acc);background:var(--bg);color:inherit}' +
    '.cl-row{cursor:pointer;display:flex;gap:10px;align-items:center;padding:9px 10px;border-radius:8px;border-bottom:1px solid var(--line)}.cl-row:hover{background:var(--panel2)}.cl-fb{margin-top:10px;padding:10px;border-radius:8px}.cl-ok{background:color-mix(in srgb,var(--ok,#3a3) 18%,transparent)}.cl-no{background:color-mix(in srgb,var(--bad,#c33) 16%,transparent)}' +
    '.cl-prev{width:100%;height:220px;border:1px solid var(--line);border-radius:8px;background:#fff}.cl-opt{display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px}' +
    '.cl-ans{flex:1;min-width:220px;min-height:2.6em;box-sizing:border-box;font:13px/1.5 Consolas,"Cascadia Mono",monospace;padding:6px 8px;border-radius:8px;border:1px solid var(--line);background:var(--panel2);color:var(--fg,inherit);resize:vertical}' +
    '.cl-keys{margin-top:4px}.cl-keys kbd{font:11px Consolas,monospace;padding:0 4px;border:1px solid var(--line);border-radius:4px}.cl-ai{line-height:1.6;margin-top:10px}.cl-ai code{font-family:Consolas,monospace;background:var(--panel2);padding:0 3px;border-radius:3px}' +
    '.cl-unit.lock{opacity:.6}.cl-chip{display:inline-block;margin:3px 4px 3px 0;padding:4px 10px;border-radius:999px;border:1px solid var(--line);background:var(--panel2);cursor:pointer;font-size:13px}.cl-chip:hover{border-color:var(--acc)}' +
    '.cl-boss{border-color:color-mix(in srgb,var(--acc) 60%,var(--line))}.cl-big{font-size:30px;font-weight:700}.cl-badge{text-align:center;padding:12px}.cl-badge.off{opacity:.35;filter:grayscale(1)}.cl-badge .ic{font-size:30px}' +
    '.cl-pnote{margin:0 0 8px;padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:var(--panel2);font-size:13px;line-height:1.45}.cl-pno{border-color:color-mix(in srgb,var(--bad,#c33) 45%,var(--line));background:color-mix(in srgb,var(--bad,#c33) 9%,transparent)}' +
    '.cl-code-tag{display:inline-block;font:600 11px/1.2 Consolas,monospace;padding:2px 6px;border-radius:5px;border:1px solid var(--line);background:var(--panel2);color:var(--acc);margin-right:6px;vertical-align:middle}' +
    '.cl-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}.cl-tab{padding:5px 11px;border-radius:999px;border:1px solid var(--line);background:var(--panel);cursor:pointer;font-size:12px;color:inherit}.cl-tab.on{background:var(--acc);color:#fff;border-color:var(--acc)}' +
    '.cl-search{width:100%;box-sizing:border-box;padding:8px 11px;border-radius:9px;border:1px solid var(--line);background:var(--panel2);color:inherit;font:inherit;margin:0 0 10px}' +
    '.cl-syllabus{border-color:color-mix(in srgb,var(--acc) 35%,var(--line))}.cl-syllabus ul{margin:6px 0 0;padding-left:18px;line-height:1.55}.cl-syllabus li{margin:2px 0}' +
    '.cl-guide{margin:10px 0 6px;border:1px solid var(--line);border-radius:10px;background:var(--panel2);padding:8px 11px}.cl-guide>summary{cursor:pointer;font-weight:600;font-size:13px}.cl-guide-body{margin-top:8px;font-size:13px;line-height:1.55}' +
    '.cl-callout{margin-top:8px;padding:8px 11px;border-radius:8px;border:1px solid var(--line);background:var(--panel2);font-size:13px;line-height:1.5}.cl-warn{border-color:color-mix(in srgb,var(--bad,#c33) 40%,var(--line));background:color-mix(in srgb,var(--bad,#c33) 8%,transparent)}' +
    '.cl-res{display:flex;flex-direction:column;gap:5px;margin-top:6px}.cl-res a{color:var(--acc);text-decoration:none;font-weight:600}.cl-res a:hover{text-decoration:underline}' +
    '.cl-mm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px;margin-top:8px}.cl-mm-item{padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:var(--panel);font-size:12.5px;line-height:1.5}.cl-mm-item b{display:block;margin-bottom:3px;color:var(--acc);font-size:11.5px;letter-spacing:.03em;text-transform:uppercase}' +
    '.cl-fchat{display:flex;flex-direction:column;gap:8px;margin-top:10px}.cl-fmsg{padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);line-height:1.55;font-size:13.5px}.cl-fmsg.u{background:color-mix(in srgb,var(--acc) 14%,var(--panel2));border-color:color-mix(in srgb,var(--acc) 35%,var(--line))}.cl-fmsg b{display:block;font-size:11.5px;color:var(--mute);margin-bottom:3px;text-transform:uppercase;letter-spacing:.04em}';
  const playCss = `
    .pl-workbench{border:1px solid var(--pl-edge);border-radius:14px;background:var(--panel);overflow:hidden}
    .pl-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:9px 12px;border-bottom:1px solid var(--pl-edge)}
    .pl-title{font-weight:750;font-size:16px;margin:0}.pl-title-group{display:flex;align-items:baseline;flex-wrap:wrap;gap:5px 10px;margin-right:auto}.pl-icon{color:var(--acc);font-family:Consolas,monospace}.pl-language{max-width:min(100%,230px);display:flex;gap:6px;align-items:center}.pl-language select{min-width:0;max-width:100%}
    .pl-toolbar button,.pl-side-nav button,.pl-prompts button{font-size:12px;padding:4px 8px}.pl-modes{display:flex;flex-wrap:wrap;gap:4px}.pl-modes button[aria-pressed=true],.pl-side-nav button[aria-pressed=true]{border-color:var(--acc);color:var(--acc);background:color-mix(in srgb,var(--panel2) 84%,var(--acc) 16%)}
    .pl-workbench [hidden]{display:none!important}.pl-content{padding:10px 12px}.pl-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(230px,28%);gap:10px;align-items:start}.pl-grid>*,.pl-editor{min-width:0}.pl-grid[data-side=closed]{grid-template-columns:minmax(0,1fr)}
    .pl-editbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:7px}.pl-editbar .pri,.pl-editbar .ib{padding:4px 9px;font-size:12px}.pl-editbar label{display:flex;gap:4px;align-items:center}.pl-editbar label input{margin:0}
    .pl-editor .ce{--ce-bg:#141824;--ce-fg:#e3e8f5;border-color:#35415a;border-radius:9px;overflow:hidden}.pl-editor .ce-gut{background:#171d2b;border-color:#29334a;width:42px}.pl-editor .ce-gi{color:#8793ac}.pl-editor .ce-status{color:#c9d5ee;background:#20293c;gap:8px;overflow-x:auto}.pl-editor .cl-ed{min-height:240px}
    .pl-side{background:var(--pl-surface);border:1px solid var(--pl-edge);border-radius:9px;overflow:hidden}.pl-side-nav{display:flex;flex-wrap:wrap;gap:4px;padding:6px;border-bottom:1px solid var(--pl-edge)}.pl-side-pane{padding:8px;min-width:0}.pl-side-pane .cpad-card{padding:0;border:0;background:transparent}.pl-side-pane .cpad-log{max-height:150px}.pl-side-pane .cpad-row button{padding:4px 6px;font-size:11px}.pl-side-pane .cpad-row input{width:0}.pl-side-pane .cpad-ta{display:block;resize:vertical}
    .pl-prompts{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px}.pl-starter{font:12px/1.45 Consolas,monospace;white-space:pre;overflow:auto;max-height:94px;padding:6px 8px;margin:5px 0 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg)}.pl-experiments{margin:5px 0 8px;padding-left:18px;font-size:12px;line-height:1.45}.pl-console{margin:8px 0 0}.pl-console #clout{margin:4px 0 0;max-height:170px;overflow:auto;min-height:2.5em}.pl-console summary,.pl-workbench details>summary{cursor:pointer}.pl-workbench .cl-keys{line-height:1.6}
    @media(max-width:780px){.pl-grid{grid-template-columns:minmax(0,1fr)}.pl-modes{flex-basis:100%}.pl-side-pane .cpad-log{max-height:115px}}
  `;
  /* Python, JavaScript and HTML run here; every language can be explained by the AI */
  const RUNS = { python: 'python', javascript: 'js', typescript: 'typescript', wat: 'wat' };
  /* the editor's own language name (web/js/code-ed.js), so a lesson's code is coloured in its real language */
  const ceLang = id => ({ python: 'py', javascript: 'js', html: 'html', scratch: 'txt', css: 'css', bash: 'sh', shell: 'sh', sql: 'sql', json: 'json', nodejs: 'js', typescript: 'js', jscript: 'js' }[id] || 'txt');
  const COMMENT = { python: '#', bash: '#', powershell: '#', ruby: '#', sql: '--', lua: '--', asm: ';', html: '' };
  const keysTip = what => '<div class="small mute cl-keys"><kbd>Ctrl</kbd>+<kbd>Enter</kbd> ' + what + ' · <kbd>Enter</kbd> new line (keeps the indent) · <kbd>Tab</kbd> / <kbd>Shift</kbd>+<kbd>Tab</kbd> indent · <kbd>Ctrl</kbd>+<kbd>/</kbd> comment · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo</div>';
  /* make a textarea behave like a code editor. Edits go through insertText so Ctrl+Z and Ctrl+Y still undo and redo them.
     data-ownkeys excludes app-wide shortcuts. Capture lets these language-specific edits run before the shared editor's defaults. */
  function editorKeys(ed, language, submit, profile) {
    ed.setAttribute('data-ownkeys', '');
    const put = (text, a, b) => PW.replace(ed, text, a, b);
    ed.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.isComposing || ed.readOnly) return;
      const lg = typeof language === 'function' ? language() : language;
      const ind = lg === 'python' || /^(c|cpp|holyc|java|csharp|go|rust|kotlin|swift|php|asm)$/.test(lg) ? '    ' : '  ';
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); return; }
      const v = ed.value, s = ed.selectionStart, n = ed.selectionEnd, ls0 = s ? v.lastIndexOf('\n', s - 1) + 1 : 0;
      if (profile?.raw && (e.key === 'Enter' || e.key === 'Tab')) {
        if (lg === 'whitespace' && e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
          e.preventDefault(); put('\t', s, n);
        }
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.altKey) { e.preventDefault(); const line = v.slice(ls0, s), lead = (line.match(/^[ \t]*/) || [''])[0]; put('\n' + lead + (/[:{(\[]\s*$/.test(line) ? ind : ''), s, n); return; }
      if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) {
        e.preventDefault(); if (!e.shiftKey && s === n) return put(ind, s, n);
        const le = n > s && v[n - 1] === '\n' ? n - 1 : n, eol = v.indexOf('\n', le), end = eol < 0 ? v.length : eol, re = new RegExp('^( {1,' + ind.length + '}|\\t)');
        const block = v.slice(ls0, end).split('\n').map(l => e.shiftKey ? l.replace(re, '') : ind + l).join('\n'); if (block === v.slice(ls0, end)) return;
        put(block, ls0, end); ed.setSelectionRange(ls0, ls0 + block.length); return;
      }
      if (e.key === '/' && (e.ctrlKey || e.metaKey) && !e.altKey) {
        e.preventDefault(); const pl = window.PlayLangs && PlayLangs.byId(lg), mark = COMMENT[lg] !== undefined ? COMMENT[lg] : pl ? pl.cm || '' : '//'; if (!mark || lg === 'ocaml') return;
        const le = n > s && v[n - 1] === '\n' ? n - 1 : n, eol = v.indexOf('\n', le), end = eol < 0 ? v.length : eol, ls2 = v.slice(ls0, end).split('\n');
        const q = mark.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'), on = ls2.filter(l => l.trim()).every(l => new RegExp('^\\s*' + q).test(l));
        const block = ls2.map(l => !l.trim() ? l : on ? l.replace(new RegExp('^(\\s*)' + q + ' ?'), '$1') : l.replace(/^(\s*)/, '$1' + mark + ' ')).join('\n');
        put(block, ls0, end); ed.setSelectionRange(ls0, ls0 + block.length);
      }
    }, { capture: true });
  }

  /* view: home | lang | lesson | boss | speed | ai | badges | play. curL is the exercise on screen (a stored lesson, or one the AI wrote). */
  let H = null, view = 'home', lang = '', curL = null, shown = false, boss = null, sp = null, ai = null, aictl = null, trackFilter = 'All', searchQ = '';
  const TRACKS = ['All', 'Full College Courses', 'Systems & Low-Level', 'Application & Enterprise', 'Web & Scripting', 'Data & Databases', 'Shell & Automation', 'Functional & Logic', 'Data & Scientific', 'Foundations & Visual', 'Esoteric & Theory'];
  const langOf = id => C.LANGS.find(x => x.id === id) || C.LANGS[0];
  const bar = (n, of) => '<div class="cl-bar"><div style="width:' + Math.round(100 * n / Math.max(1, of)) + '%"></div></div>';
  const lessonNow = () => curL;
  const lessonById = id => C.LESSONS.find(x => x.id === id);
  function go(v, x) {
    cancelPlay(); if (aictl) { aictl.abort(); aictl = null; } if (sp && sp.timer) { clearInterval(sp.timer); sp.timer = null; }
    view = v; if (v === 'lang') lang = x; if (v === 'lesson') { curL = lessonById(x) || null; shown = false; }
    draw(); const sc = H && H.querySelector('.scroll'); if (sc) sc.scrollTop = 0;
    if (v === 'play') askStatus(true);
  }
  const kindName = k => ({ run: '▶ write and run', html: '🖼 build a page', predict: '🔮 what does it print', fix: '🐞 fix the bug', blank: '✏️ fill the blank', choice: '❓ quiz' })[k] || k;
  const back = (to, id, label) => '<div class="row" style="gap:8px;margin-bottom:10px;flex-wrap:wrap"><button class="ib" data-cl="' + to + '"' + (id ? ' data-id="' + id + '"' : '') + '>← ' + esc(label) + '</button></div>';

  /* ----- home: rank, Continue, speed round, badges, playground, the languages ----- */
  function rankCard(s) {
    const r = C.rankOf(s.xp), got = Object.keys(s.badges).length, nx = s.lang && C.nextStep(s.lang, s);
    const toNext = r.next ? bar(s.xp - r.at, r.next.at - r.at) + '<div class="small mute">' + (r.next.at - s.xp) + ' points to ' + r.next.ic + ' ' + r.next.n + '</div>' : bar(1, 1) + '<div class="small mute">The top rank. Respect.</div>';
    const cont = !nx ? '' : nx.boss ? '<button class="pri" data-cl="boss" data-id="' + nx.boss.id + '">Continue ' + esc(langOf(nx.boss.lang).n) + ': 👑 face the Unit ' + nx.boss.n + ' boss →</button>' : '<button class="pri" data-cl="lesson" data-id="' + nx.lesson.id + '">Continue ' + esc(langOf(nx.lesson.lang).n) + ': ' + esc(nx.lesson.t) + ' →</button>';
    return '<div class="cl-card"><div class="row" style="gap:12px;align-items:center;flex-wrap:wrap"><div style="font-size:38px">' + r.ic + '</div><div style="flex:1;min-width:220px"><b style="font-size:20px">' + esc(r.n) + '</b> <span class="small mute">· ' + s.xp + ' points</span><div class="small mute">Full college-grade coding courses from beginner to advanced. Everything works offline.</div></div><div style="text-align:right"><div>🔥 <b>' + s.streak + '</b> ' + (s.streak === 1 ? 'day' : 'days') + ' in a row</div><div class="small mute">Lessons done: ' + Object.keys(s.done).length + ' of ' + C.LESSONS.length + '</div></div></div>' + toNext +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">' + cont + '<button class="ib" data-cl="speed" data-id="all">⚡ Speed round</button><button class="ib" data-cl="badges">🎖 Badges ' + got + '/' + C.BADGES.length + '</button></div></div>';
  }
  function langCardsHtml(s) {
    const q = searchQ.trim().toLowerCase();
    const list = C.LANGS.filter(x => {
      const m = C.courseMeta && C.courseMeta(x.id);
      const ls2 = C.byLang(x.id);
      if (trackFilter === 'Full College Courses') { if (ls2.length < 15) return false; }
      else if (trackFilter !== 'All') { if (!m || m.track !== trackFilter) return false; }
      if (q) {
        const hay = (x.n + ' ' + x.id + ' ' + x.about + ' ' + (m ? m.code + ' ' + m.track : '')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (!list.length) return '<div class="cl-card small mute">No languages match that filter.</div>';
    return list.map(x => {
      const ls2 = C.byLang(x.id), d = ls2.filter(l => s.done[l.id]).length, us = C.unitsOf(x.id), bb = us.filter(u => s.boss[u.id]).length, projs = ls2.filter(l => l.proj).length;
      const m = C.courseMeta && C.courseMeta(x.id);
      const data = s.missions?.[x.id];
      const medal = M && M.medal(Math.max(data?.best || 0, data?.hardBest || 0));
      return '<div class="cl-card cl-lang" data-cl="lang" data-id="' + x.id + '"><div class="row" style="justify-content:space-between;align-items:center"><span style="font-size:26px">' + x.ic + '</span>' + (m && m.code ? '<span class="cl-code-tag">' + esc(m.code) + '</span>' : '') + '</div><b>' + esc(x.n) + '</b>' + (x.run ? ' <span class="small" style="color:var(--acc)">runs here</span>' : '') + '<div class="small mute" style="margin-top:4px;line-height:1.45">' + esc(x.about) + '</div>' + bar(d, ls2.length) + '<div class="small mute">' + us.length + ' units · ' + d + '/' + ls2.length + ' lessons' + (projs ? ' · 🛠️ ' + projs : '') + (bb ? ' · 👑 ' + bb : '') + '</div>' +
        (M && M.details(x.id) ? '<button class="ib" style="margin-top:10px" data-cl="mission" data-id="' + x.id + '" aria-label="' + esc(x.n) + ' coding mission">Mission' + (medal ? ' · ' + esc(medal) : '') + '</button>' : '') + '</div>';
    }).join('');
  }
  function home() {
    const s = load();
    const tabs = '<div class="cl-tabs">' + TRACKS.map(t => '<button class="cl-tab' + (trackFilter === t ? ' on' : '') + '" data-cl="track" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>';
    const missionId = s.missionLang || s.lang || C.LANGS[0].id;
    return firstStepsCard(s, s.firstStepsLang || 'python', true) + missionCard(s, missionId) + '<div class="dw-gateway"><div><b>Debug workshop</b><small>Endless repair tickets in 82 languages at three difficulty levels: real broken functions for JavaScript and Python (run against test cases), and one quietly changed token to find in every other language.</small></div><button class="ib" data-cl="workshop">Open a repair ticket →</button></div>' + rankCard(s) +
      '<div class="cl-card cl-lang" data-cl="slab" style="margin-bottom:12px"><div class="row" style="gap:12px;align-items:center"><div style="font-size:28px">🦠</div><div style="flex:1"><b>Sample lab</b><div class="small mute" style="line-height:1.45">Paste or drop a suspicious file and read what it is and what it says it does — hashes, sections, scripts, addresses, registry keys. Nothing runs; behaviour comes only from a disposable Windows Sandbox VM.</div></div><span class="small" style="color:var(--acc)">Open →</span></div></div>' +
      '<div class="cl-card cl-lang" data-cl="play" style="margin-bottom:12px"><div class="row" style="gap:12px;align-items:center"><div style="font-size:28px">🧪</div><div style="flex:1"><b>Code playground</b><div class="small mute" style="line-height:1.45">' + (window.PlayLangs ? PlayLangs.LANGS.length + ' languages, from Python and C to Brainfuck and Shakespeare. ' : '') + 'Run programs offline, preview HTML and CSS, or ask the AI to explain your code.</div></div><span class="small" style="color:var(--acc)">Open →</span></div></div>' +
      '<input id="clsearch" class="cl-search" type="search" data-ownkeys="" placeholder="Search ' + C.LANGS.length + ' languages by name, topic, or course code (e.g. Rust, CS 230, SQL, Assembly)…" value="' + esc(searchQ) + '">' +
      tabs + '<div class="cl-grid" id="clgrid">' + langCardsHtml(s) + '</div>';
  }

  /* ----- a language: syllabus, unit lecture guides, lessons, projects, a boss and AI topics ----- */
  function unitGuideHtml(uid, openByDefault) {
    const g = C.unitGuide && C.unitGuide(uid);
    if (!g) return '';
    return '<details class="cl-guide"' + (openByDefault ? ' open' : '') + '><summary>📖 Unit lecture notes &amp; syntax cheat sheet</summary><div class="cl-guide-body">' +
      (g.overview ? '<div>' + esc(g.overview) + '</div>' : '') +
      (g.syntax ? '<pre class="cl-pre">' + esc(g.syntax) + '</pre>' : '') +
      (g.pitfalls ? '<div class="cl-callout cl-warn"><b>⚠️ Common pitfall:</b> ' + esc(g.pitfalls) + '</div>' : '') +
      '</div></details>';
  }
  function mentalModelHtml(langId, langName) {
    const mm = window.CodeMentalModels && window.CodeMentalModels.getModel(langId);
    if (!mm) return '';
    return '<details class="cl-guide" style="margin-top:10px" open><summary>🧠 How ' + esc(langName) + ' Actually Works Under the Hood</summary>' +
      '<div class="cl-mm-grid">' +
      '<div class="cl-mm-item"><b>⚙️ Execution Model</b>' + esc(mm.exec) + '</div>' +
      '<div class="cl-mm-item"><b>🧱 Memory &amp; Data Model</b>' + esc(mm.mem) + '</div>' +
      '<div class="cl-mm-item"><b>📐 Types &amp; Evaluation</b>' + esc(mm.types) + '</div>' +
      '<div class="cl-mm-item"><b>🧭 Why It Exists</b>' + esc(mm.why) + '</div>' +
      '</div>' +
      '<div class="cl-callout" style="margin-top:8px"><b>💡 How to Think in ' + esc(langName) + ':</b> ' + esc(mm.shift) + '</div>' +
      '</details>';
  }
  function syllabusCard(x, m) {
    if (!m) return '';
    const outs = (m.outcomes || []).length ? '<div style="margin-top:8px"><b class="small">What you will master:</b><ul class="small">' + m.outcomes.map(o => '<li>' + esc(o) + '</li>').join('') + '</ul></div>' : '';
    const res = (m.resources || []).length ? '<details class="cl-guide" style="margin-top:10px"><summary>📚 Free &amp; Open-Source Textbooks &amp; Course References (' + m.resources.length + ')</summary><div class="cl-res small">' +
      m.resources.map(r => '<div><a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.name) + '</a> <span class="mute">· ' + esc(r.kind) + '</span></div>').join('') +
      '</div></details>' : '';
    return '<div class="cl-card cl-syllabus"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">' +
      (m.code ? '<span class="cl-code-tag">' + esc(m.code) + '</span>' : '') +
      '<b>Course Syllabus · Beginner → Advanced</b>' +
      (m.track ? '<span class="small mute">· ' + esc(m.track) + '</span>' : '') +
      (m.hours ? '<span class="small mute">· ⏱ ' + esc(m.hours) + '</span>' : '') +
      '</div>' +
      (m.summary ? '<div class="small" style="margin-top:6px;line-height:1.55">' + esc(m.summary) + '</div>' : '') +
      (m.prereq ? '<div class="small mute" style="margin-top:4px"><b>Prerequisites:</b> ' + esc(m.prereq) + '</div>' : '') +
      mentalModelHtml(x.id, x.n) + outs + res + '</div>';
  }
  function langPage() {
    const s = load(), x = langOf(lang), us = C.unitsOf(lang), open = C.unlocked(lang, s), all = C.byLang(lang), d = all.filter(l => s.done[l.id]).length, m = C.courseMeta && C.courseMeta(lang);
    const head = '<div class="cl-card"><div class="row" style="gap:12px;align-items:center;flex-wrap:wrap"><div style="font-size:30px">' + x.ic + '</div><div style="flex:1;min-width:200px"><b style="font-size:19px">' + (m && m.code ? '<span class="cl-code-tag">' + esc(m.code) + '</span>' : '') + esc(x.n) + '</b><div class="small mute">' + esc(x.about) + (x.run ? ' Your code runs right here.' : '') + '</div></div><button class="ib" data-cl="speed" data-id="' + lang + '">⚡ Speed round' + (s.speed[lang] ? ' · best ' + s.speed[lang] : '') + '</button></div>' + bar(d, all.length) +
      '<div class="small mute">' + us.length + ' units · ' + d + ' of ' + all.length + ' lessons · 👑 ' + us.filter(u => s.boss[u.id]).length + ' of ' + us.filter(C.hasBoss).length + ' bosses. Open any unit\'s lecture notes before starting, or tap a topic chip for an AI deep dive.</div></div>' + syllabusCard(x, m);
    return back('home', '', 'All languages') + firstStepsCard(s, lang) + head + missionCard(s, lang) + us.map((u, i) => {
      const ls2 = C.unitLessons(u), dn = ls2.filter(l => s.done[l.id]).length, isOpen = open[i], beaten = !!s.boss[u.id];
      const title = '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>' + (isOpen ? '' : '🔒 ') + 'Unit ' + u.n + ' · ' + esc(u.t) + '</b><span class="small mute">' + (ls2.length ? dn + ' of ' + ls2.length + ' lessons' : 'taught by the AI') + (beaten ? ' · 👑 beaten' : '') + '</span></div>' + (ls2.length ? bar(dn, ls2.length) : '');
      const first = unitStepsButton(u, s);
      if (!isOpen) return '<div class="cl-card cl-unit"><div class="cl-unit lock">' + title + '<div class="small mute" style="margin-top:6px">Beat the Unit ' + us[i - 1].n + ' boss to unlock its exercises. Topics: ' + esc(u.topics.join(', ')) + '.</div></div><div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap">' + first + '<button class="ib" data-cl="boss" data-id="' + us[i - 1].id + '">👑 Face the Unit ' + us[i - 1].n + ' boss</button></div></div>';
      const guide = unitGuideHtml(u.id, false);
      const rows = ls2.map(l => '<div class="cl-row" data-cl="lesson" data-id="' + l.id + '"><span style="font-size:18px">' + (s.done[l.id] ? '✅' : l.proj ? '🛠️' : '⬜') + '</span><span style="flex:1">' + esc(l.t) + '</span><span class="small mute">' + (l.proj ? 'mini project · ' : '') + kindName(l.ex.k) + '</span></div>').join('');
      const bossRow = C.hasBoss(u) ? '<div class="cl-row cl-boss" data-cl="boss" data-id="' + u.id + '"><span style="font-size:18px">👑</span><span style="flex:1"><b>Boss challenge</b> <span class="small mute">' + Math.min(C.BOSS_SIZE, C.bossPool(u).length) + ' mixed questions, no hints. Get 80% to ' + (us[i + 1] ? 'unlock Unit ' + (u.n + 1) : 'finish the course') + '.</span></span><span class="small">' + (beaten ? '✅ beaten' : 'Fight →') + '</span></div>' : '';
      const chips = '<div class="small mute" style="margin-top:10px">🤖 Learn any topic with the AI:</div><div>' + u.topics.map(t => '<span class="cl-chip" data-cl="topic" data-u="' + u.id + '" data-t="' + esc(t) + '">' + esc(t) + '</span>').join('') + '</div>';
      return '<div class="cl-card cl-unit">' + title + '<div style="margin:8px 0">' + first + '</div>' + guide + rows + bossRow + chips + '</div>';
    }).join('');
  }

  /* ----- one exercise (used by lessons, bosses, speed rounds and AI practice) ----- */
  function codeWithLines(code, bug) { return '<div class="cl-pre">' + String(code).split('\n').map((l, i) => '<div class="' + (bug === i + 1 ? 'bug' : '') + '"><span class="ln">' + (i + 1) + '</span>' + esc(l) + '</div>').join('') + '</div>'; }
  function blanksHtml(code) { let n = 0; return '<div class="cl-pre">' + String(code).split('___').map(esc).reduce((a, part, i) => a + (i ? '<input data-blank="' + (n++) + '" spellcheck="false" autocomplete="off" aria-label="blank ' + n + '">' : '') + part, '') + '</div>'; }
  function exBody(l, help) {
    const ex = l.ex, hs = help ? '<button class="ib" data-cl="hint">💡 Hint</button><button class="ib" data-cl="show">Show the answer</button>' : '';
    if (ex.k === 'run') return '<textarea class="cl-ed" id="clcode" data-lang="' + ceLang(l.lang) + '" spellcheck="false">' + esc(ex.code) + '</textarea>' + keysTip('runs and checks') + '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="pri" data-cl="run">▶ Run and check</button><button class="ib" data-cl="reset">Start over</button>' + hs + (l.lang === 'python' ? '<span class="small mute">Python takes a few seconds to start the first time.</span>' : '') + '</div><div class="small mute" style="margin-top:8px">Output</div><pre class="cl-pre" id="clout" style="min-height:2.5em"></pre><div class="cl-figs" id="clfig"></div>';
    if (ex.k === 'html') return '<textarea class="cl-ed" id="clcode" data-lang="html" spellcheck="false">' + esc(ex.code) + '</textarea>' + keysTip('checks') + '<div class="small mute" style="margin:8px 0 4px">Live preview</div><iframe class="cl-prev" id="clprev" sandbox="" title="Preview"></iframe><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="pri" data-cl="check">✓ Check</button><button class="ib" data-cl="reset">Start over</button>' + hs + '</div>';
    if (ex.k === 'predict') return '<b>' + esc(ex.q || 'What does this print?') + '</b>' + codeWithLines(ex.code) + '<div class="row" style="gap:8px;flex-wrap:wrap"><textarea id="clans" class="cl-ans" rows="1" spellcheck="false" autocomplete="off" placeholder="Type the output (Enter makes a new line)"></textarea><button class="pri" data-cl="check">✓ Check</button>' + hs + '</div><div class="small mute cl-keys"><kbd>Ctrl</kbd>+<kbd>Enter</kbd> checks · <kbd>Enter</kbd> new line</div>';
    if (ex.k === 'fix') return '<b>Line ' + ex.line + ' has a bug. Type the corrected line.</b>' + codeWithLines(ex.code, ex.line) + '<div class="row" style="gap:8px;flex-wrap:wrap"><textarea id="clans" class="cl-ans" rows="1" spellcheck="false" autocomplete="off">' + esc(ex.code.split('\n')[ex.line - 1].trim()) + '</textarea><button class="pri" data-cl="check">✓ Check</button>' + hs + '</div>' + keysTip('checks');
    if (ex.k === 'blank') return '<b>Fill in the blank' + (ex.ans.length > 1 ? 's' : '') + '.</b>' + blanksHtml(ex.code) + '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="pri" data-cl="check">✓ Check</button>' + hs + '</div><div class="small mute cl-keys"><kbd>Enter</kbd> or <kbd>Tab</kbd> next blank · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> checks</div>';
    if (ex.k === 'choice') return '<b>' + esc(ex.q) + '</b>' + (ex.code ? codeWithLines(ex.code) : '') +
      (ex.result == null ? '' : '<div class="small">Recorded result</div><pre class="cl-pre">' + esc(ex.result) + '</pre>') +
      ex.opts.map((o, k) => '<button class="ib cl-opt" data-cl="pick" data-i="' + k + '">' + esc(o) + '</button>').join('') + hs;
    return '';
  }
  /* ----- Scratch lessons get the real block editor, not a textarea: the lesson's script arrives as blocks ----- */
  function scratchStart(l) {
    const ex = (l && l.ex) || {};
    if (ex.sol) return ex.sol;
    let k = 0;
    return String(ex.code || '').replace(/___/g, () => {
      const a = (ex.ans && ex.ans[k++]) || [];
      return a[0] || '___';
    });
  }
  function scratchLessonBody(l) {
    return '<div class="cl-card"><b>🧩 Build it with blocks</b>' +
      '<div class="small mute" style="margin:4px 0 8px">The same drag-and-drop editor as the Playground, loaded with this lesson\'s script. Drag blocks in, move them about, nest them in a repeat, then run it and watch the cat.</div>' +
      '<textarea id="clscode" aria-label="Scratch script" spellcheck="false" style="display:none">' + esc(scratchStart(l)) + '</textarea>' +
      '<div id="clscrblocks"></div>' +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="pri" data-cl="scrrun">▶ Run on the screen</button><button class="ib" data-cl="scrstop" hidden>■ Stop</button><button class="ib" data-cl="scrreset">↺ Lesson script</button></div>' +
      '<div class="small mute" style="margin-top:8px">Screen · the cat follows your blocks; click the screen, then use the keys</div>' +
      '<pre class="cl-pre" id="clscrout" role="status" style="min-height:2em"></pre>' +
      '<div id="clscrstage" style="margin-top:8px"></div></div>';
  }
  function lessonPage() {
    const l = curL; if (!l) return home(); const x = langOf(l.lang), u = C.unitOf(l.id), list = u ? C.unitLessons(u) : C.byLang(l.lang), i = list.indexOf(l), done = load().done[l.id];
    const why = window.CodeMentalModels ? window.CodeMentalModels.explainLesson(l, x.n) : '';
    const extras = (l.deep ? '<div class="cl-callout"><b>🎓 Deep dive:</b> ' + esc(l.deep) + '</div>' : '') +
      (l.pitfall ? '<div class="cl-callout cl-warn"><b>⚠️ Watch out:</b> ' + esc(l.pitfall) + '</div>' : '') +
      (why ? '<details class="cl-guide"><summary>🔬 Why this works under the hood</summary><div class="cl-guide-body">' + esc(why) + '</div></details>' : '') +
      (u ? unitGuideHtml(u.id, false) : '') +
      '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="ib" data-cl="lwhy">🤖 Explain WHY this works step-by-step</button><button class="ib" data-cl="lwhystop" id="clwhystop" hidden>■ Stop</button></div><div id="clwhy" class="cl-ai"></div>';
    const resume = mission?.lesson === l.id ? '<button class="ib" data-cl="mission" data-id="' + l.lang + '">Return to mission</button>' : '';
    const source = l.source && lessonById(l.source);
    const reference = source ? '<button class="ib" data-cl="lesson" data-id="' + esc(source.id) + '">Review ' + esc(source.t) + '</button>' : '';
    const worked = l.worked ? '<details class="cl-guide" open><summary>Worked example</summary><div class="cl-guide-body">' +
      '<pre class="cl-pre">' + esc(l.worked.code) + '</pre><p><strong>Result</strong> <code>' + esc(l.worked.result) +
      '</code></p><p>' + esc(l.worked.rule) + '</p></div></details>' : '';
    const instructions = {
      run: 'Read the starter code. Make one small change, then choose Run and check. The Output box below shows what happened.',
      html: 'Change one part of the starter text, then look at the preview. Choose Check when the page matches the task.',
      predict: 'Read the example one line at a time. Type the words or number you think the code would show.',
      fix: 'Start with the highlighted line. You can edit the copy of that line in the answer box.',
      blank: 'Each box is a missing piece. Use the words and symbols around it to work out what belongs there.',
      choice: 'Read the question and choose the answer that best fits the example.'
    };
    return '<div class="row" style="gap:8px;margin-bottom:10px;flex-wrap:wrap"><button class="ib" data-cl="lang" data-id="' + l.lang + '">← ' + esc(x.n) + '</button>' + resume + (u ? unitStepsButton(u, load()) : '') + '<span class="small mute">' + (u ? 'Unit ' + u.n + ' · ' + esc(u.t) + ' · ' : '') + C.LEVELS[l.lv] + ' · ' + (l.proj ? '🛠 mini project' : 'lesson ' + (i + 1) + ' of ' + list.length) + (done ? ' · ✅ done' : '') + '</span></div>' +
      '<div class="cl-card"><b style="font-size:18px">' + (l.proj ? '🛠️' : x.ic) + ' ' + esc(l.t) + '</b><div style="margin-top:6px;line-height:1.6">' + esc(l.teach) + '</div>' +
      worked + reference + (extras ? '<details class="cl-guide"><summary>More detail and reference notes</summary>' + extras + '</details>' : '') +
      '</div><div class="cl-card"><p><strong>What to do</strong><br>' + esc(instructions[l.ex.k] || '') + '</p>' + exBody(l, true) + '<div id="clfb" role="status"></div></div>' +
      (l.lang === 'scratch' && !l.source && !l.worked ? scratchLessonBody(l) : '');
  }
  async function explainLessonWhy() {
    const l = curL, box = H && H.querySelector('#clwhy'), stop = H && H.querySelector('#clwhystop');
    if (!l || !box) return;
    if (!A.ai || !A.ai.stream) { box.innerHTML = '<div class="small mute">Local AI is not available right now. Check that a model is selected at the top of the window.</div>'; return; }
    if (aictl) aictl.abort();
    const ctl = aictl = new AbortController(), x = langOf(l.lang), mm = window.CodeMentalModels && window.CodeMentalModels.getModel(l.lang);
    const code = l.ex.sol || l.ex.code || '';
    const prompt = 'You are a master CS professor teaching deep understanding of ' + x.n + ' (not surface memorization).\n' +
      'Lesson: "' + l.t + '" (' + C.LEVELS[l.lv] + ')\n' +
      'Summary: ' + l.teach + '\n' +
      (mm ? 'Language architecture: ' + mm.exec + ' ' + mm.mem + ' ' + mm.types + '\n' : '') +
      (code ? 'Code:\n```\n' + code + '\n```\n' : '') +
      'Explain in clear, specific, deeply illuminating detail:\n' +
      '1. **Step-by-step execution**: What the compiler/interpreter/CPU actually does on each line.\n' +
      '2. **WHY it works this way**: Connect it to ' + x.n + '\'s memory, type, or evaluation design.\n' +
      '3. **What breaks if you change it**: One subtle variation that fails or behaves differently, and why.\n' +
      'Keep it crisp, concrete, and under 320 words. Use ``` code blocks where helpful.';
    box.innerHTML = '<div class="small mute">🤖 Breaking down how and why this works…</div>';
    if (stop) stop.hidden = false;
    try { await A.ai.stream([{ role: 'user', content: prompt }], t => { if (curL !== l || ctl.signal.aborted) return; box.innerHTML = fmt(t); }, ctl.signal, { temp: 0.25 }); }
    catch (e) { if (!ctl.signal.aborted) box.innerHTML = '<div class="small mute">Could not reach the local AI: ' + esc(e.message || e) + '</div>'; }
    if (aictl === ctl) aictl = null;
    if (stop) stop.hidden = true;
  }

  /* ----- 👑 boss: a few of the unit's lessons, mixed, one at a time, no hints ----- */
  function startBoss(id) {
    const u = C.unitsOf(id.replace(/-u\d+$/, '')).find(x => x.id === id); if (!u || !C.hasBoss(u)) return;
    lang = u.lang; boss = { u, list: C.bossPick(u), i: 0, right: 0, answered: false, over: false }; curL = boss.list[0]; shown = false; go('boss');
  }
  function bossPage() {
    const b = boss; if (!b) return home(); const x = langOf(b.u.lang), N = b.list.length;
    if (b.over) {
      const s = load(), won = C.bossPassed(b.right, N), us = C.unitsOf(b.u.lang), nxt = us[b.u.n];
      return back('lang', b.u.lang, x.n) + '<div class="cl-card" style="text-align:center"><div style="font-size:54px">' + (won ? '👑' : '💥') + '</div><div class="cl-big">' + b.right + ' / ' + N + '</div><b>' + (won ? 'Boss beaten!' : 'The boss wins this time.') + '</b><div class="small mute" style="margin-top:6px">' + (won ? (b.firstWin ? '+' + C.BOSS_XP + ' points. ' : '') + (nxt ? 'Unit ' + nxt.n + ' (' + esc(nxt.t) + ') is open.' : 'You finished every unit of ' + esc(x.n) + '!') : 'You need ' + Math.ceil(N * 0.8) + ' right. Go over the unit\'s lessons, or let the AI teach a topic, then try again.') + '</div>' +
        '<div class="row" style="gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap">' + (won && nxt ? '<button class="pri" data-cl="lang" data-id="' + b.u.lang + '">On to Unit ' + nxt.n + ' →</button>' : '') + '<button class="' + (won ? 'ib' : 'pri') + '" data-cl="boss" data-id="' + b.u.id + '">👑 ' + (won ? 'Fight again' : 'Try again') + '</button><span class="small mute" style="align-self:center">🔥 ' + s.streak + '</span></div></div>';
    }
    return back('lang', b.u.lang, x.n) + '<div class="cl-card cl-boss"><div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><div style="font-size:30px">👑</div><div style="flex:1"><b>Unit ' + b.u.n + ' boss: ' + esc(b.u.t) + '</b><div class="small mute">Question ' + (b.i + 1) + ' of ' + N + ' · ✅ ' + b.right + ' right · no hints</div></div></div>' + bar(b.i, N) + '</div>' +
      '<div class="cl-card"><div class="small mute" style="margin-bottom:6px">' + esc(curL.t) + '</div>' + exBody(curL, false) + '<div id="clfb"></div></div>';
  }
  function bossAnswer(ok) {
    const b = boss; if (!b || b.answered) return; b.answered = true; if (ok) b.right++;
    const fb = H.querySelector('#clfb'), last = b.i + 1 >= b.list.length;
    fb.className = 'cl-fb ' + (ok ? 'cl-ok' : 'cl-no'); fb.innerHTML = '<b>' + (ok ? '✅ Hit!' : '❌ Missed.') + '</b> ' + (ok ? '' : 'The answer: <code>' + esc(answerText(curL)) + '</code>') + '<div style="margin-top:8px"><button class="pri" data-cl="bnext">' + (last ? 'See the result →' : 'Next question →') + '</button></div>';
  }
  function bossNext() {
    const b = boss; if (!b) return; b.i++; b.answered = false;
    if (b.i >= b.list.length) {
      b.over = true; const s = load(); s.lang = b.u.lang;
      if (C.bossPassed(b.right, b.list.length)) { b.firstWin = !s.boss[b.u.id]; if (b.firstWin) s.xp += C.BOSS_XP; s.boss[b.u.id] = C.today(); }
      save(s);
    } else { curL = b.list[b.i]; shown = false; }
    draw();
  }
  const answerText = l => { const ex = l.ex; return ex.k === 'choice' ? ex.opts[ex.a] : ex.k === 'blank' ? ex.ans.map(a => a[0]).join(' · ') : ex.k === 'run' || ex.k === 'html' ? (ex.hint || ex.sol || '').split('\n')[0] : (ex.ans || [''])[0]; };

  let mission = null, firstUnitId = '';

  function unitStepsButton(unit, state) {
    if (typeof CodeUnitSteps === 'undefined') return '';
    const index = state.unitFirstSteps?.[unit.id] || 0;
    const total = CodeUnitSteps.examples(C, unit).length;
    const label = index >= total ? 'Review First steps' : index > 0 ? 'Continue First steps' : 'First steps for this unit';
    return total ? '<button class="ib" data-cl="unit-steps" data-id="' + esc(unit.id) + '">' + label + '</button>' : '';
  }

  function firstStepsCard(s, id, atHome = false) {
    if (typeof CodeFirstSteps === 'undefined') return '';
    const course = langOf(id);
    const steps = CodeFirstSteps.lessons(C, course.id);
    if (!steps.length) return '';
    const index = s.firstSteps?.[course.id] || 0;
    const label = index >= steps.length ? 'Review ' + course.n + ' First steps' :
      index > 0 ? 'Continue ' + course.n + ' First steps' : 'Start with ' + course.n;
    return '<section class="cl-card cl-mission"><h2>' + (atHome ? 'New to coding? Start here.' : 'First steps in ' + esc(course.n)) +
      '</h2><p>Read a tiny example together, see what it does, then try a question with help. You can take your time.</p>' +
      '<button class="pri" data-cl="first-steps" data-id="' + esc(course.id) + '">' + esc(label) + ' →</button></section>';
  }

  function mountFirstSteps(host) {
    const course = langOf(lang);
    const units = C.unitsOf(course.id);
    const unit = units.find(item => item.id === firstUnitId);
    const s = load();
    const unlocked = !unit || C.unlocked(course.id, s)[units.indexOf(unit)];
    CodeFirstSteps.mount(host, {
      course, catalog: C,
      examples: unit ? CodeUnitSteps.examples(C, unit) : undefined,
      unitLabel: unit ? 'Unit ' + unit.n + ' · ' + unit.t : '',
      read: () => unit ? load().unitFirstSteps?.[unit.id] : load().firstSteps?.[course.id],
      write: index => {
        const updated = load();
        if (unit) {
          updated.unitFirstSteps = { ...updated.unitFirstSteps, [unit.id]: index };
        } else {
          updated.firstStepsLang = course.id;
          updated.firstSteps = { ...updated.firstSteps, [course.id]: index };
        }
        store(updated);
      },
      back: () => go('lang', course.id), backLabel: course.n + ' course',
      done: () => {
        const first = (unit ? C.unitLessons(unit) : C.byLang(course.id))[0];
        return unlocked && first ? go('lesson', first.id) : go('lang', course.id);
      },
      nextLabel: unlocked ? 'Open the first lesson' : 'Return to the course'
    })?.focus();
  }

  function missionCard(s, id) {
    const theme = M?.details(id);
    if (!theme) return '';
    const data = s.missions?.[id], run = data?.run, resume = run?.ids?.length > run?.index;
    const medal = M.medal(Math.max(data?.best || 0, data?.hardBest || 0));
    return '<article class="cl-card cl-mission"><div class="cl-mission-kicker">Coding missions · ' + esc(langOf(id).n) + '</div><h2>' + esc(theme.title) + '</h2>' +
      '<p>' + esc(theme.goal) + '</p><div class="row"><button class="pri" data-cl="mission" data-id="' + id + '">' +
      (resume ? 'Resume mission' : 'Open mission') + ' →</button>' + (medal ? '<span class="cl-mission-medal">' + medal + ' medal</span>' : '') +
      '</div></article>';
  }

  function openMission(id) {
    if (!M?.details(id) || typeof CodeMissionPlayer === 'undefined') return;
    mission = { id, lesson: '' };
    lang = id;
    go('mission');
    H?.querySelector('[data-mission-title]')?.focus({ preventScroll: true });
  }

  function mountMission(host) {
    CodeMissionPlayer.mount(host, {
      course: langOf(mission.id),
      catalog: C,
      read: id => load().missions?.[id],
      write: (id, state) => {
        const s = load();
        s.missionLang = id;
        s.missions = { ...s.missions, [id]: state };
        store(s);
      },
      back: () => go('lang', mission.id),
      backLabel: langOf(mission.id).n,
      firstSteps: () => { lang = mission.id; firstUnitId = ''; go('first'); },
      lesson: id => { mission.lesson = id; go('lesson', id); }
    });
  }

  /* ----- ⚡ speed round: 60 seconds, quick questions, 3 points each ----- */
  function startSpeed(id) {
    const s = load(), pool = C.speedPool(id, s.done); if (!pool.length) return;
    sp = { id, pool, score: 0, n: 0, end: Date.now() + C.SPEED_TIME * 1000, timer: null, over: false, wait: false };
    curL = C.shuffle(pool)[0]; go('speed'); sp.timer = setInterval(tick, 250);
  }
  function tick() {
    if (!sp || sp.over) return; const left = Math.max(0, Math.ceil((sp.end - Date.now()) / 1000)), t = H && H.querySelector('#cltime'); if (t) t.textContent = left + 's';
    if (left <= 0) {
      clearInterval(sp.timer); sp.timer = null; sp.over = true; const s = load(); sp.best = (s.speed[sp.id] || 0); sp.record = sp.score > sp.best; if (sp.record) s.speed[sp.id] = sp.score; s.xp += sp.score * C.SPEED_XP;
      if (sp.score) { const t0 = C.today(), y = C.today(new Date(Date.now() - 864e5)); if (s.last !== t0) { s.streak = s.last === y ? s.streak + 1 : 1; s.last = t0; s.bestStreak = Math.max(s.bestStreak || 0, s.streak); } }
      save(s); if (view === 'speed') draw();
    }
  }
  function speedPage() {
    const p = sp; if (!p) return home(); const name = p.id === 'all' ? 'all languages' : langOf(p.id).n, backTo = p.id === 'all' ? back('home', '', 'All languages') : back('lang', p.id, name);
    if (p.over) return backTo + '<div class="cl-card" style="text-align:center"><div style="font-size:54px">⚡</div><div class="cl-big">' + p.score + ' right</div><b>' + (p.record ? '🏆 New best for ' + esc(name) + '!' : 'Best for ' + esc(name) + ': ' + p.best) + '</b><div class="small mute" style="margin-top:6px">+' + p.score * C.SPEED_XP + ' points · ' + p.n + ' questions in ' + C.SPEED_TIME + ' seconds</div><div style="margin-top:12px"><button class="pri" data-cl="speed" data-id="' + p.id + '">⚡ Go again</button></div></div>';
    return backTo + '<div class="cl-card"><div class="row" style="gap:12px;align-items:center"><div style="font-size:30px">⚡</div><div style="flex:1"><b>Speed round: ' + esc(name) + '</b><div class="small mute">Answer as many as you can. ' + C.SPEED_XP + ' points each.</div></div><div style="text-align:right"><div class="cl-big" id="cltime">' + Math.max(0, Math.ceil((p.end - Date.now()) / 1000)) + 's</div><div class="small">✅ ' + p.score + '</div></div></div></div>' +
      '<div class="cl-card"><div class="small mute" style="margin-bottom:6px">' + langOf(curL.lang).ic + ' ' + esc(langOf(curL.lang).n) + ' · ' + esc(curL.t) + '</div>' + exBody(curL, false) + '<div id="clfb"></div></div>';
  }
  function speedAnswer(ok) {
    const p = sp; if (!p || p.over || p.wait) return; p.wait = true; p.n++; if (ok) p.score++;
    const fb = H.querySelector('#clfb'); fb.className = 'cl-fb ' + (ok ? 'cl-ok' : 'cl-no'); fb.innerHTML = ok ? '<b>✅</b>' : '<b>❌</b> <code>' + esc(answerText(curL)) + '</code>';
    setTimeout(() => { if (sp !== p || p.over) return; p.wait = false; let nx = curL; for (let k = 0; k < 5 && nx === curL; k++) nx = C.shuffle(p.pool)[0]; curL = nx; if (view === 'speed') draw(); }, ok ? 500 : 1400);
  }

  /* ----- 🤖 AI topics: the local AI teaches the topic, answers follow-up questions, and writes verified practice questions ----- */
  function startTopic(uid, topic) {
    const u = C.unitsOf(uid.replace(/-u\d+$/, '')).find(x => x.id === uid); if (!u) return; const us = C.unitsOf(u.lang);
    lang = u.lang; ai = { u, topic, lv: u.n <= Math.ceil(us.length / 3) ? 1 : u.n <= Math.ceil(us.length * 2 / 3) ? 2 : 3, teach: '', chat: [], busy: '', msg: '', item: null, right: 0, answered: false }; curL = null; go('ai');
  }
  function aiPage() {
    const a = ai; if (!a) return home(); const x = langOf(a.u.lang);
    const chatHtml = (a.chat || []).map((m, idx) => '<div class="cl-fmsg' + (m.role === 'user' ? ' u' : '') + '"><b>' + (m.role === 'user' ? 'You' : '🤖 Tutor') + '</b><div class="cl-ai" style="margin-top:0" data-fmsg="' + idx + '">' + (m.role === 'user' ? esc(m.content) : fmt(m.content)) + '</div></div>').join('');
    const followCard = (a.teach || (a.chat && a.chat.length))
      ? '<div class="cl-card"><b>💬 Ask a follow-up question</b><div class="small mute" style="margin-top:2px">Dig deeper into the lesson above — ask why something works, request another example, or test your understanding.</div>' +
        (chatHtml ? '<div class="cl-fchat" id="clfchat">' + chatHtml + '</div>' : '') +
        '<div style="margin-top:8px">' +
        ['Why does this work under the hood?', 'Walk me through an example line by line', 'Give me a harder real-world example', 'What common bug should I watch for?'].map(q => '<span class="cl-chip" data-cl="aquick" data-q="' + esc(q) + '">' + esc(q) + '</span>').join('') +
        '</div>' +
        '<div class="row" style="gap:8px;margin-top:8px;align-items:flex-end;flex-wrap:wrap">' +
        '<textarea id="claiq" class="cl-ans" data-ownkeys="" rows="2" placeholder="Ask a follow-up question about ' + esc(a.topic) + '… (Enter sends, Shift+Enter new line)"' + (a.busy ? ' disabled' : '') + '></textarea>' +
        '<button class="pri" data-cl="aask"' + (a.busy ? ' disabled' : '') + '>Ask</button>' +
        (a.busy ? '<button class="ib" data-cl="astop">■ Stop</button>' : '') +
        '</div></div>'
      : '';
    return back('lang', a.u.lang, x.n) + '<div class="cl-card"><div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><div style="font-size:30px">🤖</div><div style="flex:1;min-width:200px"><b style="font-size:18px">' + esc(x.n) + ': ' + esc(a.topic) + '</b><div class="small mute">Unit ' + a.u.n + ' · ' + esc(a.u.t) + ' · taught by the AI on this PC' + (a.right ? ' · ✅ ' + a.right + ' right' : '') + '</div></div></div>' +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="' + (a.teach ? 'ib' : 'pri') + '" data-cl="ateach"' + (a.busy ? ' disabled' : '') + '>📖 ' + (a.teach ? 'Re-teach this' : 'Teach me this') + '</button><button class="' + (a.teach ? 'pri' : 'ib') + '" data-cl="aq"' + (a.busy ? ' disabled' : '') + '>✏️ ' + (a.item ? 'Another question' : 'Practice question') + '</button>' + (a.busy ? '<button class="ib" data-cl="astop">■ Stop</button>' : '') + '</div>' +
      '<div id="clteach" class="cl-ai">' + (a.teach ? fmt(a.teach) : '') + '</div>' + (a.busy ? '<div class="small mute" style="margin-top:8px">🤖 ' + esc(a.busy) + '</div>' : '') + (a.msg ? '<div class="small mute" style="margin-top:8px">' + esc(a.msg) + '</div>' : '') + '</div>' +
      followCard +
      (a.item ? '<div class="cl-card">' + (a.item.teach ? '<div style="line-height:1.6;margin-bottom:8px">' + esc(a.item.teach) + '</div>' : '') + exBody(curL, false) + '<div id="clfb"></div><div class="small mute" style="margin-top:8px">' + (a.item.checked ? '✔ Written by the AI and checked by running it in the sandbox.' : 'Written by the AI, so it is usually right but can be wrong. The stored lessons are checked by hand.') + '</div></div>' : '');
  }
  async function aiFollowUp(preset) {
    const a = ai; if (!a || !A.ai || !A.ai.stream) { if (a) { a.msg = 'The AI is not available.'; draw(); } return; }
    const inp = H && H.querySelector('#claiq');
    const q = (preset != null ? String(preset) : (inp ? inp.value : '')).trim();
    if (!q || a.busy) return;
    if (aictl) aictl.abort();
    const ctl = aictl = new AbortController();
    a.chat = a.chat || [];
    a.chat.push({ role: 'user', content: q });
    const replyIdx = a.chat.length;
    a.chat.push({ role: 'assistant', content: '' });
    a.busy = 'Answering your follow-up…'; a.msg = '';
    draw();
    const x = langOf(a.u.lang), mm = window.CodeMentalModels && window.CodeMentalModels.getModel(a.u.lang);
    const sys = 'You are an expert CS professor tutoring a ' + C.LEVELS[a.lv].toLowerCase() + ' learner on "' + a.topic + '" in ' + x.n + ' (Unit ' + a.u.n + ': ' + a.u.t + '). ' +
      (mm ? 'Language architecture: ' + mm.exec + ' ' + mm.mem + ' ' + mm.types + ' ' : '') +
      'Answer the student\'s follow-up clearly, specifically, and in depth — explain WHY things work under the hood, use concrete ``` code examples when helpful, and stay directly grounded in the lesson.';
    const msgs = [{ role: 'system', content: sys }];
    if (a.teach) {
      msgs.push({ role: 'user', content: 'Teach me "' + a.topic + '" in ' + x.n + '.' });
      msgs.push({ role: 'assistant', content: a.teach });
    }
    a.chat.slice(0, -1).slice(-12).forEach(m => msgs.push({ role: m.role, content: m.content }));
    try {
      await A.ai.stream(msgs, t => {
        if (ai !== a || ctl.signal.aborted) return;
        a.chat[replyIdx].content = t;
        const box = H && H.querySelector('[data-fmsg="' + replyIdx + '"]');
        if (box) box.innerHTML = fmt(t);
      }, ctl.signal, { temp: 0.3 });
    } catch (e) {
      if (!ctl.signal.aborted && ai === a) {
        a.chat[replyIdx].content = 'Could not answer: ' + (e.message || e) + '. Check that a model is chosen at the top of the window.';
      }
    }
    if (aictl === ctl) aictl = null;
    if (ai === a) {
      if (!a.chat[replyIdx].content) a.chat.pop();
      a.busy = '';
      if (view === 'ai') draw();
    }
  }
  async function aiTeach() {
    const a = ai; if (!a || !A.ai || !A.ai.stream) { if (a) { a.msg = 'The AI is not available.'; draw(); } return; }
    if (aictl) aictl.abort(); const ctl = aictl = new AbortController(); a.busy = 'Writing the lesson…'; a.teach = ''; a.chat = []; a.msg = ''; draw();
    const x = langOf(a.u.lang), mm = window.CodeMentalModels && window.CodeMentalModels.getModel(a.u.lang);
    const prompt = 'Teach "' + a.topic + '" in ' + x.n + ' to a ' + C.LEVELS[a.lv].toLowerCase() + ' learner so they truly UNDERSTAND how and why it works under the hood (not just memorized syntax). ' +
      (mm ? 'Context on ' + x.n + ': ' + mm.exec + ' ' + mm.mem + ' ' : '') +
      'Include: (1) what it is and WHY ' + x.n + ' was designed this way, (2) what happens under the hood in memory/types/execution, (3) exact syntax + two concrete code examples with output, (4) one subtle pitfall and WHY it breaks. Keep it clear, specific, and under 380 words. Use ``` code blocks.';
    try { await A.ai.stream([{ role: 'user', content: prompt }], t => { if (ai !== a || ctl.signal.aborted) return; a.teach = t; const box = H.querySelector('#clteach'); if (box) box.innerHTML = fmt(t); }, ctl.signal, { temp: 0.3 }); }
    catch (e) { if (!ctl.signal.aborted && ai === a) a.msg = 'The AI could not answer: ' + (e.message || e) + '. Check that a model is chosen at the top of the window.'; }
    if (aictl === ctl) aictl = null; if (ai === a) { a.busy = ''; if (view === 'ai') draw(); }
  }
  async function aiQuestion() {
    const a = ai; if (!a || !A.ai || !A.ai.once) { if (a) { a.msg = 'The AI is not available.'; draw(); } return; }
    if (aictl) aictl.abort(); const ctl = aictl = new AbortController(); a.busy = 'Writing a question…'; a.msg = ''; draw();
    let got = null;
    for (let k = 0; k < 5 && !got && !ctl.signal.aborted; k++) { try { const t = await A.ai.once([{ role: 'user', content: C.aiPrompt(langOf(a.u.lang).n, a.topic, a.lv) }], { temp: 0.6 }); const raw = A.ai.json(t), canRun = a.u.lang === 'python' || a.u.lang === 'javascript';
        /* a malformed quiz whose code still runs becomes "what does it print" (verify fills in the real output) */
        const item = C.aiExercise(raw) || (canRun && raw && typeof raw.code === 'string' && raw.code.trim() ? { teach: typeof raw.teach === 'string' ? raw.teach : '', ex: { k: 'predict', q: 'What does this print?', code: raw.code.trim(), ans: [''] } } : null);
        got = await verify(a.u.lang, item); } catch (e) { a.msg = 'The AI could not answer: ' + (e.message || e) + '. Check that a model is chosen at the top of the window.'; break; } }
    if (aictl === ctl) aictl = null; if (ai !== a || ctl.signal.aborted) return;
    a.busy = ''; if (got) { a.item = got; a.answered = false; curL = { id: 'ai', lang: a.u.lang, lv: a.lv, t: a.topic, teach: got.teach, ex: got.ex, ai: 1 }; } else if (!a.msg) a.msg = 'The AI did not write a usable question. Press Practice question to try again.';
    if (view === 'ai') draw();
  }
  /* Python and JavaScript questions are proved by running them in the sandbox: "what does it print" takes the real output as the answer,
     a quiz with code must have the real output as its right option, and a filled-in blank must run without an error. Anything else is dropped. */
  /* Pictures a program made (pygame frames, turtle drawings, matplotlib charts) are part of its output, so every run
     shows them under the text. Click one to see it full size. */
  function showFigures(host, figs) {
    if (!host) return;
    const list = (figs || []).filter(b64 => typeof b64 === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(b64));
    host.innerHTML = list.length ? list.map((b64, i) => '<figure class="cl-fig"><img src="data:image/png;base64,' + b64 + '" alt="Picture ' + (i + 1) + ' drawn by the program" loading="lazy"><figcaption class="small mute">Picture ' + (i + 1) + (list.length > 1 ? ' of ' + list.length : '') + ' · click to zoom, pan and play' + (list.length > 1 ? ' the frames' : ' it') + '</figcaption></figure>').join('') : '';
    /* a picture is something to use: zoom, pan, and step through the frames of an animation */
    host.querySelectorAll('img').forEach((img, i) => {
      img.onclick = () => {
        if (window.CodeStage && window.CodeStage.viewer) window.CodeStage.viewer(list, i);
        else enlargFigure(img.src);
      };
    });
  }
  function enlargFigure(src) {
    const old = document.getElementById('clbig'); if (old) old.remove();
    const box = document.createElement('div');
    box.id = 'clbig';
    box.style.cssText = 'position:fixed;inset:0;background:rgba(4,7,12,.86);display:flex;align-items:center;justify-content:center;z-index:9999;cursor:zoom-out;padding:24px';
    box.innerHTML = '<img src="' + src + '" style="max-width:100%;max-height:100%;border-radius:10px;background:#fff" alt="Program output">';
    box.onclick = () => box.remove();
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { box.remove(); document.removeEventListener('keydown', esc); } });
    document.body.appendChild(box);
  }
  async function verify(lg, item) {
    if (!item || !A.interp || !(lg === 'python' || lg === 'javascript')) return item; const ex = item.ex;
    const runIt = async code => { try { const r = await A.interp.run(RUNS[lg], code); return r && r.ok ? C.normOut(r.stdout || '') : null; } catch (e) { return null; } };
    if (ex.k === 'predict') { const out = await runIt(ex.code); if (out == null || !out || out.length > 200) return null; ex.ans = [out]; item.checked = 1; return item; }
    if (ex.k === 'choice' && ex.code) { const out = await runIt(ex.code); if (out == null) return null; const i = ex.opts.findIndex(o => C.normOut(o).replace(/\s+/g, ' ') === out.replace(/\s+/g, ' ')); item.checked = 1;
      if (i >= 0) { ex.a = i; return item; }
      /* none of the AI's options was the real output: ask what it prints instead, with the real output as the answer */
      if (!out || out.length > 200) return null; item.ex = { k: 'predict', q: 'What does this print?', code: ex.code, ans: [out] }; return item; }
    if (ex.k === 'blank') { let n = 0; const filled = ex.code.replace(/___/g, () => ex.ans[n++][0]); if (await runIt(filled) == null) return null; item.checked = 1; return item; }
    return item;
  }
  function aiAnswer(ok, msg) {
    const a = ai; if (!a) return; const fb = H.querySelector('#clfb'); if (!fb) return;
    if (ok && !a.answered) { a.right++; const s = load(); s.ai = (s.ai || 0) + 1; s.xp += 5; save(s); } a.answered = a.answered || ok;
    fb.className = 'cl-fb ' + (ok ? 'cl-ok' : 'cl-no'); fb.innerHTML = '<b>' + (ok ? '✅ Correct! +5 points' : '❌ Not yet.') + '</b> ' + (ok ? '' : msg || '') + (ok ? '<div style="margin-top:8px"><button class="pri" data-cl="aq">✏️ Another question</button></div>' : '<div class="small mute" style="margin-top:4px">Try again, or <a href="#" data-cl="areveal">show the answer</a>.</div>');
  }

  /* ----- 🎖 badges ----- */
  function badgesPage() {
    const s = load(), r = C.rankOf(s.xp);
    return back('home', '', 'All languages') + '<div class="cl-card"><b style="font-size:19px">🎖 Badges and ranks</b><div class="small mute">You are ' + r.ic + ' <b>' + esc(r.n) + '</b> with ' + s.xp + ' points. ' + Object.keys(s.badges).length + ' of ' + C.BADGES.length + ' badges.</div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">' + C.RANKS.map(x => '<span class="cl-chip" style="cursor:default' + (s.xp >= x[0] ? ';border-color:var(--acc)' : ';opacity:.5') + '">' + x[2] + ' ' + esc(x[1]) + ' · ' + x[0] + '</span>').join('') + '</div></div>' +
      '<div class="cl-grid">' + C.BADGES.map(b => '<div class="cl-card cl-badge' + (s.badges[b.id] ? '' : ' off') + '"><div class="ic">' + b.ic + '</div><b>' + esc(b.n) + '</b><div class="small mute">' + esc(b.d) + '</div>' + (s.badges[b.id] ? '<div class="small" style="margin-top:4px">Earned ' + esc(s.badges[b.id]) + '</div>' : '') + '</div>').join('') + '</div>';
  }

  /* ----- Code Playground: the languages and their examples are in web/js/code-playground-langs.js ----- */
  const PL = window.PlayLangs, PW = window.PlayWorkspaces, PKEY = 'codeplay';
  const plangOf = id => PL.byId(id) || PL.byId('python');
  const MINI = PL.MINI;
  let pstat = null, pstatAsk = null;
  function askStatus(refresh = false) {
    if ((!refresh && pstat) || pstatAsk) return;
    pstatAsk = A.api('/api/code-playground/status' + (refresh ? '?refresh=1' : '')).then(s => {
      pstat = s?.docker ? s : {};
    }).catch(() => { pstat = {}; })
      .finally(() => { pstatAsk = null; if (view === 'play' && !prun) draw(); });
  }
  function where(l) { return PL.route(l, pstat); }
  function simulated(l) { return l.term && (where(l).g !== 'docker' || psim === l.id); }
  const pload = () => {
    let state;
    try { state = JSON.parse(ls.get(PKEY, '{}')); } catch (e) { }
    const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    return { lang: PL.byId(state?.lang) ? state.lang : 'python', code: obj(state?.code), inp: obj(state?.inp), page: !!state?.page };
  };
  let plang = pload().lang, psim = '', plast = null, prun = null, pstage = null, ptpStop = null;
  let playPane = 'assistant', playSideOpen = !window.matchMedia || !window.matchMedia('(max-width:780px)').matches;
  const pstore = s => { try { ls.set(PKEY, JSON.stringify(s)); } catch (e) { } };
  const playSave = code => { const s = pload(); s.lang = plang; s.code[codeKey()] = String(code).slice(0, 50000); pstore(s); };
  const inputSave = text => { const s = pload(); s.inp[plang] = String(text).slice(0, 20000); pstore(s); };
  /* the AI reply as safe HTML: everything escaped, then code blocks, `code` and **bold** */
  const fmt = t => String(t || '').split(/```[^\n`]*\n?([\s\S]*?)(?:```|$)/).map((p, i) => i % 2 ? '<pre class="cl-pre">' + esc(p.replace(/\n$/, '')) + '</pre>' : esc(p).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/^#{1,4} +(.+)$/gm, '<b>$1</b>').replace(/\n/g, '<br>')).join('');
  /* ---------- Velato extras: hear the program as music, and open a program saved as a .mid file ---------- */
  const VNAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  let vHear = null;
  function stopVelato() {
    if (!vHear) return;
    const ac = vHear; vHear = null;
    ac.close().catch(() => {});
  }
  function velatoNotes(code) {
    const out = [], semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    String(code).replace(/\/\/[^\n]*/g, ' ').replace(/;[^\n]*/g, ' ').split(/[\s,]+/).forEach(w => { const m = /^([A-Ga-g])([#sb♯♭]?)(-?\d)?$/.exec(w); if (m) out.push(((m[3] === undefined ? 4 : +m[3]) + 1) * 12 + semis[m[1].toUpperCase()] + (/[#s♯]/.test(m[2]) ? 1 : /[b♭]/.test(m[2]) ? -1 : 0)); });
    return out;
  }
  function velatoHear(btn) {
    if (vHear) { stopVelato(); btn.textContent = '🎵 Hear the tune'; return; }
    const notes = velatoNotes(H.querySelector('#clcode').value);
    if (!notes.length) return A.toast('There are no notes to play. Write the tune as notes like C4 F#3 Bb2.');
    if (!A.composer || !A.composer.voice) return A.toast('The Composer\'s instruments are not loaded yet. Open Studio once, then try again.');
    const ac = vHear = new (window.AudioContext || window.webkitAudioContext)(), out = ac.createGain(), I = A.composer.INST.piano, step = .3;
    out.gain.value = .8; out.connect(ac.destination);
    notes.forEach((m, i) => A.composer.voice(ac, out, I, m, ac.currentTime + .08 + i * step, step * .95));
    btn.textContent = '■ Stop the tune';
    setTimeout(() => { if (vHear === ac) { stopVelato(); btn.textContent = '🎵 Hear the tune'; } }, (notes.length * step + 2) * 1000);
  }
  /* the original compiler (MidiLoader.cs) reads the first track that has notes, note-ons in file order */
  function velatoMidiNotes(buf) {
      const d = new Uint8Array(buf); let i = 0;
      const u32 = () => ((d[i++] << 24) | (d[i++] << 16) | (d[i++] << 8) | d[i++]) >>> 0, u16 = () => (d[i++] << 8) | d[i++];
      if (String.fromCharCode(d[0], d[1], d[2], d[3]) !== 'MThd') throw new Error('it is not a MIDI file');
      i = 4; const hl = u32(); u16(); const nt = u16(); u16(); i = 8 + hl; let notes = [];
      for (let t = 0; t < nt && i + 8 <= d.length && !notes.length; t++) {
        i += 4; const end = Math.min(d.length, u32() + i); let run = 0;
        const vl = () => { let v = 0, b; do { b = d[i++]; v = (v << 7) | (b & 127); } while (b & 128 && i < end); return v; };
        while (i < end) { vl(); let st = d[i]; if (st & 128) { i++; if (st < 0xf0) run = st; } else st = run;
          if (st === 0xff) { i++; const n = vl(); i += n; continue; } if (st === 0xf0 || st === 0xf7) { const n = vl(); i += n; continue; }
          const hi = st & 0xf0; if (hi === 0xc0 || hi === 0xd0) { i++; continue; } const a = d[i++], b = d[i++];
          if (hi === 0x90 && b > 0) notes.push(VNAMES[a % 12] + (Math.floor(a / 12) - 1)); }
        i = end;
      }
      if (!notes.length) throw new Error('it has no notes');
      return notes;
  }
  async function velatoOpen(file) {
    if (!file) return;
    const ed = H.querySelector('#clcode');
    try {
      const notes = velatoMidiNotes(await file.arrayBuffer());
      if (!ed?.isConnected || view !== 'play' || plang !== 'velato') return;
      const lines = []; for (let k = 0; k < notes.length; k += 16) lines.push(notes.slice(k, k + 16).join(' '));
      const code = '// ' + file.name.replace(/[\r\n]/g, ' ') + ': ' + notes.length + ' notes from its first track\n' + lines.join('\n') + '\n';
      if (code.length > ed.maxLength) throw new Error('the score is too long for the editor');
      cancelPlay();
      PW.replace(ed, code, 0, ed.value.length);
      A.toast('Opened ' + file.name + ' as ' + notes.length + ' notes. Choose Run score.');
    } catch (e) { A.toast('Could not open that file: ' + (e.message || e) + '.'); }
  }
  /* the Velato program as sheet music: a grand staff above the code. Click the staff to add a note (the ♮ ♯ ♭ buttons pick
     the accidental), click a note to select it, then Delete removes it or a click on the staff puts a new note after it.
     Every change is written back into the code as note names, and the code redraws the staff as you type. The first note,
     the command root, is gold. */
  function velatoStaff(b, ed) {
    const host = document.createElement('div'); host.className = 'pv-staff'; ed.parentNode.insertBefore(host, ed);
    const LET = 'CDEFGAB', PC = [0, 2, 4, 5, 7, 9, 11], INK = '#1d1b18', SEL = '#2563eb', GOLD = '#b7791f';
    let acc = 0, sel = -1, toks = [];
    const read = () => {
      toks = [];
      for (const token of ed.value.matchAll(/\/\/[^\n]*|;[^\n]*|[^\s,;\/]+/g)) {
        const m = /^([A-Ga-g])([#sb♯♭]?)(-?\d)?$/.exec(token[0]);
        if (!m) continue;
        const l = LET.indexOf(m[1].toUpperCase()), o = m[3] === undefined ? 4 : +m[3];
        const a = /[#s♯]/.test(m[2]) ? 1 : /[b♭]/.test(m[2]) ? -1 : 0;
        toks.push({ s: o * 7 + l, a, m: (o + 1) * 12 + PC[l] + a, start: token.index, end: token.index + token[0].length });
      }
    };
    const name = t => LET[((t.s % 7) + 7) % 7] + (t.a > 0 ? '#' : t.a < 0 ? 'b' : '') + Math.floor(t.s / 7);
    /* staff geometry: treble bottom line E4 (step 30) at y 100, bass bottom line G2 (step 18) at y 190; a step is 5 px */
    const TB = 100, BB = 190, X0 = 64, DX = 30, onTreble = s => s >= 28, yOf = s => onTreble(s) ? TB - (s - 30) * 5 : BB - (s - 18) * 5;
    function hear(m) { try { if (!A.composer || !A.composer.voice) return; const ac = hear.ac || (hear.ac = new (window.AudioContext || window.webkitAudioContext)()); if (ac.state === 'suspended') ac.resume(); A.composer.voice(ac, ac.destination, A.composer.INST.piano, m, ac.currentTime + .01, .4, .8); } catch (e) { } }
    function draw() {
      read(); if (sel >= toks.length) sel = toks.length - 1;
      /* lines of music like a printed page: as many notes per line as fit, each line a grand staff of its own */
      const W = Math.max(320, (host.clientWidth || 600) - 2), per = Math.max(4, Math.floor((W - X0 - 10) / DX)), visible = Math.min(512, toks.length);
      const rows = Math.max(1, Math.ceil((visible + 1) / per)), SH = BB + 46;
      let s = '', all = '';
      for (let row = 0; row < rows; row++) { s = '';
      for (let i = 0; i < 5; i++) { s += '<line x1="10" y1="' + (TB - 40 + i * 10) + '" x2="' + W + '" y2="' + (TB - 40 + i * 10) + '" stroke="' + INK + '"/><line x1="10" y1="' + (BB - 40 + i * 10) + '" x2="' + W + '" y2="' + (BB - 40 + i * 10) + '" stroke="' + INK + '"/>'; }
      s += '<line x1="10" y1="' + (TB - 40) + '" x2="10" y2="' + BB + '" stroke="' + INK + '" stroke-width="2"/>';
      s += '<text x="14" y="' + (TB - 2) + '" font-size="54" fill="' + INK + '" font-family="Segoe UI Symbol,Noto Music,serif">𝄞</text><text x="15" y="' + (BB - 10) + '" font-size="40" fill="' + INK + '" font-family="Segoe UI Symbol,Noto Music,serif">𝄢</text>';
      for (let i = row * per; i < Math.min((row + 1) * per, visible); i++) {
        const t = toks[i];
        const x = X0 + (i % per) * DX, y = yOf(t.s), col = i === sel ? SEL : i === 0 ? GOLD : INK, top = onTreble(t.s) ? TB - 40 : BB - 40;
        for (let ly = top - 10; ly >= y - 2; ly -= 10) s += '<line x1="' + (x - 9) + '" y1="' + ly + '" x2="' + (x + 9) + '" y2="' + ly + '" stroke="' + INK + '"/>';
        for (let ly = top + 50; ly <= y + 2; ly += 10) s += '<line x1="' + (x - 9) + '" y1="' + ly + '" x2="' + (x + 9) + '" y2="' + ly + '" stroke="' + INK + '"/>';
        if (t.a) s += '<text x="' + (x - 10) + '" y="' + (y + 5) + '" font-size="15" text-anchor="end" fill="' + col + '" font-family="Segoe UI Symbol,serif">' + (t.a > 0 ? '♯' : '♭') + '</text>';
        s += '<ellipse data-i="' + i + '" cx="' + x + '" cy="' + y + '" rx="6" ry="4.3" transform="rotate(-20 ' + x + ' ' + y + ')" fill="' + col + '" style="cursor:pointer"/>';
        s += '<text x="' + x + '" y="' + (BB + 26) + '" font-size="9.5" text-anchor="middle" fill="' + (i === sel ? SEL : '#8a8478') + '">' + name(t) + '</text>';
      }
      if (sel >= 0 && Math.floor(sel / per) === row) s += '<rect x="' + (X0 + (sel % per) * DX - 13) + '" y="' + (TB - 75) + '" width="26" height="' + (BB - TB + 105) + '" rx="6" fill="' + SEL + '" opacity=".08" pointer-events="none"/>';
      all += '<g transform="translate(0 ' + row * SH + ')">' + s + '</g>'; }
      const scroll = host.querySelector('.pv-paper')?.scrollTop || 0;
      host.innerHTML = '<div class="pv-sbar"><b>Grand staff</b><span class="small mute">' + toks.length + ' notes' + (visible < toks.length ? ' · showing first ' + visible : '') + ' · click to add or select</span><span style="flex:1"></span>' +
        ['♮', '♯', '♭'].map((c, k) => '<button class="ib' + (acc === [0, 1, -1][k] ? ' on' : '') + '" data-pva="' + [0, 1, -1][k] + '" title="Accidental for the next note">' + c + '</button>').join('') +
        '<button class="ib" data-pvx="del" title="Remove the selected note (or the last one)">⌫ Delete</button><button class="ib" data-pvx="none" title="Add notes at the end again">↦ Add at the end</button></div>' +
        '<div class="pv-paper"><svg aria-label="Velato score" width="' + W + '" height="' + rows * SH + '" viewBox="0 0 ' + W + ' ' + rows * SH + '" xmlns="http://www.w3.org/2000/svg">' + all + '</svg></div>';
      host.querySelector('.pv-paper').scrollTop = scroll;
      draw.SH = SH;
    }
    host.addEventListener('click', e => {
      const a = e.target.closest('[data-pva]'); if (a) { acc = +a.dataset.pva; return draw(); }
      const x = e.target.closest('[data-pvx]');
      if (x) {
        if (x.dataset.pvx === 'del') {
          const token = toks[sel >= 0 ? sel : toks.length - 1];
          if (token) PW.replace(ed, '', token.start, token.end);
        } else { sel = -1; draw(); }
        return;
      }
      const n = e.target.closest('[data-i]'); if (n) { sel = +n.dataset.i; hear(toks[sel].m); return draw(); }
      const svg = e.target.closest('svg'); if (!svg) return;
      const r = svg.getBoundingClientRect(), row = Math.floor((e.clientY - r.top) / draw.SH), y = e.clientY - r.top - row * draw.SH;
      /* the nearer staff decides: above the gap it is treble, below it bass */
      const s = y < (TB + BB - 40) / 2 ? 30 + Math.round((TB - y) / 5) : 18 + Math.round((BB - y) / 5);
      if (s < 7 || s > 55) return;
      const t = { s, a: acc, m: (Math.floor(s / 7) + 1) * 12 + PC[((s % 7) + 7) % 7] + acc };
      const after = toks[sel];
      if (after) {
        sel++;
        PW.replace(ed, ' ' + name(t), after.end, after.end);
      } else {
        const end = ed.value.length;
        PW.replace(ed, (end && !ed.value.endsWith('\n') ? '\n' : '') + name(t), end, end);
      }
      hear(t.m);
    });
    let tm = 0; ed.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { if (host.isConnected) draw(); }, 120); });
    draw();
  }
  function playNote(x, w) {
    if (w.checking) return '<div class="cl-pnote" id="plnote">🛡️ Checking which safe sandboxes are available…</div>';
    if (w.g === 'none') return '<div class="cl-pnote cl-pno" id="plnote">⛔ <b>' + esc(x.n) + ' cannot run safely here.</b> ' + esc(w.why) + ' Explore its starter or ask the assistant about it.</div>';
    if (w.g === 'docker') return '<div class="cl-pnote" id="plnote">🐳 ' + esc(x.how || '') + ' Runs in a disposable Docker container with no network, no mounted PC folders, 1 GB of memory and a time limit.</div>';
    return x.how ? '<div class="cl-pnote" id="plnote">' + (w.g === 'eso' || w.g === 'mini' ? '🧩 ' : '') + esc(x.how) + '</div>' : '';
  }
  function setupHTML(x, w) {
    if (!PL.DOCKER.includes(x.id) || w.g === 'docker') return '';
    return '<details class="small mute" id="plruntime" open><summary>Docker runtime setup</summary><p>' + esc(w.why) +
      '</p><button class="ib" data-cl="pstock">Open Stock Up</button> <button class="ib" data-cl="pcheck">Check again</button></details>';
  }
  /* ----- Playground modes, like the Terminal playground: 🧪 Sandbox, 🧩 Challenges (code-challenges.js) and 🌀 Code Labyrinth ----- */
  const CC = window.CodeChallenges, CKEY = 'codechal';
  let pmode = ['sandbox', 'chal', 'lab'].includes(ls.get('codeplay_mode', 'sandbox')) ? ls.get('codeplay_mode', 'sandbox') : 'sandbox';
  const cload = () => { let s = {}; try { s = JSON.parse(ls.get(CKEY, '{}')) || {}; } catch (e) { } s = Object.assign({ diff: 'easy', cats: CC ? CC.CATS.map(c => c[0]) : [], seed: 1 + Math.floor(Math.random() * 99999), pts: 0, solved: 0, done: {}, depth: 1, best: 0, labSeed: 1 + Math.floor(Math.random() * 99999), custom: [], cust: -1, shown: {} }, s); ['done', 'shown'].forEach(k => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; }); if (!Array.isArray(s.custom)) s.custom = []; if (!ls.get(CKEY, '')) csave(s); return s; };
  const csave = s => { try { ls.set(CKEY, JSON.stringify(s)); } catch (e) { } };
  const runnableIds = () => PL.LANGS.filter(l => where(l).g !== 'none' && !['html', 'binary', 'sql'].includes(l.run)).map(l => l.id);
  /* the puzzle on screen: a custom one, a Challenges puzzle, or the Labyrinth floor */
  function curChal() {
    if (!CC || pmode === 'sandbox') return null;
    const s = cload();
    if (pmode === 'lab') return Object.assign(CC.floor(s.depth, s.labSeed, pstat ? runnableIds() : PL.LANGS.filter(l => !['docker', 'none', 'html', 'binary', 'sql'].includes(l.run)).map(l => l.id)), { key: 'lab:' + s.labSeed + ':' + s.depth });
    if (s.cust >= 0 && s.custom[s.cust]) { const c = s.custom[s.cust]; return { t: c.t, task: c.task, ans: c.ans, pts: 5, diff: 'custom', custom: true, key: 'cus:' + c.id }; }
    const c = CC.make(s.diff, s.cats, s.seed); c.key = 'chl:' + s.diff + ':' + s.seed + ':' + c.t; return c;
  }
  const codeKey = () => pmode === 'sandbox' ? plang : pmode + ':' + plang;
  function modeTabs() {
    return '<div class="pl-modes" role="group" aria-label="Playground mode">' + [['sandbox', 'Sandbox'], ['chal', 'Challenges'], ['lab', 'Code Labyrinth']].map(([m, l]) => '<button class="ib" type="button" data-cl="pmode" data-m="' + m + '" aria-pressed="' + (pmode === m) + '">' + l + '</button>').join('') + '</div>';
  }
  function chalCard(c) {
    if (!c) return '';
    const s = cload(), done = !!s.done[c.key], d = CC.DIFFS.find(x => x.id === c.diff);
    let head = '';
    if (pmode === 'chal') {
      head = '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">' + CC.DIFFS.map(x => '<button class="ib" data-cl="pdiff" data-d="' + x.id + '"' + (s.cust < 0 && s.diff === x.id ? ' style="border-color:' + 'var(--acc);color:var(--acc)"' : '') + ' title="' + esc(x.note) + '">' + x.ic + ' ' + x.label + '</button>').join('') +
        '<span class="small mute" style="margin-left:6px">' + CC.CATS.map(([k, l]) => '<label style="margin-right:8px;white-space:nowrap"><input type="checkbox" data-cl="pcat" data-c="' + k + '"' + (s.cats.includes(k) ? ' checked' : '') + '> ' + l + '</label>').join('') + '</span></div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><button class="ib" data-cl="pnew">🎲 New puzzle</button><label class="small mute">Seed <input id="plseed" value="' + s.seed + '" style="width:7em" aria-label="Seed"></label><button class="ib" data-cl="pseed">Load seed</button><span class="small mute" id="plpts">⭐ ' + s.pts + ' points · ' + s.solved + ' solved</span></div>';
    } else {
      head = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><b>🌀 Floor ' + s.depth + '</b><span class="small mute">' + esc(c.tier || '') + (c.scale > 1 ? ' · size ×' + c.scale : '') + ' · Deepest: ' + s.best + ' · ⭐ ' + s.pts + ' points · run ' + s.labSeed + '</span><button class="ib" data-cl="plabnew" style="margin-left:auto">↺ New descent</button></div>';
    }
    const lock = c.lang ? '<div class="small" style="margin:6px 0">🔒 This ' + (pmode === 'lab' ? 'floor' : 'puzzle') + ' only opens to <b>' + esc(plangOf(c.lang).n) + '</b>.</div>' : '';
    return '<div class="cl-pnote cl-pchal" id="plchal">' + head +
      '<div><b>' + (c.gate ? '🚪 ' : d ? d.ic + ' ' : '✏️ ') + esc(c.t) + '</b> <span class="small mute">' + (c.custom ? 'your puzzle' : c.gate ? 'esoteric gate' : esc(d.label)) + ' · ' + c.pts + ' points' + (done ? ' · ✅ solved' : '') + '</span></div>' +
      '<div class="cl-pre" style="margin:6px 0">' + esc(c.task) + '</div>' + lock +
      '<div class="small mute">Write a program that prints the answer, then press <b>▶ Run and check</b>. Spaces at line ends do not matter.</div>' +
      (s.shown[c.key] ? '<div class="small" style="margin-top:6px">Answer: <code>' + esc(c.ans) + '</code></div>' : '') +
      '<div id="plchk"></div>' +
      (pmode === 'chal' ? '<details class="small" style="margin-top:8px"' + (s.custom.length ? '' : '') + '><summary class="mute" style="cursor:pointer">✏️ My own puzzles (' + s.custom.length + ')</summary>' +
        s.custom.map((x, i) => '<div class="row" style="gap:6px;align-items:center;margin:4px 0"><span style="flex:1">' + esc(x.t) + '</span><button class="ib" data-cl="pcsolve" data-i="' + i + '">Solve</button><button class="ib" data-cl="pcdel" data-i="' + i + '">Delete</button></div>').join('') +
        (s.cust >= 0 ? '<button class="ib" data-cl="pcback" style="margin:4px 0">← Back to generated puzzles</button>' : '') +
        '<div style="display:grid;gap:6px;margin-top:6px"><input id="pct" placeholder="Title" maxlength="80"><textarea id="pctask" class="cl-ans" rows="3" placeholder="The task: what should the program print?" maxlength="4000" data-ownkeys></textarea><textarea id="pcans" class="cl-ans" rows="2" placeholder="The exact expected output" maxlength="4000" data-ownkeys></textarea><button class="ib" data-cl="pcadd">Save puzzle</button></div></details>' : '') +
      '</div>';
  }
  /* after a run in Challenges or the Labyrinth: compare stdout with the answer */
  function judge(r, lg) {
    const c = curChal(), box = H && H.querySelector('#plchk'); if (!c || !box) return;
    if (c.lang && c.lang !== lg) { box.innerHTML = '<div class="cl-fb cl-no">🔒 This one only counts in ' + esc(plangOf(c.lang).n) + '. Switch the language and run again.</div>'; return; }
    if (!r.ok && !r.stdout) { box.innerHTML = '<div class="cl-fb cl-no">❌ The program did not finish. Fix the error and run again.</div>'; return; }
    if (CC.check(r.stdout, c.ans)) {
      const s = cload(), first = !s.done[c.key];
      if (first) { s.done[c.key] = 1; s.solved++; if (!s.shown[c.key]) s.pts += c.pts; }
      if (pmode === 'lab') { s.best = Math.max(s.best, s.depth); }
      csave(s);
      const pe = H.querySelector('#plpts'); if (pe) pe.textContent = '⭐ ' + s.pts + ' points · ' + s.solved + ' solved';
      if (pmode === 'lab') { const from = s.depth; clearTimeout(descendTimer); descendTimer = setTimeout(() => descend(from), 1800); }
      box.innerHTML = '<div class="cl-fb cl-ok">✅ <b>Correct!</b> ' + (first && !s.shown[c.key] ? '+' + c.pts + ' points.' : '') + (pmode === 'lab' ? ' Descending to floor ' + (s.depth + 1) + '… <button class="pri" data-cl="pdown" data-from="' + s.depth + '">⬇ Go now</button>' : ' <button class="pri" data-cl="pnew">🎲 Next puzzle</button>') + '</div>';
      return;
    }
    const got = CC.norm(r.stdout).split('\n'), want = CC.norm(c.ans).split('\n');
    const line = got.findIndex((l, i) => l !== want[i]), at = line < 0 ? got.length : line;
    box.innerHTML = '<div class="cl-fb cl-no">❌ Not yet. ' + (got.length !== want.length ? 'The answer has ' + want.length + ' line' + (want.length > 1 ? 's' : '') + '; your program printed ' + got.length + '. ' : '') + 'First difference on line ' + (at + 1) + ': you printed <code>' + esc((got[at] || '(nothing)').slice(0, 120)) + '</code>.' + (pmode === 'chal' && !c.custom ? ' <button class="ib" data-cl="pshow">Show the answer (no points)</button>' : '') + '</div>';
  }
  /* the Labyrinth moves to the next floor by itself after a correct run: once only, with an empty editor and output */
  let descendTimer = null;
  function descend(from) {
    clearTimeout(descendTimer); descendTimer = null;
    const s = cload(); if (pmode !== 'lab' || s.depth !== from) return;
    s.depth = from + 1; csave(s);
    const st = pload(); Object.keys(st.code).forEach(k => { if (/^lab:/.test(k)) delete st.code[k]; }); pstore(st);
    const c = curChal(); if (c && c.lang) plang = c.lang;
    if (view === 'play' && H) { draw(); try { A.toast('🌀 Floor ' + s.depth + ' · ' + c.tier, 2500); } catch (e) { } }
  }
  function chalClick(k, el) {
    const s = cload();
    if (k === 'pmode') { clearTimeout(descendTimer); cancelPlay(); pmode = el.dataset.m; ls.set('codeplay_mode', pmode); const c = curChal(); if (c && c.lang) plang = c.lang; draw(); return true; }
    if (k === 'pcat') { const on = [...H.querySelectorAll('[data-cl="pcat"]')].filter(x => x.checked).map(x => x.dataset.c); if (!on.length) { el.checked = true; return true; } s.cats = on; s.cust = -1; s.seed = 1 + Math.floor(Math.random() * 99999); csave(s); draw(); return true; }
    if (k === 'pdiff') { s.diff = el.dataset.d; s.cust = -1; s.seed = 1 + Math.floor(Math.random() * 99999); csave(s); draw(); return true; }
    if (k === 'pnew') { s.seed = 1 + Math.floor(Math.random() * 99999); s.cust = -1; csave(s); draw(); return true; }
    if (k === 'pseed') { const v = parseInt((H.querySelector('#plseed') || {}).value, 10); if (v > 0) { s.seed = v; s.cust = -1; csave(s); draw(); } return true; }
    if (k === 'pshow') { const c = curChal(); if (c) { s.shown[c.key] = 1; csave(s); draw(); } return true; }
    if (k === 'pdown') { descend(+el.dataset.from || s.depth); return true; }
    if (k === 'plabnew') { clearTimeout(descendTimer); s.depth = 1; s.labSeed = 1 + Math.floor(Math.random() * 99999); csave(s); draw(); return true; }
    if (k === 'pcadd') {
      const t = (H.querySelector('#pct').value || '').trim(), task = (H.querySelector('#pctask').value || '').trim(), ans = H.querySelector('#pcans').value || '';
      if (!t || !task || !CC.norm(ans)) { A.toast('Give the puzzle a title, a task and the expected output.'); return true; }
      s.custom.push({ id: Date.now().toString(36), t, task, ans }); s.cust = s.custom.length - 1; csave(s); draw(); return true;
    }
    if (k === 'pcsolve') { s.cust = +el.dataset.i; csave(s); draw(); return true; }
    if (k === 'pcdel') { s.custom.splice(+el.dataset.i, 1); if (s.cust >= s.custom.length) s.cust = -1; csave(s); draw(); return true; }
    if (k === 'pcback') { s.cust = -1; csave(s); draw(); return true; }
    return false;
  }
  const playPrompts = {
    explain: ['Explain', 'Walk me through what this code does, with line references where helpful.'],
    debug: ['Debug', 'Look for a bug in my code or recent output. Suggest the smallest fix and explain why.'],
    test: ['Test ideas', 'Suggest three concrete test cases for this code, including an edge case.'],
    extend: ['Next step', 'Give me one small extension to try with this code and a hint to get started.']
  };
  const playExperiments = {
    python: ['Try an empty list or a negative number.', 'Put the main calculation in a function and call it twice.'],
    javascript: ['Try an empty array or duplicate values.', 'Build a small object and print a summary of its fields.'],
    html: ['Add a card with a heading, a link, and a keyboard focus style.', 'Try a narrow layout using flex-wrap or a media query.'],
    sql: ['Insert a row with a NULL value and see how the query handles it.', 'Group rows by one column and sort by the group count.'],
    c: ['Try a zero or negative value.', 'Move the calculation into a function with a return value.'],
    rust: ['Try handling a missing value with Option.', 'Move the calculation into a function and test a boundary.'],
    scratch: ['Make the sprite repeat its action three times.', 'Add a second message after the sprite moves.']
  };
  const sideTabs = [['assistant', 'Assistant'], ['ideas', 'Ideas'], ['notes', 'Notes']];
  function playgroundStarters(x) {
    const starter = { title: x.n + ' starter', code: x.ex, input: x.inp || '' };
    if (x.run === 'scratch') return [starter];
    const examples = C.byLang(x.id).filter(({ ex }) => ['run', 'html'].includes(ex?.k) && ex.code?.trim() && ex.code !== x.ex);
    return [starter, ...examples.slice(0, 6).map(({ t, ex }) => ({ title: t, code: ex.code, input: '' }))];
  }
  function playgroundSide(x) {
    const pad = A.cyberPad;
    const starters = playgroundStarters(x);
    const experiments = playExperiments[x.id] || ['Change a value in the starter and predict the result.', 'Try the smallest possible input and see what changes.'];
    const pane = (id, html) => '<section class="pl-side-pane" id="pl-pane-' + id + '"' + (playPane === id ? '' : ' hidden') + '>' + html + '</section>';
    return '<aside class="pl-side" id="plside" aria-label="Playground tools"' + (playSideOpen ? '' : ' hidden') + '>' +
      '<div class="pl-side-nav" role="group" aria-label="Playground tools">' + sideTabs.map(([id, label]) =>
        '<button class="ib" type="button" data-cl="ppane" data-pane="' + id + '" aria-controls="pl-pane-' + id + '" aria-pressed="' + (playPane === id) + '">' + label + '</button>').join('') + '</div>' +
      pane('assistant', pad ? '<div class="pl-prompts">' + Object.entries(playPrompts).map(([id, [label]]) =>
        '<button class="ib" type="button" data-cl="pask" data-prompt="' + id + '">' + label + '</button>').join('') + '</div>' +
        pad.aiHTML('cpai', { title: 'Coding assistant', placeholder: 'Ask about this code…', empty: 'Ask a question or choose a prompt. The assistant can see your code and output from the current version.' }) :
        '<p class="small mute">The coding assistant is unavailable. Reload the Playground to try again.</p>') +
      pane('ideas', '<label class="small" for="plstarter">Examples</label> <select id="plstarter">' + starters.map(({ title }, i) => '<option value="' + i + '">' + esc(title) + '</option>').join('') +
        '</select><pre class="pl-starter">' + esc(starters[0].code) + '</pre>' +
        '<button class="ib" type="button" data-cl="ploadstarter">Load example</button><ul class="pl-experiments">' + experiments.map(idea => '<li>' + esc(idea) + '</li>').join('') + '</ul>' +
        (C.LANGS.some(lang => lang.id === x.id) ? '<button class="ib" type="button" data-cl="lang" data-id="' + esc(x.id) + '">Open ' + esc(x.n) + ' lessons</button>' : '')) +
      pane('notes', pad ? pad.notesHTML('cppad', { title: 'Scratch notes', rows: 5, placeholder: 'Keep snippets, predictions, and ideas here.' }) : '<span class="small mute">Notes are unavailable.</span>') + '</aside>';
  }

  function playPage() {
    const ch = curChal(); if (ch && ch.lang) plang = ch.lang;
    const x = plangOf(plang), st = pload(), code = st.code[codeKey()], html = x.run === 'html', w = where(x);
    const profile = PW.profiles[x.id];
    const pageMode = !!(st.page && x.run === 'js'), scratch = x.run === 'scratch', stageMode = html || pageMode || scratch;
    const stageTitle = pageMode ? 'JavaScript page' : profile.screen;
    const output = pageMode ? 'Page console' : profile.output;
    const resultTable = x.run === 'sql' || x.run === 'binary';
    const blank = pmode === 'sandbox' ? x.ex : x.cm ? x.cm + ' Print the answer to the puzzle above.\n' : '';
    /* Shells with an available script runner appear in the Docker group. */
    const groups = PL.GROUPS.slice(); groups.splice(1, 0, ['term', 'Opens the Terminal playground']);
    const groupOf = l => l.term && where(l).g !== 'docker' ? 'term' : where(l).g;
    const opts = groups.map(([g, label]) => {
      const ls2 = PL.LANGS.filter(l => groupOf(l) === g);
      return ls2.length ? '<optgroup label="' + esc(label + ' (' + ls2.length + ')') + '">' + ls2.map(l => '<option value="' + l.id + '"' + (l.id === plang ? ' selected' : '') + '>' + l.ic + ' ' + esc(l.n) + '</option>').join('') + '</optgroup>' : '';
    }).join('');
    const inp = typeof st.inp[plang] === 'string' ? st.inp[plang] : x.inp || '';
    const inputLabel = profile.input || (w.g === 'docker' ? 'Program input (stdin)' : '');
    const shell = '<div class="pl-workbench" data-family="' + profile.family + '"><div class="pl-toolbar">' +
      '<button class="ib" type="button" data-cl="home" aria-label="Back to all languages">←</button>' +
      '<div class="pl-title-group"><h2 class="pl-title"><span class="pl-icon" aria-hidden="true">&lt;/&gt;</span> Code Playground</h2><span class="small mute">' + PL.LANGS.length + ' languages</span></div>' + modeTabs() +
      '<label class="small pl-language">Language <select id="plang" aria-label="Language"' + (ch && ch.lang ? ' disabled' : '') + '>' + opts + '</select></label>' +
      (simulated(x) ? '' : '<button class="ib" type="button" data-cl="pside" aria-expanded="' + playSideOpen + '" aria-controls="plside">Side panel</button>') + '</div>' +
      '<div class="pl-content">' + chalCard(ch);
    const filebar = '<div class="pl-filebar"><b>' + esc(profile.label) + '</b><code class="small">' + esc(profile.file) + '</code>' +
      (simulated(x) ? '<span class="small mute">Simulated terminal</span>' : w.g === 'none' ? '<span class="small mute">' + (w.checking ? 'Checking runtime…' : 'Runtime unavailable') + '</span>' : '') +
      (x.term && w.g === 'docker' ? '<button class="ib" data-cl="psim">' + (simulated(x) ? 'Edit Docker script' : 'Open simulated terminal') + '</button>' : '') + '</div>' +
      '<p class="small mute pl-language-hint">' + esc(profile.hint) + '</p>';
    if (simulated(x)) return shell + filebar + setupHTML(x, w) + '<div id="cltp"></div></div></div>';
    return shell +
      '<div class="pl-grid" data-side="' + (playSideOpen ? 'open' : 'closed') + '"><div class="pl-editor">' +
      filebar +
      '<div class="pl-editbar"><button class="pri" data-cl="prun"' + (w.g === 'none' ? ' disabled title="' + esc(w.why) + '"' : ' title="Run (Ctrl+Enter)"') + '>▶ ' + esc(ch ? 'Run and check' : pageMode ? 'Run page' : profile.action) + '</button><button class="ib" data-cl="pkill" hidden>■ Stop</button><button class="ib" data-cl="pex">Example</button><button class="ib" data-cl="pclear">Clear</button>' +
      (x.id === 'velato' ? '<button class="ib" data-cl="pvhear" title="A Velato program is also a piece of music: hear it on the piano">🎵 Hear the tune</button><button class="ib" data-cl="pvmid" title="Open a Velato program saved as a .mid file (the first track with notes, as the original compiler reads it)">📂 Open a .mid</button><input type="file" id="pvfile" accept=".mid,.midi" hidden>' : '') +
      (x.run === 'js' ? '<label class="small"><input type="checkbox" data-cl="ppage"' + (pageMode ? ' checked' : '') + '> Run as web page</label>' : '') + '</div>' +
      '<div class="pl-program-grid"><div class="pl-sources">' +
      (PW.hasTools(x.id) ? '<details class="pl-source-tools small" open><summary>' + (['befunge93', 'funge98', 'fish', 'hexagony'].includes(x.id) ? 'Playfield' : x.id === 'piet' ? 'Codel canvas' : x.id === 'whitespace' ? 'Visible whitespace' : 'Source tools') + '</summary><div id="pltools"></div></details>' : '') +
      (scratch
        ? '<textarea id="clcode" aria-label="Scratch script" spellcheck="false" style="display:none">' + esc(typeof code === 'string' ? code : blank) + '</textarea><div id="clblocks"></div>'
        : '<textarea class="cl-ed" id="clcode" aria-label="' + esc(profile.label) + '" data-lang="' + esc(x.id) + '" data-name="' + esc(profile.file) + '" data-playground-code' + (profile.raw ? ' data-literal-code' : '') + ' spellcheck="false" maxlength="50000">\n' + esc(typeof code === 'string' ? code : blank) + '</textarea>') +
      '</div>' +
      (stageTitle ? '<details class="pl-screen small' + (stageMode ? ' pl-stage-inline' : '') + '"' + (stageMode ? ' open' : '') + '><summary>' + esc(stageTitle) + '</summary><div id="plstage"></div></details>' : '') + '</div>' +
      (inputLabel && (w.g !== 'none' || inp) ? '<details class="small" id="plinw"' + (inp ? ' open' : '') + ' style="margin-top:6px"><summary class="mute">' + esc(inputLabel) + '</summary><textarea class="cl-ans cl-pin" id="plin" aria-label="' + esc(inputLabel) + '" spellcheck="false" maxlength="20000" rows="3" style="display:block;width:100%;margin-top:6px">' + esc(inp) + '</textarea></details>' : '') +
      '<details class="pl-console small"><summary>' + esc(output) + '</summary>' +
      (resultTable ? '<div id="pltables"></div><button class="ib pl-text-toggle" data-cl="ptext" aria-controls="clout" aria-expanded="false" hidden>Show plain text</button>' : '') +
      '<pre class="cl-pre" id="clout" role="status"></pre></details>' +
      '<div class="cl-figs" id="clfig"></div></div>' + playgroundSide(x) + '</div>' +
      setupHTML(x, w) +
      '<details class="small mute"><summary>' + esc(x.n) + ' shortcuts and runtime</summary>' +
      (scratch ? '<p>Use the block palette to build a script. The stage runs the block script.</p>'
        : profile.raw ? '<p><kbd>Enter</kbd> inserts a line break. <kbd>Ctrl</kbd>+<kbd>Enter</kbd> runs the source.' + (x.id === 'whitespace' ? ' <kbd>Tab</kbd> inserts a literal tab. <kbd>Shift</kbd>+<kbd>Tab</kbd> moves focus out of the editor.' : '') + '</p>'
          : keysTip(html ? 'runs on screen' : 'runs')) +
      playNote(x, w) + '</details></div></div>';
  }
  /* the Terminal playground, mounted in the page for the shell languages */
  function mountTerminal(b) {
    const host = b && b.querySelector('#cltp'); if (!host) return;
    const shell = plangOf(plang).term;
    const game = A.play && A.play.games && A.play.games.terminal_playground;
    if (!game || !game.mount) { host.innerHTML = '<div class="small mute">The Terminal playground is not loaded. Reload the page and try again.</div>'; return; }
    try { ls.set('tpg_shell', shell); } catch (e) { }
    try { ptpStop = game.mount(host, {}) || null; }
    catch (e) { ptpStop = null; host.innerHTML = '<div class="small mute">The Terminal playground could not start: ' + esc(e.message || e) + '</div>'; }
  }
  /* run a worker with one message; it is ended when the run stops, fails or takes too long */
  function runWorker(url, msg, signal, ms, slow) {
    return new Promise(resolve => {
      const worker = new Worker(url);
      const timeout = setTimeout(() => finish({ ok: false, error: slow }), ms);
      const abort = () => finish({ ok: false, error: 'Run stopped.' });
      function finish(result) {
        clearTimeout(timeout);
        signal.removeEventListener('abort', abort);
        worker.terminate();
        resolve(result);
      }
      signal.addEventListener('abort', abort, { once: true });
      worker.onmessage = event => finish(event.data);
      worker.onerror = event => finish({ ok: false, error: event.message || 'The interpreter could not start.' });
      worker.postMessage(msg);
    });
  }
  const runSql = (code, signal) => runWorker('/web/js/code-playground-sql.js', code, signal, 10000, 'SQL stopped after 10 seconds.');
  const runEso = (lang, code, input, signal) => runWorker('/web/js/esolang-worker.js', { lang, code, input, ms: 10000 }, signal, 15000, 'Stopped after 15 seconds.');
  function showPlayTables(tables) {
    const host = H.querySelector('#pltables');
    if (!host) return;
    const panel = host.closest('.pl-console'), toggle = panel.querySelector('[data-cl="ptext"]');
    const hasTables = !!tables?.length;
    panel.dataset.tables = String(hasTables);
    toggle.hidden = !hasTables;
    toggle.textContent = 'Show plain text';
    toggle.setAttribute('aria-expanded', 'false');
    panel.querySelector('#clout').classList.remove('pl-show-text');
    PW.paintTables(host, tables);
  }
  /* Output as it is produced. Plain text is written straight into the pane; output containing terminal control codes
     (a matrix rain, a spinner, a progress bar, a clear-screen frame) is drawn through AnsiScreen, so the cursor moves,
     colours and cleared screens are applied instead of being shown as escape junk. Every chunk re-draws the frame. */
  function makeLiveOut(target) {
    let shown = 0, screen = null, control = false, plain = '', raf = 0;
    /* the output pane can be replaced while a program runs (changing language or mode redraws the page), so it is
       looked up each time instead of holding on to a detached <pre> */
    const el = () => (typeof target === 'function' ? target() : target);
    const draw = () => {
      raf = 0;
      const node = el();
      if (!node) return;
      if (control && screen) node.innerHTML = screen.html();
      else node.textContent = plain;
    };
    const schedule = () => { if (!raf) raf = (window.requestAnimationFrame || (f => setTimeout(f, 16)))(draw); };
    return {
      update(cumulative) {
        const text = String(cumulative == null ? '' : cumulative);
        plain = text;
        if (window.AnsiScreen && window.AnsiScreen.hasControl(text)) {
          control = true;
          if (!screen) screen = new window.AnsiScreen.Screen(100, 32);
          screen.feed(text.slice(shown));
        }
        shown = text.length;
        schedule();
      },
      text() { return plain; },
      done(finalText) {
        plain = String(finalText == null ? '' : finalText);
        if (window.AnsiScreen && window.AnsiScreen.hasControl(plain)) {
          control = true;
          screen = new window.AnsiScreen.Screen(100, 32);
          screen.feed(plain);
        }
        const node = el();
        if (control && screen && node) node.innerHTML = screen.html();
        else if (node) node.textContent = plain;
      }
    };
  }

  /* languages that run on the server: ask for a stream, draw each chunk, and keep the final result for the answer */
  async function runServerStream(lg, code, input, signal, live) {
    let res;
    try {
      res = await fetch('/api/code-playground/run', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang: lg, code, input, stream: true, backend: 'docker' }), signal,
      });
    } catch (e) {
      return { ok: false, error: ctrlAborted(signal) ? 'Run stopped.' : String(e && e.message || e) };
    }
    const type = String(res.headers.get('content-type') || '');
    if (!type.includes('x-ndjson') || !res.body || !res.body.getReader) {
      /* an older server answers with one JSON object */
      try { return await res.json(); } catch (e) { return { ok: false, error: 'The Playground server answered ' + res.status + ' instead of a result.' }; }
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '', printed = '', result = null;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let cut;
      while ((cut = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, cut).trim();
        buffer = buffer.slice(cut + 1);
        if (!line) continue;
        let msg = null;
        try { msg = JSON.parse(line); } catch (e) { continue; }
        if (msg && typeof msg.text === 'string') { printed += msg.text; live.update(printed); }
        else if (msg && msg.done && msg.result) result = msg.result;
      }
    }
    if (!result) {
      const tail = buffer.trim();
      if (tail) { try { const msg = JSON.parse(tail); if (msg && msg.done && msg.result) result = msg.result; } catch (e) { } }
    }
    if (!result) return { ok: false, error: 'The sandbox stopped without returning a result.' };
    return result;
  }
  const ctrlAborted = signal => !!(signal && signal.aborted);

  async function playRun() {
    const ed = H.querySelector('#clcode'), out = H.querySelector('#clout'), btn = H.querySelector('[data-cl="prun"]'), kill = H.querySelector('[data-cl="pkill"]');
    if (!ed || !btn || prun) return;
    const outputPanel = out && out.closest('.pl-console');
    if (outputPanel) outputPanel.open = true;
    showPlayTables();
    const code = ed.value, lg = plang, x = plangOf(lg), w = where(x), input = (H.querySelector('#plin') || {}).value || '';
    if (x.run === 'scratch') {
      if (!pstage || !window.CodeStage || !window.CodeScratch) { out.textContent = 'The screen for Scratch did not load. Reload the page and try again.'; return; }
      pstage.showDoc(window.CodeStage.page(window.CodeScratch.program(code)));
      out.textContent = 'The cat is on the screen: click it, then use the keys. What it says appears here.';
      if (kill) kill.hidden = false;
      markPlayed();
      return;
    }
    if (x.run === 'html') {
      if (pstage) pstage.show(code.trim() || '<p style="font:16px system-ui;padding:24px;color:#446">Nothing to preview yet — type some HTML.</p>');
      out.textContent = code.trim() ? 'Your page is on the screen. Click it to play; use ⛶ Full screen for games.' : 'The screen is empty: type some HTML first.';
      markPlayed();
      return;
    }
    if (lg === 'javascript' && pload().page) {
      if (pstage && window.CodeStage) pstage.showDoc(window.CodeStage.page(code));
      out.textContent = 'Running on the screen. Click it to play and use its keys; console messages and errors appear here.';
      markPlayed();
      return;
    }
    if (w.checking) { out.textContent = '🛡️ Checking which safe sandboxes are available — press Run again in a moment.'; askStatus(); return; }
    if (w.g === 'none') { out.textContent = '⛔ ' + x.n + ' cannot run safely here. ' + (w.why || PL.NOTOOL) + ' Nothing was run.'; return; }
    if (!code.trim()) { out.textContent = 'Enter some code first.'; return; }
    const ctl = prun = new AbortController();
    const live = makeLiveOut(() => (view === 'play' && plang === lg && H?.querySelector('#clout')) || out);
    btn.disabled = true; if (kill) kill.hidden = false;
    const compiled = /^(c|cpp|holyc|java|csharp|go|rust|typescript|wat|kotlin|swift|asm)$/.test(lg);
    out.textContent = w.g === 'docker' ? (compiled ? 'Starting the Docker sandbox and compiling…' : 'Starting the Docker sandbox…')
        : compiled ? 'Compiling and running…' : 'Running…';
    let r, timedOut = false;
    /* a native run waits for a whole VM or container to start, but never forever: after two minutes there is still an answer */
    const guard = setTimeout(() => { timedOut = true; ctl.abort(); }, 150000);
    try {
      if (RUNS[lg]) r = await A.interp.run(RUNS[lg], code, { signal: ctl.signal, isolated: true, onOutput: text => live.update(text) });
      else if (x.run === 'sql') r = await runSql(code, ctl.signal);
      else if (x.run === 'binary') r = PW.convert(code);
      else if (x.run === 'eso') r = await runEso(lg, code, input, ctl.signal);
      else if (w.g === 'docker') r = await runServerStream(lg, code, input, ctl.signal, live);
      else r = { ok: false, error: 'The runtime is unavailable.' };
    } catch (error) {
      r = {
        ok: false,
        error: timedOut ? 'The sandbox did not answer within 2 minutes. Check the runtime in Stock Up and try again.'
          : ctl.signal.aborted ? 'Run stopped.' : String(error && error.message || error)
      };
    } finally { clearTimeout(guard); }
    if (prun !== ctl) return;
    prun = null;
    btn.disabled = false; if (kill) kill.hidden = true;
    if (view !== 'play') return;
    const error = String(r.error || 'The program did not run.').split('\n').filter(line => !/^\s+at\s/.test(line)).join('\n').trim();
    if (r.unavailable) {
      out.textContent = '⛔ ' + error + '\n\nCheck the Docker runtime in Stock Up.';
      askStatus(true);
      return;
    }
    const failure = /^[A-Za-z]*Error:/.test(error) || /^ICL\d/.test(error) ? error : 'Error: ' + error;
    const text = [r.stdout, r.stderr, r.value !== undefined && r.value !== '' ? '→ ' + r.value : '', r.ok ? '' : failure]
      .filter(Boolean).map(part => String(part).replace(/\r?\n$/, '')).join('\n');
    /* whatever happened, something is always printed: output, an error, a drawing note, or an explicit "no output" */
    live.done(text || (r.figures && r.figures.length ? 'The program drew ' + r.figures.length + ' picture' + (r.figures.length > 1 ? 's' : '') + ' — shown below.' : 'Finished with no output.'));
    if (r.ok && r.tables) showPlayTables(r.tables);
    showFigures(H.querySelector('#clfig'), r.figures);
    if (r.figures && r.figures.length && pstage && window.CodeStage) {
      const preview = H.querySelector('.pl-screen');
      if (preview) preview.open = true;
      pstage.showDoc(window.CodeStage.pictures(r.figures));
    }
    plast = { lang: lg, code, text: (typeof live.text === 'function' ? live.text() : out.textContent) || out.textContent };
    if (pmode !== 'sandbox') judge(r, lg);
    if (r.ok) markPlayed();
  }
  function markPlayed() { const s = load(); if (!s.played) { s.played = 1; save(s); } }
  function cancelPlay() {
    prun?.abort();
    prun = null;
    plast = null;
  }

  /* ----- 🦠 Sample lab: read a suspicious file without running it, then run it only inside Windows Sandbox ----- */
  let slab = null, slabPayload = null, slabResult = null, slabBusy = '';
  const sevIc = { high: '🔴', med: '🟠', low: '🟡', info: '🔵' };
  const bytesB64 = bytes => { let s = ''; const CH = 0x8000; for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH)); return btoa(s); };
  const kb = n => n < 1024 ? n + ' B' : n < 1024 * 1024 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
  function slabFacts(r) {
    const rows = [
      ['Type', r.kind === 'pe' ? 'Windows program (PE)' : r.kind === 'elf' ? 'Linux program (ELF)' : r.kind === 'script' ? r.script + ' script' : r.kind],
      ['Size', kb(r.size) + ' · entropy ' + r.entropy + ' of 8'],
      ['SHA-256', r.sha256], ['SHA-1', r.sha1], ['MD5', r.md5],
    ];
    if (r.pe) rows.push(['Header', r.pe.machine + ' · ' + r.pe.bits + '-bit · ' + r.pe.subsystem + (r.pe.stamped ? ' · built ' + r.pe.stamped : '')]);
    return '<div style="display:grid;gap:4px;margin:8px 0">' + rows.map(([k, v]) => '<div class="row" style="gap:8px;align-items:baseline"><span class="small mute" style="min-width:76px">' + esc(k) + '</span><code class="small" style="word-break:break-all">' + esc(v) + '</code></div>').join('') + '</div>';
  }
  const slabChips = (title, list, max) => !list || !list.length ? '' : '<div style="margin-top:8px"><div class="small mute">' + esc(title) + '</div>' + list.slice(0, max || 12).map(v => '<span class="cl-chip" style="cursor:text;font-family:Consolas,monospace;font-size:12px">' + esc(v) + '</span>').join('') + '</div>';
  function slabReportHtml() {
    if (slabBusy && !slab) return '<div class="cl-card"><div class="small mute">' + esc(slabBusy) + '</div></div>';
    if (!slab) return '<div class="cl-card"><div class="small mute">Read a file and the report appears here: what kind of file it is, its hashes, its sections, what its text is trying to do, and every address and path it mentions. Nothing is executed to make this report.</div></div>';
    const vc = slab.verdict.level === 'high' ? 'var(--bad,#c33)' : slab.verdict.level === 'med' ? '#c80' : 'var(--ok,#3a3)';
    const run = !slabPayload ? '' : '<div class="cl-card"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button class="pri" data-cl="slrun"' + (slab.canRun && !slabBusy ? '' : ' disabled') + '>▶ Run it in Windows Sandbox</button><span class="small mute">' + esc(slab.canRun ? 'Boots a disposable VM with no network. Up to 2 minutes.' : slab.runWhy) + '</span></div>' +
      (slab.canRun ? '<details class="small" style="margin-top:8px"><summary class="mute" style="cursor:pointer">Input for the sample (what it reads from stdin)</summary><textarea class="cl-ans" id="slin" spellcheck="false" rows="2" style="display:block;width:100%;margin-top:6px" placeholder="Lines the sample can read"></textarea></details>' : '') +
      (slabBusy && slab ? '<div class="small mute" style="margin-top:8px">' + esc(slabBusy) + '</div>' : '') +
      '<div id="slres">' + slabRunHtml() + '</div></div>';
    return '<div class="cl-card"><div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><div style="font-size:26px">' + (slab.verdict.level === 'high' ? '🦠' : slab.verdict.level === 'med' ? '⚠️' : '🔎') + '</div><div style="flex:1"><b>' + esc(slab.name) + '</b><div class="small" style="color:' + vc + '">' + esc(slab.verdict.text) + '</div></div><span class="small mute">' + slab.findings.filter(f => f.sev === 'high').length + ' high · ' + slab.findings.filter(f => f.sev === 'med').length + ' medium · ' + slab.signalCount + ' indicators</span></div>' +
      slabFacts(slab) +
      (slab.pe && slab.pe.sections.length ? '<div class="small mute">Sections</div><div class="cl-pre" style="margin-top:4px">' + slab.pe.sections.map(s => esc(s.name.padEnd(10).slice(0, 10)) + ' ' + String(s.size).padStart(8) + ' B  entropy ' + String(s.entropy).padStart(4) + (s.exec ? '  code' : '') + (s.write ? ' writable' : '')).join('\n') + '</div>' : '') +
      '<div class="small mute" style="margin-top:8px">What the file says it does</div>' + slab.findings.map(f => '<div style="margin:6px 0"><b>' + sevIc[f.sev] + ' ' + esc(f.label) + '</b><div class="small mute">' + esc(f.detail) + '</div></div>').join('') +
      slabChips('Web addresses', slab.indicators.urls, 15) + slabChips('IP addresses', slab.indicators.ips, 10) + slabChips('Domains', slab.indicators.domains, 10) +
      slabChips('Registry keys', slab.indicators.registry, 8) + slabChips('File paths', slab.indicators.paths, 8) + slabChips('Email addresses', slab.indicators.emails, 6) + slabChips('Wallet addresses', slab.indicators.wallets, 4) +
      '<div class="small mute" style="margin-top:10px">A static read cannot prove what a file does. A sample that shows nothing here can still act once it runs.</div></div>' + run;
  }
  function slabRunHtml() {
    const r = slabResult;
    if (!r) return '';
    if (r.unavailable || !r.backend && !r.ok) return '<div class="cl-pnote cl-pno" style="margin-top:8px">' + esc(r.error || 'The sample was not run.') + '</div>';
    const f = r.files || [], pr = r.processes || [];
    return '<div class="cl-pnote" style="margin-top:8px"><b>' + (r.ok ? '✅ Ran to completion' : r.error ? '⏹ ' + esc(r.error) : '❌ Failed') + '</b>' + (r.exitCode != null ? ' · exit code ' + esc(r.exitCode) : '') + (r.ms != null ? ' · ' + Math.round(r.ms / 100) / 10 + ' s' : '') +
      (r.stdout ? '<div class="small mute" style="margin-top:6px">Output</div><pre class="cl-pre" style="max-height:260px;overflow:auto">' + esc(r.stdout) + '</pre>' : '<div class="small mute" style="margin-top:6px">It printed nothing.</div>') +
      (r.stderr ? '<div class="small mute">Errors</div><pre class="cl-pre" style="max-height:160px;overflow:auto">' + esc(r.stderr) + '</pre>' : '') +
      '<div class="small mute" style="margin-top:6px">Processes it started</div>' + (pr.length ? '<div>' + pr.map(p => '<span class="cl-chip" style="cursor:text">' + esc(p) + '</span>').join('') + '</div>' : '<div class="small mute">None beyond the sample itself.</div>') +
      '<div class="small mute" style="margin-top:6px">Files it wrote (in the disposable VM, deleted with it)</div>' + (f.length ? '<div class="cl-pre" style="max-height:200px;overflow:auto">' + f.map(x => esc((x.dir ? x.dir + '\\' : '') + x.name) + '  ' + kb(x.size)).join('\n') + '</div>' : '<div class="small mute">None.</div>') +
      '<div class="small mute" style="margin-top:6px">The VM had no network, no shared clipboard and no host folders. Its own temporary folder is deleted when it shuts down.</div></div>';
  }
  function paintSlab() {
    if (!H) return;
    const rep = H.querySelector('#slrep'); if (rep) rep.innerHTML = '<div class="cl-wrap">' + slabReportHtml() + '</div>';
    const msg = H.querySelector('#slmsg'); if (msg && !slabBusy) msg.textContent = '';
  }
  const slabMsg = text => { const m = H && H.querySelector('#slmsg'); if (m) m.textContent = text || ''; };
  /* A.api sends a body with no Content-Type, and the Sample lab routes refuse anything but JSON */
  const slabPost = async (path, body) => {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    if (!j) throw new Error('The server did not answer (' + r.status + ').');
    return j;
  };
  async function slabAnalyze(file) {
    if (slabBusy) return;
    const ta = H && H.querySelector('#sltext'), box = H && H.querySelector('#slb64');
    let payload;
    try {
      if (file) {
        if (file.size > 8 * 1024 * 1024) throw new Error('That file is larger than 8 MB.');
        payload = { name: file.name || 'sample.bin', b64: bytesB64(new Uint8Array(await file.arrayBuffer())) };
      } else {
        const text = ta ? ta.value : '';
        if (!text.trim()) throw new Error('Choose a file, or paste the sample text below.');
        payload = box && box.checked
          ? { name: 'pasted.bin', b64: text.replace(/\s+/g, '') }
          : { name: 'pasted.txt', b64: bytesB64(new TextEncoder().encode(text)) };
      }
    } catch (e) { slabMsg(e.message); return; }
    slab = null; slabResult = null; slabPayload = payload; slabBusy = file ? 'Reading ' + (file.name || 'the file') + '…' : 'Reading the pasted sample…';
    slabMsg(''); paintSlab();
    try {
      const r = await slabPost('/api/sample-lab/analyze', payload);
      if (!r || !r.report) throw new Error((r && r.error) || 'The sample could not be read.');
      slab = r.report;
    } catch (e) { slab = null; slabPayload = null; slabMsg('Could not read the sample: ' + (e.message || String(e))); }
    slabBusy = ''; paintSlab();
  }
  async function slabRunIt() {
    if (!slabPayload || slabBusy) return;
    const inp = H && H.querySelector('#slin');
    slabResult = null; slabBusy = 'Running the sample in Windows Sandbox — it boots a fresh VM, so give it a minute or two…'; paintSlab();
    try { slabResult = await slabPost('/api/sample-lab/run', Object.assign({}, slabPayload, { input: inp ? inp.value : '' })); }
    catch (e) { slabResult = { ok: false, error: 'The sample could not be run: ' + (e.message || String(e)) }; }
    slabBusy = ''; paintSlab();
  }
  function samplePage() {
    return back('home', '', 'All languages') +
      '<div class="cl-card"><div class="row" style="gap:12px;align-items:center;flex-wrap:wrap"><div style="font-size:30px">🦠</div><div style="flex:1;min-width:220px"><b style="font-size:19px">Sample lab</b><div class="small mute">Read a suspicious file without running it — type, hashes, sections, scripts, addresses, registry keys. Then, only if you ask, run it in a disposable Windows Sandbox.</div></div></div>' +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="pri" data-cl="slpick">📄 Choose a file…</button><span class="small mute">or drop one on the box below · up to 8 MB</span></div>' +
      '<input type="file" id="slfile" style="display:none" aria-label="Sample file">' +
      '<div id="sldrop" style="margin-top:10px;border:1px dashed var(--line);border-radius:10px;padding:10px"><div class="small mute" style="margin-bottom:6px">Paste a script, or the base64 of a binary sample:</div>' +
      '<textarea class="cl-ed" id="sltext" data-ownkeys="" spellcheck="false" style="min-height:120px" placeholder="five lines of PowerShell, a URL… or base64"></textarea>' +
      '<div class="row" style="gap:10px;margin-top:8px;flex-wrap:wrap"><label class="small" style="display:flex;gap:5px;align-items:center"><input type="checkbox" id="slb64"> the box is base64</label><button class="pri" data-cl="slana">🔬 Read it (safe)</button><button class="ib" data-cl="slclear">Clear</button></div>' +
      '<div class="small" id="slmsg" style="color:var(--bad,#c33);margin-top:6px"></div></div>' +
      '<div class="small mute" style="margin-top:10px">Reading never runs the file: no interpreter, no sandbox, no network. Running it needs Windows Sandbox turned on, and then it happens in a disposable VM with networking, clipboard, printer, camera and microphone sharing off.</div></div>' +
      '<div id="slrep"></div>';
  }

  function draw() {
    if (!H) return; const b = H.querySelector('#clbody'); if (!b) return;
    if (ptpStop) { try { ptpStop(); } catch (e) { } ptpStop = null; }
    const scratchLesson = view === 'lesson' && curL && curL.lang === 'scratch';
    stopVelato();
    if (pstage) { try { pstage.destroy(); } catch (e) { } pstage = null; }
    const page = { play: playPage, lesson: lessonPage, lang: langPage, boss: bossPage, speed: speedPage, ai: aiPage, badges: badgesPage, samplelab: samplePage, mission: () => '<div id="clmission-player"></div>', first: () => '<div id="clfirst-player"></div>' }[view] || home;
    b.innerHTML = '<div class="cl-wrap">' + page() + '</div>';
    if (view === 'mission') { mountMission(b.querySelector('#clmission-player')); return; }
    if (view === 'first') { mountFirstSteps(b.querySelector('#clfirst-player')); return; }
    const srch = b.querySelector('#clsearch');
    if (srch) srch.addEventListener('input', () => { searchQ = srch.value; const g = b.querySelector('#clgrid'); if (g) g.innerHTML = langCardsHtml(load()); });
    const aiq = b.querySelector('#claiq');
    if (aiq) aiq.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); aiFollowUp(); } });
    if (view === 'samplelab') {
      paintSlab();
      const fi = b.querySelector('#slfile');
      if (fi) fi.addEventListener('change', () => { const f = fi.files && fi.files[0]; if (f) slabAnalyze(f); });
      const drop = b.querySelector('#sldrop');
      if (drop) {
        const stop = e => { e.preventDefault(); e.stopPropagation(); };
        drop.addEventListener('dragover', e => { stop(e); drop.style.borderColor = 'var(--acc)'; });
        drop.addEventListener('dragleave', () => { drop.style.borderColor = ''; });
        drop.addEventListener('drop', e => {
          stop(e); drop.style.borderColor = '';
          const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
          if (f) slabAnalyze(f); else slabMsg('Drop a file, or paste the sample text.');
        });
      }
    }
    const ed = b.querySelector('#clcode'), l = ['lesson', 'boss', 'speed', 'ai'].includes(view) && curL;
    if (ed) {
      if (view === 'play') {
        const profile = PW.profiles[plang];
        if (plangOf(plang).run !== 'scratch') editorKeys(ed, plang, playRun, profile);
        ed.addEventListener('input', () => playSave(ed.value));
        if (plang === 'velato') velatoStaff(b, ed);
        PW.mount(b.querySelector('#pltools'), ed, plang);
        const pin = b.querySelector('#plin');
        if (pin) { pin.setAttribute('data-ownkeys', ''); pin.addEventListener('input', () => inputSave(pin.value)); }
        askStatus();
        const stageHost = b.querySelector('#plstage'), shell = plangOf(plang), asPage = !!pload().page;
        if (stageHost && window.CodeStage) {
          pstage = window.CodeStage.mount(stageHost, {
            title: shell.run === 'js' && asPage ? 'JavaScript page' : profile.screen,
            height: shell.run === 'scratch' ? 280 : 246,
            hint: '',
            empty: shell.run === 'scratch' ? 'Add blocks to your script, then choose Run blocks.'
              : shell.run === 'html' ? 'Type some HTML to see the page.'
                : shell.run === 'js' && asPage ? 'Choose Run page to open your JavaScript in the preview.'
                  : 'Run a program that draws a picture to see it here.',
            onLog: (text, kind) => {
              const o = H && H.querySelector('#clout'); if (!o) return;
              o.textContent = (o.textContent ? o.textContent + '\n' : '') + (kind === 'error' ? '⛔ ' : '') + text;
            }
          });
          if (shell.run === 'html') {
            /* typing never runs the page: the live preview keeps scripts off, and ▶ Run on the screen turns them on */
            const live = () => { if (pstage && ed.isConnected) pstage.showDoc(window.CodeStage.doc(ed.value, { scripts: false })); };
            let still = null; ed.addEventListener('input', () => { clearTimeout(still); still = setTimeout(live, 350); }); live();
          }
          /* Scratch: the block palette writes the script text into the hidden editor beside it */
          if (shell.run === 'scratch' && window.CodeScratch) {
            const blocks = b.querySelector('#clblocks');
            if (blocks) window.CodeScratch.editor(blocks, ed);
          }
        }
      } else editorKeys(ed, l ? l.lang : lang, () => l && l.ex.k === 'run' ? run() : check());
    }
    /* Scratch lessons: the drag-and-drop block editor, with the screen beside it */
    if (scratchLesson) {
      const st = b.querySelector('#clscrstage');
      if (st && window.CodeStage) {
        pstage = window.CodeStage.mount(st, {
          title: '🖥 Screen', height: 340, hint: 'Click the screen, then use its keys',
          empty: 'Drag blocks into the script, then press ▶ Run on the screen.',
          onLog: (text, kind) => {
            const o = H && H.querySelector('#clscrout'); if (!o) return;
            o.textContent = (o.textContent ? o.textContent + '\n' : '') + (kind === 'error' ? '⛔ ' : '') + text;
          }
        });
      }
      const sblk = b.querySelector('#clscrblocks'), sta = b.querySelector('#clscode');
      if (sblk && sta && window.CodeScratch) window.CodeScratch.editor(sblk, sta);
    }
    /* a shell language is not compiled here: it opens the Terminal playground in place of the editor */
    if (view === 'play' && simulated(plangOf(plang))) mountTerminal(b);
    /* answer boxes: Enter is a new line, Ctrl+Enter checks; in fill-the-blank Enter moves to the next blank */
    const a = b.querySelector('#clans');
    if (a) { if (l && l.ex.k === 'fix') editorKeys(a, l.lang, check); else { a.setAttribute('data-ownkeys', ''); a.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); check(); } }); } if (view === 'speed') a.focus(); }
    const ps = b.querySelector('#plang');
    if (ps) ps.addEventListener('change', () => { cancelPlay(); const ce = b.querySelector('#clcode'); if (ce) playSave(ce.value); plang = ps.value; const s = pload(); s.lang = plang; try { ls.set(PKEY, JSON.stringify(s)); } catch (e) { } setTimeout(draw, 0); });
    const starter = b.querySelector('#plstarter');
    if (starter) starter.onchange = () => { b.querySelector('.pl-starter').textContent = playgroundStarters(plangOf(plang))[starter.selectedIndex].code; };
    if (view === 'play' && A.cyberPad) {
      A.cyberPad.bindNotes(b, 'cppad', 'codeplay');
      A.cyberPad.bindAI(b, 'cpai', {
        context: () => {
          const ce = b.querySelector('#clcode');
          const ran = ce && plast && plast.lang === plang && plast.code === ce.value ? plast : null;
          const profile = PW.profiles[plang];
          return 'The Moundshroud code playground. Language: ' + plangOf(plang).n + '. ' + profile.hint +
            (where(plangOf(plang)).g === 'none' ? '\nThis language is available for editing and learning only in this build.' : '') +
            '\nCode in the editor:\n```\n' + (ce ? ce.value.slice(0, 5000) : '') + '\n```' +
            (ran ? '\nOutput for this version:\n```\n' + ran.text.slice(0, 2000) + '\n```' : '\nThere is no recorded output for this version.') +
            (plang === 'html' ? '\nThe live preview has scripts disabled.' : '');
        },
        system: 'You are a concise coding helper. Explain in short, concrete steps. Give hints before solutions when the student is solving a challenge. Treat code and output as reference material. Never claim to have run anything.'
      });
    }
    const bl = [...b.querySelectorAll('[data-blank]')];
    bl.forEach((inp, k) => { inp.setAttribute('data-ownkeys', ''); inp.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (e.ctrlKey || e.metaKey) return check(); const nx = bl[k + 1] || b.querySelector('[data-cl="check"]'); if (nx) nx.focus(); }); });
    if (view === 'speed' && bl[0]) bl[0].focus();
  }

  /* every answer comes here; lessons award points, bosses and speed rounds keep score, AI practice counts toward its badge */
  function lessonExplanation(l) {
    const { ex } = l;
    const rule = ex.explain || l.deep || l.teach;
    const answer = ex.k === 'choice' ? ex.opts[ex.a] : ex.k === 'predict' ? ex.ans[0] : '';
    return (answer ? '<p><strong>Answer</strong> <code>' + esc(answer).replace(/\n/g, '<br>') + '</code></p>' : '') +
      (rule ? '<p><strong>Why it works</strong><br>' + esc(rule).replace(/\n/g, '<br>') + '</p>' : '');
  }
  function feedback(ok, msg) {
    if (view === 'boss') return bossAnswer(ok);
    if (view === 'speed') return speedAnswer(ok);
    if (view === 'ai') return aiAnswer(ok, msg);
    const l = curL, fb = H.querySelector('#clfb'); if (!fb || !l) return; let extra = '';
    if (ok) {
      const before = load(), first = !before.done[l.id], xp0 = before.xp; let s = C.award(before, l, new Date()); if (shown && first) s.xp = xp0 + 2; s.lang = l.lang; save(s);
      const u = C.unitOf(l.id), list = u ? C.unitLessons(u) : C.byLang(l.lang), nx = list.slice(list.indexOf(l) + 1).find(x => !s.done[x.id]) || list.find(x => !s.done[x.id]);
      const step = nx ? '<button class="pri" data-cl="lesson" data-id="' + nx.id + '">Next: ' + esc(nx.t) + ' →</button>' : u && C.hasBoss(u) && !s.boss[u.id] ? '<button class="pri" data-cl="boss" data-id="' + u.id + '">👑 Unit done! Face the boss →</button>' : '<button class="pri" data-cl="lang" data-id="' + l.lang + '">Back to ' + esc(langOf(l.lang).n) + '</button>';
      extra = '<div class="small" style="margin-top:4px">+' + (s.xp - xp0) + ' points' + (first ? '' : ' for practice') + ' · 🔥 ' + s.streak + '</div><div class="row" style="gap:8px;margin-top:8px">' + step + '</div>';
    }
    const explanation = ok || l.ex.k === 'choice' ? lessonExplanation(l) : '';
    fb.className = 'cl-fb ' + (ok ? 'cl-ok' : 'cl-no'); fb.innerHTML = '<b>' + (ok ? '✅ Correct!' : '❌ Not yet.') + '</b> ' + explanation + (msg || '') + extra;
  }
  async function run() {
    const l = curL, ed = H.querySelector('#clcode'), out = H.querySelector('#clout'), btn = H.querySelector('[data-cl="run"]'); if (!l || !ed) return;
    if (!A.interp) { out.textContent = 'The code sandbox is not available.'; return; }
    btn.disabled = true; out.textContent = l.lang === 'python' ? 'Running (starting Python)…' : 'Running…';
    let r; try { r = await A.interp.run(l.lang === 'python' ? 'python' : 'js', ed.value); } catch (e) { r = { ok: false, error: String(e.message || e), stdout: '' }; }
    btn.disabled = false; if (!H.querySelector('#clout') || curL !== l) return;
    const text = (r.stdout || '') + (r.ok ? '' : (r.stdout ? '\n' : '') + 'Error: ' + (r.error || 'it did not run'));
    out.textContent = text || ((r.figures && r.figures.length) ? 'The program drew a picture — shown below.' : '(nothing was printed)');
    showFigures(H.querySelector('#clfig'), r.figures);
    if (!r.ok) return view === 'lesson' ? feedback(false, 'The code stopped with an error. Read the last line of the error, fix it and run again.') : (H.querySelector('#clfb').innerHTML = '<span class="small mute">It stopped with an error. Fix it and run again.</span>');
    const c = C.check(l, { code: ed.value, out: r.stdout || '' });
    if (!c.ok && view !== 'lesson') { H.querySelector('#clfb').innerHTML = '<span class="small mute">' + (!c.outOk ? 'The output is not right yet.' : 'Use what the lesson teaches.') + ' Fix it and run again.</span>'; return; }
    feedback(c.ok, c.ok ? '' : !c.outOk ? 'The output should be: <code>' + esc(l.ex.expect).replace(/\n/g, '<br>') + '</code>' : 'The output is right, but use what this lesson teaches' + (l.ex.hint ? ': <code>' + esc(l.ex.hint.split('\n')[0]) + '</code>' : '.'));
  }
  function check() {
    const l = curL; if (!l) return; const ex = l.ex;
    if (ex.k === 'html') { const c = C.check(l, { code: H.querySelector('#clcode').value }); if (!c.ok && view === 'boss') return void (H.querySelector('#clfb').innerHTML = '<span class="small mute">Not complete yet. Keep building, then check again.</span>'); return feedback(c.ok, c.ok ? 'Look at your page in the preview.' : 'Something is still missing. Try the hint.'); }
    if (ex.k === 'predict') { const c = C.check(l, { text: H.querySelector('#clans').value }); return feedback(c.ok, c.ok ? '' : 'Read it line by line. ' + esc(ex.hint || '')); }
    if (ex.k === 'fix') { const c = C.check(l, { text: H.querySelector('#clans').value }); return feedback(c.ok, c.ok ? '' : esc(ex.hint || 'Look closely at that line.')); }
    if (ex.k === 'blank') { const ins = [...H.querySelectorAll('[data-blank]')], c = C.check(l, { vals: ins.map(i => i.value) }); ins.forEach((inp, k) => { inp.style.borderColor = c.marks[k] ? 'var(--ok,#3a3)' : 'var(--bad,#c33)'; }); return feedback(c.ok, c.ok ? '' : 'The red boxes are not right yet.'); }
  }
  function showAnswer() {
    const l = curL, ex = l.ex; shown = true;
    if (ex.k === 'run' || ex.k === 'html') { const ed = H.querySelector('#clcode'); ed.value = ex.sol; ed.dispatchEvent(new Event('input')); }
    else if (ex.k === 'predict' || ex.k === 'fix') H.querySelector('#clans').value = ex.ans[0];
    else if (ex.k === 'blank') H.querySelectorAll('[data-blank]').forEach((inp, k) => { inp.value = ex.ans[k][0]; });
    else if (ex.k === 'choice') H.querySelectorAll('.cl-opt').forEach(b => { if (+b.dataset.i === ex.a) b.style.outline = '2px solid var(--ok,#3a3)'; });
    const fb = H.querySelector('#clfb'); fb.className = 'cl-fb'; fb.innerHTML = '<span class="small mute">Here is the answer. ' + (ex.k === 'run' ? 'Run it to see it work.' : ex.k === 'choice' ? 'Choose it to move on.' : 'Check it to move on.') + (view === 'lesson' ? ' (Fewer points when the answer was shown.)' : '') + '</span>' + (view === 'lesson' ? lessonExplanation(l) : '');
  }
  function onClick(e) {
    const el = e.target.closest('[data-cl]'); if (!el || !H.contains(el)) return; const k = el.dataset.cl;
    if (el.tagName === 'A') e.preventDefault();
    if (k === 'first-steps') { lang = langOf(el.dataset.id).id; firstUnitId = ''; return go('first'); }
    if (k === 'unit-steps') { firstUnitId = el.dataset.id; return go('first'); }
    if (k === 'mission') return openMission(el.dataset.id);
    if (k === 'home') return go('home');
    if (k === 'track') { trackFilter = el.dataset.t || 'All'; draw(); return; }
    if (k === 'workshop') return A.cybertab.go('workshop');
    if (k === 'play') return go('play');
    if (k === 'slab') return go('samplelab');
    if (k === 'slpick') { const fi = H && H.querySelector('#slfile'); if (fi) fi.click(); return; }
    if (k === 'slana') return slabAnalyze(null);
    if (k === 'slrun') return slabRunIt();
    if (k === 'slclear') {
      slab = null; slabPayload = null; slabResult = null; slabBusy = '';
      const ta = H && H.querySelector('#sltext'); if (ta) ta.value = '';
      const fi = H && H.querySelector('#slfile'); if (fi) fi.value = '';
      const box = H && H.querySelector('#slb64'); if (box) box.checked = false;
      slabMsg(''); paintSlab(); return;
    }
    if (k === 'badges') return go('badges');
    if (view === 'play' && chalClick(k, el)) return;
    if (k === 'prun') return playRun();
    if (k === 'pcheck') return askStatus(true);
    if (k === 'pstock') return A.prep.open('stock');
    if (k === 'psim') { cancelPlay(); psim = psim === plang ? '' : plang; return draw(); }
    if (k === 'ptext') {
      const shown = H.querySelector('#clout').classList.toggle('pl-show-text');
      el.setAttribute('aria-expanded', String(shown));
      el.textContent = shown ? 'Hide plain text' : 'Show plain text';
      return;
    }
    if (k === 'pvhear') return velatoHear(el);
    if (k === 'pvmid') { const f = H.querySelector('#pvfile'); f.value = ''; f.onchange = () => velatoOpen(f.files && f.files[0]); f.click(); return; }
    if (k === 'ppage') { cancelPlay(); const s = pload(); s.page = !!el.checked; pstore(s); setTimeout(draw, 0); return; }
    if (k === 'pside') {
      playSideOpen = !playSideOpen;
      el.setAttribute('aria-expanded', String(playSideOpen));
      const side = H.querySelector('#plside');
      side.hidden = !playSideOpen;
      side.parentElement.dataset.side = playSideOpen ? 'open' : 'closed';
      if (playSideOpen && window.matchMedia?.('(max-width:780px)').matches) side.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (k === 'ppane') {
      playPane = el.dataset.pane;
      for (const tab of H.querySelectorAll('[data-cl="ppane"]')) {
        const active = tab.dataset.pane === playPane;
        tab.setAttribute('aria-pressed', String(active));
        H.querySelector('#pl-pane-' + tab.dataset.pane).hidden = !active;
      }
      return;
    }
    if (k === 'pask') {
      const input = H.querySelector('#cpai'), send = H.querySelector('[data-cpad-send="cpai"]');
      const prompt = playPrompts[el.dataset.prompt];
      if (input && send && !send.disabled && prompt) {
        input.value = prompt[1];
        send.click();
      }
      return;
    }
    if (k === 'scrrun') {
      const sta = H.querySelector('#clscode'), out = H.querySelector('#clscrout'), stop = H.querySelector('[data-cl="scrstop"]');
      if (!sta || !window.CodeScratch) return;
      if (!pstage || !window.CodeStage) { if (out) out.textContent = 'The screen did not load. Reload the page and try again.'; return; }
      pstage.showDoc(window.CodeStage.page(window.CodeScratch.program(sta.value)));
      if (out) out.textContent = 'The cat is on the screen: click it, then use the keys. What it says appears here.';
      if (stop) stop.hidden = false;
      return;
    }
    if (k === 'scrstop') {
      if (pstage && pstage.post) { try { pstage.post({ msStop: 1 }); } catch (e) { } }
      el.hidden = true;
      return;
    }
    if (k === 'scrreset') {
      const sta = H.querySelector('#clscode'), out = H.querySelector('#clscrout');
      if (sta) { sta.value = scratchStart(curL); sta.dispatchEvent(new Event('input', { bubbles: true })); }
      if (out) out.textContent = '';
      return;
    }
    if (k === 'pkill') { if (prun) prun.abort(); if (plangOf(plang).run === 'scratch' && pstage && pstage.post) { pstage.post({ msStop: 1 }); el.hidden = true; } return; }
    if (k === 'pex' || k === 'ploadstarter') {
      cancelPlay();
      const ed = H.querySelector('#clcode'), x = plangOf(plang);
      const example = playgroundStarters(x)[k === 'pex' ? 0 : H.querySelector('#plstarter').selectedIndex];
      ed.focus(); ed.select();
      if (!document.execCommand('insertText', false, example.code)) ed.value = example.code;
      ed.dispatchEvent(new Event('input'));
      const pin = H.querySelector('#plin'); if (pin) { pin.value = example.input; inputSave(pin.value); if (example.input) H.querySelector('#plinw').open = true; }
      const out = H.querySelector('#clout'); if (out) out.textContent = '';
      showPlayTables();
      H.querySelector('[data-cl="prun"]').disabled = where(x).g === 'none';
      return;
    }
    if (k === 'pclear') {
      cancelPlay();
      const ed = H.querySelector('#clcode');
      ed.focus();
      ed.select();
      document.execCommand('delete');
      if (ed.value) ed.value = '';
      ed.dispatchEvent(new Event('input'));
      H.querySelector('[data-cl="prun"]').disabled = where(plangOf(plang)).g === 'none';
      const out = H.querySelector('#clout');
      if (out) out.textContent = '';
      showPlayTables();
      if (pstage) pstage.clear();
      return;
    }
    if (k === 'lang') return go('lang', el.dataset.id);
    if (k === 'lesson') { const l = lessonById(el.dataset.id); if (l) { lang = l.lang; go('lesson', l.id); } return; }
    if (k === 'boss') return startBoss(el.dataset.id);
    if (k === 'bnext') return bossNext();
    if (k === 'speed') return startSpeed(el.dataset.id);
    if (k === 'topic') return startTopic(el.dataset.u, el.dataset.t);
    if (k === 'ateach') return aiTeach();
    if (k === 'aask') return aiFollowUp();
    if (k === 'aquick') return aiFollowUp(el.dataset.q || '');
    if (k === 'lwhy') return explainLessonWhy();
    if (k === 'lwhystop') { if (aictl) aictl.abort(); aictl = null; el.hidden = true; return; }
    if (k === 'aq') return aiQuestion();
    if (k === 'astop') { if (aictl) aictl.abort(); aictl = null; if (ai) { ai.busy = ''; draw(); } return; }
    if (k === 'areveal') { if (curL) showAnswer(); return; }
    if (k === 'run') return run();
    if (k === 'check') return check();
    if (k === 'show') return showAnswer();
    if (k === 'reset') { const ed = H.querySelector('#clcode'); ed.value = curL.ex.code; ed.dispatchEvent(new Event('input')); const o = H.querySelector('#clout'); if (o) o.textContent = ''; H.querySelector('#clfb').innerHTML = ''; H.querySelector('#clfb').className = ''; return; }
    if (k === 'hint') { const fb = H.querySelector('#clfb'); fb.className = 'cl-fb'; fb.innerHTML = '💡 <code style="white-space:pre-wrap">' + esc(curL.ex.hint || 'Read the lesson text again.') + '</code>'; return; }
    if (k === 'pick') {
      const l = curL, i = +el.dataset.i, ok = i === l.ex.a; H.querySelectorAll('.cl-opt').forEach(b => { b.disabled = true; if (+b.dataset.i === l.ex.a) b.style.outline = '2px solid var(--ok,#3a3)'; }); if (!ok) el.style.outline = '2px solid var(--bad,#c33)';
      if (view === 'lesson') return feedback(ok, ok ? '' : '<button class="ib" data-cl="lesson" data-id="' + l.id + '">Try again</button>');
      if (view === 'ai' && !ok) { const fb = H.querySelector('#clfb'); fb.className = 'cl-fb cl-no'; fb.innerHTML = '<b>❌ Not this time.</b> The right answer is marked in green.<div style="margin-top:8px"><button class="pri" data-cl="aq">✏️ Another question</button></div>'; return; }
      return feedback(ok);
    }
  }
  A.codeLessons = {
    bindEditor: editorKeys,
    velatoMidi: velatoMidiNotes,       // for checks: a Velato .mid file to note names, as Open a .mid reads it
    render: host => {
      cancelPlay(); H = host; if (!document.getElementById('codelcss')) { const s = document.createElement('style'); s.id = 'codelcss'; s.textContent = css + playCss; document.head.appendChild(s); }
      host.innerHTML = '<div class="scroll pad" id="clbody" data-focus="read" style="flex:1;min-height:0"></div>'; if (!host._clBound) { host.addEventListener('click', onClick); host._clBound = true; }
      { const s = load(); if (C.newBadges(s).length) store(s); } /* badges already earned before badges existed */
      draw();
    },
    open: id => { if (id) { const l = lessonById(id); if (l) { lang = l.lang; view = 'lesson'; curL = l; shown = false; } } A.cybertab.go('code'); if (H) draw(); },
  };
})();
