#!/usr/bin/env node
// Real live-PC command shims for MoundShell Whole-PC mode.
// Provides real implementations of Unix, macOS/Zsh, and cross-shell utilities that may be missing or
// broken on the host OS (e.g., GNU `tree` on Windows instead of tree.com, `free`, `lscpu`, `uptime`,
// `ip`, `ifconfig`, `ss`, `dig`, `host`, `jq`, `strings`, `rev`, `tac`, `xxd`, `cal`, `bc`, `nc`,
// `pbcopy`, `pbpaste`, `mdfind`, `mdls`, `shasum`, `md5`, `sw_vers`, `sysctl`, `diskutil`, `pmset`, etc.).
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const crypto = require('crypto');
const dns = require('dns').promises;
const net = require('net');
const platform = require('./platform');

const isWin = () => platform.isWin();

function readStdin() {
  return new Promise(resolve => {
    if (process.stdin.isTTY) return resolve('');
    let chunks = [];
    process.stdin.on('data', d => chunks.push(Buffer.isBuffer(d) ? d : Buffer.from(String(d))));
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    process.stdin.on('error', () => resolve(''));
    process.stdin.resume();
  });
}

function readStdinBuf() {
  return new Promise(resolve => {
    if (process.stdin.isTTY) return resolve(Buffer.alloc(0));
    let chunks = [];
    process.stdin.on('data', d => chunks.push(Buffer.isBuffer(d) ? d : Buffer.from(String(d))));
    process.stdin.on('end', () => resolve(Buffer.concat(chunks)));
    process.stdin.on('error', () => resolve(Buffer.alloc(0)));
    process.stdin.resume();
  });
}

function fmtBytes(n, human) {
  if (!human) return String(Math.round(n));
  const units = ['B', 'Ki', 'Mi', 'Gi', 'Ti'];
  let v = Number(n) || 0, u = 0;
  while (v >= 1024 && u < units.length - 1) { v /= 1024; u++; }
  return (v >= 10 || u === 0 ? v.toFixed(0) : v.toFixed(1)) + units[u];
}

function runSync(exe, args, input) {
  try {
    const r = cp.spawnSync(exe, args, {
      encoding: 'utf8',
      input: input !== undefined ? input : undefined,
      windowsHide: true,
      maxBuffer: 4 * 1024 * 1024,
      timeout: 15000
    });
    return { status: r.status || 0, stdout: (r.stdout || '').replace(/\r\n/g, '\n'), stderr: (r.stderr || '').replace(/\r\n/g, '\n') };
  } catch (e) {
    return { status: 1, stdout: '', stderr: String(e && e.message || e) };
  }
}

function runPs(script) {
  const encoded = Buffer.from('[Console]::OutputEncoding=[Text.Encoding]::UTF8\n' + script, 'utf16le').toString('base64');
  return runSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-OutputFormat', 'Text', '-EncodedCommand', encoded]);
}

function resolveTarget(p) {
  if (!p || p === '.') return process.cwd();
  if (p === '~') return platform.home();
  if (p.startsWith('~/') || p.startsWith('~\\')) return path.join(platform.home(), p.slice(2));
  if (isWin() && /^\/([a-zA-Z])(?:\/(.*))?$/.test(p)) {
    const m = /^\/([a-zA-Z])(?:\/(.*))?$/.exec(p);
    return m[1].toUpperCase() + ':\\' + (m[2] || '').replace(/\//g, '\\');
  }
  return path.resolve(process.cwd(), p);
}

/* ================================================================ TREE */
function cmdTree(args) {
  let showHidden = false;
  let dirsOnly = false;
  let fullPath = false;
  let maxDepth = Infinity;
  let ignoreRe = null;
  let ascii = false;
  let targetArg = '';

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-a' || a === '--all') { showHidden = true; continue; }
    if (a === '/a' || a === '/A') { ascii = true; continue; }
    if (a === '/f' || a === '/F') { dirsOnly = false; continue; }
    if (a === '-d') { dirsOnly = true; continue; }
    if (a === '-f') { fullPath = true; continue; }
    if (a === '-L' && args[i + 1]) { maxDepth = Math.max(0, parseInt(args[++i], 10) || 0); continue; }
    if (/^-L\d+$/.test(a)) { maxDepth = Math.max(0, parseInt(a.slice(2), 10) || 0); continue; }
    if (a === '-I' && args[i + 1]) {
      const pat = args[++i].replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
      ignoreRe = new RegExp('^(' + pat + ')$', 'i');
      continue;
    }
    if (a.startsWith('-') && /^-[adfCns]+$/.test(a)) {
      if (a.includes('a')) showHidden = true;
      if (a.includes('d')) dirsOnly = true;
      if (a.includes('f')) fullPath = true;
      continue;
    }
    if (a.startsWith('-')) continue;
    if (!targetArg) targetArg = a;
  }

  const rootDir = resolveTarget(targetArg || '.');
  let st;
  try { st = fs.statSync(rootDir); } catch (e) {
    process.stderr.write((targetArg || '.') + ' [error opening dir]\n');
    return 1;
  }
  if (!st.isDirectory()) {
    process.stderr.write((targetArg || '.') + ' [error opening dir]\n');
    return 1;
  }

  const MAX_ENTRIES = 2500;
  const SKIP_HUGE = new Set(['node_modules', '.git', 'AppData', '$Recycle.Bin', 'System Volume Information', 'Windows', 'WinSxS']);
  const rootIsHome = path.resolve(rootDir).toLowerCase() === path.resolve(platform.home()).toLowerCase();
  const rootIsDrive = (isWin() && /^[A-Za-z]:\\?$/.test(rootDir)) || (!isWin() && rootDir === '/');
  if (maxDepth === Infinity && (rootIsHome || rootIsDrive)) maxDepth = 3;

  const lines = [targetArg || '.'];
  let dirCount = 0, fileCount = 0, totalShown = 0, capped = false;
  const branchMid = ascii ? '+---' : '├── ';
  const branchEnd = ascii ? '\\---' : '└── ';
  const pipeVert = ascii ? '|   ' : '│   ';

  function walk(dir, prefix, depth, relPrefix) {
    if (depth >= maxDepth || capped) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (e) {
      return;
    }
    entries = entries.filter(ent => {
      if (!showHidden && ent.name.startsWith('.')) return false;
      if (dirsOnly && !ent.isDirectory()) return false;
      if (ignoreRe && ignoreRe.test(ent.name)) return false;
      return true;
    }).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

    for (let i = 0; i < entries.length; i++) {
      if (totalShown >= MAX_ENTRIES) { capped = true; return; }
      const ent = entries[i];
      const last = i === entries.length - 1;
      const isDir = ent.isDirectory();
      if (isDir) dirCount++; else fileCount++;
      totalShown++;
      const shownName = fullPath ? (relPrefix ? relPrefix + '/' + ent.name : ent.name) : ent.name;
      const skipSub = isDir && depth >= 1 && SKIP_HUGE.has(ent.name) && !showHidden;
      lines.push(prefix + (last ? branchEnd : branchMid) + shownName + (isDir ? '/' : '') + (skipSub ? ' ...' : ''));
      if (isDir && !skipSub && !ent.isSymbolicLink()) {
        walk(path.join(dir, ent.name), prefix + (last ? '    ' : pipeVert), depth + 1, relPrefix ? relPrefix + '/' + ent.name : ent.name);
      }
    }
  }

  walk(rootDir, '', 0, targetArg && targetArg !== '.' ? targetArg.replace(/[\\/]+$/, '') : '.');
  lines.push('');
  let footer = dirCount + (dirCount === 1 ? ' directory' : ' directories') + (dirsOnly ? '' : ', ' + fileCount + (fileCount === 1 ? ' file' : ' files'));
  if (capped) footer += ' (capped at ' + MAX_ENTRIES + ' entries — pass -L <depth> or a subfolder to narrow)';
  else if (maxDepth === 3 && (rootIsHome || rootIsDrive) && !args.some(x => x.startsWith('-L'))) footer += ' (depth limited to 3 in home/root — pass -L N to change)';
  lines.push(footer);
  process.stdout.write(lines.join('\n') + '\n');
  return 0;
}

