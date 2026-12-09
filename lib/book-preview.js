// Offline catalogue information and short previews. Openings are labeled as excerpts.
const fs = require('node:fs');
const path = require('node:path');
const kiwix = require('./kiwix');
const { htmlToText } = require('./util');

const compact = text => htmlToText(String(text || '').replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, ' ')).replace(/\s+/g, ' ')
  .replace(/\s+([,.;:!?%)\]])/g, '$1').replace(/([(\[])\s+/g, '$1').trim();
const key = value => String(value || '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const titleKey = value => key(value).replace(/^(?:the|a|an)\s+/, '');
const titleVariants = title => [...new Set([titleKey(title.split(/\s*[:;]\s*|,\s+or\b/i)[0]), titleKey(title)].filter(Boolean))];
function shorten(text, limit = 380) {
  if (text.length <= limit) return text;
  const sentence = text.lastIndexOf('. ', limit - 1);
  if (sentence > limit * .55) return text.slice(0, sentence + 1);
  const space = text.lastIndexOf(' ', limit - 1);
  return text.slice(0, space > limit * .65 ? space : limit - 1) + '…';
}

function paragraphs(html, leadOnly = false) {
  const start = leadOnly ? html.search(/\bid=["']mw-content-text["']/i) : -1;
  let body = (start >= 0 ? html.slice(start) : html.replace(/^[\s\S]*?<body\b[^>]*>/i, '')).replace(/<(script|style|table|nav|header|footer)[\s\S]*?<\/\1>/gi, ' ');
  if (leadOnly) body = body.split(/<h2\b/i, 1)[0];
  const lines = [];
  for (const match of body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    if (/mw-empty|mw-editsection|pg-boilerplate/i.test(match[0])) continue;
    const line = compact(match[1]);
    if (line.length < 95 || /\bcopyright\s*[,©]?\s*(?:by\b|\d{4}\b)/i.test(line.slice(0, 160)) || /^(?:the project gutenberg|this ebook|produced by|transcribed from|this e-text|illustration\b|for other uses|this article (?:is about|needs)|this book (?:is incomplete|has been nominated))/i.test(line)) continue;
    lines.push(line);
    if (lines.length === 5) break;
  }
  return lines;
}

function infobox(html) {
  const table = html.match(/<table\b[^>]*class=["'][^"']*\binfobox\b[^"']*["'][^>]*>([\s\S]*?)<\/table>/i)?.[1] || '';
  const rows = new Map();
  for (const [, row] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const name = row.match(/<th\b[^>]*>([\s\S]*?)<\/th>/i)?.[1];
    const value = row.match(/<td\b[^>]*>([\s\S]*?)<\/td>/i)?.[1];
    if (!name || !value) continue;
    // Machine-readable values duplicate the date already shown to readers.
    const text = compact(value.replace(/<span\b[^>]*class=["'][^"']*\bbday\b[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, ' '));
    if (text && text.length < 240) rows.set(key(compact(name)), text);
  }
  const first = (...labels) => labels.map(label => rows.get(label)).find(Boolean) || '';
  return {
    published: first('first published', 'publication date', 'original publication', 'published').replace(/\s*\(\s*(?:\d{4}-\d{2}-\d{2})?\s*\)$/, ''),
    composed: first('date of composition', 'composed', 'written', 'date written'),
    workAuthor: first('author', 'authors', 'written by'),
    originalTitle: first('original title'), originalLanguage: first('original language', 'language'),
    genre: first('genre', 'form'), originalPublisher: first('publisher'), publicationPlace: first('publication place', 'country'),
    series: first('series'), originalPages: first('pages'),
  };
}

async function synopsis(title, author, archives) {
  const versions = titleVariants(title);
  const base = versions[0];
  const names = author.replace(/\([^)]*\)/g, '').split(',');
  const surname = key(names.length > 1 ? names[0] : names[0].trim().split(/\s+/).at(-1));
  if (!base || surname.length < 3 || /^(unknown|anonymous|various|author)$/.test(surname) || !archives.length) return null;
  const hits = await kiwix.searchMulti(base + ' ' + surname, archives.map(book => book.name), 12);
  const matches = hits.filter(item => /^\/wiki\/content\/wikipedia_/.test(item.link) &&
    titleVariants(item.title.replace(/\s*\((?:novel|book|play|poem|short story|memoir|dialogue|epic)\)\s*$/i, '')).some(version => versions.includes(version))).slice(0, 3);
  const leads = await Promise.all(matches.map(async item => {
    const html = await kiwix.get(item.link, 4, true).catch(() => '');
    const lines = paragraphs(html, true);
    const first = lines.findIndex(line => (' ' + key(line) + ' ').includes(' ' + surname + ' '));
    if (first < 0) return null;
    const summary = [shorten(lines[first], 650)];
    const next = lines[first + 1];
    if (next && !/\b(?:ending|ultimately|in the end|the novel ends|the story ends|final chapter)\b/i.test(next)) summary.push(shorten(next, 460));
    const work = infobox(html);
    if (!work.published) {
      work.published = (lines.join(' ').match(/\b(?:first|originally) published\s+(?:in\s+|on\s+)?((?:\d{1,2}\s+[A-Z][a-z]+\s+)?(?:1[0-9]{3}|20[0-9]{2}))\b/i) || [])[1] || '';
    }
    return { blurb: shorten(lines[first]), summary, ...work, label: 'About the book', source: item.bookTitle || 'Wikipedia', sourceUrl: item.link };
  }));
  return leads.find(Boolean) || null;
}

function person(value) {
  const bits = value.split(/,\s*/).filter(part => !/^\d{2,4}\??(?:\s*(?:BCE?|CE|AD))?\s*[-–]/i.test(part));
  return bits.length === 2 ? bits[1] + ' ' + bits[0] : bits.join(', ');
}

function metadata(html) {
  const head = html.split(/<\/head>/i, 1)[0];
  const tags = new Map();
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
    const values = {};
    for (const [, attr, quoted, single] of tag.matchAll(/\b(name|property|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) values[attr.toLowerCase()] = compact(quoted ?? single);
    const name = (values.name || values.property || '').toLowerCase();
    if (name && values.content) tags.set(name, [...(tags.get(name) || []), values.content]);
  }
  const first = (...names) => names.map(name => tags.get(name)?.[0]).find(Boolean) || '';
  const people = (...names) => [...new Set(names.flatMap(name => tags.get(name) || []).map(person))].join('; ');
  const release = first('dcterms.issued') || /\bRelease date\s*:\s*(?:<[^>]+>\s*)*([^<\r\n]{4,90})/i.exec(html.slice(0, 55_000))?.[1];
  const modified = /^\d{4}-\d{2}-\d{2}(?=T|$)/.exec(first('dcterms.modified'))?.[0] || '';
  return { author: people('dc.creator', 'dcterms.creator'), language: first('dc.language', 'dcterms.language'),
    ebookDate: compact(release || ''), ebookUpdated: modified, translator: people('marcrel.trl'), illustrator: people('marcrel.ill'), editor: people('marcrel.edt'),
    editionPublisher: first('dc.publisher', 'dcterms.publisher'), rights: first('dc.rights', 'dcterms.rights'),
    subjects: [...new Set([...(tags.get('dc.subject') || []), ...(tags.get('dcterms.subject') || [])])].slice(0, 5),
    description: first('dc.description', 'dcterms.description', 'description') };
}

async function preview(input) {
  const link = String(input?.link || '');
  const title = String(input?.title || '').slice(0, 180), author = String(input?.author || '').slice(0, 160);
  const archive = /^\/wiki\/content\/(gutenberg_[\w.-]+|wikibooks_[\w.-]+)\/([^?#\\]{1,1500})$/.exec(link);
  const bundled = /^\/web\/data\/classics-local\/(meditations|discourses|seneca-letters|seneca-morals)\.html$/.exec(link);
  const great = /^\/api\/lib\/greatbook\/(gb-\d{1,6})\.html$/.exec(link);
  if (!archive && !bundled && !great) return null;
  const books = kiwix.books();
  if (archive) {
    try {
      if (!books.some(book => book.name === archive[1] || book.file.slice(0, -4) === archive[1]) ||
          archive[2].split('/').some(part => /^(?:\.{1,2})?$|[/\\\x00-\x1f]/.test(decodeURIComponent(part)))) return null;
    } catch (err) { return null; }
  }
  const wiki = archive?.[1].startsWith('wikibooks_');
  const up = books.length && await kiwix.ensureP();
  const descriptionJob = up && !wiki && title && author
    ? synopsis(title, author, books.filter(book => /^wikipedia_en(?:-simple)?_(?:top|all)_/.test(book.name)).slice(0, 3)).catch(() => null) : null;
  let html = '';
  if (up && archive) html = (wiki ? await kiwix.bookPage(link) : await kiwix.get(link, 4, true).catch(() => '')) || '';
  else if (bundled) { try { html = fs.readFileSync(path.join(__dirname, '..', 'web', 'data', 'classics-local', bundled[1] + '.html'), 'utf8'); } catch (err) {} }
  else if (great) html = require('./greatbooks').page(great[1])?.toString('utf8') || '';
  const { description, ...edition } = metadata(html);
  if (archive?.[1].startsWith('gutenberg_')) edition.gutenbergId = /\.(\d{1,10})$/.exec(archive[2])?.[1] || '';
  const source = wiki ? 'Wikibooks' : archive ? 'Project Gutenberg' : 'Library edition';
  const lead = await descriptionJob;
  if (description.length > 55 && !/^(?:this is a project gutenberg|free ebook from)/i.test(description)) {
    return { ...edition, ...lead, blurb: shorten(description), summary: [shorten(description, 950)], label: 'Edition description', source, sourceUrl: lead?.sourceUrl };
  }
  if (lead) return { ...edition, ...lead };
  const opening = paragraphs(html);
  return opening.length ? { ...edition, blurb: shorten(opening[0]), summary: opening.slice(0, wiki ? 2 : 1).map(line => shorten(line, 680)),
    label: wiki ? 'Introduction' : 'From the opening pages', source } : edition;
}

module.exports = { preview };
