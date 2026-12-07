// Generates public/sample.pdf (1 page, Helvetica base-14, ASCII only).
// The output is ignored by git (*.pdf): it exists only for the local build.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "public", "sample.pdf");

const lines = [
  "PagePace - S-A1 sample document",
  "",
  "This one-page PDF is generated locally by scripts/make-sample-pdf.mjs.",
  "It is never committed: *.pdf is ignored by the repository rules.",
  "It exists only so the S-A1 spike can validate the memory-sum command",
  "with a PDF open inside the app WebView.",
  "",
  "Page 1 of 1. Font: Helvetica (base 14, no embedding).",
];

function escapePdfText(text) {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

let stream = "BT\n/F1 16 Tf\n50 780 Td\n18 TL\n";
for (const line of lines) {
  stream += `(${escapePdfText(line)}) Tj T*\n`;
}
stream += "ET\n";

const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] " +
    "/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
  `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
];

let pdf = "%PDF-1.4\n";
const offsets = [];
for (let i = 0; i < objects.length; i++) {
  offsets.push(pdf.length);
  pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
}
const xrefStart = pdf.length;
pdf += `xref\n0 ${objects.length + 1}\n`;
pdf += "0000000000 65535 f \n";
for (const offset of offsets) {
  pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
}
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
pdf += `startxref\n${xrefStart}\n%%EOF\n`;

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, pdf, "ascii");
console.log(`wrote ${out} (${pdf.length} bytes)`);
