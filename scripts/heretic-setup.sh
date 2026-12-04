#!/usr/bin/env bash
# One-time setup for Heretic (https://github.com/p-e-w/heretic) in Moundshroud Studio on Linux.
# Reuses runtime/ftenv, clones p-e-w/heretic into runtime/heretic, and writes runtime/heretic-ready on success.
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
VENV="$ROOT/runtime/ftenv"
PY="$VENV/bin/python"
REPO="$ROOT/runtime/heretic"
READY="$ROOT/runtime/heretic-ready"
FT_READY="$ROOT/runtime/ft-ready"

log() { printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }

rm -f "$READY"
if [ ! -x "$PY" ] || [ ! -f "$FT_READY" ]; then
  log "Base environment (runtime/ftenv) not ready yet - running ft-setup.sh first..."
  bash "$SCRIPT_DIR/ft-setup.sh"
fi
if [ ! -x "$PY" ]; then
  log "FAILED: runtime/ftenv/bin/python not found."
  exit 1
fi

if [ ! -f "$REPO/pyproject.toml" ]; then
  log "Cloning https://github.com/p-e-w/heretic.git into runtime/heretic..."
  git clone --depth 1 https://github.com/p-e-w/heretic.git "$REPO"
else
  log "Heretic repository already present in runtime/heretic."
fi
if [ ! -f "$REPO/pyproject.toml" ]; then
  log "FAILED: could not clone p-e-w/heretic."
  exit 1
fi

log "Installing torchvision (preserving existing PyTorch)..."
"$PY" -m pip install --no-deps torchvision --index-url https://download.pytorch.org/whl/cu128 || "$PY" -m pip install --no-deps torchvision

log "Installing Heretic runtime packages..."
"$PY" -m pip install "optuna>=4.0" "pydantic-settings>=2.10" "questionary>=2.0" "rich>=13.0" "tomli-w>=1.0" "py-cpuinfo>=9.0" "immutabledict>=4.0" "langdetect>=1.0" "ipython>=8.0" "psutil>=6.0" "lm-eval>=0.4"

log "Installing heretic-llm from runtime/heretic..."
"$PY" -m pip install --no-deps -e "$REPO" || "$PY" -m pip install --no-deps "$REPO"

log "Verifying Heretic CLI..."
CHECK="$("$PY" -c "import torch, heretic; print('OK', torch.__version__, 'CUDA=' + str(torch.cuda.is_available()))" 2>&1 || true)"
log "$CHECK"
if "$PY" "$SCRIPT_DIR/heretic_cli.py" --help >/dev/null 2>&1 && echo "$CHECK" | grep -q '^OK '; then
  date -Iseconds > "$READY"
  log "DONE. Heretic is ready in Studio."
else
  log "SETUP INCOMPLETE: Heretic verification failed."
  exit 1
fi
