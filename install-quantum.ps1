# Installs Qiskit and Qiskit Aer into Moundshroud's own Python (pyenv) for the Quantum tab (about 150 MB, once).
# Everything comes from PyPI. Nothing outside the Moundshroud folder is changed. Run it again to repair.
# Without it the Quantum tab still works with its browser simulator (no noise, no Python or QASM view).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$py = Join-Path $root 'pyenv\Scripts\python.exe'
if (-not (Test-Path $py)) { Write-Host 'Moundshroud''s Python (pyenv) is missing. Run setup.ps1 first.'; exit 1 }
Write-Host 'Installing qiskit and qiskit-aer (a minute or two) ...'
& $py -m pip install --only-binary=:all: "qiskit>=1.2,<3" "qiskit-aer>=0.15"
& $py -c "import qiskit, qiskit_aer; print('Qiskit', qiskit.__version__, '+ Aer', qiskit_aer.__version__, 'ready')"
Write-Host 'Done. Restart Moundshroud, then open Education > Quantum.'