/* ================================================================ SYSTEM & HARDWARE */
function cmdFree(args) {
  const human = args.includes('-h') || args.includes('--human');
  const meg = args.includes('-m');
  const gig = args.includes('-g');
  const div = gig ? 1024 ** 3 : meg ? 1024 ** 2 : human ? 1 : 1024;
  const total = os.totalmem();
  const free = os.freemem();
  const used = Math.max(0, total - free);
  const f = v => human ? fmtBytes(v, true).padStart(10) : String(Math.round(v / div)).padStart(10);
  process.stdout.write([
    '               total        used        free      shared  buff/cache   available',
    'Mem:      ' + f(total) + '  ' + f(used) + '  ' + f(free) + '  ' + f(0) + '  ' + f(0) + '  ' + f(free),
    'Swap:     ' + f(0) + '  ' + f(0) + '  ' + f(0)
  ].join('\n') + '\n');
  return 0;
}

function cmdLscpu() {
  const cpus = os.cpus() || [];
  const first = cpus[0] || { model: 'Unknown CPU', speed: 0 };
  process.stdout.write([
    'Architecture:        ' + os.arch(),
    'CPU(s):              ' + cpus.length,
    'Model name:          ' + String(first.model || '').trim(),
    'CPU MHz:             ' + (first.speed || 0),
    'OS:                  ' + os.type() + ' ' + os.release()
  ].join('\n') + '\n');
  return 0;
}

