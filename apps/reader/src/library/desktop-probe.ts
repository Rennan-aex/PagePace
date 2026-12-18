// M5-T02: what the opening probe of the Windows shell checks in the real page (`smoke.mjs`).
// Loaded only when the shell runs with `--probe`, in a throwaway library folder.
import type { Annotation } from "@pagepace/schema";
import { noteBooks, selectNotes } from "../notes/notes";
import { type DesktopProbe, desktopFileSize, desktopFileUrl, invoke } from "./desktop";
import type { LibraryStorage } from "./storage";

const WAIT_MS = 150_000;
const NOTE_WORDS = ["capítulo", "memória", "voltar", "citação", "ideia", "rever", "nota"];

function hex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function extractedBooks(library: LibraryStorage, waitForBook: boolean) {
  const started = performance.now();
  while (true) {
    const books = await library.list();
    const done = books.some((book) => book.pageCount > 0);
    if (done || !waitForBook || performance.now() - started > WAIT_MS) return books;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

function sampleNotes(bookId: string, count: number): Annotation[] {
  return Array.from({ length: count }, (_, index) => {
    const time = new Date(Date.UTC(2026, 0, 1) + index * 60_000).toISOString();
    const word = NOTE_WORDS[index % NOTE_WORDS.length];
    return {
      id: `probe-note-${index}`,
      bookId,
      page: index % 50,
      rects: [
        { left: 0.1, top: (index % 90) / 100, right: 0.8, bottom: (index % 90) / 100 + 0.02 },
      ],
      quote: `Trecho marcado número ${index}.`,
      style: "half",
      color: "yellow",
      note: `Nota ${index}: ${word} para o estudo da semana ${index % 52}.`,
      createdAt: time,
      updatedAt: time,
    };
  });
}

function timed<T>(work: () => T): { value: T; ms: number } {
  const started = performance.now();
  const value = work();
  return { value, ms: Math.round((performance.now() - started) * 10) / 10 };
}

/** Search and filter of the Notes tab (`notes-view.ts` render) over `count` saved notes. */
async function measureNotes(library: LibraryStorage, bookId: string, count: number) {
  // One statement seeds the notes; the measured reads go through storage.ts as in the app.
  await invoke("library_run", {
    sql: `INSERT OR REPLACE INTO library_annotations (id, bookId, page, top, updatedAt, data)
          SELECT json_extract(value, '$.id'), json_extract(value, '$.bookId'),
                 json_extract(value, '$.page'), json_extract(value, '$.rects[0].top'),
                 json_extract(value, '$.updatedAt'), value
          FROM json_each(?);`,
    values: [JSON.stringify(sampleNotes(bookId, count))],
  });
  const loadStarted = performance.now();
  const [annotations, catalog] = await Promise.all([library.listAllAnnotations(), library.list()]);
  const loadMs = Math.round((performance.now() - loadStarted) * 10) / 10;
  const books = catalog.map(({ id, title }) => ({ id, title }));
  const render = (query: string, filterBook: string | null) => {
    noteBooks(annotations, books, query);
    selectNotes(annotations, books, { query: "", bookId: null });
    return selectNotes(annotations, books, { query, bookId: filterBook }).length;
  };
  const search = timed(() => render("memoria semana", null));
  const filter = timed(() => render("", bookId));
  return {
    notes: annotations.length,
    loadMs,
    searchMs: search.ms,
    searchResults: search.value,
    filterMs: filter.ms,
    filterResults: filter.value,
  };
}

export async function runProbe(library: LibraryStorage, probe: DesktopProbe) {
  // M5-T03: the readers open as soon as the copy is in the library, while the text is
  // still being extracted ("com importação").
  const reader = probe.reader
    ? await import("./desktop-reader-probe").then((m) => m.runReaderProbe(library))
    : null;
  const books = await extractedBooks(library, probe.importing);
  const first = books[0];
  if (!first) return { books: 0 };
  const stored = await library.read(first.id);
  const response = await fetch(await desktopFileUrl(first.pdfPath));
  const bytes = await response.arrayBuffer();
  const pdfHash = hex(await crypto.subtle.digest("SHA-256", bytes));
  return {
    books: books.length,
    title: first.title,
    fileName: first.fileName ?? null,
    pageCount: first.pageCount,
    bookBlocks: stored?.book?.blocks.length ?? 0,
    pdfSize: await desktopFileSize(first.pdfPath),
    pdfMatches: response.ok && pdfHash === first.id,
    notes: probe.notes > 0 ? await measureNotes(library, first.id, probe.notes) : null,
    reader,
  };
}
