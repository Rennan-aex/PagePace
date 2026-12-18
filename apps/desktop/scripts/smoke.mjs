// Opening test for M5-T01 and the local library of M5-T02: runs the release build with
// --probe and checks what the shell reports. In a throwaway library folder it imports a PDF
// made here (no PDF in git), moves the original away, opens the shell again offline and
// checks that the PDF, the Book and the metadata came back, then measures the Notes search
// and filter with 5,000 notes. M5-T03: in a third folder it imports a 300-page book with an
// image on every page and, while the text is extracted, opens both readers (desktop-reader-
// probe.ts): first page, scroll, memory, selection, note under the pointer and shortcuts.
// M5-T04: back up the first library, change it, restore the backup and open it again; and
// during every run, list the TCP connections of the program and its WebView2 processes.
import { execFile, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const NOTES = 5000;
const LIMIT_MS = 100;
const BOOK_PAGES = 300;
/** Ceilings of the reader probe on this PC class (A-110). */
const FIRST_PAGE_MS = 2000;
const MAX_CANVASES = 8;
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

/**
 * A 300-page book: twenty lines of text and a 600 x 400 picture on every page, so the
 * viewer draws images and the extraction has real work while the reader is open.
 */
function bookPdf(pages) {
  const words =
    "o leitor segue a linha do texto enquanto a pagina desce devagar e cada frase volta ao seu lugar".split(
      " ",
    );
  const chunks = [];
  const offsets = [];
  let size = 0;
  const add = (body) => {
    offsets.push(size);
    const head = Buffer.from(`${offsets.length} 0 obj\n`, "latin1");
    const tail = Buffer.from("\nendobj\n", "latin1");
    const part = Buffer.concat([
      head,
      Buffer.isBuffer(body) ? body : Buffer.from(body, "latin1"),
      tail,
    ]);
    chunks.push(part);
    size += part.length;
  };
  const kids = Array.from({ length: pages }, (_, index) => `${5 + index * 3} 0 R`).join(" ");
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add(`<< /Type /Pages /Kids [${kids}] /Count ${pages} >>`);
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  add("<< /Title (Livro longo de teste) /Author (PagePace) >>");
  for (let page = 0; page < pages; page += 1) {
    const pageObject = 5 + page * 3;
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> /XObject << /Im1 ${pageObject + 2} 0 R >> >> /Contents ${pageObject + 1} 0 R >>`,
    );
    const lines = [`BT /F1 18 Tf 72 740 Td (Capitulo ${page + 1}) Tj ET`];
    for (let line = 0; line < 20; line += 1) {
      const text = Array.from(
        { length: 11 },
        (_, n) => words[(page + line * 3 + n) % words.length],
      ).join(" ");
      lines.push(`BT /F1 11 Tf 72 ${712 - line * 16} Td (${text}.) Tj ET`);
    }
    lines.push("q 468 0 0 312 72 60 cm /Im1 Do Q");
    const content = lines.join("\n");
    add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    const width = 600;
    const height = 400;
    const pixels = Buffer.alloc(width * height * 3);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const at = (y * width + x) * 3;
        pixels[at] = (x + page * 7) % 256;
        pixels[at + 1] = (y + page * 13) % 256;
        pixels[at + 2] = ((x ^ y) + page) % 256;
      }
    }
    const packed = deflateSync(pixels);
    add(
      Buffer.concat([
        Buffer.from(
          `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${packed.length} >>\nstream\n`,
          "latin1",
        ),
        packed,
        Buffer.from("\nendstream", "latin1"),
      ]),
    );
  }
  const header = Buffer.from("%PDF-1.4\n", "latin1");
  const body = Buffer.concat(chunks);
  let xref = `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets)
    xref += `${String(offset + header.length).padStart(10, "0")} 00000 n \n`;
  xref += `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${header.length + body.length}\n%%EOF\n`;
  return Buffer.concat([header, body, Buffer.from(xref, "latin1")]);
}

/** Remote TCP endpoints of a process and its children (the WebView2 processes). */
const CONNECTIONS = `
$root = [int]$args[0]
$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId
$ids = @($root)
do {
  $count = $ids.Count
  $ids = @($ids + ($all | Where-Object { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId } | ForEach-Object ProcessId))
} while ($ids.Count -gt $count)
Get-NetTCPConnection -ErrorAction SilentlyContinue |
  Where-Object { $ids -contains $_.OwningProcess -and @('0.0.0.0', '::', '127.0.0.1', '::1') -notcontains $_.RemoteAddress } |
  ForEach-Object { "$($_.RemoteAddress):$($_.RemotePort)" }
`;
const network = new Set();

function connectionsOf(pid) {
  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", `& {${CONNECTIONS}} ${pid}`],
      { timeout: 20_000 },
      (_error, stdout) =>
        resolve(
          String(stdout ?? "")
            .split(/\r?\n/)
            .filter(Boolean),
        ),
    );
  });
}

