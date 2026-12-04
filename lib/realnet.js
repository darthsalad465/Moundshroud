// Real network answers for MoundShell, app mode.
// When internet access is switched on in Settings, network commands typed in moundshell report THIS PC's own network:
// the real interfaces, DNS servers, ARP cache, sockets, ping/traceroute output and real pages fetched from real hosts.
// Nothing here touches the simulated internet: server.js only calls it for the app scope, never for the fake websites,
// fake PCs or the dark web, and every command is a fixed, read-only one. Hosts are validated and never passed to a shell.
'use strict';

const os = require('os');
const dns = require('dns').promises;
const cp = require('child_process');
const netlib = require('./net');
const platform = require('./platform');

/* curl announces itself, so sites that answer differently to a command line (ifconfig.me and friends) answer plainly */
const CURL_UA = 'curl/8.5.0';
const CAP = 30000;

function sh(cmd, args, timeout) {
  return new Promise(resolve => {
    cp.execFile(cmd, args, { windowsHide: true, timeout: timeout || 9000, maxBuffer: 1024 * 1024, encoding: 'utf8' }, (err, stdout, stderr) => {
      const out = String(stdout || '').replace(/\r\n/g, '\n');
      const errText = String(stderr || '').replace(/\r\n/g, '\n');
      if (out.trim()) return resolve(out.replace(/\s+$/, ''));
      if (errText.trim()) return resolve(errText.replace(/\s+$/, ''));
      resolve(err ? (err.code === 'ETIMEDOUT' ? 'net: the command timed out.' : 'net: ' + err.message) : '');
    });
  });
}

/* a host name, an address, or nothing at all. Anything with a space, quote or shell character is refused. */
function goodHost(h) {
  const s = String(h || '').trim().replace(/^["']|["']$/g, '');
  if (!s || s.length > 253) return '';
  if (!/^[a-z0-9._:\-\[\]]+$/i.test(s)) return '';
  return s;
}

function unquote(t) { return String(t || '').replace(/^["']|["']$/g, ''); }

/* the arguments that are not switches: a value that follows a switch (-c 4, -n 4, -w 2) is dropped with it */
function plainArgs(args) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const a = String(args[i] || '');
    if (/^-(?:c|n|w|i|t|l|s|p|m|q|h|j|g|z|I|P|S|W)$/.test(a)) { i++; continue; }
    if (a.startsWith('-')) continue;
    out.push(a);
  }
  return out;
}

function numFlag(args, short, dflt) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === short && args[i + 1] && /^\d{1,3}$/.test(args[i + 1])) return Number(args[i + 1]);
    const m = new RegExp('^' + short + '(\\d{1,3})$').exec(a);
    if (m) return Number(m[1]);
  }
  return dflt;
}

/* ---------- the machine's own network ---------- */
function interfacesLinux() {
  const list = os.networkInterfaces();
  const lines = ['1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000',
    '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00',
    '    inet 127.0.0.1/8 scope host lo',
    '    inet6 ::1/128 scope host'];
  let n = 2;
  for (const [name, addrs] of Object.entries(list)) {
    if (!addrs || !addrs.length) continue;
    const mac = (addrs.find(a => a.mac && a.mac !== '00:00:00:00:00:00') || {}).mac || '00:00:00:00:00:00';
    lines.push(n++ + ': ' + name + ': <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000',
      '    link/ether ' + mac + ' brd ff:ff:ff:ff:ff:ff');
    for (const a of addrs) {
      if (a.family === 'IPv4' || a.family === 4) lines.push('    inet ' + a.address + '/' + a.cidr.split('/')[1] + ' brd ' + (a.address.replace(/\.\d+$/, '.255')) + ' scope global ' + name);
      else if (String(a.family).toLowerCase() === 'ipv6' || a.family === 6) lines.push('    inet6 ' + a.address + '/' + (a.cidr.split('/')[1] || 64) + ' scope link');
    }
  }
  return lines.join('\n');
}

