// PC commands: open an app from the Start menu / desktop entries, volume, lock, screenshot, OCR, wallpaper, clipboard, power & status.
// Each action is confirmed by the user in the web app before it is sent here.
'use strict';
const fs = require('fs');
const os = require('os');
const cp = require('child_process');
const path = require('path');
const platform = require('./platform');

const ROOT = path.join(__dirname, '..');
let appCache = { at: 0, list: [], plat: '' };

const ps = (cmd, ms = 20000) => new Promise(res => cp.execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmd], { windowsHide: true, timeout: ms, maxBuffer: 8e6 }, (e, out) => res(e ? '' : String(out))));

function runCmd(cmd, args, opts) {
  const o = Object.assign({ windowsHide: true, timeout: 15000, maxBuffer: 8e6 }, opts || {});
  return new Promise(res => {
    try {
      const p = cp.execFile(cmd, args || [], o, (err, stdout, stderr) => {
        res({ ok: !err, code: err ? (err.code || 1) : 0, stdout: String(stdout || ''), stderr: String(stderr || '') });
      });
      if (o.input != null && p.stdin) p.stdin.end(o.input);
    } catch (e) {
      res({ ok: false, code: 1, stdout: '', stderr: String(e && e.message || e) });
    }
  });
}

function spawnDetached(cmd, args) {
  try {
    const c = cp.spawn(cmd, args || [], { detached: true, stdio: 'ignore', windowsHide: true });
    c.on('error', () => { });
    c.unref();
    return true;
  } catch (e) {
    return false;
  }
}

