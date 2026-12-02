// Sheet music shelf (web/data/sheetmusic) and the Great Books reading pages (lib/greatbooks.js).
// Checks that every score in catalog.json points at a whole gzipped MIDI file inside its composer's pack, and that the
// book pages drop the Project Gutenberg sign-off and give long books a contents list.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
module.exports = async ok => {
  const DIR = path.join(__dirname, '..', 'web', 'data', 'sheetmusic');
  let cat = null; try { cat = JSON.parse(fs.readFileSync(path.join(DIR, 'catalog.json'), 'utf8')); } catch (e) { }
  ok('sheet music: catalog.json reads as version 2', !!cat && cat.v === 2 && Array.isArray(cat.pieces), cat ? 'v=' + cat.v : 'missing');
  if (!cat) return;
  ok('sheet music: thousands of scores by hundreds of composers', cat.pieces.length > 5000 && cat.composers.length > 200, cat.pieces.length + ' scores, ' + cat.composers.length + ' composers');
  const ids = new Set(cat.composers.map(c => c.id));
  ok('sheet music: every score has a listed composer', cat.pieces.every(p => ids.has(p[0])));
  const by = {}; cat.pieces.forEach(p => by[p[0]] = (by[p[0]] || 0) + 1);
  ok('sheet music: the great composers are well stocked', ['BachJS', 'MozartWA', 'BeethovenLv', 'ChopinFF', 'HandelGF', 'SchubertF'].every(id => by[id] >= 100), ['BachJS', 'MozartWA', 'BeethovenLv', 'ChopinFF', 'LisztF'].map(id => id + ' ' + by[id]).join(', '));
  /* every file sits inside its pack and starts with the gzip magic number; a spread of them unzip to real MIDI */
  const packs = {}, bad = []; let checked = 0, midi = 0;
  cat.pieces.forEach((p, i) => {
    const buf = packs[p[0]] || (packs[p[0]] = (() => { try { return fs.readFileSync(path.join(DIR, 'packs', p[0] + '.bin')); } catch (e) { return null; } })());
    for (const f of p[8]) {
      checked++;
      if (!buf || f[0] + f[1] > buf.length || buf[f[0]] !== 0x1f || buf[f[0] + 1] !== 0x8b) { bad.push(p[1]); continue; }
      if (i % 25 === 0) { try { if (zlib.gunzipSync(buf.subarray(f[0], f[0] + f[1])).toString('latin1', 0, 4) === 'MThd') midi++; else bad.push(p[1] + ' (not MIDI)'); } catch (e) { bad.push(p[1] + ' (' + e.message + ')'); } }
    }
  });
  ok('sheet music: every file is a whole gzip member inside its pack', !bad.length, checked + ' files, ' + midi + ' unzipped to MIDI' + (bad.length ? ', bad: ' + bad.slice(0, 3).join('; ') : ''));
  /* the sampled instruments (web/js/midi-synth.js): files present, named staves moved off the piano, the level estimate */
  const R = p => path.join(__dirname, '..', p), exists = p => { try { return fs.statSync(R(p)).size; } catch (e) { return 0; } };
  const sf = (() => { try { return fs.readFileSync(R('web/data/soundfont/GeneralUser-GS.sf2')).subarray(0, 12); } catch (e) { return Buffer.alloc(0); } })();
  ok('instruments: FluidSynth, js-synthesizer and the GeneralUser GS SoundFont are bundled with their licences',
    exists('web/vendor/fluidsynth/libfluidsynth-2.4.6.js') > 400000 && exists('web/vendor/fluidsynth/js-synthesizer.worklet.min.js') && exists('web/vendor/fluidsynth/js-synthesizer.min.js') &&
    exists('web/vendor/fluidsynth/LICENSE.fluidsynth.txt') && exists('web/data/soundfont/GeneralUser-GS-LICENSE.txt') && sf.toString('latin1', 0, 4) === 'RIFF' && sf.toString('latin1', 8, 12) === 'sfbk');
  const html = fs.readFileSync(R('web/index.html'), 'utf8');
  ok('instruments: midi-synth.js loads before the Composer', html.indexOf('/web/js/midi-synth.js') > 0 && html.indexOf('/web/js/midi-synth.js') < html.indexOf('/web/js/composer.js'));
  const vm = require('vm'), box = { A: {}, ls: { get: (k, d) => d, set() { } }, window: {}, performance, console };
  vm.runInNewContext(fs.readFileSync(R('web/js/midi-synth.js'), 'utf8'), box);
  const S = box.A.midiSynth;
  /* two staves on the default piano: "Violino I" with no program change, "Violoncello" with program 0 */
  const vlq = n => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
  const trk = (name, ev) => { const nm = [...Buffer.from(name)], d = [0, 0xff, 3, nm.length, ...nm, ...ev, 0, 0xff, 0x2f, 0]; return [...Buffer.from('MTrk'), (d.length >>> 24) & 255, (d.length >>> 16) & 255, (d.length >>> 8) & 255, d.length & 255, ...d]; };
  const notes = ch => [0, 0x90 | ch, 60, 64, ...vlq(480), 0x80 | ch, 60, 0, 0, 0x90 | ch, 64, 64, ...vlq(480), 0x80 | ch, 64, 0];
  const mid = new Uint8Array([...Buffer.from('MThd'), 0, 0, 0, 6, 0, 1, 0, 2, 1, 224, ...trk('Violino I', [0, 0xb0, 7, 100, ...notes(0)]), ...trk('Violoncello', [0, 0xc1, 0, 0, 0xb1, 7, 100, ...notes(1)])]);
  let fixed = null; try { fixed = S.retarget(mid.buffer); } catch (e) { }
  const progs = []; if (fixed) { const d = new Uint8Array(fixed.buf); for (let i = 0; i < d.length - 1; i++) if ((d[i] & 0xf0) === 0xc0 && d[i - 1] === 0 && d[i + 1] < 128 && (d[i] & 15) < 2) progs.push([d[i] & 15, d[i + 1]]); }
  ok('instruments: staves named Violino and Violoncello play as violin and cello', !!fixed && fixed.changed.length === 2 && progs.some(p => p[0] === 0 && p[1] === 40) && progs.some(p => p[0] === 1 && p[1] === 42), JSON.stringify(fixed && fixed.changed) + ' ' + JSON.stringify(progs));
  ok('instruments: a piano staff stays a piano and "Alto" beside violins is a viola', S.programOfName('Piano (right hand)') === -1 && S.programOfName('Alto', true) === 41 && S.programOfName('Alto') === 52 && S.programOfName('Basso continuo') === 42);
  const lv = S.loudness(mid.buffer);
  ok('instruments: the level estimate reads velocity and channel volume', !!lv && lv.notes === 4 && Math.abs(lv.p75 - (40 * Math.log10(64 / 127) + 40 * Math.log10(100 / 127))) < .05, lv && lv.p75.toFixed(2));
  /* the Great Books pages */
  const gb = require('../lib/greatbooks.js'), list = gb.catalogue();
  ok('great books: the shelf lists its books', list.length >= 40, list.length + ' books');
  const pages = list.map(b => [b, String(gb.page(b.id) || '')]);
  ok('great books: no page ends with the Project Gutenberg sign-off', pages.every(([, h]) => !/end of (the |this )?project gutenberg/i.test(h.slice(-4000))), pages.filter(([, h]) => /end of (the |this )?project gutenberg/i.test(h.slice(-4000))).map(([b]) => b.id).join(', '));
  const long = pages.filter(([b]) => b.words > 150000);
  ok('great books: long books open with a contents list', long.length > 0 && long.filter(([, h]) => h.includes('class="toc"')).length >= long.length * .7, long.filter(([, h]) => h.includes('class="toc"')).length + ' of ' + long.length + ' long books');
};
