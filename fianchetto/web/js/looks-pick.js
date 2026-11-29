// The three look picks, stored apart (Leif, Nov 17): LAYOUT (where things sit: web/layouts/<id>), THEME (style: radius, borders, type; the data-style attribute and --st-* variables)
// and COLOURS (the palette: LOOKS.themes). Any mix works. Loaded right after looks-data.js.
// Storage: oa_look stays {layout, theme:<colours id>} (what looks.js and the scanner already read and write, so old saved looks keep working as they are);
// the style pick has its own key oa_style. No saved style = the layout's own default style, so an old look keeps the style its layout always had.
// API: LooksPick.get() -> {layout, theme, colours}; set({layout, theme, colours}, {noReload}); list('layout'|'theme'|'colours'); apply(); fromOld(oldLook).
(function () {
  var L = window.LOOKS; if (!L) return;
  var KEYS = 'oa_style', KEYF = 'oa_headfont', h = document.documentElement;
  // style = shape, not colour: --st-r corner radius, --st-bw border width, --st-up heading case. 'layout' = the layout it comes with when only the style is picked.
  var STYLES = [
    { id: 'plain', name: 'Plain', desc: 'Small corners, thin lines.', v: { r: '4px', bw: '1px', up: 'none' } },
    { id: 'soft', name: 'Soft', desc: 'Big round corners, no lines.', v: { r: '14px', bw: '0px', up: 'none' }, layout: 'leftrail' },
    { id: 'sharp', name: 'Sharp', desc: 'Square corners, heavy lines.', v: { r: '0px', bw: '2px', up: 'uppercase' }, layout: 'toprail' }
  ];
  // the style each older layout always had: nearest of the three
  var LAYOUT_STYLE = { fianchetto: 'plain', dragon: 'plain', classic: 'sharp', moundshroud: 'soft', webtheme1: 'soft', webtheme2: 'sharp', toprail: 'sharp', leftrail: 'soft' };
  // heading font compare (Leif, Nov 18): '' = the app's own heading style (no override). Files in web/fonts, all SIL OFL 1.1 (OFL-<id>.txt next to each). A face downloads only when a heading or sample uses it.
  var FONTS = [
    { id: '', name: 'Current', desc: 'The headings as they are now.' },
    { id: 'cinzel', name: 'Cinzel', file: 'Cinzel.ttf', family: 'Cinzel', weight: '400 900', desc: 'Roman capitals, calm.' },
    { id: 'cinzeldecorative', name: 'Cinzel Decorative', file: 'CinzelDecorative-Bold.ttf', family: 'Cinzel Decorative', weight: '700', desc: 'Cinzel with flourishes.' },
    { id: 'uncialantiqua', name: 'Uncial Antiqua', file: 'UncialAntiqua-Regular.ttf', family: 'Uncial Antiqua', weight: '400', desc: 'Old manuscript letters.' },
    { id: 'marcellus', name: 'Marcellus', file: 'Marcellus-Regular.ttf', family: 'Marcellus', weight: '400', desc: 'Light, flared, easy to read.' }
  ];
  function font() { var s = rd(KEYF); return find(FONTS, s) ? s : ''; }
  function fontCss(hf) {
    var f = FONTS.filter(function (x) { return x.id; }).map(function (x) { return '@font-face{font-family:"' + x.family + '";src:url("/web/fonts/' + x.file + '") format("truetype");font-weight:' + x.weight + ';font-display:swap}'; }).join('');
    var p = find(FONTS, hf);
    return f + (p && p.id ? ':root{--st-hf:"' + p.family + '"}html[data-hfont] :is(h1,h2,h3){font-family:var(--st-hf),serif!important}' : '');
  }
  function setFont(id) {
    if (!find(FONTS, id)) return font();
    try { if (id) localStorage.setItem(KEYF, id); else localStorage.removeItem(KEYF); } catch (e) { }
    apply(); return font();
  }
  function find(a, id) { for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function rd(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  // an old saved look {layout, theme} -> the three picks. theme there was the palette; the style is the layout's own.
  function fromOld(o) {
    var lay = (o && find(L.layouts, o.layout)) || find(L.layouts, 'fianchetto');
    return { layout: lay.id, theme: LAYOUT_STYLE[lay.id] || 'plain', colours: (o && find(L.themes, o.theme) && o.theme) || lay.defaultTheme };
  }
  function get() {
    var p = fromOld(L.preview ? { layout: L.layout } : L.saved()), s = L.preview ? null : rd(KEYS);
    if (s && find(STYLES, s)) p.theme = s;
    return p;
  }
  function apply() {
    var p = get(), st = find(STYLES, p.theme) || STYLES[0], el = document.getElementById('look-style');
    if (!el) { el = document.createElement('style'); el.id = 'look-style'; document.head.appendChild(el); }
    var hf = font(); el.textContent = 'html:root{' + Object.keys(st.v).map(function (k) { return '--st-' + k + ':' + st.v[k]; }).join(';') + '}' + fontCss(hf);
    h.dataset.style = st.id; if (!L.preview && find(STYLES, rd(KEYS))) h.dataset.stylepick = '1'; else delete h.dataset.stylepick;   // a style the user picked (not the layout's own): the six older layouts then follow it (ui2.css)
    if (hf) h.dataset.hfont = hf; else delete h.dataset.hfont;
    if (!L.preview && L.layout === p.layout && h.dataset.theme !== p.colours) L.applyTheme(p.colours);
    return p;
  }
  function set(n, o) {
    var p = get(); n = n || {};
    if (n.theme && !n.layout) { var sl = find(STYLES, n.theme); if (sl && sl.layout && !(o && o.keepLayout)) n.layout = sl.layout; }   // a style can name its own layout
    if (n.layout && find(L.layouts, n.layout)) { if (n.layout !== p.layout && !n.theme) { try { localStorage.removeItem(KEYS); } catch (e) { } p.theme = LAYOUT_STYLE[n.layout] || 'plain'; } p.layout = n.layout; }   // a new layout drops the saved style: it shows its own
    if (n.colours && find(L.themes, n.colours)) p.colours = n.colours;
    if (n.theme && find(STYLES, n.theme)) { try { localStorage.setItem(KEYS, n.theme); } catch (e) { } p.theme = n.theme; }
    L.save({ layout: p.layout, theme: p.colours });
    apply();
    if (p.layout !== L.layout && !(o && o.noReload)) location.reload();   // the layout files load at start-up
    return p;
  }
  function list(kind) {
    var a = kind === 'layout' ? L.layoutsVisible() : kind === 'colours' ? L.themesVisible() : STYLES;
    return a.map(function (x) { return { id: x.id, name: x.name, desc: x.desc || '' }; });
  }
  // the folded compare view: the same headings in each font; a pick sets the heading font at once. Looks.js mounts it into the Settings Look tab.
  function fontPanel(host) {
    var d = document.createElement('details'); d.className = 'lpfont'; d.style.cssText = 'margin-top:14px';
    function draw() {
      var cur = font();
      d.innerHTML = '<summary style="cursor:pointer;min-height:44px;display:flex;align-items:center"><b>Heading font</b>&nbsp;(compare)</summary>' +
        FONTS.map(function (x) {
          var on = x.id === cur, ff = x.id ? 'font-family:"' + x.family + '",serif;' : '';
          return '<button type="button" data-f="' + x.id + '" aria-pressed="' + on + '" style="display:block;width:100%;text-align:left;min-height:44px;margin:6px 0;padding:8px 12px;border-radius:8px;font:inherit;color:inherit;background:transparent;border:' + (on ? '2px solid currentColor' : '1px solid color-mix(in srgb,currentColor 35%,transparent)') + '">' +
            '<span style="display:block;font-size:20px;' + ff + 'font-weight:' + (x.weight === '700' ? 700 : 600) + '">Play  Learn  Analysis  Library</span>' +
            '<span style="font-size:13px;opacity:.8">' + x.name + ' - ' + x.desc + (on ? ' - Selected' : '') + '</span></button>';
        }).join('') + '<div style="font-size:12px;opacity:.7;margin-top:4px">Fonts: SIL Open Font Licence 1.1.</div>';
      d.open = true;
    }
    d.onclick = function (e) { var b = e.target.closest && e.target.closest('[data-f]'); if (b) { setFont(b.dataset.f); draw(); } };
    d.innerHTML = '<summary style="cursor:pointer;min-height:44px;display:flex;align-items:center"><b>Heading font</b>&nbsp;(compare)</summary>';
    d.addEventListener('toggle', function () { if (d.open && !d.querySelector('[data-f]')) draw(); });
    host.appendChild(d); return d;
  }
  window.LooksPick = { font: font, fonts: FONTS, setFont: setFont, fontPanel: fontPanel, get: get, set: set, list: list, apply: apply, fromOld: fromOld, styles: STYLES };
  apply();
})();