/* ---- Applications (Windows Start Menu / Linux .desktop entries) ---- */
function scanLinuxDesktopApps() {
  const h = platform.home();
  const dirs = [
    path.join(h, '.local', 'share', 'applications'),
    '/usr/local/share/applications',
    '/usr/share/applications',
    path.join(h, '.local', 'share', 'flatpak', 'exports', 'share', 'applications'),
    '/var/lib/flatpak/exports/share/applications',
    '/var/lib/snapd/desktop/applications'
  ];
  const seen = new Set();
  const list = [];
  for (const dir of dirs) {
    let entries;
    try { entries = fs.readdirSync(dir); } catch (e) { continue; }
    for (const f of entries) {
      if (!f.endsWith('.desktop') || seen.has(f)) continue;
      const full = path.join(dir, f);
      let txt = '';
      try { txt = fs.readFileSync(full, 'utf8'); } catch (e) { continue; }
      const secIdx = txt.indexOf('[Desktop Entry]');
      if (secIdx < 0) continue;
      const rest = txt.slice(secIdx + 15);
      const nextSec = rest.search(/\r?\n\[/);
      const block = nextSec >= 0 ? rest.slice(0, nextSec) : rest;
      const getField = k => {
        const m = new RegExp('^' + k + '=(.+)$', 'm').exec(block);
        return m ? m[1].trim() : '';
      };
      if (/^true$/i.test(getField('NoDisplay')) || /^true$/i.test(getField('Hidden'))) continue;
      const type = getField('Type');
      if (type && type !== 'Application') continue;
      const name = getField('Name');
      const execLine = getField('Exec');
      if (!name || !execLine) continue;
      seen.add(f);
      list.push({ Name: name, AppID: f, desktopPath: full, exec: execLine });
    }
  }
  return list;
}

async function apps() {
  const curPlat = process.platform;
  if (appCache.plat === curPlat && Date.now() - appCache.at < 600000 && appCache.list.length) return appCache.list;
  let l = [];
  if (platform.isWin()) {
    const o = await ps('Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress');
    try { const j = JSON.parse(o); l = (Array.isArray(j) ? j : [j]).filter(x => x && x.Name && x.AppID); } catch (e) { }
  } else {
    l = scanLinuxDesktopApps();
  }
  appCache = { at: Date.now(), list: l, plat: curPlat };
  return l;
}

async function find(name) {
  const q = String(name || '').toLowerCase().trim().replace(/[^\w .&+'-]/g, '');
  if (!q) return [];
  const l = await apps();
  const score = a => {
    const n = a.Name.toLowerCase();
    return n === q ? 0 : n.startsWith(q) ? 1 : n.split(/\s+/).some(w => w.startsWith(q)) ? 2 : n.includes(q) ? 3 : 9;
  };
  return l.map(a => ({ a, s: score(a) }))
    .filter(x => x.s < 9)
    .sort((x, y) => x.s - y.s || x.a.Name.length - y.a.Name.length)
    .slice(0, 4)
    .map(x => ({ Name: x.a.Name, AppID: x.a.AppID }));
}

function parseDesktopExec(execLine) {
  const cleaned = String(execLine || '').replace(/%[fFuUdDnNickvm]/g, '').trim();
  const tokens = [];
  let cur = '', quote = '';
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (quote) {
      if (ch === quote) quote = '';
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur) { tokens.push(cur); cur = ''; }
    } else {
      cur += ch;
    }
  }
  if (cur) tokens.push(cur);
  return tokens;
}

async function openApp(appId) {
  const l = await apps();
  const match = l.find(a => a.AppID === appId);
  if (!match) return { error: 'Unknown app' };
  if (platform.isWin()) {
    cp.spawn('explorer.exe', ['shell:AppsFolder\\' + appId], { detached: true, stdio: 'ignore' }).unref();
    return { ok: true };
  }
  const gtkLaunch = platform.which('gtk-launch');
  if (gtkLaunch && spawnDetached(gtkLaunch, [match.AppID.replace(/\.desktop$/i, '')])) return { ok: true };
  const gio = platform.which('gio');
  if (gio && match.desktopPath && spawnDetached(gio, ['launch', match.desktopPath])) return { ok: true };
  const tokens = parseDesktopExec(match.exec);
  if (tokens.length && spawnDetached(tokens[0], tokens.slice(1))) return { ok: true };
  return { error: 'Could not launch ' + match.Name };
}

/* ---- Volume (Windows pc-volume.ps1 / Linux wpctl -> pactl -> amixer) ---- */
async function linuxVolume(mode, v) {
  const step = v > 0 ? v : 5;
  const wpctl = platform.which('wpctl');
  if (wpctl) {
    if (mode === 'set') await runCmd(wpctl, ['set-volume', '-l', '1.0', '@DEFAULT_AUDIO_SINK@', v + '%']);
    else if (mode === 'up') await runCmd(wpctl, ['set-volume', '-l', '1.0', '@DEFAULT_AUDIO_SINK@', step + '%+']);
    else if (mode === 'down') await runCmd(wpctl, ['set-volume', '-l', '1.0', '@DEFAULT_AUDIO_SINK@', step + '%-']);
    else if (mode === 'mute') await runCmd(wpctl, ['set-mute', '@DEFAULT_AUDIO_SINK@', '1']);
    else if (mode === 'unmute') await runCmd(wpctl, ['set-mute', '@DEFAULT_AUDIO_SINK@', '0']);
    const r = await runCmd(wpctl, ['get-volume', '@DEFAULT_AUDIO_SINK@']);
    const m = /Volume:\s*([0-9.]+)/i.exec(r.stdout);
    if (m) return { level: Math.max(0, Math.min(100, Math.round(parseFloat(m[1]) * 100))), muted: /\[MUTED\]/i.test(r.stdout) };
  }

  const pactl = platform.which('pactl');
  if (pactl) {
    if (mode === 'set') await runCmd(pactl, ['set-sink-volume', '@DEFAULT_SINK@', v + '%']);
    else if (mode === 'up') await runCmd(pactl, ['set-sink-volume', '@DEFAULT_SINK@', '+' + step + '%']);
    else if (mode === 'down') await runCmd(pactl, ['set-sink-volume', '@DEFAULT_SINK@', '-' + step + '%']);
    else if (mode === 'mute') await runCmd(pactl, ['set-sink-mute', '@DEFAULT_SINK@', '1']);
    else if (mode === 'unmute') await runCmd(pactl, ['set-sink-mute', '@DEFAULT_SINK@', '0']);
    const vr = await runCmd(pactl, ['get-sink-volume', '@DEFAULT_SINK@']);
    const mr = await runCmd(pactl, ['get-sink-mute', '@DEFAULT_SINK@']);
    const vm = /(\d+)%/.exec(vr.stdout);
    if (vm) return { level: Math.max(0, Math.min(100, parseInt(vm[1], 10))), muted: /yes/i.test(mr.stdout) };
  }

  const amixer = platform.which('amixer');
  if (amixer) {
    if (mode === 'set') await runCmd(amixer, ['-q', 'sset', 'Master', v + '%']);
    else if (mode === 'up') await runCmd(amixer, ['-q', 'sset', 'Master', step + '%+']);
    else if (mode === 'down') await runCmd(amixer, ['-q', 'sset', 'Master', step + '%-']);
    else if (mode === 'mute') await runCmd(amixer, ['-q', 'sset', 'Master', 'mute']);
    else if (mode === 'unmute') await runCmd(amixer, ['-q', 'sset', 'Master', 'unmute']);
    const r = await runCmd(amixer, ['sget', 'Master']);
    const vm = /\[(\d+)%\]/.exec(r.stdout);
    if (vm) return { level: Math.max(0, Math.min(100, parseInt(vm[1], 10))), muted: /\[off\]/i.test(r.stdout) };
  }

  const hint = platform.installHint({ apt: 'wireplumber pulseaudio-utils alsa-utils', dnf: 'wireplumber pulseaudio-utils alsa-utils', pacman: 'wireplumber libpulse alsa-utils' });
  return { error: 'Could not change the volume (install wpctl, pactl, or amixer' + (hint ? ': ' + hint : '') + ')' };
}

async function volume(mode, value) {
  if (!['get', 'set', 'up', 'down', 'mute', 'unmute'].includes(mode)) return { error: 'bad mode' };
  const v = Math.max(0, Math.min(100, parseInt(value, 10) || 0));
  if (!platform.isWin()) return linuxVolume(mode, v);
  const o = await new Promise(res => cp.execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'pc-volume.ps1'), mode, String(v)], { windowsHide: true, timeout: 20000 }, (e, out) => res(e ? '' : String(out).trim())));
  const m = o.match(/^(\d+),([01])$/);
  return m ? { level: +m[1], muted: m[2] === '1' } : { error: 'Could not change the volume' };
}

