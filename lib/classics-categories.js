// Sort every installed Project Gutenberg book into one reading category.
// Priority: curated thought (Stoicism, Religion, Philosophy) first, then subject collections,
// then cross-cutting knowledge and genre by title keywords, then the book's language tradition.
// categorize({ t, a, b, s }) returns one category name from CATEGORIES.

const CATEGORIES = [
  'Stoicism', 'Philosophy (other)', 'Religion & Theology', 'Mythology & Folklore',
  'Fiction & Novels', 'Short Stories', 'Poetry', 'Drama & Plays', 'Essays & Letters', 'Satire & Humor',
  'Greek & Latin Classics', 'French Literature', 'Italian & Spanish Literature', 'German Literature',
  'Russian Literature', 'English & American Literature',
  'Adventure', 'Mystery & Detective', 'Romance', 'Horror & Gothic', "Children's & Fairy Tales",
  'History', 'Biography & Memoir', 'Travel & Geography',
  'Science & Nature', 'Medicine & Health', 'Mathematics',
  'Agriculture, Hunting & Fishing', 'Military Science', 'Naval Science', 'Cookery & Home',
  'Politics & Economics', 'Law', 'Arts & Music', 'Language & Reference'
];

const lcc = it => String(it.b || '').replace(/^.*lcc-/, '');     // pq, pt, pa, p, pn, pg, s, g, r, u, v

// Curated Stoic authors and works (exact, hand-checked).
const STOIC_AUTHOR = /(marcus aurelius|aurelius antoninus|\bseneca\b|epictetus|musonius|cleanthes|hierocles|zeno of citium|chrysippus|hecato)/;
const STOIC_TITLE = /(meditations|enchiridion|encheiridion|\bstoic|discourses of epictetus|golden sayings|letters? (from a stoic|to lucilius)|epistulae morales|de ira|on the shortness of life|on benefits|of a happy life)/;

const PHIL_AUTHOR = /(plato|aristotle|\bkant\b|descartes|spinoza|\bhume\b|\blocke\b|nietzsche|schopenhauer|john stuart mill|francis bacon|\bhegel\b|hobbes|berkeley|leibniz|plotinus|boethius|montaigne|rousseau|voltaire|\bcicero|lucretius|confucius|lao|\bkempis)/;
const RELIGION = /(bible|gospel|testament|scripture|sermon|theolog|catechism|saint |\bst\.? |apostle|psalm|prayer|devotion|\bchrist\b|christian|church|\bkoran|qur'?an|talmud|torah|buddhis|hindu|\bveda|upanishad|pilgrim's progress|imitation of christ|confessions of|city of god|summa )/;

const KNOWLEDGE = [
  ['Mathematics', /(mathematic|geometry|algebra|arithmetic|calculus|theorem|\beuclid)/],
  ['Science & Nature', /(\bscience|physics|chemistry|astronom|biolog|geolog|botan|zoolog|natural history|evolution|\bdarwin|origin of species|\bnature of|electric|\bplants?\b|insects?|birds of)/],
  ['Law', /(\blaw\b|laws of|jurisprudence|constitution|legal|statute|\bcode of|rights of)/],
  ['Politics & Economics', /(politic|econom|wealth of nations|government|republic of|commerce|\btrade\b|socialism|capital|democracy|the state\b|liberty)/],
  ['History', /(history of|a history|chronicle|\bannals|the \w+ war\b|decline and fall|conquest of|reign of|ancient |medieval|middle ages|revolution of|battle of)/],
  ['Biography & Memoir', /(life of|lives of|biograph|autobiograph|\bmemoir|reminiscence|recollections|diary of|journal of|letters of)/],
  ['Travel & Geography', /(travels?|voyage|journey|expedition|wanderings|a visit to|across |geograph|guide to|\bhandbook|through the|in search of|descriptive)/],
  ['Arts & Music', /(\bmusic|\bopera|symphony|painting|\bpainters?|sculpture|architect|\bart of|fine arts|drawing|the theatre)/],
  ['Language & Reference', /(dictionary|grammar|\blexicon|vocabulary|encyclop|index of|a manual|phrase book|handbook of|etymolog|pronunciation)/],
  ['Mythology & Folklore', /(mytholog|\bmyths?\b|\blegend|folk-?lore|\bsaga|norse|the gods|fairy mythology|heroes of)/]
];