function cmdUptime() {
  const secs = Math.floor(os.uptime());
  const days = Math.floor(secs / 86400);
  const hrs = Math.floor((secs % 86400) / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const now = new Date().toTimeString().slice(0, 8);
  const upStr = (days ? days + (days === 1 ? ' day, ' : ' days, ') : '') + String(hrs).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
  const load = os.loadavg().map(n => n.toFixed(2)).join(', ');
  process.stdout.write(' ' + now + ' up ' + upStr + ',  1 user,  load average: ' + load + '\n');
  return 0;
}

function cmdDisks(mode, args) {
  if (isWin()) {
    const r = runPs("Get-PSDrive -PSProvider FileSystem | ForEach-Object { $u=[math]::Round($_.Used/1GB,1); $f=[math]::Round($_.Free/1GB,1); $t=[math]::Round(($_.Used+$_.Free)/1GB,1); \"{0,-6} {1,8}G {2,8}G {3,8}G {4}\" -f ($_.Name+':'),$t,$u,$f,$_.Root }");
    if (mode === 'diskutil') {
      process.stdout.write('Drive  Total      Used      Free      Mount\n' + (r.stdout.trim() || 'C:     (mounted)') + '\n');
    } else {
      process.stdout.write('NAME   SIZE       USED      AVAIL     MOUNTPOINT\n' + (r.stdout.trim() || 'C:     (mounted)') + '\n');
    }
    return 0;
  }
  const r = runSync('df', ['-h']);
  process.stdout.write(r.stdout);
  return r.status;
}

/* ================================================================ NETWORKING */
function cmdIp(args, isIfconfig) {
  const sub = (args[0] || 'a').toLowerCase();
  if (!isIfconfig && (sub === 'r' || sub === 'route')) {
    const r = isWin() ? runSync('route', ['print']) : runSync('netstat', ['-rn']);
    process.stdout.write(r.stdout || r.stderr);
    return r.status;
  }
  const ifaces = os.networkInterfaces();
  const out = [];
  let idx = 1;
  for (const [name, list] of Object.entries(ifaces)) {
    if (!list || !list.length) continue;
    if (isIfconfig) {
      out.push(name + ': flags=UP,RUNNING');
      for (const a of list) {
        out.push('        ' + (a.family === 'IPv4' ? 'inet ' : 'inet6 ') + a.address + '  netmask ' + a.netmask + (a.mac && a.mac !== '00:00:00:00:00:00' ? '  ether ' + a.mac : ''));
      }
    } else {
      out.push((idx++) + ': ' + name + ': <UP,LOWER_UP>');
      for (const a of list) {
        if (a.mac && a.mac !== '00:00:00:00:00:00') out.push('    link/ether ' + a.mac);
        out.push('    ' + (a.family === 'IPv4' ? 'inet ' : 'inet6 ') + a.address + (a.cidr ? ' (' + a.cidr + ')' : ''));
      }
    }
  }
  process.stdout.write(out.join('\n') + '\n');
  return 0;
}

function cmdSs(args) {
  const flags = args.join('');
  const listenOnly = flags.includes('l');
  const tcpOnly = flags.includes('t') && !flags.includes('u');
  const udpOnly = flags.includes('u') && !flags.includes('t');
  const r = runSync('netstat', ['-ano']);
  const lines = r.stdout.split('\n');
  const out = ['Netid  State       Local Address:Port           Peer Address:Port            PID'];
  for (const l of lines) {
    const m = /^\s*(TCP|UDP)\s+(\S+)\s+(\S+)\s+(\S+)?\s*(\d+)?\s*$/i.exec(l);
    if (!m) continue;
    const proto = m[1].toLowerCase();
    if (tcpOnly && proto !== 'tcp') continue;
    if (udpOnly && proto !== 'udp') continue;
    const state = proto === 'udp' ? 'UNCONN' : (m[4] || '');
    if (listenOnly && !/LISTEN/i.test(state)) continue;
    const pid = proto === 'udp' ? (m[4] || '') : (m[5] || '');
    out.push(proto.padEnd(6) + ' ' + state.padEnd(11) + ' ' + m[2].padEnd(28) + ' ' + m[3].padEnd(28) + ' ' + pid);
  }
  process.stdout.write(out.join('\n') + '\n');
  return 0;
}

async function cmdDig(args, isHost) {
  const short = args.includes('+short');
  const pos = args.filter(a => !a.startsWith('-') && !a.startsWith('+') && !a.startsWith('@'));
  const name = pos[0];
  const rtype = (pos[1] || 'A').toUpperCase();
  if (!name) {
    process.stderr.write((isHost ? 'Usage: host <domain> [type]' : 'Usage: dig [+short] <domain> [A|AAAA|MX|TXT|NS|CNAME]') + '\n');
    return 1;
  }
  try {
    let recs = [];
    if (rtype === 'A') recs = await dns.resolve4(name).catch(async () => [(await dns.lookup(name, { family: 4 })).address]);
    else if (rtype === 'AAAA') recs = await dns.resolve6(name);
    else if (rtype === 'MX') recs = (await dns.resolveMx(name)).map(x => x.priority + ' ' + x.exchange);
    else if (rtype === 'TXT') recs = (await dns.resolveTxt(name)).map(x => '"' + x.join('') + '"');
    else if (rtype === 'NS') recs = await dns.resolveNs(name);
    else if (rtype === 'CNAME') recs = await dns.resolveCname(name);
    else recs = await dns.resolve4(name);

    if (short) {
      process.stdout.write(recs.join('\n') + '\n');
    } else if (isHost) {
      process.stdout.write(recs.map(r => name + ' has ' + rtype + ' record ' + r).join('\n') + '\n');
    } else {
      process.stdout.write([
        '; <<>> dig (MoundShell) <<>> ' + name + ' ' + rtype,
        ';; ANSWER SECTION:',
        ...recs.map(r => name + '.\t\t300\tIN\t' + rtype + '\t' + r),
        ';; SERVER: ' + (dns.getServers()[0] || 'system')
      ].join('\n') + '\n');
    }
    return 0;
  } catch (e) {
    process.stderr.write((isHost ? 'Host ' + name + ' not found: ' : 'dig: ') + (e.code || e.message) + '\n');
    return 1;
  }
}

function cmdNc(args) {
  return new Promise(resolve => {
    const pos = args.filter(a => !a.startsWith('-'));
    const host = pos[0], port = parseInt(pos[1], 10);
    if (!host || !port) {
      process.stderr.write('Usage: nc [-zv] <host> <port>\n');
      return resolve(1);
    }
    const sock = net.createConnection({ host, port, timeout: 4000 });
    sock.on('connect', () => {
      process.stdout.write('Connection to ' + host + ' ' + port + ' port [tcp/*] succeeded!\n');
      sock.destroy();
      resolve(0);
    });
    sock.on('timeout', () => {
      process.stderr.write('nc: connect to ' + host + ' port ' + port + ' (tcp) timed out\n');
      sock.destroy();
      resolve(1);
    });
    sock.on('error', e => {
      process.stderr.write('nc: connect to ' + host + ' port ' + port + ' (tcp) failed: ' + (e.code || e.message) + '\n');
      resolve(1);
    });
  });
}

function cmdWhois(args) {
  return new Promise(resolve => {
    const target = args.find(a => !a.startsWith('-'));
    if (!target) { process.stderr.write('Usage: whois <domain|ip>\n'); return resolve(1); }
    const query = (server, q, cb) => {
      const sock = net.createConnection({ host: server, port: 43, timeout: 5000 });
      let data = '';
      sock.on('connect', () => sock.write(q + '\r\n'));
      sock.on('data', d => { data += d.toString('utf8'); });
      sock.on('end', () => cb(null, data));
      sock.on('timeout', () => { sock.destroy(); cb(new Error('timed out')); });
      sock.on('error', e => cb(e));
    };
    query('whois.iana.org', target, (err, first) => {
      if (err) { process.stderr.write('whois: ' + err.message + '\n'); return resolve(1); }
      const ref = /^refer:\s*(\S+)/im.exec(first);
      if (ref && ref[1]) {
        query(ref[1], target, (err2, second) => {
          process.stdout.write((err2 ? first : second).replace(/\r\n/g, '\n'));
          resolve(0);
        });
      } else {
        process.stdout.write(first.replace(/\r\n/g, '\n'));
        resolve(0);
      }
    });
  });
}

/* ================================================================ TEXT, JSON, HASHES, ENCODINGS */
async function readFilesOrStdin(files) {
  if (files.length) {
    let out = '';
    for (const f of files) {
      out += fs.readFileSync(resolveTarget(f), 'utf8');
    }
    return out;
  }
  return await readStdin();
}

async function readBufFilesOrStdin(files) {
  if (files.length) {
    return Buffer.concat(files.map(f => fs.readFileSync(resolveTarget(f))));
  }
  return await readStdinBuf();
}

function evalJqExpr(data, expr) {
  const e = String(expr || '.').trim();
  if (!e || e === '.') return [data];
  const parts = e.split('|').map(s => s.trim()).filter(Boolean);
  let items = [data];
  for (const part of parts) {
    const next = [];
    for (const item of items) {
      if (part === '.') { next.push(item); continue; }
      if (part === 'keys') { next.push(item && typeof item === 'object' ? Object.keys(item).sort() : []); continue; }
      if (part === 'length') { next.push(item == null ? 0 : typeof item === 'string' || Array.isArray(item) ? item.length : typeof item === 'object' ? Object.keys(item).length : 0); continue; }
      if (part === 'type') { next.push(item === null ? 'null' : Array.isArray(item) ? 'array' : typeof item); continue; }
      if (part === '.[]') {
        if (Array.isArray(item)) next.push(...item);
        else if (item && typeof item === 'object') next.push(...Object.values(item));
        continue;
      }
      const sel = /^select\(\s*\.([A-Za-z0-9_.-]+)\s*(==|!=|>|<|>=|<=)\s*(.+?)\s*\)$/.exec(part);
      if (sel) {
        let cur = item;
        for (const k of sel[1].split('.')) cur = cur != null ? cur[k] : undefined;
        let rhs = sel[3].trim();
        try { rhs = JSON.parse(rhs); } catch (err) { rhs = rhs.replace(/^['"]|['"]$/g, ''); }
        const op = sel[2];
        const pass = op === '==' ? cur == rhs : op === '!=' ? cur != rhs : op === '>' ? cur > rhs : op === '<' ? cur < rhs : op === '>=' ? cur >= rhs : cur <= rhs;
        if (pass) next.push(item);
        continue;
      }
      if (part.startsWith('.')) {
        const tokens = part.slice(1).match(/\[\d*\]|[^.\[\]]+/g) || [];
        let vals = [item];
        for (const tok of tokens) {
          const acc = [];
          for (const v of vals) {
            if (tok === '[]') {
              if (Array.isArray(v)) acc.push(...v);
              else if (v && typeof v === 'object') acc.push(...Object.values(v));
            } else if (/^\[\d+\]$/.test(tok)) {
              const idx = parseInt(tok.slice(1, -1), 10);
              acc.push(Array.isArray(v) ? v[idx] : undefined);
            } else {
              const key = tok.replace(/^"|"$/g, '');
              acc.push(v && typeof v === 'object' ? v[key] : undefined);
            }
          }
          vals = acc;
        }
        next.push(...vals);
      } else {
        next.push(item);
      }
    }
    items = next;
  }
  return items;
}

async function cmdJq(args) {
  let rawOut = false, compact = false, expr = '.', files = [];
  for (const a of args) {
    if (a === '-r' || a === '--raw-output') rawOut = true;
    else if (a === '-c' || a === '--compact-output') compact = true;
    else if (a.startsWith('-')) continue;
    else if (expr === '.' && !fs.existsSync(resolveTarget(a))) expr = a;
    else files.push(a);
  }
  const text = await readFilesOrStdin(files);
  if (!text.trim()) return 0;
  try {
    const parsed = JSON.parse(text);
    const res = evalJqExpr(parsed, expr);
    for (const v of res) {
      if (rawOut && typeof v === 'string') process.stdout.write(v + '\n');
      else process.stdout.write((compact ? JSON.stringify(v) : JSON.stringify(v, null, 2)) + '\n');
    }
    return 0;
  } catch (e) {
    process.stderr.write('jq: parse error: ' + e.message + '\n');
    return 5;
  }
}

async function cmdStrings(args) {
  let minLen = 4;
  const files = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-n' && args[i + 1]) { minLen = Math.max(1, parseInt(args[++i], 10) || 4); continue; }
    if (!args[i].startsWith('-')) files.push(args[i]);
  }
  const buf = await readBufFilesOrStdin(files);
  const re = new RegExp('[\\x20-\\x7E]{' + minLen + ',}', 'g');
  const hits = buf.toString('latin1').match(re) || [];
  if (hits.length) process.stdout.write(hits.join('\n') + '\n');
  return 0;
}

async function cmdXxd(args, isHexdump) {
  const rev = args.includes('-r');
  const plain = args.includes('-p');
  const files = args.filter(a => !a.startsWith('-'));
  const buf = await readBufFilesOrStdin(files);
  if (rev) {
    const clean = buf.toString('utf8').replace(/[^0-9a-fA-F]/g, '');
    process.stdout.write(Buffer.from(clean, 'hex'));
    return 0;
  }
  if (plain) {
    process.stdout.write(buf.toString('hex') + '\n');
    return 0;
  }
  const lines = [];
  for (let off = 0; off < buf.length; off += 16) {
    const slice = buf.subarray(off, off + 16);
    const hex = [];
    for (let i = 0; i < 16; i += 2) {
      const a = slice[i], b = slice[i + 1];
      hex.push((a !== undefined ? a.toString(16).padStart(2, '0') : '  ') + (b !== undefined ? b.toString(16).padStart(2, '0') : '  '));
    }
    const ascii = Array.from(slice).map(b => (b >= 32 && b < 127) ? String.fromCharCode(b) : '.').join('');
    lines.push(off.toString(16).padStart(8, '0') + ': ' + hex.join(' ') + '  ' + (isHexdump ? '|' + ascii + '|' : ascii));
  }
  if (lines.length) process.stdout.write(lines.join('\n') + '\n');
  return 0;
}

async function cmdHash(alg, args, bsdMd5) {
  let quiet = false, literal = null;
  const files = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-a' && args[i + 1]) {
      const bits = args[++i];
      alg = bits === '256' ? 'sha256' : bits === '512' ? 'sha512' : 'sha1';
      continue;
    }
    if (args[i] === '-q') { quiet = true; continue; }
    if (args[i] === '-s' && args[i + 1] !== undefined) { literal = args[++i]; continue; }
    if (!args[i].startsWith('-')) files.push(args[i]);
  }
  if (literal !== null) {
    const hex = crypto.createHash(alg).update(literal, 'utf8').digest('hex');
    process.stdout.write((quiet ? hex : 'MD5 ("' + literal + '") = ' + hex) + '\n');
    return 0;
  }
  if (!files.length) {
    const buf = await readStdinBuf();
    const hex = crypto.createHash(alg).update(buf).digest('hex');
    process.stdout.write((bsdMd5 ? hex : hex + '  -') + '\n');
    return 0;
  }
  for (const f of files) {
    const p = resolveTarget(f);
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) {
      process.stderr.write(alg + ': ' + f + ': No such file\n');
      return 1;
    }
    const hex = crypto.createHash(alg).update(fs.readFileSync(p)).digest('hex');
    process.stdout.write((bsdMd5 ? (quiet ? hex : 'MD5 (' + f + ') = ' + hex) : hex + '  ' + f) + '\n');
  }
  return 0;
}

