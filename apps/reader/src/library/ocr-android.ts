import { Capacitor, type PluginListenerHandle, registerPlugin } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import type { Book } from "@pagepace/schema";
import { type OcrStatus, ocrFinished } from "./ocr-book";
import type { OcrBookRequest, OcrBookResponse } from "./ocr-protocol";
import type { OcrEvent } from "./ocr-state";
import type { BookRecord } from "./storage";

interface OcrPlugin {
  start(options: {
    bookId: string;
    pdfPath: string;
    title: string;
    progress: string;
    channel: string;
    resume?: boolean;
  }): Promise<OcrStatus>;
  status(options: { bookId: string }): Promise<OcrStatus>;
  cancel(options: { bookId: string }): Promise<OcrStatus>;
  discard(options: { bookId: string }): Promise<void>;
  addListener(event: "ocr", listener: (event: OcrEvent) => void): Promise<PluginListenerHandle>;
}

const ocr = registerPlugin<OcrPlugin>("Ocr");

/** Texts of the service notification, from TEXTOS.md. */
export interface OcrTexts {
  /** `card.processing`, with {x} and {y}. */
  progress: string;
  /** `pdf.ocr.title`: the notification channel. */
  channel: string;
}

export class OcrFailedError extends Error {}

/** The OCR stopped before the last page (M4-T03): by the user, or paused by Android. */
export class OcrStoppedError extends Error {
  constructor(
    readonly reason: "cancelled" | "paused",
    readonly ready: number,
    readonly total: number,
  ) {
    super(`ocr ${reason}`);
  }
}

export function ocrStatus(bookId: string): Promise<OcrStatus> {
  return ocr.status({ bookId });
}

/**
 * Starts (or resumes, keeping the saved pages) the native batch OCR of a scanned book. A book
 * the user stopped stays stopped unless `resume` (Continuar, M4-T03) lifts the stop.
 */
export function startOcr(record: BookRecord, texts: OcrTexts, resume = false): Promise<OcrStatus> {
  return ocr.start({
    bookId: record.id,
    pdfPath: record.pdfPath,
    title: record.title,
    progress: texts.progress,
    channel: texts.channel,
    resume,
  });
}

/** Stops a book's OCR (M4-T03): the page in hand is dropped, the saved pages stay. */
export function cancelOcr(bookId: string): Promise<OcrStatus> {
  return ocr.cancel({ bookId });
}

/** Every event of one book while the returned function is not called. */
export function watchOcr(bookId: string, listener: (event: OcrEvent) => void): () => void {
  const handle = ocr.addListener("ocr", (event) => {
    if (event.bookId === bookId) listener(event);
  });
  return () => void handle.then((registered) => registered.remove()).catch(() => undefined);
}

/** Stops and deletes the OCR of a book that left the library. */
export function discardOcr(bookId: string): Promise<void> {
  return ocr.discard({ bookId });
}

/**
 * Waits until every page of the book is saved, reporting each saved page. A "done" that came
 * before the listener is caught by reading the status right after listening. A stop by the
 * user or a pause by Android ends the wait with [OcrStoppedError]; so does `signal`, whose
 * reason is the error to throw.
 */
export function waitForOcr(
  bookId: string,
  onProgress: (ready: number, total: number) => void,
  signal?: AbortSignal,
): Promise<OcrStatus> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const handle = ocr.addListener("ocr", (event) => {
      if (event.bookId !== bookId) return;
      if (event.type === "progress") onProgress(event.done, event.total);
      else if (event.type === "done") void check();
      else if (event.type === "cancelled" || event.type === "paused") {
        const stopped = new OcrStoppedError(event.type, event.done, event.total);
        finish(() => reject(stopped));
      } else finish(() => reject(new OcrFailedError("ocr failed")));
    });
    signal?.addEventListener("abort", () => finish(() => reject(signal.reason)), { once: true });
    function finish(settle: () => void) {
      if (settled) return;
      settled = true;
      void handle.then((listener) => listener.remove());
      settle();
    }
    async function check() {
      try {
        const status = await ocrStatus(bookId);
        if (ocrFinished(status)) finish(() => resolve(status));
        else if (status.cancelled) {
          const stopped = new OcrStoppedError("cancelled", status.ready, status.total);
          finish(() => reject(stopped));
        } else if (!settled) onProgress(status.ready, status.total);
      } catch (error) {
        finish(() => reject(error));
      }
    }
    void handle.then(check, (error: unknown) => finish(() => reject(error)));
  });
}

/** Builds the Book from the saved pages in a worker; stopping it frees the memory (A-093). */
export async function buildOcrPrivateBook(
  record: BookRecord,
  status: OcrStatus,
  signal?: AbortSignal,
): Promise<Book> {
  signal?.throwIfAborted();
  const { uri } = await Filesystem.getUri({ directory: Directory.Data, path: `ocr/${record.id}` });
  const worker = new Worker(new URL("./ocr.worker.ts", import.meta.url), { type: "module" });
  try {
    return await new Promise((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<OcrBookResponse>) => {
        if (data.type === "done") resolve(data.book);
        else reject(new OcrFailedError("ocr book failed"));
      };
      const fail = () => reject(new OcrFailedError("ocr worker failed"));
      worker.onerror = fail;
      worker.onmessageerror = fail;
      signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
      const request: OcrBookRequest = {
        folderUrl: Capacitor.convertFileSrc(uri),
        sha256: record.id,
        fileName: record.fileName ?? `${record.title}.pdf`,
        pageCount: status.total,
        engine: status.engine,
      };
      worker.postMessage(request);
    });
  } finally {
    worker.terminate();
  }
}
