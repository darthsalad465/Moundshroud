#!/usr/bin/env bash
# One-time setup for real fine-tuning on Linux: Python 3.11+ venv with PyTorch (CUDA or CPU fallback)
# and training libraries, plus llama.cpp's GGUF converter. Writes runtime/ft-ready on success. Safe to re-run.
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
VENV="$ROOT/runtime/ftenv"
PY="$VENV/bin/python"
READY="$ROOT/runtime/ft-ready"

log() { printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }

rm -f "$READY"
if [ ! -x "$PY" ]; then
  log "Creating the Python virtual environment..."
  PY_BIN="$(command -v python3.11 || command -v python3.12 || command -v python3 || true)"
  if [ -z "$PY_BIN" ]; then
    log "FAILED: python3 not found. Install python3 and python3-venv first."
    exit 1
  fi
  "$PY_BIN" -m venv "$VENV"
fi
if [ ! -x "$PY" ]; then
  log "FAILED: could not create $VENV"
  exit 1
fi

log "Upgrading pip..."
"$PY" -m pip install --upgrade pip wheel setuptools

if command -v nvidia-smi >/dev/null 2>&1; then
  log "Installing PyTorch for CUDA 12.8..."
  if ! "$PY" -m pip install torch --index-url https://download.pytorch.org/whl/cu128; then
    log "cu128 wheel failed; trying cu124..."
    "$PY" -m pip install torch --index-url https://download.pytorch.org/whl/cu124 || "$PY" -m pip install torch
  fi
else
  log "No NVIDIA GPU detected; installing standard PyTorch..."
  "$PY" -m pip install torch
fi

log "Installing the training libraries..."
"$PY" -m pip install "transformers>=4.44" "peft>=0.13" "trl>=0.12" datasets accelerate sentencepiece protobuf gguf
log "Installing bitsandbytes..."
"$PY" -m pip install "bitsandbytes>=0.45" || true

CONV="$ROOT/scripts/convert_hf_to_gguf.py"
if [ ! -f "$CONV" ]; then
  log "Downloading the GGUF converter from llama.cpp..."
  curl -fsSL "https://raw.githubusercontent.com/ggml-org/llama.cpp/b4991/convert_hf_to_gguf.py" -o "$CONV" || log "converter download failed"
fi

log "Checking PyTorch..."
CHECK="$("$PY" -c "import torch; print('OK', torch.__version__, 'CUDA', torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU')" 2>&1 || true)"
log "$CHECK"

if echo "$CHECK" | grep -q '^OK ' && [ -f "$CONV" ]; then
  date -Iseconds > "$READY"
  log "DONE. Fine-tuning is ready."
else
  log "SETUP INCOMPLETE: PyTorch or the converter is missing. See lines above."
  exit 1
fi