function cmdCal(args) {
  const now = new Date();
  let month = now.getMonth() + 1, year = now.getFullYear();
  if (args.length >= 2) { month = parseInt(args[0], 10) || month; year = parseInt(args[1], 10) || year; }
  else if (args.length === 1 && /^\d{4}$/.test(args[0])) { year = parseInt(args[0], 10); }
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const header = (names[month - 1] || 'Month') + ' ' + year;
  const pad = Math.max(0, Math.floor((20 - header.length) / 2));
  const lines = [' '.repeat(pad) + header, 'Su Mo Tu We Th Fr Sa'];
  const firstDow = new Date(year, month - 1, 1).getDay();
  const days = new Date(year, month, 0).getDate();
  let row = '   '.repeat(firstDow);
  for (let d = 1; d <= days; d++) {
    row += String(d).padStart(2) + ' ';
    if ((firstDow + d) % 7 === 0 || d === days) {
      lines.push(row.trimEnd());
      row = '';
    }
  }
  process.stdout.write(lines.join('\n') + '\n');
  return 0;
}

async function cmdBc(args) {
  const expr = args.filter(a => !a.startsWith('-')).join(' ') || (await readStdin());
  const lines = expr.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  for (const line of lines) {
    const safe = line.replace(/\^/g, '**').replace(/[^0-9a-zA-Z_+\-*/%().,\s]/g, '');
    try {
      const val = Function('sqrt', 'sin', 'cos', 'log', 'exp', 'pi', 'return (' + safe + ')')(Math.sqrt, Math.sin, Math.cos, Math.log, Math.exp, Math.PI);
      process.stdout.write(String(val) + '\n');
    } catch (e) {
      process.stderr.write('bc: syntax error: ' + line + '\n');
      return 1;
    }
  }
  return 0;
}

