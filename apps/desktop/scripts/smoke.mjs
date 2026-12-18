// Opening test for M5-T01 and the local library of M5-T02: runs the release build with
// --probe and checks what the shell reports. In a throwaway library folder it imports a PDF
// made here (no PDF in git), moves the original away, opens the shell again offline and
// checks that the PDF, the Book and the metadata came back, then measures the Notes search
// and filter with 5,000 notes.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const NOTES = 5000;
const LIMIT_MS = 100;
const exe =
  process.argv[2] ??
  fileURLToPath(new URL("../src-tauri/target/release/pagepace-desktop.exe", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "pagepace-smoke-"));
const data = join(work, "library");

/** A small PDF with a text layer, written byte by byte with its cross-reference table. */
function samplePdf() {
  const lines = [
    "Capitulo 1",
    "O PagePace guarda uma copia deste livro na pasta do programa.",
    "Depois de mover o arquivo original, o livro continua na biblioteca.",
    "Este texto existe so para o teste de abertura no Windows.",
  ];
  const text = lines
    .map((line, index) => `BT /F1 ${index ? 12 : 18} Tf 72 ${720 - index * 28} Td (${line}) Tj ET`)
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Title (Livro de teste do Windows) /Author (PagePace) >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return pdf;
}

function probe(name, ...args) {
  const out = join(work, `${name}.json`);
  const started = performance.now();
  try {
    execFileSync(exe, ["--probe", out, "--probe-data", data, ...args], { timeout: 150_000 });
  } catch (error) {
    console.error(`The shell exited with an error: ${error.message}`);
  }
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  const report = JSON.parse(readFileSync(out, "utf8"));
  console.log(`--- ${name} (${seconds} s)`);
  console.log(JSON.stringify(report, null, 2));
  return report;
}

const source = join(work, "Downloads", "Livro de teste.pdf");
mkdirSync(join(work, "Downloads"));
writeFileSync(source, samplePdf(), "latin1");

const first = probe("import", "--probe-import", source);
// The original leaves its folder (and the machine has no network: the CSP blocks it).
const moved = join(work, "Moved.pdf");
renameSync(source, moved);
rmSync(moved);
const second = probe("reopen", "--probe-notes", String(NOTES));

const page = second.page ?? {};
const library = page.library ?? {};
const notes = library.notes ?? {};
const checks = {
  "WebView2 version": Boolean(second.webviewVersion),
  "reader painted": page.mainChildren > 0,
  "local storage": page.localStorage === true,
  "app data writable": second.appDataWritable === true,
  "served from the app": page.origin === "http://tauri.localhost",
  "remote requests blocked": page.remoteBlocked === true,
  "library in the probe folder": second.libraryDir === data,
  "PDF imported and extracted": first.page?.library?.pageCount === 1,
  "book back after moving the source": library.books === 1 && library.pageCount === 1,
  "metadata back": library.title === "Livro de teste do Windows",
  "Book back from the cache": library.bookBlocks > 0,
  "private PDF intact": library.pdfMatches === true,
  [`${NOTES} notes saved`]: notes.notes === NOTES,
  [`search <= ${LIMIT_MS} ms`]: notes.searchMs <= LIMIT_MS && notes.searchResults > 0,
  [`filter <= ${LIMIT_MS} ms`]: notes.filterMs <= LIMIT_MS && notes.filterResults === NOTES,
};
for (const [name, ok] of Object.entries(checks)) console.log(`${ok ? "OK  " : "FAIL"} ${name}`);
console.log(
  `Notes: load ${notes.loadMs} ms, search ${notes.searchMs} ms, filter ${notes.filterMs} ms`,
);
if (Object.values(checks).some((ok) => !ok)) {
  console.log(`Reports and the test library were kept in ${work}`);
  process.exit(1);
}
// WebView2 may hold its profile folder for a moment after the shell exits.
try {
  rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
} catch {
  console.log(`Could not remove ${work}; Windows cleans the temporary folder later.`);
}
