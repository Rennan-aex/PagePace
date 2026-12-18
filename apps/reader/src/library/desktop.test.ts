import { createRequire } from "node:module";
import { type Book, SCHEMA_VERSION } from "@pagepace/schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BookRecord } from "./storage";

// Vitest's Vite version predates Node's SQLite built-in.
const sqlite = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

const record: BookRecord = {
  id: "cd".repeat(32),
  title: "Livro",
  author: null,
  pageCount: 1,
  pdfPath: `pdfs/${"cd".repeat(32)}.pdf`,
  fileName: "Livro.pdf",
};
const book: Book = {
  schemaVersion: SCHEMA_VERSION,
  id: record.id,
  source: { fileName: "Livro.pdf", pageCount: 1 },
  metadata: { title: "Livro", language: "pt" },
  toc: [],
  blocks: [
    {
      id: "b1",
      kind: "paragraph",
      runs: [{ text: "Texto." }],
      origin: { pageFrom: 0, pageTo: 0 },
      confidence: 1,
      flags: [],
    },
  ],
  extraction: { tool: "test", version: "1", avgConfidence: 1, warnings: [] },
};

type Args = Record<string, unknown>;

/** The commands of the Windows shell (`library.rs`, `import.rs`) over node:sqlite and a Map. */
function fakeShell() {
  const db = new sqlite.DatabaseSync(":memory:");
  const files = new Map<string, string>();
  const calls: { command: string; args?: Args }[] = [];
  const failures = new Map<string, unknown>();
  const copies: (object | null)[] = [];
  let waiting = 0;
  const handlers: Record<string, (args: Args) => unknown> = {
    library_open({ migrations }) {
      for (const { statements } of migrations as { statements: string[] }[]) {
        for (const statement of statements) db.exec(statement);
      }
    },
    library_query: ({ sql, values }) => db.prepare(sql as string).all(...(values as [])),
    library_run: ({ sql, values }) => db.prepare(sql as string).run(...(values as [])).changes,
    library_read_text: ({ path }) => files.get(path as string),
    library_write_text({ path, data }) {
      files.set(path as string, data as string);
    },
    library_remove_file({ path }) {
      files.delete(path as string);
    },
    library_file_size: ({ path }) => files.get(path as string)?.length ?? null,
    library_data_dir: () => "C:\\Users\\Leitor\\AppData\\Roaming\\com.pagepace.desktop\\",
    probe_active: () => null,
    import_pick: () => waiting,
    import_copy_next: () => copies.shift() ?? null,
    import_finish: () => undefined,
    import_cancel: () => undefined,
  };
  const bridge = {
    async invoke(command: string, args?: Args) {
      calls.push({ command, args });
      if (failures.has(command)) throw failures.get(command);
      const handler = handlers[command];
      if (!handler) throw new Error(`Unknown command ${command}`);
      return handler(args ?? {});
    },
    convertFileSrc: (path: string, protocol = "asset") =>
      `http://${protocol}.localhost/${encodeURIComponent(path)}`,
  };
  return {
    bridge,
    calls,
    failures,
    copies,
    files,
    setWaiting(count: number) {
      waiting = count;
    },
  };
}

describe("Windows library bridge (M5-T02)", () => {
  let shell: ReturnType<typeof fakeShell>;

  beforeEach(() => {
    vi.resetModules();
    shell = fakeShell();
    vi.stubGlobal("window", { __TAURI_INTERNALS__: shell.bridge });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is off outside the shell", async () => {
    vi.stubGlobal("window", {});
    const { isDesktop } = await import("./desktop");
    expect(isDesktop()).toBe(false);
  });

  it("opens the database with the Android migrations and keeps records and Books", async () => {
    const { openDesktopLibrary, isDesktop } = await import("./desktop");
    const { libraryMigrations } = await import("./storage");
    expect(isDesktop()).toBe(true);
    const library = await openDesktopLibrary();
    expect(await openDesktopLibrary()).toBe(library);
    expect(shell.calls[0]).toEqual({
      command: "library_open",
      args: { migrations: libraryMigrations },
    });

    await library.save(record, book);
    expect([...shell.files.keys()]).toEqual([`books/${record.id}.0.json`]);
    expect(await library.read(record.id)).toEqual({ record, book });
    expect(await library.list()).toMatchObject([{ ...record, tagIds: [], progress: 0 }]);
  });

  it("keeps the previous Book when the disk is full", async () => {
    const { openDesktopLibrary } = await import("./desktop");
    const library = await openDesktopLibrary();
    await library.save(record, book);
    const full = { code: "NO_SPACE", message: "There is not enough space on the disk." };
    shell.failures.set("library_write_text", full);
    const changed = { ...book, metadata: { ...book.metadata, title: "Outro" } };
    await expect(library.save(record, changed)).rejects.toBe(full);
    expect((await library.read(record.id))?.book).toEqual(book);
  });

  it("gives the private PDF an asset URL inside the app data folder", async () => {
    const { desktopFileSize, desktopFileUrl } = await import("./desktop");
    const url = await desktopFileUrl(record.pdfPath);
    expect(decodeURIComponent(url)).toBe(
      `http://asset.localhost/C:\\Users\\Leitor\\AppData\\Roaming\\com.pagepace.desktop\\pdfs\\${record.id}.pdf`,
    );
    await desktopFileUrl("books/x.json");
    expect(shell.calls.filter(({ command }) => command === "library_data_dir")).toHaveLength(1);
    shell.files.set(record.pdfPath, "1234");
    expect(await desktopFileSize(record.pdfPath)).toBe(4);
    shell.failures.set("library_file_size", { code: "BAD_PATH" });
    expect(await desktopFileSize("../x")).toBeNull();
  });

  it("copies picked PDFs one by one like the Android plugin", async () => {
    const { desktopImporter } = await import("./desktop");
    const available = vi.fn();
    const handle = await desktopImporter.addListener("sourcesAvailable", available);
    await desktopImporter.pick();
    expect(available).not.toHaveBeenCalled();
    shell.setWaiting(2);
    await desktopImporter.pick();
    expect(available).toHaveBeenCalledTimes(1);

    const copied = { id: record.id, title: "Livro", pdfPath: record.pdfPath };
    shell.copies.push(copied);
    expect(await desktopImporter.copyNext()).toEqual(copied);
    expect(await desktopImporter.copyNext()).toBeUndefined();
    await desktopImporter.finish({ id: record.id, keep: false });
    expect(shell.calls.at(-1)).toEqual({
      command: "import_finish",
      args: { id: record.id, keep: false },
    });

    // The codes the import screen shows (NO_SPACE, CANCELLED, COPY_FAILED) reach it as is.
    shell.failures.set("import_copy_next", { code: "NO_SPACE", message: "full" });
    await expect(desktopImporter.copyNext()).rejects.toMatchObject({ code: "NO_SPACE" });

    await handle.remove();
    await desktopImporter.pick();
    expect(available).toHaveBeenCalledTimes(1);
  });
});
