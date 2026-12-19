// M5-T02 (A-107): the library on Windows. The Tauri shell keeps the SQLite database, the
// copied PDFs and the Book cache in the app data folder; `storage.ts` and the import flow
// are the same as on Android, only the calls below reach the disk.
import type { CopiedPdf, PdfImporter } from "./import";
import { createLibraryStorage, type LibraryStorage, libraryMigrations } from "./storage";

/** The bridge the Tauri shell injects in its page (what `@tauri-apps/api/core` wraps). */
interface TauriBridge {
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
  convertFileSrc(path: string, protocol?: string): string;
}

/** What the opening probe of the shell asks the page to check (`probe.rs`). */
export interface DesktopProbe {
  importing: boolean;
  notes: number;
  /** M5-T03: open both readers on the first book while it is imported, and measure. */
  reader?: boolean;
  /** M5-T04: write a backup in this folder, then change the library. */
  backup?: string | null;
  /** M5-T04: restore the backup in this folder. */
  restore?: string | null;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriBridge;
    /** Set only when the shell runs with `--probe`: what the library saw. */
    __pagepaceProbe?: Promise<unknown>;
  }
}

export function isDesktop(): boolean {
  return typeof window !== "undefined" && window.__TAURI_INTERNALS__ !== undefined;
}

function bridge(): TauriBridge {
  const found = window.__TAURI_INTERNALS__;
  if (!found) throw new Error("Not running in the Windows shell");
  return found;
}

export function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  return bridge().invoke<T>(command, args);
}

let dataDir: Promise<string> | undefined;

/** A URL the page and its workers can fetch for a private file (the asset protocol). */
export async function desktopFileUrl(path: string): Promise<string> {
  dataDir ??= invoke<string>("library_data_dir");
  const folder = (await dataDir).replace(/[\\/]+$/, "");
  return bridge().convertFileSrc(`${folder}\\${path.replace(/\//g, "\\")}`, "asset");
}

export async function desktopFileSize(path: string): Promise<number | null> {
  return invoke<number | null>("library_file_size", { path }).catch(() => null);
}

const listeners = new Set<() => void>();

/** The same steps as the Android `PdfImport` plugin, over the shell's commands. */
export const desktopImporter: PdfImporter = {
  async addListener(_event, listener) {
    listeners.add(listener);
    return {
      remove: async () => {
        listeners.delete(listener);
      },
    };
  },
  async pick() {
    const waiting = await invoke<number>("import_pick");
    if (waiting > 0) for (const listener of listeners) listener();
  },
  async copyNext() {
    return (await invoke<CopiedPdf | null>("import_copy_next")) ?? undefined;
  },
  async finish({ id, keep }) {
    await invoke("import_finish", { id, keep });
  },
  async cancel() {
    await invoke("import_cancel");
  },
};

/** PDFs dropped on the window (TELAS-pc §11) join the import queue, like picked ones. */
export async function takeDroppedPdfs(): Promise<number> {
  const waiting = await invoke<number>("import_take_dropped");
  if (waiting > 0) for (const listener of listeners) listener();
  return waiting;
}

async function open(): Promise<LibraryStorage> {
  await invoke("library_open", { migrations: libraryMigrations });
  const library = createLibraryStorage(
    {
      query: async (sql, values = []) => ({
        values: await invoke<unknown[]>("library_query", { sql, values }),
      }),
      run: (sql, values) => invoke("library_run", { sql, values }),
    },
    {
      read: (path) => invoke<string>("library_read_text", { path }),
      write: (path, data) => invoke("library_write_text", { path, data }),
      remove: (path) => invoke("library_remove_file", { path }),
    },
  );
  const probe = await invoke<DesktopProbe | null>("probe_active").catch(() => null);
  if (probe) {
    window.__pagepaceProbe = import("./desktop-probe").then(({ runProbe }) =>
      runProbe(library, probe),
    );
  }
  return library;
}

let opening: Promise<LibraryStorage> | undefined;

export function openDesktopLibrary(): Promise<LibraryStorage> {
  opening ??= open().catch((error) => {
    opening = undefined;
    throw error;
  });
  return opening;
}

/**
 * M5-T03: Esc is the back of the Windows program, as the back gesture on Android (the same
 * `pagepace-back` event). An open dialog closes by itself on Esc, so it is left alone.
 */
export function escapeAsBack(target: Window = window) {
  target.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.repeat) return;
    if (target.document.querySelector("dialog[open]")) return;
    event.preventDefault();
    target.dispatchEvent(new Event("pagepace-back", { cancelable: true }));
  });
}
