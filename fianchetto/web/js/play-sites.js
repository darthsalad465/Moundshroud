// Play on a real chess site, and a focus mode.
//   PlaySites.card()   html for a card with "Play on Lichess" / "Play on chess.com" buttons (used by the Online tab); clicks are handled here
//   ChessApp.focus     on(), start(), stop(), toggle(): full screen, screen kept awake, ChessApp's own sounds and notifications muted,
//                      and a small "Focus mode on" chip with an End button. The earlier sound / notification settings are put back on End.
// A web page cannot cover the taskbar of another tab or mute Windows itself; the desktop app can (later). In the browser, the site opens in a clean
// window (no tab strip) if "focus window" is ticked, and the card reminds you to press F11 there.
(() => {
  const S = () => window.ChessApp && ChessApp.store, get = (k, d) => { try { return S() ? S().get(k, d) : d; } catch (e) { return d; } }, set = (k, v) => { try { S() && S().set(k, v); } catch (e) { } };
  const SITES = { lichess: { name: 'Lichess', url: 'https://lichess.org/' }, chesscom: { name: 'chess.com', url: 'https://www.chess.com/play/online' } };
  let lock = null, chip = null;

  /* ---------- focus mode ---------- */
  const on = () => !!(get('focus', null) || {}).on;
  const fs = {
    enter: () => { try { const e = document.documentElement; if (!document.fullscreenElement && e.requestFullscreen) e.requestFullscreen().catch(() => { }); } catch (x) { } },
    leave: () => { try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => { }); } catch (x) { } }
  };
  const wake = async () => { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { lock = null; } };
  const unwake = () => { try { if (lock) lock.release(); } catch (e) { } lock = null; };
  const drawChip = () => {
    if (on() && !chip) {
      chip = document.createElement('div'); chip.id = 'fcchip';
      chip.style.cssText = 'position:fixed;top:8px;right:8px;z-index:99999;background:var(--panel,#222);color:var(--text,#eee);border:1px solid var(--acc,#6a6);border-radius:18px;padding:4px 6px 4px 12px;font:13px system-ui,sans-serif;display:flex;gap:8px;align-items:center;box-shadow:0 2px 8px rgba(0,0,0,.4)';
      chip.innerHTML = '<span>Focus mode on</span><button data-focus="end" style="font:inherit;border:1px solid var(--line,#666);border-radius:12px;background:transparent;color:inherit;padding:2px 10px;cursor:pointer">End</button>';
      document.body.appendChild(chip);
    } else if (!on() && chip) { chip.remove(); chip = null; }
  };
  const start = () => {
    if (!on()) {
      const A_ = typeof A !== 'undefined' ? A : null, prev = { sfx: true, notify: true };
      try { if (A_ && A_.sfx) { prev.sfx = A_.sfx.on; A_.sfx.on = false; } } catch (e) { }
      try { if (A_ && A_.chessNotify) { prev.notify = A_.chessNotify.on(); A_.chessNotify.set(false); } } catch (e) { }
      set('focus', { on: true, prev, at: Date.now() });
    }
    fs.enter(); wake(); drawChip();
  };
  const stop = () => {
    const f = get('focus', null) || {}, A_ = typeof A !== 'undefined' ? A : null, p = f.prev || {};
    try { if (A_ && A_.sfx && p.sfx !== undefined) A_.sfx.on = !!p.sfx; } catch (e) { }
    try { if (A_ && A_.chessNotify && p.notify !== undefined) A_.chessNotify.set(!!p.notify); } catch (e) { }
    set('focus', { on: false }); fs.leave(); unwake(); drawChip();
  };
  const toggle = () => { on() ? stop() : start(); return on(); };
  /* a tab that was hidden loses the wake lock; take it again when you come back */
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on()) wake(); });

  /* ---------- sites ---------- */
  const open = (id, clean) => {
    const s = SITES[id]; if (!s) return;
    if (clean && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      const w = Math.max(900, (screen.availWidth || 1200)), h = Math.max(700, (screen.availHeight || 800));
      const win = window.open(s.url, 'chessapp-' + id, 'popup=yes,noopener,width=' + w + ',height=' + h + ',left=0,top=0');
      if (win) return;                                         // popup blocked: fall through to a normal tab
    }
    window.open(s.url, '_blank', 'noopener');
  };
  const card = () => {
    const f = get('focuswin', true);
    return '<div class="card ps-card" style="margin:0 0 10px"><b>Play real people</b> <span class="small mute">(opens the site; Fianchetto is not connected to your account there)</span>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><button class="pri" data-site="lichess">Play on Lichess</button><button class="pri" data-site="chesscom">Play on chess.com</button><button class="ib" data-focus="toggle">' + (on() ? 'End focus mode' : 'Focus mode') + '</button></div>' +
      '<label class="small" style="display:block;margin-top:8px"><input type="checkbox" data-focuswin' + (f ? ' checked' : '') + '> Open the site in a clean window (no tab strip)</label>' +
      '<div class="small mute" style="margin-top:4px">Focus mode goes full screen, keeps the screen awake and mutes Fianchetto\'s own sounds and notifications. Press F11 in the site\'s window to cover the taskbar too. Windows notifications are yours to silence (Windows focus settings). Your games can be imported afterwards (import is on the to-do list).</div></div>';
  };
  document.addEventListener('click', e => {
    const s = e.target.closest && e.target.closest('[data-site]'), f = e.target.closest && e.target.closest('[data-focus]');
    if (s) { e.preventDefault(); open(s.dataset.site, get('focuswin', true)); }
    else if (f) { if (f.dataset.focus === 'end') stop(); else { toggle(); f.textContent = on() ? 'End focus mode' : 'Focus mode'; } }
  });
  document.addEventListener('change', e => { if (e.target && e.target.matches && e.target.matches('[data-focuswin]')) set('focuswin', !!e.target.checked); });
  document.addEventListener('DOMContentLoaded', drawChip); if (document.readyState !== 'loading') setTimeout(drawChip, 0);

  window.PlaySites = { card, open, SITES };
  const hook = () => { if (window.ChessApp) ChessApp.focus = { on, start, stop, toggle }; else setTimeout(hook, 50); }; hook();
})();
