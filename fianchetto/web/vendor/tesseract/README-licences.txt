Files in this folder are used by the in-app "Convert to HTML" (web/js/pdf-convert.js). They run in the browser, offline.

tesseract.min.js, worker.min.js   Tesseract.js 5.1.1, Apache License 2.0 (LICENSE-tesseract.js.txt). worker.min.js bundles small MIT / BSD-3 parts,
                                  named in worker-bundled-licences.txt.
tesseract-core-lstm.wasm.js,      tesseract.js-core 5.1.1 (the Tesseract OCR engine compiled to WebAssembly), Apache License 2.0
tesseract-core-simd-lstm.wasm.js  (LICENSE-tesseract.js-core.txt). It also contains Leptonica (BSD-2-Clause) and zlib / libpng / libjpeg style libraries.
lang/eng.traineddata.gz           English language data, "tessdata_best" (integer version, via @tesseract.js-data/eng 1.0.0), Apache License 2.0.
lang/chess.traineddata.gz         Our own chess-aware English model: Tesseract's tessdata_best eng (Apache License 2.0) fine-tuned with the Tesseract 5.4 training tools
                                  (Apache License 2.0, not shipped) on line images of books Leif owns and synthetic lines (tools/ocr-train/, docs/OCR-MODEL-PLAN.md). Integer model, Nov 4, 2026.
lang/deu.traineddata.gz           German language data, same kind (via @tesseract.js-data/deu 1.0.0), Apache License 2.0.
lang/fra.traineddata.gz           French language data, same kind (via @tesseract.js-data/fra 1.0.0), Apache License 2.0.
lang/spa, ita, rus, nld, pol, ces, hun, swe, dan, por .traineddata.gz   Spanish, Italian, Russian, Dutch, Polish, Czech, Hungarian, Swedish,
                                  Danish and Portuguese data, same kind (via @tesseract.js-data/<code> 1.0.0), Apache License 2.0.
figurines.json                    The six chess-piece pictures as shapes, made by ChessApp itself (a copy of tools/figurines.json).

Source: npm packages tesseract.js, tesseract.js-core, @tesseract.js-data/eng, deu, fra, spa, ita, rus, nld, pol, ces, hun, swe, dan, por.