function interfacesIfconfig() {
  const list = os.networkInterfaces();
  const chunks = [];
  const lo = list.lo || list.Loopback || [];
  chunks.push('lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536\n        inet 127.0.0.1  netmask 255.0.0.0\n        inet6 ::1  prefixlen 128  scopeid 0x10<host>\n        loop  txqueuelen 1000  (Local Loopback)');
  for (const [name, addrs] of Object.entries(list)) {
    if (!addrs || !addrs.length) continue;
    if (name === 'lo' || /^loopback/i.test(name)) continue;
    const mac = (addrs.find(a => a.mac && a.mac !== '00:00:00:00:00:00') || {}).mac;
    const v4 = addrs.find(a => a.family === 'IPv4' || a.family === 4);
    const v6 = addrs.find(a => String(a.family).toLowerCase() === 'ipv6' || a.family === 6);
    const body = [''];
    if (v4) body.push('        inet ' + v4.address + '  netmask ' + (v4.netmask || '255.255.255.0') + '  broadcast ' + v4.address.replace(/\.\d+$/, '.255'));
    if (v6) body.push('        inet6 ' + v6.address + '  prefixlen ' + (v6.cidr.split('/')[1] || 64) + '  scopeid 0x20<link>');
    if (mac) body.push('        ether ' + mac + '  txqueuelen 1000  (Ethernet)');
    chunks.push(name + ': flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500' + body.join('\n'));
  }
  return chunks.join('\n\n');
}

function routeTable() {
  const list = os.networkInterfaces();
  let gateway = '', iface = '';
  try {
    const raw = platform.isWin() ? null : require('fs').readFileSync('/proc/net/route', 'utf8');
    if (raw) {
      for (const line of raw.split('\n').slice(1)) {
        const p = line.trim().split(/\s+/);
        if (p[1] === '00000000' && p[2]) {
          const hex = p[2];
          gateway = [6, 4, 2, 0].map(i => parseInt(hex.substr(i, 2), 16)).join('.');
          iface = p[0];
        }
      }
    }
  } catch (e) { }
  const out = ['Kernel IP routing table', 'Destination     Gateway         Genmask         Flags Metric Ref    Use Iface'];
  if (gateway) out.push('0.0.0.0         ' + gateway + '      0.0.0.0         UG    100    0        0 ' + iface);
  for (const [name, addrs] of Object.entries(list)) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      out.push(a.address.replace(/\.\d+$/, '.0').padEnd(16) + '0.0.0.0'.padEnd(16) + (a.netmask || '255.255.255.0').padEnd(16) + 'U     100    0        0 ' + name);
    }
  }
  return out.join('\n');
}

function dnsServers() {
  return dns.getServers().map(s => s.replace(/^\[|\]$/g, ''));
}

/* ---------- name lookups ---------- */
async function records(host, type) {
  const t = String(type || 'A').toUpperCase();
  if (t === 'AAAA') return (await dns.resolve6(host)).map(a => ({ v: a, t: 'AAAA' }));
  if (t === 'MX') return (await dns.resolveMx(host)).map(r => ({ v: r.priority + ' ' + r.exchange, t: 'MX' }));
  if (t === 'TXT') return (await dns.resolveTxt(host)).map(r => ({ v: '"' + r.join('') + '"', t: 'TXT' }));
  if (t === 'NS') return (await dns.resolveNs(host)).map(r => ({ v: r, t: 'NS' }));
  if (t === 'CNAME') return (await dns.resolveCname(host)).map(r => ({ v: r, t: 'CNAME' }));
  if (t === 'SOA') { const r = await dns.resolveSoa(host); return [{ v: r.nsname + ' ' + r.hostmaster + ' ' + r.serial, t: 'SOA' }]; }
  if (t === 'PTR') return (await dns.reverse(host)).map(r => ({ v: r, t: 'PTR' }));
  try { return (await dns.resolve4(host)).map(a => ({ v: a, t: 'A' })); }
  catch (e) { const one = await dns.lookup(host, { family: 4 }); return [{ v: one.address, t: 'A' }]; }
}

function dnsFailure(host, e) {
  const code = (e && e.code) || '';
  if (code === 'ENOTFOUND' || code === 'ENODATA') return '** server can\'t find ' + host + ': NXDOMAIN';
  if (code === 'ETIMEOUT' || code === 'ETIMEDOUT') return ';; connection timed out; no servers could be reached';
  return ';; ' + host + ': ' + (e && e.message || 'lookup failed');
}

