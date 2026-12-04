#!/usr/bin/env bash
# Moundshroud Linux setup script — prepares Node/Electron desktop app and checks optional Linux utilities.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=== Moundshroud Linux Setup ==="

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js (v20+) is required. Install Node.js from https://nodejs.org or your package manager."
  exit 1
fi
echo "Node.js: $(node -v)"

if [ -d "$ROOT/desktop" ] && [ -f "$ROOT/desktop/package.json" ]; then
  echo "Installing Electron desktop dependencies..."
  (cd "$ROOT/desktop" && npm install)
fi

chmod +x "$ROOT/open-moundshroud.sh" "$ROOT/bin/mcode" "$ROOT/scripts/"*.sh 2>/dev/null || true

echo ""
echo "Optional system utilities for full PC & media features:"
for tool in tesseract ffmpeg zenity secret-tool wpctl pactl xclip wl-copy bwrap nmcli; do
  if command -v "$tool" >/dev/null 2>&1; then
    echo "  [ok] $tool"
  else
    echo "  [--] $tool (optional)"
  fi
done

echo ""
echo "Setup complete! Launch Moundshroud with:"
echo "  ./open-moundshroud.sh"
echo "Or build a Linux AppImage / .deb package with:"
echo "  cd desktop && npm run dist:linux"
