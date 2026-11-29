// Webtheme 1: dark side menu with icons, board in the middle, game panel on the right (the usual "chess site" arrangement).
(function () {
  document.querySelectorAll('link[href$="pro.css"],link[href$="anim.css"]').forEach(function (l) { l.remove(); });

  LOOKS.impl.webtheme1 = {
    init: function (Look) {
      var side = document.createElement('aside'); side.id = 'w1-side';
      document.body.insertBefore(side, document.querySelector('header'));
      var wrap = document.createElement('div'); wrap.id = 'w1-main';
      var main = document.querySelector('main'); document.body.insertBefore(wrap, main);
      var bar = document.createElement('div'); bar.id = 'w1-bar'; wrap.appendChild(bar); wrap.appendChild(main);
      var icon = function (id) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (Look.icons[id] || '') + '</svg>'; };

      function draw(cur) {
        var g = Look.currentGroup();
        side.innerHTML = '<div class="w1-logo">' + LOOKS.logo(LOOKS.logoId()) + '<span>Fianchetto</span></div>' +
          '<div class="w1-nav">' + Look.groups.map(function (gr) {
            var on = gr.id === g.id, single = gr.page === 'library' || gr.tabs.length === 1;
            return '<button class="w1-g' + (on ? ' on' : '') + '" data-g="' + gr.id + '">' + icon(gr.id) + '<span>' + gr.label + '</span></button>' +
              (on && !single ? '<div class="w1-sub">' + gr.tabs.map(function (t) { return '<button class="w1-i' + (t[0] === cur ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' : '');
          }).join('') + '</div><div class="w1-foot"></div>';
        var foot = side.querySelector('.w1-foot'), m = document.getElementById('model'); if (m) foot.appendChild(m);
        foot.appendChild(Look.button('w1-look', 'Settings'));
        bar.innerHTML = '<span class="w1-crumb">' + g.label + '</span><span class="w1-sep">/</span><b>' + Look.label(cur) + '</b>';
      }
      side.onclick = function (e) {
        var g = e.target.closest('[data-g]'), t = e.target.closest('[data-t]');
        if (g) { var gr = Look.groups.filter(function (x) { return x.id === g.dataset.g; })[0]; Look.go(gr.tabs[0][0]); }
        else if (t) Look.go(t.dataset.t);
      };
      Look.onChange(draw); draw(Look.current());
    }
  };
})();
