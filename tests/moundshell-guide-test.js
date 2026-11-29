// Checks the breach-mode walkthrough against the real range: one step per objective for every
// Cyber Desktop tier, exact credentials/flags/routes in the text, commands + expected output +
// fallbacks in every step, the right privesc per tier, and the optional-finding and report steps.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const fail = [];
const check = (cond, msg) => { if (!cond) fail.push(msg); };

/* ---- the range, exactly as the app builds it ---- */
const store = new Map();
const A = { cur: 'cyber', toast() { }, cyberBank: null, api: async () => ({ books: [] }) };
const rctx = {
  A, console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, Map, Set,
  URL, URLSearchParams, Promise, parseInt, parseFloat, isNaN, isFinite,
  encodeURIComponent, decodeURIComponent,
  btoa: s => Buffer.from(String(s), 'binary').toString('base64'),
  atob: s => Buffer.from(String(s), 'base64').toString('binary'),
  setTimeout: () => 1, clearTimeout() { }, setInterval: () => 1, clearInterval() { },
  localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
  ls: { get: (k, d) => store.has(k) ? store.get(k) : d, set: (k, v) => store.set(k, String(v)) }
};
rctx.self = rctx.window = rctx.globalThis = rctx;
rctx.document = { addEventListener() { }, createElement: () => ({ style: {}, classList: { add() { }, remove() { } }, setAttribute() { }, appendChild() { } }) };
rctx.TerminalPlayground = { shells: [], splitTop: (text, seps) => String(text).split(seps[0]).map(part => part.trim()).filter(Boolean) };
vm.createContext(rctx);
for (const f of ['web/js/cyber-dark-leaks.js', 'web/js/cyber-user-pcs.js', 'web/js/cyber-dark-web.js', 'web/js/cyber-web-universe.js', 'web/js/cyber-flags.js', 'web/js/terminal-pentest.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), rctx, { filename: f });
}
const W = A.cyberWeb, TP = rctx.TerminalPlayground;
W.ensure();
const sites = W.all().filter(s => !s.portal && !s.hub && !s.dark && s.sec);

/* ---- the walkthrough's own functions, lifted from moundshell.js ---- */
const shellSrc = fs.readFileSync(path.join(root, 'web/js/moundshell.js'), 'utf8');
const from = shellSrc.indexOf('  let walk = { on: false, step: 0 };');
const to = shellSrc.indexOf('  const WALK_INTRO');
check(from > 0 && to > from, 'walkthrough section found in moundshell.js');
const gctx = { breach: null, console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, Map, Set };
vm.createContext(gctx);
vm.runInContext(shellSrc.slice(from, to), gctx, { filename: 'walkthrough.js' });
check(typeof gctx.walkSteps === 'function', 'walkSteps is defined');

const ROOT_CMD = {
  'sudo-python': 'setuid(0)',
  'suid-find': 'apt-get update',
  'writable-cron': '/opt/backup.sh',
  'docker-group': 'docker run -v /:/mnt',
  'ssh-key': 'ssh -i'
};

function audit(snapshot, label) {
  gctx.breach = { snapshot: () => snapshot };
  const steps = gctx.walkSteps();
  const text = steps.map(s => s.lines.join('\n')).join('\n');
  check(!/undefined|NaN|\$\{/.test(text), label + ': no unexpanded or undefined values');
  const ids = (snapshot.objectives || []).map(o => o.id);
  for (const id of ids) {
    const hits = steps.filter(s => s.objective === id);
    check(hits.length === 1, label + ': exactly one step for objective ' + id + ' (got ' + hits.length + ')');
  }
  check(ids.every((id, n) => steps.filter(s => s.objective === id)[0] === steps.filter(s => s.objective)[n]), label + ': objectives in range order');
  steps.forEach((step, n) => {
    const body = step.lines.join('\n');
    for (const heading of ['GOAL', 'COMMANDS TO TRY', 'WHAT TO LOOK FOR', 'IF IT DOESN\'T WORK', 'TEACHES', 'DEFEND', 'STATUS']) {
      check(body.includes(heading), label + ' step ' + (n + 1) + ' has ' + heading);
    }
    check(/^TARGET\s/m.test(body) || /TARGET/.test(body), label + ' step ' + (n + 1) + ' names the target');
  });
  const login = steps.find(s => s.objective === 'login');
  const staff = steps.find(s => s.objective === 'staff');
  const root = steps.find(s => s.objective === 'root');
  const lb = login.lines.join('\n'), sb = staff.lines.join('\n'), rb = root.lines.join('\n');
  const hard = snapshot.sec && snapshot.sec.sqliLogin === false;
  if (hard) {
    check(lb.includes(snapshot.adminPass), label + ': hardened login prints the real password');
    check(lb.includes(snapshot.loginPath || '/login'), label + ': hardened login prints the real route');
    check(/not be injectable|not.*injectable/i.test(lb), label + ': hardened login warns sqlmap will refuse');
    check(lb.includes(snapshot.sec.credPath || snapshot.sec.secretPath), label + ': hardened login names the leak file');
  } else {
    check(/OR 1=1/.test(lb), label + ': soft login prints the SQL injection');
    check(lb.includes('sqlmap'), label + ': soft login offers sqlmap');
  }
  check(sb.includes(snapshot.host) && sb.includes(snapshot.adminPath), label + ': staff step has host and staff route');
  check(sb.includes(snapshot.flagWeb), label + ': staff step prints the web flag');
  /* the walkthrough must carry python users too: every request step offers the sandbox equivalent */
  check(/python3/.test(lb) && /requests/.test(lb), label + ': login step offers the python request');
  check(sb.includes("requests.get('" + snapshot.adminPath + "')"), label + ': staff step offers the python request');
  for (const id of ['lfi', 'ssrf', 'cmdi']) {
    const st = steps.find(x => x.objective === id);
    if (st) check(/requests\.get\('/.test(st.lines.join('\n')), label + ': ' + id + ' step offers the python request');
  }
  const up = steps.find(x => x.objective === 'upload');
  check(up && /requests\.post\('\/upload\?file=shell\.php'\)/.test(up.lines.join('\n')), label + ': upload step offers the python request');
  check(sb.includes(snapshot.cookie) || /session=adm_/.test(sb), label + ': staff step shows the cookie');
  check(rb.includes(ROOT_CMD[snapshot.privesc]), label + ': root step has the ' + snapshot.privesc + ' command');
  check(rb.includes(snapshot.flagRoot), label + ': root step prints the root flag');
  const bonus = steps.find(s => /Optional findings/.test(s.title));
  check(bonus && /profile\?id=1/.test(bonus.lines.join('\n')), label + ': optional findings step exists');
  const report = steps[steps.length - 1];
  check(/The report/.test(report.title) && report.lines.join('\n').includes('solve ' + snapshot.flagWeb), label + ': report step closes with the flags');
  return { steps, text };
}

const tiers = ['extremely-easy', 'easy', 'medium', 'hard', 'extreme'];
let checked = 0;
for (const tier of tiers) {
  const site = sites.find(s => s.sec.difficulty === tier);
  check(!!site, 'a site exists for ' + tier);
  if (!site) continue;
  TP.setPentestLibraries([{ title: site.brand, name: site.host, host: site.host, ip: site.ip, cyberSite: site, html: '' }]);
  const p = TP.makePentest({ prompt: () => 'kali@pentest:~$ ' });
  p.run('target 1');
  const snap = p.snapshot();
  const out = audit(snap, tier + ' (' + site.host + ')');
  check(out.steps.length >= 10, tier + ': full ladder (' + out.steps.length + ' steps)');
  checked++;
  /* a deeper floor has LFI, backup, SSRF and command injection, and the guide grows with it */
  p.restore({ depth: 4, brand: site.brand, library: null });
  const deepSnap = p.snapshot();
  const deep = audit(deepSnap, tier + ' depth 4');
  for (const id of ['lfi', 'backup', 'ssrf', 'cmdi']) {
    check(deep.steps.some(s => s.objective === id), tier + ' depth 4: step for ' + id);
  }
  checked++;
}
console.log('snapshots audited', checked, '· tiers', tiers.join(', '));
console.log('guide: ' + (fail.length ? 'FAILURES ' + fail.length : 'ALL OK'));
fail.slice(0, 40).forEach(f => console.log('  FAIL ' + f));
process.exitCode = fail.length ? 1 : 0;
