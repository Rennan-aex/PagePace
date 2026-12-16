import {
  type Annotation,
  type Book,
  type Overlay,
  overlaySchema,
  parseAnnotation,
  parseBook,
  parseWith,
  sha256Schema,
} from "@pagepace/schema";

export interface BookRecord {
  id: string;
  title: string;
  author: string | null;
  pageCount: number;
  pdfPath: string;
  fileName?: string;
}

export interface CatalogBook extends BookRecord {
  addedAt: number;
  tagIds: number[];
  progress: number;
}

export interface Tag {
  id: number;
  name: string;
}

export interface LibraryStorage {
  list(): Promise<CatalogBook[]>;
  read(id: string): Promise<{ record: BookRecord; book: Book | null } | null>;
  save(record: BookRecord, book?: Book): Promise<void>;
  edit(id: string, edit: Pick<CatalogBook, "title" | "author" | "tagIds">): Promise<void>;
  remove(id: string): Promise<void>;
  finishRemovals(): Promise<void>;
  listTags(): Promise<Tag[]>;
  saveTag(name: string, id?: number): Promise<void>;
  removeTag(id: number): Promise<void>;
  /** Serialized dynamic reading state of a book (M2-T04), or null before the first reading. */
  readReading(id: string): Promise<string | null>;
  saveReading(id: string, reading: string, progress: number): Promise<void>;
  /** Highlights and notes of a book on the original PDF, by page (M3-T03, A-019). */
  listAnnotations(bookId: string): Promise<Annotation[]>;
  /** Saves at once a new or edited annotation (A-014). */
  saveAnnotation(annotation: Annotation): Promise<void>;
  /** Highlights and notes of every book still in the library, last edited first (M3-T04). */
  listAllAnnotations(): Promise<Annotation[]>;
  removeAnnotation(id: string): Promise<void>;
  /** Where the standard reading of a book stopped (A-029), or null before the first one. */
  readPdfPosition(id: string): Promise<PdfPosition | null>;
  /** Saves the PDF position; `progress` is the current page over the page count. */
  savePdfPosition(id: string, position: PdfPosition, progress?: number): Promise<void>;
  /** The user's corrections of the extracted text (M3-T05, A-032), or null before the first. */
  readOverlay(id: string): Promise<Overlay | null>;
  /** Saves the whole correction layer; the extracted Book and the PDF stay untouched. */
  saveOverlay(overlay: Overlay): Promise<void>;
}

/** Page (from 0) and share (0 to 1) of that page above the top of the screen (A-029). */
export interface PdfPosition {
  page: number;
  offset: number;
}

/** The stored PDF position, or null when it is missing or malformed. */
export function parsePdfPosition(raw: string | null | undefined): PdfPosition | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    const { page, offset } = value;
    if (typeof page !== "number" || !Number.isInteger(page) || page < 0) return null;
    if (typeof offset !== "number" || !Number.isFinite(offset)) return null;
    return { page, offset: Math.min(1, Math.max(0, offset)) };
  } catch {
    return null;
  }
}

type CacheSlot = 0 | 1;
type BookRow = BookRecord & { cacheSlot: CacheSlot | null; deleting: number };
type CatalogRow = BookRecord & Omit<CatalogBook, "tagIds"> & { tagIds: string };
type SqlValue = string | number | null;
type LibraryDatabase = {
  query(sql: string, values?: SqlValue[]): Promise<{ values?: unknown[] }>;
  run(sql: string, values: SqlValue[]): Promise<unknown>;
};
type BookCache = {
  read(path: string): Promise<string>;
  write(path: string, contents: string): Promise<void>;
  remove(path: string): Promise<void>;
  /** Stops and deletes the saved OCR pages of a book that leaves the library (M4-T02). */
  discardOcr?(id: string): Promise<void>;
};

