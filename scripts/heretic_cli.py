"""Run Heretic from Studio with redirected input/output and universal vision/multimodal support."""

import sys
from pathlib import Path

from prompt_toolkit.application import create_app_session
from prompt_toolkit.input import DummyInput
from prompt_toolkit.output import DummyOutput

# Ensure sibling helper modules (heretic_vision.py) are importable regardless of CWD.
_SCRIPTS_DIR = str(Path(__file__).resolve().parent)
if _SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, _SCRIPTS_DIR)

from heretic_vision import install_patches
from heretic.main import main


if __name__ == "__main__":
    # Enable universal text + vision/multimodal architecture support before Heretic runs.
    install_patches()

    # Heretic constructs prompt objects even when its command-line options
    # supply every answer. They must be created without a Windows console.
    with create_app_session(input=DummyInput(), output=DummyOutput()):
        main()