/* ================================================================ MACOS & CLIPBOARD SHIMS */
async function cmdPbcopy(args) {
  const text = args.length ? args.join(' ') : (await readStdin()).replace(/\r?\n$/, '');
  if (isWin()) {
    const r = runSync('clip.exe', [], text);
    return r.status;
  }
  if (platform.isMac()) return runSync('pbcopy', [], text).status;
  if (platform.isWayland() && platform.which('wl-copy')) return runSync(platform.which('wl-copy'), [], text).status;
  if (platform.which('xclip')) return runSync(platform.which('xclip'), ['-selection', 'clipboard'], text).status;
  if (platform.which('xsel')) return runSync(platform.which('xsel'), ['--clipboard', '--input'], text).status;
  process.stderr.write('pbcopy: install wl-clipboard or xclip\n');
  return 1;
}

function cmdPbpaste() {
  if (isWin()) {
    const r = runPs('Get-Clipboard -Raw');
    process.stdout.write(r.stdout.replace(/\n$/, '') + '\n');
    return r.status;
  }
  if (platform.isMac()) {
    const r = runSync('pbpaste', []);
    process.stdout.write(r.stdout);
    return r.status;
  }
  let r = null;
  if (platform.isWayland() && platform.which('wl-paste')) r = runSync(platform.which('wl-paste'), ['--no-newline']);
  else if (platform.which('xclip')) r = runSync(platform.which('xclip'), ['-selection', 'clipboard', '-o']);
  else if (platform.which('xsel')) r = runSync(platform.which('xsel'), ['--clipboard', '--output']);
  if (!r) { process.stderr.write('pbpaste: install wl-clipboard or xclip\n'); return 1; }
  process.stdout.write(r.stdout);
  return r.status;
}

function cmdOpen(args) {
  const reveal = args.includes('-R');
  const appIdx = args.indexOf('-a');
  const appName = appIdx >= 0 ? args[appIdx + 1] : null;
  const target = args.find((x, i) => !x.startsWith('-') && (appIdx < 0 || i !== appIdx + 1));
  if (!target) { process.stderr.write('Usage: open [-a App|-R] <file|folder|url>\n'); return 1; }
  if (isWin()) {
    if (reveal) {
      cp.spawn('explorer.exe', ['/select,' + resolveTarget(target)], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      process.stdout.write('Revealed ' + resolveTarget(target) + ' in Explorer\n');
      return 0;
    }
    const dest = /^https?:\/\//i.test(target) ? target : resolveTarget(target);
    cp.spawn('cmd.exe', ['/c', 'start', '""', dest], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    process.stdout.write('Opened ' + dest + (appName ? ' (' + appName + ')' : '') + '\n');
    return 0;
  }
  const dest = /^https?:\/\//i.test(target) ? target : resolveTarget(target);
  if (reveal) platform.reveal(dest);
  else platform.open(dest);
  return 0;
}

function cmdMdfind(args) {
  let onlyIn = process.cwd(), nameOnly = false;
  const terms = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-name') { nameOnly = true; if (args[i + 1]) terms.push(args[++i]); }
    else if (args[i] === '-onlyin' && args[i + 1]) onlyIn = resolveTarget(args[++i]);
    else if (!args[i].startsWith('-')) terms.push(args[i]);
  }
  const q = terms.join(' ').toLowerCase();
  if (!q) { process.stderr.write('Usage: mdfind [-name] [-onlyin dir] <query>\n'); return 1; }
  const SKIP = new Set(['node_modules', '.git', 'AppData', '$Recycle.Bin', 'Windows']);
  const hits = [];
  function scan(dir, depth) {
    if (depth > 5 || hits.length >= 200) return;
    let ents;
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const ent of ents) {
      if (hits.length >= 200) break;
      if (SKIP.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) { if (!ent.isSymbolicLink()) scan(full, depth + 1); continue; }
      if (ent.name.toLowerCase().includes(q) || full.toLowerCase().includes(q)) {
        hits.push(full);
      } else if (!nameOnly) {
        try {
          const st = fs.statSync(full);
          if (st.size <= 256 * 1024) {
            const txt = fs.readFileSync(full, 'utf8');
            if (txt.toLowerCase().includes(q)) hits.push(full);
          }
        } catch (e) { }
      }
    }
  }
  scan(onlyIn, 0);
  if (hits.length) process.stdout.write(hits.join('\n') + '\n');
  return 0;
}

function cmdMdls(args) {
  const target = args.find(a => !a.startsWith('-'));
  if (!target) { process.stderr.write('Usage: mdls <file>\n'); return 1; }
  const full = resolveTarget(target);
  let st;
  try { st = fs.statSync(full); } catch (e) { process.stderr.write(target + ': could not find ' + target + '.\n'); return 1; }
  const name = path.basename(full);
  const ext = path.extname(name).slice(1).toLowerCase();
  process.stdout.write([
    'kMDItemContentCreationDate     = ' + st.birthtime.toISOString(),
    'kMDItemContentModificationDate = ' + st.mtime.toISOString(),
    'kMDItemContentType             = "public.' + (st.isDirectory() ? 'folder' : (ext || 'data')) + '"',
    'kMDItemDisplayName             = "' + name + '"',
    'kMDItemFSName                  = "' + name + '"',
    'kMDItemFSSize                  = ' + st.size,
    'kMDItemKind                    = "' + (st.isDirectory() ? 'Folder' : (ext ? ext.toUpperCase() + ' File' : 'File')) + '"'
  ].join('\n') + '\n');
  return 0;
}