export const libraryMigrations = [
  {
    toVersion: 1,
    statements: [
      `CREATE TABLE library_books (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        author TEXT,
        pageCount INTEGER NOT NULL CHECK (pageCount >= 0),
        pdfPath TEXT NOT NULL,
        cacheSlot INTEGER CHECK (cacheSlot IN (0, 1))
      );`,
    ],
  },
  {
    toVersion: 2,
    statements: [
      "ALTER TABLE library_books ADD COLUMN fileName TEXT;",
      "ALTER TABLE library_books ADD COLUMN addedAt INTEGER NOT NULL DEFAULT 0;",
      "ALTER TABLE library_books ADD COLUMN tagIds TEXT NOT NULL DEFAULT '[]';",
      "ALTER TABLE library_books ADD COLUMN progress INTEGER NOT NULL DEFAULT 0;",
      "ALTER TABLE library_books ADD COLUMN edited INTEGER NOT NULL DEFAULT 0;",
      "ALTER TABLE library_books ADD COLUMN deleting INTEGER NOT NULL DEFAULT 0;",
      `CREATE TABLE library_tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        normalizedName TEXT NOT NULL UNIQUE
      );`,
    ],
  },
  {
    toVersion: 3,
    statements: [
      `CREATE TRIGGER library_remove_tag AFTER DELETE ON library_tags
        BEGIN
          UPDATE library_books
          SET tagIds = (SELECT json_group_array(value) FROM json_each(tagIds) WHERE value <> OLD.id)
          WHERE EXISTS (SELECT 1 FROM json_each(tagIds) WHERE value = OLD.id);
        END;`,
    ],
  },
  {
    toVersion: 4,
    statements: ["ALTER TABLE library_books ADD COLUMN reading TEXT;"],
  },
  {
    toVersion: 5,
    statements: [
      // The validated Annotation is kept whole as JSON; the columns only sort and filter.
      `CREATE TABLE library_annotations (
        id TEXT PRIMARY KEY NOT NULL,
        bookId TEXT NOT NULL,
        page INTEGER NOT NULL CHECK (page >= 0),
        top REAL NOT NULL,
        updatedAt TEXT NOT NULL,
        data TEXT NOT NULL
      );`,
      "CREATE INDEX library_annotations_book ON library_annotations (bookId, page, top);",
    ],
  },
  {
    toVersion: 6,
    statements: ["ALTER TABLE library_books ADD COLUMN pdfPosition TEXT;"],
  },
  {
    toVersion: 7,
    statements: ["ALTER TABLE library_books ADD COLUMN overlay TEXT;"],
  },
];

function withFileName<T extends { fileName?: string | null }>(row: T): T {
  if (row.fileName === null) delete row.fileName;
  return row;
}

function cachePath(id: string, slot: CacheSlot): string {
  return `books/${id}.${slot}.json`;
}

