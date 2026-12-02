// Build the Sheet music shelf from two free sources:
//   1. The Mutopia Project: every piece it publishes (about 2,100 engraved editions, public domain or Creative Commons).
//   2. PDMX (Long et al. 2025, zenodo.org/records/15571083): 254,000 public-domain MuseScore scores, of which the
//      classical composers' works are kept (one best-rated copy of each title).
// Each piece keeps its licence and its source address. MIDI is small: a whole sonata is a few KB.
// The raw downloads stay in the cache folder. The app gets catalog.json plus one pack per composer (packs/<id>.bin):
// every MIDI file gzipped and laid end to end, read by the app with an HTTP byte range and unzipped in the page.
//
//   node scripts/build-sheetmusic.js mutopia [--cache=DIR]      scrape the full Mutopia listing and fetch every MIDI file
//   node scripts/build-sheetmusic.js pdmx --pdmx=DIR            pick the classical works out of PDMX.csv + mid/ in DIR
//   node scripts/build-sheetmusic.js catalog                    merge both into web/data/sheetmusic/catalog.json
//   node scripts/build-sheetmusic.js all --pdmx=DIR             all three, in order
const https = require('https'), fs = require('fs'), path = require('path'), zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'web', 'data', 'sheetmusic');
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : ''; };
const STAGE = process.argv[2] || 'catalog';
const CACHE = arg('cache') || path.join(require('os').tmpdir(), 'moundshroud-sheetmusic');
const PDMX = arg('pdmx');
const FORCE = process.argv.includes('--force');

/* ------------------------------------------------------------------ the composers
   id (Mutopia's id where it has one), full name, dates, and the spellings that identify them in PDMX metadata.
   Order is the order of the shelf's composer list within each era. */
