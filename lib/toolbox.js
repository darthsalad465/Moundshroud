// The toolbox: a curated shelf of free and open-source programs that are worth having on a Windows PC,
// kept in Prepare > Stock up so nobody has to search the web for them or risk a look-alike installer site.
//
// Every entry names the project's own home page. When a project publishes a Windows build in its GitHub
// releases, Moundshroud can fetch that exact file for you; otherwise the button opens the project's own
// download page and never a mirror, an advert or a "download manager".
//
// Moundshroud only downloads. It never runs an installer by itself: the files land in nomad\toolbox, and
// you decide when and how to install them.
const fs = require('fs'), path = require('path'), https = require('https'), cp = require('child_process');
const platform = require('./platform');

const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'nomad', 'toolbox');
const UA = 'Mozilla/5.0 (compatible; Moundshroud stock up)';

/* ---------- the catalogue ----------
   group, id, name, desc, licence, home (the project's own page)
   gh + asset: the Windows file in that project's GitHub releases (asset is a pattern matched against the file names)
   url + file: a direct address that does not change between versions
   mb: the usual download size, for the size on the button; left out where it varies a lot */
const T = (group, id, name, desc, licence, home, extra) => Object.assign({ group, id, name, desc, licence, home }, extra || {});
const CATALOG = [
  /* ---------------- everyday essentials ---------------- */
  T('Everyday essentials', 'firefox', 'Firefox', 'A fast, private browser from Mozilla, with strong tracking protection and its own PDF reader.', 'MPL-2.0', 'https://www.mozilla.org/firefox/new/'),
  T('Everyday essentials', 'thunderbird', 'Thunderbird', 'Mozilla’s desktop mail, calendar and newsgroups, with OpenPGP built in.', 'MPL-2.0', 'https://www.thunderbird.net/download/'),
  T('Everyday essentials', 'vlc', 'VLC media player', 'Plays almost any sound or video file, DVD or stream, with no codec packs needed.', 'GPL-2.0', 'https://www.videolan.org/vlc/download-windows.html'),
  T('Everyday essentials', '7zip', '7-Zip', 'The standard free archiver: opens and makes 7z, zip, rar, tar, gz and more, with AES-256 encryption.', 'LGPL-2.1', 'https://www.7-zip.org/download.html'),
  T('Everyday essentials', 'winrar', 'WinRAR', 'The long-standing archive tool, free to try for 40 days; handy when a .rar will not open anywhere else.', 'Trialware', 'https://www.win-rar.com/download.html'),
  T('Everyday essentials', 'sumatrapdf', 'SumatraPDF', 'A tiny, very fast PDF, EPUB, comic and DjVu reader that opens instantly and remembers where you were.', 'GPL-3.0', 'https://www.sumatrapdfreader.org/download-free-pdf-viewer'),
  T('Everyday essentials', 'notepadpp', 'Notepad++', 'A light text editor with tabs, macros, compare and syntax colouring for a hundred languages.', 'GPL-3.0', 'https://notepad-plus-plus.org/downloads/', { gh: 'notepad-plus-plus/notepad-plus-plus', asset: '^npp\\..*\\.Installer\\.x64\\.exe$', mb: 5 }),
  T('Everyday essentials', 'everything', 'Everything', 'Finds any file on your drives as you type, by name, in milliseconds. Replaces Windows search entirely.', 'Freeware', 'https://www.voidtools.com/downloads/'),
  T('Everyday essentials', 'libreoffice', 'LibreOffice', 'The full office suite: documents, spreadsheets, presentations, drawings and databases, and it opens Word files.', 'MPL-2.0', 'https://www.libreoffice.org/download/download-libreoffice/'),
  T('Everyday essentials', 'joplin', 'Joplin', 'Notes and to-dos in Markdown, searchable, with end-to-end encrypted sync you control.', 'AGPL-3.0', 'https://joplinapp.org/download/', { gh: 'laurent22/joplin', asset: '^Joplin-Setup-.*\\.exe$', mb: 180 }),
  T('Everyday essentials', 'calibre', 'Calibre', 'The ebook library: converts between formats, sends books to a reader, and edits metadata.', 'GPL-3.0', 'https://calibre-ebook.com/download_windows64'),
  T('Everyday essentials', 'anki', 'Anki', 'Spaced-repetition flashcards for languages, exams and anything worth remembering.', 'AGPL-3.0', 'https://apps.ankiweb.net/', { gh: 'ankitects/anki', asset: '^anki-.*-win-x64\.msi$', mb: 130 }),
  T('Everyday essentials', 'sharex', 'ShareX', 'Screenshots, screen recording, GIFs, OCR and uploads, all from one hotkey.', 'GPL-3.0', 'https://getsharex.com/', { gh: 'ShareX/ShareX', asset: '^ShareX-.*-setup-x64\.exe$', mb: 9 }),
  T('Everyday essentials', 'powertoys', 'Microsoft PowerToys', 'Microsoft’s own set of Windows extras: window layouts, colour picker, bulk rename, text extractor and more.', 'MIT', 'https://learn.microsoft.com/windows/powertoys/install', { gh: 'microsoft/PowerToys', asset: '^PowerToysUserSetup-.*-x64\\.exe$', mb: 260 }),
  T('Everyday essentials', 'autohotkey', 'AutoHotkey', 'Make any key, hotkey or text shortcut do what you want; the classic Windows automation tool.', 'GPL-2.0', 'https://www.autohotkey.com/', { gh: 'AutoHotkey/AutoHotkey', asset: '^AutoHotkey_.*_setup\\.exe$', mb: 3 }),
  T('Everyday essentials', 'rufus', 'Rufus', 'Writes a Windows or Linux ISO to a USB stick, reliably and quickly. One small portable .exe.', 'GPL-3.0', 'https://rufus.ie/', { gh: 'pbatard/rufus', asset: '^rufus-.*\\.exe$', mb: 5 }),
  T('Everyday essentials', 'ventoy', 'Ventoy', 'Put many ISO files on one USB stick and boot whichever you pick: no reformatting each time.', 'GPL-3.0', 'https://www.ventoy.net/en/download.html', { gh: 'ventoy/Ventoy', asset: '^ventoy-.*-windows\\.zip$', mb: 70 }),

  /* ---------------- media and creativity ---------------- */
  T('Media and creativity', 'obs', 'OBS Studio', 'Records the screen and streams, with scenes, sources and a proper audio mixer.', 'GPL-2.0', 'https://obsproject.com/download', { gh: 'obsproject/obs-studio', asset: '^OBS-Studio-.*-Windows-x64-Installer\.exe$', mb: 150 }),
  T('Media and creativity', 'audacity', 'Audacity', 'Records and edits sound: clean up a recording, cut a track, remove noise.', 'GPL-2.0', 'https://www.audacityteam.org/download/windows/', { gh: 'audacity/audacity', asset: '^audacity-win-.*-x86_64\.msi$', mb: 35 }),
  T('Media and creativity', 'handbrake', 'HandBrake', 'Converts video between formats and squeezes it to a sensible size, with ready-made presets.', 'GPL-2.0', 'https://handbrake.fr/downloads.php', { gh: 'HandBrake/HandBrake', asset: '^HandBrake-.*-x86_64-Win_GUI\\.exe$', mb: 22 }),
  T('Media and creativity', 'shotcut', 'Shotcut', 'A full video editor: timeline, filters, titles and export, with no watermark or account.', 'GPL-3.0', 'https://shotcut.org/download/', { gh: 'mltframework/shotcut', asset: '^shotcut-win64-.*\\.exe$', mb: 120 }),
  T('Media and creativity', 'kdenlive', 'Kdenlive', 'A second strong open video editor, from the KDE project, good for long projects.', 'GPL-2.0', 'https://kdenlive.org/en/download/'),
  T('Media and creativity', 'gimp', 'GIMP', 'The open-source image editor: layers, masks, retouching, batch conversion.', 'GPL-3.0', 'https://www.gimp.org/downloads/'),
  T('Media and creativity', 'krita', 'Krita', 'Painting and drawing made for tablets, with brushes, animation and comic tools.', 'GPL-3.0', 'https://krita.org/en/download/'),
  T('Media and creativity', 'inkscape', 'Inkscape', 'Vector drawing for logos, diagrams, signs and print-ready SVG.', 'GPL-3.0', 'https://inkscape.org/release/'),
  T('Media and creativity', 'blender', 'Blender', '3D modelling, animation, rendering, video editing and compositing in one program.', 'GPL-3.0', 'https://www.blender.org/download/'),
  T('Media and creativity', 'ffmpeg', 'FFmpeg', 'The converter under everything else: turn, cut and compress any audio or video from the command line.', 'LGPL/GPL', 'https://ffmpeg.org/download.html'),
  T('Media and creativity', 'ytdlp', 'yt-dlp', 'Downloads video and audio from thousands of sites, including channels and playlists, for keeping offline.', 'Unlicense', 'https://github.com/yt-dlp/yt-dlp', { gh: 'yt-dlp/yt-dlp', asset: '^yt-dlp\\.exe$', mb: 17 }),
  T('Media and creativity', 'mpv', 'mpv', 'A minimal, very high-quality video player that handles almost any file and 4K smoothly.', 'GPL-2.0', 'https://mpv.io/installation/'),
  T('Media and creativity', 'qbittorrent', 'qBittorrent', 'A clean BitTorrent client with no adverts or bundled extras, and a built-in search.', 'GPL-2.0', 'https://www.qbittorrent.org/download', { gh: 'qbittorrent/qBittorrent', asset: '^qbittorrent_.*_x64_setup\.exe$', mb: 40 }),
  T('Media and creativity', 'musescore', 'MuseScore', 'Writes and prints sheet music, and plays it back with real instrument sounds.', 'GPL-3.0', 'https://musescore.org/en/download'),
  T('Media and creativity', 'lmms', 'LMMS', 'A small music studio: beats, synths and MIDI, for making tracks on a laptop.', 'GPL-2.0', 'https://lmms.io/download'),

  /* ---------------- privacy and encryption ---------------- */
  T('Privacy and encryption', 'keepassxc', 'KeePassXC', 'An offline password database in one encrypted file, with browser fill-in and a strong generator.', 'GPL-2.0', 'https://keepassxc.org/download/', { gh: 'keepassxreboot/keepassxc', asset: '^KeePassXC-.*-x64\.msi$', mb: 40 }),
  T('Privacy and encryption', 'veracrypt', 'VeraCrypt', 'Encrypted containers and whole disks that ask for a password before anything can be read.', 'Apache-2.0', 'https://veracrypt.io/en/Downloads.html', { gh: 'veracrypt/VeraCrypt', asset: '^VeraCrypt[. ]Setup[. ].*\.exe$', mb: 40 }),
  T('Privacy and encryption', 'cryptomator', 'Cryptomator', 'Encrypts files before they go into any cloud drive, so the provider only sees scrambled names.', 'GPL-3.0', 'https://cryptomator.org/downloads/', { gh: 'cryptomator/cryptomator', asset: '^Cryptomator-.*-x64\\.msi$', mb: 40 }),
  T('Privacy and encryption', 'gnupg', 'GnuPG (GPG)', 'Signing and encrypting files and mail with OpenPGP keys; the standard for verifiable downloads.', 'GPL-3.0', 'https://gnupg.org/download/'),
  T('Privacy and encryption', 'signal', 'Signal Desktop', 'Encrypted messaging and calls from your PC, linked to the Signal on your phone.', 'GPL-3.0', 'https://signal.org/download/'),
  T('Privacy and encryption', 'bleachbit', 'BleachBit', 'Cleans caches, logs, cookies and free space, with a preview of exactly what will be deleted.', 'GPL-2.0', 'https://www.bleachbit.org/download/windows'),
  T('Privacy and encryption', 'onionshare', 'OnionShare', 'Shares a file or a small website straight from your PC through a Tor onion address, with no account.', 'GPL-3.0', 'https://onionshare.org/'),
  T('Privacy and encryption', 'tails', 'Tails (USB system)', 'A complete amnesic system on a USB stick: it forgets everything when you unplug it.', 'GPL-3.0', 'https://tails.net/install/'),
  T('Privacy and encryption', 'localsend', 'LocalSend', 'Sends files and text to phones and other PCs over your own Wi-Fi, with no server or account.', 'MIT', 'https://localsend.org/download', { gh: 'localsend/localsend', asset: '^LocalSend-.*-windows-x86-64\\.exe$', mb: 20 }),
  T('Privacy and encryption', 'syncthing', 'Syncthing', 'Keeps a folder the same on two or more computers directly, with no cloud in the middle.', 'MPL-2.0', 'https://syncthing.net/downloads/', { gh: 'syncthing/syncthing', asset: '^syncthing-windows-amd64-.*\\.zip$', mb: 15 }),

  /* ---------------- cyber security toolkit ---------------- */
  T('Cyber security toolkit', 'nmap', 'Nmap + Zenmap', 'The standard port scanner and network mapper, with a graphical front end for beginners.', 'NPSL', 'https://nmap.org/download.html'),
  T('Cyber security toolkit', 'wireshark', 'Wireshark', 'Sees every packet on a connection and reads it in plain language: the first tool in any network investigation.', 'GPL-2.0', 'https://www.wireshark.org/download.html'),
  T('Cyber security toolkit', 'zap', 'OWASP ZAP', 'Finds security problems in a web app you own: crawling, passive checks, active tests and reports.', 'Apache-2.0', 'https://www.zaproxy.org/download/', { gh: 'zaproxy/zaproxy', asset: '^ZAP_.*_Windows\\.exe$', mb: 260 }),
  T('Cyber security toolkit', 'burp', 'Burp Suite Community', 'The free edition of the web proxy used for manual testing: intercept, repeat and compare requests.', 'Freeware', 'https://portswigger.net/burp/communitydownload'),
  T('Cyber security toolkit', 'ghidra', 'Ghidra', 'The NSA’s reverse-engineering suite: decompiles programs so you can read what they really do.', 'Apache-2.0', 'https://ghidra-sre.org/', { gh: 'NationalSecurityAgency/ghidra', asset: '^ghidra_.*_PUBLIC.*\.zip$', mb: 400 }),
  T('Cyber security toolkit', 'x64dbg', 'x64dbg', 'A modern debugger for Windows programs: breakpoints, memory, strings and patching.', 'GPL-3.0', 'https://x64dbg.com/', { gh: 'x64dbg/x64dbg', asset: '^snapshot_.*\\.zip$', mb: 35 }),
  T('Cyber security toolkit', 'dnspy', 'dnSpyEx', 'Opens and steps through .NET programs, and shows the source they were built from.', 'GPL-3.0', 'https://github.com/dnSpyEx/dnSpy', { gh: 'dnSpyEx/dnSpy', asset: '^dnSpy-net-win64\\.zip$', mb: 110 }),
  T('Cyber security toolkit', 'cutter', 'Cutter', 'A friendly interface on the radare2 reverse-engineering engine, with graphs and decompiler.', 'GPL-3.0', 'https://cutter.re/', { gh: 'rizinorg/cutter', asset: '^Cutter-.*-Windows-.*\.zip$', mb: 120 }),
  T('Cyber security toolkit', 'hashcat', 'hashcat', 'Recovers your own lost passwords from hashes using the graphics card; the fastest tool there is.', 'MIT', 'https://hashcat.net/hashcat/', { gh: 'hashcat/hashcat', asset: '^hashcat-.*\\.7z$', mb: 25 }),
  T('Cyber security toolkit', 'johntheripper', 'John the Ripper', 'The classic password-auditing tool, for checking how weak a set of hashes really is.', 'GPL-2.0', 'https://www.openwall.com/john/'),
  T('Cyber security toolkit', 'aircrack', 'Aircrack-ng', 'Audits your own Wi-Fi: captures handshakes and checks the strength of the network password.', 'GPL-2.0', 'https://www.aircrack-ng.org/downloads.html'),
  T('Cyber security toolkit', 'sqlmap', 'sqlmap', 'Finds and proves SQL injection in an application you are allowed to test, with safe defaults.', 'GPL-2.0', 'https://sqlmap.org/'),
  T('Cyber security toolkit', 'metasploit', 'Metasploit Framework', 'The open penetration-testing framework: modules, payloads, sessions and reporting.', 'BSD-3', 'https://www.metasploit.com/download'),
  T('Cyber security toolkit', 'cyberchef', 'CyberChef', 'The “cyber Swiss army knife”: decode, decrypt, hash, parse and transform data in a browser page.', 'Apache-2.0', 'https://gchq.github.io/CyberChef/', { gh: 'gchq/CyberChef', asset: '^CyberChef_.*\\.zip$', mb: 30 }),
  T('Cyber security toolkit', 'mitmproxy', 'mitmproxy', 'A scriptable intercepting proxy: read, change and replay traffic from the command line or its web page.', 'MIT', 'https://mitmproxy.org/'),
  T('Cyber security toolkit', 'fiddler', 'Fiddler Classic', 'A free Windows proxy that shows every request a program makes, and lets you change it.', 'Freeware', 'https://www.telerik.com/download/fiddler'),
  T('Cyber security toolkit', 'volatility', 'Volatility 3', 'Reads a memory image from a Windows PC and recovers processes, connections and evidence.', 'VSL', 'https://www.volatilityfoundation.org/releases'),
  T('Cyber security toolkit', 'exiftool', 'ExifTool', 'Reads and strips the hidden metadata in photos and documents: camera, GPS, author, software.', 'Perl', 'https://exiftool.org/'),
  T('Cyber security toolkit', 'clamav', 'ClamAV', 'The open antivirus engine, for checking files on a machine or a mail server you run.', 'GPL-2.0', 'https://www.clamav.net/downloads'),
  T('Cyber security toolkit', 'systeminformer', 'System Informer', 'A far better Task Manager: processes, handles, network, services and what each program is doing.', 'MIT', 'https://systeminformer.sourceforge.io/', { gh: 'winsiderss/systeminformer', asset: '^systeminformer-.*-setup\\.exe$', mb: 25 }),
  T('Cyber security toolkit', 'sysinternals', 'Sysinternals Suite', 'Microsoft’s own troubleshooting and security tools: Autoruns, Process Explorer, TCPView and dozens more.', 'Freeware', 'https://learn.microsoft.com/sysinternals/downloads/sysinternals-suite'),
  T('Cyber security toolkit', 'kali', 'Kali Linux', 'A complete security-testing system, as a live USB or a virtual machine, from Offensive Security.', 'GPL-3.0', 'https://www.kali.org/get-kali/'),
  T('Cyber security toolkit', 'parrot', 'Parrot OS', 'A second security-focused Linux system, lighter than Kali and good on older hardware.', 'GPL-3.0', 'https://parrotsec.org/download/'),

  /* ---------------- networking and remote access ---------------- */
  T('Networking and remote access', 'putty', 'PuTTY', 'The small SSH and serial terminal every Windows admin ends up needing.', 'MIT', 'https://www.putty.org/'),
  T('Networking and remote access', 'winscp', 'WinSCP', 'Copies files to a server over SFTP, SCP or FTP, with a two-pane view and saved sessions.', 'GPL-3.0', 'https://winscp.net/eng/download.php'),
  T('Networking and remote access', 'filezilla', 'FileZilla Client', 'A quick FTP and SFTP client for moving files to a web host or a home server.', 'GPL-2.0', 'https://filezilla-project.org/download.php?type=client'),
  T('Networking and remote access', 'ipscan', 'Angry IP Scanner', 'Scans a home or office network and lists every device that answers, with names and open ports.', 'GPL-3.0', 'https://angryip.org/download/', { gh: 'angryip/ipscan', asset: '^ipscan-.*\\.exe$', mb: 12 }),
  T('Networking and remote access', 'mremoteng', 'mRemoteNG', 'Keeps every server connection (RDP, SSH, VNC, Telnet) in one window with tabs.', 'GPL-2.0', 'https://mremoteng.org/download', { gh: 'mRemoteNG/mRemoteNG', asset: '^mRemoteNG-Installer-.*\.msi$', mb: 20 }),
  T('Networking and remote access', 'wireguard', 'WireGuard', 'A modern, very fast VPN tunnel, simple enough to set up in a few minutes.', 'GPL-2.0', 'https://www.wireguard.com/install/'),
  T('Networking and remote access', 'openvpn', 'OpenVPN', 'The long-established VPN client and server, accepted by most VPN providers.', 'GPL-2.0', 'https://openvpn.net/community-downloads/'),
  T('Networking and remote access', 'tailscale', 'Tailscale', 'A private network between your own devices anywhere, built on WireGuard, with no ports to open.', 'BSD-3', 'https://tailscale.com/download/windows'),
  T('Networking and remote access', 'zerotier', 'ZeroTier', 'Another way to put your computers on one private network, good for LAN games and remote access.', 'BSL-1.1', 'https://www.zerotier.com/download/'),
  T('Networking and remote access', 'rustdesk', 'RustDesk', 'Remote desktop you can host yourself, so the connection never goes through someone else’s server.', 'AGPL-3.0', 'https://rustdesk.com/download', { gh: 'rustdesk/rustdesk', asset: '^rustdesk-.*-x86_64\\.exe$', mb: 40 }),

  /* ---------------- developer tools ---------------- */
  T('Developer tools', 'vscode', 'Visual Studio Code', 'The most used code editor: extensions, debugging, Git and a terminal in one window.', 'MIT', 'https://code.visualstudio.com/download'),
  T('Developer tools', 'git', 'Git for Windows', 'Version control plus Git Bash, which brings proper ls, grep and ssh to Windows.', 'GPL-2.0', 'https://git-scm.com/download/win', { gh: 'git-for-windows/git', asset: '^Git-.*-64-bit\\.exe$', mb: 60 }),
  T('Developer tools', 'nodejs', 'Node.js', 'The JavaScript runtime, with npm, for building and running web apps and tools.', 'MIT', 'https://nodejs.org/en/download'),
  T('Developer tools', 'python', 'Python', 'The language almost every script, security tool and AI project is written in.', 'PSF', 'https://www.python.org/downloads/windows/'),
  T('Developer tools', 'powershell', 'PowerShell 7', 'The newer, cross-platform PowerShell, with a better console and modern syntax.', 'MIT', 'https://learn.microsoft.com/powershell/scripting/install/installing-powershell-on-windows', { gh: 'PowerShell/PowerShell', asset: '^PowerShell-.*-win-x64\.(msi|zip)$', mb: 110 }),
  T('Developer tools', 'windowsterminal', 'Windows Terminal', 'Tabs, panes, proper fonts and colour for every shell on Windows.', 'MIT', 'https://learn.microsoft.com/windows/terminal/install'),
  T('Developer tools', 'winmerge', 'WinMerge', 'Compares two files or two folders side by side and shows exactly what differs.', 'GPL-2.0', 'https://winmerge.org/downloads/', { gh: 'WinMerge/winmerge', asset: '^WinMerge-.*-x64-.*Setup\.exe$', mb: 15 }),
  T('Developer tools', 'dbeaver', 'DBeaver Community', 'One database browser for SQLite, PostgreSQL, MySQL, SQL Server and more.', 'Apache-2.0', 'https://dbeaver.io/download/', { gh: 'dbeaver/dbeaver', asset: '^dbeaver-ce-.*-windows-x86_64\.exe$', mb: 130 }),
  T('Developer tools', 'virtualbox', 'VirtualBox', 'Runs another operating system in a window, for testing or trying Linux safely.', 'GPL-2.0', 'https://www.virtualbox.org/wiki/Downloads'),
  T('Developer tools', 'go', 'Go', 'A small, fast language that compiles to a single .exe, used by a lot of security tooling.', 'BSD-3', 'https://go.dev/dl/'),

  /* ---------------- system utilities and recovery ---------------- */
  T('System utilities and recovery', 'crystaldiskinfo', 'CrystalDiskInfo', 'Shows the health, temperature and hours of every drive, and warns before one fails.', 'MIT', 'https://crystalmark.info/en/software/crystaldiskinfo/'),
  T('System utilities and recovery', 'hwinfo', 'HWiNFO', 'Reads every sensor on the PC: temperatures, voltages, fan speeds, memory and battery wear.', 'Freeware', 'https://www.hwinfo.com/download/'),
  T('System utilities and recovery', 'cpuz', 'CPU-Z', 'Tells you exactly what processor, memory and motherboard are in the machine.', 'Freeware', 'https://www.cpuid.com/softwares/cpu-z.html'),
  T('System utilities and recovery', 'gpuz', 'GPU-Z', 'The same for the graphics card: model, memory, clocks and temperature.', 'Freeware', 'https://www.techpowerup.com/gpuz/'),
  T('System utilities and recovery', 'testdisk', 'TestDisk and PhotoRec', 'Recovers deleted files and repairs partitions that Windows will not mount.', 'GPL-2.0', 'https://www.cgsecurity.org/wiki/TestDisk_Download'),
  T('System utilities and recovery', 'memtest86', 'MemTest86', 'Boots from a USB stick and tests the memory properly, for a PC that crashes or corrupts files.', 'Freeware', 'https://www.memtest86.com/download.htm'),
  T('System utilities and recovery', 'clonezilla', 'Clonezilla', 'Clones or images a whole disk, for backups and moving to a new drive.', 'GPL-2.0', 'https://clonezilla.org/downloads.php'),
  T('System utilities and recovery', 'gparted', 'GParted Live', 'A bootable partition editor: resize, move, format and repair disks that Windows will not touch.', 'GPL-2.0', 'https://gparted.org/download.php'),
  T('System utilities and recovery', 'unetbootin', 'UNetbootin', 'Writes a Linux ISO to a USB stick when Rufus or Ventoy will not do it.', 'GPL-2.0', 'https://unetbootin.github.io/'),
];

