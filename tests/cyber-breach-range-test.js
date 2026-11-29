// Checks the moundshell pentest range honours each Cyber Desktop website tier: no universal SQLi bypass.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const store = new Map();
const A = { cur: 'cyber', toast() { }, cyberBank: null, api: async () => ({ books: [] }) };
const ctx = {
  A, console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, Map, Set,
  URL, URLSearchParams, Promise, parseInt, parseFloat, isNaN, isFinite,
  encodeURIComponent, decodeURIComponent,
  btoa: s => Buffer.from(String(s), 'binary').toString('base64'),
  atob: s => Buffer.from(String(s), 'base64').toString('binary'),
  setTimeout: () => 1, clearTimeout() { }, setInterval: () => 1, clearInterval() { },
  localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
  ls: { get: (k, d) => store.has(k) ? store.get(k) : d, set: (k, v) => store.set(k, String(v)) }
};
ctx.self = ctx.window = ctx.globalThis = ctx;
ctx.document = { addEventListener() { }, createElement: () => ({ style: {}, classList: { add() { }, remove() { } }, setAttribute() { }, appendChild() { } }) };
ctx.TerminalPlayground = {
  shells: [],
  splitTop: (text, seps) => String(text).split(seps[0]).map(part => part.trim()).filter(Boolean)
};
vm.createContext(ctx);
for (const f of ['web/js/cyber-dark-leaks.js', 'web/js/cyber-user-pcs.js', 'web/js/cyber-dark-web.js', 'web/js/cyber-web-universe.js', 'web/js/cyber-flags.js', 'web/js/terminal-pentest.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
}
const W = A.cyberWeb, TP = ctx.TerminalPlayground;
W.ensure();
const sites = W.all().filter(s => !s.portal && !s.hub && !s.dark && s.sec);
const fail = [];
const check = (cond, msg) => { if (!cond) fail.push(msg); };
const tiers = ['extremely-easy', 'easy', 'medium', 'hard', 'extreme'];
const picks = [];
for (const t of tiers) {
  const list = sites.filter(s => s.sec.difficulty === t);
  // prefer a hard/extreme target whose login is not /login, to exercise that path
  picks.push(list.find(s => s.sec.loginPath && s.sec.loginPath !== '/login') || list[0]);
}
picks.forEach(site => {
  const tier = site.sec.difficulty;
  const host = site.host;
  TP.setPentestLibraries([{ title: site.brand, name: host, host, ip: site.ip, cyberSite: site, html: '' }]);
  const p = TP.makePentest({ prompt: () => 'kali@pentest:~$ ' });
  p.run('target 1');
  check(!!p.snapshot().sec, 'range snapshot carries sec ' + tier);
  const robots = p.run('curl -s http://' + host + '/robots.txt');
  check(/User-agent/.test(robots), 'range robots ' + tier + ' ' + host + ' -> ' + robots.slice(0, 60));
  const leak = (site.sec.credPath || site.sec.secretPath || (site.sec.leaks[0] || {}).path);
  const leakOut = p.run('curl -s http://' + host + leak);
  check(String(leakOut).includes(site.adminPass), 'range leak ' + tier + ' ' + host + ' ' + leak + ' -> ' + String(leakOut).slice(0, 60));
  // SQL injection is allowed only where the site allows it
  const sqli = p.run('curl -s "http://' + host + "/login?u=' OR 1=1-- &p=x\"");
  if (site.sec.sqliLogin) {
    check(/Signed in as <b>admin<\/b>|302/.test(sqli) && !/401 Unauthorized/.test(sqli), 'range sqli ' + tier + ' ' + host + ' -> ' + String(sqli).slice(0, 80));
  } else {
    check(!/Signed in as <b>admin<\/b>/.test(sqli) && /401|rejected|did not match/i.test(sqli), 'range sqli refused ' + tier + ' ' + host + ' -> ' + String(sqli).slice(0, 80));
    const sm = p.run('sqlmap -u "http://' + host + '/login?u=1&p=1" --batch --dump');
    check(/not appear to be injectable|no injection/i.test(sm) && !/appears to be injectable/.test(sm), 'range sqlmap ' + tier + ' ' + host);
  }
  // the disovered credentials really sign in on the site's own login path
  const lp = site.sec.loginPath || '/login';
  const login = p.run('curl -s "http://' + host + lp + '?u=' + encodeURIComponent(site.adminLogin) + '&p=' + encodeURIComponent(site.adminPass) + '"');
  check(/Signed in as <b>admin<\/b>/.test(login), 'range login ' + tier + ' ' + host + ' ' + lp + ' -> ' + String(login).slice(0, 100));
  const staff = p.run('curl -s http://' + host + site.adminPath);
  check(String(staff).includes(site.flag), 'range flag ' + tier + ' ' + host + ' -> ' + String(staff).slice(0, 100));
  // the range still gets in to upload + shell on every tier
  const up = p.run('curl -X POST "http://' + host + '/upload?file=shell.php"');
  check(/stored/.test(up), 'range upload ' + tier + ' ' + host + ' -> ' + String(up).slice(0, 80));
  p.run('shell');
  const id = p.run('id');
  check(/www-data/.test(id), 'range shell ' + tier + ' ' + host + ' -> ' + id.slice(0, 60));
  p.run('exit');
});
/* A pipe must carry the previous command's output, and a script must reach the same fake server curl does. */
{
  const site = picks[0], host = site.host;
  TP.setPentestLibraries([{ title: site.brand, name: host, host, ip: site.ip, cyberSite: site, html: '' }]);
  const p = TP.makePentest({ prompt: () => 'kali@pentest:~$ ' });
  p.run('target 1');
  const piped = p.run('curl -s http://' + host + '/robots.txt | grep -i disallow');
  check(/Disallow: \/login/.test(piped), 'pipe grep keeps curl output ' + host + ' -> ' + String(piped).slice(0, 120));
  const none = p.run('curl -s http://' + host + '/robots.txt | grep no-such-line-here');
  check(!/User-agent/.test(none), 'pipe grep filters instead of printing everything ' + host + ' -> ' + String(none).slice(0, 80));
  const scanned = p.run('nmap ' + site.ip + ' | grep open');
  check(/\bopen\b/.test(scanned) && !/command not found/.test(scanned), 'nmap pipe grep ' + host + ' -> ' + String(scanned).slice(0, 120));
  const firstHead = p.run('curl -s http://' + host + '/robots.txt | head -n 1');
  check(/User-agent/.test(firstHead) && !/Disallow/.test(firstHead), 'head in a pipe ' + host + ' -> ' + String(firstHead).slice(0, 80));
  /* the script-facing HTTP is the same server: status, headers, body, and the same objective tick */
  const probe = p.http('GET', 'http://' + host + '/robots.txt');
  check(probe && probe.status === 200 && /Disallow/.test(probe.body), 'http api robots ' + host + ' -> ' + JSON.stringify(probe).slice(0, 120));
  const bad = p.http('GET', 'http://not-a-target.example/robots.txt');
  check(bad && /out of scope/.test(bad.error || ''), 'http api refuses another host ' + host);
  const sqli = site.sec.sqliLogin
    ? p.http('GET', 'http://' + host + '/login?u=%27%20OR%201%3D1--%20&p=x')
    : null;
  if (sqli) check(sqli.status === 302 && /adm_/.test(sqli.headers['set-cookie'] || ''), 'http api sqli signs in ' + host + ' -> ' + JSON.stringify(sqli.headers));
  const staff = p.http('GET', 'http://' + host + site.adminPath);
  check(staff.status === 200 && String(staff.body).includes(site.flag), 'http api staff page shows the flag ' + host);
  check(p.snapshot().done.includes('staff') && p.snapshot().done.includes('login'), 'http api ticks objectives ' + host);
}
console.log('tiers tested', picks.map(s => s.sec.difficulty + ':' + s.host).join(' | '));
/* a hand-written hidden service has no exposure profile: the range must still log in and show its flag */
{
  const dark = W.dark()[0];
  TP.setPentestLibraries([{ title: dark.brand, name: dark.host, host: dark.host, ip: dark.ip, cyberSite: dark }]);
  const p = TP.makePentest({ prompt: () => 'kali@pentest:~$ ' });
  p.run('target 1');
  const lg = p.run('curl -s "http://' + dark.host + "/login?u=' OR 1=1-- &p=x\"");
  check(/Signed in as <b>admin<\/b>/.test(lg), 'dark service login ' + dark.host + ' -> ' + String(lg).slice(0, 80));
  const staff = p.run('curl -s http://' + dark.host + (dark.adminPath || '/admin'));
  check(String(staff).includes(dark.flag), 'dark service flag ' + dark.host + ' -> ' + String(staff).slice(0, 80));
}
console.log('FAILURES', fail.length);
console.log(fail.join('\n'));

process.exitCode = fail.length ? 1 : 0;
