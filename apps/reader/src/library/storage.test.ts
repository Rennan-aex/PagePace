import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { type Annotation, type Book, SCHEMA_VERSION } from "@pagepace/schema";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { extractStream } from "../../../../packages/extractor/src/pipeline";
import { saveExtractedBook } from "./extract";
import { registerCopiedPdf } from "./import";
import { type BookRecord, createLibraryStorage, libraryMigrations } from "./storage";

// Vitest's Vite version predates Node's SQLite built-in.
const sqlite = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

const record: BookRecord = {
  id: "ab".repeat(32),
  title: "Primeira edição",
  author: null,
  pageCount: 1,
  pdfPath: "pdfs/example.pdf",
};
const book: Book = {
  schemaVersion: SCHEMA_VERSION,
  id: record.id,
  source: { fileName: "example.pdf", pageCount: 1 },
  metadata: { title: "Primeira edição", language: "pt" },
  toc: [],
  blocks: [
    {
      id: "example",
      kind: "paragraph",
      runs: [{ text: "Texto de teste." }],
      origin: { pageFrom: 0, pageTo: 0 },
      confidence: 1,
      flags: [],
    },
  ],
  extraction: { tool: "test", version: "1", avgConfidence: 1, warnings: [] },
};
const highlight: Annotation = {
  id: "highlight-1",
  bookId: record.id,
  page: 0,
  rects: [{ left: 0.1, top: 0.5, right: 0.6, bottom: 0.52 }],
  quote: "Texto de teste.",
  style: "half",
  color: "yellow",
  createdAt: "2026-12-12T10:00:00.000Z",
  updatedAt: "2026-12-12T10:00:00.000Z",
};
const note: Annotation = {
  ...highlight,
  id: "note-1",
  rects: [{ left: 0.1, top: 0.2, right: 0.6, bottom: 0.22 }],
  style: "marker",
  color: "blue",
  note: "Voltar aqui.",
};
const updatedRecord = { ...record, title: "Segunda edição" };
const updatedBook = { ...book, metadata: { ...book.metadata, title: "Segunda edição" } };
// Rebus Community, CC BY 4.0. Source and attribution are in corpus/manifest.yaml.
const rebus = new URL("../../../../corpus/public/n1-en-rebus-philosophy-mind.pdf", import.meta.url);