const BY_ID = new Map(CATALOG.map(t => [t.id, t]));

/* ---------- small download helper (same behaviour as the rest of Stock up: redirects followed, .part until done) ---------- */
function download(url, dest, job, depth) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : require('http');
    const rq = mod.get(url, { headers: { 'user-agent': UA }, timeout: 30000 }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && (depth || 0) < 6) { r.resume(); return download(new URL(r.headers.location, url).href, dest, job, (depth || 0) + 1).then(resolve, reject); }
      if (r.statusCode !== 200) { r.resume(); return reject(new Error('the server answered ' + r.statusCode)); }
      const total = +r.headers['content-length'] || 0; let got = 0;
      const tmp = dest + '.part'; fs.mkdirSync(path.dirname(dest), { recursive: true }); const out = fs.createWriteStream(tmp);
      r.on('data', c => { got += c.length; if (job && total) job.pct = Math.round(got / total * 100); });
      r.pipe(out);
      out.on('finish', () => { out.close(() => { try { fs.renameSync(tmp, dest); resolve(got); } catch (e) { reject(e); } }); });
      r.on('error', e => { try { fs.unlinkSync(tmp); } catch (x) { } reject(e); });
    });
    rq.on('timeout', () => rq.destroy(new Error('timed out')));
    rq.on('error', reject);
  });
}
const getJson = url => new Promise((res, rej) => {
  const go = (u, d) => https.get(u, { headers: { 'user-agent': UA, accept: 'application/vnd.github+json' } }, r => {
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && d < 6) { r.resume(); return go(new URL(r.headers.location, u).href, d + 1); }
    let s = ''; r.on('data', c => s += c); r.on('end', () => { try { res(JSON.parse(s)); } catch (e) { rej(new Error('the release list could not be read')); } });
  }).on('error', rej);
  go(url, 0);
});

