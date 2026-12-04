#!/usr/bin/env bash
# Launch Moundshroud on Linux (Electron desktop app if installed, otherwise local server + default browser).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${MOUNDSHROUD_PORT:-47231}"

if [ -x "$ROOT/desktop/node_modules/.bin/electron" ]; then
  cd "$ROOT/desktop"
  exec "$ROOT/desktop/node_modules/.bin/electron" . "$@"
fi

echo "Starting Moundshroud server on http://127.0.0.1:${PORT} ..."
cd "$ROOT"
node server.js &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT INT TERM

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/platform" >/dev/null 2>&1; then
    break
  fi
  sleep 0.3
done

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://127.0.0.1:${PORT}/" >/dev/null 2>&1 || true
fi
wait "$SERVER_PID"
