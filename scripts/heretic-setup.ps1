# One-time setup for Heretic (https://github.com/p-e-w/heretic) in Moundshroud Studio.
# Reuses runtime\ftenv (Python 3.11 + CUDA PyTorch + transformers + bitsandbytes + GGUF converter),
# clones p-e-w/heretic into runtime\heretic, installs Heretic's remaining packages without replacing CUDA PyTorch,
# and writes runtime\heretic-ready on success. Safe to re-run.
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
$venv = Join-Path $root 'runtime\ftenv'
$py = Join-Path $venv 'Scripts\python.exe'
$repo = Join-Path $root 'runtime\heretic'
$ready = Join-Path $root 'runtime\heretic-ready'
$ftReady = Join-Path $root 'runtime\ft-ready'
function Log($m) { Write-Output ("[{0}] {1}" -f (Get-Date -Format HH:mm:ss), $m) }

if (Test-Path $ready) { Remove-Item $ready -Force }

if (-not (Test-Path $py) -or -not (Test-Path $ftReady)) {
  Log "Base GPU environment (runtime\ftenv) not ready yet - running ft-setup.ps1 first..."
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'ft-setup.ps1')
}
if (-not (Test-Path $py)) { Log "FAILED: runtime\ftenv python.exe not found."; exit 1 }

if (-not (Test-Path (Join-Path $repo 'pyproject.toml'))) {
  Log "Cloning https://github.com/p-e-w/heretic.git into runtime\heretic..."
  git clone --depth 1 https://github.com/p-e-w/heretic.git $repo
} else {
  Log "Heretic repository already present in runtime\heretic."
}
if (-not (Test-Path (Join-Path $repo 'pyproject.toml'))) { Log "FAILED: could not clone p-e-w/heretic."; exit 1 }

Log "Installing torchvision matching CUDA PyTorch (keeping existing CUDA torch)..."
& $py -m pip install --no-deps torchvision --index-url https://download.pytorch.org/whl/cu128
if ($LASTEXITCODE -ne 0) {
  & $py -m pip install --no-deps torchvision
}

Log "Installing Heretic runtime packages (optuna, pydantic-settings, questionary, lm-eval, ...)..."
& $py -m pip install "optuna>=4.0" "pydantic-settings>=2.10" "questionary>=2.0" "rich>=13.0" "tomli-w>=1.0" "py-cpuinfo>=9.0" "immutabledict>=4.0" "langdetect>=1.0" "ipython>=8.0" "psutil>=6.0" "lm-eval>=0.4"

Log "Installing heretic-llm from runtime\heretic (preserving CUDA PyTorch)..."
& $py -m pip install --no-deps -e $repo
if ($LASTEXITCODE -ne 0) {
  Log "Editable install failed; trying standard --no-deps install..."
  & $py -m pip install --no-deps $repo
}

Log "Verifying Heretic CLI and CUDA..."
$check = & $py -c "import torch, heretic; print('OK', torch.__version__, 'CUDA=' + str(torch.cuda.is_available()))" 2>&1
Log $check
$helpOut = & $py (Join-Path $PSScriptRoot 'heretic_cli.py') --help 2>&1
if ($LASTEXITCODE -eq 0 -and ($check -match '^OK ')) {
  Set-Content -Path $ready -Value (Get-Date -Format o) -Encoding ascii
  Log "DONE. Heretic is ready in Studio."
} else {
  Log "SETUP INCOMPLETE: Heretic verification failed."
  Log ($helpOut | Select-Object -Last 20 | Out-String)
  exit 1
}
