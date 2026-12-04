#!/usr/bin/env bash
# One-time setup for the 7 lightweight open-source tools in Moundshroud on Linux.
# Reuses runtime/ftenv and writes runtime/toolkit-ready on success. Safe to re-run.
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
VENV="$ROOT/runtime/ftenv"
PY="$VENV/bin/python"
BASE="$ROOT/runtime/toolkit"
READY="$ROOT/runtime/toolkit-ready"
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

mkdir -p "$BASE"

clone_repo() {
  local name="$1" url="$2" dst="$BASE/$1"
  if [ ! -d "$dst" ]; then
    log "Cloning $name ($url)..."
    git clone --depth 1 "$url" "$dst"
  else
    log "$name repository already present in runtime/toolkit/$name."
  fi
}

clone_repo markitdown   https://github.com/microsoft/markitdown.git
clone_repo mergekit     https://github.com/arcee-ai/mergekit.git
clone_repo autoresearch https://github.com/karpathy/autoresearch.git
clone_repo realesrgan   https://github.com/xinntao/Real-ESRGAN.git
clone_repo rembg        https://github.com/danielgatis/rembg.git
clone_repo demucs       https://github.com/facebookresearch/demucs.git
clone_repo minipaint    https://github.com/viliusle/miniPaint.git

log "Installing torchaudio (preserving existing PyTorch)..."
"$PY" -m pip install --no-deps torchaudio --index-url https://download.pytorch.org/whl/cu128 || "$PY" -m pip install --no-deps torchaudio

log "Installing shared dependencies..."
"$PY" -m pip install --upgrade-strategy only-if-needed \
  "immutables>=0.21" \
  beautifulsoup4 markdownify magika python-pptx mammoth openpyxl xlrd pdfminer.six pdfplumber olefile \
  pillow pooch pymatting scikit-image jsonschema onnxruntime \
  dora-search einops "julius>=0.2.3" "lameenc>=1.2" openunmix soundfile \
  tiktoken rustbpe matplotlib "lm-eval>=0.4"

log "Installing editable local packages (--no-deps)..."
[ -d "$BASE/markitdown/packages/markitdown" ] && "$PY" -m pip install --no-deps -e "$BASE/markitdown/packages/markitdown" || true
[ -d "$BASE/mergekit" ] && "$PY" -m pip install --no-deps -e "$BASE/mergekit" || true
[ -d "$BASE/demucs" ] && "$PY" -m pip install --no-deps -e "$BASE/demucs" || true
if [ -d "$BASE/rembg" ]; then
  "$PY" -m pip install --no-deps -e "$BASE/rembg" || "$PY" -m pip install --no-deps rembg || true
fi

log "Verifying toolkit engines..."
VERIFY="$("$PY" -c "import torch, torchvision, torchaudio, lm_eval, markitdown, mergekit, rembg, demucs, tiktoken, PIL; print('OK', torch.__version__, 'CUDA=' + str(torch.cuda.is_available()))" 2>&1 || true)"
log "$VERIFY"
if echo "$VERIFY" | grep -q '^OK '; then
  date -Iseconds > "$READY"
  log "DONE. All 7 toolkit engines are ready."
else
  log "SETUP INCOMPLETE: verification failed."
  exit 1
fi
