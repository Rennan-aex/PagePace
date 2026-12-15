#!/usr/bin/env node
// M4-T01: confere a verificacao de conteudo ("a pagina tem tinta?") contra o
// OCR de cada pagina, no computador. Mesma conta do src/batch.ts (inkCheck):
// render em escala 0,5, margens de 6% fora, pixel e tinta quando fica 70 niveis
// abaixo da luminancia mediana da pagina.
// Uso: node scripts/m4t01-ink-node.mjs <pdf> <saida.json>  (sem texto na saida)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import os from "node:os";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../../..");
const req = createRequire(path.join(repo, "packages/cli/package.json"));
const { createCanvas, DOMMatrix, ImageData, Path2D } = req("@napi-rs/canvas");
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
const pdfjs = await import(new URL(`file:///${req.resolve("pdfjs-dist/legacy/build/pdf.mjs").replace(/\\/g, "/")}`).href);
const reqEx = createRequire(path.join(repo, "packages/extractor/package.json"));
const { createWorker, OEM } = reqEx("tesseract.js");

const [, , pdfPath, outPath] = process.argv;
const pdfRoot = path.dirname(req.resolve("pdfjs-dist/package.json")).replace(/\\/g, "/") + "/";
const langDir = path.join(os.tmpdir(), "pagepace-m4t01-lang");
mkdirSync(langDir, { recursive: true });
for (const lang of ["por", "eng"]) {
  const gz = reqEx.resolve(`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`);
  writeFileSync(path.join(langDir, `${lang}.traineddata`), gunzipSync(readFileSync(gz)));
}
const worker = await createWorker("por+eng", OEM.LSTM_ONLY, { langPath: langDir, gzip: false, cachePath: langDir });
const doc = await pdfjs.getDocument({
  data: new Uint8Array(readFileSync(pdfPath)),
  standardFontDataUrl: pdfRoot + "standard_fonts/", cMapUrl: pdfRoot + "cmaps/", cMapPacked: true, wasmUrl: pdfRoot + "wasm/",
}).promise;

async function render(page, scale) {
  const vp = page.getViewport({ scale });
  const canvas = createCanvas(Math.max(1, Math.floor(vp.width)), Math.max(1, Math.floor(vp.height)));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
  return { canvas, ctx };
}
function ink(ctx, w, h) {
  const x0 = Math.floor(w * 0.06), y0 = Math.floor(h * 0.06);
  const cw = Math.max(1, w - 2 * x0), ch = Math.max(1, h - 2 * y0);
  const d = ctx.getImageData(x0, y0, cw, ch).data;
  const hist = new Uint32Array(256), lum = new Uint8Array(cw * ch);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const v = Math.max(0, Math.min(255, Math.round((d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000)));
    lum[p] = v; hist[v]++;
  }
  let acc = 0, bg = 255;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= lum.length / 2) { bg = v; break; } }
  let dark = 0;
  for (let p = 0; p < lum.length; p++) if (lum[p] < bg - 70) dark++;
  return { inkPct: Math.round((dark / lum.length) * 10000) / 100, bgLum: bg };
}

const rows = [];
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const small = await render(page, 0.5);
  const k = ink(small.ctx, small.canvas.width, small.canvas.height);
  const big = await render(page, 2);
  const t0 = performance.now();
  const { data } = await worker.recognize(big.canvas.toBuffer("image/png"));
  const text = data.text ?? "";
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]{2,}/u.test(w));
  rows.push({ page: p, ...k, ms: Math.round(performance.now() - t0), chars: text.replace(/\s+/g, "").length, realWords: words.length, conf: Math.round(data.confidence ?? 0) });
  if (p % 20 === 0) console.log(`p${p}`);
}
await worker.terminate();
writeFileSync(outPath, JSON.stringify(rows));
console.log("done", rows.length);