/* ---- Lock & Suspend ---- */
function lock() {
  if (platform.isWin()) {
    cp.spawn('rundll32.exe', ['user32.dll,LockWorkStation'], { detached: true, stdio: 'ignore' }).unref();
    return { ok: true };
  }
  const loginctl = platform.which('loginctl');
  if (loginctl && spawnDetached(loginctl, ['lock-session'])) return { ok: true };
  const xdg = platform.which('xdg-screensaver');
  if (xdg && spawnDetached(xdg, ['lock'])) return { ok: true };
  const gnome = platform.which('gnome-screensaver-command');
  if (gnome && spawnDetached(gnome, ['-l'])) return { ok: true };
  const fallback = platform.firstOf(['swaylock', 'hyprlock', 'i3lock']);
  if (fallback && spawnDetached(fallback, [])) return { ok: true };
  return { error: 'Could not find a screen locker (loginctl, xdg-screensaver, or swaylock).' };
}

function suspend() {
  if (platform.isWin()) {
    spawnDetached('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0']);
    return { ok: true };
  }
  const systemctl = platform.which('systemctl');
  if (systemctl && spawnDetached(systemctl, ['suspend'])) return { ok: true };
  return { error: 'Could not suspend (systemctl not found).' };
}

/* ---- Screenshot ---- */
async function screenshot(outPath) {
  const dest = outPath || path.join(os.tmpdir(), 'moundshroud-shot-' + Date.now() + '.png');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (platform.isWin()) {
    const safe = dest.replace(/'/g, "''");
    const script = `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[Windows.Forms.SystemInformation]::VirtualScreen; $bmp=New-Object Drawing.Bitmap($b.Width,$b.Height); $g=[Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Location,[Drawing.Point]::Empty,$b.Size); $bmp.Save('${safe}',[Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $bmp.Dispose(); Write-Output 'OK'`;
    const o = await ps(script, 15000);
    return /OK/.test(o) && fs.existsSync(dest) ? { ok: true, path: dest } : { error: 'Could not take a screenshot.' };
  }
  const attempts = [];
  if (platform.isWayland() && platform.which('grim')) attempts.push([platform.which('grim'), [dest]]);
  if (platform.which('gnome-screenshot')) attempts.push([platform.which('gnome-screenshot'), ['-f', dest]]);
  if (platform.which('spectacle')) attempts.push([platform.which('spectacle'), ['-b', '-n', '-o', dest]]);
  if (platform.which('scrot')) attempts.push([platform.which('scrot'), [dest]]);
  if (platform.which('import')) attempts.push([platform.which('import'), ['-window', 'root', dest]]);
  if (platform.which('grim')) attempts.push([platform.which('grim'), [dest]]);
  for (const [cmd, args] of attempts) {
    const r = await runCmd(cmd, args, { timeout: 15000 });
    if (r.ok && fs.existsSync(dest)) return { ok: true, path: dest };
  }
  const hint = platform.installHint({ apt: platform.isWayland() ? 'grim' : 'scrot', dnf: platform.isWayland() ? 'grim' : 'scrot', pacman: platform.isWayland() ? 'grim' : 'scrot' });
  return { error: 'No screenshot tool found.' + (hint ? ' Install with: ' + hint : '') };
}

/* ---- OCR ---- */
async function ocr(imgPath) {
  if (!imgPath || !fs.existsSync(imgPath)) return { error: 'Image file not found.' };
  const tess = platform.which('tesseract');
  if (tess) {
    const r = await runCmd(tess, [imgPath, 'stdout'], { timeout: 30000 });
    if (r.ok) return { ok: true, text: r.stdout.trim() };
    return { error: r.stderr.trim() || 'tesseract failed.' };
  }
  if (!platform.isWin()) {
    const hint = platform.installHint({ apt: 'tesseract-ocr', dnf: 'tesseract', pacman: 'tesseract', zypper: 'tesseract-ocr' });
    return { error: 'OCR requires tesseract.' + (hint ? ' Install with: ' + hint : '') };
  }
  return { error: 'tesseract is not installed.' };
}

/* ---- Wallpaper ---- */
async function setWallpaper(imgPath) {
  if (!imgPath || !fs.existsSync(imgPath)) return { error: 'Wallpaper image not found.' };
  const abs = path.resolve(imgPath);
  if (platform.isWin()) {
    const safe = abs.replace(/'/g, "''");
    const script = `Add-Type -TypeDefinition 'using System.Runtime.InteropServices; public class WP { [DllImport("user32.dll",CharSet=CharSet.Auto)] public static extern int SystemParametersInfo(int uAction,int uParam,string lpvParam,int fuWinIni); }'; [WP]::SystemParametersInfo(20,0,'${safe}',3) | Out-Null; Write-Output 'OK'`;
    const o = await ps(script, 15000);
    return /OK/.test(o) ? { ok: true, path: abs } : { error: 'Could not set wallpaper.' };
  }
  const de = platform.desktopName();
  const uri = 'file://' + encodeURI(abs);
  if (/gnome|cinnamon|mate|budgie/.test(de) && platform.which('gsettings')) {
    const gs = platform.which('gsettings');
    await runCmd(gs, ['set', 'org.gnome.desktop.background', 'picture-uri', uri]);
    await runCmd(gs, ['set', 'org.gnome.desktop.background', 'picture-uri-dark', uri]);
    return { ok: true, path: abs };
  }
  if (de === 'kde' && platform.which('plasma-apply-wallpaperimage')) {
    const r = await runCmd(platform.which('plasma-apply-wallpaperimage'), [abs]);
    return r.ok ? { ok: true, path: abs } : { error: r.stderr.trim() || 'Could not set KDE wallpaper.' };
  }
  if (de === 'xfce' && platform.which('xfconf-query')) {
    const xq = platform.which('xfconf-query');
    const props = await runCmd(xq, ['-c', 'xfce4-desktop', '-l']);
    const targets = props.stdout.split(/\r?\n/).filter(l => /last-image$/.test(l.trim()));
    for (const prop of targets) await runCmd(xq, ['-c', 'xfce4-desktop', '-p', prop.trim(), '-s', abs]);
    if (targets.length) return { ok: true, path: abs };
  }
  if (platform.which('swww')) {
    const r = await runCmd(platform.which('swww'), ['img', abs]);
    if (r.ok) return { ok: true, path: abs };
  }
  if (platform.which('swaybg') && platform.isWayland()) {
    spawnDetached(platform.which('swaybg'), ['-i', abs, '-m', 'fill']);
    return { ok: true, path: abs };
  }
  if (platform.which('feh')) {
    const r = await runCmd(platform.which('feh'), ['--bg-fill', abs]);
    if (r.ok) return { ok: true, path: abs };
  }
  if (platform.which('gsettings')) {
    const gs = platform.which('gsettings');
    await runCmd(gs, ['set', 'org.gnome.desktop.background', 'picture-uri', uri]);
    await runCmd(gs, ['set', 'org.gnome.desktop.background', 'picture-uri-dark', uri]);
    return { ok: true, path: abs };
  }
  return { error: 'Could not set wallpaper on this desktop environment.' };
}

/* ---- Clipboard ---- */
async function clipboardGet() {
  if (platform.isWin()) {
    const o = await ps('Get-Clipboard -Raw', 8000);
    return { ok: true, text: o };
  }
  if (platform.isWayland() && platform.which('wl-paste')) {
    const r = await runCmd(platform.which('wl-paste'), ['--no-newline'], { timeout: 5000 });
    return r.ok ? { ok: true, text: r.stdout } : { ok: true, text: '' };
  }
  if (platform.which('xclip')) {
    const r = await runCmd(platform.which('xclip'), ['-selection', 'clipboard', '-o'], { timeout: 5000 });
    return r.ok ? { ok: true, text: r.stdout } : { ok: true, text: '' };
  }
  if (platform.which('xsel')) {
    const r = await runCmd(platform.which('xsel'), ['--clipboard', '--output'], { timeout: 5000 });
    return r.ok ? { ok: true, text: r.stdout } : { ok: true, text: '' };
  }
  const hint = platform.installHint({ apt: platform.isWayland() ? 'wl-clipboard' : 'xclip', dnf: platform.isWayland() ? 'wl-clipboard' : 'xclip', pacman: platform.isWayland() ? 'wl-clipboard' : 'xclip' });
  return { error: 'Clipboard tool not found.' + (hint ? ' Install with: ' + hint : '') };
}

async function clipboardSet(text) {
  const s = String(text == null ? '' : text);
  if (platform.isWin()) {
    const r = await runCmd('clip.exe', [], { input: s, timeout: 8000 });
    return r.ok ? { ok: true } : { error: 'Could not copy to clipboard.' };
  }
  if (platform.isWayland() && platform.which('wl-copy')) {
    const r = await runCmd(platform.which('wl-copy'), [], { input: s, timeout: 5000 });
    return r.ok ? { ok: true } : { error: 'wl-copy failed.' };
  }
  if (platform.which('xclip')) {
    const r = await runCmd(platform.which('xclip'), ['-selection', 'clipboard'], { input: s, timeout: 5000 });
    return r.ok ? { ok: true } : { error: 'xclip failed.' };
  }
  if (platform.which('xsel')) {
    const r = await runCmd(platform.which('xsel'), ['--clipboard', '--input'], { input: s, timeout: 5000 });
    return r.ok ? { ok: true } : { error: 'xsel failed.' };
  }
  const hint = platform.installHint({ apt: platform.isWayland() ? 'wl-clipboard' : 'xclip', dnf: platform.isWayland() ? 'wl-clipboard' : 'xclip', pacman: platform.isWayland() ? 'wl-clipboard' : 'xclip' });
  return { error: 'Clipboard tool not found.' + (hint ? ' Install with: ' + hint : '') };
}

/* ---- Battery, Wi-Fi & System Stats ---- */
async function battery() {
  if (platform.isWin()) {
    const o = await ps('$b=Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1; if($b){"$($b.EstimatedChargeRemaining),$($b.BatteryStatus)"}', 8000);
    const m = /^(\d+),(\d+)/.exec(o.trim());
    if (!m) return { present: false };
    return { present: true, percent: parseInt(m[1], 10), charging: m[2] === '2' };
  }
  try {
    const base = '/sys/class/power_supply';
    const ents = fs.readdirSync(base).filter(d => /^BAT/i.test(d));
    if (!ents.length) return { present: false };
    const dir = path.join(base, ents[0]);
    const cap = parseInt(fs.readFileSync(path.join(dir, 'capacity'), 'utf8').trim(), 10);
    const st = fs.readFileSync(path.join(dir, 'status'), 'utf8').trim();
    return { present: true, percent: Number.isNaN(cap) ? 0 : cap, charging: /charging/i.test(st), status: st };
  } catch (e) {
    return { present: false };
  }
}

async function wifi() {
  if (platform.isWin()) {
    const r = await runCmd('netsh', ['wlan', 'show', 'interfaces'], { timeout: 6000 });
    const ssid = /^\s*SSID\s*:\s*(.+)$/m.exec(r.stdout);
    const sig = /^\s*Signal\s*:\s*(\d+)%/m.exec(r.stdout);
    return { connected: !!ssid, ssid: ssid ? ssid[1].trim() : '', signal: sig ? parseInt(sig[1], 10) : 0 };
  }
  const nmcli = platform.which('nmcli');
  if (nmcli) {
    const r = await runCmd(nmcli, ['-t', '-f', 'ACTIVE,SSID,SIGNAL', 'dev', 'wifi'], { timeout: 6000 });
    const line = r.stdout.split(/\r?\n/).find(l => l.startsWith('yes:'));
    if (line) {
      const parts = line.split(':');
      return { connected: true, ssid: parts[1] || '', signal: parseInt(parts[2], 10) || 0 };
    }
    return { connected: false, ssid: '', signal: 0 };
  }
  const iwgetid = platform.which('iwgetid');
  if (iwgetid) {
    const r = await runCmd(iwgetid, ['-r'], { timeout: 5000 });
    const s = r.stdout.trim();
    return { connected: !!s, ssid: s, signal: 0 };
  }
  return { connected: false, ssid: '', signal: 0 };
}

async function systemStats() {
  const bat = await battery();
  return {
    os: platform.osName(),
    hostname: os.hostname(),
    uptimeSec: Math.floor(os.uptime()),
    totalMem: os.totalmem(),
    freeMem: os.freemem(),
    cpus: (os.cpus() || []).length,
    battery: bat
  };
}

const open = target => ({ ok: platform.open(target) });
const reveal = target => ({ ok: platform.reveal(target) });

module.exports = {
  find, openApp, volume, lock, suspend,
  screenshot, ocr, setWallpaper,
  clipboardGet, clipboardSet,
  open, reveal, battery, wifi, systemStats
};