const C = [];
const add = (era, id, name, dates, re) => C.push({ era, id, name, dates, re: re ? new RegExp(re, 'i') : null });
add('Medieval and Renaissance', 'HildegardVB', 'Hildegard von Bingen', '1098-1179', '\\bhildegard');
add('Medieval and Renaissance', 'MachautG', 'Guillaume de Machaut', '1300-1377', '\\bmachaut');
add('Medieval and Renaissance', 'DufayG', 'Guillaume Du Fay', '1397-1474', '\\bdu ?fay\\b');
add('Medieval and Renaissance', 'JosquinDP', 'Josquin des Prez', '1450-1521', '\\bjosquin');
add('Medieval and Renaissance', 'TallisT', 'Thomas Tallis', '1505-1585', '\\btallis\\b');
add('Medieval and Renaissance', 'PalestrinaGP', 'Giovanni Pierluigi da Palestrina', '1525-1594', '\\bpalestrina');
add('Medieval and Renaissance', 'LassusO', 'Orlande de Lassus', '1532-1594', '\\b(lassus|lasso)\\b');
add('Medieval and Renaissance', 'ByrdW', 'William Byrd', '1540-1623', '\\bbyrd\\b');
add('Medieval and Renaissance', 'VictoriaTL', 'Tomás Luis de Victoria', '1548-1611', '\\bvictoria,? (tom|t\\.)|tom[aá]s luis de victoria');
add('Medieval and Renaissance', 'DowlandJ', 'John Dowland', '1563-1626', '\\bdowland\\b');
add('Medieval and Renaissance', 'GesualdoC', 'Carlo Gesualdo', '1566-1613', '\\bgesualdo\\b');
add('Medieval and Renaissance', 'MonteverdiC', 'Claudio Monteverdi', '1567-1643', '\\bmonteverdi\\b');
add('Medieval and Renaissance', 'MilanL', 'Luis de Milán', '1500-1561', '\\bluis de mil[aá]n\\b');
add('Medieval and Renaissance', 'ArbeauT', 'Thoinot Arbeau', '1520-1595', '\\barbeau\\b');
add('Medieval and Renaissance', 'GibbonsO', 'Orlando Gibbons', '1583-1625', '\\borlando gibbons\\b');
add('Medieval and Renaissance', 'MorleyT', 'Thomas Morley', '1557-1602', '\\bthomas morley\\b');
add('Medieval and Renaissance', 'SweelinckJP', 'Jan Pieterszoon Sweelinck', '1562-1621', '\\bsweelinck\\b');
add('Medieval and Renaissance', 'PraetoriusM', 'Michael Praetorius', '1571-1621', '\\bpraetorius\\b');
add('Baroque', 'BachJS', 'Johann Sebastian Bach', '1685-1750', '(^|[^a-z])(j\\.? ?s\\.? ?|johann sebastian |js |j\\. s\\. )bach\\b|^bach$|^bach[ ,(]|\\bbwv\\b');
add('Baroque', 'HandelGF', 'George Frideric Handel', '1685-1759', '\\bh(a|ä|ae)ndel\\b');
add('Baroque', 'VivaldiA', 'Antonio Vivaldi', '1678-1741', '\\bvivaldi\\b');
add('Baroque', 'TelemannGP', 'Georg Philipp Telemann', '1681-1767', '\\btelemann\\b');
add('Baroque', 'ScarlattiD', 'Domenico Scarlatti', '1685-1757', '\\bd(omenico|\\.)? ?scarlatti\\b|^scarlatti\\b');
add('Baroque', 'PurcellH', 'Henry Purcell', '1659-1695', '\\bpurcell\\b');
add('Baroque', 'PachelbelJ', 'Johann Pachelbel', '1653-1706', '\\bpachelbel\\b');
add('Baroque', 'CorelliA', 'Arcangelo Corelli', '1653-1713', '\\bcorelli\\b');
add('Baroque', 'BuxtehudeD', 'Dietrich Buxtehude', '1637-1707', '\\bbuxtehude\\b');
add('Baroque', 'CouperinF', 'François Couperin', '1668-1733', '\\bcouperin\\b');
add('Baroque', 'RameauJP', 'Jean-Philippe Rameau', '1683-1764', '\\brameau\\b');
add('Baroque', 'LullyJB', 'Jean-Baptiste Lully', '1632-1687', '\\blully\\b');
add('Baroque', 'CharpentierMA', 'Marc-Antoine Charpentier', '1643-1704', '\\bmarc[- ]antoine charpentier\\b');
add('Baroque', 'AlbinoniT', 'Tomaso Albinoni', '1671-1751', '\\balbinoni\\b');
add('Baroque', 'PergolesiGB', 'Giovanni Battista Pergolesi', '1710-1736', '\\bpergolesi\\b');
add('Baroque', 'SanzG', 'Gaspar Sanz', '1640-1710', '\\bgaspar sanz\\b');
add('Baroque', 'WeissSL', 'Sylvius Leopold Weiss', '1687-1750', '\\bsylvius leopold weiss\\b|\\bs\\. ?l\\. weiss\\b');
add('Baroque', 'BachCPE', 'Carl Philipp Emanuel Bach', '1714-1788', '\\bc\\.? ?p\\.? ?e\\.? bach\\b|carl philipp emanuel bach');
add('Classical', 'MozartWA', 'Wolfgang Amadeus Mozart', '1756-1791', '\\bmozart\\b');
add('Classical', 'BeethovenLv', 'Ludwig van Beethoven', '1770-1827', '\\bbeethoven\\b');
add('Classical', 'HaydnFJ', 'Joseph Haydn', '1732-1809', '\\b(f\\.? ?j\\.? |franz joseph |joseph |j\\. )?haydn\\b');
add('Classical', 'GluckCW', 'Christoph Willibald Gluck', '1714-1787', '\\bgluck\\b');
add('Classical', 'ClementiM', 'Muzio Clementi', '1752-1832', '\\bclementi\\b');
add('Classical', 'BoccheriniL', 'Luigi Boccherini', '1743-1805', '\\bboccherini\\b');
add('Classical', 'SalieriA', 'Antonio Salieri', '1750-1825', '\\bsalieri\\b');
add('Classical', 'DiabelliA', 'Anton Diabelli', '1781-1858', '\\bdiabelli\\b');
add('Classical', 'KuhlauF', 'Friedrich Kuhlau', '1786-1832', '\\bkuhlau\\b');
add('Classical', 'HummelJN', 'Johann Nepomuk Hummel', '1778-1837', '\\bhummel\\b');
add('Classical', 'SorF', 'Fernando Sor', '1778-1839', '\\bfernando sor\\b|^sor\\b');
add('Classical', 'GiulianiM', 'Mauro Giuliani', '1781-1829', '\\bgiuliani\\b');
add('Classical', 'CarulliF', 'Ferdinando Carulli', '1770-1841', '\\bcarulli\\b');
add('Classical', 'AguadoD', 'Dionisio Aguado', '1784-1849', '\\baguado\\b');
add('Romantic', 'ChopinFF', 'Frédéric Chopin', '1810-1849', '\\bchopin\\b');
add('Romantic', 'LisztF', 'Franz Liszt', '1811-1886', '\\bliszt\\b');
add('Romantic', 'SchubertF', 'Franz Schubert', '1797-1828', '\\bschubert\\b');
add('Romantic', 'SchumannR', 'Robert Schumann', '1810-1856', '\\br(obert|\\.)? ?schumann\\b|^schumann\\b');
add('Romantic', 'SchumannC', 'Clara Schumann', '1819-1896', '\\bclara (wieck[- ])?schumann\\b');
add('Romantic', 'MendelssohnF', 'Felix Mendelssohn', '1809-1847', '\\b(felix )?mendelssohn\\b(?!.*fanny)');
add('Romantic', 'HenselF', 'Fanny Mendelssohn Hensel', '1805-1847', '\\bfanny (mendelssohn|hensel)|\\bhensel\\b');
add('Romantic', 'BrahmsJ', 'Johannes Brahms', '1833-1897', '\\bbrahms\\b');
add('Romantic', 'TchaikovskyPI', 'Pyotr Ilyich Tchaikovsky', '1840-1893', '\\b(tchaikovsky|tschaikowsky|tchaikowsky|chaikovsky|tschaikovsky)\\b');
add('Romantic', 'DvorakA', 'Antonín Dvořák', '1841-1904', '\\bdvo(r|ř)(a|á)k\\b');
add('Romantic', 'GriegE', 'Edvard Grieg', '1843-1907', '\\bgrieg\\b');
add('Romantic', 'WagnerR', 'Richard Wagner', '1813-1883', '\\b(richard |r\\. )wagner\\b|^wagner\\b');
add('Romantic', 'VerdiG', 'Giuseppe Verdi', '1813-1901', '\\bverdi\\b');
add('Romantic', 'RossiniG', 'Gioachino Rossini', '1792-1868', '\\brossini\\b');
add('Romantic', 'BelliniV', 'Vincenzo Bellini', '1801-1835', '\\bvincenzo bellini\\b|^bellini\\b');
add('Romantic', 'DonizettiG', 'Gaetano Donizetti', '1797-1848', '\\bdonizetti\\b');
add('Romantic', 'PucciniG', 'Giacomo Puccini', '1858-1924', '\\bpuccini\\b');
add('Romantic', 'BizetG', 'Georges Bizet', '1838-1875', '\\bbizet\\b');
add('Romantic', 'GounodC', 'Charles Gounod', '1818-1893', '\\bgounod\\b');
add('Romantic', 'OffenbachJ', 'Jacques Offenbach', '1819-1880', '\\boffenbach\\b');
add('Romantic', 'BerliozH', 'Hector Berlioz', '1803-1869', '\\bberlioz\\b');
add('Romantic', 'SaintSaensC', 'Camille Saint-Saëns', '1835-1921', '\\bsaint[- ]?sa(e|ë)ns\\b');
add('Romantic', 'FranckC', 'César Franck', '1822-1890', '\\bc(e|é)sar franck\\b');
add('Romantic', 'FaureG', 'Gabriel Fauré', '1845-1924', '\\bfaur(e|é)\\b');
add('Romantic', 'MassenetJ', 'Jules Massenet', '1842-1912', '\\bmassenet\\b');
add('Romantic', 'DelibesL', 'Léo Delibes', '1836-1891', '\\bdelibes\\b');
add('Romantic', 'WidorC', 'Charles-Marie Widor', '1844-1937', '\\bwidor\\b');
add('Romantic', 'WeberCM', 'Carl Maria von Weber', '1786-1826', '\\bcarl maria von weber\\b|\\bc\\. ?m\\. (von )?weber\\b');
add('Romantic', 'PaganiniN', 'Niccolò Paganini', '1782-1840', '\\bpaganini\\b');
add('Romantic', 'FieldJ', 'John Field', '1782-1837', '\\bjohn field\\b');
add('Romantic', 'CzernyC', 'Carl Czerny', '1791-1857', '\\bczerny\\b');
add('Romantic', 'BurgmullerF', 'Friedrich Burgmüller', '1806-1874', '\\bburgm(u|ü|ue)ller\\b');
add('Romantic', 'HellerS', 'Stephen Heller', '1813-1888', '\\bstephen heller\\b');
add('Romantic', 'AlkanCV', 'Charles-Valentin Alkan', '1813-1888', '\\balkan\\b');
add('Romantic', 'BrucknerA', 'Anton Bruckner', '1824-1896', '\\bbruckner\\b');
add('Romantic', 'StraussJ2', 'Johann Strauss II', '1825-1899', '\\bjohann strauss\\b|\\bj\\. strauss\\b');
add('Romantic', 'MahlerG', 'Gustav Mahler', '1860-1911', '\\bmahler\\b');
add('Romantic', 'WolfH', 'Hugo Wolf', '1860-1903', '\\bhugo wolf\\b');
add('Romantic', 'MussorgskyM', 'Modest Mussorgsky', '1839-1881', '\\bmus(s)?org(s)?ky\\b|moussorgsky');
add('Romantic', 'BorodinA', 'Alexander Borodin', '1833-1887', '\\bborodin\\b');
add('Romantic', 'RimskyKorsakovN', 'Nikolai Rimsky-Korsakov', '1844-1908', '\\brimsky[- ]?korsakov\\b');
add('Romantic', 'GlinkaM', 'Mikhail Glinka', '1804-1857', '\\bglinka\\b');
add('Romantic', 'SmetanaB', 'Bedřich Smetana', '1824-1884', '\\bsmetana\\b');
add('Romantic', 'ElgarE', 'Edward Elgar', '1857-1934', '\\belgar\\b');
add('Romantic', 'SullivanA', 'Arthur Sullivan', '1842-1900', '\\barthur sullivan\\b|gilbert (and|&) sullivan');
add('Romantic', 'TarregaF', 'Francisco Tárrega', '1852-1909', '\\bt(a|á)rrega\\b');
add('Romantic', 'AlbenizIMF', 'Isaac Albéniz', '1860-1909', '\\balb(e|é)niz\\b');
add('Romantic', 'GranadosE', 'Enrique Granados', '1867-1916', '\\bgranados\\b');
add('Romantic', 'CarcassiM', 'Matteo Carcassi', '1792-1853', '\\bcarcassi\\b');
add('Romantic', 'FosterSC', 'Stephen Foster', '1826-1864', '\\bstephen (c\\. )?foster\\b');
add('Romantic', 'SousaJP', 'John Philip Sousa', '1854-1932', '\\bsousa\\b');
add('Romantic', 'GottschalkLM', 'Louis Moreau Gottschalk', '1829-1869', '\\bgottschalk\\b');
add('Modern', 'DebussyC', 'Claude Debussy', '1862-1918', '\\bdebussy\\b');
add('Modern', 'SatieE', 'Erik Satie', '1866-1925', '\\bsatie\\b');
add('Modern', 'RavelM', 'Maurice Ravel', '1875-1937', '\\bravel\\b');
add('Modern', 'RachmaninoffS', 'Sergei Rachmaninoff', '1873-1943', '\\brach?maninoff\\b|\\brachmaninov\\b');
add('Modern', 'ScriabinA', 'Alexander Scriabin', '1872-1915', '\\bs(c|k)riabin\\b');
add('Modern', 'SibeliusJ', 'Jean Sibelius', '1865-1957', '\\bjean sibelius\\b|^sibelius\\b');
add('Modern', 'JanacekL', 'Leoš Janáček', '1854-1928', '\\bjan(a|á)(c|č)ek\\b');
add('Modern', 'HolstGT', 'Gustav Holst', '1874-1934', '\\bholst\\b');
add('Modern', 'VaughanWilliamsR', 'Ralph Vaughan Williams', '1872-1958', '\\bvaughan williams\\b');
add('Modern', 'JoplinS', 'Scott Joplin', '1868-1917', '\\bjoplin\\b');
add('Modern', 'MacDowellE', 'Edward MacDowell', '1860-1908', '\\bmacdowell\\b');
add('Modern', 'RegerM', 'Max Reger', '1873-1916', '\\breger\\b');
add('Modern', 'BartokB', 'Béla Bartók', '1881-1945', '\\bbart(o|ó)k\\b');
add('Modern', 'GershwinG', 'George Gershwin', '1898-1937', '\\bgershwin\\b');
add('Modern', 'NielsenC', 'Carl Nielsen', '1865-1931', '\\bcarl nielsen\\b');
add('Modern', 'ButterworthG', 'George Butterworth', '1885-1916', '\\bbutterworth\\b');
add('Modern', 'GrainerP', 'Percy Grainger', '1882-1961', '\\bgrainger\\b');
const BYID = new Map(C.map(c => [c.id, c]));
/* the composer's own name inside an upload's title ("Für Elise - Beethoven") is not part of the piece's name */
C.forEach(c => { const w = c.name.normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[\s-]+/).filter(x => x.length > 2 && !/^(von|van|der|des|del|las|los)$/i.test(x)); c.strip = new RegExp('\\b(' + w.join('|') + ')\\b', 'gi'); });
/* the instruments in a PDMX score, from its General MIDI programs ("0-40-42") */
const GM = [[0, 7, 'Piano'], [8, 15, 'Bells'], [16, 20, 'Organ'], [21, 23, 'Accordion'], [24, 31, 'Guitar'], [32, 39, 'Bass'], [40, 40, 'Violin'], [41, 41, 'Viola'], [42, 42, 'Cello'], [43, 43, 'Double bass'], [44, 45, 'Strings'], [46, 46, 'Harp'], [47, 47, 'Timpani'], [48, 51, 'Strings'], [52, 54, 'Choir'], [55, 55, 'Orchestra'], [56, 56, 'Trumpet'], [57, 57, 'Trombone'], [58, 58, 'Tuba'], [59, 59, 'Trumpet'], [60, 60, 'Horn'], [61, 63, 'Brass'], [64, 67, 'Saxophone'], [68, 68, 'Oboe'], [69, 69, 'English horn'], [70, 70, 'Bassoon'], [71, 71, 'Clarinet'], [72, 72, 'Piccolo'], [73, 73, 'Flute'], [74, 79, 'Recorder'], [80, 127, 'Synth']];
function instOf(tracks) {
  const names = []; String(tracks || '').split('-').map(Number).filter(n => !isNaN(n)).forEach(n => { const g = GM.find(x => n >= x[0] && n <= x[1]); const nm = g ? g[2] : 'Piano'; if (!names.includes(nm)) names.push(nm); });
  if (!names.length) return '';
  if (names.length === 1 && names[0] === 'Piano') return 'Piano';
  return names.length > 5 ? 'Orchestra (' + names.slice(0, 4).join(', ') + '...)' : names.join(', ');
}

