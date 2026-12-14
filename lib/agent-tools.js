// Agent tab › Agent settings › Tools: one on/off switch for each tool the agent may use, kept in data\agent-tools.json.
// The everyday tools start on, so nothing changes for anyone who never opens the list. The security tools (Ghidra,
// erinyes, arsenal-ng, Pentest Copilot, ligolo-ng) and the app tools (lib/agent-apptools.js) start off: each one is
// switched on by the person, here.
// Moundshroud Code reads the switches before every step, so a change counts at once. Claude Code reads them when a
// session starts. jcode has no way to be told which tools to use, so the list says so instead of pretending.
const fs = require('fs'), path = require('path');

/* Moundshroud Code's own tools, in the order the list shows them */
const NATIVE = [
  { name: 'read_file', label: 'Read files', group: 'files' },
  { name: 'list_files', label: 'List a folder', group: 'files' },
  { name: 'find_files', label: 'Find files by name', group: 'files' },
  { name: 'search_files', label: 'Search inside files', group: 'files' },
  { name: 'file_info', label: 'File size and date', group: 'files' },
  { name: 'write_file', label: 'Write files', group: 'change' },
  { name: 'edit_file', label: 'Edit files', group: 'change' },
  { name: 'multi_edit', label: 'Edit many places at once', group: 'change' },
  { name: 'move_file', label: 'Move or rename', group: 'change' },
  { name: 'make_dir', label: 'Make folders', group: 'change' },
  { name: 'delete_file', label: 'Delete files', group: 'change' },
  { name: 'run_command', label: 'Run commands', group: 'run' },
  { name: 'check_code', label: 'Check code for errors', group: 'run' },
  { name: 'craft_anything', label: 'Craft Anything', group: 'run' },
  { name: 'web_fetch', label: 'Read web pages', group: 'web' },
  { name: 'web_search', label: 'Search the web', group: 'web' },
  { name: 'open_browser', label: 'Open the browser', group: 'web' },
  { name: 'update_plan', label: 'Show a plan', group: 'plan' },
  { name: 'set_autonomy', label: 'Ask to change how often it asks', group: 'plan' },
];
/* Claude Code's tools, the six it is started with */
const CLAUDE = [
  { name: 'Read', label: 'Read files', group: 'files' },
  { name: 'Glob', label: 'Find files by name', group: 'files' },
  { name: 'Grep', label: 'Search inside files', group: 'files' },
  { name: 'Write', label: 'Write files', group: 'change' },
  { name: 'Edit', label: 'Edit files', group: 'change' },
  { name: 'Bash', label: 'Run commands', group: 'run' },
];
/* the security tools (lib/agent-sectools.js runs them); Moundshroud Code only */
const SECURITY = [
  { name: 'sec_ghidra', label: 'Ghidra decompiler', group: 'security', note: 'Turns a program file (.exe, .dll, .so) into readable C. Reads only.' },
  { name: 'sec_malware_scan', label: 'Malware scan (erinyes)', group: 'security', note: 'Checks a folder or file on this PC for malware signatures. Reads only, no internet.' },
  { name: 'sec_arsenal', label: 'Arsenal command library', group: 'security', note: 'Looks up commands in 254 security tools\' cheat sheets. Runs nothing.' },
  { name: 'sec_pentest_reference', label: 'Pentest Copilot reference', group: 'security', note: 'Looks up pentest capabilities in the Copilot reference. Runs nothing.' },
  { name: 'sec_ligolo', label: 'Ligolo-ng tunnel proxy', group: 'security', note: 'Starts or stops the tunnel proxy. Opens a network port, so every start waits for your yes.' },
];
/* Moundshroud's own features (lib/agent-apptools.js runs them); Moundshroud Code only */
const APP = [
  { name: 'app_wiki', label: 'Offline Wikipedia and library (Kiwix)', group: 'knowledge', note: 'Looks things up in the offline library. Reads only, no internet.' },
  { name: 'app_documents', label: 'Search your documents', group: 'knowledge', note: 'Searches the documents and notes Moundshroud has indexed. Reads only.' },
  { name: 'app_religious_texts', label: 'Religious texts library', group: 'knowledge', note: 'The Bible Expert\'s library, the Qur\'an and the other scriptures included. Reads only.' },
  { name: 'app_office_read', label: 'Read Word, Excel, PowerPoint and PDF', group: 'office', note: 'Turns an office file into text the agent can read.' },
  { name: 'app_office_create', label: 'Make Word and PDF documents', group: 'office', note: 'Writes a new document into the working folder.' },
  { name: 'app_media', label: 'Pictures and music toolkit', group: 'media', note: 'Removes backgrounds, upscales pictures, splits songs into stems. Saves results in the working folder.' },
  { name: 'app_godot', label: 'Godot games', group: 'media', note: 'Reads, writes and checks your Godot games. Playing one always waits for your yes.' },
  { name: 'app_pc_search', label: 'PC Brain file search', group: 'pc', note: 'Finds files anywhere on this PC by name, from PC Brain\'s scan.' },
  { name: 'app_juiceshop', label: 'Juice Shop practice target', group: 'security', note: 'The local web shop built to be hacked for practice. Starting it or testing it waits for your yes.' },
  { name: 'app_mail', label: 'Mail (read and draft)', group: 'mail', note: 'Reads and searches your mail and saves drafts. It never sends; saving a draft waits for your yes.' },
];
const GROUPS = { files: 'Look at files', change: 'Change files', run: 'Run things', web: 'Internet', plan: 'Planning', knowledge: 'Knowledge', office: 'Office documents', media: 'Media and games', pc: 'This PC', mail: 'Mail', security: 'Security tools' };
const ALL = [...NATIVE, ...CLAUDE, ...SECURITY, ...APP];
const KNOWN = new Set(ALL.map(t => t.name));
const isSecurity = name => SECURITY.some(t => t.name === name);
/* the security tools and the app tools start off; everything else starts on */
const defaultOn = name => !isSecurity(name) && !APP.some(t => t.name === name);

