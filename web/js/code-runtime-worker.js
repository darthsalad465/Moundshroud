// Worker for the coding playground: compiles TypeScript to JavaScript and WebAssembly text to a module.
'use strict';

// TypeScript 5.9.3 and WABT 1.0.39 ship locally with their licenses in web/vendor.
// The compiler's output is sent back to run in the separate JavaScript sandbox.
function compileTypeScript(code) {
  importScripts('../vendor/typescript/typescript.js');
  const result = ts.transpileModule(code, {
    fileName: 'main.ts',
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    reportDiagnostics: true,
  });
  const errors = result.diagnostics.filter(diagnostic => diagnostic.category === ts.DiagnosticCategory.Error);
  if (!errors.length) return { ok: true, code: result.outputText };
  return {
    ok: false,
    error: errors.slice(0, 10).map(diagnostic => {
      const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
      if (!diagnostic.file || diagnostic.start === undefined) return message;
      const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
      return 'Line ' + (line + 1) + ', column ' + (character + 1) + ': ' + message;
    }).join('\n').slice(0, 4000),
  };
}

async function runWat(code) {
  const outputLimit = 200000;
  let stdout = '', truncated = false;
  const print = value => {
    if (truncated) return;
    const line = (stdout ? '\n' : '') + String(value);
    const room = outputLimit - stdout.length;
    stdout += line.slice(0, room);
    if (line.length > room) {
      stdout += '\n[output truncated at 200 KB]';
      truncated = true;
    }
  };
  try {
    importScripts('../vendor/wabt/index.js');
    const wabt = await WabtModule();
    const program = wabt.parseWat('main.wat', code);
    let bytes;
    try {
      program.validate();
      bytes = program.toBinary({}).buffer;
    } finally {
      program.destroy();
    }
    // The only host import writes a number to the sandbox output.
    const imports = { __proto__: null, env: { __proto__: null, print } };
    const { instance } = await WebAssembly.instantiate(bytes, imports);
    const { main } = instance.exports;
    if (typeof main === 'function' && main.length) throw new Error('Export a main function with no parameters.');
    const value = typeof main === 'function' ? main() : undefined;
    return { ok: true, stdout, value: value === undefined ? '' : String(value).slice(0, 20000) };
  } catch (error) {
    return { ok: false, stdout, error: String(error.message || error).slice(0, 4000) };
  }
}

self.onmessage = async ({ data: { lang, code } }) => {
  try {
    if (typeof code !== 'string' || code.length > 200000) throw new Error('Enter up to 200,000 characters of source code.');
    if (lang === 'typescript') postMessage(compileTypeScript(code));
    else if (lang === 'wat') postMessage(await runWat(code));
    else throw new Error('Unknown compiled language.');
  } catch (error) {
    postMessage({ ok: false, error: String(error.message || error).slice(0, 4000) });
  }
};
