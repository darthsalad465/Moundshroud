// Classic layout: a plain left menu. One section is open at a time and shows its pages underneath. No emojis, no decoration.
(function () {
  // this layout does not use the decorative stylesheets
  document.querySelectorAll('link[href$="pro.css"],link[href$="anim.css"]').forEach(function (l) { l.remove(); });

  LOOKS.impl.classic = {
    init: function (Look) {
      var side = document.createElement('nav'); side.id = 'cl-side'; side.setAttribute('aria-label', 'Main menu');
      document.body.insertBefore(side, document.querySelector('main'));
      var open = null;
      function draw(cur) {
        var g = Look.currentGroup(); if (open === null || open !== g.id && Look._lastCur !== cur) open = g.id; Look._lastCur = cur;
        side.innerHTML = '<div class="cl-title">' + LOOKS.logo(LOOKS.logoId(), 30) + 'Fianchetto</div>' + Look.groups.map(function (gr) {
          var on = gr.id === open, head = '<button class="cl-grp' + (on ? ' on' : '') + '" data-g="' + gr.id + '">' + gr.label + '</button>';
          if (gr.page === 'library' || gr.tabs.length === 1) return head;
          return head + (on ? '<div class="cl-sub">' + gr.tabs.map(function (t) { return '<button class="cl-item' + (t[0] === cur ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' : '');
        }).join('') + '<div class="cl-foot"></div>';
        var foot = side.querySelector('.cl-foot'), m = document.getElementById('model');
        if (m) { foot.appendChild(m); }
        foot.appendChild(Look.button('cl-btn', 'Settings'));
      }
      side.onclick = function (e) {
        var g = e.target.closest('[data-g]'), t = e.target.closest('[data-t]');
        if (g) { var gr = Look.groups.filter(function (x) { return x.id === g.dataset.g; })[0]; open = gr.id; Look.go(gr.tabs[0][0]); draw(Look.current()); }
        else if (t) Look.go(t.dataset.t);
      };
      Look.onChange(function (cur) { var g = Look.groupOf(cur); open = g.id; draw(cur); });
      draw(Look.current());
      Look.noEmoji();
    }
  };
})();
