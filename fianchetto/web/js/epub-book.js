// Opens an EPUB in the Library: turns it into one readable HTML page in the browser (no server, no conversion tool, works offline), so the book reader
// makes its chess moves clickable like any HTML book.
//   EpubBook.html(url) -> Promise<string>   the book as one HTML page. Pictures are shown from the book itself; each keeps its file name in data-bksrc,
//                                           which is what the reader uses to remember a diagram's position.
//   EpubBook.unzip(arrayBuffer)             a small zip reader (uses the browser's own DecompressionStream, no library)
(() => {
  const TD = new TextDecoder('utf-8');
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  async function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf); let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('This is not a zip (EPUB) file.');
    const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const files = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      files[TD.decode(u8.subarray(p + 46, p + 46 + nlen))] = { method, csize, off }; p += 46 + nlen + elen + clen;
    }
    const read = async name => {
      const f = files[name]; if (!f) return null;
      const ln = dv.getUint16(f.off + 26, true), le = dv.getUint16(f.off + 28, true), s = f.off + 30 + ln + le, data = u8.subarray(s, s + f.csize);
      if (f.method === 0) return data.slice();
      if (f.method !== 8) throw new Error('This EPUB uses a zip method that is not supported.');
      if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unpack EPUB files (it needs a newer version).');
      return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    };
    return { names: Object.keys(files), read };
  }

  /* a path inside the book, relative to the file that mentions it ("../images/a.png" from "OEBPS/text/c1.xhtml" -> "OEBPS/images/a.png") */
  const resolve = (from, rel) => { try { const u = new URL(rel, 'http://epub/' + from); return { path: decodeURIComponent(u.pathname.slice(1)), frag: decodeURIComponent(u.hash.slice(1)) }; } catch (e) { return null; } };
  const dirOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '';
  const xml = (text, type) => { const d = new DOMParser().parseFromString(text, type || 'application/xml'); return d.getElementsByTagName('parsererror').length ? null : d; };

  const CSS = 'body{max-width:820px;margin:0 auto;padding:24px 20px 60px;font:18px/1.7 Georgia,"Times New Roman",serif;color:#222;background:#fbfaf6}' +
    'h1,h2,h3,h4{font-family:system-ui,sans-serif;line-height:1.3;margin:1.6em 0 .5em}img{max-width:100%;height:auto}table{border-collapse:collapse}td,th{padding:2px 10px 2px 0;vertical-align:top}' +
    'section.epch{border-top:1px solid #ddd;padding-top:10px;margin-top:30px}section.epch:first-of-type{border-top:0;margin-top:0}a{color:#1a5fb4}p{margin:0 0 1em}h3{font-size:1.15em;margin:1.2em 0 .4em}' +
    'section.pg{border-top:0;margin-top:14px;padding-top:0}section.pg::after{content:"";display:block;clear:both}section.pg>details{font:12px system-ui,sans-serif;color:#888;margin-bottom:6px}section.pg>details img{display:block;max-width:480px;width:100%;margin:6px 0;border:1px solid #ddd}';

  /* some EPUBs are a scan dump: each page is one long run of text plus a picture of the whole page. Split that text into paragraphs, lift a leading title, drop the running page header/footer.
     shortcut: the title and paragraph splits are guesses from capital letters and full stops, upgrade when a book shows a wrong split. */
  const tidyPage = txt => {
    let t = txt.replace(/\s+/g, ' ').trim().replace(/(?:\s(?:[A-Z\d*£&;#%$@+~—.,'()<>-]{1,4}|[A-Za-z])){8,}(?=\s|$)/g, ' ').replace(/^\d{1,4} \/ [^.!?]{2,60}?(?= [A-Z])/, '').replace(/ [A-Z][^.!?\/]{2,50} \/ \d{1,4}$/, '').replace(/ \d{1,4} \/ [A-Z][^.!?\/]{2,60}$/, '');
    let title = ''; const m = t.match(/^((?:[A-Z][a-z']+ ){1,4}?)(?=(?:A|An|The|In|When|If|This|It|We|You|White|Black|One|Two|Every|Each))/); if (m) { title = m[1].trim(); t = t.slice(m[0].length); }
    const sents = t.split(/(?<=[a-z]{3}[.!?]) (?=[A-Z(])/), paras = []; let cur = '';
    for (const x of sents) { if (/^\(\d+\) \(/.test(x) && cur) { paras.push(cur); cur = ''; } cur += (cur ? ' ' : '') + x; if (cur.length > 450) { paras.push(cur); cur = ''; } }
    if (cur) paras.push(cur);
    return (title ? '<h3>' + esc(title) + '</h3>' : '') + paras.map(x => '<p>' + esc(x) + '</p>').join('');
  };

  async function build(buf, progress) {
    const zip = await unzip(buf), text = async n => { const b = await zip.read(n); return b ? TD.decode(b) : null; };
    const cont = xml(await text('META-INF/container.xml') || ''); if (!cont) throw new Error('This EPUB has no table of contents file (container.xml).');
    const rf = cont.getElementsByTagName('rootfile')[0], opfPath = rf && rf.getAttribute('full-path'); if (!opfPath) throw new Error('This EPUB does not say where its book file is.');
    const opf = xml(await text(opfPath) || ''); if (!opf) throw new Error('The EPUB book file could not be read.');
    const items = {}; Array.from(opf.getElementsByTagName('item')).forEach(it => { const r = resolve(opfPath, it.getAttribute('href') || ''); if (r) items[it.getAttribute('id')] = { path: r.path, type: it.getAttribute('media-type') || '' }; });
    const spine = Array.from(opf.getElementsByTagName('itemref')).map(r => items[r.getAttribute('idref')]).filter(i => i && /x?html/.test(i.type));
    if (!spine.length) throw new Error('This EPUB has no readable chapters.');
    const titleEl = opf.getElementsByTagName('dc:title')[0] || opf.getElementsByTagName('title')[0], title = titleEl ? titleEl.textContent.trim() : 'Book';
    const chIndex = {}; spine.forEach((s, i) => { chIndex[s.path] = i; });
    const urls = {}, pic = async path => {                       // a picture from the book -> a blob address the page can show
      if (urls[path] !== undefined) return urls[path];
      let u = null; try { const b = await zip.read(path); if (b) u = URL.createObjectURL(new Blob([b], { type: MIME[(path.split('.').pop() || '').toLowerCase()] || 'application/octet-stream' })); } catch (e) { }
      return (urls[path] = u);
    };
    let out = '';
    for (let i = 0; i < spine.length; i++) {
      if (progress) { try { progress(i + 1, spine.length); } catch (e) { } if (i % 3 === 0) await new Promise(r => setTimeout(r, 0)); }       // let the page show how far it is
      const t = await text(spine[i].path); if (t == null) continue;
      const d = xml(t, 'application/xhtml+xml') || new DOMParser().parseFromString(t, 'text/html'), body = d.body || d.getElementsByTagName('body')[0]; if (!body) continue;
      /* a book is outside text (Leif, Nov 14: saved keys stay safe): nothing in it may run. The no-script line in the page head below is the wall; this is the second layer. */
      Array.from(body.querySelectorAll('*')).forEach(e => { if (/^(script|style|link|iframe|frame|object|embed|base|meta|noscript)$/i.test(e.localName)) return e.remove(); Array.from(e.attributes).forEach(a => { if (/^on/i.test(a.localName) || /^javascript:/i.test(a.value.replace(/[\x00-\x20]+/g, ''))) e.removeAttributeNode(a); }); });
      const odd = [], w = d.createTreeWalker(body, 200); while (w.nextNode()) odd.push(w.currentNode); odd.forEach(n => n.nodeType === 4 ? n.replaceWith(d.createTextNode(n.data)) : n.remove());   // CDATA, comments and <?..?> can turn into tags once the page is read as HTML: text stays as text, the rest goes
      body.querySelectorAll('[id]').forEach(e => e.setAttribute('id', 'c' + i + '_' + e.getAttribute('id')));
      for (const a of Array.from(body.querySelectorAll('a[href]'))) {
        const h = a.getAttribute('href') || ''; if (/^[a-z][a-z0-9+.-]*:/i.test(h)) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); continue; }
        const r = h.startsWith('#') ? { path: spine[i].path, frag: decodeURIComponent(h.slice(1)) } : resolve(spine[i].path, h), j = r ? chIndex[r.path] : undefined;
        if (j === undefined) a.removeAttribute('href'); else a.setAttribute('href', '#' + (r.frag ? 'c' + j + '_' + r.frag : 'ch' + j));
      }
      const ims = Array.from(body.querySelectorAll('img,image'));
      await Promise.all(ims.map(im => { const a = im.hasAttribute('src') ? 'src' : im.hasAttribute('href') ? 'href' : 'xlink:href', r = resolve(spine[i].path, im.getAttribute(a) || ''); return r ? pic(r.path) : null; }));      // unpack this chapter's pictures together
      for (const im of ims) {
        const attr = im.hasAttribute('src') ? 'src' : im.hasAttribute('href') ? 'href' : 'xlink:href', rel = im.getAttribute(attr) || '', r = resolve(spine[i].path, rel), u = r && await pic(r.path);
        if (!u) { im.remove(); continue; }
        if (im.tagName.toLowerCase() === 'image') { const img = d.createElement('img'); img.setAttribute('src', u); img.setAttribute('data-bksrc', r.path); const host = im.closest('svg'); (host || im).replaceWith(img); }
        else { im.setAttribute('src', u); im.setAttribute('data-bksrc', r.path); im.setAttribute('decoding', 'async'); im.removeAttribute('srcset'); }
      }
      const ps = body.querySelectorAll('p'), dump = ps.length === 1 && ims.length === 1 && ps[0].textContent.trim().length > 200 && !ps[0].children.length;
      if (dump) { const img = body.querySelector('img'), txt = ps[0].textContent; body.innerHTML = ''; if (img) { const det = d.createElement('details'); det.innerHTML = '<summary>Page picture</summary>'; det.appendChild(img); body.appendChild(det); } body.insertAdjacentHTML('beforeend', tidyPage(txt)); }
      out += '<section class="epch' + (dump ? ' pg' : '') + '" id="ch' + i + '">' + body.innerHTML + '</section>\n';
    }
    const toc = await ownToc(opf, opfPath, text, chIndex);       // the book's own contents (nav or NCX), read by BookToc; none -> BookToc uses the headings
    return '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="script-src \'none\'; form-action \'none\'"><title>' + esc(title) + '</title><style>' + CSS + '</style>' + (toc.length > 1 ? '<script type="application/json" id="bktoc">' + JSON.stringify(toc).replace(/</g, '\\u003c') + '</script>' : '') + '</head><body>' + out + '</body></html>';
  }

  /* EPUB 3 nav page, else EPUB 2 NCX -> [{ l, t, id }] pointing at this page's ids */
  async function ownToc(opf, opfPath, text, chIndex) {
    const its = Array.from(opf.getElementsByTagName('item')), out = [];
    const add = (from, href, l, t) => { const r = resolve(from, href || ''), j = r ? chIndex[r.path] : undefined; if (j !== undefined && t.trim()) out.push({ l, t: t.trim(), id: r.frag ? 'c' + j + '_' + r.frag : 'ch' + j }); };
    try {
      const nav = its.find(i => /\bnav\b/.test(i.getAttribute('properties') || '')), navPath = nav && (resolve(opfPath, nav.getAttribute('href') || '') || {}).path;
      const nd = navPath && xml(await text(navPath) || '', 'application/xhtml+xml');
      if (nd) {
        const navs = Array.from(nd.getElementsByTagName('nav')), n = navs.find(x => /toc/.test(x.getAttribute('epub:type') || '')) || navs[0];
        if (n) Array.from(n.getElementsByTagName('a')).forEach(a => { let l = 0; for (let p = a; p && p !== n; p = p.parentNode) if (p.nodeName === 'ol') l++; add(navPath, a.getAttribute('href'), l, a.textContent); });
      }
      if (out.length > 1) return out; out.length = 0;
      const sp = opf.getElementsByTagName('spine')[0], tid = sp && sp.getAttribute('toc'), nc = its.find(i => tid ? i.getAttribute('id') === tid : /dtbncx/.test(i.getAttribute('media-type') || ''));
      const ncxPath = nc && (resolve(opfPath, nc.getAttribute('href') || '') || {}).path, xd = ncxPath && xml(await text(ncxPath) || '');
      if (xd) Array.from(xd.getElementsByTagName('navPoint')).forEach(np => {
        let l = 0; for (let p = np; p; p = p.parentNode) if (p.nodeName === 'navPoint') l++;
        const lab = np.getElementsByTagName('text')[0], c = Array.from(np.children).find(x => x.nodeName === 'content');
        add(ncxPath, c && c.getAttribute('src'), l, lab ? lab.textContent : '');
      });
    } catch (e) { }
    return out;
  }

  async function html(url, progress) {
    const r = await fetch(url); if (!r.ok) throw new Error('The EPUB file could not be loaded (' + r.status + ').');
    return build(await r.arrayBuffer(), progress);
  }
  window.EpubBook = { html, build, unzip };
})();