function create(dataDir) {
  const file = path.join(dataDir, 'agent-tools.json');
  let cache = null;
  function load() {
    if (cache) return cache;
    let on = {};
    try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); if (j && j.on && typeof j.on === 'object') on = j.on; } catch (e) { }
    const clean = {};
    for (const k of Object.keys(on)) if (KNOWN.has(k) && typeof on[k] === 'boolean') clean[k] = on[k];
    return (cache = clean);
  }
  function save(on) {
    try { fs.mkdirSync(dataDir, { recursive: true }); } catch (e) { }
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ on }, null, 2));
    fs.renameSync(tmp, file);
    cache = on;
  }
  /* a name this list does not know (an MCP tool, a custom tool) is not switched here, so it stays on */
  function enabled(name) {
    const n = String(name || '');
    if (!KNOWN.has(n)) return true;
    const on = load();
    return Object.prototype.hasOwnProperty.call(on, n) ? on[n] : defaultOn(n);
  }
  function set(name, value) {
    const n = String(name || '');
    if (!KNOWN.has(n)) return { ok: false, error: 'There is no tool called "' + n + '" in the list.' };
    if (typeof value !== 'boolean') return { ok: false, error: 'Say on or off.' };
    const on = Object.assign({}, load());
    if (value === defaultOn(n)) delete on[n]; else on[n] = value;
    try { save(on); } catch (e) { return { ok: false, error: 'The switch could not be saved: ' + e.message }; }
    return { ok: true, name: n, on: value };
  }
  /* back to how it started: everyday tools on, security tools off */
  function reset() {
    try { save({}); } catch (e) { return { ok: false, error: 'The switches could not be reset: ' + e.message }; }
    return { ok: true };
  }
  /* the list the Agent settings show, for the engine in use */
  function list(kind) {
    const k = kind === 'claude' ? 'claude' : kind === 'jcode' ? 'jcode' : 'native';
    const src = k === 'claude' ? CLAUDE : k === 'jcode' ? [] : NATIVE.concat(APP, SECURITY);
    const groups = [];
    for (const g of Object.keys(GROUPS)) {
      const tools = src.filter(t => t.group === g).map(t => Object.assign({ name: t.name, label: t.label, on: enabled(t.name) }, t.note ? { note: t.note } : {}));
      if (tools.length) groups.push({ id: g, label: GROUPS[g], tools });
    }
    const note = k === 'jcode' ? 'jcode chooses its own tools, so these switches do not reach it. Switch the engine to Moundshroud Code to use them.'
      : k === 'claude' ? 'Claude Code reads these when a session starts. The app and security tools work in Moundshroud Code only.'
        : 'Changes count from the agent\'s next step. The app tools and security tools start off; each one waits for you to switch it on.';
    return { kind: k, note, groups };
  }
  /* the --tools list Claude Code is started with */
  const claudeTools = () => CLAUDE.map(t => t.name).filter(enabled);
  return { enabled, set, reset, list, claudeTools, file };
}

module.exports = { create, NATIVE, CLAUDE, SECURITY, APP, GROUPS, isSecurity };