describe("local library storage", () => {
  let directory: string;
  let db: DatabaseSync | undefined;
  let discarded: string[] = [];

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "pagepace-library-"));
    discarded = [];
  });

  afterEach(async () => {
    db?.close();
    db = undefined;
    await rm(directory, { recursive: true, force: true });
  });

  function open(failWrite = false, failRemove?: string) {
    db?.close();
    const database = new sqlite.DatabaseSync(join(directory, "library.sqlite"));
    db = database;
    const currentVersion = Number(database.prepare("PRAGMA user_version").get()?.user_version);
    for (const { toVersion, statements } of libraryMigrations) {
      if (toVersion > currentVersion) {
        database.exec(
          `BEGIN; ${statements.join("\n")} PRAGMA user_version = ${toVersion}; COMMIT;`,
        );
      }
    }

    return createLibraryStorage(
      {
        async query(sql, values = []) {
          return { values: database.prepare(sql).all(...values) };
        },
        async run(sql, values) {
          database.prepare(sql).run(...values);
        },
      },
      {
        read: (path) => readFile(join(directory, path), "utf8"),
        async remove(path) {
          if (path === failRemove) throw new Error("Injected file removal failure");
          await rm(join(directory, path), { force: true });
        },
        async write(path, contents) {
          const file = join(directory, path);
          await mkdir(dirname(file), { recursive: true });
          await writeFile(file, failWrite ? contents.slice(0, 10) : contents, "utf8");
          if (failWrite) throw new Error("Injected file write failure");
        },
        async discardOcr(id) {
          discarded.push(id);
        },
      },
    );
  }

  it("discards the saved OCR pages of a removed book before its PDF (M4-T02)", async () => {
    const library = open();
    await library.save({ ...record, pageCount: 0 });
    await library.remove(record.id);
    expect(discarded).toEqual([record.id]);
    expect(await library.read(record.id)).toBeNull();
  });

  it("migrates an empty database and reopens the record and its Book", async () => {
    const library = open();
    expect(await library.list()).toEqual([]);
    expect(await library.read(record.id)).toBeNull();
    await library.save(record);
    expect(await open().read(record.id)).toEqual({ record, book: null });
    await open().save(record, book);
    const reopened = open();
    expect(await reopened.list()).toMatchObject([record]);
    expect(await reopened.read(record.id)).toEqual({ record, book });
    await reopened.save(updatedRecord);
    expect(await open().read(record.id)).toEqual({ record: updatedRecord, book });
  });

  it("saves highlights and notes at once and reopens them in page order", async () => {
    const library = open();
    await library.save(record, book);
    await library.saveAnnotation(highlight);
    await library.saveAnnotation(note);
    // A new connection stands for the app reopened after the process ended.
    expect(await open().listAnnotations(record.id)).toEqual([note, highlight]);

    const edited = { ...note, note: "Voltar aqui depois.", updatedAt: "2026-12-12T11:00:00.000Z" };
    await open().saveAnnotation(edited);
    expect(await open().listAnnotations(record.id)).toEqual([edited, highlight]);
    expect(await open().listAnnotations("cd".repeat(32))).toEqual([]);
  });

  it("lists every annotation by last edit and removes one", async () => {
    const library = open();
    await library.save(record, book);
    await library.saveAnnotation(highlight);
    const edited = { ...note, updatedAt: "2026-12-12T12:00:00.000Z" };
    await library.saveAnnotation(edited);
    expect(await open().listAllAnnotations()).toEqual([edited, highlight]);
    await open().removeAnnotation(edited.id);
    expect(await open().listAllAnnotations()).toEqual([highlight]);
    await open().remove(record.id);
    expect(await open().listAllAnnotations()).toEqual([]);
  });

  it("keeps the PDF position and its page progress (A-029)", async () => {
    const library = open();
    await library.save(record, book);
    expect(await library.readPdfPosition(record.id)).toBeNull();
    await library.savePdfPosition(record.id, { page: 3, offset: 0.4 }, 40.4);
    expect(await open().readPdfPosition(record.id)).toEqual({ page: 3, offset: 0.4 });
    expect(await open().list()).toMatchObject([{ progress: 40 }]);
    const reopened = open();
    await reopened.savePdfPosition(record.id, { page: 5, offset: 2 });
    expect(await open().readPdfPosition(record.id)).toEqual({ page: 5, offset: 1 });
    expect(await open().list()).toMatchObject([{ progress: 40 }]);
    await expect(reopened.savePdfPosition(record.id, { page: -1, offset: 0 })).rejects.toThrow();
  });

  it("keeps the text corrections across reopening and leaves the Book untouched (M3-T05)", async () => {
    const library = open();
    await library.save(record, book);
    expect(await library.readOverlay(record.id)).toBeNull();
    const overlay = {
      schemaVersion: SCHEMA_VERSION,
      bookId: record.id,
      ops: [
        {
          id: "fix-1",
          createdAt: "2026-12-13T10:00:00.000Z",
          target: {
            blockId: "example",
            start: 0,
            end: 5,
            quote: "Texto",
            prefix: "",
            suffix: " de teste",
          },
          op: "set_kind" as const,
          kind: "heading" as const,
          level: 2,
        },
      ],
    };
    await library.saveOverlay(overlay);
    expect(await open().readOverlay(record.id)).toEqual(overlay);
    expect((await open().read(record.id))?.book).toEqual(book);
    await expect(open().saveOverlay({ ...overlay, bookId: "nope" })).rejects.toThrow();
  });

  it("rejects an invalid annotation and drops the annotations of a removed book", async () => {
    const library = open();
    await library.save(record, book);
    await expect(library.saveAnnotation({ ...highlight, rects: [] })).rejects.toThrow();
    await library.saveAnnotation(highlight);
    await library.remove(record.id);
    // Nothing is saved for a book that is no longer in the library.
    await library.saveAnnotation(note);
    expect(await open().listAnnotations(record.id)).toEqual([]);
  });

  it("migrates an existing version-one catalog with safe defaults", async () => {
    const previous = new sqlite.DatabaseSync(join(directory, "library.sqlite"));
    const initial = libraryMigrations[0];
    if (!initial) throw new Error("Missing initial migration");
    previous.exec(`${initial.statements.join("\n")} PRAGMA user_version = 1;`);
    previous
      .prepare("INSERT INTO library_books VALUES (?, ?, ?, ?, ?, NULL);")
      .run(record.id, record.title, record.author, record.pageCount, record.pdfPath);
    previous.close();

    expect(await open().list()).toEqual([{ ...record, addedAt: 0, progress: 0, tagIds: [] }]);
  });

  it("keeps the reading state and progress of a book across reopening and re-extraction", async () => {
    const library = open();
    await library.save(record, book);
    expect(await library.readReading(record.id)).toBeNull();
    await library.saveReading(record.id, '{"wordId":"example:1"}', 42.4);
    await open().save(updatedRecord, updatedBook);
    const reopened = open();
    expect(await reopened.readReading(record.id)).toBe('{"wordId":"example:1"}');
    expect(await reopened.list()).toMatchObject([{ id: record.id, progress: 42 }]);
    await reopened.saveReading(record.id, "{}", 140);
    expect(await reopened.list()).toMatchObject([{ progress: 100 }]);
    await reopened.remove(record.id);
    expect(await reopened.readReading(record.id)).toBeNull();
  });

  it("preserves catalog edits across extraction and reopens tags and original filename", async () => {
    const library = open();
    await library.save({ ...record, fileName: "original.pdf", pageCount: 0 });
    await library.saveTag("História");
    const [tag] = await library.listTags();
    if (!tag) throw new Error("Missing tag");
    await library.edit(record.id, {
      title: "Meu título",
      author: "Minha autora",
      tagIds: [tag.id],
    });
    await saveExtractedBook(library, record, book);
    const reopened = open();
    expect(await reopened.list()).toMatchObject([
      {
        title: "Meu título",
        author: "Minha autora",
        pageCount: 1,
        tagIds: [tag.id],
        fileName: "original.pdf",
      },
    ]);
    await reopened.saveTag("Pesquisa", tag.id);
    expect(await reopened.listTags()).toEqual([{ id: tag.id, name: "Pesquisa" }]);
    await reopened.removeTag(tag.id);
    expect(await reopened.listTags()).toEqual([]);
    expect(await reopened.list()).toMatchObject([{ tagIds: [] }]);
  });

  it("resumes deletion of both cached editions and the private PDF after a failure", async () => {
    const source = join(directory, "external.pdf");
    const pdf = join(directory, record.pdfPath);
    await mkdir(dirname(pdf));
    await writeFile(source, "Original");
    await writeFile(pdf, "Private copy");
    const library = open(false, record.pdfPath);
    await library.save(record, book);
    await library.save(updatedRecord, updatedBook);

    await expect(library.remove(record.id)).rejects.toThrow("Injected file removal failure");
    expect(await library.list()).toEqual([]);
    await expect(library.save(record, book)).rejects.toThrow("Book removal is pending");
    const reopened = open();
    await reopened.finishRemovals();
    expect(await reopened.read(record.id)).toBeNull();
    expect(existsSync(pdf)).toBe(false);
    expect(existsSync(join(directory, "books", `${record.id}.0.json`))).toBe(false);
    expect(existsSync(join(directory, "books", `${record.id}.1.json`))).toBe(false);
    expect(await readFile(source, "utf8")).toBe("Original");
    await reopened.save(record);
    expect(await reopened.list()).toHaveLength(1);
  });

  it("keeps a partial file invisible after a failed first save", async () => {
    await expect(open(true).save(record, book)).rejects.toThrow("Injected file write failure");
    expect(await open().list()).toEqual([]);
    await open().save(record, book);
    expect(await open().read(record.id)).toEqual({ record, book });
  });

  it("keeps the previous record and Book on a partial write or SQLite failure", async () => {
    await open().save(record, book);
    await expect(open(true).save(updatedRecord, updatedBook)).rejects.toThrow(
      "Injected file write failure",
    );
    expect(await open().read(record.id)).toEqual({ record, book });

    await expect(open().save({ ...updatedRecord, pageCount: -1 }, updatedBook)).rejects.toThrow(
      "CHECK constraint failed",
    );
    expect(await open().read(record.id)).toEqual({ record, book });
  });

  it("publishes concurrent saves in call order", async () => {
    const library = open();
    const first = library.save(record, book);
    const firstRead = library.read(record.id);
    const second = library.save(updatedRecord, updatedBook);
    await Promise.all([first, second]);
    expect(await firstRead).toEqual({ record, book });
    expect(await open().read(record.id)).toEqual({ record: updatedRecord, book: updatedBook });
  });

  it("reopens the copied PDF without its source and preserves a duplicate's record", async () => {
    const library = open();
    const { id, title, pdfPath } = record;
    const sourcePath = join(directory, "external.pdf");
    const permanentPath = join(directory, pdfPath);
    await mkdir(dirname(permanentPath));
    await writeFile(sourcePath, "PDF bytes");
    await writeFile(permanentPath, await readFile(sourcePath));

    const finish = async (keep: boolean) => expect(keep).toBe(true);
    expect(
      await registerCopiedPdf({ id, title, pdfPath }, async () => library, finish, "Untitled"),
    ).toBe("added");
    await rm(sourcePath);
    const reopened = open();
    expect(
      await registerCopiedPdf(
        { id, title: "Second filename", pdfPath },
        async () => reopened,
        finish,
        "Untitled",
      ),
    ).toBe("duplicate");
    const imported = await reopened.read(id);
    expect(imported).toEqual({ record: { ...record, pageCount: 0 }, book: null });
    expect(await readFile(permanentPath, "utf8")).toBe("PDF bytes");
  });

  it("discards the copy if the library cannot register it", async () => {
    const library = open();
    const { id, title, pdfPath } = record;
    const permanentPath = join(directory, pdfPath);
    await mkdir(dirname(permanentPath));
    await writeFile(permanentPath, "PDF bytes");
    await expect(
      registerCopiedPdf(
        { id, title, pdfPath },
        async () => ({
          ...library,
          save: async () => {
            throw new Error("SQLite write failed");
          },
        }),
        async (keep) => {
          if (!keep) await rm(permanentPath);
        },
        "Untitled",
      ),
    ).rejects.toThrow("SQLite write failed");
    await expect(readFile(permanentPath)).rejects.toThrow("ENOENT");
    expect(await open().list()).toEqual([]);
  });

  it.skipIf(!existsSync(rebus))(
    "publishes the N1 chapters and reopens them without the PDF",
    async () => {
      const library = open();
      const id = "6160c11d7f12e829c3f41680567e1796d639a59e9d3538a06faace596bc407a5";
      const imported = { ...record, id, pageCount: 0 };
      const copy = join(directory, imported.pdfPath);
      await mkdir(dirname(copy));
      await writeFile(copy, await readFile(rebus));
      await library.save(imported);
      const pages: number[] = [];
      let total = 0;
      let result: Book | undefined;

      for await (const event of extractStream(
        { url: pathToFileURL(copy).href, sha256: id },
        {
          fileName: "example.pdf",
          onPageCount: (count) => {
            total = count;
          },
        },
      )) {
        if (event.type === "page") {
          expect(total).toBe(99);
          pages.push(event.page.index + 1);
        }
        if (event.type === "book") result = event.book;
      }

      expect(pages).toEqual(Array.from({ length: 99 }, (_, index) => index + 1));
      if (!result) throw new Error("Extraction did not emit a Book");
      await saveExtractedBook(library, imported, result);
      await rm(copy);

      const cached = await open().read(id);
      expect(cached?.record).toMatchObject({ pageCount: 99, pdfPath: imported.pdfPath });
      expect(cached?.book?.toc).toHaveLength(23);
      expect(
        cached?.book?.toc.filter(({ level }) => level === 2).map(({ title }) => title),
      ).toEqual([
        "Substance Dualism in Descartes",
        "Materialism and Behaviorism",
        "Functionalism",
        "Property Dualism",
        "Qualia and Raw Feels",
        "Consciousness",
        "Concepts and Content",
        "Freedom of the Will",
      ]);
    },
    20_000,
  );
});
