#!/usr/bin/env node
// Prepara public/ocr/: os arquivos que o tesseract.js carrega no WebView.
// Nada aqui vem de CDN (ADR-094): worker, core WASM e os modelos entram como
// assets locais e saem no APK. Os .traineddata.gz do npm sao descompactados
// aqui -- o AGP descompacta .gz dentro de assets/ e remove a extensao (medido
// no S-A6), entao o spike empacota o .traineddata pronto e usa gzip: false.
// Arquivo gerado -- nunca commitar.
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const require = createRequire(import.meta.url);
const spikeRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(spikeRoot, "public", "ocr");

/** [origem no node_modules, destino em public/ocr/, descompactar?] */
const FILES = [
  ["tesseract.js/dist/worker.min.js", "worker.min.js", false],
  [
    "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
    "tesseract-core-simd-lstm.wasm.js",
    false,
  ],
  ["@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz", "por.traineddata", true],
  ["@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata", true],
];

mkdirSync(outDir, { recursive: true });

let total = 0;
for (const [spec, dest, uncompress] of FILES) {
  const src = require.resolve(spec);
  const raw = readFileSync(src);
  const bytes = uncompress ? gunzipSync(raw) : raw;
  writeFileSync(join(outDir, dest), bytes);
  total += bytes.length;
  const note = uncompress ? ` (fonte gz ${raw.length} B)` : "";
  console.log(`${dest.padEnd(36)} ${String(bytes.length).padStart(9)} B${note}`);
}
console.log(
  `TOTAL${" ".repeat(31)} ${String(total).padStart(9)} B (${(total / 1024 / 1024).toFixed(2)} MB)`,
);
