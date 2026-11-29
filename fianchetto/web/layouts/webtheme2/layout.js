// Webtheme 2: slim top bar with drop-down menus, flat page below. Each menu lists the pages of one section.
(function () {
  document.querySelectorAll('link[href$="pro.css"],link[href$="anim.css"]').forEach(function (l) { l.remove(); });

  LOOKS.impl.webtheme2 = {
    init: function (Look) {
      var top = document.createElement('div'); top.id = 'w2-top';
      document.body.insertBefore(top, document.querySelector('header'));
      var openId = null;

      function draw(cur) {
        var g = Look.currentGroup();
        top.innerHTML = '<div class="w2-in"><span class="w2-brand">' + LOOKS.logo(LOOKS.logoId(), 30) + 'Fianchetto</span><div class="w2-menu">' + Look.groups.map(function (gr) {
          var single = gr.page === 'library' || gr.tabs.length === 1;
          return '<div class="w2-m' + (gr.id === g.id ? ' on' : '') + (openId === gr.id ? ' open' : '') + '">' +
            '<button class="w2-b" data-g="' + gr.id + '"' + (single ? ' data-single="1"' : '') + '>' + gr.label + (single ? '' : '<i></i>') + '</button>' +
            (single ? '' : '<div class="w2-dd">' + gr.tabs.map(function (t) { return '<button data-t="' + t[0] + '"' + (t[0] === cur ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>') + '</div>';
        }).join('') + '</div><span class="w2-sp"></span><span class="w2-tools"></span></div>';
        var tools = top.querySelector('.w2-tools'), m = document.getElementById('model'); if (m) tools.appendChild(m);
        tools.appendChild(Look.button('w2-look', 'Settings'));
      }
      top.onclick = function (e) {
        var t = e.target.closest('[data-t]'), g = e.target.closest('[data-g]');
        if (t) { openId = null; Look.go(t.dataset.t); return; }
        if (g) {
          var gr = Look.groups.filter(function (x) { return x.id === g.dataset.g; })[0];
          if (g.dataset.single) { openId = null; Look.go(gr.tabs[0][0]); } else { openId = openId === gr.id ? null : gr.id; draw(Look.current()); }
        }
      };
      document.addEventListener('mousedown', function (e) { if (openId && !e.target.closest('#w2-top')) { openId = null; draw(Look.current()); } });
      Look.onChange(function (cur) { openId = null; draw(cur); });
      draw(Look.current());
    }
  };
})();
