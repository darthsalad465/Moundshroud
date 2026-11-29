// Every download Moundshroud needs or ships, in one place.
//
// Two readers use this list: scripts/update-readme.js writes it into README.md (for GitHub), and lib/store.js
// writes it as a note the first time the app starts on a PC (Notes tab). Keeping both in one file means a new
// component only has to be added here.
//
// Each entry is { name, url, detail }. `detail` says what the component is for, not how to install it.

const REQUIRED = [
  { name: 'Node.js LTS', url: 'https://nodejs.org/en/download', detail: 'Runs the local server the app window talks to. Tested with Node.js 24.' },
  { name: 'Microsoft Edge', url: 'https://www.microsoft.com/edge', detail: 'Shows the app window. Already present on Windows 10 and 11.' },
  { name: 'Ollama', url: 'https://ollama.com/download', detail: 'Runs the AI models on this PC. Setup installs the app’s own copy (about 1 GB).' },
  { name: 'Qwen 3.5 0.8B', url: 'https://ollama.com/library/qwen3.5', detail: 'The starter chat model that still answers on a small PC (about 0.6 GB).' },
  { name: 'Qwen 3.5 2B', url: 'https://ollama.com/library/qwen3.5', detail: 'The second starter model: better answers, still light (about 1.4 GB).' },
  { name: 'Kiwix tools (kiwix-serve)', url: 'https://download.kiwix.org/release/kiwix-tools/kiwix-tools_win-x86_64-3.8.1.zip', detail: 'Opens downloaded offline books (.zim). Without it no library book can be read (17 MB).' },
  { name: 'LibreOffice', url: 'https://www.libreoffice.org/download/download-libreoffice/', detail: 'Creates, converts and edits Word, Excel, PowerPoint, PDF and older document formats.' },
  { name: 'Python 3.10 or newer', url: 'https://www.python.org/downloads/', detail: 'Only for the optional MusicGen, Respan Gateway and song-tool installers.' },
];

