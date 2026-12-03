"""Run Heretic from Studio with redirected input and output on Windows."""

from prompt_toolkit.application import create_app_session
from prompt_toolkit.input import DummyInput
from prompt_toolkit.output import DummyOutput

from heretic.main import main


if __name__ == "__main__":
    # Heretic constructs prompt objects even when its command-line options
    # supply every answer. They must be created without a Windows console.
    with create_app_session(input=DummyInput(), output=DummyOutput()):
        main()
