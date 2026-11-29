// Focus mode's chooser (web/js/focus-pick.js): which element is "the page" when focus mode hides everything else.
// A marked element (data-focus) wins; otherwise the largest visible scrolling area covering at least 35% of the screen;
// otherwise null, and focus mode uses the page itself. A page with its own full screen on blocks focus mode.
const path = require('path');

module.exports = async ok => {
  const P = require(path.join(__dirname, '..', 'web', 'js', 'focus-pick.js'));
  ok('focus pick: a marked element wins over a bigger scrolling one', P.choose([{ mark: '', visible: true, area: 9e5, scrolls: true }, { mark: 'read', visible: true, area: 2e5, scrolls: false }], 1000, 1000).i === 1);
  ok('focus pick: of two marked, the larger visible one wins', P.choose([{ mark: 'full', visible: true, area: 1e5 }, { mark: 'read', visible: true, area: 3e5 }, { mark: 'full', visible: false, area: 9e5 }], 1000, 1000).i === 1);
  ok('focus pick: a marked element keeps its layout', P.choose([{ mark: 'read', visible: true, area: 2e5 }], 1000, 1000).layout === 'read');
  ok('focus pick: without marks, the largest scrolling area over 35% wins', (r => r && r.i === 2 && r.layout === 'auto')(P.choose([{ mark: '', visible: true, area: 5e5, scrolls: false }, { mark: '', visible: true, area: 3e5, scrolls: true }, { mark: '', visible: true, area: 4e5, scrolls: true }], 1000, 1000)));
  ok('focus pick: a scrolling area under 35% is not the page', P.choose([{ mark: '', visible: true, area: 3.4e5, scrolls: true }], 1000, 1000) === null);
  ok('focus pick: an empty page gives the page root', P.choose([], 1000, 1000) === null);
  ok('focus pick: a page with its own full screen on blocks focus mode', P.blocked(['os', 'pfocus']) && P.blocked(['term-fs-on']) && !P.blocked(['os']));
};
