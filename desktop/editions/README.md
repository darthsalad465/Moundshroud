# Moundshroud standalone editions

Six Windows x64 desktop apps with separate names, shortcuts, installations and Electron profiles.

| Edition | Workspace |
| --- | --- |
| Library | Library shelves, bookmarks, offline archives and the Browser workspace |
| Studio | Studio tools, photos and albums |
| Cyber | Local Deep Eye JSON review, baseline comparison, SHA-256 checks and offline coding missions |
| Chess and Games | Chess, training, chess books and arcade games |
| Office | Documents, notes, office files, scanner and meetings |
| Media | Music, radio and TV |

## Optional content and engines

The setup executables include the desktop runtime and app code. Large downloads such as offline ZIM libraries, model weights, media collections and optional engines are separate.

- **Library.** Open **Offline setup**, choose the extracted `kiwix-serve.exe` and the folder containing your `.zim` archives, then select **Save and reopen**. Use **Browser** to explore the archives offline. You can point Library at the same engine and archive folder as Moundshroud to avoid duplicate downloads. The setup screen links to the [Kiwix Server download](https://get.kiwix.org/en/solutions/applications/download-options/) and [archive catalog](https://library.kiwix.org/).
- **Studio.** Image and video generation use the `imggen` bundle, music generation uses `musicgen`, and local voices use `piper`. Those bundles go under `resources/app-core`. The Studio tools report engine availability.
- **Chess and Games.** Enhanced analysis uses `resources/app-core/engines/stockfish/stockfish.exe`. The offline chess books catalog uses `resources/app-core/nomad/chessbooks`.
- **Office.** Native document conversion needs LibreOffice. Camera and microphone use depends on Windows permissions.
- **Media.** Import local music from the Music workspace. Live radio and TV need an internet connection.

## Build

The Windows release workflow builds the full app and all six standalone editions from the same Git commit and publishes their installers together. A manual run can omit named editions using `skip_standalone_editions`. Install a newer installer to update a standalone app.

Standalone Cyber loads the same [report review and checksums workspace](../../web/security-review/index.html) as **Cyber → Report review** in the full app. Its installer contains that workspace and a small desktop shell that serves the workspace locally.

**Coding missions** in standalone Cyber uses the same mission player, First steps walkthroughs, and selected course exercises as **Cyber → Coding**. Course packs must be in the source commit used to build the installer.

On Windows, install the desktop build dependencies with `npm ci --prefix desktop`. Run `node desktop/editions/build.cjs --test` for hidden-window startup tests and `node desktop/editions/build.cjs` to produce the installers.

Pass edition IDs to build or test a subset. The builder uses the checked-out commit and its `VERSION` by default. Use `--source=<commit>` to pin a different shared source commit and `--version=<major.minor.patch[.build]>` to override the installer version. The builder copies the committed shared runtime so uncommitted source, models, libraries and personal files stay out of the artifacts. The builds are unsigned.

Installers are written to `desktop/dist/editions/<edition>`. Run `desktop/editions/verify.ps1` to extract the actual installer payloads, launch each app in a hidden window and write a SHA-256 list. This requires 7-Zip. For a Library reading test, pass `-KiwixExe` and `-ZimArchive` with paths to an existing executable and a small archive. Use `-Version` to match the installer version.