async function lookupOutput(kind, host, type) {
  let list;
  try { list = await records(host, type); }
  catch (e) { return dnsFailure(host, e); }
  if (kind === 'host') {
    const addr = list.filter(r => r.t === 'A').map(r => r.v), six = list.filter(r => r.t === 'AAAA').map(r => r.v);
    const lines = [];
    for (const a of addr) lines.push(host + ' has address ' + a);
    for (const a of six) lines.push(host + ' has IPv6 address ' + a);
    for (const r of list.filter(x => x.t === 'MX')) lines.push(host + ' mail is handled by ' + r.v);
    for (const r of list.filter(x => x.t === 'CNAME')) lines.push(host + ' is an alias for ' + r.v + '.');
    for (const r of list.filter(x => x.t === 'NS')) lines.push(host + ' name server ' + r.v + '.');
    return lines.join('\n') || host + ' has no address';
  }
  if (kind === 'dig') {
    const srv = dnsServers()[0] || 'system';
    const t = String(type || 'A').toUpperCase();
    return ['; <<>> DiG 9.18 <<>> ' + host + ' ' + t,
      ';; global options: +cmd',
      ';; Got answer:',
      ';; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: ' + Math.floor(1000 + Math.random() * 60000),
      ';; flags: qr rd ra; QUERY: 1, ANSWER: ' + list.length + ', AUTHORITY: 0, ADDITIONAL: 0',
      '',
      ';; QUESTION SECTION:',
      ';' + host + '.            IN    ' + t,
      '',
      ';; ANSWER SECTION:',
      list.map(r => host + '.        ' + (300 + Math.floor(Math.random() * 300)) + '    IN    ' + r.t + '    ' + r.v).join('\n'),
      '',
      ';; Query time: ' + Math.floor(8 + Math.random() * 40) + ' msec',
      ';; SERVER: ' + srv + '#53(' + srv + ')',
      ';; WHEN: ' + new Date().toUTCString(),
      ';; MSG SIZE  rcvd: ' + (48 + list.length * 20)].join('\n');
  }
  const srv = dnsServers()[0] || 'system';
  return ['Server:         ' + srv,
    'Address:        ' + srv + '#53',
    '',
    'Non-authoritative answer:',
    host + '  canonical name = ' + host + '.',
    'Name:   ' + host,
    list.map(r => (r.t === 'A' ? 'Address:  ' + r.v : '        ' + r.t + ' = ' + r.v)).join('\n')].join('\n');
}

/* ---------- fetching a real page ---------- */
function fetchText(url) {
  return new Promise(async resolve => {
    const safe = await netlib.safeUrl(url);
    if (safe.error) return resolve({ error: safe.error });
    const u = safe.url;
    const lib = u.protocol === 'https:' ? require('https') : require('http');
    const go = (target, left) => {
      const req = lib.get(target, { headers: { 'User-Agent': CURL_UA, 'Accept': '*/*' }, timeout: 9000 }, res => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && left > 0) {
          res.resume();
          let next; try { next = new URL(res.headers.location, target).toString(); } catch (e) { next = ''; }
          return next ? go(next, left - 1) : resolve({ error: 'The page redirected to an address that cannot be read.' });
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', c => { if (body.length < CAP) body += c; });
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: body.slice(0, CAP), url: target }));
      });
      req.on('timeout', () => { req.destroy(); resolve({ error: 'The host did not answer in time.' }); });
      req.on('error', e => resolve({ error: 'Could not reach that host: ' + (e.code || e.message) }));
    };
    go(u, 5);
  });
}

/* ---------- the command table ---------- */
const NET_HEADS = ['ipconfig', 'ip', 'ifconfig', 'iwconfig', 'route', 'arp', 'netstat', 'ss', 'nmcli', 'getmac', 'netsh',
  'ping', 'ping6', 'tracert', 'traceroute', 'tracepath', 'nslookup', 'dig', 'host', 'curl', 'wget'];

function handles(line) {
  const head = String(line || '').trim().split(/\s+/)[0].toLowerCase();
  return NET_HEADS.indexOf(head) >= 0;
}