export function createLibraryStorage(db: LibraryDatabase, cache: BookCache): LibraryStorage {
  // A reader that saw the old slot must finish before a writer can reuse it.
  let pending: Promise<unknown> = Promise.resolve();
  function serialize<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(operation);
    pending = result.catch(() => undefined);
    return result;
  }

  async function find(id: string): Promise<BookRow | undefined> {
    const result = await db.query(
      "SELECT id, title, author, pageCount, pdfPath, fileName, cacheSlot, deleting FROM library_books WHERE id = ?;",
      [id],
    );
    return result.values?.[0] as BookRow | undefined;
  }

  async function removeFiles({ id, pdfPath }: Pick<BookRecord, "id" | "pdfPath">) {
    await cache.discardOcr?.(id);
    await cache.remove(cachePath(id, 0));
    await cache.remove(cachePath(id, 1));
    await cache.remove(pdfPath);
    await db.run("DELETE FROM library_annotations WHERE bookId = ?;", [id]);
    await db.run("DELETE FROM library_books WHERE id = ? AND deleting = 1;", [id]);
  }

  return {
    list: () =>
      serialize(async () => {
        const result = await db.query(
          `SELECT id, title, author, pageCount, pdfPath, fileName, addedAt, tagIds, progress
           FROM library_books WHERE deleting = 0 ORDER BY addedAt DESC, rowid DESC;`,
        );
        return ((result.values ?? []) as CatalogRow[]).map(({ tagIds, ...row }) => ({
          ...withFileName(row),
          tagIds: JSON.parse(tagIds) as number[],
        }));
      }),
    read: (id) =>
      serialize(async () => {
        const row = await find(sha256Schema.parse(id));
        if (!row || row.deleting) return null;
        const { cacheSlot, deleting: _, ...raw } = row;
        const record = withFileName(raw);
        if (cacheSlot === null) return { record, book: null };

        const book = parseBook(JSON.parse(await cache.read(cachePath(record.id, cacheSlot))));
        if (book.id !== record.id) throw new Error("Cached Book has a different id");
        return { record, book };
      }),
    save: ({ id, title, author, pageCount, pdfPath, fileName }, book) =>
      serialize(async () => {
        sha256Schema.parse(id);
        const previous = await find(id);
        if (previous?.deleting) throw new Error("Book removal is pending");
        let slot = previous?.cacheSlot ?? null;
        if (book !== undefined) {
          const validated = parseBook(book);
          if (validated.id !== id) throw new Error("Book has a different id from its record");
          slot = slot === 0 ? 1 : 0;
          // SQLite publishes the inactive slot only after its contents are fully written.
          await cache.write(cachePath(id, slot), JSON.stringify(validated));
        }
        await db.run(
          `INSERT INTO library_books (id, title, author, pageCount, pdfPath, cacheSlot, fileName, addedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, unixepoch())
           ON CONFLICT(id) DO UPDATE SET
             title = CASE WHEN edited = 0 OR ? = 0 THEN excluded.title ELSE title END,
             author = CASE WHEN edited = 0 OR ? = 0 THEN excluded.author ELSE author END,
             pageCount = excluded.pageCount,
             pdfPath = excluded.pdfPath,
             fileName = COALESCE(excluded.fileName, fileName),
             cacheSlot = excluded.cacheSlot;`,
          [
            id,
            title,
            author,
            pageCount,
            pdfPath,
            slot,
            fileName ?? null,
            Number(!!book),
            Number(!!book),
          ],
        );
      }),
    edit: (id, { title, author, tagIds }) =>
      serialize(async () => {
        await db.run(
          "UPDATE library_books SET title = ?, author = ?, tagIds = ?, edited = 1 WHERE id = ? AND deleting = 0;",
          [title, author, JSON.stringify(tagIds), sha256Schema.parse(id)],
        );
      }),
    remove: (id) =>
      serialize(async () => {
        const row = await find(sha256Schema.parse(id));
        if (!row) return;
        await db.run("UPDATE library_books SET deleting = 1 WHERE id = ?;", [id]);
        await removeFiles(row);
      }),
    finishRemovals: () =>
      serialize(async () => {
        const { values } = await db.query(
          "SELECT id, pdfPath FROM library_books WHERE deleting = 1;",
        );
        for (const row of (values ?? []) as Pick<BookRecord, "id" | "pdfPath">[]) {
          await removeFiles(row);
        }
      }),
    listTags: () =>
      serialize(async () => {
        const result = await db.query("SELECT id, name FROM library_tags ORDER BY id;");
        return (result.values ?? []) as Tag[];
      }),
    saveTag: (name, id) =>
      serialize(async () => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const normalized = trimmed.normalize("NFC").toLowerCase();
        if (id === undefined) {
          await db.run("INSERT INTO library_tags (name, normalizedName) VALUES (?, ?);", [
            trimmed,
            normalized,
          ]);
        } else {
          await db.run("UPDATE library_tags SET name = ?, normalizedName = ? WHERE id = ?;", [
            trimmed,
            normalized,
            id,
          ]);
        }
      }),
    removeTag: (id) =>
      serialize(async () => {
        await db.run("DELETE FROM library_tags WHERE id = ?;", [id]);
      }),
    readReading: (id) =>
      serialize(async () => {
        const result = await db.query(
          "SELECT reading FROM library_books WHERE id = ? AND deleting = 0;",
          [sha256Schema.parse(id)],
        );
        const row = result.values?.[0] as { reading: string | null } | undefined;
        return row?.reading ?? null;
      }),
    saveReading: (id, reading, progress) =>
      serialize(async () => {
        const percent = Math.min(100, Math.max(0, Math.round(progress)));
        await db.run(
          "UPDATE library_books SET reading = ?, progress = ? WHERE id = ? AND deleting = 0;",
          [reading, percent, sha256Schema.parse(id)],
        );
      }),
    listAnnotations: (bookId) =>
      serialize(async () => {
        const { values } = await db.query(
          "SELECT data FROM library_annotations WHERE bookId = ? ORDER BY page, top, rowid;",
          [sha256Schema.parse(bookId)],
        );
        return ((values ?? []) as { data: string }[]).map(({ data }) =>
          parseAnnotation(JSON.parse(data)),
        );
      }),
    saveAnnotation: (annotation) =>
      serialize(async () => {
        const valid = parseAnnotation(annotation);
        const top = Math.min(...valid.rects.map((rect) => rect.top));
        await db.run(
          `INSERT INTO library_annotations (id, bookId, page, top, updatedAt, data)
           SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS
             (SELECT 1 FROM library_books WHERE id = ? AND deleting = 0)
           ON CONFLICT(id) DO UPDATE SET
             page = excluded.page, top = excluded.top,
             updatedAt = excluded.updatedAt, data = excluded.data;`,
          [
            valid.id,
            valid.bookId,
            valid.page,
            top,
            valid.updatedAt,
            JSON.stringify(valid),
            valid.bookId,
          ],
        );
      }),
    listAllAnnotations: () =>
      serialize(async () => {
        const { values } = await db.query(
          `SELECT a.data FROM library_annotations a
           JOIN library_books b ON b.id = a.bookId AND b.deleting = 0
           ORDER BY a.updatedAt DESC, a.rowid DESC;`,
        );
        return ((values ?? []) as { data: string }[]).map(({ data }) =>
          parseAnnotation(JSON.parse(data)),
        );
      }),
    removeAnnotation: (id) =>
      serialize(async () => {
        await db.run("DELETE FROM library_annotations WHERE id = ?;", [id]);
      }),
    readPdfPosition: (id) =>
      serialize(async () => {
        const result = await db.query(
          "SELECT pdfPosition FROM library_books WHERE id = ? AND deleting = 0;",
          [sha256Schema.parse(id)],
        );
        const row = result.values?.[0] as { pdfPosition: string | null } | undefined;
        return parsePdfPosition(row?.pdfPosition);
      }),
    savePdfPosition: (id, position, progress) =>
      serialize(async () => {
        const valid = parsePdfPosition(JSON.stringify(position));
        if (!valid) throw new Error("Invalid PDF position");
        const json = JSON.stringify(valid);
        if (progress === undefined) {
          await db.run("UPDATE library_books SET pdfPosition = ? WHERE id = ? AND deleting = 0;", [
            json,
            sha256Schema.parse(id),
          ]);
          return;
        }
        const percent = Math.min(100, Math.max(0, Math.round(progress)));
        await db.run(
          "UPDATE library_books SET pdfPosition = ?, progress = ? WHERE id = ? AND deleting = 0;",
          [json, percent, sha256Schema.parse(id)],
        );
      }),
    readOverlay: (id) =>
      serialize(async () => {
        const result = await db.query(
          "SELECT overlay FROM library_books WHERE id = ? AND deleting = 0;",
          [sha256Schema.parse(id)],
        );
        const row = result.values?.[0] as { overlay: string | null } | undefined;
        if (!row?.overlay) return null;
        return parseWith(overlaySchema, JSON.parse(row.overlay), "Overlay");
      }),
    saveOverlay: (overlay) =>
      serialize(async () => {
        const valid = parseWith(overlaySchema, overlay, "Overlay");
        await db.run("UPDATE library_books SET overlay = ? WHERE id = ? AND deleting = 0;", [
          JSON.stringify(valid),
          sha256Schema.parse(valid.bookId),
        ]);
      }),
  };
}
