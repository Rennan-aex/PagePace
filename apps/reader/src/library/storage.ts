import { type Book, parseBook, sha256Schema } from "@pagepace/schema";

export interface BookRecord {
  id: string;
  title: string;
  author: string | null;
  pageCount: number;
  pdfPath: string;
}

export interface LibraryStorage {
  list(): Promise<BookRecord[]>;
  read(id: string): Promise<{ record: BookRecord; book: Book | null } | null>;
  save(record: BookRecord, book?: Book): Promise<void>;
}

type CacheSlot = 0 | 1;
type BookRow = BookRecord & { cacheSlot: CacheSlot | null };
type SqlValue = string | number | null;
type LibraryDatabase = {
  query(sql: string, values?: SqlValue[]): Promise<{ values?: unknown[] }>;
  run(sql: string, values: SqlValue[]): Promise<unknown>;
};
type BookCache = {
  read(path: string): Promise<string>;
  write(path: string, contents: string): Promise<void>;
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
];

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
      "SELECT id, title, author, pageCount, pdfPath, cacheSlot FROM library_books WHERE id = ?;",
      [id],
    );
    return result.values?.[0] as BookRow | undefined;
  }

  return {
    list: () =>
      serialize(async () => {
        const result = await db.query(
          "SELECT id, title, author, pageCount, pdfPath FROM library_books ORDER BY id;",
        );
        return (result.values ?? []) as BookRecord[];
      }),
    read: (id) =>
      serialize(async () => {
        const row = await find(sha256Schema.parse(id));
        if (!row) return null;
        const { cacheSlot, ...record } = row;
        if (cacheSlot === null) return { record, book: null };

        const book = parseBook(JSON.parse(await cache.read(cachePath(record.id, cacheSlot))));
        if (book.id !== record.id) throw new Error("Cached Book has a different id");
        return { record, book };
      }),
    save: ({ id, title, author, pageCount, pdfPath }, book) =>
      serialize(async () => {
        sha256Schema.parse(id);
        const previous = await find(id);
        let slot = previous?.cacheSlot ?? null;
        if (book !== undefined) {
          const validated = parseBook(book);
          if (validated.id !== id) throw new Error("Book has a different id from its record");
          slot = slot === 0 ? 1 : 0;
          // SQLite publishes the inactive slot only after its contents are fully written.
          await cache.write(cachePath(id, slot), JSON.stringify(validated));
        }
        await db.run(
          `INSERT INTO library_books (id, title, author, pageCount, pdfPath, cacheSlot)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             title = excluded.title,
             author = excluded.author,
             pageCount = excluded.pageCount,
             pdfPath = excluded.pdfPath,
             cacheSlot = excluded.cacheSlot;`,
          [id, title, author, pageCount, pdfPath, slot],
        );
      }),
  };
}
