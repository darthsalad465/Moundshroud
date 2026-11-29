// theme-cafe.js: the Café special theme. The whole UI is an old European chess café: you walk up to tables and people instead of using tabs.
// Logic (reputation, requests, stamps, who is in at what hour, Friday tournament, gossip) = CoffeeLogic in mode-coffeehouse.js (tested in tools/cafe-*-test.js). Pictures = CafeArt (theme-cafe-art.js).
// mount(root, ctx) draws everything; ctx comes from the shell (renderTool, open, onShow, playBot, leave, store, tools). Saves: ChessApp.store 'coffeehouse'.
// Test knob: window.CAFE_NOW = ms or function -> the café clock (who is in, sun and rain, tournament night).
(function (root) {
  'use strict';
  const L = root.CoffeeLogic, Art = root.CafeArt; if (!L || !Art) return;
  const K = L.K, KEY = 'coffeehouse', D = root.document, S0 = 'html[data-mode=coffeehouse] ';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const first = n => String(n).replace(/^(Old|The) /, '').split(' ')[0], pad = n => (n < 10 ? '0' : '') + n, DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dpName = { dawn: 'early morning', morning: 'morning', afternoon: 'afternoon', evening: 'evening', night: 'night' };
  // where things stand in the room (scene units, 1200 x 680); who = the person who sits there; py = how far their seat is from the table front
  const POS = {
    cupboard: { x: 470, y: 300, furn: 'cupboard', ty: 22 }, counter: { x: 930, y: 345, furn: 'counter', who: 'marta', py: -34, ty: 70 },
    hustler: { x: 575, y: 415, furn: 'hustler', who: 'hustler', py: -8, ty: 40 }, analysis: { x: 330, y: 468, furn: 'analysis', who: 'lenz', py: -14, ty: 62 },
    nook: { x: 118, y: 484, furn: 'nook', who: 'noor', py: -22, ty: 66 }, stool: { x: 790, y: 458, furn: 'stool', who: 'gus', py: 8, ty: 66 },
    puzzle: { x: 1075, y: 548, furn: 'puzzle', who: 'pip', py: -8, ty: 66 }, window: { x: 215, y: 590, furn: 'window', who: 'olive', py: -8, ty: 66 }, corner: { x: 440, y: 590, furn: 'corner', who: 'ines', py: -8, ty: 66 },
    big: { x: 700, y: 575, furn: 'big', who: 'tomas', py: -12, ty: 66 }, blitz: { x: 910, y: 580, furn: 'blitz', who: 'vera', py: -8, ty: 66 }
  };
  const PLACE = k => L.PLACES.find(p => p.id === k);
  const SKIN = '--bg:#e9d9b8;--panel:#f6ead2;--panel2:#eddcb8;--line:#cdb184;--text:#3a2614;--mute:#7d6648;--acc:#9a5b21;--acc2:#2f6b5a;--ok:#2f7a4a;--bad:#a8322a;--warn:#b9770e;--panel0:#f6ead2;--panel20:#eddcb8;--line0:#cdb184;--onacc:#fff4e0;--sqL:#ecd9b0;--sqD:#a8743f;';
  const VARS = { bg: '#1a0f08', panel: '#3a2414', panel2: '#2a190c', line: '#6b4423', text: '#f3e6d0', mute: '#b99a62', acc: '#c9a24a', onacc: '#2a1a0e', sqL: '#ecd9b0', sqD: '#a8743f' };
  const CSS = Art.CSS +
    S0 + '#mf-root{' + Object.keys(VARS).map(k => '--' + k + ':' + VARS[k]).join(';') + '}' +
    S0 + '.cf-app{position:relative;height:100%;display:flex;flex-direction:column;background:#1a0f08;color:#f3e6d0;font-family:Georgia,"Palatino Linotype",serif;--fab-bg:#6b4423;--fab-fg:#f3e6d0;--fab-bd:#c9a24a;--fab-radius:50%}' +
    S0 + '.cf-app *{box-sizing:border-box}' +
    S0 + '.cf-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 64px 8px 14px;background:linear-gradient(#3a2414,#2a190c);border-bottom:3px solid #c9a24a;box-shadow:0 4px 14px #0008}' +
    S0 + '.cf-brand{font-size:21px;letter-spacing:1px;color:#e8c58a;margin-right:6px;text-shadow:0 2px 0 #000a}' + S0 + '.cf-brand small{display:block;font-size:11px;letter-spacing:2px;color:#b99a62;text-transform:uppercase}' +
    S0 + '.cf-pill{background:#c8873a;color:#2a1a0e;border-radius:12px;padding:2px 12px;font-weight:700;font-size:13px}' + S0 + '.cf-clock{color:#cdb48a;font-size:13px}' +
    S0 + '.cf-btn{font:inherit;font-size:14px;background:linear-gradient(#8a5a30,#6b4423);color:#f3e6d0;border:1px solid #c9a24a;border-radius:8px;padding:6px 12px;cursor:pointer;box-shadow:0 2px 0 #2a1a0e}' +
    S0 + 'button.cf-pill{font:inherit;font-size:13px;font-weight:700;border:0;cursor:pointer;box-shadow:0 2px 0 #2a1a0e}' + S0 + 'button.cf-pill:hover{filter:brightness(1.1)}' +
    S0 + '.cf-top .tk-goal{flex:1 1 100%;order:8;gap:1px 10px;padding:5px 10px;font-size:14px;color:#2a1a0e;background:linear-gradient(#e8c58a,#c9a24a);border:1px solid #8a6a22;border-radius:8px}' + S0 + '.cf-top .tk-gb{background:#4a2c14;color:#f3e6d0;font-size:14px;padding:5px 16px}' + S0 + '.cf-top .tk-gy{font-size:12.5px;opacity:.9}' +
    S0 + '.cf-ladder{display:grid;gap:6px;margin:6px 0}' + S0 + '.cf-rung{padding:6px 10px;border-left:5px solid #cdb184;background:#00000010;border-radius:4px}' + S0 + '.cf-rung.done{border-color:#2f7a4a}' + S0 + '.cf-rung.now{border-color:#c8873a;background:#e8c58a55}' + S0 + '.cf-how p{margin:4px 0;font-size:14px}' +
    S0 + '.cf-hint .cf-furn{animation:cfhint 1.8s ease-in-out infinite}@keyframes cfhint{50%{filter:drop-shadow(0 0 7px #ffd27a) brightness(1.18)}}@media(prefers-reduced-motion:reduce){' + S0 + '.cf-hint .cf-furn{animation:none;filter:drop-shadow(0 0 5px #ffd27a)}}' +
    S0 + '.cf-btn:hover{filter:brightness(1.15)}' + S0 + '.cf-btn.pri{background:linear-gradient(#e0b862,#c9a24a);color:#2a1a0e;font-weight:700}' + S0 + '.cf-btn:disabled{opacity:.45;cursor:default}' +
    S0 + '.cf-wrap{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}' + S0 + '.cf-main{position:relative;flex:1;min-height:0}' + S0 + '.cf-stage{position:absolute;inset:0;background:#120a05}' +
    S0 + '.cf-scene{display:block;width:100%;height:100%}' +
    S0 + '.cf-who,' + S0 + '[data-spot],' + S0 + '[data-act]{cursor:pointer;outline:none}' +
    S0 + '.cf-who:hover,' + S0 + '[data-spot]:hover,' + S0 + '[data-act]:hover,' + S0 + '.cf-who:focus-visible,' + S0 + '[data-spot]:focus-visible{filter:brightness(1.14) drop-shadow(0 0 5px #ffd27a)}' +
    S0 + '.cf-seat.lock .cf-furn{filter:grayscale(.6) brightness(.72)}' + S0 + '.cf-hit{fill:transparent}' +
    S0 + '.cf-tag rect{fill:#2a1a0e;stroke:#c9a24a;stroke-width:1;opacity:.92}' + S0 + '.cf-tag text{font:12px Georgia,serif;fill:#f3e6d0}' + S0 + '.cf-tag.away text{fill:#a89878}' + S0 + '.cf-tag.away rect{opacity:.6}' +
    S0 + '.cf-arrive{animation:cfarrive 1.2s ease-out}@keyframes cfarrive{from{opacity:0;transform:translateX(30px)}to{opacity:1}}' +
    S0 + '.cf-chips{flex:none;display:flex;flex-wrap:wrap;gap:6px;padding:6px 12px;background:#2a190c;border-top:2px solid #6b4423}' + S0 + '.cf-cg{display:contents}' + S0 + '.cf-cs{display:none}' + S0 + '.cf-ci{margin-right:5px}' +
    S0 + '.cf-chip{flex:none;white-space:nowrap;font:inherit;font-size:12.5px;background:#3a2414;color:#f3e6d0;border:1px solid #6b4423;border-radius:999px;padding:3px 10px;cursor:pointer}' + S0 + '.cf-chip:hover{border-color:#c9a24a}' + S0 + '.cf-chip.lock,' + S0 + '.cf-chip.away{opacity:.55}' +
    S0 + '.cf-say{position:relative;flex:none;margin:6px auto 8px;width:min(900px,96%);max-height:34vh;overflow:auto;z-index:25;background:linear-gradient(#f6ecd6,#eddcb8);color:#3a2614;border:4px solid #6b4423;outline:2px solid #c9a24a;border-radius:12px;box-shadow:0 10px 30px #000c;padding:8px 10px}' +
    S0 + '.cf-say[hidden],' + S0 + '.cf-ov[hidden]{display:none}' +
    S0 + '.cf-sayin{display:flex;gap:12px}' + S0 + '.cf-port{width:84px;height:90px;flex:none;border:3px solid #6b4423;border-radius:12px;background:#3a2414}' +
    S0 + '.cf-saybody{flex:1;min-width:0}' + S0 + '.cf-sayname b{font-size:17px}' + S0 + '.cf-sayname i{font-size:12px;color:#7d6648;margin-left:6px}' + S0 + '.cf-rep{display:inline-block;margin-left:8px;font-size:12px;background:#c8873a;color:#2a1a0e;border-radius:10px;padding:0 8px}' +
    S0 + '.cf-saytext{margin:4px 0 8px;font-size:16px;line-height:1.35}' + S0 + '.cf-saytext ul{margin:4px 0 0 18px;padding:0}' + S0 + '.cf-saybtns{display:flex;gap:6px;flex-wrap:wrap}' +
    S0 + '.cf-ov{position:absolute;inset:0;z-index:20;background:#000a;display:flex;align-items:flex-start;justify-content:center;padding:14px;overflow:auto}' +
    S0 + '.cf-pan{width:min(1100px,100%);background:linear-gradient(#5a3a1e,#3a2414);border:5px solid #c9a24a;border-radius:14px;box-shadow:0 14px 40px #000d;padding:10px;position:relative}' +
    S0 + '.cf-ph{position:sticky;top:-10px;z-index:3;background:#4a2f19;margin-top:-10px;padding-top:10px!important;display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px;padding:0 0 8px;border-bottom:2px solid #6b4423}' + S0 + '.cf-pt{font-size:19px;color:#e8c58a;margin-right:auto}' +
    S0 + '.cf-tab.on{background:linear-gradient(#e0b862,#c9a24a);color:#2a1a0e;font-weight:700}' +
    S0 + '.cf-paper{background-color:#f4e8cf;background-image:repeating-linear-gradient(transparent 0 27px,#cdb18418 27px 28px);color:#3a2614;border-radius:6px;box-shadow:inset 0 0 30px #8a6a4a55,0 3px 10px #0008;padding:12px 14px;' + SKIN + '}' +
    S0 + '.cf-host{' + SKIN + 'background:#f4e8cf;color:#3a2614;border-radius:6px;padding:10px;min-height:300px;box-shadow:inset 0 0 30px #8a6a4a55;font-family:Georgia,"Palatino Linotype",serif}' +
    S0 + '.cf-host h2,' + S0 + '.cf-host h3{font-family:Georgia,serif;font-weight:600;letter-spacing:.5px}' +
    S0 + '.cf-host button,' + S0 + '.cf-host .ib,' + S0 + '.cf-host .pri{font-family:inherit}' +
    S0 + '.cf-host .pri,' + S0 + '.cf-host .ib.on{background:linear-gradient(#e0b862,#c9a24a)!important;color:#2a1a0e!important;border-color:#8a6a22!important}' +
    S0 + '.cf-host .ib{color:#5a4228;border-color:#b89a68;background:#efdfbd}' +
    S0 + '.cf-host .acb{border:10px solid #6b4423;border-radius:4px;box-shadow:0 0 0 2px #c9a24a,0 8px 18px #0008}' +
    S0 + '.cf-slip{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start;margin:0 0 8px;padding:8px 12px}' + S0 + '.cf-slip .cf-note{flex:1 1 220px;margin:0;font-size:12.5px}' + S0 + '.cf-app:has(.cf-ov:not([hidden])) .tk-gy{display:none}' + S0 + '.cf-slip h4{margin:0 0 4px;font-size:15px;color:#8a2f3a}' + S0 + '.cf-slip li{list-style:none;margin:0;font-size:14px}' + S0 + '.cf-slip ul{margin:0;padding:0}' + S0 + '.cf-slip .done{color:#2f7a4a;text-decoration:line-through}' +
    S0 + '.cf-sheet table{width:100%;border-collapse:collapse;font-size:15px}' + S0 + '.cf-sheet td,' + S0 + '.cf-sheet th{border-bottom:1px solid #cdb184;padding:5px 8px;text-align:left}' + S0 + '.cf-sheet tr.you{background:#e8c58a66;font-weight:700}' +
    S0 + '.cf-stamps{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;margin:8px 0}' + S0 + '.cf-stamps div{text-align:center;font-size:12px;color:#7d6648}' + S0 + '.cf-stamps .got{color:#8a2f3a}' +
    S0 + '.cf-stamp{width:62px;height:62px;color:#c9b48a;display:block;margin:0 auto 2px}' + S0 + '.cf-stamp.got{color:#8a2f3a;transform:rotate(-6deg)}' +
    S0 + '.cf-reps{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px 14px;margin:6px 0}' + S0 + '.cf-bar{height:6px;background:#d9c7a0;border-radius:3px;overflow:hidden}' + S0 + '.cf-bar i{display:block;height:100%;background:#c8873a}' +
    S0 + '.cf-toast{position:absolute;left:50%;top:70px;transform:translateX(-50%);z-index:40;background:#2a1a0e;color:#f3e6d0;border:2px solid #c9a24a;border-radius:10px;padding:8px 16px;box-shadow:0 6px 20px #000b;max-width:90%}' +
    S0 + '.cf-conf{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:30}' + S0 + '.cf-conf i{position:absolute;top:-12px;width:8px;height:14px;animation:cfconf 2.6s ease-in forwards}@keyframes cfconf{to{transform:translateY(760px) rotate(540deg);opacity:.8}}' +
    S0 + '.cf-h{margin:10px 0 4px;color:#8a2f3a;font-size:16px}' + S0 + '.cf-note{font-size:13px;color:#7d6648}' +
    '@media(max-width:700px){' + S0 + '.cf-app{height:auto;min-height:100%;display:block}' + S0 + '.cf-wrap{display:block}' + S0 + '.cf-main{position:static}' + S0 + '.cf-stage{position:static;overflow:clip;display:flex;justify-content:center}' + S0 + '.cf-scene{flex:none;width:auto;max-width:none;height:min(46vh,420px);min-height:250px;aspect-ratio:1200/680}' +
    S0 + '.cf-say{position:fixed;left:6px;right:6px;bottom:6px;margin:0;width:auto;max-height:52vh;z-index:60;animation:cfup .25s ease-out}@keyframes cfup{from{transform:translateY(100%)}}' + S0 + '.cf-ov{position:fixed;inset:0;z-index:50;padding:6px}' + S0 + '.cf-pan{padding:6px;border-width:3px}' +
    S0 + '.cf-btn{min-height:44px}' + S0 + '.cf-top .cf-btn{font-size:12px;padding:4px 8px;flex:1}' + S0 + '.cf-top{gap:5px;padding:6px 56px 6px 10px}' + S0 + '.cf-host{padding:6px}' + S0 + '.cf-port{width:64px;height:70px}' + S0 + '.cf-saytext{font-size:15px}' + S0 + '.cf-saybtns{padding-right:40px}' + S0 + '.cf-brand small{display:none}' + S0 + '.cf-clock{width:100%;order:9}' + S0 + '.cf-top .tk-goal{margin:0}' + S0 + '.cf-top .tk-gb{min-height:44px}' +
    S0 + '.cf-chips{display:block;padding:6px}' + S0 + '.cf-cg{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:4px;margin-bottom:4px}' + S0 + '.cf-chip{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:44px;padding:2px;font-size:10.5px;line-height:1.15;border-radius:10px;min-width:0}' + S0 + '.cf-ci{margin:0;font-size:16px}' + S0 + '.cf-cl{display:none}' + S0 + '.cf-cs{display:block}}';

  function mount(host, ctx) {
    if (!D) return null;
    if (!D.getElementById('cf-css')) { const st = D.createElement('style'); st.id = 'cf-css'; st.textContent = CSS; (D.head || D.documentElement).appendChild(st); }
    const store = ctx.store || (root.ChessApp && root.ChessApp.store), MT = ctx.tools || root.ModeTools;
    const S = (() => { try { return Object.assign(L.fresh(), store.get(KEY, null) || {}); } catch (e) { return L.fresh(); } })(), persist = () => { try { store.set(KEY, S); } catch (e) { } };
    const now = () => root.CAFE_NOW ? (typeof root.CAFE_NOW === 'function' ? +root.CAFE_NOW() : +root.CAFE_NOW) : Date.now();
    const count = (tool, since) => MT && MT.count ? MT.count(tool, since) : 0;
    const today = () => { const day = L.dayStart(Date.now()), tasks = L.orderFor(day, S); return { day, tasks, st: L.orderState(tasks, day, count) }; };
    host.innerHTML = '<div class="cf-app"><div class="cf-top"></div><div class="cf-wrap"><div class="cf-main"><div class="cf-stage"></div><div class="cf-ov" hidden></div></div><div class="cf-say" hidden></div></div><div class="cf-chips"></div></div>';
    const app = host.firstChild, $ = s => app.querySelector(s), el = { top: $('.cf-top'), stage: $('.cf-stage'), say: $('.cf-say'), ov: $('.cf-ov'), chips: $('.cf-chips'), wrap: $('.cf-wrap') };
    let cur = null, stopTool = null, panel = null, mood = {}, prevHere = null, bucket = '', greeted = false, alive = true, toolHost = null, timer = null, offUse = null, busy = false, nx = null, centred = false;

    // ---- small helpers ----
    const toast = msg => { const t = D.createElement('div'); t.className = 'cf-toast'; t.textContent = msg; el.wrap.appendChild(t); setTimeout(() => t.remove(), 2800); };
    const confetti = () => { const c = D.createElement('div'); c.className = 'cf-conf'; c.innerHTML = Array.from({ length: 36 }, (_, i) => '<i style="left:' + (i * 2.8 + (i % 3)) + '%;background:' + ['#e8c35a', '#b3342f', '#2f8a86', '#f1ead8', '#8a2f3a'][i % 5] + ';animation-delay:' + ((i % 9) * .12) + 's"></i>').join(''); el.wrap.appendChild(c); setTimeout(() => c.remove(), 3600); };
    const hoursText = L.hoursText, hrsShort = p => p.hours.map(w => w[0] + '-' + w[1]).join(', ') + 'h', locked = p => L.STANDS.indexOf(L.standing(S)) < L.STANDS.indexOf(p.need);
    const awayWhen = p => locked(p) ? 'needs ' + p.need : 'comes ' + hrsShort(p), awayTag = p => first(p.name) + ' · ' + awayWhen(p);   // short, for name tags and chips: who comes when
    // ThemeKit gives the shared What / Where / Why card and the lock sentence; plain fallbacks keep the café working without it
    const TKit = root.ThemeKit; if (TKit && TKit.css) TKit.css();
    const goalHtml = g => TKit && TKit.nextHtml ? TKit.nextHtml(g) : '<div class="tk-goal"><div class="tk-gw"><b>Next:</b> ' + esc(g.what) + ' &middot; ' + esc(g.where) + '</div><div class="tk-gy">Why: ' + esc(g.why) + '</div><button type="button" class="tk-gb" data-tk-go>Go</button></div>';
    const lockLine = (name, how) => TKit && TKit.lockText ? TKit.lockText(name, how) : esc(name) + ' is locked. To open it: ' + esc(how) + '.';
    const toolName = id => id === 'openings' ? 'The opening shelf' : MT && MT.get(id) ? MT.get(id).name : id;
    const awayText = p => first(p.name) + ' is not in right now. Usually here ' + hoursText(p) + (p.need !== 'Newcomer' ? ' (once you are a ' + (p.need === 'Regular' ? 'Regular' : 'Table champion') + ')' : '') + '.';
    const hasArt = id => !!Art.CH[id];
    // opponent types (opponents.js, optional): the card under a person's words, and which Start here lessons are done
    const OPP = root.Opponents, isDone = r => r.kind === 'start' && root.StartLessons && root.StartLessons.done ? !!root.StartLessons.done(r.id) : false;
    const cardHtml = id => { const k = L.card(S, id); return k ? '<div class="cf-note">Plays: ' + esc(k.plays) + '</div>' + (k.weak ? '<div class="cf-note">Weak spot: ' + esc(k.weak) + '</div>' : '') : ''; };
    const moodOf = id => { const m = mood[id]; if (m && m.until > Date.now()) return m; const q = (L.person(id).asks || []).length ? L.askState(S, id, count) : null; if (q && q.active) return q.done ? { m: 'happy', pose: 'wave' } : { m: 'thinking', pose: 'chin' }; return { m: L.repLevel(S, id) >= 2 || (id === 'marta' && L.tourneyOpen(now())) ? 'happy' : 'neutral', pose: id === 'olive' || id === 'gus' ? 'cup' : 'sit' }; };
    const chalkLines = () => { const t = today(), cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s, g = L.gossip(S, now(), count)[0]; return ['The Café', dpName[L.daypart(new Date(now()).getHours())], 'Order: ' + t.st.parts.filter(p => p.have >= p.n).length + '/' + t.st.parts.length + ' done', cut(L.tourneyWhen(now()), 30), g ? cut('Heard: ' + g.text, 30) : '']; };

    // ---- where to go next (one clear action) and where the camera is (phone: the scene is wider than the screen and swipes) ----
    const seatOf = id => POS[id] ? id : Object.keys(POS).find(q => POS[q].who === id);
    const panTo = id => { const st = el.stage, sv = st.firstChild, k = seatOf(id); if (!sv || !k || st.scrollWidth <= st.clientWidth + 4) return; try { st.scrollTo({ left: POS[k].x / 1200 * sv.getBoundingClientRect().width - st.clientWidth / 2, behavior: 'smooth' }); } catch (e) { } };
    const nextStep = () => { const n = L.nextGoal(S, now(), count, L.dayStart(Date.now())); n.go = () => n.ref ? learn(n.ref) : n.place ? openPlace(n.place, n.tool) : n.kind === 'tourney' || (n.goto && n.goto.kind === 'tourney') ? openTourney() : goto({ kind: 'person', id: n.who }); return n; };   // what / where / why = CoffeeLogic.nextGoal (tested)

    // ---- the room ----
    const tag = (x, y, text, cls) => { const w = Math.round(text.length * 6.4 + 16); return '<g class="cf-tag ' + (cls || '') + '" transform="translate(' + x + ' ' + y + ')" pointer-events="none"><rect x="' + (-w / 2) + '" y="-11" width="' + w + '" height="19" rx="9"/><text text-anchor="middle" y="3">' + esc(text) + '</text></g>'; };
    const renderScene = () => {
      const t = now(), d = new Date(t), here = new Set(L.whoIsHere(t, S)), open = L.placesOpen(S);
      let o = '<svg class="cf-scene" viewBox="0 0 1200 680" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The café">' + Art.bg({ hour: d.getHours(), minute: d.getMinutes(), trophies: (S.trophies || []).length, chalk: chalkLines() });
      o += '<rect class="cf-hit" data-act="rumours" tabindex="0" role="button" aria-label="Chalk board: rumours" x="380" y="24" width="262" height="152"/>';
      o += '<g transform="translate(690 150)" data-act="tourney" tabindex="0" role="button" aria-label="Tournament poster">' + Art.poster() + '</g>';
      Object.keys(POS).sort((a, b) => POS[a].y - POS[b].y).forEach(k => {
        const p = POS[k], pl = PLACE(k), lock = pl && !open.includes(k), id = p.who, there = id && here.has(id), pr = id ? L.person(id) : null, isNew = prevHere && there && !prevHere.has(id);
        o += '<g class="cf-seat' + (lock ? ' lock' : '') + (nx && seatOf(nx.place || nx.who) === k ? ' cf-hint' : '') + '" transform="translate(' + p.x + ' ' + p.y + ')">';
        if (k === 'stool') o += Art.furniture('stool');
        const front = k === 'nook'; if (front) o += '<g' + (pl ? ' data-spot="' + k + '"' : '') + '>' + Art.furniture(p.furn) + '</g>';
        if (there) { const mo = moodOf(id); o += '<g class="cf-who' + (isNew ? ' cf-arrive' : '') + '" data-who="' + id + '" tabindex="0" role="button" aria-label="Talk to ' + esc(pr.name) + '" transform="translate(0 ' + (p.py || 0) + ') scale(1.14)">' + Art.person(id, mo.m, mo.pose) + '</g>'; }
        const hit = pl ? ' data-spot="' + k + '" tabindex="0" role="button" aria-label="' + esc(pl.name + (lock ? ' (locked)' : '')) + '"' : (id && id !== 'marta' ? ' data-who="' + id + '" tabindex="0" role="button" aria-label="Table of ' + esc(pr.name) + '"' : '');
        if (k !== 'stool' && !front) o += '<g' + hit + '>' + Art.furniture(p.furn) + (k === 'counter' ? Art.counterTop() : '') + '</g>';
        if (k === 'counter') o += '<g transform="translate(150 -52)" data-act="tab" tabindex="0" role="button" aria-label="Your tab">' + Art.tabSlate() + '</g>';
        if (pl) o += tag(0, p.ty, pl.icon + ' ' + pl.name + (lock ? ' 🔒 ' + pl.lock : ''), lock ? 'away' : '');
        if (id && id !== 'marta') { const ri = L.repInfo(S, id); o += there ? tag(0, p.ty + (pl ? 22 : 0), pr.name + '  ' + '●'.repeat(ri.level) + '○'.repeat(3 - ri.level)) : tag(0, p.ty + (pl ? 22 : 0), awayTag(pr), 'away'); }
        else if (id === 'marta') o += tag(0, p.ty, 'Marta · the counter');
        o += '</g>';
      });
      o += Art.fg({ hour: d.getHours(), minute: d.getMinutes() }) + '</svg>';
      const sl = el.stage.scrollLeft; el.stage.innerHTML = o; prevHere = here; el.stage.scrollLeft = centred ? sl : (centred = true, (el.stage.scrollWidth - el.stage.clientWidth) / 2);
    };
    const renderTop = () => {
      const d = new Date(now()), lv = L.standing(S), ld = L.ladder(S);
      el.top.innerHTML = '<div class="cf-brand">Café Fianchetto<small>chess &amp; coffee since 1923</small></div><button class="cf-pill" data-act="tab" title="Your rank: what each step needs and what it opens">' + lv + (ld.next ? ' · ' + ld.n + '/' + ld.next.at + ' to ' + ld.next.name : ' · top rank') + '</button><span class="cf-clock">' + DAYS[d.getDay()] + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' · ' + dpName[L.daypart(d.getHours())] + '</span>' +
        '<button class="cf-btn" data-act="rumours">Rumours</button><button class="cf-btn" data-act="tourney">Tournament</button><button class="cf-btn" data-act="tab">My tab</button><button class="cf-btn" data-act="leave">Leave the café</button>' + (nx ? goalHtml({ what: nx.what, where: nx.where, why: nx.why, go: 'Go' }) : '');
    };
    const renderChips = () => {
      const t = now(), here = new Set(L.whoIsHere(t, S)), open = L.placesOpen(S);
      const chip = (cls, attr, ic, lg, sh, title) => '<button class="cf-chip' + cls + '" ' + attr + (title ? ' title="' + esc(title) + '"' : '') + '><span class="cf-ci">' + ic + '</span><span class="cf-cl">' + esc(lg) + '</span><span class="cf-cs">' + esc(sh) + '</span></button>', short = { puzzle: 'Puzzles', cupboard: 'Games', nook: 'Nook', analysis: 'Analysis', blitz: 'Blitz', hustler: 'Back table' }, ppl = L.PEOPLE.filter(p => p.id !== 'marta');
      el.chips.innerHTML = '<div class="cf-cg" style="--n:' + L.PLACES.length + '">' + L.PLACES.map(p => chip(open.includes(p.id) ? '' : ' lock', 'data-spot="' + p.id + '"', p.icon + (open.includes(p.id) ? '' : '🔒'), p.name, short[p.id] || p.name, open.includes(p.id) ? '' : lockLine(p.name, L.lockHow(S, p.lock)))).join('') + '</div><div class="cf-cg" style="--n:' + ppl.length + '">' +
        ppl.map(p => chip(here.has(p.id) ? '' : ' away', 'data-who="' + p.id + '"', p.icon, first(p.name) + (here.has(p.id) ? '' : ' 💤 ' + awayWhen(p)), first(p.name), here.has(p.id) ? p.role : awayText(p))).join('') + '</div>';
    };
    const refresh = () => { if (!alive) return; nx = nextStep(); renderScene(); renderTop(); renderChips(); };

    // ---- dialogue and scenes ----
    const say = o => {
      cur = o; const p = L.person(o.who) || L.MARTA, ri = p.id === 'marta' ? null : L.repInfo(S, p.id), btns = o.btns || [];
      el.say.hidden = false; if (o.who) panTo(o.who);
      el.say.innerHTML = '<div class="cf-sayin">' + Art.portrait(p.id, o.mood || 'neutral', o.pose) + '<div class="cf-saybody"><div class="cf-sayname"><b>' + esc(p.name) + '</b><i>' + esc(p.role + (p.r ? ' · rated ' + p.r : '')) + '</i>' + (ri ? '<span class="cf-rep">' + esc(ri.name) + (ri.next ? ' ' + ri.pts + '/' + ri.next : '') + '</span>' : '') + '</div><div class="cf-saytext">' + (o.html || esc(o.text || '')) + '</div><div class="cf-saybtns">' +
        btns.map((b, i) => '<button class="cf-btn' + (b.pri ? ' pri' : '') + '" data-bi="' + i + '"' + (b.off ? ' disabled' : '') + '>' + esc(b.l) + '</button>').join('') + '</div></div></div>';
      const f = el.say.querySelector('.pri,button'); if (f && f.focus) try { f.focus({ preventScroll: true }); } catch (e) { }
    };
    const hideSay = () => { cur = null; el.say.hidden = true; el.say.innerHTML = ''; };
    const playScene = (steps, done) => {
      let i = 0; const go = () => { if (i >= steps.length) { hideSay(); if (done) done(); return; } const s = steps[i++]; say({ who: s.who, mood: s.mood, pose: s.pose, text: s.text, html: s.html, btns: [{ l: i >= steps.length ? 'OK' : 'Next', pri: 1, act: go }] }); }; go();
    };

    // ---- panels (tables) ----
    const closePanel = () => { if (stopTool) { try { stopTool(); } catch (e) { } stopTool = null; } toolHost = null; panel = null; el.ov.hidden = true; el.ov.innerHTML = ''; };
    const openPanel = o => {
      closePanel(); hideSay(); panel = o;
      el.ov.innerHTML = '<div class="cf-pan"><div class="cf-ph"><span class="cf-pt">' + o.icon + ' ' + esc(o.title) + '</span>' + (o.tabs || []).map(t => '<button class="cf-btn cf-tab" data-tool="' + t.id + '">' + esc(t.name) + '</button>').join('') + (o.noClose ? '' : '<button class="cf-btn" data-x="1">Back to the café</button>') + '</div><div class="cf-pb"></div></div>';
      el.ov.hidden = false; el.ov.scrollTop = 0; return el.ov.querySelector('.cf-pb');
    };
    const openTool = id => {
      if (!panel) return; if (stopTool) { try { stopTool(); } catch (e) { } stopTool = null; }
      el.ov.querySelectorAll('.cf-tab').forEach(b => b.classList.toggle('on', b.dataset.tool === id));
      const h = el.ov.querySelector('.cf-host'); if (!h) return; h.innerHTML = ''; toolHost = h;
      const lk = L.toolLock(S, id); if (lk) { h.innerHTML = '<div class="cf-paper"><p>' + lockLine(toolName(id), lk) + '</p><p class="cf-note">Your rank, and what each step opens, is on My tab.</p><button class="cf-btn" data-act="tab">My tab</button></div>'; return; }
      try {
        let r = ctx.open ? ctx.open(id, h) : null;
        if (!ctx.open && MT && MT.get(id)) { MT.open(id); r = ctx.renderTool(MT.get(id).tab, h); }
        stopTool = typeof r === 'function' ? r : null;
      } catch (e) { console.error(e); h.innerHTML = '<p>That part of the app hit a problem: ' + esc(e.message) + '</p>'; }
    };
    const slipHtml = () => { const t = today(); return '<div class="cf-paper cf-slip"><div><h4>Marta\'s daily order</h4><ul>' + t.st.parts.map(p => '<li class="' + (p.have >= p.n ? 'done' : '') + '">' + (p.have >= p.n ? '✓ ' : '☐ ') + esc(p.text) + ' (' + p.have + '/' + p.n + ') <span class="cf-note">at the ' + esc((L.placeOf(p.tool) || { name: '?' }).name) + '</span></li>').join('') + '</ul></div><div class="cf-note">' + (t.st.done ? 'Done for today. The regulars noticed.' : 'Do these in the tabs below. Each finished order gives +' + K.repOrder + ' trust with everyone, and ' + K.favourPer + ' orders count like one win (' + L.ladder(S).orders.have + ' of ' + K.favourPer + ').') + '</div></div>'; };
    const openPlace = (k, tool) => {
      const pl = PLACE(k); if (!pl) return; if (!L.placesOpen(S).includes(k)) return say({ who: 'marta', mood: 'thinking', html: lockLine(pl.name, L.lockHow(S, pl.lock)), btns: [{ l: 'OK', pri: 1, act: hideSay }, { l: 'Show my rank', act: openTab }] });
      if (k === 'blitz') return blitzTable();
      if (k === 'hustler') return L.present('hustler', now(), S) ? talk('hustler') : toast('The back table is empty. ' + awayText(L.HUSTLER));
      const tabs = pl.tools.map(id => ({ id, name: (MT && MT.get(id) ? MT.get(id).name : id) + (L.toolLock(S, id) ? ' 🔒' : '') }));
      const b = openPanel({ icon: pl.icon, title: pl.name, tabs, cls: k }); b.innerHTML = (k === 'puzzle' ? slipHtml() : '') + '<div class="cf-host"></div>';
      openTool(tool || pl.tools[0]);
    };

    // ---- lessons: a type's lesson opens in its own place of the café (Opponents.open with this café's show); a locked place says how to open it. Always the player's choice, never pushed after a loss. ----
    const showTab = tab => { const tl = MT && MT.list && MT.list.find(x => x.tab === tab), pl = tl && L.placeOf(tl.id); if (pl) openPlace(pl.id, tl.id); };
    const learn = ref => {
      if (!ref) return; const lk = L.refLock(S, ref);
      if (lk) return say({ who: 'marta', mood: 'thinking', html: lockLine(ref.label, lk), btns: [{ l: 'OK', pri: 1, act: hideSay }, { l: 'Show my rank', act: openTab }] });
      const key = L.refKey(ref); hideSay(); S.learned = S.learned || {}; if (ref.kind !== 'start') S.learned[key] = Date.now(); if (S.lsn && L.refKey(S.lsn.ref) === key) S.lsn = null; persist(); refresh();
      if (ref.kind === 'start') {   // a Start here lesson is drawn inside a paper panel
        const b = openPanel({ icon: '📚', title: ref.label }), h = D.createElement('div'); h.className = 'cf-host'; b.appendChild(h);
        const ok = OPP && OPP.open(ref, { host: h, toast, done: () => { S.learned[key] = Date.now(); persist(); refresh(); } });
        if (!ok) { closePanel(); toast('That lesson is not here. Try the courses in the Reading nook.'); openPlace('nook', 'courses'); }
        return;
      }
      const ok = OPP && OPP.open(ref, { show: showTab, toast }); if (!ok) { const pl = L.refPlace(ref); openPlace(pl.id, L.refTool(ref)); }
    };
    const offerLesson = les => say({ who: les.teacher, mood: 'neutral', pose: 'chin', text: les.text, btns: [{ l: 'Open the lesson: ' + les.ref.label, pri: 1, act: () => learn(les.ref) }, { l: 'Not now', act: hideSay }] });

    // ---- people ----
    const showAsk = id => { const q = L.askState(S, id, count); return { q, pl: q.ask && L.placeOf(q.ask.tool) }; };
    const talk = id => {
      const p = L.person(id); if (!p) return; if (id === 'marta') return martaTalk();
      if (!L.present(id, now(), S)) return toast(awayText(p));
      const text = L.talkLine(S, id); persist(); const mo = moodOf(id);
      say({ who: id, mood: mo.m, pose: mo.pose, html: esc(text) + cardHtml(id), btns: menu(id) });
    };
    const menu = id => {
      const p = L.person(id), { q, pl } = showAsk(id), mo = moodOf(id), b = [];
      b.push({ l: 'Chat', act: () => { const t = L.talkLine(S, id); persist(); say({ who: id, mood: mo.m, pose: mo.pose, html: esc(t) + cardHtml(id), btns: menu(id) }); } });
      b.push({ l: 'Play a game (' + p.r + ')', pri: !(q.ask && q.done), act: () => { hideSay(); startGame(p, id === 'hustler' ? 'hustler' : 'regular', K.normalTc); } });
      const lm = L.learnMenu(S, id, isDone), lockBtn = (r, how, l) => ({ l, act: () => say({ who: id, mood: 'thinking', pose: 'chin', html: lockLine(r.label, how), btns: [{ l: 'OK', pri: 1, act: hideSay }] }) });
      if (lm && lm.ref) b.push({ l: (lm.kind === 'prep' ? 'Learn it first: ' : 'Lesson: ') + lm.ref.label, act: () => learn(lm.ref) });
      if (lm && lm.locked) b.push(lockBtn(lm.locked.ref, lm.locked.how, 'Lesson (locked): ' + lm.locked.ref.label));
      if (q.ask && !q.active) { const lk = L.askLocked(S, id); b.push(lk ? { l: 'Favour (locked): ' + q.ask.text, act: () => say({ who: id, mood: 'thinking', pose: 'chin', html: esc(q.ask.ask) + '<div class="cf-note">' + lockLine(toolName(q.ask.tool), lk) + '</div>', btns: [{ l: 'OK', pri: 1, act: hideSay }] }) } :
        { l: 'Favour: ' + q.ask.text, act: () => { L.askAccept(S, id, Date.now()); persist(); refresh(); say({ who: id, mood: 'thinking', pose: 'chin', html: esc(q.ask.ask) + '<div class="cf-note">Task: ' + esc(q.ask.text) + (pl ? ' at the ' + esc(pl.name) : '') + '. ' + (q.ask.ref ? 'Start with: ' + esc(q.ask.ref.label) + '. ' : '') + 'It counts from now, so do it after you say yes. Reward: +' + K.repRequest + ' trust with ' + esc(first(p.name)) + '.</div>', btns: [{ l: 'Go there', pri: 1, act: () => { if (q.ask.ref) learn(q.ask.ref); else { hideSay(); openPlace(pl.id, q.ask.tool); } } }, { l: 'Later', act: hideSay }] }); } }); }
      if (q.ask && q.active && !q.done) b.push({ l: q.ask.text + ' (' + q.have + '/' + q.n + ')', act: () => { if (q.ask.ref) return learn(q.ask.ref); hideSay(); if (pl) openPlace(pl.id, q.ask.tool); } });
      if (q.ask && q.done) b.push({ l: 'Favour done! Tell ' + first(p.name), pri: 1, act: () => claim(id) });
      if (L.repLevel(S, id) >= 1 && id !== 'hustler') b.push({ l: 'Heard anything?', act: () => rumours(id) });
      b.push({ l: 'Goodbye', act: hideSay }); return b;
    };
    const stampSteps = (steps, ns) => { if (ns && ns.length) steps.push({ who: 'marta', mood: 'happy', text: 'A new stamp on your tab: ' + ns.map(x => x.icon + ' ' + x.label).join(', ') + '.' }); };
    const claim = id => {
      const r = L.askClaim(S, id, count, Date.now()); if (!r) return; const ns = L.earnStamps(S, Date.now()); persist(); refresh();
      const steps = [{ who: id, mood: 'happy', pose: 'wave', text: r.line }]; if (r.rep && r.rep.up) steps.push({ who: id, mood: 'happy', text: first(L.person(id).name) + ' smiles. You are a ' + r.rep.up + ' now.' }); stampSteps(steps, ns); playScene(steps, refresh);
    };
    const martaTalk = () => {
      if (!S.intro) { S.intro = 1; persist(); return playScene([{ who: 'marta', mood: 'neutral', text: L.INTRO }, { who: 'marta', mood: 'happy', pose: 'wave', text: 'Almost everything is open to you: puzzles, games, books, courses, game review and endgames. Only the blitz table, the opening books and the back table wait for a higher rank. Tap a table to use it.' }, { who: 'marta', mood: 'thinking', text: 'To climb: beat any ' + K.regularAt + ' regulars and you are a Regular. Beat all ' + K.championAt + ' and you are the Table champion. ' + K.favourPer + ' finished daily orders count like one win. The gold bar at the top always says what to do next.' }, { who: 'marta', mood: 'happy', text: 'New to this? My nephew Pip sits at the puzzle table most of the day. He knows one trick. He is a friendly first game.' }, { who: 'marta', mood: 'neutral', text: 'People keep hours: the name tags say when each one comes. Win, or do a favour for someone, and they trust you more. The chalk board has rumours.' }], () => { refresh(); martaTalk(); }); }
      const dp = L.daypart(new Date(now()).getHours()), text = greeted ? L.story(S) : L.GREET[dp]; greeted = true;
      const b = [{ l: 'Daily order', pri: 1, act: orderTalk }, { l: 'Rumours', act: () => rumours('marta') }, { l: 'My tab and rank', act: openTab }, { l: 'Tournament', act: openTourney },
        { l: 'Chat', act: () => { const t = L.talkLine(S, 'marta'); say({ who: 'marta', mood: moodOf('marta').m, text: t, btns: b }); } }, { l: 'Goodbye', act: hideSay }];
      const pend = L.pendingLesson(S, now()); if (pend) b.splice(1, 0, { l: 'Lesson: ' + pend.ref.label, act: () => learn(pend.ref) });   // optional, from your last win or draw (never after a loss)
      say({ who: 'marta', mood: moodOf('marta').m, text, btns: b });
    };
    const orderTalk = () => {
      const t = today(), o = L.ladder(S).orders, b = t.st.parts.filter(p => p.have < p.n).map(p => { const pl = L.placeOf(p.tool); return { l: p.text + ' → ' + (pl ? pl.name : '?'), act: () => { hideSay(); openPlace(pl.id, p.tool); } }; });
      b.push({ l: 'Back', act: martaTalk });
      say({ who: 'marta', mood: t.st.done ? 'happy' : 'neutral', html: (t.st.done ? 'Finished! The regulars have noticed.' : 'Here is today\'s order. Real play only, I check the book. Each finished order gives +' + K.repOrder + ' trust with everyone, and ' + o.of + ' count like one win (' + o.have + ' of ' + o.of + ').') + '<ul>' + t.st.parts.map(p => '<li>' + (p.have >= p.n ? '✓ ' : '') + esc(p.text) + ' (' + p.have + '/' + p.n + ')</li>').join('') + '</ul>', btns: b });
    };
    const goto = g => {
      hideSay(); if (g.kind === 'tourney') return openTourney(); if (g.kind === 'place') return openPlace(g.id);
      const p = L.person(g.id); if (p && L.present(g.id, now(), S)) talk(g.id); else if (p) toast(awayText(p));
    };
    const rumours = who => {
      const gs = L.gossip(S, now(), count); let mine = who !== 'marta' ? gs.filter(g => g.from === who) : []; if (who !== 'marta' && !mine.length) mine = gs.slice(0, 1);
      const list = who === 'marta' ? gs : mine; list.forEach(g => L.hear(S, g.key)); const ns = L.earnStamps(S, Date.now()); persist();
      if (!list.length) return say({ who, mood: 'neutral', text: 'Nothing new. Come back later.', btns: [{ l: 'OK', act: hideSay }] });
      const b = list.map(g => ({ l: 'Go: ' + (g.goto.kind === 'tourney' ? 'the tournament' : g.goto.kind === 'place' ? PLACE(g.goto.id).name : first(L.person(g.goto.id).name)), act: () => goto(g.goto) }));
      b.push({ l: who === 'marta' ? 'Back' : 'Goodbye', act: who === 'marta' ? martaTalk : hideSay });
      say({ who, mood: 'thinking', html: (who === 'marta' ? 'Overheard in the café:' : 'Between us...') + '<ul>' + list.map(g => '<li>' + esc(g.text) + '</li>').join('') + '</ul>' + (ns.length ? '<div class="cf-note">New stamp: ' + ns.map(x => esc(x.label)).join(', ') + '</div>' : ''), btns: b });
    };
    const blitzTable = () => {
      const o = L.blitzOpp(now(), S), who = hasArt(o.id) ? o.id : 'marta';
      say({ who, mood: 'neutral', text: o.name + ' slides over to the blitz table. "Three minutes, two seconds a move. Ready?" (rated about ' + o.r + ')', btns: [{ l: 'Play blitz', pri: 1, act: () => { hideSay(); startGame(o, 'blitz', K.blitzTc); } }, { l: 'Not now', act: hideSay }] });
    };

    // ---- real games ----
    const tcText = tc => { const a = String(tc).split('+'); return Math.round(+a[0] / 60) + ' min + ' + (+a[1] || 0) + ' s'; };
    const localBot = (h, o) => root.ThemeKit ? root.ThemeKit.playBot(h, o, { UI: root.ChessUI, api: ctx.api, show: ctx.show }) : Promise.resolve(null);
    const startGame = (opp, kind, tc) => {
      if (busy) return; busy = true; const b = openPanel({ icon: opp.icon || '♟', title: opp.name + ' · ' + opp.r + ' · ' + tcText(tc), noClose: true, cls: 'game' });
      b.innerHTML = '<div class="cf-host"></div>'; const h = b.firstChild; mood[opp.id] = { m: 'thinking', pose: 'chin', until: Date.now() + 36e5 };
      const run = ctx.playBot || localBot;
      Promise.resolve(run(h, { name: opp.name, rating: opp.r, tc, color: Math.random() < .5 ? 'white' : 'black', flag: opp.icon, country: 'The Café', label: 'Café, ' + opp.name, cont: 'Back to the café', type: opp.type })).catch(e => { console.error(e); return null; })
        .then(res => { busy = false; if (!alive) return; closePanel(); afterGame(opp, res, kind); });
    };
    const afterGame = (opp, res, kind) => {
      delete mood[opp.id]; if (!res) { toast('The game was left unfinished.'); refresh(); return kind === 'tourney' ? openTourney() : null; }
      let out = L.gameResult(S, opp.id, res, kind);
      if (!out) { if (res === 'win') L.tableWin(S, 'blitz'); out = { mood: L.reaction('vera', res), line: res === 'win' ? opp.name + ' pays up with a sigh.' : opp.name + ' grins. "Again?"', rep: null, up: false }; }
      if (kind === 'tourney') L.tourneyRecord(S, opp.id, res);
      let les = null; try { les = L.gameLesson(S, opp, res, now(), isDone); if (OPP && OPP.markSeen && les) OPP.markSeen('cafe:' + opp.id); } catch (e) { console.error(e); }   // counts the game; the weak spot shows on the card from now on
      const fin = kind === 'tourney' && L.tourneyOver(S) ? L.tourneyFinish(S, Date.now()) : null, ns = L.earnStamps(S, Date.now()); persist();
      mood[opp.id] = { m: out.mood, pose: res === 'win' && out.mood === 'annoyed' ? 'cross' : res === 'win' ? 'sit' : 'wave', until: Date.now() + 18e4 };
      const w = hasArt(opp.id) ? opp.id : 'marta', steps = [Object.assign({ who: w, mood: out.mood, pose: mood[opp.id].pose, text: out.line }, les && les.note ? { html: esc(out.line) + '<div class="cf-note">' + esc(les.note) + '</div>' } : {})];   // after a loss only a quiet note
      if (out.rep && out.rep.up) steps.push({ who: w, mood: 'happy', text: first(opp.name) + ' nods at you. "You are a ' + out.rep.up + ' now."' });
      if (out.up) steps.push({ who: 'marta', mood: 'happy', pose: 'wave', text: L.UP[out.up] });
      if (fin) steps.push({ who: 'marta', mood: fin.place === 1 ? 'happy' : 'neutral', pose: fin.place === 1 ? 'wave' : 'sit', text: fin.place === 1 ? 'Tournament winner! A cup goes on the shelf above my counter.' : 'You finished ' + ['first', 'second', 'third', 'fourth'][fin.place - 1] + ' with ' + fin.pts + ' points. Come back next Friday.' });
      stampSteps(steps, ns); if (out.up || (fin && fin.place === 1)) confetti(); refresh();
      playScene(steps, () => { refresh(); if (kind === 'tourney') openTourney(); else if (les && les.push) offerLesson(les); });
    };

    // ---- tab and tournament ----
    const ladderHtml = () => { const l = L.ladder(S); return '<h3 class="cf-h">Your rank</h3><div class="cf-ladder">' + l.steps.map(r => '<div class="cf-rung ' + r.state + '"><b>' + (r.state === 'done' ? '✓ ' : r.state === 'now' ? '● ' : '○ ') + esc(r.name) + '</b> <span class="cf-note">' + (r.at ? 'win against ' + esc(r.win) : 'where everyone starts') + (r.state === 'now' ? ' · you are here' : '') + '</span><div>' + esc(r.gives) + '</div></div>').join('') + '</div>' +
      (l.next ? '<div class="cf-bar"><i style="width:' + Math.round(l.n / l.next.at * 100) + '%"></i></div>' : '') + '<div class="cf-note">' + esc(l.line) + (l.next ? ' ' + l.orders.of + ' finished daily orders count like one win (' + l.orders.have + ' of ' + l.orders.of + ').' : '') + '</div>'; };
    const howHtml = () => '<h3 class="cf-h">How it works</h3><div class="cf-how"><p><b>Wins</b> against the regulars raise your rank. Beating the same person twice counts once.</p><p><b>Daily orders</b> are Marta\'s tasks. They change every day. Each finished order gives +' + K.repOrder + ' trust with everyone, and ' + K.favourPer + ' count like one win.</p>' +
      '<p><b>Favours</b> are small tasks people ask of you (open their menu). A favour counts from the moment you say yes, and gives +' + K.repRequest + ' trust with that person.</p><p><b>Trust</b> (Stranger, Familiar face, Friend, Old friend) gives longer talks and rumours. A Friend comes an hour earlier and stays an hour later. <b>Stamps</b> are souvenirs only.</p><p><b>Styles.</b> Everyone plays in their own style. Open a person\'s menu to see what they play and to learn it first. The weak spot shows after your first game. After a win or a draw, someone may offer a lesson for it; after a loss nothing is pushed, the lesson stays on the menu.</p></div>';
    const whoHtml = () => { const here = new Set(L.whoIsHere(now(), S)); return '<h3 class="cf-h">Who comes when</h3><div class="cf-reps">' + L.PEOPLE.filter(p => p.id !== 'marta').map(p => '<div><b>' + esc(first(p.name)) + '</b> <span class="cf-note">' + hoursText(p) + (locked(p) ? ' (once you are a ' + p.need + ')' : '') + (here.has(p.id) ? ' · here now' : '') + '</span></div>').join('') + '</div><div class="cf-note">On tournament night (Friday from ' + K.tourneyFrom + ':00) every regular is here.</div>'; };
    const openTab = () => {
      const b = openPanel({ icon: '🧾', title: 'Your tab at Café Fianchetto' }), got = Object.keys(S.stamps || {}).length;
      b.innerHTML = '<div class="cf-paper cf-sheet"><div><b>' + esc(L.standing(S)) + '</b> · ' + L.beatenCount(S) + ' of ' + L.REGULARS.length + ' regulars beaten · ' + (S.orders || 0) + ' daily orders · ' + (S.asked || 0) + ' favours · ' + (S.trophies || []).length + ' tournament cups</div>' + ladderHtml() + howHtml() + whoHtml() +
        '<h3 class="cf-h">Trust (what each person thinks of you)</h3><div class="cf-reps">' + L.PEOPLE.filter(p => p.id !== 'marta').map(p => { const r = L.repInfo(S, p.id), pc = r.next ? Math.round((r.pts - K.repAt[r.level]) / (r.next - K.repAt[r.level]) * 100) : 100; return '<div><b>' + esc(first(p.name)) + '</b> <span class="cf-note">' + r.name + (r.next ? ' (' + r.pts + '/' + r.next + ')' : '') + '</span><div class="cf-bar"><i style="width:' + pc + '%"></i></div></div>'; }).join('') + '</div>' +
        '<h3 class="cf-h">Stamps (' + got + ' of ' + L.STAMPS.length + ')</h3><div class="cf-stamps">' + L.STAMPS.map(x => '<div class="' + (S.stamps && S.stamps[x.id] ? 'got' : '') + '" title="' + esc(x.hint) + '">' + Art.stamp(x.icon, !!(S.stamps && S.stamps[x.id])) + esc(S.stamps && S.stamps[x.id] ? x.label : x.hint) + '</div>').join('') + '</div></div>';
    };
    const openTourney = () => {
      const t = now(), open = L.tourneyOpen(t), b = openPanel({ icon: '🏆', title: 'Friday tournament' });
      let h = '<div class="cf-paper cf-sheet"><b>' + esc(L.tourneyWhen(t)) + '</b><div class="cf-note">Every Friday evening (from ' + K.tourneyFrom + ':00): a round robin against three regulars, ' + tcText(K.tourneyTc) + ', real games. Winning puts a cup on the shelf.</div>';
      if (!open) h += '<p>The doors are closed. Practise at the tables, then come back.</p>' + (S.trophies && S.trophies.length ? '<p>Cups won: ' + S.trophies.length + '</p>' : '');
      else if (!L.tourneyActive(S, t)) { const f = L.tourneyField(L.tourneyWeek(t)); h += '<h3 class="cf-h">Tonight\'s field</h3><ul>' + f.map(id => '<li>' + esc(L.person(id).name) + ' (' + L.person(id).r + ')</li>').join('') + '</ul><button class="cf-btn pri" data-tn="join">Sign up</button>'; }
      else { const tb = L.tourneyTable(S), nx = L.tourneyNext(S); h += '<h3 class="cf-h">Standings</h3><table><tr><th>#</th><th>Player</th><th>Points</th></tr>' + tb.map((r, i) => '<tr class="' + (r.you ? 'you' : '') + '"><td>' + (i + 1) + '</td><td>' + esc(r.name) + '</td><td>' + r.pts + '</td></tr>').join('') + '</table><h3 class="cf-h">Your games</h3><ul>' + S.trn.field.map(id => '<li>' + esc(L.person(id).name) + ': ' + ({ W: 'won', D: 'drew', L: 'lost' }[S.trn.res[id]] || 'to play') + '</li>').join('') + '</ul>' + (nx ? '<button class="cf-btn pri" data-tn="play">Play ' + esc(first(L.person(nx).name)) + ' (' + L.person(nx).r + ')</button>' : '<p><b>The evening is over.</b></p>'); }
      b.innerHTML = h + '</div>';
    };

    // ---- clicks ----
    const onClick = e => {
      const t = e.target, bi = t.closest('[data-bi]'); if (bi && cur) { const b = cur.btns[+bi.dataset.bi]; if (b && b.act) b.act(); else if (b) hideSay(); return; }
      if (t.closest('[data-x]')) return closePanel();
      if (t.closest('[data-tk-go]')) { if (!el.ov.hidden && !(panel && panel.noClose)) closePanel(); hideSay(); return nx && nx.go(); }
      const tl = t.closest('[data-tool]'); if (tl) return openTool(tl.dataset.tool);
      const tn = t.closest('[data-tn]'); if (tn) { if (tn.dataset.tn === 'join') { if (L.tourneyStart(S, now())) { persist(); playScene([{ who: 'marta', mood: 'happy', pose: 'wave', text: 'You are on the sheet! Three games, one at a time. Good luck at the long table.' }], openTourney); } } else { const id = L.tourneyNext(S); if (id) startGame(L.person(id), 'tourney', K.tourneyTc); } return; }
      const ch = t.closest('.cf-chip'); if (ch) panTo(ch.dataset.spot || ch.dataset.who);
      const w = t.closest('[data-who]'); if (w) { if (!el.ov.hidden && !(panel && panel.noClose)) closePanel(); return talk(w.dataset.who); }
      const sp = t.closest('[data-spot]'); if (sp) { if (!el.ov.hidden && !(panel && panel.noClose)) closePanel(); return openPlace(sp.dataset.spot); }
      const a = t.closest('[data-act]'); if (a) { const k = a.dataset.act; if (k === 'leave') return ctx.leave && ctx.leave(); if (!el.ov.hidden && !(panel && panel.noClose)) closePanel(); if (k === 'rumours') return rumours('marta'); if (k === 'tab') return openTab(); if (k === 'tourney') return openTourney(); }
    };
    const onKey = e => {
      if (e.key === 'Escape') { if (!el.ov.hidden && !(panel && panel.noClose)) closePanel(); else if (cur) hideSay(); return; }
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute && e.target.getAttribute('role') === 'button' && e.target.closest('.cf-scene')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    };
    app.addEventListener('click', onClick); D.addEventListener('keydown', onKey);

    // ---- real play changes things: orders, favours ----
    // a finished order: Marta's scene, plus the promotion if the order lifted your rank (orders count toward standing); null if nothing finished
    const orderScene = () => {
      const t = today(), before = L.standing(S); if (!L.finishOrder(S, t.day, t.tasks, count)) return null;
      const ns = L.earnStamps(S, Date.now()), up = L.standing(S) !== before ? L.standing(S) : false, o = L.ladder(S).orders; persist();
      const steps = [{ who: 'marta', mood: 'happy', pose: 'wave', text: L.ORDER_DONE + ' (+' + K.repOrder + ' trust with everyone.)' }];
      steps.push(up ? { who: 'marta', mood: 'happy', pose: 'wave', text: L.UP[up] } : { who: 'marta', mood: 'neutral', text: 'Finished orders toward the next win: ' + (o.have || o.of) + ' of ' + o.of + '. Every ' + o.of + ' count like one win over a regular.' });
      stampSteps(steps, ns); return { steps, up };
    };
    const sync = () => {
      if (!alive) return; const f = orderScene();
      if (f) { if (f.up) confetti(); if (!cur && el.ov.hidden) playScene(f.steps, refresh); else toast(f.up ? L.UP[f.up] : 'Daily order finished! Marta has a slice of cake for you.'); }
      refresh(); const slip = el.ov.querySelector('.cf-slip'); if (slip && panel && panel.cls === 'puzzle') slip.outerHTML = slipHtml();
    };
    if (ctx.onShow) try { ctx.onShow(() => (toolHost && toolHost.isConnected ? toolHost : null)); } catch (e) { }
    offUse = MT && MT.onUse ? MT.onUse(sync) : null;
    timer = setInterval(() => { const d = new Date(now()), b = d.getHours() + ':' + Math.floor(d.getMinutes() / 10); if (b !== bucket) { bucket = b; refresh(); } }, 20000);
    const f0 = orderScene();   // an order finished with tools used outside the café today
    refresh(); { const d0 = new Date(now()); bucket = d0.getHours() + ':' + Math.floor(d0.getMinutes() / 10); }
    if (!S.intro) setTimeout(() => { if (alive && !cur) martaTalk(); }, 400); else if (f0) setTimeout(() => { if (alive && !cur) { if (f0.up) confetti(); playScene(f0.steps, refresh); } }, 600);
    return () => { alive = false; clearInterval(timer); if (offUse) offUse(); closePanel(); D.removeEventListener('keydown', onKey); app.removeEventListener('click', onClick); host.innerHTML = ''; };
  }

  const old = (root.ChessMode && root.ChessMode.list || []).find(m => m.id === 'coffeehouse') || {};
  if (root.ChessMode) root.ChessMode.register({ id: 'coffeehouse', name: 'Coffeehouse', label: 'Café', icon: '☕', desc: 'An old chess café. Win the regulars over, do them favours, and fill your tab.', special: 1, colors: ['#3a2414', '#8a5a30', '#e8c58a'], vars: VARS, ways: old.ways, css: CSS, mount });
})(typeof window !== 'undefined' ? window : globalThis);