const INCLUDED = [
  { group: 'Programs and engines', name: 'Tor Browser', url: 'https://www.torproject.org/download/', detail: 'Private browsing from the 🧅 Tor button; checked against the Tor Project’s published fingerprint (about 121 MB).' },
  { group: 'Programs and engines', name: 'Godot 4.7', url: 'https://godotengine.org/download/windows/', detail: 'Game Studio’s engine, kept in engines\\godot.' },
  { group: 'Programs and engines', name: 'Godot export templates', url: 'https://godotengine.org/download/', detail: 'Let Game Studio export a finished game.' },
  { group: 'Programs and engines', name: 'Stockfish 19', url: 'https://stockfishchess.org/download/', detail: 'Full-strength chess play and analysis (78 MB).' },
  { group: 'Programs and engines', name: 'Kiwix', url: 'https://www.kiwix.org/', detail: 'The reader behind Library, Search and the AI’s offline answers.' },
  { group: 'Programs and engines', name: 'CyberChef', url: 'https://github.com/gchq/CyberChef', detail: 'The data-transformation toolbox in Cyber (about 80 MB).' },
  { group: 'Programs and engines', name: 'stable-diffusion.cpp (sd-cli)', url: 'https://github.com/leejet/stable-diffusion.cpp', detail: 'The program that makes pictures and video clips on this PC (about 28 MB).' },
  { group: 'Programs and engines', name: 'FFmpeg', url: 'https://ffmpeg.org/download.html', detail: 'Sound and video conversion in Tools › Converter, from imageio-ffmpeg.' },
  { group: 'Search tools', name: 'ripgrep (rg)', url: 'https://github.com/BurntSushi/ripgrep', detail: 'Fast text search in engines\\micro.' },
  { group: 'Search tools', name: 'fd', url: 'https://github.com/sharkdp/fd', detail: 'Fast file discovery in engines\\micro.' },
  { group: 'Search tools', name: 'jq', url: 'https://jqlang.github.io/jq/', detail: 'JSON querying in engines\\micro and the Whole-PC shell.' },
  { group: 'Search tools', name: 'sd', url: 'https://github.com/chmln/sd', detail: 'Find-and-replace on text in engines\\micro.' },
  { group: 'Voices and speech', name: 'Piper', url: 'https://github.com/rhasspy/piper', detail: 'The on-device text-to-speech engine.' },
  { group: 'Voices and speech', name: 'Piper voices', url: 'https://huggingface.co/rhasspy/piper-voices', detail: 'The read-aloud voices in piper\\voices; more can be downloaded from Stock up.' },
  { group: 'Voices and speech', name: 'Whisper (ggml base.en)', url: 'https://huggingface.co/ggerganov/whisper.cpp', detail: 'Voice typing and Ctrl+Alt+V, in voice\\ggml-base.en.bin (about 142 MB).' },
  { group: 'AI models', name: 'SDXL-Turbo', url: 'https://huggingface.co/stabilityai/sdxl-turbo', detail: 'Studio › AI art and the pixel-art tool (about 6.5 GB, or 3.9 GB once compacted).' },
  { group: 'AI models', name: 'MusicGen-small', url: 'https://huggingface.co/facebook/musicgen-small', detail: '“Compose from words” in the Music studio (about 2.4 GB, then 1.2 GB).' },
  { group: 'AI models', name: 'Wan 2.1 (1.3B)', url: 'https://huggingface.co/Comfy-Org/Wan_2.1_ComfyUI_repackaged', detail: 'Studio › AI art › Video, through the same sd-cli program (about 6.7 GB).' },
  { group: 'Books and data', name: 'Kiwix books (.zim)', url: 'https://library.kiwix.org/', detail: 'Wikipedia, Stack Exchange, manuals and classics in nomad\\library; chosen in Prepare › Stock up.' },
  { group: 'Books and data', name: 'Music library', url: 'https://archive.org/details/audio', detail: 'Public-domain and Creative Commons recordings in web\\music, with their sources recorded.' },
  { group: 'Books and data', name: 'King James Bible', url: 'https://www.gutenberg.org/ebooks/10', detail: 'The KJV with the Apocrypha, in web\\data\\bible-kjv.json.' },
  { group: 'Books and data', name: 'World English Bible', url: 'https://ebible.org/web/', detail: 'The WEB Catholic edition, in web\\data\\bible-web.json.' },
  { group: 'Books and data', name: 'The OPSEC Bible', url: 'http://gdatura24gtdy23lxd7ht3xzx6mi7mdlkabpvuefhrjn4t5jduviw5ad.onion/Nowhere/The-OPSEC-Bible', detail: 'Privacy and anonymity tutorials by the Nowhere community, public domain (CC0), about 240 MB in data\\opsec-bible. Downloaded from the Library card, from the GitHub copy or the official onion source through Tor.' },
  { group: 'Books and data', name: 'Christian texts', url: 'https://www.ccel.org/', detail: 'The Church Fathers, Aquinas, the Catholic Encyclopedia and more, in data\\christian-texts (sources in its _sources.json).' },
  { group: 'Books and data', name: 'Natural Earth and city data', url: 'https://www.naturalearthdata.com/', detail: 'The offline 3D Globe’s map and city data in web\\vendor\\globe.' },
  { group: 'Bundled libraries', name: 'Mermaid', url: 'https://mermaid.js.org/', detail: 'Diagrams in notes and documents.' },
  { group: 'Bundled libraries', name: 'math.js', url: 'https://mathjs.org/', detail: 'Calculator and unit maths.' },
  { group: 'Bundled libraries', name: 'MapLibre GL JS', url: 'https://maplibre.org/', detail: 'The 3D Globe renderer.' },
  { group: 'Bundled libraries', name: 'Pyodide', url: 'https://pyodide.org/', detail: 'Python that runs in the page, for the offline coding sandbox.' },
  { group: 'Bundled libraries', name: 'sql.js', url: 'https://sql.js.org/', detail: 'SQLite in the page, for the SQL shell and data tools.' },
  { group: 'Bundled libraries', name: 'wavesurfer.js', url: 'https://wavesurfer.xyz/', detail: 'Waveforms for the music and voice players.' },
  { group: 'Bundled libraries', name: 'Tonal', url: 'https://tonaljs.github.io/', detail: 'Music theory behind the music tools.' },
  { group: 'Bundled libraries', name: 'Turf.js', url: 'https://turfjs.org/', detail: 'Map calculations in the Globe.' },
  { group: 'Bundled libraries', name: 'chrono-node', url: 'https://github.com/wanasit/chrono', detail: 'Reads dates out of ordinary sentences.' },
  { group: 'Bundled libraries', name: 'astronomy-engine', url: 'https://github.com/cosinekitty/astronomy', detail: 'The Sky chart’s positions.' },
  { group: 'Bundled libraries', name: 'abcjs', url: 'https://abcjs.net/', detail: 'Music notation in the music tools.' },
  { group: 'Bundled libraries', name: 'Readability.js', url: 'https://github.com/mozilla/readability', detail: 'Turns a web page into readable text in the Browser.' },
  { group: 'Bundled libraries', name: 'micro libraries', url: 'https://github.com/joewalnes/codejar', detail: 'The small single-purpose libraries in web\\vendor\\micro (CodeJar, js-yaml, fflate, diff, exifr and others).' },
];

