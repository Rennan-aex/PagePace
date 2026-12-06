#!/usr/bin/env node
// Copia para public/ocr/ os arquivos que o tesseract.js carrega no WebView.
// Nada aqui vem de CDN (ADR-094): worker, core WASM e os .traineddata.gz
// entram como assets locais e saem no APK. Gerado -- nunca commitar.
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const spikeRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(spikeRoot, "public", "ocr");

/** Arquivos de origem -> nome de destino em public/ocr/. */
const FILES = [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  ["tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js"],
  ["@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz", "por.traineddata.gz"],
  ["@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz"],
];

mkdirSync(outDir, { recursive: true });

let total = 0;
for (const [spec, dest] of FILES) {
  const src = require.resolve(spec);
  const bytes = statSync(src).size;
  copyFileSync(src, join(outDir, dest));
  total += bytes;
  console.log(`${dest.padEnd(36)} ${String(bytes).padStart(9)} B`);
}
console.log(`TOTAL${" ".repeat(31)} ${String(total).padStart(9)} B (${(total / 1024 / 1024).toFixed(2)} MB)`);