async function probe(name, folder, ...args) {
  const out = join(work, `${name}.json`);
  const started = performance.now();
  const child = spawn(exe, ["--probe", out, "--probe-data", folder, ...args], { stdio: "ignore" });
  const exited = new Promise((resolve) => child.on("exit", resolve));
  const killer = setTimeout(() => child.kill(), 280_000);
  let running = true;
  void exited.then(() => {
    running = false;
  });
  while (running) {
    for (const endpoint of await connectionsOf(child.pid)) network.add(`${name} ${endpoint}`);
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 1000))]);
  }
  clearTimeout(killer);
  const code = await exited;
  if (code !== 0) console.error(`The shell exited with code ${code}`);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  const report = JSON.parse(readFileSync(out, "utf8"));
  console.log(`--- ${name} (${seconds} s)`);
  console.log(JSON.stringify(report, null, 2));
  return report;
}

const source = join(work, "Downloads", "Livro de teste.pdf");
mkdirSync(join(work, "Downloads"));
writeFileSync(source, samplePdf(), "latin1");

const first = await probe("import", data, "--probe-import", source);
// The original leaves its folder (and the machine has no network: the CSP blocks it).
const moved = join(work, "Moved.pdf");
renameSync(source, moved);
rmSync(moved);
const second = await probe("reopen", data, "--probe-notes", String(NOTES));

// M5-T03: the readers, in a library of their own, while a long book is imported.
const longBook = join(work, "Downloads", "Livro longo.pdf");
writeFileSync(longBook, bookPdf(BOOK_PAGES));
const readerData = join(work, "reader-library");
const third = await probe("reader", readerData, "--probe-import", longBook, "--probe-reader");

// M5-T04: back up the first library, change it, restore the backup, open it again.
const backups = join(work, "Backups");
mkdirSync(backups);
const backedUp = await probe("backup", data, "--probe-backup", backups);
const copy = backedUp.page?.library?.backup?.saved?.path ?? join(backups, "missing");
const restoring = await probe("restore", data, "--probe-restore", copy);
const restored = (await probe("restored", data)).page?.library ?? {};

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
const reader = third.page?.library?.reader ?? {};
const standard = reader.standard ?? {};
const dynamic = reader.dynamic ?? {};
Object.assign(checks, {
  "reader opened while importing": reader.extractingAtOpen === true,
  [`first page <= ${FIRST_PAGE_MS} ms`]:
    standard.firstPageMs > 0 && standard.firstPageMs <= FIRST_PAGE_MS,
  [`scrolled ${BOOK_PAGES} pages`]: standard.scroll?.pages === BOOK_PAGES,
  [`at most ${MAX_CANVASES} pages drawn at once`]:
    standard.scroll?.maxCanvases > 0 && standard.scroll.maxCanvases <= MAX_CANVASES,
  "selection bar and picker": standard.selectionBar === true && standard.picker === true,
  "highlight and note saved": standard.highlightSaved === true && standard.noteSaved === true,
  "note under the pointer": standard.hoverNote === true,
  "PageDown and Ctrl + in the PDF": standard.pageDown === true && standard.zoomIn === true,
  "Esc closes the PDF and keeps the position":
    standard.escapeCloses === true && standard.positionSaved === true,
  "back to the note's passage": standard.goToNote === true,
  "context below shown": dynamic.belowShown === true,
  "arrows move 1 and 5 words": dynamic.oneWord === true && dynamic.fiveWords === true,
  "Space plays and pauses":
    dynamic.playing === true && dynamic.paused === true && dynamic.movedWhileReading === true,
  "current word marked below": dynamic.currentInBelow === true,
  "click on a word below": dynamic.clickedWord === true,
  "Esc closes the dynamic reader": dynamic.escapeCloses === true,
});
const backup = backedUp.page?.library ?? {};
Object.assign(checks, {
  "backup written": backup.backup?.saved?.books === 1 && backup.backup.saved.annotations === NOTES,
  "library changed after the backup":
    backup.backup?.titleAfterChange === "Changed after the backup" &&
    backup.backup?.notesAfterChange === NOTES - 1,
  "backup restored": restoring.page?.library?.restore?.restored === true,
  "title back from the backup": restored.title === "Livro de teste do Windows",
  "notes back from the backup": restored.annotations === NOTES,
  "PDF position back from the backup": restored.pdfPosition?.offset === 0.42,
  "settings back from the backup": restored.defaultSpeed === "321",
  "PDF and Book back from the backup": restored.pdfMatches === true && restored.bookBlocks > 0,
  "library of before kept": existsSync(join(data, "before-restore", "pagepace_library.db")),
  "no network connection in any run": network.size === 0,
});
for (const [name, ok] of Object.entries(checks)) console.log(`${ok ? "OK  " : "FAIL"} ${name}`);
console.log(
  `Notes: load ${notes.loadMs} ms, search ${notes.searchMs} ms, filter ${notes.filterMs} ms`,
);
const scroll = standard.scroll ?? {};
console.log(
  `Reader: first page ${standard.firstPageMs} ms; ${scroll.pages} pages in ${scroll.totalMs} ms ` +
    `(p50 ${scroll.p50Ms}, p95 ${scroll.p95Ms}, max ${scroll.maxMs} ms, ${scroll.maxCanvases} canvases, ` +
    `${scroll.longTasks} long tasks up to ${scroll.longestTaskMs} ms); JS heap MB ${JSON.stringify(standard.heapMb)}`,
);
if (network.size) console.log(`Connections: ${[...network].join(", ")}`);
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
