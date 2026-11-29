// Checks every fake website is breachable and carries a flag, and that every leaked PC tier is winnable its own way.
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
vm.createContext(ctx);
for (const f of ['web/js/cyber-dark-leaks.js', 'web/js/cyber-user-pcs.js', 'web/js/cyber-dark-web.js', 'web/js/cyber-web-universe.js', 'web/js/cyber-flags.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
}
const W = A.cyberWeb, P = A.cyberPcs;
W.ensure();
const sites = W.all().filter(s => !s.portal && !s.hub && s.host !== 'search.moundshroud.example');
const fail = [];
const check = (cond, msg) => { if (!cond) fail.push(msg); };

/* IP uniqueness across the whole catalogue */
const owner = new Map();
for (const s of sites) for (const u of P.roster(s)) {
  if (owner.has(u.ip) && owner.get(u.ip) !== s.host) fail.push('DUPLICATE IP ' + u.ip + ' ' + owner.get(u.ip) + ' vs ' + s.host);
  owner.set(u.ip, s.host);
}

const TIER = ['extremely-easy', 'easy', 'medium', 'hard', 'extreme'];
const byTier = {};
for (const site of sites) {
  const sec = site.sec || {};
  const tier = P.tierOf(site);
  (byTier[tier] = byTier[tier] || []).push(site);
  if (!TIER.includes(tier)) { fail.push('unknown tier ' + tier + ' ' + site.host); continue; }

  /* site: breachable, flag behind the login */
  if (!site.dark) {
    const lgPath = sec.loginPath || '/login';
    const lg = W.serve(site, lgPath + '?u=' + encodeURIComponent(site.adminLogin) + '&p=' + encodeURIComponent(site.adminPass), 'GET');
    check(/Signed in as admin/.test(lg.body), 'login ' + tier + ' ' + site.host + ' ' + lg.status);
    const staff = W.serve(site, site.adminPath, 'GET');
    check(staff.status === 200 && String(staff.body).includes(site.flag), 'flag ' + tier + ' ' + site.host);
    check(!!site.flag && /^FLAG\{/.test(site.flag), 'flag value ' + site.host);
  }

  /* the first PC of this site must carry its tier and be winnable that tier's way */
  const u = P.roster(site)[0];
  const pc = P.find(u.ip);
  check(!!pc, 'pc find ' + site.host + ' ' + u.ip);
  if (!pc) continue;
  check(pc.tier === tier, 'pc tier ' + site.host + ' ' + pc.tier + ' != ' + tier);
  check(pc.flag && /^FLAG\{pc_/.test(pc.flag), 'pc flag ' + site.host);
  const sh = P.shell(pc, u.handle);
  if (tier === 'extremely-easy') {
    check(sh.run('cat flag.txt') === pc.flag, 'pc home flag ' + u.ip);
  } else if (tier === 'easy') {
    check(/Permission denied/.test(sh.run('cat /root/flag.txt')), 'pc root guard ' + u.ip);
    check(/NOPASSWD|ALL/.test(sh.run('sudo -l')), 'pc sudo listing ' + u.ip);
    check(sh.run('sudo cat /root/flag.txt') === pc.flag, 'pc sudo flag ' + u.ip);
  } else if (tier === 'medium') {
    check(/may not run sudo/.test(sh.run('sudo -l')), 'pc no sudo ' + u.ip);
    check(!sh.run('grep -r FLAG root').includes(pc.flag), 'pc grep guard ' + u.ip);
    check(!sh.run('head /root/flag.txt').includes(pc.flag), 'pc head guard ' + u.ip);
    check(/root \/ /.test(sh.run('cat Documents/work/root-access.txt')), 'pc root note ' + u.ip);
    check(/Authentication failure/.test(sh.run('su root wrong-password')), 'pc su rejects ' + u.ip);
    sh.run('su root ' + pc.rootPass);
    check(sh.run('cat /root/flag.txt') === pc.flag, 'pc su flag ' + u.ip);
  } else if (tier === 'hard') {
    check(/docker/.test(sh.run('id')), 'pc docker group ' + u.ip);
    check(!/27\(sudo\)/.test(sh.run('id')), 'pc hard is not sudo ' + u.ip);
    check(!sh.run('grep -r FLAG root').includes(pc.flag), 'pc hard grep guard ' + u.ip);
    check(sh.run('docker run -v /:/mnt alpine cat /mnt/root/flag.txt') === pc.flag, 'pc docker flag ' + u.ip);
  } else if (tier === 'extreme') {
    check(/Permission denied/.test(sh.run('cat /root/flag.txt')), 'pc root guard ' + u.ip);
    check(!sh.run('grep -r FLAG root').includes(pc.flag), 'pc extreme grep guard ' + u.ip);
    check(sh.run('find / -exec cat /root/flag.txt \\;') === pc.flag, 'pc suid flag ' + u.ip);
  }
}
const counts = {}; for (const t of TIER) counts[t] = (byTier[t] || []).length;
console.log('sites', sites.length, counts, 'unique pc ips', owner.size);
console.log('FAILURES', fail.length);
console.log(fail.slice(0, 40).join('\n'));
if (fail.length > 40) console.log('... and', fail.length - 40, 'more');

(async () => {
  const paid = new Set();
  A.cyberBank = { paid: k => paid.has(k), once: (k, a, l) => { if (paid.has(k)) return false; paid.add(k); return true; }, balance: 0 };
  for (const t of TIER) {
    const site = (byTier[t] || []).find(s => !s.dark);
    if (!site) { fail.push('no site for tier ' + t); continue; }
    const u = P.roster(site)[0], pc = P.find(u.ip);
    const res = await A.cyberFlags.submit(pc.flag);
    check(res.status === 'paid' && /PC flag/.test(res.label), 'pc flag submit ' + t + ' ' + res.status + ' ' + res.label);
  }
  console.log('AFTER SUBMIT FAILURES', fail.length);
  console.log(fail.slice(0, 40).join('\n'));
  process.exitCode = fail.length ? 1 : 0;
})();
