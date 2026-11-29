// Left rail: a narrow rail of section icons with a short label; the pages of the open section in a strip above the content. On a phone the rail becomes a row at the top.
(function () {
  document.querySelectorAll('link[href$="pro.css"],link[href$="anim.css"]').forEach(function (l) { l.remove(); });

  LOOKS.impl.leftrail = {
    init: function (Look) {
      var rail = document.createElement('nav'); rail.id = 'lr-rail'; rail.setAttribute('aria-label', 'Main menu');
      document.body.insertBefore(rail, document.querySelector('header'));
      var wrap = document.createElement('div'); wrap.id = 'lr-main';
      var main = document.querySelector('main'); document.body.insertBefore(wrap, main);
      var strip = document.createElement('div'); strip.id = 'lr-strip'; wrap.appendChild(strip); wrap.appendChild(main);
      var icon = function (id) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (Look.icons[id] || '') + '</svg>'; };

      function draw(cur) {
        var g = Look.currentGroup(), multi = g.page !== 'library' && g.tabs.length > 1;
        rail.innerHTML = '<span class="lr-logo">' + LOOKS.logo(LOOKS.logoId(), 30) + '</span>' + Look.groups.map(function (gr) {
          return '<button class="lr-g' + (gr.id === g.id ? ' on' : '') + '" data-g="' + gr.id + '"' + (gr.id === g.id ? ' aria-current="page"' : '') + '>' + icon(gr.id) + '<span>' + gr.label + '</span></button>';
        }).join('') + '<span class="lr-foot"></span>';
        var foot = rail.querySelector('.lr-foot'), m = document.getElementById('model'); if (m) foot.appendChild(m);
        foot.appendChild(Look.button('lr-look', 'Settings'));
        strip.hidden = !multi;
        strip.innerHTML = multi ? g.tabs.map(function (t) { return '<button class="lr-t' + (t[0] === cur ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') : '';
      }
      wrap.onclick = rail.onclick = function (e) {
        var g = e.target.closest('[data-g]'), t = e.target.closest('[data-t]');
        if (g) Look.go(Look.groups.filter(function (x) { return x.id === g.dataset.g; })[0].tabs[0][0]);
        else if (t) Look.go(t.dataset.t);
      };
      Look.onChange(draw); draw(Look.current());
      Look.noEmoji();
    }
  };
})();
