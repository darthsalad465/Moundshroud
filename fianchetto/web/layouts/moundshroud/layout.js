// Moundshroud layout: the original look, but with the same grouped menu as the other layouts (a row of groups, and under it the pages of the open group).
(function () {
  LOOKS.impl.moundshroud = {
    init: function (Look) {
      var bar = document.createElement('div'); bar.id = 'ms-menu';
      var host = document.getElementById('p-chess'); host.parentNode.insertBefore(bar, host.parentNode.firstChild);
      document.documentElement.classList.add('ms-grouped');
      function draw(cur) {
        var g = Look.currentGroup(), single = g.page === 'library' || g.tabs.length === 1;
        bar.innerHTML = '<div class="ms-g">' + Look.groups.map(function (gr) { return '<button class="ib' + (gr.id === g.id ? ' on' : '') + '" data-g="' + gr.id + '">' + gr.label + '</button>'; }).join('') + '</div>' +
          (single ? '' : '<div class="ms-t">' + g.tabs.map(function (t) { return '<button class="ib' + (t[0] === cur ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>');
      }
      bar.onclick = function (e) {
        var g = e.target.closest('[data-g]'), t = e.target.closest('[data-t]');
        if (g) { var gr = Look.groups.filter(function (x) { return x.id === g.dataset.g; })[0]; Look.go(gr.tabs[0][0]); }
        else if (t) Look.go(t.dataset.t);
      };
      Look.onChange(draw); draw(Look.current());
    }
  };
})();