const GENRE = [
  ["Children's & Fairy Tales", /(fairy|nursery|for (boys|girls|children)|children's|a child's|mother goose|\bnursery|bedtime)/],
  ['Mystery & Detective', /(mystery|myster|detective|\bmurder|\bcrime\b|sherlock|the clue|\bthief|\bcase of|secret of the)/],
  ['Horror & Gothic', /(ghost|\bhorror|vampire|haunted|gothic|dracula|frankenstein|weird tales|\bterror|the uncanny|supernatural)/],
  ['Adventure', /(adventure|treasure|\bpirate|castaway|shipwreck|\bquest\b|lost world|robinson crusoe|wild|frontier|\bjungle)/],
  ['Satire & Humor', /(satire|\bhumou?r|comic|\bjest|\bwit\b|burlesque|parody|nonsense|funny)/],
  ['Poetry', /(poems?|poetry|\bverse|ballads?|sonnets?|\bodes?\b|rhymes?|lyrics of|the song of)/],
  ['Drama & Plays', /(a play|\bplays\b|traged|comed|\bdrama|in \w+ acts|the tragical)/],
  ['Short Stories', /(short stories|\btales\b|stories of|a collection of|sketches)/],
  ['Essays & Letters', /(essays?|\bletters\b|discourse on|a treatise|reflections|aphorisms|meditations on)/],
  ['Romance', /(romance|\blove\b|the bride|\bwooing|a heart|sweetheart|betrothed|courtship)/]
];

const SUBJECT = { r: 'Medicine & Health', s: 'Agriculture, Hunting & Fishing', u: 'Military Science', v: 'Naval Science', g: 'Travel & Geography' };
const TRADITION = { pa: 'Greek & Latin Classics', pq: 'French Literature', pt: 'German Literature', pg: 'Russian Literature', pn: 'English & American Literature', p: 'English & American Literature' };

const ITALIAN_SPANISH = /(\bdante|boccaccio|petrarch|manzoni|cervantes|don quixote|garc[ií]a|lope de|cald[eé]ron|g[oó]ngora|unamuno|p[eé]rez|\bital(y|ian)|spanish|castil|\bse[nñ]or|\bdon \w+ (de|y) )/;

function categorize(it) {
  const t = String(it.t || '').toLowerCase(), a = String(it.a || '').toLowerCase(), both = t + ' • ' + a, code = lcc(it);

  if (/index of the project gutenberg/.test(t)) return 'Language & Reference';
  const senecaDrama = /\bseneca\b/.test(a) && /(traged|medea|thyestes|hercules|phaedra|oedipus|agamemnon|daughters of troy|octavia|apocolocyntosis)/.test(t);
  if (!senecaDrama && (STOIC_AUTHOR.test(a) || STOIC_TITLE.test(t))) return 'Stoicism';
  if (RELIGION.test(both)) return 'Religion & Theology';
  if (PHIL_AUTHOR.test(a) || /\bphilosoph|\bethics\b|metaphysic|\blogic\b|epistemolog|the republic|nicomachean/.test(t)) return 'Philosophy (other)';

  // Subject-only collections map straight across (with a couple of refinements).
  if (SUBJECT[code]) {
    if (/cook|recipe|cookery|household|home-?making|the kitchen|housekeeping/.test(t)) return 'Cookery & Home';
    if (code === 'g' && /history of|conquest of|the \w+ war\b/.test(t)) return 'History';
    return SUBJECT[code];
  }

  for (const [cat, re] of KNOWLEDGE) if (re.test(both)) return cat;
  if (/cook|recipe|cookery|the kitchen/.test(t)) return 'Cookery & Home';
  for (const [cat, re] of GENRE) if (re.test(t)) return cat;

  // Language tradition fallback.
  if (code === 'pq') return ITALIAN_SPANISH.test(both) ? 'Italian & Spanish Literature' : 'French Literature';
  return TRADITION[code] || 'English & American Literature';
}

module.exports = { categorize, CATEGORIES };
