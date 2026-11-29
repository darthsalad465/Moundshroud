// Background music: plays your own music files, one folder per world (music/<world id>/, music/any/ as the fallback). Ships no tracks.
// With server.js: files in the app's music\ folder (GET /api/music lists them). Without it: Settings > Data > Sound > "Pick music folder" (picked again after a reload).
// A.music: on, vol, play(), pause(), next(), stop(), duck() (sound effects dip the music), panel(el) (Settings row). Keys music_on, music_vol.
(() => {
  const AUD = /\.(mp3|ogg|oga|opus|m4a|wav|flac|webm)$/i;
  /* tracks for a world: its own folder, else 'any', else every track. Pure, checked by tools/music-test.js */
  const pick = (folders, mode) => { const f = folders || {}; if (f[mode] && f[mode].length) return f[mode].slice(); if (f.any && f.any.length) return f.any.slice(); return Object.values(f).flat(); };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* picked folder -> { sub: [url] }: the first folder below the picked one is the world id; files straight inside count as 'any' */
  const group = files => { const out = {}; for (const f of files) { if (!AUD.test(f.name)) continue; const p = (f.webkitRelativePath || f.name).split('/'), k = p.length > 2 ? p[1].toLowerCase() : 'any'; (out[k] = out[k] || []).push({ url: f.url || URL.createObjectURL(f), name: f.name }); } return out; };
  const nice = n => decodeURIComponent(String(n).split('/').pop()).replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ');
  const api = { pick, group, nice };
  if (typeof A === 'undefined' || typeof document === 'undefined') { if (typeof module !== 'undefined') module.exports = api; return; }

  const el = new Audio(); el.preload = 'none';
  let folders = null, list = [], at = -1, ducked = 0, panelEl = null;
  const on = () => ls.get('music_on', '0') === '1', vol = () => Math.max(0, Math.min(100, +ls.get('music_vol', '40'))) / 100;
  const mode = () => { try { return (window.ChessMode && ChessMode.cur().id) || 'free'; } catch (e) { return 'free'; } };
  const setVol = () => { el.volume = vol() * (ducked ? .3 : 1); };
  const load = async () => {
    if (folders) return folders;
    try { const r = await fetch('/api/music'); if (r.ok) folders = (await r.json()).folders || {}; } catch (e) { }
    return folders || {};
  };
  const refresh = () => { if (panelEl) M.panel(panelEl); };
  const M = A.music = window.ChessMusic = {
    pick, group, nice,
    get on() { return on(); },
    set on(v) { ls.set('music_on', v ? '1' : '0'); v ? M.play() : M.pause(); },
    get vol() { return vol() * 100; },
    set vol(v) { ls.set('music_vol', String(Math.round(v))); setVol(); },
    now: () => (at >= 0 && list[at] ? nice(list[at].name || list[at].url) : ''),
    async next() {
      const f = await load(); if (!list.length || at >= list.length - 1) { list = shuffle(pick(f, mode())); at = -1; }
      if (!list.length) { refresh(); return false; }
      at++; el.src = list[at].url; setVol(); try { await el.play(); } catch (e) { } refresh(); return true;
    },
    async play() { if (el.src && el.paused && at >= 0) { setVol(); try { await el.play(); } catch (e) { } refresh(); return; } if (!el.src || at < 0) await M.next(); },
    pause() { el.pause(); refresh(); },
    stop() { M.pause(); },
    duck() { if (el.paused) return; ducked++; setVol(); setTimeout(() => { ducked = Math.max(0, ducked - 1); setVol(); }, 700); },
    /* Settings row: on/off, next, volume, folder picker (when the server has none) */
    async panel(host) {
      panelEl = host; if (!host) return; const f = await load(), n = Object.values(f).flat().length;
      host.innerHTML = '<div class="xtra"><button class="b" data-mu="on">Music: ' + (on() ? 'on' : 'off') + '</button>' + (n ? '<button class="b" data-mu="next">Next track</button>' : '') +
        '<label class="hint" style="display:inline-flex;align-items:center;gap:6px">Volume <input type="range" min="0" max="100" data-mu="vol" value="' + Math.round(vol() * 100) + '"></label>' +
        '<button class="b" data-mu="pick">Pick music folder</button><input type="file" data-mu="files" webkitdirectory multiple hidden></div>' +
        '<div class="hint">' + (M.now() && !el.paused ? 'Playing: ' + M.now().replace(/[<>&]/g, '') : n ? n + ' tracks found.' : 'No music yet. Put music files in the app\'s <b>music</b> folder (one folder per world: any, rpg, classroom, coffeehouse, career, express), or pick a folder.') +
        ' Use only free recordings (public domain or CC): an old piece can still have a copyrighted recording.</div>';
      host.onclick = e => { const b = e.target.closest('[data-mu]'); if (!b) return; const k = b.dataset.mu;
        if (k === 'on') M.on = !on(); else if (k === 'next') M.next(); else if (k === 'pick') host.querySelector('[data-mu=files]').click(); };
      host.querySelector('[data-mu=vol]').oninput = e => { M.vol = +e.target.value; };
      host.querySelector('[data-mu=files]').onchange = e => { const g = group([...e.target.files]); if (Object.keys(g).length) { folders = g; list = []; at = -1; ls.set('music_on', '1'); M.next(); } else A.toast && A.toast('No music files in that folder.'); };
    }
  };
  el.addEventListener('ended', () => M.next());
  let bad = 0; el.addEventListener('playing', () => { bad = 0; });
  el.addEventListener('error', () => { if (at >= 0 && ++bad < list.length) setTimeout(() => M.next(), 500); });   // a broken file: skip it (stops when every track failed)
  /* browsers only play sound after a click: start on the first one if music is on */
  const kick = () => { removeEventListener('pointerdown', kick, true); if (on()) M.play(); };
  addEventListener('pointerdown', kick, true);
})();
