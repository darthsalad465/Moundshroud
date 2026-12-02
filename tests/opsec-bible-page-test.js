// OPSEC Bible page side (web/js/opsec-bible.js and its hooks): the Library card, posts opening in the reader and web links in
// the Browser tab, the "download updates by themselves" toggle saved as opsecb_auto and sent to the server, the credit
// line, the Settings row and the script tag.
const fs = require('fs'), path = require('path');

module.exports = async ok => {
  const rd = f => { try { return fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); } catch (e) { return ''; } };
  const lib = rd('web/js/library.js'), pg = rd('web/js/opsec-bible.js'), html = rd('web/index.html'), set = rd('web/js/settings.js');
  ok('opsec page: Library has the card', /id="lyop"|\['lyop', /.test(lib) && /A\.opsecBible\.open\(\)|openShelf\('opsecBible'\)/.test(lib) && /A\.opsecBible && A\.opsecBible\.close\(\)|'opsecBible'[^\n]*\?\.close\?\.\(\)/.test(lib));
  ok('opsec page: posts open in the reader, web links in the real page reader', /data-op/.test(pg) && /data-ext/.test(pg) && /A\.net\.open\(\{ url: a\.dataset\.ext/.test(pg) && !/A\.lib\.openUrl\(/.test(pg) && /data-copy/.test(pg));
  ok('opsec page: a video plays in the reader, other files are never opened as pages', /createElement\('video'\)/.test(pg) && !/location\.origin/.test(pg));
  ok('opsec page: with no source at all it says what is needed instead of offering the download', /st\.sources/.test(pg) && /needs Tor Browser/.test(pg));
  ok('opsec page: the toggle is saved as opsecb_auto and sent to the server', /'opsecb_auto'/.test(pg) && /\/api\/opsec-bible\/settings/.test(pg) && /opsecauto: v => /.test(set) && /tog\('opsecauto', bool\('opsecb_auto', false\)\)/.test(set));
  ok('opsec page: credit line shown', pg.includes('The OPSEC Bible, public domain (CC0), by the Nowhere community'));
  ok('opsec page: loaded by index.html', /<script defer src="\/web\/js\/opsec-bible\.js"><\/script>/.test(html));
  ok('opsec page: offers the download with its size, and tells about updates', /Download the OPSEC Bible \(about 240 MB\)/.test(pg) && /Update available/.test(pg) && /The OPSEC Bible was updated/.test(pg) && /'opsecb_seen'/.test(pg));
  ok('opsec page: inserts only the server-rendered post, never raw post text', !/innerHTML\s*=\s*[^;]*\.body\b/.test(pg) && /post\.html|r\.html/.test(pg));
};