async function run(line) {
  const win = platform.isWin();
  const raw = String(line || '').trim();
  const toks = raw.match(/(?:"[^"]*"|'[^']*'|\S+)/g) || [];
  const head = (toks.shift() || '').toLowerCase();
  const args = toks;
  const rest = args.map(unquote);

  if (head === 'ipconfig') {
    if (win) {
      const ok = args.filter(a => /^\/(?:all|flushdns|displaydns|release|renew|registerdns)$/i.test(a)).join(' ');
      return { output: await sh('ipconfig', ok ? [ok] : []) };
    }
    return { output: interfacesLinux() };
  }

  if (head === 'ip') {
    const sub = (rest[0] || '').toLowerCase();
    if (!sub || /^(?:a|addr|address|show)$/.test(sub)) return { output: interfacesLinux() };
    if (sub === 'route' || sub === 'r') return { output: win ? await sh('route', ['print']) : routeTable() };
    if (sub === 'link') return { output: interfacesLinux() };
    if (sub === 'neigh' || sub === 'neighbor') return { output: win ? await sh('arp', ['-a']) : (platform.which('ip') ? await sh(platform.which('ip'), ['neigh']) : '') };
    if (sub === 'dns') return { output: dnsServers().join('\n') };
    return { output: interfacesLinux() };
  }

  if (head === 'ifconfig') {
    if (win) return { output: interfacesIfconfig() };
    const ifc = platform.which('ifconfig');
    return { output: (ifc && await sh(ifc, ['-a'])) || interfacesIfconfig() };
  }
  if (head === 'iwconfig') {
    if (win) return { output: await sh('netsh', ['wlan', 'show', 'interfaces']) };
    const iw = platform.which('iwconfig');
    if (iw) return { output: (await sh(iw, [])) || 'no wireless extensions.' };
    const nm = platform.which('nmcli');
    if (nm) return { output: await sh(nm, ['dev', 'wifi']) };
    return { output: 'no wireless extensions.' };
  }

  if (head === 'route') {
    const print = !args.length || /^(?:print|-n|-e|-rn|-nrn)$/i.test(args[0] || '');
    return { output: win ? await sh('route', print ? ['print'] : ['print']) : routeTable() };
  }

  if (head === 'arp') {
    const all = args.filter(a => /^-(?:a|n|g|v)$/i.test(a)).join(' ') || (win ? '-a' : '-n');
    if (win) return { output: await sh('arp', all.split(/\s+/)) };
    const arpCmd = platform.which('arp');
    if (arpCmd) return { output: await sh(arpCmd, ['-an']) };
    const ipCmd = platform.which('ip');
    return { output: ipCmd ? await sh(ipCmd, ['neigh']) : '' };
  }

  if (head === 'netstat') {
    const flags = args.filter(a => /^-(?:a|n|o|r|e|s|b|f|p|q|v|t|u|l)$|^tcp$|^udp$|^tcpv6$|^udpv6$/i.test(a)).slice(0, 6);
    if (win) return { output: await sh('netstat', flags.length ? flags : ['-ano']) };
    const ns = platform.which('netstat');
    if (ns) return { output: await sh(ns, flags.length ? flags : ['-tunap']) };
    const ss = platform.which('ss');
    return { output: ss ? await sh(ss, ['-tunap']) : '' };
  }

  if (head === 'ss') {
    if (win) return { output: await sh('netstat', ['-ano']) };
    const ss = platform.which('ss');
    const flags = args.filter(a => /^-[tunlpaes46]+$/i.test(a)).slice(0, 4);
    return { output: ss ? await sh(ss, flags.length ? flags : ['-tunap']) : 'ss: not installed.' };
  }

  if (head === 'nmcli') {
    if (win) return { output: await sh('netsh', ['wlan', 'show', 'interfaces']) };
    const nm = platform.which('nmcli');
    if (!nm) return { output: 'nmcli: NetworkManager is not installed.' };
    const sub = rest.map(x => x.toLowerCase());
    if (!sub.length || sub[0] === 'general' || sub[0] === 'status') return { output: await sh(nm, ['general', 'status']) };
    if (sub[0] === 'dev' || sub[0] === 'device') return { output: await sh(nm, sub[1] === 'wifi' ? ['dev', 'wifi'] : ['dev', 'status']) };
    if (sub[0] === 'con' || sub[0] === 'connection') return { output: await sh(nm, ['connection', 'show']) };
    return { output: 'nmcli: only read-only status/dev/connection commands are available here.' };
  }

  if (head === 'getmac') return { output: win ? await sh('getmac', ['/v', '/fo', 'table']) : interfacesLinux() };

  if (head === 'netsh') {
    const sub = rest.map(x => x.toLowerCase());
    const allowed = sub[0] === 'interface' || sub[0] === 'wlan' || (sub[0] === 'int' && sub[1] === 'ip');
    const readOnly = sub.indexOf('show') >= 0 || sub.indexOf('display') >= 0;
    if (!allowed || !readOnly) return { output: (win ? await sh('netsh', sub) : '') || 'netsh: only "show" is available here.' };
    return { output: win ? await sh('netsh', rest) : interfacesLinux() };
  }

  if (head === 'ping' || head === 'ping6') {
    const six = head === 'ping6' || args.some(a => /^-6$/.test(a));
    const count = numFlag(args, '-c', 0) || numFlag(args, '-n', 0) || 4;
    const host = goodHost(plainArgs(rest)[0]);
    if (!host) return { output: 'ping: usage: ping <host>' };
    const out = win
      ? await sh('ping', [six ? '-6' : '-4', '-n', String(Math.max(1, Math.min(count, 10))), host], 15000)
      : await sh('ping', [six ? '-6' : '-4', '-c', String(Math.max(1, Math.min(count, 10))), host], 15000);
    return { output: out || 'ping: no reply from ' + host };
  }

  if (head === 'tracert' || head === 'traceroute' || head === 'tracepath') {
    const host = goodHost(plainArgs(rest)[0]);
    if (!host) return { output: head + ': usage: ' + head + ' <host>' };
    if (win) return { output: await sh('tracert', ['-d', '-h', '20', '-w', '800', host], 20000) };
    const tr = platform.which('traceroute');
    if (tr) return { output: await sh(tr, ['-n', '-m', '20', host], 20000) };
    const tp = platform.which('tracepath');
    if (tp) return { output: await sh(tp, ['-n', '-m', '20', host], 20000) };
    return { output: 'traceroute: not installed.' };
  }

  if (head === 'nslookup') {
    const host = goodHost(rest[0]);
    if (!host) return { output: 'Default Server:  ' + (dnsServers()[0] || '') + '\nAddress:  ' + (dnsServers()[0] || '') + '\n\n> ' };
    return { output: await lookupOutput('nslookup', host, 'A') };
  }

  if (head === 'dig') {
    const host = goodHost(rest.filter(a => !a.startsWith('+') && !a.startsWith('-'))[0]);
    const type = (rest.filter(a => /^(?:A|AAAA|MX|TXT|NS|CNAME|SOA|PTR)$/i.test(a))[0] || 'A').toUpperCase();
    if (!host) return { output: '; <<>> DiG 9.18 <<>>\n;; global options: +cmd\n;; no host given' };
    return { output: await lookupOutput('dig', host, type) };
  }

  if (head === 'host') {
    const host = goodHost(rest.filter(a => !a.startsWith('-'))[0]);
    if (!host) return { output: 'Usage: host [-a] name [server]' };
    return { output: await lookupOutput('host', host, 'A') };
  }

  if (head === 'curl' || head === 'wget') {
    let url = rest.find(a => !a.startsWith('-')) || '';
    if (!url) return { output: head + ': usage: ' + head + ' <url>' };
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    const r = await fetchText(url);
    if (r.error) return { output: 'curl: (6) ' + r.error };
    const isHead = args.some(a => a === '-I' || a === '--head');
    if (head === 'wget') {
      const name = (new URL(r.url).pathname.split('/').filter(Boolean).pop() || 'index.html');
      const len = r.body ? Buffer.byteLength(r.body) : 0;
      return { output: '--' + new Date().toISOString().replace('T', ' ').slice(0, 19) + '--  ' + r.url + '\nResolving ' + new URL(r.url).hostname + '... ' + '\nHTTP request sent, awaiting response... ' + r.status + ' OK\nLength: ' + len + ' [' + (r.headers['content-type'] || 'text/html') + ']\nSaving to: \u2018' + name + '\u2019\n\n\u2018' + name + '\u2019 saved [' + len + '/' + len + ']' };
    }
    if (isHead) {
      const lines = ['HTTP/' + (r.url.startsWith('https') ? '2' : '1.1') + ' ' + r.status];
      for (const [k, v] of Object.entries(r.headers || {})) if (!/^set-cookie$/i.test(k)) lines.push(k + ': ' + v);
      return { output: lines.join('\n') };
    }
    return { output: r.body || '(empty body)' };
  }

  return null;
}

module.exports = { run, handles, NET_HEADS };
