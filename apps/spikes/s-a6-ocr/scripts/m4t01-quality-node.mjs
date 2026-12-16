#!/usr/bin/env node
// M4-T01: qualidade do OCR nas escalas 1 e 2, no computador (o texto do
// tesseract.js e o mesmo no WebView e no Node: S-A6 achou saida identica).
// Paginas digitais publicas (pt e en) comparam o OCR com a camada de texto do
// proprio PDF; paginas escaneadas comparam a escala 1 com a 2.
// Uso: node scripts/m4t01-quality-node.mjs <pdf> <p1,p2,...> [saida.json]
// Nunca commitar a saida: ela tem o texto das paginas.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import os from "node:os";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../../..");
const req = createRequire(path.join(repo, "packages/cli/package.json"));
const canvasMod = req("@napi-rs/canvas");
const { createCanvas, DOMMatrix, ImageData, Path2D } = canvasMod;
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
const pdfjs = await import(pathToUrl(req.resolve("pdfjs-dist/legacy/build/pdf.mjs")));
const reqEx = createRequire(path.join(repo, "packages/extractor/package.json"));
const { createWorker, OEM } = reqEx("tesseract.js");

function pathToUrl(p) {
  return new URL(`file:///${p.replace(/\\/g, "/")}`).href;
}

const [, , pdfPath, pagesArg, outArg] = process.argv;
const pages = pagesArg.split(",").map(Number);
const pdfRoot = path.dirname(req.resolve("pdfjs-dist/package.json")).replace(/\\/g, "/") + "/";

// Modelos best_int locais (ADR-094), descompactados num diretorio temporario.
const langDir = path.join(os.tmpdir(), "pagepace-m4t01-lang");
mkdirSync(langDir, { recursive: true });
for (const lang of ["por", "eng"]) {
  const gz = reqEx.resolve(`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`);
  writeFileSync(path.join(langDir, `${lang}.traineddata`), gunzipSync(readFileSync(gz)));
}
const worker = await createWorker("por+eng", OEM.LSTM_ONLY, { langPath: langDir, gzip: false, cachePath: langDir });

const doc = await pdfjs.getDocument({
  data: new Uint8Array(readFileSync(pdfPath)),
  standardFontDataUrl: pdfRoot + "standard_fonts/",
  cMapUrl: pdfRoot + "cmaps/",
  cMapPacked: true,
  wasmUrl: pdfRoot + "wasm/",
}).promise;

function norm(s) {
  return s.normalize("NFC").replace(/-\s*\n\s*/g, "").replace(/\s+/g, " ").trim();
}
function lev(a, b) {
  const m = a.length, n = b.length;
  let prev = new Uint32Array(n + 1), cur = new Uint32Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}
function wordRecall(ocr, ref) {
  const bag = new Map();
  for (const w of ocr.toLowerCase().split(" ")) bag.set(w, (bag.get(w) ?? 0) + 1);
  const words = ref.toLowerCase().split(" ").filter(Boolean);
  let hit = 0;
  for (const w of words) {
    const c = bag.get(w) ?? 0;
    if (c > 0) { hit++; bag.set(w, c - 1); }
  }
  return words.length ? hit / words.length : 0;
}
const r3 = (x) => Math.round(x * 1000) / 1000;

const out = [];
for (const p of pages) {
  const page = await doc.getPage(p);
  const tc = await page.getTextContent();
  const ref = norm(tc.items.map((i) => (i.str ?? "") + (i.hasEOL ? "\n" : " ")).join(""));
  const byScale = {};
  for (const scale of [1, 2]) {
    const vp = page.getViewport({ scale });
    const canvas = createCanvas(Math.floor(vp.width), Math.floor(vp.height));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    const t0 = performance.now();
    const { data } = await worker.recognize(canvas.toBuffer("image/png"));
    const ms = Math.round(performance.now() - t0);
    byScale[scale] = { text: norm(data.text ?? ""), conf: Math.round(data.confidence ?? 0), ms, px: `${canvas.width}x${canvas.height}` };
  }
  const row = { page: p, refChars: ref.length };
  for (const s of [1, 2]) {
    const o = byScale[s];
    row[`s${s}`] = { conf: o.conf, ms: o.ms, px: o.px, chars: o.text.length };
    if (ref.length > 50) {
      row[`s${s}`].cer = r3(lev(o.text, ref) / ref.length);
      row[`s${s}`].wordRecall = r3(wordRecall(o.text, ref));
    }
  }
  const a = byScale[1].text, b = byScale[2].text;
  row.s1vs2Cer = b.length ? r3(lev(a, b) / b.length) : null;
  row.s1vs2WordRecall = r3(wordRecall(a, b));
  out.push({ ...row, _text: { ref, s1: a, s2: b } });
  console.log(JSON.stringify(row));
}
await worker.terminate();
if (outArg) writeFileSync(outArg, JSON.stringify(out, null, 1));