/* ------------------------------------------------------------------ helpers */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = (u, ms = 90000) => new Promise(r => {
  const req = https.get(u, { headers: { 'User-Agent': 'Moundshroud sheet-music build (offline app; one request at a time)' }, timeout: ms }, res => {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); return r(get(new URL(res.headers.location, u).href, ms)); }
    const b = []; res.on('data', d => b.push(d)); res.on('end', () => r({ status: res.statusCode, body: Buffer.concat(b) }));
  });
  req.on('error', e => r({ status: 'ERR ' + e.code, body: Buffer.alloc(0) }));
  req.on('timeout', () => req.destroy(new Error('timeout')));
});
const unesc = s => String(s).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
  .replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
const isMidi = b => b && b.length > 22 && b.toString('latin1', 0, 4) === 'MThd';
/* the stored zip entries Mutopia uses (deflate or stored), read from the central directory */
function unzip(buf) {
  const out = []; let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) return out;
  let p = buf.readUInt32LE(e + 16); const n = buf.readUInt16LE(e + 10);
  for (let k = 0; k < n && buf.readUInt32LE(p) === 0x02014b50; k++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nl).toString('utf8'); p += 46 + nl + xl + cl;
    const start = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28), raw = buf.slice(start, start + csize);
    try { out.push({ name, data: method === 0 ? raw : zlib.inflateRawSync(raw) }); } catch (er) { }
  }
  return out;
}
const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const tidy = s => String(s || '').replace(/\s+/g, ' ').replace(/^[\s"'“”]+|[\s"'“”]+$/g, '').trim();

/* ------------------------------------------------------------------ stage 1: Mutopia */
function parseListing(html) {
  const out = [];
  for (const c of String(html).split('class="table-bordered result-table"').slice(1)) {
    const td = [...c.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
    const ftp = (c.match(/href="https:\/\/www\.mutopiaproject\.org\/ftp\/([^"]+)\/"/) || [])[1] || '';
    const id = (c.match(/piece-info\.cgi\?id=(\d+)/) || [])[1];
    if (!id || !ftp) continue;
    out.push({
      id: +id, comp: ftp.split('/')[0], ftp, t: unesc(td[0]), by: unesc(td[1]).replace(/^by\s+/, ''), op: unesc(td[2]),
      inst: unesc(td[4]).replace(/^for\s+/i, ''), y: unesc(td[5]), st: unesc(td[6]), src: unesc(td[8]), lic: unesc(td[9]),
      mid: (c.match(/href="([^"]+\.mid)"/) || [])[1] || '', zip: (c.match(/href="([^"]+-mids\.zip)"/) || [])[1] || ''
    });
  }
  return out;
}
async function mutopia() {
  fs.mkdirSync(CACHE, { recursive: true });
  const listFile = path.join(CACHE, 'mutopia-listing.json');
  let all = [];
  if (fs.existsSync(listFile) && !FORCE) all = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  else {
    for (let at = 0; ; at += 10) {
      let r; for (let k = 0; k < 4; k++) { r = await get('https://www.mutopiaproject.org/cgibin/make-table.cgi?startat=' + at + '&searchingfor=&Composer=&Instrument=&Style=&collection=&id=&solo=&recent=&timelength=&timeunit=&lilyversion=&preview=', 60000); if (r.status === 200) break; await sleep(3000); }
      const got = r.status === 200 ? parseListing(r.body.toString('utf8')) : [];
      if (!got.length) break;
      all.push(...got); process.stdout.write('\rlisting ' + all.length + '   ');
      await sleep(250);
    }
    fs.writeFileSync(listFile, JSON.stringify(all));
  }
  console.log('\nMutopia lists ' + all.length + ' pieces');
  const out = [], dirM = path.join(CACHE, 'm');
  let done = 0, bytes = 0;
  for (const p of all) {
    const dir = path.join(dirM, p.comp), stem = String(p.id);
    const have = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f === stem + '.mid' || f.startsWith(stem + '-')).sort(natural) : [];
    let files = have.map(f => ({ f: 'm/' + p.comp + '/' + f, kb: +(fs.statSync(path.join(dir, f)).size / 1024).toFixed(1) }));
    if (!files.length || FORCE) {
      let mids = [];
      for (let k = 0; k < 3 && !mids.length; k++) {
        if (p.mid) { const r = await get(p.mid); if (r.status === 200 && isMidi(r.body)) mids = [{ name: path.basename(p.mid), data: r.body }]; }
        else if (p.zip) { const r = await get(p.zip); if (r.status === 200) mids = unzip(r.body).filter(e => /\.midi?$/i.test(e.name) && isMidi(e.data)); }
        if (!mids.length) await sleep(1500);
      }
      await sleep(120);
      if (!mids.length) { console.log('  no MIDI: ' + p.comp + ' ' + p.t); continue; }
      mids.sort((a, b) => natural(a.name, b.name));
      /* a zip with separate instrument parts next to one full score: keep the score */
      const sc = mids.findIndex(m => /(^|[-_\s])(score|full|all)$/i.test(path.basename(m.name, path.extname(m.name))));
      if (sc >= 0 && mids.length > 1) mids = [mids[sc]];
      fs.mkdirSync(dir, { recursive: true });
      files = mids.map((m, i) => { const leaf = stem + (mids.length > 1 ? '-' + String(i + 1).padStart(2, '0') : '') + '.mid'; fs.writeFileSync(path.join(dir, leaf), m.data); return { f: 'm/' + p.comp + '/' + leaf, kb: +(m.data.length / 1024).toFixed(1), part: path.basename(m.name, path.extname(m.name)) }; });
    } else {
      /* names of the movements come from the listing cache */
      const prev = (oldIdx.m || {})[p.id]; if (prev) files.forEach((f, i) => { if (prev.files[i]) f.part = prev.files[i].part; });
    }
    files.forEach(f => bytes += f.kb * 1024);
    out.push({ src: 'm', id: p.id, comp: p.comp, by: p.by, t: p.t, op: p.op, inst: p.inst, y: p.y, st: p.st, lic: p.lic, ed: p.src, files });
    if (++done % 50 === 0) process.stdout.write('\rMIDI ' + done + '/' + all.length + ', ' + (bytes / 1048576).toFixed(1) + ' MB   ');
  }
  fs.writeFileSync(path.join(CACHE, 'src-mutopia.json'), JSON.stringify(out));
  console.log('\nMutopia: ' + out.length + ' pieces, ' + (bytes / 1048576).toFixed(1) + ' MB');
}
const oldIdx = (() => { try { const m = {}; JSON.parse(fs.readFileSync(path.join(CACHE, 'src-mutopia.json'), 'utf8')).forEach(p => m[p.id] = p); return { m }; } catch (e) { return {}; } })();

/* ------------------------------------------------------------------ stage 2: PDMX */
function csvRows(text, onRow) {
  let i = 0, row = [], f = '', q = false; const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i += 2; continue; } q = false; i++; continue; } f += ch; i++; continue; }
    if (ch === '"') { q = true; i++; continue; }
    if (ch === ',') { row.push(f); f = ''; i++; continue; }
    if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; onRow(row); row = []; i++; continue; }
    f += ch; i++;
  }
  if (f || row.length) { row.push(f); onRow(row); }
}
/* the words that make two uploads of the same piece look different, but are not part of its name */
const STOP = /\b(for|piano|solo|easy|simple|version|arr(anged|angement|\.)?|transcription|by|from|the|in|major|minor|full|score|sheet|music|original|op(us)?\.?|no\.?|n°|nr\.?|number|and|a|of|bwv|k\.?|kv|hob|d\.?|woo|s\.?|lw|rv|hwv|twv|first|movement|mvt|mov|1st|2nd|3rd|i|ii|iii|iv|v|vi|vii|viii)\b/g;
const keyOf = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(STOP, ' ').replace(/\s+/g, ' ').trim();
const CATNO = /\b(BWV|K\.?V?|Hob\.?\s*[IVXL]+|D\.?|Op\.?|WoO|S\.?|HWV|RV|TWV|L\.?|BuxWV|Z\.?)\s*[:.]?\s*(\d+[a-z]?)(?:\s*(?:,|\/)?\s*(?:No\.?|Nr\.?|n°|#)\s*(\d+))?/i;
/* "Chopin - Nocturne Op. 9 No. 2", "Frédéric Chopin: Prelude", "Für Elise by Beethoven" -> the piece's own name */
/* UTF-8 that was read as Latin-1 once ("Oda do radoÅ\u009bci"): read it back; give up on text that stays garbled */
function unmangle(t) {
  if (!/[\u00c2-\u00df][\u0080-\u00bf]|[\u00e0-\u00ef][\u0080-\u00bf]{2}|[\u0080-\u009f]/.test(t)) return t;
  const r = Buffer.from(t, 'latin1').toString('utf8'); return r.includes('\ufffd') || /[\u0080-\u009f]/.test(r) ? '' : r;
}
function cleanTitle(t, c) {
  t = unmangle(tidy(t)).replace(/\x5c/g, ''); if (!t) return '';
  t = t.replace(/\s*\{[^}]*\}\s*/g, ' ').replace(/\s{2,}/g, ' ');
  const lead = c.re.exec(t);
  if (lead && lead.index <= 28) {
    const before = t.slice(0, lead.index), after = t.slice(lead.index + lead[0].length);
    if (/^[\p{L}.\s]*$/u.test(before) && before.split(/\s+/).filter(Boolean).length <= 3 && /^\s*([-–—:|,]|\s|$)/.test(after)) t = after.replace(/^\s*[-–—:|,]?\s*/, '');
  }
  const g = new RegExp(c.re.source, 'gi'); let last = null, m; while ((m = g.exec(t))) { last = m; if (!m[0]) g.lastIndex++; }
  if (last && /^[\s).\]]*$/.test(t.slice(last.index + last[0].length))) {
    const before = t.slice(0, last.index), cut = /(\s*[-–—:|(,]\s*|\s+by\s+)[\p{L}.\s]{0,25}$/u.exec(before);
    if (cut && cut.index > 2) t = before.slice(0, cut.index);
  }
  t = t.replace(/\(\s*\)/g, '').replace(/^[\s\-–—:|,.]+|[\s\-–—:|,]+$/g, '').replace(/\s{2,}/g, ' ');
  return t.length >= 3 ? t[0].toUpperCase() + t.slice(1) : '';
}
/* one name for every copy of the same piece: catalogue number + kind of piece + movement + kind of ensemble when the title
   has a catalogue number ("BWV 846 Praeludium", "Prelude I in C major BWV 846" -> BWV846|prelude||kb), else the plain words */
