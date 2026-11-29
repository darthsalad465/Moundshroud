// Story mode (Ways to play > Story): "The Silent Clock Tower", 7 chapters. Each chapter is a short text and a game against one of the bot characters (chess-bots.js).
// Win a chapter's game to open the next one. Progress is saved in ChessApp.store 'story'. No AI and no server needed.
(() => {
  const CH = [
    { e: 400, t: 'Chapter 1: The Clock Stops', x: 'In the village of Lowmere the old clock tower has stopped, and with it every chess clock in town. The keeper left a note: "Seven players each hold one gear. Beat them and the tower will tick again." The first gear belongs to Pip, who found it in a snowbank and thinks it is a very shiny pawn.', w: 'Pip hands you the gear and asks if you can teach the horsey move again. One gear down, six to go.' },
    { e: 700, t: 'Chapter 2: Tea and Gears', x: 'Gran Maude keeps the second gear in her biscuit tin. "Of course you can have it, dear," she says, "after one little game." Every cousin in Lowmere has heard those words before, and every cousin lost.', w: 'Gran Maude laughs, gives you the gear and a biscuit for the road. "Mind the Professor. He tests everything."' },
    { e: 900, t: 'Chapter 3: The Laboratory', x: 'Professor Plink has the third gear in a glass jar labelled "DO NOT OPEN (maybe)". He wants to measure how a stranger plays before he lets science go. His notes are everywhere, except where he needs them.', w: '"Fascinating," says the Professor, and writes your name in his notebook. The jar opens. Three gears.' },
    { e: 1100, t: 'Chapter 4: The Manor', x: 'Sir Reginald will not hand a family heirloom to just anyone. "A gentleman proves himself on the board," he says, and sets up his grandfather\'s ivory pieces. He moves slowly and expects you to do the same.', w: '"Most irregular, but well played." He gives you the fourth gear wrapped in a silk handkerchief.' },
    { e: 1200, t: 'Chapter 5: The Moonlit Pier', x: 'Luna waits at the end of the pier at night, the fifth gear hanging on a string around her neck. "Time is only a tide," she says. "Show me you can swim against it."', w: 'Luna lets the gear fall into your hand. Far away, the tower gives one soft click. Five gears.' },
    { e: 1500, t: 'Chapter 6: The Missing Gear', x: 'The sixth gear has gone missing, and Detective Hawk thinks you took it. Rain on the window, a board on the table. "Win, and I believe you. Lose, and we talk all night."', w: 'Hawk finds the gear in his own coat pocket. He coughs and slides it across the table. "Case closed, kid."' },
    { e: 1700, t: 'Chapter 7: The Tower', x: 'At the top of the tower sits Sensei Kenji, the keeper who wrote the note. He holds the last gear. "The clock never broke," he says. "I stopped it to find someone who would climb all the way up. One last game."', w: 'You set the seventh gear in place. The tower rings out over Lowmere and every chess clock in town starts ticking again. The end. You can replay any chapter.' }
  ];
  const next = (done, i, res) => res === 'W' ? Math.max(done, i + 1) : done;   // winning chapter i opens chapter i+1
  window.ChessStory = { CH, next };
  const UI = window.ChessUI; if (!UI) return;
  const st = () => window.ChessApp.store;   // app-core.js loads after this file
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bot = e => ((window.ChessBots && ChessBots.R) || []).find(b => b.e === e) || { n: 'A stranger', i: '♟', t: '' };
  UI.sections.story = (host, api, ctx) => {
    let child = null, msg = '';
    const stop = () => { if (child) { try { child(); } catch (e) { } child = null; } };
    const done = () => Math.min(CH.length, +(st().get('story', {}).done || 0));
    const list = () => {
      const d = done();
      host.innerHTML = '<div class="wpw"><h2 class="pbh">Story: The Silent Clock Tower</h2><div class="small mute">Win each game to collect a gear and open the next chapter. ' + d + ' of ' + CH.length + ' gears.</div>' + (msg ? '<div class="card" style="padding:8px 10px;margin-top:8px">' + msg + '</div>' : '') +
        '<div class="wcards">' + CH.map((c, i) => { const b = bot(c.e), open = i <= d; return open
          ? '<button class="wcard" data-ch="' + i + '"><b>' + esc(c.t) + (i < d ? ' ✓' : '') + '</b><span>' + esc(c.x) + '</span><i class="wgo">' + b.i + ' Play ' + esc(b.n) + ' (' + c.e + ')</i></button>'
          : '<div class="wcard soon"><b>' + esc(c.t) + '</b><span>Win the chapter before to open this one.</span><i class="wgo">Locked</i></div>'; }).join('') + '</div></div>';
      host.onclick = e => { const t = e.target.closest('.wcard[data-ch]'); if (t && !child) { msg = ''; play(+t.dataset.ch); } };
    };
    const play = i => {
      const c = CH[i], b = bot(c.e), o = UI.olx.genOpp(c.e, 'rapid'); let res = 'L';
      Object.assign(o, { name: b.n, rating: c.e, flag: b.i, country: (window.Opponents && Opponents.can && !Opponents.can(Opponents.keyOf(b), 'bio') ? '' : b.t) || 'Lowmere', manner: 'friendly', disc: false });
      stop(); host.onclick = null; child = UI.sections.online(host, UI.api || api, { show: ctx.show }, { opp: o, tc: '600+5', rated: false, nocoach: true, human: Math.random() < .5 ? 1 : -1, label: 'Story, ' + c.t, cont: 'Back to the story',
        onResult: x => { res = x.res; },
        onContinue: () => { stop(); const d0 = done(), d1 = next(d0, i, res); if (d1 !== d0) st().set('story', { done: d1 }); msg = res === 'W' ? esc(c.w) : res === 'D' ? 'A draw. ' + esc(b.n) + ' keeps the gear for now. Try again.' : esc(b.n) + ' wins this time. Try again.'; list(); } });
    };
    list();
    return () => { stop(); host.onclick = null; };
  };
})();
