// Dragon layout: Webtheme 1's side menu, styled after the dragon logo: plum does most of the work, light lilac marks where you are and the one main card, peach only on the main button. Copied from webtheme1/layout.js; only the id and the logo size differ.
(function () {
  document.querySelectorAll('link[href$="pro.css"],link[href$="anim.css"]').forEach(function (l) { l.remove(); });

  LOOKS.impl.dragon = {
    init: function (Look) {
      var side = document.createElement('aside'); side.id = 'w1-side';
      document.body.insertBefore(side, document.querySelector('header'));
      var wrap = document.createElement('div'); wrap.id = 'w1-main';
      var main = document.querySelector('main'); document.body.insertBefore(wrap, main);
      var bar = document.createElement('div'); bar.id = 'w1-bar'; wrap.appendChild(bar); wrap.appendChild(main);
      var icon = function (id) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (Look.icons[id] || '') + '</svg>'; };

      function draw(cur) {
        var g = Look.currentGroup();
        side.innerHTML = '<div class="w1-logo">' + LOOKS.logo(LOOKS.logoId(), 44) + '<span>Fianchetto</span></div>' +
          '<div class="w1-nav">' + Look.groups.map(function (gr) {
            var on = gr.id === g.id;
            return '<button class="w1-g' + (on ? ' on' : '') + '" data-g="' + gr.id + '" title="' + gr.label + '">' + icon(gr.id) + '<span>' + gr.label + '</span></button>' +
              '';   // layout A (Leif, Nov 9): the menu holds the main items only; a section's pages are tabs in the top strip
          }).join('') + '</div><div class="w1-foot"></div>';
        var foot = side.querySelector('.w1-foot'), m = document.getElementById('model'); if (m) foot.appendChild(m);
        foot.appendChild(Look.button('w1-look', 'Settings'));
        bar.innerHTML = '<div class="w1-tabs">' + (g.page === 'library' || g.tabs.length === 1 ? '<b>' + Look.label(cur) + '</b>' : g.tabs.map(function (t) { return '<button class="w1-t' + (t[0] === cur ? ' on' : '') + '" data-t="' + t[0] + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('')) + '</div>' +
          (Look.jump ? '<button class="w1-jump" title="Jump to any page (Ctrl+K)">Jump to... <kbd>Ctrl K</kbd></button>' : '');
        var act = bar.querySelector('.w1-t.on'); if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest', inline: 'nearest' });   // phone: the open tab is never off the strip
      }
      side.onclick = function (e) {
        var g = e.target.closest('[data-g]'), t = e.target.closest('[data-t]');
        if (g) { var gr = Look.groups.filter(function (x) { return x.id === g.dataset.g; })[0]; Look.go(gr.tabs[0][0]); }
        else if (t) Look.go(t.dataset.t);
      };
      bar.onclick = function (e) { var t = e.target.closest('[data-t]'); if (t) Look.go(t.dataset.t); else if (e.target.closest('.w1-jump')) Look.jump(); };
      var de = document.documentElement; de.classList.add('lk-in'); setTimeout(function () { de.classList.remove('lk-in'); }, 1500);   // the entrance: menu items slide in one after another (ui2.css)
      Look.onChange(draw); draw(Look.current());
      var still = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };
      // unlock moment: flame sweep (not when reduced motion) + toast, once
      try { if (localStorage.getItem('oa_dragon-reveal')) { localStorage.removeItem('oa_dragon-reveal'); setTimeout(function () { if (!still()) { var f = document.createElement('div'); f.className = 'dr-sweep'; document.body.appendChild(f); setTimeout(function () { f.remove(); }, 1400); } if (window.A && A.toast) A.toast('You found the Dragon.', 3000); }, 400); } } catch (e) { }
      // right-answer spark along the board's diagonal
      var spark = function () {
        if (still()) return; var b = [].slice.call(document.querySelectorAll('.acb')).filter(function (e) { return e.offsetWidth > 80; })[0]; if (!b) return;
        var r = b.getBoundingClientRect(), s = document.createElement('div'); s.className = 'dr-spark'; s.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px'; document.body.appendChild(s); setTimeout(function () { s.remove(); }, 600);
      };
      try { var bus = window.ChessApp && ChessApp.bus; if (bus && bus.on) { bus.on('bs:roundEnd', function (d) { if (d && d.correct) spark(); }); bus.on('dailypuzzle', spark); } } catch (e) { }
    }
  };
})();