/* ---------- where a tool's Windows file comes from ---------- */
const REL = new Map(), RELFILE = path.join(ROOT, 'data', 'toolbox-releases.json');
let RELDISK = {}; try { RELDISK = JSON.parse(fs.readFileSync(RELFILE, 'utf8')) || {}; } catch (e) { }
/* the release look-up is kept on disk for a day, so a repeat download (or GitHub's hourly limit) never gets in the way */
async function latest(repo) {
  const hit = REL.get(repo); if (hit && Date.now() - hit.at < 1800e3) return hit.json;
  const c = RELDISK[repo];
  if (c && c.json && Date.now() - c.at < 86400e3) { REL.set(repo, c); return c.json; }
  const j = await getJson('https://api.github.com/repos/' + repo + '/releases/latest');
  if (!j || j.message) {
    if (c && c.json) { REL.set(repo, c); return c.json; }
    throw new Error(/rate limit/i.test(String(j && j.message)) ? 'GitHub’s hourly limit for looking up releases has been reached. Try again in a little while, or open the project’s own page.' : 'GitHub did not answer for ' + repo);
  }
  const slim = { at: Date.now(), tag_name: j.tag_name || '', json: { tag_name: j.tag_name || '', assets: (j.assets || []).map(a => ({ name: a.name, browser_download_url: a.browser_download_url })) } };
  REL.set(repo, slim); RELDISK[repo] = slim;
  try {
    const keys = Object.keys(RELDISK); if (keys.length > 120) keys.slice(0, keys.length - 120).forEach(k => delete RELDISK[k]);
    fs.mkdirSync(path.dirname(RELFILE), { recursive: true }); fs.writeFileSync(RELFILE, JSON.stringify(RELDISK));
  } catch (e) { }
  return slim.json;
}
const safeName = s => String(s || '').replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '').slice(0, 160);
async function source(t) {
  if (t.gh) {
    const rel = await latest(t.gh), assets = rel.assets || [];
    let a = null;
    if (platform.isWin()) {
      const re = t.asset ? new RegExp(t.asset, 'i') : null;
      a = (re && assets.find(x => re.test(x.name))) || assets.find(x => /(x64|x86_64|win64|amd64)/i.test(x.name) && /\.(exe|msi|zip|7z)$/i.test(x.name)) || assets.find(x => /\.(exe|msi|zip|7z)$/i.test(x.name));
      if (!a) throw new Error('the newest release of ' + t.name + ' has no Windows file: use its own page');
    } else {
      const reLinux = t.linuxAsset ? new RegExp(t.linuxAsset, 'i') : null;
      a = (reLinux && assets.find(x => reLinux.test(x.name)))
        || assets.find(x => /linux/i.test(x.name) && /(x86_64|amd64|x64)/i.test(x.name) && /\.(AppImage|tar\.gz|tgz|tar\.xz|deb|zip|7z)$/i.test(x.name))
        || assets.find(x => /linux/i.test(x.name) && !/(arm|aarch64|386|i686|sha256|sig|asc)/i.test(x.name))
        || assets.find(x => /\.AppImage$/i.test(x.name) && !/(arm|aarch64)/i.test(x.name))
        || assets.find(x => /\.(zip|7z)$/i.test(x.name) && !/(win|windows|mac|darwin|osx|exe|msi)/i.test(x.name));
      if (!a) throw new Error('the newest release of ' + t.name + ' has no Linux file: use its own page');
    }
    return { url: a.browser_download_url, file: safeName(a.name), version: rel.tag_name || '' };
  }
  if (t.url) {
    const last = decodeURIComponent(String(t.url).split('?')[0].split('/').pop() || '');
    return { url: t.url, file: safeName(t.file || last || platform.exe(t.id)) };
  }
  throw new Error('this one has no direct download: use the project’s own page');
}

