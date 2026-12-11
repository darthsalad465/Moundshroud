// The Settings page (gear icon, top right): one searchable page with a section list on the left. Appearance, Voice and sound (pick any installed voice, preview it, speed, pitch,
// volume), your buddy, AI and power, Chess, Games and cards, Walkthroughs and help, Backup and data, and keyboard shortcuts. Replaces the old small dialog.
(() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let root = null;
  const close = () => { if (root) { try { A.speech.stop(); } catch (e) { } root.remove(); root = null; document.removeEventListener('keydown', onKey, true); } };
  const onKey = e => { if (e.key === 'Escape' && root) { e.stopPropagation(); close(); } };
  const bool = (k, d) => ls.get(k, d ? '1' : '0') !== '0';
  const SECS = [['offline', '🛡️', 'Offline & Air-Gap'], ['appearance', '🎨', 'Appearance'], ['voice', '🔊', 'Voice & sound'], ['buddy', '🦉', 'Your buddy'], ['persona', '🎭', 'Personality'], ['ai', '🧠', 'AI & power'], ['privacy', '🔒', 'Privacy'], ['phone', '📱', 'Phone access'], ['shell', '🐚', 'moundshell'], ['chess', '♟', 'Chess'], ['games', '🎮', 'Games & cards'], ['help', '🧭', 'Walkthroughs & help'], ['data', '💾', 'Backup & data'], ['keys', '⌨', 'Shortcuts & about']];
  /* the same list the shortcut sheet is built from, so the two can never disagree */
  const keySheet = () => (A.keys && A.keys.help) ? A.keys.help() : A.settings.open('keys');
  const row = (label, desc, ctl, kw) => '<div class="sxrow" data-k="' + esc((label + ' ' + desc + ' ' + (kw || '')).toLowerCase()) + '" style="display:flex;gap:14px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--line)"><div style="flex:1;min-width:0"><b>' + label + '</b>' + (desc ? '<div class="small mute" style="margin-top:3px;line-height:1.45">' + desc + '</div>' : '') + '</div><div style="flex:none;max-width:56%;display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end">' + ctl + '</div></div>';
  const tog = (id, on) => '<label class="chk" style="margin:0;gap:7px"><input type="checkbox" data-t="' + id + '"' + (on ? ' checked' : '') + '> <span class="small mute">' + (on ? 'On' : 'Off') + '</span></label>';
  async function initFreeCatalog(host) {
    if (!host) return;
    let selected = '';
    async function draw() {
      const data = await A.api('/api/cloud/catalog');
      const providers = data.providers || [];
      const provider = providers.find(p => p.id === selected) || providers[0];
      if (!provider) { host.textContent = 'The free API catalog could not be loaded.'; return; }
      selected = provider.id;
      host.innerHTML = '<div class="small mute">MiniMax and DeepSeek are under Featured free models in Chat. Connect a provider below for more models. Provider quotas and account billing settings apply.' +
        (data.offline ? ' App Offline Lockdown is on.' : '') + '</div>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin:8px 0"><label>Provider <select data-free-provider>' +
        providers.map(p => '<option value="' + esc(p.id) + '"' + (p.id === selected ? ' selected' : '') + '>' + esc(p.name) + ' (' + p.modelCount + ')</option>').join('') +
        '</select></label><span class="small mute">' + (provider.anonymous ? 'No API key needed' : provider.ready ? 'Connected' : 'An API key is required') + '</span></div>' +
        (provider.anonymous ? '' : '<div class="row" style="gap:8px;flex-wrap:wrap"><a href="' + esc(provider.keyUrl) +
          '" target="_blank" rel="noopener noreferrer">Provider account</a><input data-free-key type="password" autocomplete="off" spellcheck="false" aria-label="Provider API key" placeholder="API key"><button type="button" class="pri" data-free-action="save">Save key</button>' +
          (provider.saved ? '<button type="button" class="ib" data-free-action="remove">Remove key</button>' : '') + '</div>') +
        '<div class="small mute" style="margin-top:6px"><a href="' + esc(data.source) + '" target="_blank" rel="noopener noreferrer">Awesome Free AI APIs by @RitOnchain</a> · CC BY 4.0</div>';
    }
    host.addEventListener('change', e => {
      if (!e.target.matches('[data-free-provider]')) return;
      selected = e.target.value;
      draw().catch(() => A.toast('Could not load provider details.'));
    });
    host.addEventListener('click', async e => {
      const button = e.target.closest('[data-free-action]');
      if (!button) return;
      const key = button.dataset.freeAction === 'remove' ? '' : host.querySelector('[data-free-key]').value.trim();
      if (!key && button.dataset.freeAction === 'save') return A.toast('Enter the provider API key first.');
      button.disabled = true;
      try {
        const result = await A.api('/api/cloud/catalog', { provider: selected, key });
        if (!result?.ok) throw new Error(result?.error || 'Could not update the provider key.');
        await draw();
        A.chat?.loadModels();
        A.toast(key ? 'Provider key saved.' : 'Provider key removed.');
      } catch (error) { A.toast(error.message || 'Could not update the provider key.'); }
      finally { button.disabled = false; }
    });
    try { await draw(); } catch { host.textContent = 'The free API catalog could not be loaded.'; }
  }
  /* Settings › Appearance › My looks: a set of saved appearances, each one the theme, style, customizer and desktop. */
  const looksRow = () => '<div class="sxrow" data-k="my looks saved looks custom preset switch themes styles one click appearance wallpaper desktop" style="display:block;padding:14px 16px"><div class="row" style="gap:12px;align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:220px"><b>My looks</b><div class="small mute" style="margin-top:3px;line-height:1.45">Save the whole appearance as one named look: the colour theme, the interface style, the fonts and sizes from the customizer, the accent colours, and the desktop&#39;s system look and wallpaper. Press a look to switch to it in one click. Whatever is on screen is what opens next time.</div></div><button class="pri" data-a="looksave">💾 Save this look</button></div><div id="slooks" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:10px;margin-top:12px"></div></div>';
  /* the cards, their buttons and the save button; the look itself lives in looks.js */
  const initLooks = $$ => {
    const L = window.OA_LOOKS, host = $$('#slooks'); if (!L || !host) return;
    const draw = () => {
      const a = L.list(), act = L.active();
      host.innerHTML = a.length ? a.map(s => {
        const sw = L.swatch(s.look), t = L.themeName(s.look.theme), st = L.styleName(s.look.style), dk = L.deskName((s.look.desk || {}).os_theme);
        return '<div data-l="' + s.id + '" title="' + esc(s.name) + '" style="text-align:left;padding:8px 9px;border-radius:12px;border:2px solid ' + (s.id === act ? 'var(--acc)' : 'var(--line)') + ';background:var(--panel2);color:var(--text);cursor:pointer;min-width:0">' +
          '<span style="display:flex;height:30px;border-radius:8px;overflow:hidden;margin-bottom:7px;border:1px solid rgba(255,255,255,.08)"><i style="flex:2;background:' + sw[0] + '"></i><i style="flex:1;background:' + sw[1] + '"></i><i style="flex:1;background:' + sw[2] + '"></i></span>' +
          '<div class="row" style="justify-content:space-between;gap:4px"><b style="font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(s.name) + '</b>' + (s.id === act ? '<span class="small" style="color:var(--acc);font-weight:700" title="This is the look you are in">✓</span>' : '') + '</div>' +
          '<span class="small mute" style="display:block;font-size:11px;line-height:1.35;margin-top:2px">' + esc(t + ' · ' + st + (dk ? ' · ' + dk : '')) + '</span>' +
          '<div class="row" style="gap:4px;margin-top:7px"><button class="ib" data-lr="' + s.id + '" title="Rename this look" style="padding:1px 7px;font-size:11px">✎</button><button class="ib" data-ld="' + s.id + '" title="Delete this look" style="padding:1px 7px;font-size:11px">✕</button></div></div>';
      }).join('') : '<div class="small mute" style="padding:4px 2px">No looks saved yet. Set the app up how you like it, then press <b>Save this look</b>.</div>';
    };
    draw();
    host.onclick = async e => {
      const del = e.target.closest('[data-ld]'), ren = e.target.closest('[data-lr]'), card = e.target.closest('[data-l]');
      if (del) { const s = L.get(del.dataset.ld); if (s && (await A.confirm('Delete the look "' + s.name + '"?'))) { L.remove(s.id); draw(); A.toast('Look deleted.'); } return; }
      if (ren) { const s = L.get(ren.dataset.lr); if (!s) return; const n = await A.prompt('Rename this look', s.name); if (n && n.trim()) { L.rename(s.id, n); draw(); } return; }
      if (card) { const s = L.get(card.dataset.l); if (!s) return; L.apply(s.id); draw(); A.toast('Look: ' + s.name, 2400); }
    };
    const sv = $$('[data-a="looksave"]');
    if (sv) sv.onclick = async () => {
      const n = await A.prompt('Name this look (the theme, style, fonts and desktop as they are now)', 'My look ' + (L.list().length + 1));
      if (!n || !n.trim()) return;
      L.save(n); draw(); A.toast('Saved: ' + n.trim() + '. Press it any time to come back to this look.', 4000);
    };
  };
  /* ready-made personalities for the main Chat assistant; each fills the box, which the user can then edit */
  const PRESETS = [
    ['Helpful & concise', 'Be clear, accurate and concise. Lead with the answer, then the detail.'],
    ['Warm & encouraging', 'Be warm, friendly and encouraging. Explain gently, in plain words, and cheer me on.'],
    ['Formal & scholarly', 'Write formally and precisely, like a careful scholar. Define terms and show your reasoning.'],
    ['Playful & witty', 'Be playful and witty. Keep it light, with the odd joke, while still being genuinely useful.'],
    ['Socratic tutor', 'Act as a patient tutor. Ask guiding questions and lead me to the answer instead of just giving it.'],
    ['Blunt & direct', 'Be blunt and direct. Skip the pleasantries, and tell me plainly, even the hard truths.'],
  ];
  const sec = (id, icon, title, body) => '<section data-sec="' + id + '" style="margin-bottom:26px"><div class="sx-sec-hd"><span class="sx-sec-ic">' + icon + '</span><h2 style="margin:0;font-size:18px">' + title + '</h2></div><div class="sx-group">' + body + '</div></section>';
  const openChessTab = async t => { close(); A.showTab('play'); const w = ms => new Promise(r => setTimeout(r, ms)); await w(450); const sub = document.querySelector('#plsub [data-s=arcade]'); if (sub) sub.click(); await w(300); const c = document.querySelector('#p-play [data-g=chess]'); if (c) { c.click(); await w(900); } try { ChessUI.show(t); } catch (e) { } };

  /* voices: work out male/female and the accent from the voice's name and language, so the picker can filter */
  const FEM = /\b(zira|hazel|susan|linda|heather|catherine|sonia|jenny|aria|ana|emma|michelle|libby|natasha|neerja|clara|mia|heera|jessa|samantha|karen|moira|tessa|victoria|fiona|female)\b/i, MAL = /\b(david|mark|george|richard|james|ryan|guy|brian|christopher|eric|roger|steffan|davis|andrew|liam|prabhat|rishi|sean|thomas|alfie|connor|william|ravi|hemant|male)\b/i;
  const vgender = v => /female/i.test(v.name) ? 'f' : FEM.test(v.name) ? 'f' : MAL.test(v.name) ? 'm' : '';
  const ACC = { 'en-US': 'American', 'en-GB': 'British', 'en-AU': 'Australian', 'en-IN': 'Indian', 'en-CA': 'Canadian', 'en-IE': 'Irish', 'en-ZA': 'South African', 'en-NZ': 'New Zealand', 'en-SG': 'Singapore', 'en-HK': 'Hong Kong', 'en-NG': 'Nigerian', 'en-KE': 'Kenyan', 'en-PH': 'Philippine', 'en-TZ': 'Tanzanian', 'en-GH': 'Ghanaian' };
  const vacc = v => { const l = String(v.lang || '').replace('_', '-'); if (ACC[l]) return 'English: ' + ACC[l]; try { const p = l.split('-'), ln = new Intl.DisplayNames(['en'], { type: 'language' }).of(p[0]), rg = p[1] ? new Intl.DisplayNames(['en'], { type: 'region' }).of(p[1]) : ''; return ln + (rg ? ': ' + rg : ''); } catch (e) { return l || 'Other'; } };
  const accSort = (a, b) => (/^English/.test(b) ? 1 : 0) - (/^English/.test(a) ? 1 : 0) || a.localeCompare(b);
  const vOpts = (voices, want, g, a) => { const by = {}; voices.filter(v => (!A.speech || !A.speech.okVoice || A.speech.okVoice(v)) && (!g || vgender(v) === g) && (!a || vacc(v) === a)).forEach(v => { (by[vacc(v)] = by[vacc(v)] || []).push(v); }); return Object.keys(by).sort(accSort).map(k => '<optgroup label="' + esc(k) + '">' + by[k].map(v => { const gg = vgender(v); return '<option value="' + esc(v.name) + '"' + (want === v.name ? ' selected' : '') + '>' + (gg === 'f' ? '♀ ' : gg === 'm' ? '♂ ' : '') + esc(v.name.replace(/^Microsoft /, '').replace(/ (Online )?(\(Natural\) )?- .*$/, '')) + (v.localService ? '' : ' (online)') + '</option>'; }).join('') + '</optgroup>').join(''); };
  const VSTYLES = [['Deep', 0.6, 0.9], ['Warm', 0.85, 0.95], ['Natural', 1, 1], ['Bright', 1.25, 1.05], ['High', 1.5, 1.1], ['Slow and clear', 1, 0.75], ['Fast', 1, 1.4]];
  function build(isAuthor) {
    const TH = window.OA_THEMES, cur = TH ? TH.get() : '', curStyle = TH && TH.getStyle ? TH.getStyle() : 'modern', allVoices = (A.speech && A.speech.natural ? A.speech.natural : []).concat('speechSynthesis' in window ? speechSynthesis.getVoices() : []), voices = A.language ? A.language.voices(allVoices) : allVoices, want = ls.get('voice', '');
    const vopts = vOpts(voices, want, '', ''), accs = Array.from(new Set(voices.map(vacc))).sort(accSort);
    const buddies = A.companion && A.companion.buddies ? A.companion.buddies() : [], bcur = A.companion && A.companion.current ? A.companion.current() : 0;
    let h = '';
    h += sec('offline', '🛡️', 'Offline & Air-Gap',
      '<div class="sxrow" data-k="offline airgap air-gap kill switch shut down disconnect wifi wi-fi ethernet internet block all app computer pc network airplane mode" style="display:block;padding:14px 16px">' +
      '<style>' +
        '.off-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:12px}' +
        '.off-card{padding:14px 15px;border-radius:14px;border:1.5px solid var(--line);background:var(--panel2);display:flex;flex-direction:column;gap:8px;transition:border-color .18s,background-color .18s}' +
        '.off-card.on{border-color:#10b981;background:color-mix(in srgb,#10b981 10%,var(--panel2))}' +
        '.off-card.pc.on{border-color:#f59e0b;background:color-mix(in srgb,#f59e0b 11%,var(--panel2))}' +
        '.off-hd{display:flex;align-items:center;justify-content:space-between;gap:10px}' +
        '.off-title{display:flex;align-items:center;gap:9px;min-width:0}' +
        '.off-ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-size:18px;background:rgba(148,163,184,.14);flex:none}' +
        '.off-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;background:rgba(148,163,184,.16);color:var(--mute)}' +
        '.off-card.on .off-pill{background:rgba(16,185,129,.22);color:#34d399}' +
        '.off-card.pc.on .off-pill{background:rgba(245,158,11,.24);color:#fbbf24}' +
        '.off-sw{position:relative;display:inline-block;width:46px;height:26px;flex:none;cursor:pointer}' +
        '.off-sw input{opacity:0;width:0;height:0;position:absolute}' +
        '.off-sl{position:absolute;inset:0;border-radius:999px;background:rgba(148,163,184,.32);transition:background-color .18s}' +
        '.off-sl::before{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.35);transition:transform .18s}' +
        '.off-sw input:checked + .off-sl{background:#10b981}' +
        '.off-card.pc .off-sw input:checked + .off-sl{background:#f59e0b}' +
        '.off-sw input:checked + .off-sl::before{transform:translateX(20px)}' +
        '.off-sw input:disabled + .off-sl{opacity:.55;cursor:wait}' +
      '</style>' +
      '<div class="off-grid">' +
        '<div class="off-card" id="off-app-card">' +
          '<div class="off-hd">' +
            '<div class="off-title"><div class="off-ic">🛡️</div><div><b style="font-size:14px;display:block">Shut App Offline</b><span class="off-pill" id="off-app-pill">Checking…</span></div></div>' +
            '<label class="off-sw" title="Block every outbound internet connection inside Moundshroud"><input type="checkbox" id="off-app-sw"><span class="off-sl"></span></label>' +
          '</div>' +
          '<div class="small mute" style="line-height:1.45">Hard-blocks every outbound request inside Moundshroud (Web, News, Markets, Radio, TV/YouTube, Cloud AI, Mail, Lichess &amp; live 3D Globe feeds). Local Ollama AI, your files, offline library &amp; downloaded 3D Globe regions keep working.</div>' +
          '<div class="small mute" id="off-app-meta" style="font-size:11px"></div>' +
        '</div>' +
        '<div class="off-card pc" id="off-pc-card">' +
          '<div class="off-hd">' +
            '<div class="off-title"><div class="off-ic">✈️</div><div><b style="font-size:14px;display:block">Shut Computer Totally Offline</b><span class="off-pill" id="off-pc-pill">Checking…</span></div></div>' +
            '<label class="off-sw" title="Disable all physical Wi-Fi and Ethernet adapters on this PC"><input type="checkbox" id="off-pc-sw"><span class="off-sl"></span></label>' +
          '</div>' +
          '<div class="small mute" style="line-height:1.45">Disables every physical Wi-Fi and Ethernet adapter in Windows so nothing on your PC can access the internet. Flip it back off to automatically re-enable the exact adapters that were active.</div>' +
          '<div class="small mute" id="off-pc-meta" style="font-size:11px"></div>' +
        '</div>' +
      '</div>' +
      '</div>');
    h += sec('appearance', '🎨', 'Appearance', looksRow() + row('New look: sidebar and drawn icons', 'Pages are listed in a sidebar at the left, with one drawn icon each, and the page sits on a rounded sheet. Turn this off to get the row of tabs across the top back. It applies to the Modern interface style; the other styles keep their own layout.', tog('shroud', ls.get('shroud', '1') !== '0'), 'new look sidebar rail icons classic tabs top bar layout shroud') + row('Gliding tabs in the classic look', 'Only used while the new look above is off: the gliding tab marker and a different look for each area. Turn this off if anything seems wrong with the top bar. (Add ?classic to the address to force it from outside.)', tog('nopro', ls.get('nopro', '0') !== '1'), 'classic polish top bar tabs look modern') + row('Group pages into menus', 'Fold related pages into four menus (Office, Education, Personal, Entertainment) so the list is shorter. Turn off to see every page in one list.', tog('navgroups', ls.get('navgroups', '1') !== '0'), 'tabs menus group top bar sidebar nav office education personal entertainment') + row('Alphabetical order', 'Show catalogues and contents (the Guide, games, books, openings, languages, library categories) in A to Z order. Takes effect the next time you reload Moundshroud.', tog('alpha', ls.get('alpha', '1') !== '0'), 'alphabetical order sort az contents') + row('Customize everything', 'Fonts, text size, spacing, corners, accent colour, contrast, animation and more.', '<button class="pri" data-a="cust">Open customizer</button>', 'font zoom size spacing corners accent contrast') +
      row('Operating-system desktop', 'A wallpaper with app and folder icons down the left and a taskbar along the bottom. Pages open in a window you can drag by its title bar, fill the screen, minimise or close; clicking an app on the taskbar again puts it away. Turn it off and the app is exactly the way it was before: the wallpaper, icons, taskbar and Start menu are all removed.', tog('oslook', ls.get('oslook', '1') !== '0'), 'operating system desktop wallpaper taskbar start menu icons shortcuts shell os look') +
      row('Wallpaper', 'Choose one of the backgrounds, or use a picture of your own (PNG, JPEG or WebP). It is kept on this PC and shrunk to fit. The same picker opens from a right-click on the desktop, the taskbar or the Start menu.', '<button class="pri" data-a="oswall">Choose wallpaper</button>', 'wallpaper background desktop picture image photo') +
      row('System look', 'Draw the desktop in the style of another era or another open-source desktop: ten grey-to-flat desktop eras and ten open desktops (orange, green, blue, teal, red, mono and more). Each has its own window buttons, bar and start menu, and the window still maximises, drags and resizes the same way. Any look is one click away, and Moundshroud\'s own look is one of them.', '<button class="pri" data-a="osthemes">Choose a system look</button>', 'theme skin desktop era retro grey boxy glossy flat tiles centred open source linux distro orange top green menu ocean blue grid shell swirl obsidian rolling gecko teal deep blue cobalt system look') +
      row('Desktop settings', 'Make the desktop your own, the way a Linux desktop can be: icon size and names, the taskbar along the bottom or the top with its own size and clock, an accent colour, animation, and whether windows remember their size and place. Icons can be dragged anywhere on the wallpaper and opened with a double-click; window edges and corners resize a window, and a maximised window covers the whole screen including the taskbar.', '<button class="pri" data-a="oscustom">Open desktop settings</button>', 'customize linux distro kde gnome desktop settings taskbar top bottom size icons accent colour resize drag double click window') +
      row('Desktop icons', 'The column of app icons down the left of the wallpaper. The taskbar stays either way; right-click an icon to pin it to the taskbar or hide it.', tog('osicons', ls.get('osicons', '1') !== '0'), 'desktop icons shortcuts left column hide show') +
      row('Today at start-up', 'When Moundshroud opens, the real Today page fills the screen, with the date, what is coming up, the study cards that are due and every card Today holds.', tog('os_today', ls.get('os_today', '1') !== '0'), 'today window fullscreen start launch open notes home') +
      row('Password when Moundshroud boots up', 'Ask for a password on a lock screen when Moundshroud boots up. Toggle this off and the next time you boot up there will be no password.', tog('lockon', ls.get('lock', '1') !== '0'), 'password boot bootup boot up startup start-up lock unlock passcode sign in login security start open optional skip disable moundshroud') +
      row('Motion', 'How much Moundshroud moves: the cross-fade between pages, the lift when you hover a card, the loading bar and the small touches on buttons. <b>Subtle</b> keeps everything but calmer, and is what Windows asks for when you have animations turned off. <b>Off</b> leaves the app perfectly still - nothing moves, but colours and highlights still tell you what is happening.', '<div id="smot" style="display:flex;gap:6px"></div><button class="ib" data-a="replayboot" title="Watch the Moundshroud opening sequence again">✨ Replay intro</button>', 'motion animation transition speed reduced movement accessibility still smooth intro boot splash') +
      (TH && TH.styles ? '<div class="sxrow" data-k="interface style shape animation" style="display:block"><div style="padding:2px 0 8px"><b>Interface style</b> <span class="small mute">how the app is shaped and animated</span></div><div id="sst" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;margin-bottom:4px">' + TH.styles.map(s => '<button class="stl' + (s.id === curStyle ? ' on' : '') + '" data-s="' + s.id + '" title="' + esc(s.note) + '" style="text-align:left;padding:10px 12px;border-radius:12px;border:2px solid ' + (s.id === curStyle ? 'var(--acc)' : 'var(--line)') + ';background:var(--panel2);color:var(--text)"><div class="row" style="justify-content:space-between;margin-bottom:4px"><span style="font-size:20px;line-height:1">' + esc(s.icon) + '</span><span class="small" style="color:var(--acc);font-weight:700">' + (s.id === curStyle ? '✓' : '') + '</span></div><b style="font-size:13.5px;display:block">' + esc(s.name) + '</b><span class="small mute" style="display:block;font-size:11.5px;line-height:1.35;margin-top:2px">' + esc(s.note) + '</span></button>').join('') + '</div></div>' : '') +
      (TH ? '<div class="sxrow" data-k="colours colors theme dark light" style="display:block"><div style="padding:2px 0 8px"><b>Colours</b> <span class="small mute">instant theme palette across all pages</span></div><div id="sth" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px">' + TH.list.map(t => '<button class="thm' + (t.id === cur ? ' on' : '') + '" data-t2="' + t.id + '" title="' + esc(t.note) + '" style="text-align:left;padding:9px 10px;border-radius:12px;border:2px solid ' + (t.id === cur ? 'var(--acc)' : 'var(--line)') + ';background:var(--panel2);color:var(--text)"><span style="display:flex;height:32px;border-radius:8px;overflow:hidden;margin-bottom:6px;border:1px solid rgba(255,255,255,.08)"><i style="flex:2;background:' + t.sw[0] + '"></i><i style="flex:1;background:' + t.sw[1] + '"></i><i style="flex:1;background:' + t.sw[2] + '"></i></span><div class="row" style="justify-content:space-between;gap:4px"><b style="font-size:12.5px">' + esc(t.name) + '</b><span class="small mute" style="font-size:10.5px">' + (t.dark ? 'Dark' : 'Light') + '</span></div></button>').join('') + '</div></div>' : ''));
    h += sec('voice', '🔊', 'Voice & sound', row('Language', 'The language Moundshroud speaks and answers in. Pick it here, then pick a voice below; the list shows only the voices installed for that language. Changing it clears the saved voice, so the best voice for the new language is used.', '<select id="slang" style="max-width:260px">' + (A.language ? A.language.opts() : '<option value="en">English</option>') + '</select>', 'language locale region english spanish french german italian portuguese russian japanese chinese voice accent') +
      row('Voice type', 'Pick male or female and an accent, and the list below shows only matching voices. A voice marked ♀ is female and ♂ is male.', '<select id="vg"><option value="">Male and female</option><option value="m">♂ Male</option><option value="f">♀ Female</option></select><select id="va" style="max-width:200px"><option value="">Any accent or language</option>' + accs.map(a => '<option>' + esc(a) + '</option>').join('') + '</select>', 'voice male female man woman accent british american australian indian irish gender') +
      row('Read-aloud voice', 'Used everywhere Moundshroud speaks: chat answers, voice mode, your buddy, lessons. ' + voices.length + ' installed voices for this language (<span id="vcnt">' + voices.length + '</span> shown). Windows only lists the voices installed on this PC. To get a voice for another language or accent, open Windows Settings, Time &amp; language, Speech, then Add voices, and download it. They work offline once downloaded.', '<select id="sv" style="max-width:260px"><option value="">Automatic (best ' + (A.language ? A.language.name() : 'English') + ' voice)</option>' + vopts + '</select><button class="pri" data-a="vtest">▶ Preview</button>', 'voice speech tts read aloud language') +
      row('Voice sound', 'One click to change how the voice sounds: lower and deeper, brighter and higher, slower or faster. It changes the pitch and speed sliders below.', VSTYLES.map(s => '<button class="chip" data-vs="' + s[0] + '">' + s[0] + '</button>').join(''), 'voice style deep high pitch fast slow sound') +
      row('Speaking speed', 'Slower for learning, faster for skimming.', '<input type="range" id="sr2" min="0.5" max="2" step="0.1" value="' + ls.get('rate', '1') + '" style="width:160px"><span class="small mute" id="srv" style="min-width:34px;text-align:right">' + ls.get('rate', '1') + '×</span>', 'rate speed') +
      row('Pitch', 'Makes the voice lower or higher.', '<input type="range" id="spi" min="0.5" max="1.6" step="0.1" value="' + ls.get('pitch', '1') + '" style="width:160px"><span class="small mute" id="spv" style="min-width:34px;text-align:right">' + ls.get('pitch', '1') + '</span>', 'pitch') +
      row('Voice volume', 'Loudness of the spoken voice.', '<input type="range" id="svo" min="0.1" max="1" step="0.05" value="' + ls.get('svol', '1') + '" style="width:160px">', 'volume loud') +
      row('Game sound effects', 'Clicks, captures, coins and the rest.', tog('sfx', A.sfx ? A.sfx.on : true) + (A.sfx ? '<input type="range" id="sfv" min="0" max="1" step="0.05" value="' + A.sfx.vol + '" style="width:120px">' : ''), 'sfx effects sounds') +
      row('Music', 'Theme music in games and the Music tab volume.', tog('mus', A.music ? A.music.on : true) + (A.music ? '<input type="range" id="muv" min="0" max="1" step="0.05" value="' + A.music.vol + '" style="width:120px">' : ''), 'music theme songs volume') +
      row('Sound test', 'Hear a sample of every game sound.', '<button class="ib" data-a="sounds">Open Sounds</button>', 'sounds'));
    h += sec('buddy', '🦉', 'Your buddy',
      row('Show the buddy', 'The animated companion in the bottom-left corner. Click it to chat, drag it anywhere, or tell it what to do.', tog('bshow', A.companion ? A.companion.isOn() : true), 'companion pet hide show') +
      row('Free roaming', 'Let your buddy physically walk around the screen, perch on cards, and explore when idle.', tog('broam', A.companion ? A.companion.roaming : true), 'companion roam walk move around explore') +
      '<div class="sxrow" data-k="choose buddy pet owl fox octopus robot dragon sloth penguin cat hoot fenn inky bolt ember sloane pip miso" style="display:block"><div style="padding:2px 0 8px"><b>Choose your buddy</b> <span class="small mute">bespoke articulated companions</span></div><div id="sbd" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin-bottom:4px">' + buddies.map(b => '<button class="ib' + (b.i === bcur ? ' on' : '') + '" data-b="' + b.i + '" style="display:flex;align-items:center;gap:10px;padding:8px 11px;border-radius:12px;text-align:left;height:auto" title="' + esc(b.n + (b.role ? ' — ' + b.role : '')) + '"><span style="width:36px;height:36px;flex:none;display:inline-flex;align-items:center;justify-content:center">' + (window.PetAnim ? PetAnim.html(b.e) : b.e) + '</span><span style="min-width:0;line-height:1.25"><b style="display:block;font-size:13px">' + esc(b.n) + '</b><span class="small mute" style="display:block;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(b.role || 'Companion') + '</span></span></button>').join('') + '</div></div>' +
      row('Read the buddy\'s answers aloud', 'Uses the voice chosen above.', tog('bspeak', bool('buddy_speak', false)), 'buddy speak aloud') +
      row('Talk to your buddy', 'Open its interactive HUD now, or ask it to do a trick.', '<button class="pri" data-a="buddychat">Open chat</button><button class="ib" data-a="buddytrick">✨ Do a trick</button>', 'chat trick flip dance') +
      row('Characters remember you', 'Chess opponents, poker players, legends, coaches, friends and your buddy remember what you tell them and what you do together, in every game. See who knows you, or make them forget.', '<button class="ib" data-a="chars">Who remembers me</button><button class="ib dang" data-a="forgetchars">Forget all</button>', 'memory characters remember forget privacy') +
      row('Wake word: “Hey Moundshroud”', 'Say “Hey Moundshroud” to open voice mode, even when the window is closed. The tray helper listens with the speech recognizer built into Windows, which runs offline: nothing you say leaves this PC, and it only listens for the wake phrase. Off by default. You can also switch it from the tray icon menu. If it wakes by mistake, or not at all, speak the phrase clearly; Windows may need microphone access for desktop apps (Windows Settings › Privacy › Microphone).', '<button class="ib" data-a="wake" id="swake">Checking…</button><span class="small mute" id="swakest"></span>', 'wake word hey moundshroud voice microphone listen hands free hotword') +
      row('Characters speak aloud', 'Every character has their own voice (boy, girl, older, young, robot). Animals make their animal noise first. You can also talk to opponents with the microphone button in the chess opponent panel.', '<button class="ib" data-a="cvox">' + (A.cvoice && A.cvoice.auto ? 'On' : 'Off') + '</button>', 'voice speak aloud characters animals robot') +
      row('Communities', 'The Chess Community (chess tab) keeps chatting whether or not you are there. Turn the AI model off for chatter to use quick built-in lines instead (lighter on the PC).', '<button class="ib" data-a="ccai">AI chatter: ' + (ls.get('cmai', '1') !== '0' ? 'On' : 'Off') + '</button>' + ' <button class="ib" data-a="cnote">Message alerts: ' + (ls.get('cmnote', '1') !== '0' ? 'On' : 'Off') + '</button>', 'community chat chatter ai town hollow creek') +
      row('Back up characters', 'Save or restore everything the characters remember, the communities and the voices you set. (The AI Commons chats are meant to disappear, so they are not included.)', '<button class="ib" data-a="cbak">Export</button><button class="ib" data-a="cimp">Import</button>', 'backup export import restore characters memory community'));
    h += sec('ai', '🧠', 'AI & power',
      row('Default model', 'Every model dropdown in the app lists your models from largest to smallest. Pick a default model here to pin it to the top and use it by default everywhere; choose <b>Last model picked in Chat</b> to make whichever model you last chose in Chat the default, wherever you are; leave on Automatic to order strictly by size.', '<select id="sdefmodel" style="max-width:300px"><option value="">Automatic (largest first)</option></select>', 'default model order size largest smallest sort dropdown chat ai last picked follow remember') +
      row('Sync Ollama models to LM Studio', 'Whenever you pull or create a local model in Ollama, automatically link its GGUF into LM Studio (zero extra disk space) so it appears in LM Studio right away.<div id="slmsyncst" style="margin-top:3px"></div>', '<label class="chk" style="margin:0;gap:7px"><input type="checkbox" id="slmsync" checked> <span class="small mute" id="slmsynclbl">On</span></label><button class="ib" id="slmsyncnow" type="button">Sync now</button>', 'lm studio lmstudio ollama sync pull models gguf hardlink mirror') +
      row('Low-power mode', 'A smaller AI model, no animations and shorter model memory. Good on battery.', tog('lp', A.power && A.power.on), 'battery power small model') +
      row('Agent harness', 'The program that drives the AI in Chat › Agent. <b>Claude Code</b> (default) asks you before each guarded action. <b>jcode</b> is a fast open-source harness; it runs its own tools and asks only when it decides to. <b>Moundshroud Code</b> is built into this app: it has no outside program, works only in the folder you chose unless you allow the whole PC, and stops before anything that could damage the PC. All three use your local models through Ollama, or the free frontier AI if you pick it. Switching ends the running agent session.', '<select id="hkind" class="ib"><option value="claude">Claude Code</option><option value="jcode">jcode</option><option value="native">Moundshroud Code</option></select><span class="small mute" id="hkindst"></span>', 'agent harness claude code jcode moundshroud code built in coding agent switch engine') +
      row('Delete all chat history', 'Removes every saved chat in the Chat tab.', '<button class="ib dang" data-a="clrchat">Delete chats</button>', 'chats history delete') +
      row('Opponents and players reply from the AI', 'Chess opponents, poker players, club members and friends answer with the local AI. Turn off for short canned lines.', tog('olai', bool('olai', true)), 'opponent chat ai replies') +
      row('Internet access for the assistant', 'Off by default. Switched on, the chat can search the web and read pages when you tick <b>&#127760; Web</b> under the message box, and Moundshroud shows what it read as sources you can click. Searches leave this PC from your own connection, and Moundshroud refuses to fetch anything on your own network (the router, other devices, itself).', '<label class="chk" style="margin:0;gap:7px"><input type="checkbox" id="cweb"> <span class="small mute">Allow</span></label><button class="ib" data-a="webtest">Try a search</button>', 'internet online web search look up network privacy firewall') +
      '<div class="sxrow" data-k="free frontier ai no key auto fallback unlimited model ovhcloud pollinations qwen gpt oss llama" style="display:block"><div style="flex:1;min-width:0"><b>✦ Free frontier AI (no key)</b>' +
      '<div class="small mute" style="margin-top:3px;line-height:1.48">Moundshroud tries the next free route when a provider is unavailable or rate-limited, then tries an installed model if one is available. Pick <b>✦ Free frontier · auto</b> in the Chat model picker, or press the button below.</div>' +
      '<div id="frbox" class="small" style="margin-top:10px">Checking the free routes…</div></div></div>' +
      '<div class="sxrow" data-k="claude anthropic api key online ai cloud model groq openrouter gemini nim free llm" style="display:block"><div style="flex:1;min-width:0"><b>&#9729; Online AI</b>' +
      '<div class="small mute" style="margin-top:3px;line-height:1.48">Off by default. Pick a provider, add your API key, and Moundshroud will answer with that model instead of the local one. <b>Anthropic (Claude)</b> is billed by Anthropic. <b>Free LLM providers</b> (Groq, OpenRouter, Google Gemini, NVIDIA NIM, Mistral, Cohere, Cloudflare, and more) offer free tiers - no credit card needed for most. The key is kept on this PC in <code>data\\cloud.json</code>, encrypted by Windows for your account, never shown to this window.</div>' +
      '<div class="small" id="clstate" style="margin-top:10px"></div><div id="clbox" style="margin-top:10px"></div></div></div>' +
      '<div class="sxrow" data-k="free online models free api catalog blockrun kilo ovh groq openrouter gemini" style="display:block"><b>Free online models</b><div id="free-api-connections" style="margin-top:8px">Loading providers…</div></div>' +
      '<div class="sxrow" data-k="no-key free api open ai cloud model glhf chutes ovhcloud" style="display:block"><div style="flex:1;min-width:0"><b>&#128274; No API Key Required</b>' +
      '<div class="small mute" style="margin-top:3px;line-height:1.48">These providers work without any signup or API key. <b>OVHcloud AI</b> is the one that answers reliably (anonymous tier, 2 requests a minute); Glhf.chat and Chutes.ai are often down or rate limited. The <b>✦ Free frontier AI</b> box above already uses whichever of these is working. Nothing leaves this PC except your prompt to the provider; no keys are stored.</div>' +
      '<div class="small" id="nkstate" style="margin-top:10px"></div><div id="nkbox" style="margin-top:10px"></div></div></div>');
    h += sec('persona', '🎭', 'Personality',
      '<div class="sxrow" data-k="personality persona character tone voice how the assistant acts thinks behaviour behavior instructions custom system prompt julius caesar book context style" style="display:block">' +
      '<div class="small mute" style="line-height:1.5;margin-bottom:10px">How the main assistant in <b>Chat</b> acts and thinks: its tone, its style, and any standing instruction you want it to keep. This is added to the start of every chat. Leave it blank for the normal helpful, concise assistant. (The Bible Expert, your buddy and the game characters keep their own personalities.)</div>' +
      '<div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px">' + PRESETS.map(p => '<button class="chip" data-p="' + esc(p[1]) + '" title="' + esc(p[1]) + '">' + esc(p[0]) + '</button>').join('') + '</div>' +
      '<textarea id="spersona" rows="5" spellcheck="true" placeholder="e.g. Talk like a calm, encouraging mentor and keep answers short. I am writing a fantasy novel, so when I ask about my story, stay in that world." style="width:100%;box-sizing:border-box;line-height:1.55;resize:vertical;padding:11px 14px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font:inherit">' + esc(ls.get('persona', '')) + '</textarea>' +
      '<div class="row" style="gap:10px;margin-top:8px;align-items:center"><button class="ib" data-a="personareset">Clear</button><span class="small" style="color:var(--ok);font-weight:600" id="sperss"></span></div>' +
      '</div>' +
      row('What the assistant remembers about you', 'Facts the assistant has saved and adds to every chat, such as a book you are writing. Open this to read, edit or delete any of them. Deleting the book note here is how you stop it coming up.', '<button class="ib" data-a="mem">Manage memory</button>', 'memory remember facts about me julius caesar book writing forget edit delete context'));
    h += sec('phone', '📱', 'Phone access', '<div id="rmbox" data-k="phone remote mobile tailscale wifi wi-fi access pin wake on lan bios smart plug away" class="sxrow small" style="display:block">Checking…</div>');
    h += sec('privacy', '🔒', 'Privacy', '<div id="prvbox" data-k="privacy private tracking online offline voices microsoft google news internet" class="sxrow small mute" style="display:block">Checking…</div>' +
      row('Ask for a password when Moundshroud boots up', 'The app opens on a lock screen instead of going straight in. The default password is <b>Moundshroud</b>, and the lock screen says so until you change it. Toggle this off and the next time Moundshroud boots up there will be no password; nothing else changes.', tog('lockon', ls.get('lock', '1') !== '0'), 'password boot bootup boot up startup start-up lock unlock passcode sign in login security start open optional skip disable moundshroud') +
      row('Lock screen password', 'Change the password, put it back to the default, or lock the app now. Only a scrambled copy is kept on this PC, never the password itself.', '<button class="pri" data-a="lockpw">Change password</button><button class="ib" data-a="locknow">Lock now</button>', 'change password lock screen passcode reset default lock now'));
    h += sec('chess', '♟', 'Chess',
      row('Chess app', 'Classic is Moundshroud\'s own chess section. Fianchetto is Leif\'s chess app (books you can play through, Board Sense training, Smart Tactics, repertoire, story mode and more), shown inside this window. Switch back any time.', (A.chessMode ? A.chessMode.switchHtml() : '') + '<button class="ib" data-cm-copy title="Copy your classic chess progress into Fianchetto again, the next time it opens">Copy my progress again</button>', 'fianchetto leif classic chess app mode switch books board sense') +
      row('Board and pieces', 'Colours, piece sets, coordinates, highlights, animation and sounds.', '<button class="ib" data-a="cset">Open board settings</button>', 'board theme pieces coordinates') +
      row('Stockfish engine (default)', 'The very strong open-source engine (about 3500 Elo) plays levels 1400 and up and does deep game analysis. Off in low-power mode, where the built-in engine is used. You can also switch engines at the top of the chess tab.', tog('sfuse', bool('sf_use', true)), 'stockfish engine strong analysis') +
      row('Study in the background', 'While Moundshroud is open and you are idle, the engine builds a deep opening book and studies your games. Low priority, one thread by default.', tog('sfstudy', true) + '<button class="ib" data-a="lab">Engine Lab</button>', 'study learn book engine lab cpu') +
      row('Premoves', 'Queue moves while your opponent is thinking (Online games).', tog('olpre', bool('olpre', true)), 'premove') +
      row('Voice moves for chess', 'A voice dock appears whenever a chess board is open: say a move or describe it roughly, hear moves read aloud, play blindfold, or go hands-free. Press V to speak.', tog('cvon', ls.get('chvoice', '') ? (JSON.parse(ls.get('chvoice', '{}')).on !== 0) : true), 'voice moves chess blind blindfold speak microphone accessibility') +
      row('Chess walkthrough', 'An interactive tour of every chess feature.', '<button class="pri" data-a="walk:chess">Start</button>', 'tutorial chess learn'));
    h += sec('games', '🎮', 'Games & cards',
      row('Card size', 'For Solitaire, Blackjack and Texas Hold\'em.', '<select id="scs">' + [['1', 'Normal'], ['1.3', 'Large'], ['1.6', 'Huge']].map(o => '<option value="' + o[0] + '"' + (ls.get('card_cs', '1.3') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>', 'cards size big') +
      row('Solitaire: draw 3', 'Turn over three cards at a time.', tog('sol3', bool('sol_d3', false)), 'solitaire') +
      row('Show game tutorials automatically', 'Offer a walkthrough the first time you open each game.', tog('hauto', bool('help_auto', true)), 'tutorial help how to play') +
      row('Reset game tutorials', 'Show every game\'s walkthrough again as if new.', '<button class="ib" data-a="resethelp">Reset</button>', 'reset'));
    h += sec('help', '🧭', 'Walkthroughs & help',
      row('First-run setup wizard', 'Launch the graphical 4-step welcome wizard to pick your theme, check local AI readiness, and set Offline & Privacy defaults.', '<button class="pri" data-a="onboard">✨ Open Setup Wizard</button>', 'setup wizard onboarding welcome first run desktop install') +
      row('App tour', 'A guided, interactive walkthrough of every tab. You click the real buttons.', '<button class="pri" data-a="walk:app">Start</button>', 'tour tutorial walkthrough') +
      row('Chess in depth', 'Every chess feature: Play, Online, Daily, Clubs, Analysis, Puzzles, variants and more.', '<button class="pri" data-a="walk:chess">Start</button>', 'chess tutorial') +
      row('Community and characters tour', 'The chess Community, voices, memories and the daily digest.', '<button class="ib" data-a="walk:community">Start</button>', 'community characters voices tour walkthrough') +
      row('Settings tour', 'What is in this page.', '<button class="ib" data-a="walk:settings">Start</button>', 'settings tour') +
      row('Entertainment tour', 'The games, cards and how to play them.', '<button class="ib" data-a="walk:games">Start</button>', 'games tour') +
      row('Full presentation', 'The long, narrated presentation of every sub-page.', '<button class="ib" data-a="present">Open</button>', 'presentation') +
      row('Written guide', 'Searchable guide and what is new.', '<button class="ib" data-a="guide">Open the guide</button>', 'guide help what is new changelog'));
    h += sec('data', '💾', 'Backup & data',
      row('OPSEC Bible updates', 'Once a day, with internet access on, Moundshroud looks for a newer OPSEC Bible (Library). Off: it only tells you, and you press Update. On: it downloads the new version by itself.', tog('opsecauto', bool('opsecb_auto', false)), 'opsec bible updates download automatic library privacy') +
      row('Restart Moundshroud', 'Refreshes the running program so code and libraries that changed on disk take effect: after an update, or when a page says a part is missing. It closes and starts again by itself; your notes, chats and settings are kept, but anything being written or run stops.', '<button class="ib" data-a="restart">Restart now</button>', 'restart reload refresh server app reopen close start again changes take effect') +
      row('Back up everything', 'One zip with your notes, flashcards, chats, prompts, reminders and everything Moundshroud remembers (settings, progress, chess careers, scores, favourites, playlists). Choose where to save it, such as an external drive.', '<button class="pri" data-a="fullbak">Back up now</button>', 'backup export full everything save') +
      row('Share this app', 'Create a portable zip of the current Moundshroud version (code only, no personal data) that your friends can unzip and run. Includes the server, web UI, and all built-in features.', '<button class="ib" data-a="shareapp">Create shareable zip</button><span class="small mute" id="shareappstatus" style="margin-left:10px"></span>', 'share app export portable zip send friend') +
      (isAuthor ? row('Push to GitHub', 'Commit all changes and push to the configured Git remote (usually origin on GitHub). Shows the repo URL after pushing. If GitHub\'s copy has a different history for the branch (for example commits that were amended on this PC), the push replaces it with this PC\'s version instead of failing. The ⚠️ button beside it skips the safety scan and the pre-push hook, for when the scan blocks a change you have already checked, and it exists only on the author copy.', '<button class="ib" data-a="gitpush">Push to GitHub</button><button class="ib dang" data-a="gitpushforce" style="margin-left:8px" title="Author only. Pushes even when the safety scan or the pre-push hook blocks it, after a second click to confirm.">⚠️ Push anyway</button><span class="small mute" id="gitpushstatus" style="margin-left:10px;white-space:pre-wrap"></span>', 'git push github remote commit') : '') +
      row('Auto-commit changes to git', 'When an assistant finishes a turn, your changes to Moundshroud’s code are saved to git on this PC, so work is never lost. Turn it off to stop the automatic commits.', '<label class="chk" style="margin:0;gap:7px"><input type="checkbox" id="sacommit"> <span class="small mute">On</span></label>', 'auto commit git version control backup history save changes undo') +
      row('About this version', '<span id="aboutver">Moundshroud ' + A.version + ' (built ' + A.built + ')</span>. ' + (() => { const t = A.selftest && A.selftest.last(); return t ? 'Last self-test: ' + new Date(t.at).toLocaleDateString() + ', ' + t.checks + ' checks, ' + (t.bad ? t.bad + ' need attention' : 'all passed') + '.' : 'No self-test has been run yet.'; })(), '', 'about version build') +
      row('Updates', '<div id="updbox" class="small mute">Reading…</div>', '', 'update updates newer new version upgrade download install') +
      row('Run a self-test', 'Opens every tab and page in turn, and checks that the files and the local services respond. Takes about a minute. Run it after any update.', '<button class="ib" data-a="selftest">Run the test</button>', 'test check health diagnose broken errors') +
      row('Problems &amp; crash log', 'Whenever something fails, the reason is written to <code>data\\problems.log</code> on this PC (never sent anywhere) and the app keeps running instead of closing. Open it to see what happened, or copy it to send on when a page misbehaves.', '<button class="ib" data-a="problems">Show</button>', 'problems crash log error diagnose bug report') +
      row('Restore from a backup', 'Choose a full backup (or an older Moundshroud backup). Matching items are replaced; anything not in the backup is left alone.', '<button class="ib" data-a="restore">Choose a backup</button>', 'restore import') +
      row('Check a backup without restoring it', 'Read the archive and verify its checksums without changing your current files or settings.', '<button class="ib" data-a="verifybackup">Choose a backup to check</button>', 'verify check backup integrity test rehearsal') +
      row('Where is my disk space going?', 'Storage report for the app, library and models.', '<button class="ib" data-a="storage">Open</button>', 'storage disk') +
      row('Reset chess data', 'Clears your saved chess games, ratings, daily games, clubs and friends. Cannot be undone.', '<button class="ib dang" data-a="resetchess">Reset chess</button>', 'reset chess ratings clubs'));
    h += sec('shell', '🐚', 'moundshell',
      row('Open the moundshell', 'A bash shell whose only disk is this app\'s source. A file you change is written back into the app — inside its own folders, never anything else on the PC.', '<button class="ib" id="set-appshell">Open the shell</button>', 'moundshell app shell bash terminal sandbox developer code') +
      row('What is real here', 'Every name, email, IP address, document and secret in the sandboxes is invented. The terminals are simulations: nothing connects to a network, touches a real machine, or attacks anything. Network commands only describe the browser you are using.', '', 'legal fictional simulated safe disclaimer privacy network'));
    h += sec('keys', '⌨', 'Shortcuts & about',
      row('In the app', '<kbd>Ctrl</kbd>+<kbd>K</kbd> search and commands · <kbd>Ctrl</kbd>+<kbd>N</kbd> new chat · <kbd>Alt</kbd>+<kbd>1</kbd> to <kbd>Alt</kbd>+<kbd>9</kbd> jump to an area · <kbd>Ctrl</kbd>+<kbd>,</kbd> settings · <kbd>F1</kbd> guide · <kbd>Esc</kbd> closes or stops', '<button class="ib" data-a="keys">See the full list</button>', 'keyboard hotkeys shortcuts keys') +
      row('Anywhere in Windows', '<kbd>Ctrl+Alt+A</kbd> open Moundshroud · <kbd>Ctrl+Alt+Q</kbd> ask about selected text · <kbd>Ctrl+Alt+S</kbd> read text from the screen · <kbd>Ctrl+Alt+N</kbd> quick note · <kbd>Ctrl+Alt+V</kbd> talk · <kbd>Ctrl+Alt+E</kbd> emergency info', '', 'hotkeys windows tray') +
      row('Privacy', 'Everything runs on this PC unless you switch something on. The 🔒 Privacy section above lists exactly what can leave it. Right-click the tray icon to start Moundshroud with Windows.', '', 'privacy offline')) +
      '<div id="stghost" style="margin-top:16px"></div>' +
      '<div id="sxempty" class="nm" style="text-align:center;padding:48px 20px;color:var(--mute)"><div style="font-size:28px;margin-bottom:6px">🔎</div><b style="color:var(--text);font-size:15px">No settings match that search</b><div class="small" style="margin:4px 0 12px">Try another word like <i>theme</i>, <i>voice</i>, <i>privacy</i>, or <i>backup</i>.</div><button class="ib" id="sxempclr">Show all settings</button></div>';
    return h;
  }

  /* the wake word lives in the tray helper (Listener.cs); the server only keeps the switch (data\wake-on) and the helper's last report */
  const WAKEST = s => !s ? '' : s === 'listening' ? 'Listening for “Hey Moundshroud”.' : s === 'off' ? '' : /^error/.test(s) ? 'Could not listen: ' + s.replace(/^error:\s*/, '') : s;
  async function wakeShow(r) {
    const b = root && root.querySelector('#swake'), t = root && root.querySelector('#swakest'); if (!b) return;
    if (!r) { try { r = await A.api('/api/wake'); } catch (e) { b.textContent = 'Unavailable'; return; } }
    b.textContent = r.on ? 'On' : 'Off'; b.classList.toggle('on', !!r.on);
    if (t) t.textContent = r.on ? (WAKEST(r.status) || 'Starting… (the tray helper picks this up within a few seconds)') : '';
  }
  async function wakeSet(b) {
    let cur; try { cur = await A.api('/api/wake'); } catch (e) { return; }
    let r; try { r = await A.api('/api/wake', { on: !cur.on }); } catch (e) { A.toast('Could not change the wake word.'); return; }
    wakeShow(r); if (r.on) { A.toast('Say “Hey Moundshroud” to open voice mode.'); setTimeout(wakeShow, 5000); }
  }
  async function initDefModel($$) {
    const sel = $$('#sdefmodel'); if (!sel || !A.modelOrder) return;
    const LAST = A.modelOrder.LAST || '__last__';
    try {
      const r = await A.api('/api/models');
      A.modelOrder.sync(r && typeof r.defaultModel === 'string' ? r.defaultModel : undefined);
      const following = A.modelOrder.isLast ? A.modelOrder.isLast() : false;
      const cur = A.modelOrder.get();
      const list = A.modelOrder.sort((r && r.models) || [], '');
      const isCopy = m => !m.cloud && /-agent(-\d+k)?(:|$)/i.test(m.name);
      const main = list.filter(m => !isCopy(m)), copies = list.filter(isCopy);
      const opt = m => '<option value="' + esc(m.name) + '"' + (!following && A.modelOrder.matches(m, cur) ? ' selected' : '') + '>' + esc(A.modelOrder.label(m, { noDefaultTag: true })) + '</option>';
      const hasCur = following || !cur || list.some(m => A.modelOrder.matches(m, cur));
      sel.innerHTML = '<option value=""' + (!cur && !following ? ' selected' : '') + '>Automatic (largest first)</option>' +
        '<option value="' + LAST + '"' + (following ? ' selected' : '') + '>Last model picked in Chat</option>' +
        (hasCur ? '' : '<option value="' + esc(cur) + '" selected>' + esc(A.modelOrder.bare(cur)) + ' (saved)</option>') +
        (copies.length ? '<optgroup label="Models">' + main.map(opt).join('') + '</optgroup><optgroup label="Agent tab copies">' + copies.map(opt).join('') + '</optgroup>' : main.map(opt).join(''));
    } catch (e) { }
    sel.onchange = async () => {
      const v = sel.value;
      await A.modelOrder.set(v);
      A.toast(v === LAST ? 'Default model now follows the last model you pick in Chat.' : v ? ('Default model set to ' + A.modelOrder.bare(v) + '.') : 'Default model set to Automatic (largest first).');
    };
  }
  async function initLmSync($$) {
    const chk = $$('#slmsync'), lbl = $$('#slmsynclbl'), btn = $$('#slmsyncnow'), st = $$('#slmsyncst');
    if (!chk || !btn) return;
    const draw = r => {
      if (!r) return;
      chk.checked = r.enabled !== false;
      if (lbl) lbl.textContent = chk.checked ? 'On' : 'Off';
      if (st) st.textContent = !r.installed ? 'LM Studio folder not found on this PC.' : (r.synced ? r.synced + ' Ollama model' + (r.synced === 1 ? '' : 's') + ' linked in ' + r.targetDir + (r.watching ? ' (watching live)' : '') : (r.targetDir ? 'Target: ' + r.targetDir : ''));
    };
    try { draw(await A.api('/api/lmstudio/status')); } catch (e) { }
    chk.onchange = async () => {
      const r = await A.api('/api/lmstudio/sync', { enabled: chk.checked }).catch(() => null);
      draw(r);
      A.toast(chk.checked ? 'LM Studio auto-sync is on.' : 'LM Studio auto-sync is off.');
    };
    btn.onclick = async () => {
      btn.disabled = true;
      const r = await A.api('/api/lmstudio/sync', {}).catch(() => null);
      btn.disabled = false;
      draw(r);
      if (!r) return A.toast('Could not sync to LM Studio.');
      if (!r.installed) return A.toast('LM Studio was not found on this PC.');
      A.toast(r.linked ? ('Added ' + r.linked + ' new model' + (r.linked === 1 ? '' : 's') + ' to LM Studio.') : ('LM Studio is up to date (' + (r.synced || 0) + ' models).'));
    };
  }
  /* ---------- Header Offline Status Pill + Settings Dual Kill-Switches ---------- */
  function syncHeaderOfflinePill(st) {
    const hdr = document.querySelector('header');
    if (!hdr) return;
    let pill = document.getElementById('oa-off-pill');
    const appOff = !!(st && st.appOffline);
    const pcOff = !!(st && st.pcOffline);
    if (!appOff && !pcOff) {
      if (pill) pill.remove();
      return;
    }
    if (!pill) {
      pill = document.createElement('button');
      pill.id = 'oa-off-pill';
      pill.type = 'button';
      pill.className = 'ib';
      pill.style.cssText = 'font-size:11px;font-weight:700;padding:4px 9px;border-radius:999px;display:inline-flex;align-items:center;gap:5px;white-space:nowrap';
      pill.onclick = () => open('offline');
      const cog = document.getElementById('cog');
      if (cog && cog.parentNode) cog.parentNode.insertBefore(pill, cog);
      else hdr.appendChild(pill);
    }
    if (pcOff) {
      pill.style.background = 'rgba(245,158,11,.22)';
      pill.style.borderColor = 'rgba(251,191,36,.65)';
      pill.style.color = '#fbbf24';
      pill.textContent = appOff ? '✈️ PC + APP OFFLINE' : '✈️ PC OFFLINE';
      pill.title = 'This PC is air-gapped offline. Click to manage Offline & Air-Gap switches.';
    } else {
      pill.style.background = 'rgba(16,185,129,.22)';
      pill.style.borderColor = 'rgba(52,211,153,.65)';
      pill.style.color = '#34d399';
      pill.textContent = '🛡️ APP OFFLINE';
      pill.title = 'Moundshroud App Offline Lockdown is ON. Click to manage.';
    }
  }

  async function initOfflineSwitches($$, onPrivacyRefresh) {
    const appSw = $$('#off-app-sw'), appCard = $$('#off-app-card'), appPill = $$('#off-app-pill'), appMeta = $$('#off-app-meta');
    const pcSw = $$('#off-pc-sw'), pcCard = $$('#off-pc-card'), pcPill = $$('#off-pc-pill'), pcMeta = $$('#off-pc-meta');
    if (!appSw || !pcSw) return;

    const render = st => {
      if (!st) return;
      syncHeaderOfflinePill(st);
      const aOn = !!st.appOffline;
      appSw.checked = aOn;
      if (appCard) appCard.classList.toggle('on', aOn);
      if (appPill) appPill.textContent = aOn ? 'APP AIR-GAPPED' : 'NORMAL';
      if (appMeta) appMeta.textContent = aOn
        ? ('All external app connections blocked' + (st.blockedCount ? ' (' + st.blockedCount + ' blocked this session)' : '') + ' · Localhost active')
        : 'App follows your normal per-feature internet switches below.';

      const pOn = !!st.pcOffline;
      pcSw.checked = pOn;
      pcSw.disabled = st.supported === false;
      if (pcCard) pcCard.classList.toggle('on', pOn);
      if (pcPill) pcPill.textContent = st.supported === false ? 'WINDOWS ONLY' : (pOn ? 'PC AIR-GAPPED' : 'ONLINE');
      if (pcMeta) {
        const ads = Array.isArray(st.adapters) ? st.adapters : [];
        if (st.supported === false) pcMeta.textContent = 'PC-wide network shutoff requires Windows.';
        else if (!ads.length) pcMeta.textContent = 'No physical Wi-Fi/Ethernet adapters detected.';
        else pcMeta.textContent = 'Adapters: ' + ads.map(a => a.name + ' (' + a.status + ')').join(' · ');
      }
    };

    const load = async () => {
      try {
        const r = await fetch('/api/offline/status');
        if (!r.ok) throw new Error('restart');
        render(await r.json());
      } catch (e) {
        if (appPill) appPill.textContent = 'RESTART APP';
        if (pcPill) pcPill.textContent = 'RESTART APP';
        if (appMeta) appMeta.textContent = 'Restart Moundshroud once to activate Offline Lockdown controls.';
      }
    };
    load();

    appSw.onchange = async () => {
      const want = appSw.checked;
      appSw.disabled = true;
      try {
        const r = await fetch('/api/offline/app', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ offline: want }) });
        if (!r.ok) throw new Error('Restart Moundshroud once to activate App Offline Lockdown.');
        const d = await r.json();
        await load();
        A.chat?.loadModels();
        A.emit('model-availability', d.appOffline);
        if (onPrivacyRefresh) onPrivacyRefresh();
        A.toast(want ? '🛡️ App Offline Lockdown ON — zero external traffic can leave Moundshroud.' : 'App Offline Lockdown OFF — normal settings restored.', 5000);
      } catch (err) {
        appSw.checked = !want;
        A.toast(err.message || 'Could not change App Offline Lockdown.', 5000);
      } finally {
        appSw.disabled = false;
      }
    };

    pcSw.onchange = async () => {
      const want = pcSw.checked;
      if (want) {
        const ok = await A.confirm(
          'Disable all physical Wi-Fi and Ethernet adapters on this computer so the entire PC goes completely offline? (Windows may show an Administrator UAC prompt. Local Moundshroud AI, your files, offline library & downloaded 3D Globe regions will keep working. Toggle this switch back off anytime to reconnect.)',
          { title: 'Shut Computer Totally Offline' }
        );
        if (!ok) { pcSw.checked = false; return; }
      }
      pcSw.disabled = true;
      if (pcPill) pcPill.textContent = want ? 'DISCONNECTING…' : 'RECONNECTING…';
      try {
        const r = await fetch('/api/offline/pc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ offline: want }) });
        if (!r.ok) throw new Error('Restart Moundshroud once to activate PC Offline controls.');
        const d = await r.json();
        render(Object.assign({ appOffline: appSw.checked }, d));
        if (!d.ok) {
          A.toast(d.error || 'Could not change PC network adapters.', 6000);
        } else {
          A.toast(d.note || (want ? '✈️ This PC is now completely offline.' : '🌐 PC network adapters re-enabled.'), 6000);
        }
      } catch (err) {
        pcSw.checked = !want;
        A.toast(err.message || 'Could not change PC network state.', 5500);
        load();
      } finally {
        pcSw.disabled = false;
      }
    };
  }

  async function runGitPush($$, override) {
    const btns = root ? [...root.querySelectorAll('[data-a="gitpush"], [data-a="gitpushforce"]')] : [];
    const st = $$('#gitpushstatus');
    btns.forEach(b => { b._orig = b._orig || b.textContent; b.disabled = true; b.textContent = override ? '⚠️ Pushing anyway…' : '⏳ Shipping…'; });
    if (st) st.textContent = override ? '⚠️ Safety scan and pre-push hook skipped, pushing anyway…' : '⏳ Scanning secrets & pushing to GitHub…';
    A.toast(override ? 'Pushing without the safety check…' : 'Scanning & pushing to GitHub…', 3500);
    try {
      const resp = await fetch('/api/git/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addAll: true, override: !!override, message: 'Ship from Moundshroud: ' + new Date().toISOString().slice(0, 19).replace('T', ' ') })
      });
      const r = await resp.json().catch(() => ({ ok: false, error: 'HTTP ' + resp.status }));
      if (resp.ok && r && r.ok) {
        const shaTag = r.sha ? (' · ' + r.sha) : '';
        const msg = r.upToDate
          ? ('Already up to date on GitHub (' + (r.branch || 'main') + shaTag + ')')
          : ('Shipped to GitHub (' + (r.branch || 'main') + shaTag + (r.forced ? ' · synced' : '') + (r.override ? ' · safety check skipped' : '') + ')');
        if (st) {
          st.innerHTML = '✅ ' + (r.repo && r.repo !== 'unknown'
            ? ('<a href="' + esc(r.repo) + '" target="_blank" rel="noopener noreferrer">' + esc(msg) + '</a>')
            : esc(msg));
        }
        A.toast('✅ ' + msg, 7000);
      } else {
        /* every reason is shown, not just the first: the server sends the full list with the error */
        const err = (r && r.error) || ('Push failed (HTTP ' + resp.status + ')');
        const list = Array.isArray(r && r.problems) ? r.problems : [];
        /* the full list goes right under the button, not in a dialog: the settings panel sits above the app's dialog */
        if (st && list.length) {
          st.innerHTML = '❌ ' + esc(err) + '<ul style="margin:6px 0 0;padding-left:18px;line-height:1.6;overflow-wrap:anywhere;white-space:normal;text-align:left">' +
            list.map(p => '<li>' + esc(p) + '</li>').join('') +
            '</ul><div class="small mute" style="margin-top:6px">Fix every line above, or use ⚠️ Push anyway to send it without the check.</div>';
        } else if (st) st.textContent = '❌ ' + err;
        A.toast('❌ ' + err + (list.length ? ' (' + list.length + ' problem' + (list.length === 1 ? '' : 's') + ' listed beside the button)' : ''), 9000);
      }
    } catch (e) {
      const err = e && e.message ? e.message : String(e);
      if (st) st.textContent = '❌ ' + err;
      A.toast('❌ Push error: ' + err, 8000);
    } finally {
      btns.forEach(b => { b.disabled = false; if (b._orig) b.textContent = b._orig; });
    }
  }

  function open(sectionId) {
    close(); root = document.createElement('div'); root.id = 'setx'; root.style.cssText = 'position:fixed;inset:0;z-index:150;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:2vh 2vw';
    const initSec = sectionId || SECS[0][0], initLabel = (SECS.find(s => s[0] === initSec) || SECS[0])[2];
    fetch('/api/is-author').then(r => r.json()).then(j => {
      const isAuthor = j.author;
      root.innerHTML = '<style>#setx .nm{display:none!important}</style><div class="card sx-modal" style="margin:0;padding:0;width:min(1080px,100%);height:min(88vh,880px);display:flex;flex-direction:column;overflow:hidden">' +
        '<div class="sx-head"><div class="sx-brand"><div class="sx-badge"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4"/></svg></div><div><div class="sx-title">Settings</div><div class="sx-sub" id="sxcur">' + esc(initLabel) + '</div></div></div>' +
        '<div class="sx-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/></svg><input id="sq" type="text" placeholder="Search settings (voice, theme, privacy, cards...)" autocomplete="off"><div class="sx-sqmeta"><span id="sqcnt" style="display:none"></span><button type="button" id="sqclr" title="Clear search">✕</button></div></div>' +
        '<span style="flex:1"></span>' + (isAuthor ? '<button class="ib" data-a="gitpush" title="Scan for secrets, commit all changes, and push immediately to GitHub" style="border-color:rgba(52,211,153,.5);color:#34d399;font-weight:700">🚀 Push to GitHub</button>' : '') + '<button class="pri" id="sdone">Done</button></div>' +
        '<div class="sx-main" style="display:flex;flex:1;min-height:0"><div id="snav" style="width:224px;flex:none;border-right:1px solid var(--line);padding:10px;overflow:auto">' + SECS.map((s, i) => '<button class="ib' + (s[0] === initSec ? ' on' : '') + '" data-n="' + s[0] + '" style="--i:' + i + '"><span class="sx-ic">' + s[1] + '</span><span class="sx-lbl">' + s[2] + '</span></button>').join('') + '</div><div id="sbody" style="flex:1;overflow:auto;padding:18px 24px 32px;min-width:0">' + build(isAuthor) + '</div></div></div>';
      document.body.appendChild(root); document.addEventListener('keydown', onKey, true); try { const g = root.querySelector('#stghost'); if (g && A.storage) A.storage.render(g); } catch (e) { }
      const $$ = s => root.querySelector(s), body = $$('#sbody'); root.onclick = e => { if (e.target === root) close(); }; $$('#sdone').onclick = close;
      // ... rest of open function continues here
    const markNav = id => {
      $$('#snav').querySelectorAll('[data-n]').forEach(b => b.classList.toggle('on', b.dataset.n === id));
      const info = SECS.find(s => s[0] === id); if (info && $$('#sxcur')) $$('#sxcur').textContent = info[2];
    };
    $$('#snav').onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; $$('#sq').value = ''; filter(''); markNav(b.dataset.n); const s = body.querySelector('[data-sec=' + b.dataset.n + ']'); if (s) { body.scrollTo({ top: s.offsetTop - 12, behavior: 'smooth' }); s.classList.remove('sx-flash'); void s.offsetWidth; s.classList.add('sx-flash'); setTimeout(() => s.classList.remove('sx-flash'), 900); } };
    body.addEventListener('scroll', () => {
      if ($$('#sq').value.trim()) return;
      const top = body.scrollTop + 60; let curId = SECS[0][0];
      body.querySelectorAll('section[data-sec]').forEach(s => { if (!s.classList.contains('nm') && s.offsetTop <= top) curId = s.dataset.sec; });
      markNav(curId);
    }, { passive: true });
    const filter = q => {
      q = q.trim().toLowerCase(); let hits = 0;
      body.querySelectorAll('.sxrow').forEach(r => { const hide = !!q && !r.dataset.k.includes(q); r.classList.toggle('nm', hide); if (!hide) hits++; });
      body.querySelectorAll('section[data-sec]').forEach(s => s.classList.toggle('nm', !!q && [...s.querySelectorAll('.sxrow')].every(r => r.classList.contains('nm'))));
      if ($$('#sqcnt')) { $$('#sqcnt').style.display = q ? '' : 'none'; $$('#sqcnt').textContent = hits + (hits === 1 ? ' match' : ' matches'); }
      if ($$('#sqclr')) $$('#sqclr').style.display = q ? 'grid' : 'none';
      if ($$('#sxempty')) $$('#sxempty').classList.toggle('nm', !q || hits > 0);
    };
    $$('#sq').oninput = e => filter(e.target.value); $$('#sq').onkeydown = e => e.stopPropagation();
    if ($$('#sqclr')) $$('#sqclr').onclick = () => { $$('#sq').value = ''; filter(''); $$('#sq').focus(); };
    if ($$('#sxempclr')) $$('#sxempclr').onclick = () => { $$('#sq').value = ''; filter(''); $$('#sq').focus(); };
    const TH = window.OA_THEMES;
    wakeShow(); setTimeout(wakeShow, 6000);
    initDefModel($$);
    initLmSync($$);
    if ($$('#sst')) $$('#sst').onclick = e => { const b = e.target.closest('.stl'); if (!b) return; TH.applyStyle(b.dataset.s); $$('#sst').querySelectorAll('.stl').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.style.borderColor = on ? 'var(--acc)' : 'var(--line)'; const ck = x.querySelector('.row span:last-child'); if (ck) ck.textContent = on ? '✓' : ''; }); };
    if ($$('#sth')) $$('#sth').onclick = e => { const b = e.target.closest('.thm'); if (!b) return; TH.apply(b.dataset.t2); $$('#sth').querySelectorAll('.thm').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.style.borderColor = on ? 'var(--acc)' : 'var(--line)'; }); };
    initLooks($$);
    if ($$('#smot') && A.motion) {
      const drawM = () => { const cur2 = A.motion.level; $$('#smot').innerHTML = [['full', 'Full'], ['subtle', 'Subtle'], ['off', 'Off']].map(x => '<button class="ib' + (cur2 === x[0] ? ' on' : '') + '" data-m="' + x[0] + '" title="' + (x[0] === 'full' ? 'everything moves' : x[0] === 'subtle' ? 'calmer, shorter' : 'nothing moves') + '">' + x[1] + '</button>').join(''); };
      drawM();
      $$('#smot').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; A.motion.set(b.dataset.m); drawM(); A.toast('Motion: ' + b.textContent.trim(), 1800); };
      A.on('motion', drawM);
    }
    const sample = () => (A.language ? A.language.greeting() : 'Hello! This is how I sound when I read to you.'); const test = () => { try { A.speech.stop(); A.speech.speak(sample()); } catch (e) { } };
    const refill = () => { const all = (A.speech && A.speech.natural ? A.speech.natural : []).concat('speechSynthesis' in window ? speechSynthesis.getVoices() : []), voices = A.language ? A.language.voices(all) : all, va = $$('#va'); if (va) { const keep = va.value; va.innerHTML = '<option value="">Any accent or region</option>' + Array.from(new Set(voices.map(vacc))).sort(accSort).map(a => '<option' + (a === keep ? ' selected' : '') + '>' + esc(a) + '</option>').join(''); } const sel = $$('#sv'), n = voices.filter(v => (!$$('#vg').value || vgender(v) === $$('#vg').value) && (!va || !va.value || vacc(v) === va.value)).length; sel.innerHTML = '<option value="">Automatic (best ' + (A.language ? A.language.name() : 'English') + ' voice)</option>' + vOpts(voices, ls.get('voice', ''), $$('#vg').value, va ? va.value : ''); $$('#vcnt').textContent = n; if (!n) sel.innerHTML = '<option value="">No ' + (A.language ? A.language.name() : 'English') + ' voice is installed on this PC: add one in Windows Settings, Time & language, Speech</option>'; };
    $$('#vg').onchange = refill; $$('#va').onchange = refill;
    if ($$('#slang')) $$('#slang').onchange = e => { A.language.set(e.target.value); ls.set('voice', ''); refill(); test(); const n = A.language.voices((A.speech && A.speech.natural ? A.speech.natural : []).concat('speechSynthesis' in window ? speechSynthesis.getVoices() : [])).length; A.toast(n ? 'Language: ' + A.language.name() + ' (' + n + ' voice' + (n === 1 ? '' : 's') + ' to choose from).' : 'Language: ' + A.language.name() + '. This PC has no voice for it yet: add one in Windows Settings, Time & language, Speech.', 6000); };
    body.querySelectorAll('[data-vs]').forEach(b => { b.onclick = () => { const s = VSTYLES.find(x => x[0] === b.dataset.vs); ls.set('pitch', String(s[1])); ls.set('rate', String(s[2])); $$('#spi').value = s[1]; $$('#spv').textContent = s[1]; $$('#sr2').value = s[2]; $$('#srv').textContent = s[2] + '×'; body.querySelectorAll('[data-vs]').forEach(x => x.classList.toggle('on', x === b)); test(); }; });
    $$('#sv').onchange = e => { ls.set('voice', e.target.value); test(); }; $$('#sr2').oninput = e => { ls.set('rate', e.target.value); $$('#srv').textContent = e.target.value + '×'; }; $$('#sr2').onchange = test; $$('#spi').oninput = e => { ls.set('pitch', e.target.value); $$('#spv').textContent = e.target.value; }; $$('#spi').onchange = test; $$('#svo').onchange = e => { ls.set('svol', e.target.value); test(); };
    if ($$('#sfv')) $$('#sfv').oninput = e => { A.sfx.vol = +e.target.value; }; if ($$('#muv')) $$('#muv').oninput = e => { A.music.vol = +e.target.value; };
    $$('#scs').onchange = e => ls.set('card_cs', e.target.value);
    $$('#sbd') && ($$('#sbd').onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; A.companion.setBuddy(+b.dataset.b); $$('#sbd').querySelectorAll('[data-b]').forEach(x => x.classList.toggle('on', x === b)); });
    const T = { shroud: v => { if (A.shroud) A.shroud.set(v); }, nopro: v => { ls.set('nopro', v ? '0' : '1'); if (!(A.shroud && A.shroud.on)) document.documentElement.classList.toggle('nopro', !v); }, cvon: v => ChessVoice && ChessVoice.setEnabled(v), alpha: v => ls.set('alpha', v ? '1' : '0'), navgroups: v => { ls.set('navgroups', v ? '1' : '0'); A.buildNav(); }, sfuse: v => ls.set('sf_use', v ? '1' : '0'), opsecauto: v => { if (A.opsecBible) A.opsecBible.setAuto(v); else ls.set('opsecb_auto', v ? '1' : '0'); },sfstudy: v => fetch('/api/study/config', { method: 'POST', body: JSON.stringify({ on: v }) }).catch(() => { }), sfx: v => { A.sfx.on = v; }, mus: v => { A.music.on = v; if (!v) A.music.stop(); }, bshow: v => { v ? A.companion.show() : A.companion.hide(); }, broam: v => { if (A.companion && A.companion.setRoaming) A.companion.setRoaming(v); }, bspeak: v => ls.set('buddy_speak', v ? '1' : '0'), lp: v => A.power.toggle(v), olai: v => ls.set('olai', v ? '1' : '0'), olpre: v => ls.set('olpre', v ? '1' : '0'), sol3: v => ls.set('sol_d3', v ? '1' : '0'), hauto: v => ls.set('help_auto', v ? '1' : '0'), oslook: v => { if (A.os) A.os.set(v); }, osicons: v => { if (A.os) A.os.icons(v); }, lockon: v => { if (A.os && A.os.lockOn) A.os.lockOn(v); else { ls.set('lock', v ? '1' : '0'); root && root.querySelectorAll('input[data-t="lockon"]').forEach(el => { el.checked = !!v; const sp3 = el.parentElement && el.parentElement.querySelector('span'); if (sp3 && /^(On|Off)$/.test(sp3.textContent)) sp3.textContent = v ? 'On' : 'Off'; }); A.toast(v ? 'Moundshroud will ask for a password the next time it boots up.' : 'Boot password turned off. Next time Moundshroud boots up, it will open with no password.', 4500); } }, os_today: v => { ls.set('os_today', v ? '1' : '0'); } };
    root.addEventListener('change', e => { const t = e.target.closest('[data-t]'); if (t) { const sp2 = t.parentElement && t.parentElement.querySelector('span'); if (sp2 && /^(On|Off)$/.test(sp2.textContent)) sp2.textContent = t.checked ? 'On' : 'Off'; if (T[t.dataset.t]) T[t.dataset.t](t.checked); } });
    /* the Personality box saves as you type; a preset fills it, and you can still edit it after */
    const sp = $$('#spersona'), saidSaved = () => { const n = $$('#sperss'); if (n) { n.textContent = '✓ Saved'; clearTimeout(n._t); n._t = setTimeout(() => n.textContent = '', 1600); } };
    if (sp) sp.addEventListener('input', () => { ls.set('persona', sp.value); saidSaved(); });
    body.querySelectorAll('[data-p]').forEach(bp => bp.onclick = () => { if (sp) { sp.value = bp.dataset.p; ls.set('persona', sp.value); sp.focus(); saidSaved(); } });
    /* ---- online AI (Claude + Free LLMs) and internet access ---- */
    const clState = $$('#clstate'), clBox = $$('#clbox');
    const providerLabels = {
      'anthropic': 'Anthropic (Claude)',
      'groq': 'Groq (Llama, Qwen, Whisper)',
      'nvidia-nim': 'NVIDIA NIM (GLM, Kimi, Nemotron)',
      'google-gemini': 'Google Gemini',
      'openrouter': 'OpenRouter (300+ models)',
      'kilo-code': 'Kilo Code (coding optimized)',
      'mistral-ai': 'Mistral AI',
      'cohere': 'Cohere',
      'cloudflare-workers-ai': 'Cloudflare Workers AI',
      'modelscope': 'ModelScope',
      'ovhcloud-ai-endpoints': 'OVHcloud AI (EU)',
      'ollama-cloud': 'Ollama Cloud',
      'glhf-chat': 'Glhf.chat (unlimited)',
      'chutes-ai': 'Chutes.ai (DeepSeek R1)',
      'llm7-io': 'LLM7.io (GPT-OSS)',
      'z-ai-zhipu-ai': 'Z.ai (GLM)',
      'gonka-broker': 'Gonka Broker',
      'agnes-ai': 'Agnes AI',
      'aion-labs': 'Aion Labs',
      'siliconflow': 'SiliconFlow',
      'grok-(xai)': 'Grok (xAI)',
      'opencode': 'OpenCode Zen'
    };
    const noKeyProviderLabels = {
      'glhf-chat': 'Glhf.chat',
      'chutes-ai': 'Chutes.ai',
      'ovhcloud-ai-endpoints': 'OVHcloud AI (Anonymous)'
    };
    const noKeyRecommendedModels = {
      'glhf-chat': [{id:'meta-llama/Meta-Llama-3.1-70B-Instruct',name:'Llama 3.1 70B',note:'131K ctx, unlimited free, no key'},{id:'mistralai/Mixtral-8x7B-Instruct-v0.1',name:'Mixtral 8x7B',note:'32K ctx, unlimited free, no key'}],
      'chutes-ai': [{id:'deepseek-ai/DeepSeek-R1',name:'DeepSeek R1',note:'131K ctx, reasoning, no key'},{id:'meta-llama/Meta-Llama-3.1-70B-Instruct',name:'Llama 3.1 70B',note:'131K ctx, no key'}],
      'ovhcloud-ai-endpoints': [{id:'qwen3.5-397b-a17b',name:'Qwen 3.5 397B',note:'262K ctx, 2 RPM anonymous'},{id:'gpt-oss-120b',name:'GPT-OSS 120B',note:'131K ctx, 2 RPM anonymous'},{id:'meta-llama-3_3-70b-instruct',name:'Llama 3.3 70B',note:'131K ctx, 2 RPM anonymous'}]
    };
    const providerKeyUrls = {
      'anthropic': 'https://console.anthropic.com/settings/keys',
      'groq': 'https://console.groq.com/keys',
      'nvidia-nim': 'https://build.nvidia.com/settings/api-keys',
      'google-gemini': 'https://aistudio.google.com/app/apikey',
      'openrouter': 'https://openrouter.ai/workspaces/default/keys',
      'kilo-code': 'https://app.kilo.ai/profile',
      'mistral-ai': 'https://console.mistral.ai/api-keys',
      'cohere': 'https://dashboard.cohere.com/api-keys',
      'cloudflare-workers-ai': 'https://dash.cloudflare.com/profile/api-tokens',
      'modelscope': 'https://modelscope.cn/my/myaccesstoken',
      'ovhcloud-ai-endpoints': 'https://www.ovhcloud.com/en/public-cloud/ai-endpoints/catalog/',
      'ollama-cloud': 'https://ollama.com/settings/keys',
      'glhf-chat': 'https://glhf.chat/',
      'chutes-ai': 'https://chutes.ai/',
      'llm7-io': 'https://token.llm7.io',
      'z-ai-zhipu-ai': 'https://open.bigmodel.cn/usercenter/apikeys',
      'gonka-broker': 'https://app.gonkabroker.com/signup',
      'agnes-ai': 'https://platform.agnes-ai.com/settings/apiKeys',
      'aion-labs': 'https://www.aionlabs.ai/app/api-keys/',
      'siliconflow': 'https://cloud.siliconflow.cn/account/ak',
      'grok-(xai)': 'https://console.x.ai/',
      'opencode': 'https://opencode.ai/auth'
    };
    const cdraw = st => {
      const prov = st.provider || 'anthropic';
      const isAnthropic = prov === 'anthropic';
      const provLabel = providerLabels[prov] || prov;
      const keyUrl = providerKeyUrls[prov] || '';
      const hasProviders = st.providers && st.providers.length > 0;
      const provInfo = hasProviders ? st.providers.find(p => p.id === prov) : null;
      const freeModelsCount = provInfo ? provInfo.freeModels : 0;
      const maxContext = provInfo ? provInfo.maxContext : 0;
      const tagline = provInfo ? provInfo.tagline : '';
      const protocols = provInfo ? provInfo.protocols : [];
      
      // Recommended models per provider (from freellm.js)
      const recommendedModels = {
        'groq': [{id:'llama-3.3-70b-versatile',name:'Llama 3.3 70B Versatile',note:'30 RPM, 1K RPD, 131K ctx'},{id:'qwen/qwen3.8-27b',name:'Qwen 3.8 27B',note:'Reasoning, 30 RPM, 131K ctx'},{id:'whisper-large-v3',name:'Whisper Large v3',note:'Speech-to-text, 20 RPM'},{id:'whisper-large-v3-turbo',name:'Whisper Large v3 Turbo',note:'Speech-to-text, 20 RPM'}],
        'nvidia-nim': [{id:'z-ai/glm-5.3-flash',name:'GLM 5.3 Flash',note:'1M ctx, 40 RPM, multimodal'},{id:'moonshotai/kimi-k2.6',name:'Kimi K2.6',note:'262K ctx, 40 RPM'},{id:'poolside/laguna-xs-2.1',name:'Laguna XS 2.1',note:'262K ctx, 40 RPM, code'}],
        'google-gemini': [{id:'gemini-3.8-flash',name:'Gemini 3.8 Flash',note:'1M ctx, multimodal'},{id:'gemini-3.6-flash',name:'Gemini 3.6 Flash',note:'1M ctx, multimodal'},{id:'gemini-3.5-flash-lite',name:'Gemini 3.5 Flash-Lite',note:'1M ctx, multimodal'}],
        'openrouter': [{id:'stealth/crouton-alpha',name:'Crouton Alpha',note:'1M ctx, free'},{id:'nvidia/nemotron-3-ultra-550b-a55b:free',name:'Nemotron 3 Ultra',note:'1M ctx, free'},{id:'nvidia/nemotron-3.5-super-vl:free',name:'Nemotron 3.5 Super VL',note:'1M ctx, free, vision'},{id:'baidu/ernie-5.5-flash-preview:free',name:'ERNIE 5.5 Flash',note:'1M ctx, free'}],
        'kilo-code': [{id:'nvidia/nemotron-3-ultra-550b-a55b:free',name:'Nemotron 3 Ultra',note:'Coding optimized, 200 req/hr'},{id:'cohere/north-mini-code:free',name:'North Mini Code',note:'Coding optimized, 200 req/hr'},{id:'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',name:'Nemotron 3 Nano Omni',note:'256K ctx, reasoning'}],
        'mistral-ai': [{id:'open-mistral-7b',name:'Mistral 7B',note:'32K ctx'},{id:'open-mixtral-8x7b',name:'Mixtral 8x7B',note:'32K ctx'},{id:'mistral-medium-3.5-128b',name:'Mistral Medium 3.5 (128B)',note:'256K ctx'}],
        'cohere': [{id:'command-a-218b',name:'Command A+ (218B)',note:'128K ctx'},{id:'command-a-111b',name:'Command A (111B)',note:'256K ctx'},{id:'command-r',name:'Command R',note:'128K ctx'}],
        'cloudflare-workers-ai': [{id:'@cf/meta/llama-3.3-70b-instruct-fp8-fast',name:'Llama 3.3 70B FP8 Fast',note:'24K ctx, 10K neurons/day'},{id:'@cf/meta/llama-4-scout-17b-16e-instruct',name:'Llama 4 Scout 17B',note:'131K ctx'},{id:'@cf/openai/gpt-oss-120b',name:'GPT-OSS 120B',note:'128K ctx'}],
        'modelscope': [{id:'MiniMax/MiniMax-M1-80k',name:'MiniMax M1 80K',note:'80K ctx'},{id:'meituan-longcat/LongCat-Flash-Lite',name:'LongCat Flash Lite',note:'8K ctx'},{id:'MedAIBase/AntAngelMed',name:'AntAngelMed',note:'Medical, 8K ctx'}],
        'ovhcloud-ai-endpoints': [{id:'qwen3.5-397b-a17b',name:'Qwen 3.5 397B',note:'262K ctx, EU hosted, 2 RPM'},{id:'gpt-oss-120b',name:'GPT-OSS 120B',note:'131K ctx, EU hosted'},{id:'meta-llama-3_3-70b-instruct',name:'Llama 3.3 70B',note:'131K ctx, EU hosted'}],
        'ollama-cloud': [{id:'gpt-oss:120b',name:'GPT-OSS 120B',note:'128K ctx'},{id:'nemotron-3-ultra',name:'Nemotron 3 Ultra',note:'256K ctx'},{id:'minimax-m3',name:'MiniMax M3',note:'512K ctx'}],
        'glhf-chat': [{id:'meta-llama/Meta-Llama-3.1-70B-Instruct',name:'Llama 3.1 70B',note:'131K ctx, unlimited free'},{id:'mistralai/Mixtral-8x7B-Instruct-v0.1',name:'Mixtral 8x7B',note:'32K ctx, unlimited free'}],
        'chutes-ai': [{id:'deepseek-ai/DeepSeek-R1',name:'DeepSeek R1',note:'131K ctx, reasoning'},{id:'meta-llama/Meta-Llama-3.1-70B-Instruct',name:'Llama 3.1 70B',note:'131K ctx'}],
        'llm7-io': [{id:'gpt-oss-20b',name:'GPT-OSS 20B',note:'128K ctx, 60 RPM'},{id:'mistral-Nemo-Instruct-2407',name:'Mistral Nemo 2407',note:'128K ctx, 60 RPM'},{id:'codestral-latest',name:'Codestral Latest',note:'32K ctx, code'}],
        'z-ai-zhipu-ai': [{id:'glm-4.5-air',name:'GLM 4.5 Air',note:'131K ctx'},{id:'glm-4.7-flash',name:'GLM 4.7 Flash',note:'200K ctx'},{id:'glm-4.5',name:'GLM 4.5',note:'128K ctx'}],
        'gonka-broker': [{id:'minimaxai-minimax-m2-7',name:'MiniMax M2.7',note:'200K ctx'},{id:'deepseek-ai-deepseek-v4-flash-0731',name:'DeepSeek V4 Flash',note:'400K ctx'},{id:'zai-org/GLM-5.3-Flash',name:'GLM 5.3 Flash',note:'400K ctx'}],
        'agnes-ai': [{id:'agnes-2.5-flash',name:'Agnes 2.5 Flash',note:'256K ctx'},{id:'agnes-image-2.1-flash',name:'Agnes Image 2.1 Flash',note:'4K ctx, vision'},{id:'agnes-image-2.0-flash',name:'Agnes Image 2.0 Flash',note:'4K ctx, vision'}],
        'aion-labs': [{id:'aion-labs-aion-2.0',name:'Aion 2.0',note:'128K ctx'},{id:'aion-labs-aion-rp-llama-3.1-8b',name:'Aion RP Llama 3.1 8B',note:'32K ctx'},{id:'aion-labs-aion-3.0',name:'Aion 3.0',note:'128K ctx'}],
        'siliconflow': [{id:'tencent-hunyuan-mt-7b',name:'Hunyuan MT 7B',note:'1K RPM'},{id:'xingchenagi-xing4-0-29b',name:'Xing 4.0 29B',note:'1K RPM'}],
        'grok-(xai)': [{id:'grok-2',name:'Grok 2',note:'131K ctx, $25/mo free credits'},{id:'grok-2-mini',name:'Grok 2 Mini',note:'131K ctx, $25/mo free credits'}],
        'opencode': [{id:'big-pickle',name:'Big Pickle',note:'No context limit'},{id:'nemotron-3.5-lightning-free',name:'Nemotron 3.5 Lightning',note:'262K ctx'},{id:'deepseek-v4-flash',name:'DeepSeek V4 Flash',note:'1M ctx'}],
      };
      const modelsForProvider = A.modelOrder ? A.modelOrder.sort(isAnthropic ? (st.models || []) : (recommendedModels[prov] || []), '') : (isAnthropic ? (st.models || []) : (recommendedModels[prov] || []));
      const providerOptions = hasProviders
        ? st.providers.map(p => '<option value="' + esc(p.id) + '"' + (p.id === prov ? ' selected' : '') + '>' + esc(providerLabels[p.id] || p.name) + (p.hasKey ? ' ✓' : '') + (p.freeModels ? ' (' + p.freeModels + ' free)' : '') + '</option>').join('')
        : Object.keys(providerLabels).map(p => '<option value="' + esc(p) + '"' + (p === prov ? ' selected' : '') + '>' + esc(providerLabels[p]) + '</option>').join('');
      
      if (clBox) clBox.innerHTML =
        (st.problem ? '<div class="small" style="color:var(--bad);border:1px solid var(--bad);border-radius:8px;padding:8px 10px;margin-bottom:8px;line-height:1.5">⚠ ' + esc(st.problem) + '</div>' : '') +
        (!st.on ? '<div class="small mute" style="line-height:1.6;margin-bottom:8px">To use a cloud provider: pick one below, sign up at their site, and paste your API key here. <b>Most free providers need no credit card.</b> ' + (keyUrl ? 'Get a key: <a href="' + esc(keyUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(keyUrl) + '</a>' : '') + '</div>' : '') +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><label class="small mute" style="flex:1;min-width:160px">Provider</label><select id="cprov" style="max-width:340px;flex:1">' + providerOptions + '</select></div>' +
        (provInfo && !isAnthropic ? '<div class="small mute" style="margin-bottom:8px;line-height:1.6"><b>' + esc(provLabel) + '</b> — ' + esc(tagline || 'Free tier available') + (freeModelsCount ? ' · <b>' + freeModelsCount + ' free models</b>' : '') + (maxContext ? ' · Max context: <b>' + (maxContext >= 1000000 ? (maxContext/1000000).toFixed(1) + 'M' : (maxContext/1000).toFixed(0) + 'K') + '</b>' : '') + (protocols.length ? ' · ' + protocols.map(esc).join(', ') : '') + '</div>' : '') +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><input type="password" id="ckey" autocomplete="off" spellcheck="false" placeholder="' + (st.on ? 'paste a new key to replace the saved one' : (isAnthropic ? 'sk-ant-api…' : 'API key…')) + '" style="min-width:220px;flex:1"><button class="pri" data-cl="save">' + (st.on || st.saved ? 'Replace the key' : 'Save the key') + '</button>' + (st.on || st.saved ? '<button class="ib" data-cl="forget">Forget it</button>' : '') + '</div>' +
        (st.saved ? '<div class="small mute" style="margin-top:4px">🔐 The key is ' + (st.encrypted ? 'encrypted by Windows for your Windows account' : 'being encrypted') + ' and never shown to this window. Key ending ' + esc(st.tail || '????') + '.</div>' : '') +
        (st.on ? '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px"><label class="small mute">Model</label><select id="cmodel" style="max-width:340px;flex:1">' + modelsForProvider.map(m => '<option value="' + esc(m.id) + '"' + (m.id === st.model ? ' selected' : '') + '>' + esc(m.name) + (m.note ? ' - ' + esc(m.note) : '') + '</option>').join('') + '<option value="">— Enter custom model ID —</option></select><button class="ib" data-cl="test">Test it</button><button class="ib" data-cl="refresh">Refresh providers</button><button class="ib" data-cl="forcerefresh" title="Force refresh from GitHub (clears 6-hour cache)">⟳ Force refresh</button></div>' + (!isAnthropic ? '<div class="small mute" style="margin-top:4px"><a href="https://freellm.net/models/" target="_blank" rel="noopener noreferrer">Browse all 300+ free models at freellm.net →</a></div>' : '') : '');
      if (clState) clState.innerHTML = st.on
        ? '&#9729; <b>' + esc(provLabel) + ' is on</b>: answers use <b>' + esc(st.model) + '</b> (key ending ' + esc(st.tail) + '). Pick the local model in the box at the top of the chat to go back to offline answers at any time.'
        : '&#128274; Answers use the <b>local model</b>: nothing leaves this PC.';
    };
    const cget = async () => { try { const st = await A.api('/api/cloud'); cdraw(st); const w = $$('#cweb'); if (w) w.checked = !!st.web; if (A.net) A.net.refresh(); return st; } catch (e) { if (clState) clState.textContent = 'The online AI settings could not be read.'; } };
    const cset = async patch => { try { const st = await A.api('/api/cloud', patch); cdraw(st); if (A.net) A.net.refresh(); return st; } catch (e) { A.toast('Could not save: ' + e.message, 5000); } };
    if (clBox) clBox.addEventListener('click', async e => {
      const b = e.target.closest('[data-cl]'); if (!b) return; const a = b.dataset.cl;
      if (a === 'save') { const k = $$('#ckey'); const v = (k.value || '').trim(); if (!v) return A.toast('Paste your API key first.', 4000); const prov = $$('#cprov') ? $$('#cprov').value : 'anthropic'; const st = await cset({ providerKey: { provider: prov, key: v } }); if (st && st.on) { A.toast(prov + ' is ready. It is now in the model list at the top of the chat.', 6000); k.value = ''; } }
      else if (a === 'forget') { const prov = $$('#cprov') ? $$('#cprov').value : 'anthropic'; const st = await cset({ providerKey: { provider: prov, key: '' } }); if (st) A.toast('The key was removed.', 5000); }
      else if (a === 'test') { A.toast('Asking model...', 3000); const prov = $$('#cprov') ? $$('#cprov').value : 'anthropic'; const model = $$('#cmodel') ? $$('#cmodel').value : ''; const r = prov === 'anthropic' ? await A.api('/api/cloud/test', {}) : await A.api('/api/cloud/test-free', { provider: prov, model: model }); A.toast(r && r.ok ? 'Model answered (' + (r.model || '') + '): "' + (r.reply || '') + '"' : ((r && r.error) || 'No answer.'), r && r.ok ? 5000 : 8000); }
      else if (a === 'refresh') { const prov = $$('#cprov') ? $$('#cprov').value : 'anthropic'; if (prov === 'anthropic') { const r = await A.api('/api/cloud/models', {}); if (r && r.status) cdraw(r.status); A.toast(r && r.error ? r.error : (r && r.live ? 'Model list updated from Anthropic.' : 'Using the built-in list.'), 5000); } else { const r = await A.api('/api/cloud/providers', {}); const st = await A.api('/api/cloud', {}); cdraw(st); A.toast('Providers refreshed.', 3000); } }
      else if (a === 'forcerefresh') { A.toast('Fetching fresh provider list from GitHub...', 3000); const r = await A.api('/api/cloud/refresh-providers', {}); const st = await A.api('/api/cloud', {}); cdraw(st); A.toast(r && r.length ? 'Refreshed: ' + r.length + ' providers loaded.' : 'Could not refresh providers.', 5000); }
    });
    if (clBox) clBox.addEventListener('change', async e => {
      if (e.target.id === 'cprov') { const prov = e.target.value; cset({ provider: prov }); }
      else if (e.target.id === 'cmodel') {
        const val = e.target.value;
        if (val === '') {
          const custom = (await A.prompt('Enter custom model ID (e.g., "deepseek-ai/DeepSeek-V3" or "gemini-2.5-pro"):'));
          if (custom) {
            e.target.value = custom;
            cset({ model: custom });
          } else {
            const st = await A.api('/api/cloud');
            cdraw(st);
          }
        } else {
          cset({ model: val });
        }
      }
    });
    if ($$('#cweb')) $$('#cweb').addEventListener('change', e => cset({ web: e.target.checked }));
    if ($$('#sacommit')) { A.api('/api/autocommit').then(r => { const c = $$('#sacommit'); if (c) c.checked = !!(r && r.on); }).catch(() => {}); $$('#sacommit').addEventListener('change', e => { A.api('/api/autocommit', { on: e.target.checked }).catch(() => {}); A.toast(e.target.checked ? 'Auto-commit on' : 'Auto-commit off: changes are no longer committed by themselves.'); }); }
    cget();
    initFreeCatalog($$('#free-api-connections'));
    /* No API Key Required section */
    const nkState = $$('#nkstate'), nkBox = $$('#nkbox');
    let nkProviders = [];
    const nkdraw = st => {
      if (!nkBox) return;
      const prov = st.provider || 'glhf-chat';
      const provLabel = noKeyProviderLabels[prov] || prov;
      const modelsForProvider = A.modelOrder ? A.modelOrder.sort(noKeyRecommendedModels[prov] || [], '') : (noKeyRecommendedModels[prov] || []);
      const providerOptions = nkProviders.map(p => '<option value="' + esc(p.id) + '"' + (p.id === prov ? ' selected' : '') + '>' + esc(noKeyProviderLabels[p.id] || p.name) + '</option>').join('');
      nkBox.innerHTML =
        (st.error ? '<div class="small" style="color:var(--bad);border:1px solid var(--bad);border-radius:8px;padding:8px 10px;margin-bottom:8px;line-height:1.5">⚠ ' + esc(st.error) + '</div>' : '') +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><label class="small mute" style="flex:1;min-width:160px">Provider</label><select id="nkprov" style="max-width:340px;flex:1">' + providerOptions + '</select></div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px"><label class="small mute">Model</label><select id="nkmodel" style="max-width:340px;flex:1">' + modelsForProvider.map(m => '<option value="' + esc(m.id) + '"' + (m.id === st.model ? ' selected' : '') + '>' + esc(m.name) + (m.note ? ' - ' + esc(m.note) : '') + '</option>').join('') + '<option value="">— Enter custom model ID —</option></select><button class="ib" data-nk="test">Test it</button><button class="ib" data-nk="refresh">Refresh</button><button class="ib" data-nk="forcerefresh" title="Force refresh from GitHub (clears 6-hour cache)">⟳ Force refresh</button></div>';
      if (nkState) nkState.innerHTML = st.provider
        ? '&#128274; <b>' + esc(provLabel) + '</b> is active: answers use <b>' + esc(st.model) + '</b>. Pick the local model in the box at the top of the chat to go back to offline answers at any time.'
        : '&#128274; Answers use the <b>local model</b>: nothing leaves this PC.';
    };
    const nkget = async () => {
      try {
        const r = await A.api('/api/cloud/no-key');
        nkProviders = r || [];
        const st = await A.api('/api/cloud');
        nkdraw(st);
      } catch (e) {
        if (nkState) nkState.textContent = 'No-key providers could not be loaded.';
      }
    };
    const nkset = async patch => {
      try {
        const st = await A.api('/api/cloud', patch);
        nkdraw(st);
        if (A.net) A.net.refresh();
        return st;
      } catch (e) {
        A.toast('Could not save: ' + e.message, 5000);
      }
    };
    if (nkBox) nkBox.addEventListener('click', async e => {
      const b = e.target.closest('[data-nk]'); if (!b) return; const a = b.dataset.nk;
      if (a === 'test') { A.toast('Asking model...', 3000); const prov = $$('#nkprov') ? $$('#nkprov').value : 'glhf-chat'; const model = $$('#nkmodel') ? $$('#nkmodel').value : ''; const r = await A.api('/api/cloud/test-no-key', { provider: prov, model: model }); A.toast(r && r.ok ? 'Model answered (' + (r.model || '') + '): "' + (r.reply || '') + '"' : ((r && r.error) || 'No answer.'), r && r.ok ? 5000 : 8000); }
      else if (a === 'refresh') { const r = await A.api('/api/cloud/no-key', {}); nkProviders = r || {}; const st = await A.api('/api/cloud', {}); nkdraw(st); A.toast('Providers refreshed.', 3000); }
      else if (a === 'forcerefresh') { A.toast('Fetching fresh provider list from GitHub...', 3000); const r = await A.api('/api/cloud/refresh-providers', {}); const st = await A.api('/api/cloud', {}); nkdraw(st); A.toast(r && r.length ? 'Refreshed: ' + r.length + ' providers loaded.' : 'Could not refresh providers.', 5000); }
    });
    if (nkBox) nkBox.addEventListener('change', async e => {
      if (e.target.id === 'nkprov') { const prov = e.target.value; nkset({ provider: prov }); }
      else if (e.target.id === 'nkmodel') {
        const val = e.target.value;
        if (val === '') {
          const custom = (await A.prompt('Enter custom model ID (e.g., "deepseek-ai/DeepSeek-V3" or "gemini-2.5-pro"):'));
          if (custom) {
            e.target.value = custom;
            nkset({ model: custom });
          } else {
            const st = await A.api('/api/cloud');
            nkdraw(st);
          }
        } else {
          nkset({ model: val });
        }
      }
    });
    nkget();
    /* Free frontier pool: the routes, how they are doing, and a live test */
    const frBox = $$('#frbox');
    const frdraw = st => {
      if (!frBox) return;
      const rs = (st && st.routes) || [];
      frBox.innerHTML =
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><button class="pri" data-fr="pick">Use it in the chat</button><button class="ib" data-fr="test">Test every route</button><span class="small mute">' + (st ? st.usedToday + ' answered today · ' + st.total + ' in all' : '') + '</span></div>' +
        (rs.length ? '<div style="display:flex;flex-direction:column;gap:2px">' + rs.map(r => '<div><div class="row" style="gap:8px;align-items:center;border-bottom:1px solid var(--line);padding:4px 0"><span style="width:8px;height:8px;border-radius:50%;flex:none;background:' + (r.awake ? '#3fbf6f' : '#d09b2c') + '"></span><b style="flex:1;min-width:110px">' + esc(r.name) + '</b><span class="small mute">' + esc(r.model) + '</span><span class="small mute" style="min-width:56px;text-align:right">' + r.usedToday + ' today</span>' + (r.awake ? '' : '<span class="small mute">resting ' + Math.ceil(r.restMs / 1000) + 's</span>') + '</div>' + (r.lastError && !r.awake ? '<div class="small mute" style="margin:0 0 4px 16px">' + esc(r.lastError) + '</div>' : '') + '</div>').join('') + '</div>' : '') +
        '<div class="small mute" style="margin-top:8px;line-height:1.5">' + esc((st && st.limit) || '') + '</div>';
    };
    const frget = async () => { try { frdraw(await A.api('/api/free/status')); } catch (e) { if (frBox) frBox.textContent = 'The free routes could not be read.'; } };
    if (frBox) frBox.addEventListener('click', async e => {
      const b = e.target.closest('[data-fr]'); if (!b) return;
      if (b.dataset.fr === 'pick') { ls.set('model', 'free-auto'); A.toast('The chat will use ✦ Free frontier · auto. Open Chat and ask something.', 7000); }
      else if (b.dataset.fr === 'test') { A.toast('Asking every free route…', 4000); const r = await A.api('/api/free/test', {}); A.toast(r && r.routes ? (r.ok + ' of ' + r.routes.length + ' free routes answered just now.') : 'No answer.', 7000); frget(); }
    });
    frget();
    { const hk = $$('#hkind'), st = $$('#hkindst');
      const hname = k => k === 'jcode' ? 'jcode' : k === 'native' ? 'Moundshroud Code' : 'Claude Code';
      if (hk) {
        A.api('/api/harness/kind').then(r => { hk.value = r.kind || 'claude'; if (!r.jcode) { hk.querySelector('option[value="jcode"]').disabled = true; st.textContent = 'jcode is not installed'; } }).catch(() => { });
        hk.onchange = async () => { const r = await A.api('/api/harness/kind', { kind: hk.value }); if (r.ok) { st.textContent = ''; A.toast('Agent harness: ' + hname(hk.value)); } else { A.toast(r.error || 'Could not switch.'); const g = await A.api('/api/harness/kind'); hk.value = g.kind; } };
      } }
    if (A.privacyPage) A.privacyPage($$('#prvbox'), cset);
    initOfflineSwitches($$, () => { if (A.privacyPage) A.privacyPage($$('#prvbox'), cset); const cw = $$('#cweb'); if (cw) A.api('/api/cloud').then(st => { if (st) cw.checked = !!st.web; }).catch(() => {}); });
    if (A.remotePage) A.remotePage($$('#rmbox'));
    /* the version is read from the VERSION file on disk (one place to change it). Updates live in updates.js (Settings › Backup & data › Updates);
       the old "releases folder" check below stays for copies with no update source. */
    const about = async () => { try { return await A.api('/api/about'); } catch (e) { return null; } };
    about().then(a => { const el = document.getElementById('aboutver'); if (!a || !el) return; A.version = a.version || A.version; A.built = a.built || A.built; el.innerHTML = 'Moundshroud <b>' + esc(a.version) + '</b>' + (a.built ? ' (built ' + esc(a.built) + ')' : ''); });
    if (A.updates) A.updates.render(document.getElementById('updbox'));
    root.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'vtest') test(); else if (a === 'cust') { A.custom && A.custom.open(); } else if (a === 'replayboot') { close(); if (window.OA_REPLAY_BOOT) window.OA_REPLAY_BOOT(); } else if (a === 'sounds') { close(); A.showTab('play'); setTimeout(() => { const s = document.querySelector('#plsub [data-s=sounds]'); s && s.click(); }, 400); }
      else if (a === 'wake') { wakeSet(b); }
      else if (a === 'oswall') { A.os && A.os.wallpaper(); } else if (a === 'oscustom') { A.os && A.os.customize(); } else if (a === 'osthemes') { A.os && A.os.systems(); } else if (a === 'lockpw') { A.os && A.os.lockpw(); } else if (a === 'locknow') { A.os && A.os.locknow(); }
      else if (a === 'cvox') { A.cvoice.auto = !A.cvoice.auto; b.textContent = A.cvoice.auto ? 'On' : 'Off'; } else if (a === 'cnote') { const v = A.chessNotify ? A.chessNotify.toggle() : ls.get('cmnote', '1') === '0'; if (!A.chessNotify) ls.set('cmnote', v ? '1' : '0'); b.textContent = 'Message alerts: ' + (v ? 'On' : 'Off'); } else if (a === 'ccai') { ls.set('cmai', ls.get('cmai', '1') !== '0' ? '0' : '1'); b.textContent = 'AI chatter: ' + (ls.get('cmai', '1') !== '0' ? 'On' : 'Off'); } else if (a === 'cbak') { const blob = new Blob([A.chars.backup()], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = 'moundshroud-characters-' + new Date().toISOString().slice(0, 10) + '.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); } else if (a === 'cimp') { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json'; f.onchange = async () => { try { A.chars.restore(await f.files[0].text()); A.toast('Restored. Reload Moundshroud to see everything.', 5000); } catch (er) { A.toast('That file could not be read.'); } }; f.click(); } else if (a === 'chars') { close(); A.chars.manage(); } else if (a === 'forgetchars') { if ((await A.confirm('Every character will forget everything about you: facts, shared history and relationships. Continue?'))) { A.chars.forgetAll(); A.toast('All characters have forgotten you.'); } } else if (a === 'buddychat') { close(); A.buddy && A.buddy.open(); } else if (a === 'buddytrick') { close(); if (A.companion && A.companion.doTrick) A.companion.doTrick(); } else if (a === 'cset') openChessTab('settings'); else if (a === 'lab') openChessTab('lab');
      else if (a.startsWith('walk:')) { close(); setTimeout(() => A.walk && A.walk.start(a.slice(5)), 250); }
      else if (a === 'present') { close(); A.tutorial && A.tutorial.resume(); } else if (a === 'onboard') { close(); A.onboarding && A.onboarding.open(); } else if (a === 'guide') { close(); A.showTab('guide'); } else if (a === 'storage') { const g = $$('#stghost'); if (g) g.scrollIntoView({ behavior: 'smooth' }); }
      else if (a === 'clrchat') { if (!(await A.confirm('Delete every saved chat?'))) return; await A.api('/api/chats', []); close(); location.reload(); }
      else if (a === 'resethelp') { ls.set('play_help_seen', '[]'); A.toast('Game tutorials will show again.'); }
      else if (a === 'personareset') { const t = $$('#spersona'); if (t) t.value = ''; ls.set('persona', ''); A.toast('Personality cleared. The assistant is back to its normal self.'); }
      else if (a === 'mem') { close(); try { A.memory.manage(); } catch (er) { A.toast('What the assistant remembers is not loaded: reload Moundshroud.'); } }
      else if (a === 'resetchess') { if (!(await A.confirm('Reset ALL chess data: games, ratings, daily games, clubs and friends? This cannot be undone.'))) return; ['chgames', 'chonline', 'chdaily', 'chsocial', 'chprof', 'chstudy', 'chrush', 'chtour', 'chlearn', 'chrate'].forEach(k => ls.set(k, '')); A.toast('Chess data cleared.'); }
      else if (a === 'restore') { A.backup.pick(); } else if (a === 'verifybackup') { A.backup.verifyPick(); } else if (a === 'fullbak') { A.backup.make(); } else if (a === 'shareapp') { const st = $$('#shareappstatus'); if (st) st.textContent = 'Creating zip…'; A.toast('Creating shareable app zip…', 4000); try { const r = await fetch('/api/app/share', { method: 'POST' }); if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'Server error ' + r.status); } const blob = await r.blob(); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'Moundshroud-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); if (st) st.textContent = '✅ Ready — sent to your Downloads'; A.toast('Shareable app zip downloaded!', 6000); } catch (e) { if (st) st.textContent = '❌ ' + e.message; A.toast('Share failed: ' + e.message, 8000); } } else if (a === 'gitpushforce') {
        /* two clicks: the first one arms the button and it disarms itself after a few seconds */
        if (!b._armed) { b._armed = true; b._armedText = b.textContent; b.textContent = '⚠️ Click again to push without the check'; setTimeout(() => { if (b._armed) { b._armed = false; b.textContent = b._armedText || '⚠️ Push anyway'; } }, 9000); return; }
        b._armed = false; b.textContent = b._armedText || '⚠️ Push anyway';
        await runGitPush($$, true);
      } else if (a === 'gitpush') { await runGitPush($$); } else if (a === 'selftest') { A.selftest.run(); } else if (a === 'keys') { keySheet(); } else if (a === 'webtest') { const st = await A.api('/api/cloud'); if (!st.web) return A.toast('Switch internet access on first (the tick box on the left).', 5000); const q = (await A.prompt('What should Moundshroud search the web for?', 'today\'s news')); if (!q) return; A.toast('Searching...', 4000); const r = await A.api('/api/net/search', { q: q, n: 5 }); const list = (r.results || []); if (r.error) return A.toast(r.error, 6000); A.dlg('<div class="hd"><b>Web search: ' + esc(q) + '</b></div><div class="bd">' + (list.length ? list.map(x => '<div style="padding:6px 0;border-bottom:1px solid var(--line)"><b>' + esc(x.title) + '</b> <span class="small mute">' + esc(x.source || '') + '</span><div class="small mute" style="overflow-wrap:anywhere">' + esc(x.url) + '</div><div class="small" style="margin-top:3px">' + esc((x.snippet || '').slice(0, 220)) + '</div></div>').join('') : '<div class="small mute">Nothing came back. The connection may be down.</div>') + '<div class="small mute" style="margin-top:10px">This is what the chat sees and cites when the &#127760; Web box is ticked.</div></div>'); }
      else if (a === 'update') { about().then(r => { if (!r) return A.toast('The version could not be read.'); if (r.offers && r.offers.length) A.toast('Version ' + r.offers[0].version + ' is in the releases folder. Quit Moundshroud from the tray, unzip that copy over this folder (keep your data folder), then start it again.', 14000); else A.toast('You are on the newest version (' + r.version + ').', 5000); }); } else if (a === 'problems') { close(); if (A.problems) A.problems.open(); else A.toast('The problem log is not loaded: reload Moundshroud.'); }
      else if (a === 'restart') {
        if (!(await A.confirm('Restart Moundshroud now? It closes and starts again by itself; anything being written or run stops. Your notes, chats and settings are kept.'))) return;
        b.disabled = true; b.textContent = 'Restarting…'; A.toast('Restarting Moundshroud…', 6000);
        try { const r = await A.api('/api/restart', {}); if (r && r.ok === false) { b.disabled = false; b.textContent = 'Restart now'; return A.toast(r.error || 'Moundshroud could not restart.', 8000); } } catch (e) { }
        /* wait for it to go away, then come back, then load the page again */
        const t0 = Date.now(); let went = false;
        const tick = async () => {
          let up = false; try { up = (await fetch('/api/status', { cache: 'no-store' })).ok; } catch (e) { }
          if (up && went) return location.reload();
          if (!up) went = true;
          if (Date.now() - t0 > 90000) return location.reload();
          setTimeout(tick, 600);
        };
        setTimeout(tick, 1200);
      }
    });
    if (sectionId) setTimeout(() => { const s = body.querySelector('[data-sec=' + sectionId + ']'); if (s) body.scrollTo({ top: s.offsetTop - 8 }); }, 50);
    try { speechSynthesis.onvoiceschanged = () => { if (root && !body.dataset.vrefreshed) { body.dataset.vrefreshed = 1; const sel = $$('#sv'); if (sel && sel.options.length < 3) { close(); open(sectionId); } } }; } catch (e) { }
  }).catch(() => {
    // Fallback: build without isAuthor if fetch fails
    root.innerHTML = '<style>#setx .nm{display:none!important}</style><div class="card sx-modal" style="margin:0;padding:0;width:min(1080px,100%);height:min(88vh,880px);display:flex;flex-direction:column;overflow:hidden">' +
      '<div class="sx-head"><div class="sx-brand"><div class="sx-badge"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4"/></svg></div><div><div class="sx-title">Settings</div><div class="sx-sub" id="sxcur">' + esc(initLabel) + '</div></div></div>' +
      '<div class="sx-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/></svg><input id="sq" type="text" placeholder="Search settings (voice, theme, privacy, cards...)" autocomplete="off"><div class="sx-sqmeta"><span id="sqcnt" style="display:none"></span><button type="button" id="sqclr" title="Clear search">✕</button></div></div>' +
      '<span style="flex:1"></span><button class="pri" id="sdone">Done</button></div>' +
      '<div class="sx-main" style="display:flex;flex:1;min-height:0"><div id="snav" style="width:224px;flex:none;border-right:1px solid var(--line);padding:10px;overflow:auto">' + SECS.map((s, i) => '<button class="ib' + (s[0] === initSec ? ' on' : '') + '" data-n="' + s[0] + '" style="--i:' + i + '"><span class="sx-ic">' + s[1] + '</span><span class="sx-lbl">' + s[2] + '</span></button>').join('') + '</div><div id="sbody" style="flex:1;overflow:auto;padding:18px 24px 32px;min-width:0">' + build(false) + '</div></div></div>';
    document.body.appendChild(root); document.addEventListener('keydown', onKey, true); try { const g = root.querySelector('#stghost'); if (g && A.storage) A.storage.render(g); } catch (e) { }
    const $$ = s => root.querySelector(s), body = $$('#sbody'); root.onclick = e => { if (e.target === root) close(); }; $$('#sdone').onclick = close;
    // Re-initialize all handlers (same as success case)
    const TH = window.OA_THEMES;
    wakeShow(); setTimeout(wakeShow, 6000);
    initDefModel($$);
    initLmSync($$);
    if ($$('#sst')) $$('#sst').onclick = e => { const b = e.target.closest('.stl'); if (!b) return; TH.applyStyle(b.dataset.s); $$('#sst').querySelectorAll('.stl').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.style.borderColor = on ? 'var(--acc)' : 'var(--line)'; const ck = x.querySelector('.row span:last-child'); if (ck) ck.textContent = on ? '✓' : ''; }); };
    if ($$('#sth')) $$('#sth').onclick = e => { const b = e.target.closest('.thm'); if (!b) return; TH.apply(b.dataset.t2); $$('#sth').querySelectorAll('.thm').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.style.borderColor = on ? 'var(--acc)' : 'var(--line)'; }); };
    initLooks($$);
    if ($$('#smot') && A.motion) {
      const drawM = () => { const cur2 = A.motion.level; $$('#smot').innerHTML = [['full', 'Full'], ['subtle', 'Subtle'], ['off', 'Off']].map(x => '<button class="ib' + (cur2 === x[0] ? ' on' : '') + '" data-m="' + x[0] + '" title="' + (x[0] === 'full' ? 'everything moves' : x[0] === 'subtle' ? 'calmer, shorter' : 'nothing moves') + '">' + x[1] + '</button>').join(''); };
      drawM();
      $$('#smot').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; A.motion.set(b.dataset.m); drawM(); A.toast('Motion: ' + b.textContent.trim(), 1800); };
      A.on('motion', drawM);
    }
    const sample = () => (A.language ? A.language.greeting() : 'Hello! This is how I sound when I read to you.'); const test = () => { try { A.speech.stop(); A.speech.speak(sample()); } catch (e) { } };
    const refill = () => { const all = (A.speech && A.speech.natural ? A.speech.natural : []).concat('speechSynthesis' in window ? speechSynthesis.getVoices() : []), voices = A.language ? A.language.voices(all) : all, va = $$('#va'); if (va) { const keep = va.value; va.innerHTML = '<option value="">Any accent or region</option>' + Array.from(new Set(voices.map(vacc))).sort(accSort).map(a => '<option' + (a === keep ? ' selected' : '') + '>' + esc(a) + '</option>').join(''); } const sel = $$('#sv'), n = voices.filter(v => (!$$('#vg').value || vgender(v) === $$('#vg').value) && (!va || !va.value || vacc(v) === va.value)).length; sel.innerHTML = '<option value="">Automatic (best ' + (A.language ? A.language.name() : 'English') + ' voice)</option>' + vOpts(voices, ls.get('voice', ''), $$('#vg').value, va ? va.value : ''); $$('#vcnt').textContent = n; if (!n) sel.innerHTML = '<option value="">No ' + (A.language ? A.language.name() : 'English') + ' voice is installed on this PC: add one in Windows Settings, Time & language, Speech</option>'; };
    $$('#vg').onchange = refill; $$('#va').onchange = refill;
    if ($$('#slang')) $$('#slang').onchange = e => { A.language.set(e.target.value); ls.set('voice', ''); refill(); test(); const n = A.language.voices((A.speech && A.speech.natural ? A.speech.natural : []).concat('speechSynthesis' in window ? speechSynthesis.getVoices() : [])).length; A.toast(n ? 'Language: ' + A.language.name() + ' (' + n + ' voice' + (n === 1 ? '' : 's') + ' to choose from).' : 'Language: ' + A.language.name() + '. This PC has no voice for it yet: add one in Windows Settings, Time & language, Speech.', 6000); };
    body.querySelectorAll('[data-vs]').forEach(b => { b.onclick = () => { const s = VSTYLES.find(x => x[0] === b.dataset.vs); ls.set('pitch', String(s[1])); ls.set('rate', String(s[2])); $$('#spi').value = s[1]; $$('#spv').textContent = s[1]; $$('#sr2').value = s[2]; $$('#srv').textContent = s[2] + '×'; body.querySelectorAll('[data-vs]').forEach(x => x.classList.toggle('on', x === b)); test(); }; });
    $$('#sv').onchange = e => { ls.set('voice', e.target.value); test(); }; $$('#sr2').oninput = e => { ls.set('rate', e.target.value); $$('#srv').textContent = e.target.value + '×'; }; $$('#sr2').onchange = test; $$('#spi').oninput = e => { ls.set('pitch', e.target.value); $$('#spv').textContent = e.target.value; }; $$('#spi').onchange = test; $$('#svo').onchange = e => { ls.set('svol', e.target.value); test(); };
    if ($$('#sfv')) $$('#sfv').oninput = e => { A.sfx.vol = +e.target.value; }; if ($$('#muv')) $$('#muv').oninput = e => { A.music.vol = +e.target.value; };
    $$('#scs').onchange = e => ls.set('card_cs', e.target.value);
    $$('#sbd') && ($$('#sbd').onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; A.companion.setBuddy(+b.dataset.b); $$('#sbd').querySelectorAll('[data-b]').forEach(x => x.classList.toggle('on', x === b)); });
    const T = { shroud: v => { if (A.shroud) A.shroud.set(v); }, nopro: v => { ls.set('nopro', v ? '0' : '1'); if (!(A.shroud && A.shroud.on)) document.documentElement.classList.toggle('nopro', !v); }, cvon: v => ChessVoice && ChessVoice.setEnabled(v), alpha: v => ls.set('alpha', v ? '1' : '0'), navgroups: v => { ls.set('navgroups', v ? '1' : '0'); A.buildNav(); }, sfuse: v => ls.set('sf_use', v ? '1' : '0'), opsecauto: v => { if (A.opsecBible) A.opsecBible.setAuto(v); else ls.set('opsecb_auto', v ? '1' : '0'); },sfstudy: v => fetch('/api/study/config', { method: 'POST', body: JSON.stringify({ on: v }) }).catch(() => { }), sfx: v => { A.sfx.on = v; }, mus: v => { A.music.on = v; if (!v) A.music.stop(); }, bshow: v => { v ? A.companion.show() : A.companion.hide(); }, broam: v => { if (A.companion && A.companion.setRoaming) A.companion.setRoaming(v); }, bspeak: v => ls.set('buddy_speak', v ? '1' : '0'), lp: v => A.power.toggle(v), olai: v => ls.set('olai', v ? '1' : '0'), olpre: v => ls.set('olpre', v ? '1' : '0'), sol3: v => ls.set('sol_d3', v ? '1' : '0'), hauto: v => ls.set('help_auto', v ? '1' : '0'), oslook: v => { if (A.os) A.os.set(v); }, osicons: v => { if (A.os) A.os.icons(v); }, lockon: v => { if (A.os && A.os.lockOn) A.os.lockOn(v); else { ls.set('lock', v ? '1' : '0'); root && root.querySelectorAll('input[data-t="lockon"]').forEach(el => { el.checked = !!v; const sp3 = el.parentElement && el.parentElement.querySelector('span'); if (sp3 && /^(On|Off)$/.test(sp3.textContent)) sp3.textContent = v ? 'On' : 'Off'; }); A.toast(v ? 'Moundshroud will ask for a password the next time it boots up.' : 'Boot password turned off. Next time Moundshroud boots up, it will open with no password.', 4500); } }, os_today: v => { ls.set('os_today', v ? '1' : '0'); } };
    root.addEventListener('change', e => { const t = e.target.closest('[data-t]'); if (t) { const sp2 = t.parentElement && t.parentElement.querySelector('span'); if (sp2 && /^(On|Off)$/.test(sp2.textContent)) sp2.textContent = t.checked ? 'On' : 'Off'; if (T[t.dataset.t]) T[t.dataset.t](t.checked); } });
    /* the Personality box saves as you type; a preset fills it, and you can still edit it after */
    const sp = $$('#spersona'), saidSaved = () => { const n = $$('#sperss'); if (n) { n.textContent = '✓ Saved'; clearTimeout(n._t); n._t = setTimeout(() => n.textContent = '', 1600); } };
    if (sp) sp.addEventListener('input', () => { ls.set('persona', sp.value); saidSaved(); });
    body.querySelectorAll('[data-p]').forEach(bp => bp.onclick = () => { if (sp) { sp.value = bp.dataset.p; ls.set('persona', sp.value); sp.focus(); saidSaved(); } });
    /* ---- online AI (Claude + Free LLMs) and internet access ---- */
    const clState = $$('#clstate'), clBox = $$('#clbox');
    const providerLabels = {
      'anthropic': 'Anthropic (Claude)',
      'groq': 'Groq (Llama, Qwen, Whisper)',
      'nvidia-nim': 'NVIDIA NIM (GLM, Kimi, Nemotron)',
      'google-gemini': 'Google Gemini',
      'openrouter': 'OpenRouter (300+ models)',
      'kilo-code': 'Kilo Code (coding optimized)',
      'mistral-ai': 'Mistral AI',
      'cohere': 'Cohere',
      'cloudflare-workers-ai': 'Cloudflare Workers AI',
      'modelscope': 'ModelScope',
      'ovhcloud-ai-endpoints': 'OVHcloud AI (EU)',
      'ollama-cloud': 'Ollama Cloud',
      'glhf-chat': 'Glhf.chat (unlimited)',
      'chutes-ai': 'Chutes.ai (DeepSeek R1)',
      'llm7-io': 'LLM7.io (GPT-OSS)',
      'z-ai-zhipu-ai': 'Z.ai (GLM)',
      'gonka-broker': 'Gonka Broker',
      'agnes-ai': 'Agnes AI',
      'aion-labs': 'Aion Labs',
      'siliconflow': 'SiliconFlow',
      'grok-(xai)': 'Grok (xAI)',
      'opencode': 'OpenCode Zen'
    };
    const noKeyProviderLabels = {
      'glhf-chat': 'Glhf.chat',
      'chutes-ai': 'Chutes.ai',
      'ovhcloud-ai-endpoints': 'OVHcloud AI (Anonymous)'
    };
    const noKeyRecommendedModels = {
      'glhf-chat': [{id:'meta-llama/Meta-Llama-3.1-70B-Instruct',name:'Llama 3.1 70B',note:'131K ctx, unlimited free, no key'},{id:'mistralai/Mixtral-8x7B-Instruct-v0.1',name:'Mixtral 8x7B',note:'32K ctx, unlimited free, no key'}],
      'chutes-ai': [{id:'deepseek-ai/DeepSeek-R1',name:'DeepSeek R1',note:'131K ctx, reasoning, no key'},{id:'meta-llama/Meta-Llama-3.1-70B-Instruct',name:'Llama 3.1 70B',note:'131K ctx, no key'}],
      'ovhcloud-ai-endpoints': [{id:'qwen3.5-397b-a17b',name:'Qwen 3.5 397B',note:'262K ctx, 2 RPM anonymous'},{id:'gpt-oss-120b',name:'GPT-OSS 120B',note:'131K ctx, 2 RPM anonymous'},{id:'meta-llama-3_3-70b-instruct',name:'Llama 3.3 70B',note:'131K ctx, 2 RPM anonymous'}]
    };
    const providerKeyUrls = {
      'anthropic': 'https://console.anthropic.com/settings/keys',
      'groq': 'https://console.groq.com/keys',
      'nvidia-nim': 'https://build.nvidia.com/settings/api-keys',
      'google-gemini': 'https://aistudio.google.com/app/apikey',
      'openrouter': 'https://openrouter.ai/workspaces/default/keys',
      'kilo-code': 'https://app.kilo.ai/profile',
      'mistral-ai': 'https://console.mistral.ai/api-keys',
      'cohere': 'https://dashboard.cohere.com/api-keys',
      'cloudflare-workers-ai': 'https://dash.cloudflare.com/profile/api-tokens',
      'modelscope': 'https://modelscope.cn/my/myaccesstoken',
      'ovhcloud-ai-endpoints': 'https://www.ovhcloud.com/en/public-cloud/ai-endpoints/catalog/',
      'ollama-cloud': 'https://ollama.com/settings/keys',
      'glhf-chat': 'https://glhf.chat/',
      'chutes-ai': 'https://chutes.ai/',
      'llm7-io': 'https://token.llm7.io',
      'z-ai-zhipu-ai': 'https://open.bigmodel.cn/usercenter/apikeys',
      'gonka-broker': 'https://app.gonkabroker.com/signup',
      'agnes-ai': 'https://platform.agnes-ai.com/settings/apiKeys',
      'aion-labs': 'https://www.aionlabs.ai/app/api-keys/',
      'siliconflow': 'https://cloud.siliconflow.cn/account/ak',
      'grok-(xai)': 'https://console.x.ai/',
      'opencode': 'https://opencode.ai/auth'
    };
    const cdraw = st => {
      const prov = st.provider || 'anthropic';
      const isAnthropic = prov === 'anthropic';
      const provLabel = providerLabels[prov] || prov;
      const keyUrl = providerKeyUrls[prov] || '';
      const hasProviders = st.providers && st.providers.length > 0;
      const provInfo = hasProviders ? st.providers.find(p => p.id === prov) : null;
      const freeModelsCount = provInfo ? provInfo.freeModels : 0;
      const maxContext = provInfo ? provInfo.maxContext : 0;
      const tagline = provInfo ? provInfo.tagline : '';
      const protocols = provInfo ? provInfo.protocols : [];
      
      // Recommended models per provider (from freellm.js)
      const recommendedModels = {
        'groq': [{id:'llama-3.3-70b-versatile',name:'Llama 3.3 70B Versatile',note:'30 RPM, 1K RPD, 131K ctx'},{id:'qwen/qwen3.8-27b',name:'Qwen 3.8 27B',note:'Reasoning, 30 RPM, 131K ctx'},{id:'whisper-large-v3',name:'Whisper Large v3',note:'Speech-to-text, 20 RPM'},{id:'whisper-large-v3-turbo',name:'Whisper Large v3 Turbo',note:'Speech-to-text, 20 RPM'}],
        'nvidia-nim': [{id:'z-ai/glm-5.3-flash',name:'GLM 5.3 Flash',note:'1M ctx, 40 RPM, multimodal'},{id:'moonshotai/kimi-k2.6',name:'Kimi K2.6',note:'262K ctx, 40 RPM'},{id:'poolside/laguna-xs-2.1',name:'Laguna XS 2.1',note:'262K ctx, 40 RPM, code'}],
        'google-gemini': [{id:'gemini-3.8-flash',name:'Gemini 3.8 Flash',note:'1M ctx, multimodal'},{id:'gemini-3.6-flash',name:'Gemini 3.6 Flash',note:'1M ctx, multimodal'},{id:'gemini-3.5-flash-lite',name:'Gemini 3.5 Flash-Lite',note:'1M ctx, multimodal'}],
        'openrouter': [{id:'stealth/crouton-alpha',name:'Crouton Alpha',note:'1M ctx, free'},{id:'nvidia/nemotron-3-ultra-550b-a55b:free',name:'Nemotron 3 Ultra',note:'1M ctx, free'},{id:'nvidia/nemotron-3.5-super-vl:free',name:'Nemotron 3.5 Super VL',note:'1M ctx, free, vision'},{id:'baidu/ernie-5.5-flash-preview:free',name:'ERNIE 5.5 Flash',note:'1M ctx, free'}],
        'kilo-code': [{id:'nvidia/nemotron-3-ultra-550b-a55b:free',name:'Nemotron 3 Ultra',note:'Coding optimized, 200 req/hr'},{id:'cohere/north-mini-code:free',name:'North Mini Code',note:'Coding optimized, 200 req/hr'},{id:'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',name:'Nemotron 3 Nano Omni',note:'256K ctx, reasoning'}],
        'mistral-ai': [{id:'open-mistral-7b',name:'Mistral 7B',note:'32K ctx'},{id:'open-mixtral-8x7b',name:'Mixtral 8x7B',note:'32K ctx'},{id:'mistral-medium-3.5-128b',name:'Mistral Medium 3.5 (128B)',note:'256K ctx'}],
        'cohere': [{id:'command-a-218b',name:'Command A+ (218B)',note:'128K ctx'},{id:'command-a-111b',name:'Command A (111B)',note:'256K ctx'},{id:'command-r',name:'Command R',note:'128K ctx'}],
        'cloudflare-workers-ai': [{id:'@cf/meta/llama-3.3-70b-instruct-fp8-fast',name:'Llama 3.3 70B FP8 Fast',note:'24K ctx, 10K neurons/day'},{id:'@cf/meta/llama-4-scout-17b-16e-instruct',name:'Llama 4 Scout 17B',note:'131K ctx'},{id:'@cf/openai/gpt-oss-120b',name:'GPT-OSS 120B',note:'128K ctx'}],
        'modelscope': [{id:'MiniMax/MiniMax-M1-80k',name:'MiniMax M1 80K',note:'80K ctx'},{id:'meituan-longcat/LongCat-Flash-Lite',name:'LongCat Flash Lite',note:'8K ctx'},{id:'MedAIBase/AntAngelMed',name:'AntAngelMed',note:'Medical, 8K ctx'}],
        'ovhcloud-ai-endpoints': [{id:'qwen3.5-397b-a17b',name:'Qwen 3.5 397B',note:'262K ctx, EU hosted, 2 RPM'},{id:'gpt-oss-120b',name:'GPT-OSS 120B',note:'131K ctx, EU hosted'},{id:'meta-llama-3_3-70b-instruct',name:'Llama 3.3 70B',note:'131K ctx, EU hosted'}],
        'ollama-cloud': [{id:'gpt-oss:120b',name:'GPT-OSS 120B',note:'128K ctx'},{id:'nemotron-3-ultra',name:'Nemotron 3 Ultra',note:'256K ctx'},{id:'minimax-m3',name:'MiniMax M3',note:'512K ctx'}],
        'glhf-chat': [{id:'meta-llama/Meta-Llama-3.1-70B-Instruct',name:'Llama 3.1 70B',note:'131K ctx, unlimited free'},{id:'mistralai/Mixtral-8x7B-Instruct-v0.1',name:'Mixtral 8x7B',note:'32K ctx, unlimited free'}],
        'chutes-ai': [{id:'deepseek-ai/DeepSeek-R1',name:'DeepSeek R1',note:'131K ctx, reasoning'},{id:'meta-llama/Meta-Llama-3.1-70B-Instruct',name:'Llama 3.1 70B',note:'131K ctx'}],
        'llm7-io': [{id:'gpt-oss-20b',name:'GPT-OSS 20B',note:'128K ctx, 60 RPM'},{id:'mistral-Nemo-Instruct-2407',name:'Mistral Nemo 2407',note:'128K ctx, 60 RPM'},{id:'codestral-latest',name:'Codestral Latest',note:'32K ctx, code'}],
        'z-ai-zhipu-ai': [{id:'glm-4.5-air',name:'GLM 4.5 Air',note:'131K ctx'},{id:'glm-4.7-flash',name:'GLM 4.7 Flash',note:'200K ctx'},{id:'glm-4.5',name:'GLM 4.5',note:'128K ctx'}],
        'gonka-broker': [{id:'minimaxai-minimax-m2-7',name:'MiniMax M2.7',note:'200K ctx'},{id:'deepseek-ai-deepseek-v4-flash-0731',name:'DeepSeek V4 Flash',note:'400K ctx'},{id:'zai-org/GLM-5.3-Flash',name:'GLM 5.3 Flash',note:'400K ctx'}],
        'agnes-ai': [{id:'agnes-2.5-flash',name:'Agnes 2.5 Flash',note:'256K ctx'},{id:'agnes-image-2.1-flash',name:'Agnes Image 2.1 Flash',note:'4K ctx, vision'},{id:'agnes-image-2.0-flash',name:'Agnes Image 2.0 Flash',note:'4K ctx, vision'}],
        'aion-labs': [{id:'aion-labs-aion-2.0',name:'Aion 2.0',note:'128K ctx'},{id:'aion-labs-aion-rp-llama-3.1-8b',name:'Aion RP Llama 3.1 8B',note:'32K ctx'},{id:'aion-labs-aion-3.0',name:'Aion 3.0',note:'128K ctx'}],
        'siliconflow': [{id:'tencent-hunyuan-mt-7b',name:'Hunyuan MT 7B',note:'1K RPM'},{id:'xingchenagi-xing4-0-29b',name:'Xing 4.0 29B',note:'1K RPM'}],
        'grok-(xai)': [{id:'grok-2',name:'Grok 2',note:'131K ctx, $25/mo free credits'},{id:'grok-2-mini',name:'Grok 2 Mini',note:'131K ctx, $25/mo free credits'}],
        'opencode': [{id:'big-pickle',name:'Big Pickle',note:'No context limit'},{id:'nemotron-3.5-lightning-free',name:'Nemotron 3.5 Lightning',note:'262K ctx'},{id:'deepseek-v4-flash',name:'DeepSeek V4 Flash',note:'1M ctx'}],
      };
      const modelsForProvider = A.modelOrder ? A.modelOrder.sort(isAnthropic ? (st.models || []) : (recommendedModels[prov] || []), '') : (isAnthropic ? (st.models || []) : (recommendedModels[prov] || []));
      const providerOptions = hasProviders
        ? st.providers.map(p => '<option value="' + esc(p.id) + '"' + (p.id === prov ? ' selected' : '') + '>' + esc(providerLabels[p.id] || p.name) + (p.hasKey ? ' ✓' : '') + (p.freeModels ? ' (' + p.freeModels + ' free)' : '') + '</option>').join('')
        : Object.keys(providerLabels).map(p => '<option value="' + esc(p) + '"' + (p === prov ? ' selected' : '') + '>' + esc(providerLabels[p]) + '</option>').join('');
      
      if (clBox) clBox.innerHTML =
        (st.problem ? '<div class="small" style="color:var(--bad);border:1px solid var(--bad);border-radius:8px;padding:8px 10px;margin-bottom:8px;line-height:1.5">⚠ ' + esc(st.problem) + '</div>' : '') +
        (!st.on ? '<div class="small mute" style="line-height:1.6;margin-bottom:8px">To use a cloud provider: pick one below, sign up at their site, and paste your API key here. <b>Most free providers need no credit card.</b> ' + (keyUrl ? 'Get a key: <a href="' + esc(keyUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(keyUrl) + '</a>' : '') + '</div>' : '') +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><label class="small mute" style="flex:1;min-width:160px">Provider</label><select id="cprov" style="max-width:340px;flex:1">' + providerOptions + '</select></div>' +
        (provInfo && !isAnthropic ? '<div class="small mute" style="margin-bottom:8px;line-height:1.6"><b>' + esc(provLabel) + '</b> — ' + esc(tagline || 'Free tier available') + (freeModelsCount ? ' · <b>' + freeModelsCount + ' free models</b>' : '') + (maxContext ? ' · Max context: <b>' + (maxContext >= 1000000 ? (maxContext/1000000).toFixed(1) + 'M' : (maxContext/1000).toFixed(0) + 'K') + '</b>' : '') + (protocols.length ? ' · ' + protocols.map(esc).join(', ') : '') + '</div>' : '') +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><input type="password" id="ckey" autocomplete="off" spellcheck="false" placeholder="' + (st.on ? 'paste a new key to replace the saved one' : (isAnthropic ? 'sk-ant-api…' : 'API key…')) + '" style="min-width:220px;flex:1"><button class="pri" data-cl="save">' + (st.on || st.saved ? 'Replace the key' : 'Save the key') + '</button>' + (st.on || st.saved ? '<button class="ib" data-cl="forget">Forget it</button>' : '') + '</div>' +
        (st.saved ? '<div class="small mute" style="margin-top:4px">🔐 The key is ' + (st.encrypted ? 'encrypted by Windows for your Windows account' : 'being encrypted') + ' and never shown to this window. Key ending ' + esc(st.tail || '????') + '.</div>' : '') +
        (st.on ? '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px"><label class="small mute">Model</label><select id="cmodel" style="max-width:340px;flex:1">' + modelsForProvider.map(m => '<option value="' + esc(m.id) + '"' + (m.id === st.model ? ' selected' : '') + '>' + esc(m.name) + (m.note ? ' - ' + esc(m.note) : '') + '</option>').join('') + '<option value="">— Enter custom model ID —</option></select><button class="ib" data-cl="test">Test it</button><button class="ib" data-cl="refresh">Refresh providers</button><button class="ib" data-cl="forcerefresh" title="Force refresh from GitHub (clears 6-hour cache)">⟳ Force refresh</button></div>' + (!isAnthropic ? '<div class="small mute" style="margin-top:4px"><a href="https://freellm.net/models/" target="_blank" rel="noopener noreferrer">Browse all 300+ free models at freellm.net →</a></div>' : '') : '');
      if (clState) clState.innerHTML = st.on
        ? '&#9729; <b>' + esc(provLabel) + ' is on</b>: answers use <b>' + esc(st.model) + '</b> (key ending ' + esc(st.tail) + '). Pick the local model in the box at the top of the chat to go back to offline answers at any time.'
        : '&#128274; Answers use the <b>local model</b>: nothing leaves this PC.';
    };
    const cget = async () => { try { const st = await A.api('/api/cloud'); cdraw(st); const w = $$('#cweb'); if (w) w.checked = !!st.web; if (A.net) A.net.refresh(); return st; } catch (e) { if (clState) clState.textContent = 'The online AI settings could not be read.'; } };
    const cset = async patch => { try { const st = await A.api('/api/cloud', patch); cdraw(st); if (A.net) A.net.refresh(); return st; } catch (e) { A.toast('Could not save: ' + e.message, 5000); } };
    if (clBox) clBox.addEventListener('click', async e => {
      const b = e.target.closest('[data-cl]'); if (!b) return; const a = b.dataset.cl;
      if (a === 'save') { const k = $$('#ckey'); const v = (k.value || '').trim(); if (!v) return A.toast('Paste your API key first.', 4000); const prov = $$('#cprov') ? $$('#cprov').value : 'anthropic'; const st = await cset({ providerKey: { provider: prov, key: v } }); if (st && st.on) { A.toast(prov + ' is ready. It is now in the model list at the top of the chat.', 6000); k.value = ''; } }
      else if (a === 'forget') { const prov = $$('#cprov') ? $$('#cprov').value : 'anthropic'; const st = await cset({ providerKey: { provider: prov, key: '' } }); if (st) A.toast('The key was removed.', 5000); }
      else if (a === 'test') { A.toast('Asking model...', 3000); const prov = $$('#cprov') ? $$('#cprov').value : 'anthropic'; const model = $$('#cmodel') ? $$('#cmodel').value : ''; const r = prov === 'anthropic' ? await A.api('/api/cloud/test', {}) : await A.api('/api/cloud/test-free', { provider: prov, model: model }); A.toast(r && r.ok ? 'Model answered (' + (r.model || '') + '): "' + (r.reply || '') + '"' : ((r && r.error) || 'No answer.'), r && r.ok ? 5000 : 8000); }
      else if (a === 'refresh') { const prov = $$('#cprov') ? $$('#cprov').value : 'anthropic'; if (prov === 'anthropic') { const r = await A.api('/api/cloud/models', {}); if (r && r.status) cdraw(r.status); A.toast(r && r.error ? r.error : (r && r.live ? 'Model list updated from Anthropic.' : 'Using the built-in list.'), 5000); } else { const r = await A.api('/api/cloud/providers', {}); const st = await A.api('/api/cloud', {}); cdraw(st); A.toast('Providers refreshed.', 3000); } }
      else if (a === 'forcerefresh') { A.toast('Fetching fresh provider list from GitHub...', 3000); const r = await A.api('/api/cloud/refresh-providers', {}); const st = await A.api('/api/cloud', {}); cdraw(st); A.toast(r && r.length ? 'Refreshed: ' + r.length + ' providers loaded.' : 'Could not refresh providers.', 5000); }
    });
    if (clBox) clBox.addEventListener('change', async e => {
      if (e.target.id === 'cprov') { const prov = e.target.value; cset({ provider: prov }); }
      else if (e.target.id === 'cmodel') {
        const val = e.target.value;
        if (val === '') {
          const custom = (await A.prompt('Enter custom model ID (e.g., "deepseek-ai/DeepSeek-V3" or "gemini-2.5-pro"):'));
          if (custom) {
            e.target.value = custom;
            cset({ model: custom });
          } else {
            const st = await A.api('/api/cloud');
            cdraw(st);
          }
        } else {
          cset({ model: val });
        }
      }
    });
    if ($$('#cweb')) $$('#cweb').addEventListener('change', e => cset({ web: e.target.checked }));
    if ($$('#sacommit')) { A.api('/api/autocommit').then(r => { const c = $$('#sacommit'); if (c) c.checked = !!(r && r.on); }).catch(() => {}); $$('#sacommit').addEventListener('change', e => { A.api('/api/autocommit', { on: e.target.checked }).catch(() => {}); A.toast(e.target.checked ? 'Auto-commit on' : 'Auto-commit off: changes are no longer committed by themselves.'); }); }
    cget();
    initFreeCatalog($$('#free-api-connections'));
    /* No API Key Required section */
    const nkState = $$('#nkstate'), nkBox = $$('#nkbox');
    let nkProviders = [];
    const nkdraw = st => {
      if (!nkBox) return;
      const prov = st.provider || 'glhf-chat';
      const provLabel = noKeyProviderLabels[prov] || prov;
      const modelsForProvider = A.modelOrder ? A.modelOrder.sort(noKeyRecommendedModels[prov] || [], '') : (noKeyRecommendedModels[prov] || []);
      const providerOptions = nkProviders.map(p => '<option value="' + esc(p.id) + '"' + (p.id === prov ? ' selected' : '') + '>' + esc(noKeyProviderLabels[p.id] || p.name) + '</option>').join('');
      nkBox.innerHTML =
        (st.error ? '<div class="small" style="color:var(--bad);border:1px solid var(--bad);border-radius:8px;padding:8px 10px;margin-bottom:8px;line-height:1.5">⚠ ' + esc(st.error) + '</div>' : '') +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><label class="small mute" style="flex:1;min-width:160px">Provider</label><select id="nkprov" style="max-width:340px;flex:1">' + providerOptions + '</select></div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px"><label class="small mute">Model</label><select id="nkmodel" style="max-width:340px;flex:1">' + modelsForProvider.map(m => '<option value="' + esc(m.id) + '"' + (m.id === st.model ? ' selected' : '') + '>' + esc(m.name) + (m.note ? ' - ' + esc(m.note) : '') + '</option>').join('') + '<option value="">— Enter custom model ID —</option></select><button class="ib" data-nk="test">Test it</button><button class="ib" data-nk="refresh">Refresh</button><button class="ib" data-nk="forcerefresh" title="Force refresh from GitHub (clears 6-hour cache)">⟳ Force refresh</button></div>';
      if (nkState) nkState.innerHTML = st.provider
        ? '&#128274; <b>' + esc(provLabel) + '</b> is active: answers use <b>' + esc(st.model) + '</b>. Pick the local model in the box at the top of the chat to go back to offline answers at any time.'
        : '&#128274; Answers use the <b>local model</b>: nothing leaves this PC.';
    };
    const nkget = async () => {
      try {
        const r = await A.api('/api/cloud/no-key');
        nkProviders = r || [];
        const st = await A.api('/api/cloud');
        nkdraw(st);
      } catch (e) {
        if (nkState) nkState.textContent = 'No-key providers could not be loaded.';
      }
    };
    const nkset = async patch => {
      try {
        const st = await A.api('/api/cloud', patch);
        nkdraw(st);
        if (A.net) A.net.refresh();
        return st;
      } catch (e) {
        A.toast('Could not save: ' + e.message, 5000);
      }
    };
    if (nkBox) nkBox.addEventListener('click', async e => {
      const b = e.target.closest('[data-nk]'); if (!b) return; const a = b.dataset.nk;
      if (a === 'test') { A.toast('Asking model...', 3000); const prov = $$('#nkprov') ? $$('#nkprov').value : 'glhf-chat'; const model = $$('#nkmodel') ? $$('#nkmodel').value : ''; const r = await A.api('/api/cloud/test-no-key', { provider: prov, model: model }); A.toast(r && r.ok ? 'Model answered (' + (r.model || '') + '): "' + (r.reply || '') + '"' : ((r && r.error) || 'No answer.'), r && r.ok ? 5000 : 8000); }
      else if (a === 'refresh') { const r = await A.api('/api/cloud/no-key', {}); nkProviders = r || {}; const st = await A.api('/api/cloud', {}); nkdraw(st); A.toast('Providers refreshed.', 3000); }
      else if (a === 'forcerefresh') { A.toast('Fetching fresh provider list from GitHub...', 3000); const r = await A.api('/api/cloud/refresh-providers', {}); const st = await A.api('/api/cloud', {}); nkdraw(st); A.toast(r && r.length ? 'Refreshed: ' + r.length + ' providers loaded.' : 'Could not refresh providers.', 5000); }
    });
    if (nkBox) nkBox.addEventListener('change', async e => {
      if (e.target.id === 'nkprov') { const prov = e.target.value; nkset({ provider: prov }); }
      else if (e.target.id === 'nkmodel') {
        const val = e.target.value;
        if (val === '') {
          const custom = (await A.prompt('Enter custom model ID (e.g., "deepseek-ai/DeepSeek-V3" or "gemini-2.5-pro"):'));
          if (custom) {
            e.target.value = custom;
            nkset({ model: custom });
          } else {
            const st = await A.api('/api/cloud');
            nkdraw(st);
          }
        } else {
          nkset({ model: val });
        }
      }
    });
    nkget();
    /* Free frontier pool: the routes, how they are doing, and a live test */
    const frBox = $$('#frbox');
    const frdraw = st => {
      if (!frBox) return;
      const rs = (st && st.routes) || [];
      frBox.innerHTML =
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><button class="pri" data-fr="pick">Use it in the chat</button><button class="ib" data-fr="test">Test every route</button><span class="small mute">' + (st ? st.usedToday + ' answered today · ' + st.total + ' in all' : '') + '</span></div>' +
        (rs.length ? '<div style="display:flex;flex-direction:column;gap:2px">' + rs.map(r => '<div><div class="row" style="gap:8px;align-items:center;border-bottom:1px solid var(--line);padding:4px 0"><span style="width:8px;height:8px;border-radius:50%;flex:none;background:' + (r.awake ? '#3fbf6f' : '#d09b2c') + '"></span><b style="flex:1;min-width:110px">' + esc(r.name) + '</b><span class="small mute">' + esc(r.model) + '</span><span class="small mute" style="min-width:56px;text-align:right">' + r.usedToday + ' today</span>' + (r.awake ? '' : '<span class="small mute">resting ' + Math.ceil(r.restMs / 1000) + 's</span>') + '</div>' + (r.lastError && !r.awake ? '<div class="small mute" style="margin:0 0 4px 16px">' + esc(r.lastError) + '</div>' : '') + '</div>').join('') + '</div>' : '') +
        '<div class="small mute" style="margin-top:8px;line-height:1.5">' + esc((st && st.limit) || '') + '</div>';
    };
    const frget = async () => { try { frdraw(await A.api('/api/free/status')); } catch (e) { if (frBox) frBox.textContent = 'The free routes could not be read.'; } };
    if (frBox) frBox.addEventListener('click', async e => {
      const b = e.target.closest('[data-fr]'); if (!b) return;
      if (b.dataset.fr === 'pick') { ls.set('model', 'free-auto'); A.toast('The chat will use ✦ Free frontier · auto. Open Chat and ask something.', 7000); }
      else if (b.dataset.fr === 'test') { A.toast('Asking every free route…', 4000); const r = await A.api('/api/free/test', {}); A.toast(r && r.routes ? (r.ok + ' of ' + r.routes.length + ' free routes answered just now.') : 'No answer.', 7000); frget(); }
    });
    frget();
    { const hk = $$('#hkind'), st = $$('#hkindst');
      const hname = k => k === 'jcode' ? 'jcode' : k === 'native' ? 'Moundshroud Code' : 'Claude Code';
      if (hk) {
        A.api('/api/harness/kind').then(r => { hk.value = r.kind || 'claude'; if (!r.jcode) { hk.querySelector('option[value="jcode"]').disabled = true; st.textContent = 'jcode is not installed'; } }).catch(() => { });
        hk.onchange = async () => { const r = await A.api('/api/harness/kind', { kind: hk.value }); if (r.ok) { st.textContent = ''; A.toast('Agent harness: ' + hname(hk.value)); } else { A.toast(r.error || 'Could not switch.'); const g = await A.api('/api/harness/kind'); hk.value = g.kind; } };
      } }
    if (A.privacyPage) A.privacyPage($$('#prvbox'), cset);
    initOfflineSwitches($$, () => { if (A.privacyPage) A.privacyPage($$('#prvbox'), cset); const cw = $$('#cweb'); if (cw) A.api('/api/cloud').then(st => { if (st) cw.checked = !!st.web; }).catch(() => {}); });
    if (A.remotePage) A.remotePage($$('#rmbox'));
    /* the version is read from the VERSION file on disk (one place to change it). Updates live in updates.js (Settings › Backup & data › Updates);
       the old "releases folder" check below stays for copies with no update source. */
    const about = async () => { try { return await A.api('/api/about'); } catch (e) { return null; } };
    about().then(a => { const el = document.getElementById('aboutver'); if (!a || !el) return; A.version = a.version || A.version; A.built = a.built || A.built; el.innerHTML = 'Moundshroud <b>' + esc(a.version) + '</b>' + (a.built ? ' (built ' + esc(a.built) + ')' : ''); });
    if (A.updates) A.updates.render(document.getElementById('updbox'));
    root.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'vtest') test(); else if (a === 'cust') { A.custom && A.custom.open(); } else if (a === 'replayboot') { close(); if (window.OA_REPLAY_BOOT) window.OA_REPLAY_BOOT(); } else if (a === 'sounds') { close(); A.showTab('play'); setTimeout(() => { const s = document.querySelector('#plsub [data-s=sounds]'); s && s.click(); }, 400); }
      else if (a === 'wake') { wakeSet(b); }
      else if (a === 'oswall') { A.os && A.os.wallpaper(); } else if (a === 'oscustom') { A.os && A.os.customize(); } else if (a === 'osthemes') { A.os && A.os.systems(); } else if (a === 'lockpw') { A.os && A.os.lockpw(); } else if (a === 'locknow') { A.os && A.os.locknow(); }
      else if (a === 'cvox') { A.cvoice.auto = !A.cvoice.auto; b.textContent = A.cvoice.auto ? 'On' : 'Off'; } else if (a === 'cnote') { const v = A.chessNotify ? A.chessNotify.toggle() : ls.get('cmnote', '1') === '0'; if (!A.chessNotify) ls.set('cmnote', v ? '1' : '0'); b.textContent = 'Message alerts: ' + (v ? 'On' : 'Off'); } else if (a === 'ccai') { ls.set('cmai', ls.get('cmai', '1') !== '0' ? '0' : '1'); b.textContent = 'AI chatter: ' + (ls.get('cmai', '1') !== '0' ? 'On' : 'Off'); } else if (a === 'cbak') { const blob = new Blob([A.chars.backup()], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = 'moundshroud-characters-' + new Date().toISOString().slice(0, 10) + '.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); } else if (a === 'cimp') { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json'; f.onchange = async () => { try { A.chars.restore(await f.files[0].text()); A.toast('Restored. Reload Moundshroud to see everything.', 5000); } catch (er) { A.toast('That file could not be read.'); } }; f.click(); } else if (a === 'chars') { close(); A.chars.manage(); } else if (a === 'forgetchars') { if ((await A.confirm('Every character will forget everything about you: facts, shared history and relationships. Continue?'))) { A.chars.forgetAll(); A.toast('All characters have forgotten you.'); } } else if (a === 'buddychat') { close(); A.buddy && A.buddy.open(); } else if (a === 'buddytrick') { close(); if (A.companion && A.companion.doTrick) A.companion.doTrick(); } else if (a === 'cset') openChessTab('settings'); else if (a === 'lab') openChessTab('lab');
      else if (a.startsWith('walk:')) { close(); setTimeout(() => A.walk && A.walk.start(a.slice(5)), 250); }
      else if (a === 'present') { close(); A.tutorial && A.tutorial.resume(); } else if (a === 'onboard') { close(); A.onboarding && A.onboarding.open(); } else if (a === 'guide') { close(); A.showTab('guide'); } else if (a === 'storage') { const g = $$('#stghost'); if (g) g.scrollIntoView({ behavior: 'smooth' }); }
      else if (a === 'clrchat') { if (!(await A.confirm('Delete every saved chat?'))) return; await A.api('/api/chats', []); close(); location.reload(); }
      else if (a === 'resethelp') { ls.set('play_help_seen', '[]'); A.toast('Game tutorials will show again.'); }
      else if (a === 'personareset') { const t = $$('#spersona'); if (t) t.value = ''; ls.set('persona', ''); A.toast('Personality cleared. The assistant is back to its normal self.'); }
      else if (a === 'mem') { close(); try { A.memory.manage(); } catch (er) { A.toast('What the assistant remembers is not loaded: reload Moundshroud.'); } }
      else if (a === 'resetchess') { if (!(await A.confirm('Reset ALL chess data: games, ratings, daily games, clubs and friends? This cannot be undone.'))) return; ['chgames', 'chonline', 'chdaily', 'chsocial', 'chprof', 'chstudy', 'chrush', 'chtour', 'chlearn', 'chrate'].forEach(k => ls.set(k, '')); A.toast('Chess data cleared.'); }
      else if (a === 'restore') { A.backup.pick(); } else if (a === 'verifybackup') { A.backup.verifyPick(); } else if (a === 'fullbak') { A.backup.make(); } else if (a === 'shareapp') { const st = $$('#shareappstatus'); if (st) st.textContent = 'Creating zip…'; A.toast('Creating shareable app zip…', 4000); try { const r = await fetch('/api/app/share', { method: 'POST' }); if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'Server error ' + r.status); } const blob = await r.blob(); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'Moundshroud-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); if (st) st.textContent = '✅ Ready — sent to your Downloads'; A.toast('Shareable app zip downloaded!', 6000); } catch (e) { if (st) st.textContent = '❌ ' + e.message; A.toast('Share failed: ' + e.message, 8000); } } else if (a === 'gitpushforce') {
        /* two clicks: the first one arms the button and it disarms itself after a few seconds */
        if (!b._armed) { b._armed = true; b._armedText = b.textContent; b.textContent = '⚠️ Click again to push without the check'; setTimeout(() => { if (b._armed) { b._armed = false; b.textContent = b._armedText || '⚠️ Push anyway'; } }, 9000); return; }
        b._armed = false; b.textContent = b._armedText || '⚠️ Push anyway';
        await runGitPush($$, true);
      } else if (a === 'gitpush') { await runGitPush($$); } else if (a === 'selftest') { A.selftest.run(); } else if (a === 'keys') { keySheet(); } else if (a === 'webtest') { const st = await A.api('/api/cloud'); if (st && st.on) { A.toast('Online AI: ' + st.model + ' (' + st.provider + ') - key ending ' + st.tail); } else { A.toast('Online AI is off.'); } } else if (a === 'update') { about().then(r => { if (!r) return A.toast('The version could not be read.'); if (r.offers && r.offers.length) A.toast('Version ' + r.offers[0].version + ' is in the releases folder. Quit Moundshroud from the tray, unzip that copy over this folder (keep your data folder), then start it again.', 14000); else A.toast('You are on the newest version (' + r.version + ').', 5000); }); } else if (a === 'problems') { close(); if (A.problems) A.problems.open(); else A.toast('The problem log is not loaded: reload Moundshroud.'); }
      else if (a === 'restart') {
        if (!(await A.confirm('Restart Moundshroud now? It closes and starts again by itself; anything being written or run stops. Your notes, chats and settings are kept.'))) return;
        b.disabled = true; b.textContent = 'Restarting…'; A.toast('Restarting Moundshroud…', 6000);
        try { const r = await A.api('/api/restart', {}); if (r && r.ok === false) { b.disabled = false; b.textContent = 'Restart now'; return A.toast(r.error || 'Moundshroud could not restart.', 8000); } } catch (e) { }
        /* wait for it to go away, then come back, then load the page again */
        const t0 = Date.now(); let went = false;
        const tick = async () => {
          let up = false; try { up = (await fetch('/api/status', { cache: 'no-store' })).ok; } catch (e) { }
          if (up && went) return location.reload();
          if (!up) went = true;
          if (Date.now() - t0 > 90000) return location.reload();
          setTimeout(tick, 600);
        };
        setTimeout(tick, 1200);
      }
    });
    if (sectionId) setTimeout(() => { const s = body.querySelector('[data-sec=' + sectionId + ']'); if (s) body.scrollTo({ top: s.offsetTop - 8 }); }, 50);
    try { speechSynthesis.onvoiceschanged = () => { if (root && !body.dataset.vrefreshed) { body.dataset.vrefreshed = 1; const sel = $$('#sv'); if (sel && sel.options.length < 3) { close(); open(sectionId); } } }; } catch (e) { }
  });
}
  A.settings = { open, close, sections: () => SECS.map(([id, icon, title]) => ({ id, icon, title })) };
  const hook = () => {
    const c = document.getElementById('cog');
    if (c) c.onclick = () => open();
    fetch('/api/offline/status').then(r => r.ok ? r.json() : null).then(st => { if (st && st.ok) syncHeaderOfflinePill(st); }).catch(() => {});
  };
  hook(); setTimeout(hook, 0); addEventListener('load', hook);
})();
