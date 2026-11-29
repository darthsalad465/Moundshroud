// Top rail: one slim bar with the sections, a strip with the pages of the open section under it. Compact: the board gets the height.
(function () {
  document.querySelectorAll('link[href$="pro.css"],link[href$="anim.css"]').forEach(function (l) { l.remove(); });

  LOOKS.impl.toprail = {
    init: function (Look) {
      var top = document.createElement('nav'); top.id = 'tr-top'; top.setAttribute('aria-label', 'Main menu');
      document.body.insertBefore(top, document.querySelector('header'));

      function draw(cur) {
        var g = Look.currentGroup(), multi = g.page !== 'library' && g.tabs.length > 1;
        top.innerHTML = '<div class="tr-bar"><span class="tr-brand">' + LOOKS.logo(LOOKS.logoId(), 26) + '</span>' + Look.groups.map(function (gr) {
          return '<button class="tr-g' + (gr.id === g.id ? ' on' : '') + '" data-g="' + gr.id + '"' + (gr.id === g.id ? ' aria-current="page"' : '') + '>' + gr.label + '</button>';
        }).join('') + '<span class="tr-sp"></span><span class="tr-tools"></span></div>' +
          (multi ? '<div class="tr-strip">' + g.tabs.map(function (t) { return '<button class="tr-t' + (t[0] === cur ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' : '');
        var tools = top.querySelector('.tr-tools'), m = document.getElementById('model'); if (m) tools.appendChild(m);
        tools.appendChild(Look.button('tr-look', 'Settings'));
      }
      top.onclick = function (e) {
        var g = e.target.closest('[data-g]'), t = e.target.closest('[data-t]');
        if (g) Look.go(Look.groups.filter(function (x) { return x.id === g.dataset.g; })[0].tabs[0][0]);
        else if (t) Look.go(t.dataset.t);
      };
      Look.onChange(draw); draw(Look.current());
      Look.noEmoji();
    }
  };
})();