/* ---------- jobs and the list ---------- */
const jobs = {};
function have() {
  let names = []; try { names = fs.readdirSync(DIR).filter(f => !/\.part$/.test(f) && !/\.source\.txt$/.test(f)); } catch (e) { }
  return names.map(n => { let bytes = 0; try { bytes = fs.statSync(path.join(DIR, n)).size; } catch (e) { } return { name: n, bytes }; });
}
/* which catalogue entries are already downloaded: each download writes a small .source.txt beside it saying which one it is */
function downloadedIds() {
  const ids = new Map();
  have().forEach(f => {
    try {
      const first = fs.readFileSync(path.join(DIR, f.name + '.source.txt'), 'utf8').split('\n')[0] || '';
      const m = /^id: ([\w.\-]+)/.exec(first.trim());
      if (m && BY_ID.has(m[1])) ids.set(m[1], f.name);
    } catch (e) { }
  });
  return ids;
}
function list() {
  const ids = downloadedIds();
  return {
    dir: DIR,
    groups: CATALOG.map(t => ({ id: t.id, group: t.group, name: t.name, desc: t.desc, licence: t.licence, home: t.home, mb: t.mb || 0, direct: !!(t.gh || t.url), have: ids.has(t.id) })),
    have: [...ids.values()],
    jobs
  };
}
function get(id) {
  const t = BY_ID.get(String(id || '')); if (!t) return { error: 'unknown tool' };
  if (jobs[id] && jobs[id].status === 'downloading') return { ok: true, status: 'downloading' };
  if (!(t.gh || t.url)) return { error: 'Moundshroud has no direct file for this one. Use “Official page”.' };
  const job = jobs[id] = { status: 'downloading', pct: 0, error: '' };
  (async () => {
    const s = await source(t);
    job.note = 'downloading ' + s.file;
    const dest = path.join(DIR, s.file);
    const bytes = await download(s.url, dest, job);
    try { fs.writeFileSync(dest + '.source.txt', 'id: ' + t.id + '\r\n' + t.name + '\r\n\r\nSource: ' + s.url + (s.version ? '\r\nVersion: ' + s.version : '') + '\r\nBytes: ' + bytes + '\r\nDownloaded: ' + new Date().toISOString() + '\r\n\r\nFrom the project’s own release. Moundshroud downloaded it and did not run it.\r\nLicence: ' + t.licence + '\r\nHome: ' + t.home + '\r\n'); } catch (e) { }
    return dest;
  })().then(() => { job.status = 'done'; job.pct = 100; job.note = ''; setTimeout(() => { if (jobs[id] === job) delete jobs[id]; }, 60000); },
    e => { job.status = 'error'; job.error = String((e && e.message) || e); });
  return { ok: true, status: 'downloading' };
}
/* opens the project's own page in the default browser: the address always comes from the catalogue, never from a request */
function openPage(id) {
  const t = BY_ID.get(String(id || '')); if (!t) return { error: 'unknown tool' };
  if (!/^https:\/\//.test(t.home)) return { error: 'no page' };
  try {
    if (platform.isWin()) cp.spawn('cmd', ['/c', 'start', '', t.home], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    else platform.open(t.home);
    return { ok: true };
  } catch (e) { return { error: e.message }; }
}
function openFolder() {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    if (platform.isWin()) cp.spawn('explorer.exe', [DIR], { detached: true, stdio: 'ignore' }).unref();
    else platform.open(DIR);
    return { ok: true };
  } catch (e) { return { error: e.message }; }
}
/* removal, for the "Everything on this PC" list: only a name that is really in the folder can go */
function installed() { return have(); }
function remove(id) {
  const n = String(id || '').replace(/^tool:/, '');
  if (!n || n !== path.basename(n) || !/^[\w .()\-\[\]]{1,160}$/.test(n)) return { error: 'unknown file' };
  const f = path.join(DIR, n); if (!fs.existsSync(f)) return { error: 'not downloaded' };
  try {
    fs.unlinkSync(f); try { fs.unlinkSync(f + '.source.txt'); } catch (e) { }
    const j = Object.keys(jobs).find(k => jobs[k].file === n); if (j) delete jobs[j];
    return { ok: true };
  } catch (e) { return { error: e.code === 'EBUSY' || e.code === 'EPERM' ? 'The file is in use. Close it, or the folder it is in, and try again.' : e.message }; }
}

module.exports = { CATALOG, list, get, openPage, openFolder, installed, remove, jobs: () => jobs, download, latest };
