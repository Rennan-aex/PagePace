const schema = `
  CREATE TABLE book_parts (
    id INTEGER, part INTEGER, payload TEXT NOT NULL, PRIMARY KEY(id, part)
  );
  CREATE TABLE notes (
    id INTEGER PRIMARY KEY, bookId INTEGER, blockId TEXT,
    startOffset INTEGER, endOffset INTEGER, body TEXT, tag TEXT
  );
  CREATE INDEX notes_by_tag ON notes(tag);
  CREATE TABLE boxes (
    id INTEGER PRIMARY KEY, bookId INTEGER, page INTEGER, text TEXT,
    x INTEGER, y INTEGER, width INTEGER, height INTEGER
  );
  CREATE INDEX boxes_by_page ON boxes(bookId, page);
`;

export async function openSqliteAdapter({ execute, batch, query, dispose }) {
  try {
    await execute(schema);
    const [{ version, ftsCompiled }] = await query(
      "SELECT sqlite_version() AS version, sqlite_compileoption_used('ENABLE_FTS5') AS ftsCompiled",
    );
    let fts5 = "FTS5 com trigramas disponível";
    try {
      await execute("CREATE VIRTUAL TABLE note_search USING fts5(body, tokenize='trigram');");
    } catch (error) {
      const reason = String(error);
      if (!/no such (module|tokenizer)/i.test(reason)) throw error;
      fts5 = reason;
    }

    async function ids(sql, value) {
      return (await query(sql, [value])).map(({ id }) => id);
    }

    const hasSearchIndex = fts5 === "FTS5 com trigramas disponível";
    return {
      runtime: { version, ftsCompiled },
      fts5,
      dispose,
      writeBooks: (books) => {
        const rows = [];
        // Keep each result row within the Android cursor window.
        const partSize = 128 * 1024;
        for (const { id, payload } of books) {
          for (let offset = 0; offset < payload.length; offset += partSize) {
            rows.push([id, offset / partSize, payload.slice(offset, offset + partSize)]);
          }
        }
        return batch("INSERT INTO book_parts VALUES (?, ?, ?)", rows, { bindRows: true });
      },
      writeNotes: (notes) => batch("INSERT INTO notes VALUES (?, ?, ?, ?, ?, ?, ?)",
        notes.map(({ id, bookId, blockId, startOffset, endOffset, body, tag }) =>
          [id, bookId, blockId, startOffset, endOffset, body, tag]),
      ),
      writeBoxes: (boxes) => batch("INSERT INTO boxes VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        boxes.map(({ id, bookId, page, text, x, y, width, height }) =>
          [id, bookId, page, text, x, y, width, height]),
      ),
      readBook: async (id) => (await query(
        "SELECT payload FROM book_parts WHERE id = ? ORDER BY part", [id],
      )).map(({ payload }) => payload).join(""),
      readNote: async (id) => (await query("SELECT body FROM notes WHERE id = ?", [id]))[0]?.body,
      readPageBoxes: async (bookId, page) => (await query(
        "SELECT id, bookId, page, text, x, y, width, height FROM boxes WHERE bookId = ? AND page = ? ORDER BY id",
        [bookId, page],
      )).map(({ id, bookId, page, text, x, y, width, height }) =>
        ({ id, bookId, page, text, x, y, width, height }),
      ),
      searchScan: (term) => ids("SELECT id FROM notes WHERE instr(body, ?) > 0 ORDER BY id", term),
      createSearchIndex: hasSearchIndex && (() =>
        execute("INSERT INTO note_search(rowid, body) SELECT id, body FROM notes;")),
      searchFts: hasSearchIndex && ((term) =>
        ids("SELECT rowid AS id FROM note_search WHERE note_search MATCH ? ORDER BY rowid", term)),
      filterTag: (tag) => ids("SELECT id FROM notes WHERE tag = ? ORDER BY id", tag),
    };
  } catch (error) {
    await dispose();
    throw error;
  }
}