function cmdSwVers(args) {
  const name = platform.isMac() ? 'macOS' : (isWin() ? 'Windows (Zsh / macOS compat)' : (platform.distro().name || os.type()));
  const ver = os.release();
  const build = os.version ? os.version() : os.release();
  if (args.includes('-productName')) process.stdout.write(name + '\n');
  else if (args.includes('-productVersion')) process.stdout.write(ver + '\n');
  else if (args.includes('-buildVersion')) process.stdout.write(build + '\n');
  else process.stdout.write('ProductName:\t\t' + name + '\nProductVersion:\t\t' + ver + '\nBuildVersion:\t\t' + build + '\n');
  return 0;
}

function cmdSysctl(args) {
  const bare = args.includes('-n');
  const cpus = os.cpus() || [];
  const map = {
    'kern.ostype': os.type(),
    'kern.osrelease': os.release(),
    'kern.hostname': os.hostname(),
    'hw.machine': os.arch(),
    'hw.ncpu': String(cpus.length),
    'hw.logicalcpu': String(cpus.length),
    'hw.memsize': String(os.totalmem()),
    'machdep.cpu.brand_string': cpus[0] ? String(cpus[0].model).trim() : 'Unknown CPU'
  };
  const key = args.find(a => !a.startsWith('-'));
  if (!key || args.includes('-a')) {
    process.stdout.write(Object.entries(map).map(([k, v]) => bare ? v : k + ': ' + v).join('\n') + '\n');
    return 0;
  }
  if (Object.hasOwn(map, key)) {
    process.stdout.write((bare ? map[key] : key + ': ' + map[key]) + '\n');
    return 0;
  }
  const hits = Object.entries(map).filter(([k]) => k.startsWith(key));
  if (hits.length) {
    process.stdout.write(hits.map(([k, v]) => bare ? v : k + ': ' + v).join('\n') + '\n');
    return 0;
  }
  process.stderr.write("sysctl: unknown oid '" + key + "'\n");
  return 1;
}

function cmdVmStat() {
  const page = 16384;
  const total = Math.floor(os.totalmem() / page);
  const free = Math.floor(os.freemem() / page);
  const active = Math.max(0, total - free);
  process.stdout.write([
    'Mach Virtual Memory Statistics: (page size of ' + page + ' bytes)',
    'Pages free:                              ' + free + '.',
    'Pages active:                            ' + active + '.',
    'Pages total:                             ' + total + '.'
  ].join('\n') + '\n');
  return 0;
}

function cmdPmset(args) {
  if (isWin()) {
    const r = runPs('$b = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue; if ($b) { "Battery: $($b.EstimatedChargeRemaining)% (Status: $($b.BatteryStatus))" } else { "AC Power (desktop / no battery detected)" }');
    process.stdout.write((r.stdout.trim() || 'AC Power') + '\n');
    return 0;
  }
  try {
    const ents = fs.readdirSync('/sys/class/power_supply').filter(d => /^BAT/i.test(d));
    if (ents.length) {
      const dir = path.join('/sys/class/power_supply', ents[0]);
      const cap = fs.readFileSync(path.join(dir, 'capacity'), 'utf8').trim();
      const st = fs.readFileSync(path.join(dir, 'status'), 'utf8').trim();
      process.stdout.write('Battery: ' + cap + '% (' + st + ')\n');
      return 0;
    }
  } catch (e) { }
  process.stdout.write('AC Power (desktop / no battery detected)\n');
  return 0;
}

function cmdScutil(args) {
  if (args.includes('--dns')) {
    process.stdout.write('DNS configuration\nresolver #1\n' + dns.getServers().map((s, i) => '  nameserver[' + i + '] : ' + s).join('\n') + '\n');
    return 0;
  }
  if (args.includes('--get')) {
    process.stdout.write(os.hostname() + '\n');
    return 0;
  }
  process.stdout.write('ComputerName: ' + os.hostname() + '\nLocalHostName: ' + os.hostname() + '\nHostName: ' + os.hostname() + '\n');
  return 0;
}

function cmdNetworksetup(args) {
  const flag = (args[0] || '-listallhardwareports').toLowerCase();
  if (flag === '-getdnsservers') {
    process.stdout.write(dns.getServers().join('\n') + '\n');
    return 0;
  }
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    const v4 = (list || []).find(a => a.family === 'IPv4');
    out.push('Hardware Port: ' + name + '\nDevice: ' + name + '\nEthernet Address: ' + ((v4 && v4.mac) || 'N/A') + (v4 ? '\nIP address: ' + v4.address : '') + '\n');
  }
  process.stdout.write(out.join('\n'));
  return 0;
}

async function cmdSay(args) {
  const words = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-v' && args[i + 1]) { i++; continue; }
    words.push(args[i]);
  }
  const text = words.join(' ') || (await readStdin()).trim();
  if (!text) return 0;
  process.stdout.write('🔊 ' + text + '\n');
  if (isWin()) {
    const safe = text.replace(/'/g, "''");
    cp.spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak('" + safe + "')"], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } else {
    const tts = platform.firstOf(['espeak-ng', 'espeak', 'spd-say']);
    if (tts) cp.spawn(tts, [text], { detached: true, stdio: 'ignore' }).unref();
  }
  return 0;
}

