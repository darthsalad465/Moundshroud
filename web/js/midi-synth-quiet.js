// Loaded into the AudioWorklet after FluidSynth (see midi-synth.js). The WebAssembly build of FluidSynth prints a line for
// every file-system call it has no real version of ("fluid_file_test is a stub"), hundreds per piece; only a fatal error
// (log level Panic) is still shown. Load failures still reach the page as rejected promises with FluidSynth's message.
try { const J = (typeof AudioWorkletGlobalScope !== 'undefined' && AudioWorkletGlobalScope.JSSynth) || globalThis.JSSynth; if (J && J.disableLogging) J.disableLogging(1); } catch (e) { }