/* one entry: - **Name** — detail · <url> */
const line = item => '- **[' + item.name + '](' + item.url + ')** — ' + item.detail;

function readmeSection() {
  const groups = [];
  for (const item of INCLUDED) {
    if (!groups.length || groups[groups.length - 1].name !== item.group) groups.push({ name: item.group, items: [] });
    groups[groups.length - 1].items.push(item);
  }
  return [
    '## Downloads',
    '',
    'Everything below is a download. The first list is what makes the app run acceptably; the second is what the app already contains on this PC (some of it arrived during setup, some from **Prepare → Stock up**, and it can all be removed and fetched again there). Name links go to the project that publishes each component; its licence and terms are its own.',
    '',
    '### Needed to run acceptably',
    '',
    REQUIRED.map(line).join('\n'),
    '',
    '### Included with the app',
    '',
    ...groups.map(g => '**' + g.name + '**\n\n' + g.items.map(line).join('\n') + '\n'),
    '> Other books, models and voices can be added later from **Prepare → Stock up**. Offline books come from [library.kiwix.org](https://library.kiwix.org/), voices and models from [Hugging Face](https://huggingface.co/), and engines from their GitHub releases.',
  ].join('\n');
}

function noteMarkdown() {
  const groups = [];
  for (const item of INCLUDED) {
    if (!groups.length || groups[groups.length - 1].name !== item.group) groups.push({ name: item.group, items: [] });
    groups[groups.length - 1].items.push(item);
  }
  return [
    '# Moundshroud downloads and components',
    '',
    'This note was written once, the first time Moundshroud started on this PC. It lists every download the app needs and every download it already contains, so you can see what came from where. Delete it whenever you like; it is not written again.',
    '',
    '## Needed to run acceptably',
    '',
    REQUIRED.map(line).join('\n'),
    '',
    '## Included with the app',
    '',
    ...groups.map(g => '### ' + g.name + '\n\n' + g.items.map(line).join('\n') + '\n'),
    '## Adding more',
    '',
    'Open **Prepare → Stock up** to add or re-download books, models, voices and engines. Offline books come from [library.kiwix.org](https://library.kiwix.org/), voices and models from [Hugging Face](https://huggingface.co/), engines from their GitHub releases. The same list is in the README on GitHub.',
  ].join('\n');
}

module.exports = { REQUIRED, INCLUDED, readmeSection, noteMarkdown };
