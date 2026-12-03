// Runs Forma CAD builds and exports away from the Studio interface thread.
const assets = new URL('/api/studio/forma/assets/', self.location.href);
let engine;
let session, staged;

async function loadEngine() {
  const { loadForma } = await import(new URL('edge.mjs', assets).href);
  const response = await fetch(new URL('forma.wasm', assets));
  if (!response.ok) throw new Error('The Forma engine files could not be loaded.');
  return loadForma(await response.arrayBuffer());
}

self.onmessage = async ({ data }) => {
  try {
    if (data.action === 'accept' || data.action === 'discard') {
      if (!staged) return;
      if (data.action === 'accept') {
        session?.free();
        session = staged;
      } else staged.free();
      staged = null;
      return;
    }
    if (data.action === 'build') {
      engine ??= await loadEngine();
      let candidate = engine.createSession();
      try {
        const result = candidate.eval(data.source, { dialect: 'pipe', strict: true });
        if (!result.ok || !Object.keys(result.parts || {}).length) {
          self.postMessage({ result });
          return;
        }
        const png = candidate.exportScenePngBytes(640);
        staged?.free();
        staged = candidate;
        candidate = null;
        self.postMessage({ result, png }, [png.buffer]);
      } finally {
        candidate?.free();
      }
      return;
    }
    if (!session) throw new Error('Build a model first.');
    if (data.format === 'svg' && !data.part) {
      self.postMessage({ svg: session.exportSceneSvg() });
      return;
    }
    let bytes;
    if (data.part) bytes = session.exportBytes(data.format, { part: data.part, size: 640 });
    else if (data.format === 'glb') bytes = session.exportSceneBytes();
    else if (data.format === 'png') bytes = session.exportScenePngBytes(640);
    else throw new Error('Choose a part to export this format.');
    self.postMessage({ bytes }, [bytes.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || String(error) });
  }
};