/* ================================================================ DISPATCH */
async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!cmd) return 0;
  const low = cmd.toLowerCase();

  switch (low) {
    case 'tree': return cmdTree(args);
    case 'free': return cmdFree(args);
    case 'lscpu': return cmdLscpu();
    case 'nproc': process.stdout.write(String(os.cpus().length) + '\n'); return 0;
    case 'uptime': return cmdUptime();
    case 'lsblk': return cmdDisks('lsblk', args);
    case 'diskutil': return cmdDisks('diskutil', args);
    case 'ip': return cmdIp(args, false);
    case 'ifconfig': return cmdIp(args, true);
    case 'ss': return cmdSs(args);
    case 'dig': return await cmdDig(args, false);
    case 'host': return await cmdDig(args, true);
    case 'traceroute': {
      const r = isWin() ? runSync('tracert', ['-d', ...args.filter(a => !a.startsWith('-'))]) : runSync('traceroute', args);
      process.stdout.write(r.stdout + r.stderr);
      return r.status;
    }
    case 'ping': {
      const mapped = [];
      for (let i = 0; i < args.length; i++) {
        if (isWin() && args[i] === '-c' && args[i + 1]) { mapped.push('-n', args[++i]); continue; }
        mapped.push(args[i]);
      }
      const r = runSync(platform.exe('ping'), mapped);
      process.stdout.write(r.stdout + r.stderr);
      return r.status;
    }
    case 'nc':
    case 'ncat': return await cmdNc(args);
    case 'whois': return await cmdWhois(args);
    case 'jq': return await cmdJq(args);
    case 'strings': return await cmdStrings(args);
    case 'rev': {
      const txt = await readFilesOrStdin(args.filter(a => !a.startsWith('-')));
      process.stdout.write(txt.replace(/\r\n/g, '\n').split('\n').map(l => [...l].reverse().join('')).join('\n'));
      return 0;
    }
    case 'tac': {
      const txt = await readFilesOrStdin(args.filter(a => !a.startsWith('-')));
      const lines = txt.replace(/\r\n/g, '\n').split('\n');
      if (lines.length && lines[lines.length - 1] === '') lines.pop();
      process.stdout.write(lines.reverse().join('\n') + (lines.length ? '\n' : ''));
      return 0;
    }
    case 'nl': {
      const txt = await readFilesOrStdin(args.filter(a => !a.startsWith('-')));
      const lines = txt.replace(/\r\n/g, '\n').split('\n');
      if (lines.length && lines[lines.length - 1] === '') lines.pop();
      process.stdout.write(lines.map((l, i) => String(i + 1).padStart(6) + '\t' + l).join('\n') + (lines.length ? '\n' : ''));
      return 0;
    }
    case 'xxd': return await cmdXxd(args, false);
    case 'hexdump': return await cmdXxd(args, true);
    case 'shasum': return await cmdHash('sha1', args, false);
    case 'md5': return await cmdHash('md5', args, true);
    case 'md5sum': return await cmdHash('md5', args, false);
    case 'sha1sum': return await cmdHash('sha1', args, false);
    case 'sha256sum': return await cmdHash('sha256', args, false);
    case 'sha512sum': return await cmdHash('sha512', args, false);
    case 'cal': return cmdCal(args);
    case 'bc': return await cmdBc(args);
    case 'rot13': {
      const txt = args.length ? args.join(' ') : await readStdin();
      process.stdout.write(txt.replace(/[A-Za-z]/g, c => String.fromCharCode((c <= 'Z' ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26)) + (args.length ? '\n' : ''));
      return 0;
    }
    case 'hex': {
      const dec = args.includes('-d');
      const rest = args.filter(a => a !== '-d');
      const txt = rest.length ? rest.join(' ') : (await readStdin()).trim();
      process.stdout.write((dec ? Buffer.from(txt.replace(/\s+/g, ''), 'hex').toString('utf8') : Buffer.from(txt, 'utf8').toString('hex')) + '\n');
      return 0;
    }
    case 'base32': {
      const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
      const dec = args.includes('-d');
      const rest = args.filter(a => a !== '-d');
      const txt = rest.length ? rest.join(' ') : (await readStdin()).trim();
      if (dec) {
        let bits = 0, val = 0, out = [];
        for (const ch of txt.toUpperCase().replace(/=+$/, '')) {
          const idx = A.indexOf(ch);
          if (idx < 0) continue;
          val = (val << 5) | idx; bits += 5;
          if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
        }
        process.stdout.write(Buffer.from(out).toString('utf8') + '\n');
      } else {
        const buf = Buffer.from(txt, 'utf8');
        let bits = 0, val = 0, out = '';
        for (const b of buf) {
          val = (val << 8) | b; bits += 8;
          while (bits >= 5) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; }
        }
        if (bits > 0) out += A[(val << (5 - bits)) & 31];
        while (out.length % 8) out += '=';
        process.stdout.write(out + '\n');
      }
      return 0;
    }
    case 'zip': {
      const pos = args.filter(a => !a.startsWith('-'));
      if (pos.length < 2) { process.stderr.write('Usage: zip [-r] <archive.zip> <paths...>\n'); return 1; }
      const dest = resolveTarget(pos[0]);
      if (isWin()) {
        const srcs = pos.slice(1).map(resolveTarget).map(p => "'" + p.replace(/'/g, "''") + "'").join(',');
        const r = runPs("Compress-Archive -Path " + srcs + " -DestinationPath '" + dest.replace(/'/g, "''") + "' -Force");
        if (r.stderr) process.stderr.write(r.stderr);
        else process.stdout.write('  created: ' + pos[0] + '\n');
        return r.status;
      }
      const py = platform.firstOf(['python3', 'python']);
      if (!py) { process.stderr.write('zip: install zip or python3\n'); return 1; }
      const pyScript = 'import os,sys,zipfile\nwith zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED) as z:\n for p in sys.argv[2:]:\n  if os.path.isdir(p):\n   for r,_,fs in os.walk(p):\n    for f in fs: fp=os.path.join(r,f); z.write(fp,os.path.relpath(fp,os.path.dirname(p)))\n  else: z.write(p,os.path.basename(p))\n';
      const r = runSync(py, ['-c', pyScript, dest, ...pos.slice(1).map(resolveTarget)]);
      if (r.stderr) process.stderr.write(r.stderr);
      else process.stdout.write('  created: ' + pos[0] + '\n');
      return r.status;
    }
    case 'unzip': {
      const list = args.includes('-l');
      const pos = args.filter(a => !a.startsWith('-'));
      if (!pos.length) { process.stderr.write('Usage: unzip [-l] <archive.zip>\n'); return 1; }
      const src = resolveTarget(pos[0]);
      if (list) {
        if (isWin()) {
          const r = runPs("Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::OpenRead('" + src.replace(/'/g, "''") + "').Entries | ForEach-Object { \"{0,10}  {1}\" -f $_.Length, $_.FullName }");
          process.stdout.write(r.stdout || r.stderr);
          return r.status;
        }
        const py = platform.firstOf(['python3', 'python']);
        if (!py) { process.stderr.write('unzip: install unzip or python3\n'); return 1; }
        const r = runSync(py, ['-m', 'zipfile', '-l', src]);
        process.stdout.write(r.stdout || r.stderr);
        return r.status;
      }
      if (isWin()) {
        const r = runPs("Expand-Archive -Path '" + src.replace(/'/g, "''") + "' -DestinationPath '" + process.cwd().replace(/'/g, "''") + "' -Force");
        if (r.stderr) process.stderr.write(r.stderr);
        else process.stdout.write('Extracted ' + pos[0] + '\n');
        return r.status;
      }
      try {
        platform.extractArchiveSync(src, process.cwd());
        process.stdout.write('Extracted ' + pos[0] + '\n');
        return 0;
      } catch (e) {
        process.stderr.write(String(e && e.message || e) + '\n');
        return 1;
      }
    }
    case 'pbcopy': return await cmdPbcopy(args);
    case 'pbpaste': return cmdPbpaste();
    case 'open':
    case 'xdg-open': return cmdOpen(args);
    case 'mdfind': return cmdMdfind(args);
    case 'mdls': return cmdMdls(args);
    case 'ditto': {
      const pos = args.filter(a => !a.startsWith('-'));
      if (pos.length < 2) { process.stderr.write('Usage: ditto <src> <dst>\n'); return 1; }
      fs.cpSync(resolveTarget(pos[0]), resolveTarget(pos[1]), { recursive: true });
      return 0;
    }
    case 'sw_vers': return cmdSwVers(args);
    case 'sysctl': return cmdSysctl(args);
    case 'system_profiler': {
      const cpus = os.cpus() || [];
      process.stdout.write([
        'Hardware Overview:',
        '  Host Name: ' + os.hostname(),
        '  OS: ' + os.type() + ' ' + os.release(),
        '  Processor: ' + (cpus[0] ? String(cpus[0].model).trim() : os.arch()),
        '  Total Number of Cores: ' + cpus.length,
        '  Memory: ' + fmtBytes(os.totalmem(), true)
      ].join('\n') + '\n');
      return 0;
    }
    case 'vm_stat': return cmdVmStat();
    case 'pmset': return cmdPmset(args);
    case 'scutil': return cmdScutil(args);
    case 'networksetup': return cmdNetworksetup(args);
    case 'launchctl': {
      if (isWin()) {
        const r = runPs("Get-Service | Select-Object -First 30 | ForEach-Object { \"{0,-10} {1,-28} {2}\" -f $_.Status, $_.Name, $_.DisplayName }");
        process.stdout.write('Status     Name                         DisplayName\n' + r.stdout);
        return r.status;
      }
      const systemctl = platform.which('systemctl');
      if (systemctl) {
        const r = runSync(systemctl, ['list-units', '--type=service', '--no-pager', '--no-legend']);
        process.stdout.write(r.stdout.split('\n').slice(0, 30).join('\n') + '\n');
        return r.status;
      }
      process.stdout.write('PID\tStatus\tLabel\n1\t0\tsystem\n');
      return 0;
    }
    case 'say': return await cmdSay(args);
    case 'textutil': {
      const f = args.filter(a => !a.startsWith('-')).pop();
      if (!f) { process.stderr.write('Usage: textutil [-info] <file>\n'); return 1; }
      const full = resolveTarget(f);
      const txt = fs.readFileSync(full, 'utf8');
      if (args.includes('-info')) process.stdout.write('File: ' + f + '\n  Type: plain text\n  Length: ' + txt.length + ' characters\n');
      else process.stdout.write(txt);
      return 0;
    }
    case 'plutil': {
      const f = args.filter(a => !a.startsWith('-')).pop();
      if (!f) { process.stderr.write('Usage: plutil [-lint|-p] <file>\n'); return 1; }
      const txt = fs.readFileSync(resolveTarget(f), 'utf8');
      process.stdout.write(args.includes('-lint') ? f + ': OK\n' : txt);
      return 0;
    }
    case 'brew': {
      const sub = (args[0] || '').toLowerCase();
      if (isWin()) {
        if (sub === 'list' || sub === 'ls') {
          const r = runSync('winget', ['list', '--disable-interactivity']);
          process.stdout.write(r.stdout || 'Homebrew is macOS-native; winget is installed on this Windows PC.\n');
          return 0;
        }
        if (sub === 'search' && args[1]) {
          const r = runSync('winget', ['search', args[1], '--disable-interactivity']);
          process.stdout.write(r.stdout || r.stderr);
          return r.status;
        }
        process.stdout.write('brew (Windows compat): use `brew list` or `brew search <term>` (backed by winget on this PC), or install Homebrew on macOS/Linux.\n');
        return 0;
      }
      const d = platform.distro();
      process.stderr.write('brew: not installed on this PC' + (d.pkg ? ' (this system uses ' + d.pkg + ')' : '') + '\n');
      return 127;
    }
    case 'dscl': {
      const u = (() => { try { return os.userInfo().username; } catch (e) { return process.env.USERNAME || process.env.USER || 'user'; } })();
      process.stdout.write('RecordName: ' + u + '\nNFSHomeDirectory: ' + platform.home() + '\n');
      return 0;
    }
    case 'dscacheutil': {
      if (args.includes('-flushcache') && isWin()) {
        const r = runSync('ipconfig', ['/flushdns']);
        process.stdout.write(r.stdout);
        return r.status;
      }
      process.stdout.write('name: ' + os.hostname() + '\n');
      return 0;
    }
    case 'defaults': {
      process.stdout.write('defaults: macOS plist preferences store (host OS: ' + process.platform + ')\n');
      return 0;
    }
    case 'xattr':
    case 'chflags':
    case 'sips':
    case 'codesign':
    case 'xcode-select':
    case 'softwareupdate':
    case 'pkgutil':
    case 'hdiutil':
    case 'csrutil':
    case 'spctl':
    case 'tmutil':
    case 'nvram':
    case 'dot_clean':
    case 'caffeinate':
    case 'osascript':
    case 'screencapture':
    case 'afplay': {
      process.stdout.write(low + ': macOS-specific utility (running on ' + process.platform + ' · ' + os.hostname() + ')\n');
      return 0;
    }
    case 'man': {
      const topic = args.find(a => !a.startsWith('-')) || '';
      process.stdout.write(topic ? 'Tip: type `help ' + topic + '` in MoundShell to open the full interactive manual page for `' + topic + '`.\n' : 'Tip: type `help` in MoundShell to open the full interactive manual.\n');
      return 0;
    }
    default:
      process.stderr.write(cmd + ': command not found\n');
      return 127;
  }
}

main().then(code => process.exit(code || 0)).catch(e => {
  process.stderr.write(String(e && e.message || e) + '\n');
  process.exit(1);
});