const KIND = [['prelude', /\b(prelude|praeludium|preludio|praeludio|pr[eé]lude)\b/], ['fugue', /\b(fugue|fuga)\b/], ['nocturne', /\bnocturne/], ['etude', /\b(etude|study|etuden?)\b/], ['waltz', /\b(waltz|valse|walzer)\b/], ['mazurka', /\bmazurk/], ['polonaise', /\bpolonais/], ['ballade', /\bballade?\b/], ['scherzo', /\bscherzo/], ['impromptu', /\bimpromptu/], ['minuet', /\b(minuet|menuet|menuett|minuetto)\b/], ['gavotte', /\bgavott/], ['sarabande', /\bsaraband/], ['gigue', /\b(gigue|giga|jig)\b/], ['courante', /\b(courante|corrente)\b/], ['allemande', /\ballemand/], ['invention', /\binvention/], ['sinfonia', /\bsinfonia\b/], ['toccata', /\btoccata/], ['fantasia', /\b(fantasia|fantasie|fantasy)\b/], ['chorale', /\b(chorale?|choral)\b/], ['aria', /\baria\b/], ['march', /\b(march|marsch|marcia)\b/], ['rondo', /\brondo\b/], ['variation', /\bvariation/], ['concerto', /\bconcerto/], ['symphony', /\b(symphony|symphonie|sinfonie)\b/], ['overture', /\b(overture|ouverture)\b/], ['sonata', /\b(sonata|sonate)\b/], ['kyrie', /\bkyrie\b/], ['gloria', /\bgloria\b/], ['credo', /\bcredo\b/], ['sanctus', /\bsanctus\b/], ['agnus', /\bagnus\b/]];
const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6 };
function canon(title, op, inst, c) {
  const t = String(title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const cm = (String(op || '') + ' ' + String(title || '')).match(CATNO);
  const cls = /orchestra|choir|,/i.test(inst || '') && !/^(harpsichord|piano|organ|clavichord)(,\s*(harpsichord|piano|organ|clavichord))*$/i.test(inst || '') ? 'ens' : /^(piano|harpsichord|organ|clavichord)/i.test(inst || '') ? 'kb' : 'solo';
  if (!cm) return keyOf(String(title).replace(c && c.strip || /$^/, ' ')) + '||' + cls;
  const cat = cm[1].toUpperCase().replace(/[^A-Z]/g, '') + cm[2].toLowerCase() + (cm[3] ? '.' + cm[3] : '');
  const kind = (KIND.find(k => k[1].test(t)) || [''])[0];
  const mv = /\b(\d)(?:st|nd|rd|th)\s+(?:movement|mvt|mov)|\b(?:movement|mvt\.?|mov\.?|satz)\s*(\d|i{1,3}|iv|v|vi)\b|\b(first|second|third|fourth|fifth)\s+movement/.exec(t);
  const mvn = mv ? (mv[1] || ORD[mv[2]] || mv[2] || ORD[mv[3]]) : '';
  return cat + '|' + kind + '|' + mvn + '|' + cls;
}
async function pdmx() {
  if (!PDMX) throw new Error('--pdmx=DIR is needed (the folder with PDMX.csv and the mid/ folder from mid.tar.gz)');
  const csv = fs.readFileSync(path.join(PDMX, 'PDMX.csv'), 'utf8');
  let head = null; const cand = [];
  const stats = { rows: 0, comp: 0 };
  csvRows(csv, r => {
    if (!head) { head = Object.fromEntries(r.map((h, i) => [h.trim(), i])); return; }
    stats.rows++;
    const v = k => { const x = r[head[k]]; return x == null || x === 'NA' ? '' : x; };
    if (v('license_conflict') === 'True' || v('is_draft') === 'True') return;
    const title = tidy(v('title') || v('song_name')), cname = tidy(v('composer_name'));
    if (!title || title.length > 140) return;
    /* the composer comes from the score's own composer field first, then the title and subtitle */
    const hay1 = cname, hay2 = (title + ' ' + tidy(v('subtitle'))).slice(0, 300);
    /* the composer field first; when it is empty, the uploader's artist field and then the title */
    let comp = null; const artist = tidy(v('artist_name'));
    for (const c of C) if (c.re && c.re.test(hay1)) { comp = c; break; }
    if (!comp && !hay1) for (const c of C) if (c.re && (c.re.test(artist) || c.re.test(hay2))) { comp = c; break; }
    if (!comp) return;
    if (comp.id === 'BachJS' && /\bc\.? ?p\.? ?e\b|emanuel|carl philipp|j\.? ?c\.? bach|johann christian|w\.? ?f\.? bach|friedemann/i.test(hay1 + ' ' + hay2)) return;
    stats.comp++;
    const notes = +v('n_notes') || 0, tracks = +v('n_tracks') || 0, secs = +v('song_length.seconds') || 0, easy = /\b(easy|easier|simplified|simple|beginner|very easy|ez|level [0-9]|grade [0-9])\b/i.test(title + ' ' + v('subtitle'));
    if (notes < 40 || secs < 15 || secs > 3600 || tracks > 24) return;
    const genre = v('genres'), tags = v('tags');
    /* arrangements for rock band, chiptune and the like are not the composer's music */
    if (/\b(rock|metal|8[- ]?bit|chiptune|remix|trap|edm|dubstep|lofi|lo-fi|jazz version|meme|undertale|minecraft|anime|ringtone|impossible|black midi|but it'?s|troll|test|untitled|copy of|unfinished|incomplete|wip|work in progress|this one|my version|cover)\b/i.test(title + ' ' + tags + ' ' + genre)) return;
    const shown = cleanTitle(title, comp); if (!shown) return;
    const mid = v('mid'); if (!mid) return;
    const rating = +v('rating') || 0, nr = +v('n_ratings') || 0, views = +v('n_views') || 0, favs = +v('n_favorites') || 0;
    const cat = (title.match(CATNO) || []);
    const key = canon(shown, cat[0] || '', instOf(v('tracks')), comp);
    cand.push({
      comp: comp.id, t: shown, op: cat[0] || '', key, mid, inst: instOf(v('tracks')), lic: /zero|cc0/i.test(v('license')) ? 'CC0' : 'Public domain',
      url: /\/(\d+)\.json$/.test(v('metadata')) ? 'https://musescore.com/score/' + /\/(\d+)\.json$/.exec(v('metadata'))[1] : '',
      score: (rating >= 4.5 ? 2 : rating >= 4 ? 1 : 0) * 4 + Math.log10(1 + views) + 2 * Math.log10(1 + favs) + Math.log10(1 + nr) + (v('is_official') === 'True' ? 3 : 0) + (v('is_user_pro') === 'True' ? .5 : 0) + Math.min(2, notes / 3000) - (easy ? 6 : 0) + (v('is_best_unique_arrangement') === 'True' ? 1 : 0),
      notes, secs
    });
  });
  console.log('PDMX: ' + stats.rows + ' rows, ' + stats.comp + ' by the composers, ' + cand.length + ' usable');
  /* one copy of each piece: the best-liked upload of each title for each composer */
  const best = new Map();
  for (const c of cand) { const k = c.comp + '|' + c.key; const b = best.get(k); if (!b || c.score > b.score) best.set(k, c); }
  /* titles that are only a catalogue number or a generic word are kept per catalogue number */
  const keep = [...best.values()].filter(c => c.key.replace(/\|.*/, '').length >= 3 || /\|/.test(c.key));
  if (process.argv.includes('--dry')) {
    const per = {}; let tot = 0;
    for (const c of keep) { let sz = 0; try { sz = fs.statSync(path.join(PDMX, c.mid.replace(/^\.\/?/, ''))).size; } catch (e) { } tot += sz; const k = c.comp; per[k] = per[k] || [0, 0]; per[k][0]++; per[k][1] += sz; }
    Object.entries(per).sort((a, b) => b[1][0] - a[1][0]).forEach(([k, x]) => console.log(k.padEnd(18) + String(x[0]).padStart(6) + (x[1] / 1048576).toFixed(1).padStart(8) + ' MB'));
    console.log('total ' + keep.length + ' pieces, ' + (tot / 1048576).toFixed(1) + ' MB'); return;
  }
  const out = [], dirP = path.join(CACHE, 'p'); let bytes = 0, miss = 0;
  for (const c of keep) {
    const srcFile = path.join(PDMX, c.mid.replace(/^\.\/?/, ''));
    let buf; try { buf = fs.readFileSync(srcFile); } catch (e) { miss++; continue; }
    if (!isMidi(buf)) { miss++; continue; }
    const id = path.basename(c.mid, '.mid').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    fs.mkdirSync(path.join(dirP, c.comp), { recursive: true });
    fs.writeFileSync(path.join(dirP, c.comp, id + '.mid'), buf);
    bytes += buf.length;
    out.push({ src: 'p', id, comp: c.comp, t: c.t, op: c.op, k: c.key, inst: c.inst, lic: c.lic, url: c.url, files: [{ f: 'p/' + c.comp + '/' + id + '.mid', kb: +(buf.length / 1024).toFixed(1) }], sec: Math.round(c.secs) });
  }
  fs.writeFileSync(path.join(CACHE, 'src-pdmx.json'), JSON.stringify(out));
  console.log('PDMX kept ' + out.length + ' pieces (' + miss + ' files missing), ' + (bytes / 1048576).toFixed(1) + ' MB');
}

/* ------------------------------------------------------------------ stage 3: the catalogue the app reads */
function catalog() {
  const read = f => { try { return JSON.parse(fs.readFileSync(path.join(CACHE, f), 'utf8')); } catch (e) { return []; } };
  const mut = read('src-mutopia.json'), pd = read('src-pdmx.json');
  /* Mutopia composers not in the list above keep Mutopia's own short name */
  const extra = new Map();
  for (const p of mut) if (!BYID.has(p.comp) && !extra.has(p.comp)) {
    const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(p.by || ''); extra.set(p.comp, { era: p.st && /baroque/i.test(p.st) ? 'Baroque' : p.st && /classical/i.test(p.st) ? 'Classical' : p.st && /romantic/i.test(p.st) ? 'Romantic' : p.st && /renaissance|medieval/i.test(p.st) ? 'Medieval and Renaissance' : p.st && /modern|20th/i.test(p.st) ? 'Modern' : 'Other composers', id: p.comp, name: (m ? m[1] : p.by || p.comp).trim() || p.comp, dates: m ? m[2].replace(/–/g, '-') : '' });
  }
  const comp = id => BYID.get(id) || extra.get(id);
  const pieces = [];
  /* packs: each file gzipped and appended to its composer's pack; a file is [offset, gzipped length, KB of MIDI, movement] */
  const PK = path.join(OUT, 'packs'); fs.rmSync(PK, { recursive: true, force: true }); fs.mkdirSync(PK, { recursive: true });
  const packs = new Map(); let packed = 0;
  const pack = (cid, rel, part) => {
    let buf; try { buf = fs.readFileSync(path.join(CACHE, rel)); } catch (e) { return null; }
    if (!isMidi(buf)) return null;
    const gz = zlib.gzipSync(buf, { level: 9 }); let pk = packs.get(cid); if (!pk) packs.set(cid, pk = { fd: fs.openSync(path.join(PK, cid + '.bin'), 'w'), at: 0 });
    fs.writeSync(pk.fd, gz); const o = pk.at; pk.at += gz.length; packed += gz.length;
    return [o, gz.length, +(buf.length / 1024).toFixed(1), part || ''];
  };
  /* Mutopia first: engraved from printed editions, so it wins a tie with a PDMX upload of the same title */
  const seen = new Set();
  for (const p of mut) {
    const c = comp(p.comp); if (!c) continue;
    const files = p.files.map(f => pack(p.comp, f.f, f.part)).filter(Boolean); if (!files.length) continue;
    seen.add(p.comp + '|' + canon(p.t, p.op, p.inst, c)); seen.add(p.comp + '|' + canon(p.t, '', p.inst, c).replace(/^[A-Z]+[0-9][^|]*\|[^|]*\|[^|]*\|/, keyOf(p.t.replace(c.strip || /$^/, ' ')) + '||'));
    pieces.push([p.comp, p.t, p.op || '', p.inst || '', 'm', p.id, p.lic || '', p.y || '', files]);
  }
  for (const p of pd) {
    const c = comp(p.comp); if (!c || seen.has(p.comp + '|' + (p.k || canon(p.t, p.op, p.inst, c))) || seen.has(p.comp + '|' + keyOf(p.t.replace(c.strip || /$^/, ' ')) + '||' + (p.k || '').split('|').pop())) continue;
    const cat = p.op || (p.t.match(CATNO) || [])[0] || '';
    const files = p.files.map(f => pack(p.comp, f.f, '')).filter(Boolean); if (!files.length) continue;
    pieces.push([p.comp, p.t, cat, p.inst || '', 'p', p.url || '', p.lic || '', p.sec || '', files]);
  }
  for (const pk of packs.values()) fs.closeSync(pk.fd);
  const used = new Set(pieces.map(p => p[0]));
  const ERA = ['Medieval and Renaissance', 'Baroque', 'Classical', 'Romantic', 'Modern', 'Other composers'];
  const composers = [...C, ...extra.values()].filter(c => used.has(c.id)).map(c => ({ id: c.id, name: c.name, dates: c.dates, era: c.era }));
  composers.sort((a, b) => ERA.indexOf(a.era) - ERA.indexOf(b.era) || (C.indexOf(BYID.get(a.id)) + 1 || 999) - (C.indexOf(BYID.get(b.id)) + 1 || 999) || a.name.localeCompare(b.name));
  const counts = {}; pieces.forEach(p => counts[p[0]] = (counts[p[0]] || 0) + 1); composers.forEach(c => c.n = counts[c.id]);
  const kb = pieces.reduce((a, p) => a + p[8].reduce((x, f) => x + f[2], 0), 0);
  const cat = {
    v: 2, built: new Date().toISOString().slice(0, 10), kb: Math.round(kb),
    packKB: Math.round(packed / 1024),
    fields: 'composer id, title, catalogue number, instruments, source (m Mutopia, p PDMX), source id or address, licence, year or seconds, files [offset in packs/<composer id>.bin, gzipped bytes, KB of MIDI, movement]',
    sources: { m: { name: 'The Mutopia Project', url: 'https://www.mutopiaproject.org', piece: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=' }, p: { name: 'PDMX (public-domain MuseScore scores)', url: 'https://zenodo.org/records/15571083', note: 'Long, Novack, Berg-Kirkpatrick, McAuley 2025; dataset CC BY 4.0, scores public domain or CC0' } },
    composers, pieces
  };
  fs.writeFileSync(path.join(OUT, 'catalog.json'), JSON.stringify(cat));
  const top = composers.slice().sort((a, b) => b.n - a.n).slice(0, 12).map(c => c.name + ' ' + c.n).join(', ');
  console.log('catalog: ' + pieces.length + ' pieces, ' + composers.length + ' composers, ' + (kb / 1024).toFixed(1) + ' MB of MIDI in ' + (packed / 1048576).toFixed(1) + ' MB of packs\n  most: ' + top);
}

(async () => {
  if (STAGE === 'mutopia' || STAGE === 'all') await mutopia();
  if (STAGE === 'pdmx' || (STAGE === 'all' && PDMX)) await pdmx();
  if (!process.argv.includes('--dry')) catalog();
})().catch(e => { console.error(e.message || e); process.exit(1); });
