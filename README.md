# Moundshroud

**Cross-platform Private Offline AI Desktop App for Windows, Linux, and macOS (v2.1.1).**

- **Windows 10 / 11 (x64):** Download `Moundshroud-Setup-2.1.1.exe` (or zero-install `Moundshroud-Portable-2.1.1.exe`) from [GitHub Releases](https://github.com/darthsalad465/Moundshroud/releases/latest).
- **Linux (x64 — Ubuntu, Debian, Fedora, Arch, Mint, openSUSE & more):** Download `.AppImage`, `.deb`, `.rpm`, or `.tar.gz` from [GitHub Releases](https://github.com/darthsalad465/Moundshroud/releases/latest), or run from source with `./setup.sh && ./open-moundshroud.sh`.
- **macOS (Apple Silicon `arm64` & Intel `x64`):** Download `Moundshroud-2.1.1-mac-arm64.dmg` or `Moundshroud-2.1.1-mac-x64.dmg` from [GitHub Releases](https://github.com/darthsalad465/Moundshroud/releases/latest).

Moundshroud brings local AI, post-quantum encrypted multi-user collaboration, research tools, creative studios, and everyday utilities into one standalone desktop app (`app://moundshroud/`). On first launch it fetches its own copy of Ollama, the small Qwen 3.5 model family, and the offline library reader so local AI chat and offline knowledge work out of the box. Online services are strictly optional and controlled by built-in **App Offline Lockdown** and **PC Total Air-Gap** kill switches.

### What's New in v2.1.1
- Fix standalone Windows edition startup by including the desktop request bridge in their installers.

### What's New in v2.1.0
- Browse 90 hosted model routes across 11 providers, with MiniMax M3.1 Flash and DeepSeek V4.1 Flash at the top of the model picker.
- Run multiple models together in Agent Team or mcode Swarm. In mcode, select the featured pair with `/swarm use featured`, the full catalog with `/swarm use all`, or add individual models with `/swarm add-models`.

### What's New in v2.0.0
- **Windows, Linux & macOS Native Support:** Full feature parity across all three operating systems (OS keyring/DPAPI/Keychain secrets, native PC controls, freedesktop/macOS autostart, native sandboxing, and automated CI builds for `.exe`, `.AppImage`, `.deb`, `.rpm`, `.tar.gz`, and `.dmg`).
- **Multi-User Workspace (Signal-Grade Post-Quantum Encryption):** Real-time collaborative coding & chat rooms across Windows, Linux, and macOS protected by hybrid **ML-KEM-1024 + X25519** key exchange, **per-message HMAC-SHA256 symmetric ratcheting** (forward secrecy), and 20-digit Safety Numbers.
- **MoundLounge (Encrypted Discord-Style Social, Voice & Screen Share):** Separate 4-column social hangout under **Chat → Lounge** with Direct Messages, Saved Group Chats, Temporary Invite-Code Rooms (burning from RAM on exit), peer-to-peer WebRTC voice & screen sharing, emoji reactions, live polls, encrypted image drops, Verified Friends (zero central server), and hideable/rotatable/stealth cryptographic IDs.
- **Built-In Tailscale & 100% Offline Wi-Fi Mesh:** Connect via Tailscale VPN (including bundled userspace `tailscaled`) or direct local Wi-Fi/LAN (`MS2D.` invites) in both **Multi-User Workspace** and **MoundLounge** — with automatic Tailscale peer routing when clicking chats in Tailscale mode.
- **MoundHub Collaborators & Ultra-Secure GitHub Push:** Save any Multi-User Workspace project locally to **MoundHub** with automatic contributor tracking, OS-encrypted GitHub token storage, MoundShell `git collaborators` / `git push --github` commands, and automatic privacy-preserving `Co-authored-by:` noreply attribution.

> **Launch tip (Windows):** If Moundshroud does not open on the first try, wait a few seconds and try launching it **two more times**. If it still will not open, run `Setup-Moundshroud.bat` again and follow the troubleshooting steps below.

<!-- BEGIN GENERATED APP REFERENCE -->
## Live app reference

- **App version:** 2.1.1
- **In-app Guide last updated:** 2026-12-09

### Main sections

- Today
- News
- Chat
- 3D Brain
- 3D Globe
- Browser
- Calendar
- Library
- My Files
- Notes
- Mail
- Documents
- Office files
- Calculator
- Scanner
- Meeting notes
- Reminders & timers
- Clipboard
- Study
- Languages
- Writing
- Practice
- Teach me
- Sky
- Lab
- Quantum
- Studio
- Cyber
- Tools
- Prepare
- Kitchen
- Garden
- Money
- Journal
- Albums
- Games
- Music
- Radio
- TV
- Photos
- Spiritual
- App map
- Guide
- Edit the app
- Coding

> This section is generated from the app version, navigation, and Guide metadata whenever a release is built or code is pushed to GitHub. Edit the surrounding README sections for setup, privacy, and feature explanations.
<!-- END GENERATED APP REFERENCE -->

## What’s included

Moundshroud opens to **Today**. Its main areas include:

- **Chat:** local-model chat, saved conversations, Agent, Swarm, Debate, and other assistant modes. Chat can search selected files and installed offline libraries. Optional web search and online models require you to enable internet access.
- **Research and work:** News, Browser, Library, Notes, Files, Mail, Documents, Office Files, Calendar, Reminders, Clipboard, Calculator, Scanner, and Meeting Notes.
- **Learning:** Study cards and quizzes, Languages, Writing, Practice, Teach Me, Lab, and the searchable Guide.
- **Maps and science:** interactive 3D Brain, 3D Globe, and Sky chart. The Globe includes offline map data plus optional online map tiles and live data layers.
- **Creative tools:** Studio, music tools, games, photos and albums, radio, TV, and story creation. Some generation tools require their optional model or engine to be installed.
- **Personal and preparedness:** Kitchen, Garden, Money, Journal, Health, Spiritual, and preparedness planning.
- **Development and utility:** Tools, App Map, Edit the app, and Coding. Edit the app works on Moundshroud’s own source files; Coding opens a folder you choose on this PC.

The exact tabs and available features can change by version. The in-app **Guide**, **App Map**, and **Settings → Run a self-test** are the best places to check what is available in your copy.

<!-- BEGIN GENERATED DOWNLOADS -->
## Downloads

Everything below is a download. The first list is what makes the app run acceptably; the second is what the app already contains on this PC (some of it arrived during setup, some from **Prepare → Stock up**, and it can all be removed and fetched again there). Name links go to the project that publishes each component; its licence and terms are its own.

### Needed to run acceptably

- **[Node.js LTS](https://nodejs.org/en/download)** — Runs the local server the app window talks to. Tested with Node.js 24.
- **[Microsoft Edge](https://www.microsoft.com/edge)** — Shows the app window. Already present on Windows 10 and 11.
- **[Ollama](https://ollama.com/download)** — Runs the AI models on this PC. Setup installs the app’s own copy (about 1 GB).
- **[Qwen 3.5 0.8B](https://ollama.com/library/qwen3.5)** — The starter chat model that still answers on a small PC (about 0.6 GB).
- **[Qwen 3.5 2B](https://ollama.com/library/qwen3.5)** — The second starter model: better answers, still light (about 1.4 GB).
- **[Kiwix tools (kiwix-serve)](https://download.kiwix.org/release/kiwix-tools/kiwix-tools_win-x86_64-3.8.1.zip)** — Opens downloaded offline books (.zim). Without it no library book can be read (17 MB).
- **[LibreOffice](https://www.libreoffice.org/download/download-libreoffice/)** — Creates, converts and edits Word, Excel, PowerPoint, PDF and older document formats.
- **[Python 3.10 or newer](https://www.python.org/downloads/)** — Only for the optional MusicGen, Respan Gateway and song-tool installers.

### Included with the app

**Programs and engines**

- **[Tor Browser](https://www.torproject.org/download/)** — Private browsing from the 🧅 Tor button; checked against the Tor Project’s published fingerprint (about 121 MB).
- **[Godot 4.7](https://godotengine.org/download/windows/)** — Game Studio’s engine, kept in engines\godot.
- **[Godot export templates](https://godotengine.org/download/)** — Let Game Studio export a finished game.
- **[Stockfish 19](https://stockfishchess.org/download/)** — Full-strength chess play and analysis (78 MB).
- **[Kiwix](https://www.kiwix.org/)** — The reader behind Library, Search and the AI’s offline answers.
- **[CyberChef](https://github.com/gchq/CyberChef)** — The data-transformation toolbox in Cyber (about 80 MB).
- **[stable-diffusion.cpp (sd-cli)](https://github.com/leejet/stable-diffusion.cpp)** — The program that makes pictures and video clips on this PC (about 28 MB).
- **[FFmpeg](https://ffmpeg.org/download.html)** — Sound and video conversion in Tools › Converter, from imageio-ffmpeg.

**Search tools**

- **[ripgrep (rg)](https://github.com/BurntSushi/ripgrep)** — Fast text search in engines\micro.
- **[fd](https://github.com/sharkdp/fd)** — Fast file discovery in engines\micro.
- **[jq](https://jqlang.github.io/jq/)** — JSON querying in engines\micro and the Whole-PC shell.
- **[sd](https://github.com/chmln/sd)** — Find-and-replace on text in engines\micro.

**Voices and speech**

- **[Piper](https://github.com/rhasspy/piper)** — The on-device text-to-speech engine.
- **[Piper voices](https://huggingface.co/rhasspy/piper-voices)** — The read-aloud voices in piper\voices; more can be downloaded from Stock up.
- **[Whisper (ggml base.en)](https://huggingface.co/ggerganov/whisper.cpp)** — Voice typing and Ctrl+Alt+V, in voice\ggml-base.en.bin (about 142 MB).

**AI models**

- **[SDXL-Turbo](https://huggingface.co/stabilityai/sdxl-turbo)** — Studio › AI art and the pixel-art tool (about 6.5 GB, or 3.9 GB once compacted).
- **[MusicGen-small](https://huggingface.co/facebook/musicgen-small)** — “Compose from words” in the Music studio (about 2.4 GB, then 1.2 GB).
- **[Wan 2.1 (1.3B)](https://huggingface.co/Comfy-Org/Wan_2.1_ComfyUI_repackaged)** — Studio › AI art › Video, through the same sd-cli program (about 6.7 GB).

**Books and data**

- **[Kiwix books (.zim)](https://library.kiwix.org/)** — Wikipedia, Stack Exchange, manuals and classics in nomad\library; chosen in Prepare › Stock up.
- **[Music library](https://archive.org/details/audio)** — Public-domain and Creative Commons recordings in web\music, with their sources recorded.
- **[King James Bible](https://www.gutenberg.org/ebooks/10)** — The KJV with the Apocrypha, in web\data\bible-kjv.json.
- **[World English Bible](https://ebible.org/web/)** — The WEB Catholic edition, in web\data\bible-web.json.
- **[The OPSEC Bible](http://gdatura24gtdy23lxd7ht3xzx6mi7mdlkabpvuefhrjn4t5jduviw5ad.onion/Nowhere/The-OPSEC-Bible)** — Privacy and anonymity tutorials by the Nowhere community, public domain (CC0), about 240 MB in data\opsec-bible. Downloaded from the Library card, from the GitHub copy or the official onion source through Tor.
- **[Christian texts](https://www.ccel.org/)** — The Church Fathers, Aquinas, the Catholic Encyclopedia and more, in data\christian-texts (sources in its _sources.json).
- **[Natural Earth and city data](https://www.naturalearthdata.com/)** — The offline 3D Globe’s map and city data in web\vendor\globe.

**Bundled libraries**

- **[Mermaid](https://mermaid.js.org/)** — Diagrams in notes and documents.
- **[math.js](https://mathjs.org/)** — Calculator and unit maths.
- **[MapLibre GL JS](https://maplibre.org/)** — The 3D Globe renderer.
- **[Pyodide](https://pyodide.org/)** — Python that runs in the page, for the offline coding sandbox.
- **[sql.js](https://sql.js.org/)** — SQLite in the page, for the SQL shell and data tools.
- **[wavesurfer.js](https://wavesurfer.xyz/)** — Waveforms for the music and voice players.
- **[Tonal](https://tonaljs.github.io/)** — Music theory behind the music tools.
- **[Turf.js](https://turfjs.org/)** — Map calculations in the Globe.
- **[chrono-node](https://github.com/wanasit/chrono)** — Reads dates out of ordinary sentences.
- **[astronomy-engine](https://github.com/cosinekitty/astronomy)** — The Sky chart’s positions.
- **[abcjs](https://abcjs.net/)** — Music notation in the music tools.
- **[Readability.js](https://github.com/mozilla/readability)** — Turns a web page into readable text in the Browser.
- **[micro libraries](https://github.com/joewalnes/codejar)** — The small single-purpose libraries in web\vendor\micro (CodeJar, js-yaml, fflate, diff, exifr and others).

> Other books, models and voices can be added later from **Prepare → Stock up**. Offline books come from [library.kiwix.org](https://library.kiwix.org/), voices and models from [Hugging Face](https://huggingface.co/), and engines from their GitHub releases.
<!-- END GENERATED DOWNLOADS -->

## Privacy and internet access

Moundshroud is designed to work offline, but not every feature is offline. Local chat uses Ollama and a model installed on this PC. Offline books and other large resources must be downloaded before they can be used. News refresh, web search, online AI providers, mail connections, Lichess, map tiles, live Globe layers, and downloads need internet access.

Internet features are controlled in Settings. Review each feature before enabling it: requests to an online provider may include the information needed for that feature. Moundshroud does not automatically upload your entire notes, files, or Password Vault to an AI provider. Content you submit, attach, or ask an AI feature to process may be sent to the selected online provider. The Password Vault is encrypted locally, and its contents are not shown to Chat.

## Requirements

- Windows 10 or Windows 11, 64-bit.
- Node.js LTS. The server has no npm package-install step; the repository is tested with Node.js 24.
- Microsoft Edge for the app window.
- An internet connection during setup, to fetch the app's own Ollama and the small Qwen 3.5 models (0.8B and 2B). After that, AI chat runs on this PC and nothing else has to be installed.
- Enough disk space for the models and optional offline libraries you choose. These downloads can be many gigabytes.

LibreOffice and additional local engines enable some optional features. Setup can offer Kiwix, which is needed to read downloaded `.zim` offline books. Optional components can also be installed later from the relevant app section or setup scripts. Every required and included download is listed, with a link for each, under [Downloads](#downloads).

## Install and open

### Packaged release

1. Extract the program archive and the matching data archive into the **same folder**. Do not run Moundshroud from inside a ZIP file.
2. Run `Setup-Moundshroud.bat` and follow its prompts. It checks for Node.js, downloads the app's own Ollama and the small Qwen 3.5 models, can fetch Kiwix, and creates a Moundshroud shortcut.
3. Open Moundshroud with the desktop or Start menu shortcut, or press **Ctrl+Alt+A**.
4. In the app, open **Settings → Run a self-test** to check the installation.
5. To add offline books and other optional resources, use **Prepare → Stock up** and check the size before downloading.

Setup is safe to run again: it checks what is already installed and offers to fill in missing components.

### Running from a source checkout

Install the requirements above, then open PowerShell in the project folder and run:

```powershell
.\open-moundshroud.ps1
```

That launcher starts the local server if needed and opens the app window. To start only the server for development, run `node server.js`; the default address is `http://127.0.0.1:47231`. The server listens on loopback. You can set `MOUNDSHROUD_PORT` to use another port.

## First steps

1. Open **Settings** to review privacy, internet access, appearance, and AI choices.
2. Confirm Ollama is running and that a model is installed. The installer’s small starter model is a good baseline; larger models need more memory and may run more slowly.
3. Run the self-test from **Settings → Backup & data** after setup or an update.
4. Make a backup in **Settings → Backup & data**. You can also check a backup archive there without restoring it.
5. Press **Ctrl+K** to search chats, notes, files, library content, app pages, and commands.
6. Press **F1** to open the Guide or use the walkthroughs in Settings.

## Multiplayer coding workspace

Open **Chat → Multiplayer workspace**, enter your display name, and choose **Host a room**. Share the room code privately. Participants paste the same code into **Join room**. The default limit is 128 people including the host.

**Room chat** shows names, typing activity, human messages, and labeled model replies. Use replies and file attachments to keep context, and mark a message as an idea, task, or decision. **Ask my model in chat** runs an installed Ollama model on your device and posts its reply to the room. The private draft assistant and JavaScript or Python run output stay on your device unless you explicitly share a draft.

**Analytics** shows contributor activity, model replies, tasks, decisions, edits, conflicts, and the most-edited files. It includes open tasks from recent chat with links back to their messages. **Project map** groups files by folder and shows detected references and dependents. Select a file to open it or discuss it in chat. The active room retains up to 140 recent messages, subject to its size limit. Encrypted project exports save the files.

The group can edit up to 24 text files with a combined limit of 300 KB. Independent changes to the same file merge automatically. When edits overlap, the editor keeps the local draft and shows the shared version for comparison. Use **Export encrypted project** before closing the app if you want to reopen the project later. Save the displayed recovery key separately from the project file.

Rooms use an invitation-authenticated ML-KEM-768 key exchange with AES-256-GCM for project contents. Each room update is encrypted once, with its key wrapped separately for each recipient. Exports use AES-256-GCM with a separately generated recovery key. The desktop build includes the required cryptography. A source checkout needs Node 24.7 or newer for room connections.

The host can use a temporary Cloudflare tunnel, which exposes only a dedicated encrypted-message relay. For a stable endpoint, run `node lib/collab-relay.js` behind an HTTPS reverse proxy. It binds to `127.0.0.1:8787` by default. A self-hosted relay can use `MOUNDSHROUD_COLLAB_MAX_PARTICIPANTS` to allow up to 256 people per room. Enter the public HTTPS origin under **Relay settings**, or set `MOUNDSHROUD_COLLAB_RELAY` before launching the app. A guest only needs the invitation code. App Offline Lockdown ends the connection.

## Moundshroud Code swarm

Launch `mcode --dir C:\work\your-project` from a terminal. A swarm can mix installed local models with hosted models that support tool calling.

Set your provider API keys in the terminal environment before launching `mcode`. Run `/swarm providers` to check which keys are configured.

| Provider | Environment variable | Model prefix |
| --- | --- | --- |
| OpenAI | `OPENAI_API_KEY` | `openai/` |
| Anthropic | `ANTHROPIC_API_KEY` | `anthropic/` |
| Google AI Studio | `GEMINI_API_KEY` or `GOOGLE_API_KEY` | `google/` |
| OpenRouter | `OPENROUTER_API_KEY` | `openrouter/` |

The terminal can also use Anthropic, Google, and OpenRouter keys already saved in Moundshroud. Hosted roles send prompts, tool results, and relevant team reports to their configured APIs, which can incur provider charges.

```text
/swarm set planner openai/<model-id>
/swarm set coder anthropic/<model-id>
/swarm set tester google/<model-id>
/swarm job tester Run the regression checks and report any failures
/swarm lead planner
/swarm board
```

Replace each `<model-id>` with a model available to your API account. Type the task into the board, or use `/swarm run <task>` from the regular prompt. The orchestrator drafts a plan, the other roles work in parallel, and the orchestrator integrates and verifies their reports. With `/swarm lead off`, the roles start together and review one another’s reports.

Each card shows the role, model, status, and latest activity. Click a card or use `/swarm view <role>` to inspect one role. Click it again or use `/swarm view all` to return to the overview. Use `/swarm approvals` to review pending tool actions before responding with `/swarm yes <id>` or `/swarm no <id>`. Ctrl+C stops the run. `mcode --demo-swarm` previews the board without calling an API.

## Useful keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+Alt+A` | Open or hide Moundshroud from anywhere in Windows |
| `Ctrl+Alt+Q` | Ask about selected text |
| `Ctrl+Alt+W` | Look up selected text in the offline library |
| `Ctrl+Alt+D` | Define the selected word |
| `Ctrl+Alt+S` | Select an area of the screen and read its text |
| `Ctrl+Alt+N` | Create a quick note or reminder |
| `Ctrl+Alt+V` | Open voice mode |
| `Ctrl+Alt+C` | Open clipboard history, when enabled |
| `Ctrl+Alt+E` | Open emergency cards |
| `Ctrl+K` | Search the app and run commands |
| `Ctrl+N` | Start a new chat |
| `Alt+1`–`Alt+9` | Jump to a tab |
| `F1` | Open the Guide |
| `Esc` | Stop a reply or close the current dialog or panel |

The app’s Guide and Settings list additional shortcuts. Some system-wide shortcuts require the tray helper (`assistant-listener.exe`).

## Data, backups, and recovery

Moundshroud keeps its working data on this PC. The `data` folder stores server-side app data; the Edge app profile stores browser-side preferences and progress. Notes are kept in the location shown by the app. The app’s storage and privacy screens explain these locations and what is included in a backup.

- **Back up everything** creates a ZIP containing supported app data and browser settings. Save a copy somewhere separate, such as an external drive.
- **Check a backup** reads the archive and checks its contents without restoring or changing your current data.
- **Restore from a backup** replaces matching data from that backup. Review the confirmation carefully before proceeding.
- **Code snapshots** are for rolling back changes to the app itself. See `SNAPSHOTS.txt`; these are separate from personal-data backups.

AI models, downloaded libraries, and imported media can be large and may not be included in a full backup. Keep original copies of anything that cannot easily be downloaded again.

## Troubleshooting

### The app window does not appear

If it fails on the first launch, wait a few seconds and try again two more times. Then:

1. Run `Setup-Moundshroud.bat` again and read any messages it reports.
2. Confirm Node.js is installed and Ollama is running if you want local AI.
3. Open Moundshroud from its shortcut or run `open-moundshroud.ps1` from the project folder.
4. Once the app opens, run **Settings → Backup & data → Run a self-test** and review any failed checks.
5. If the problem remains, open **Settings → Problems & crash log** and save the relevant details before asking for help.

### Chat cannot answer

Confirm Ollama is running, a model is installed, and the selected model is available. Local AI quality and speed depend on the chosen model and the PC’s available memory. Online models require internet access and their own provider settings.

### Offline books are missing

Install Kiwix using setup, then download the books you want from **Prepare → Stock up**. The library index and the books themselves are separate downloads.

### Changes to app code are not visible

Changes under `web/` generally appear after reloading the app page. Changes to `server.js` or `lib/` require restarting Moundshroud. **Edit the app** keeps file versions and checks JavaScript syntax before saving; review proposed code before applying it.

## For developers

- `server.js` starts the loopback Node.js server.
- `web/` contains the interface and static assets; most feature code is under `web/js/`.
- `lib/` contains server-side features and local APIs.
- `tests/` contains the project’s automated checks. Run them with `node tests/run.js`; some integration checks require local services or network access.
- No `npm install` is needed for the core server.
- `data/`, browser profiles, downloaded models and libraries, snapshots, and release builds may contain personal or generated data. Review `.gitignore` and the files you plan to share before publishing a copy.
- `make-release.ps1` builds packaged releases. `Setup-Moundshroud.bat` runs `setup.ps1`.
- `node scripts/update-readme.js` refreshes the generated app reference in this README. The release builder runs it automatically, and GitHub Actions runs it after pushes.
- `scripts/check-github-safety.js` checks outgoing pushes and GitHub revisions for private-data paths and common credentials, including private keys and provider tokens. The local push hook is enabled in this checkout; after a fresh clone, run `.\scripts\install-git-safety.ps1` once from PowerShell. Pushes are blocked when the scan finds a problem. GitHub Actions repeats the scan on pushes and pull requests.
- For an additional GitHub-side block on exposed credentials, enable **Secret scanning** and **Push protection** in the repository’s **Settings → Security**. Require the **GitHub safety scan** check in branch protection for pull requests. The hosted scan is a second line of defense; the local hook is what prevents an ordinary push from uploading a flagged change.

## AI-generated code note

LLMs used to generate or modify code for Moundshroud are liable for bugs in the code they produce.

## Legal and privacy

The terminals and every document, name, address and secret inside them are fictional simulations; nothing scans, connects to or attacks a real system, and your data stays on your computer. The full statement is in [`LEGAL.md`](LEGAL.md).

## License

Moundshroud’s source code is distributed under the MIT License; see [`LICENSE`](LICENSE). Downloaded models, libraries, engines, and other third-party components have their own licenses and terms. Check the terms for each component before redistributing it.
