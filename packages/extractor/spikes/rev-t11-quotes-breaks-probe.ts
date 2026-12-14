// REV-T11 probe (findings H and I): block kinds per corpus PDF through the
// real buildBook pipeline, plus the paragraphs that open in lowercase (the
// false breaks of finding H). Only counts leave this script, never book text.
// Run: pnpm exec tsx packages/extractor/spikes/rev-t11-quotes-breaks-probe.ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { DOMMatrix, ImageData, Path2D } from "@napi-rs/canvas";
import { buildBook, ingestPdfjs } from "../src/index";
(globalThis as Record<string, unknown>).DOMMatrix = DOMMatrix;
(globalThis as Record<string, unknown>).ImageData = ImageData;
(globalThis as Record<string, unknown>).Path2D = Path2D;
const priv = process.env.CORPUS_PRIVATE_DIR as string;
const files = [
  ...["n1-en-curinga","n1-en-lostworld","n1-en-sofia","n1-pt-curinga","n1-pt-sofia","n2-en-astrofisica","n2-pt-placasdevideo","n3-en-filosofia","n3-pt-filosofia","n3-pt-filosofia2","n4-en-astrofisica","n4-en-fisica","n4-pt-astrofisica"].map((id) => path.join(priv, `${id}.pdf`)),
  ...["n1-en-rebus-philosophy-mind","n2-en-arxiv-phobos","n3-en-scielo-climatejustice","n3-pt-scielo-wittgenstein"].map((id) => path.join(import.meta.dirname, "../../../corpus/public", `${id}.pdf`)),
];
for (const file of files) {
  let doc;
  try { doc = await ingestPdfjs(new Uint8Array(readFileSync(file)), { fileName: path.basename(file) }); } catch { console.log(path.basename(file), "SKIP"); continue; }
  const book = buildBook(doc);
  const k: Record<string, number> = {};
  let lower = 0;
  for (const b of book.blocks) {
    k[b.kind] = (k[b.kind] ?? 0) + 1;
    const t = b.runs.map((r) => r.text).join("");
    if (b.kind === "paragraph" && /^\p{Ll}/u.test(t)) lower++;
  }
  console.log(path.basename(file, ".pdf"), `total=${book.blocks.length} lower=${lower} para=${k.paragraph ?? 0} bq=${k.blockquote ?? 0} ep=${k.epigraph ?? 0} li=${k.list_item ?? 0}`);
}
