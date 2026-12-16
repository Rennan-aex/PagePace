import { Capacitor, type PluginListenerHandle, registerPlugin } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import type { Book } from "@pagepace/schema";
import { type OcrStatus, ocrFinished } from "./ocr-book";
import type { OcrBookRequest, OcrBookResponse } from "./ocr-protocol";
import type { BookRecord } from "./storage";

interface OcrEvent {
  type: "progress" | "done" | "failed";
  bookId: string;
  done: number;
  total: number;
}

interface OcrPlugin {
  start(options: {
    bookId: string;
    pdfPath: string;
    title: string;
    progress: string;
    channel: string;
  }): Promise<OcrStatus>;
  status(options: { bookId: string }): Promise<OcrStatus>;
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

export function ocrStatus(bookId: string): Promise<OcrStatus> {
  return ocr.status({ bookId });
}

/** Starts (or resumes, keeping the saved pages) the native batch OCR of a scanned book. */
export function startOcr(record: BookRecord, texts: OcrTexts): Promise<OcrStatus> {
  return ocr.start({
    bookId: record.id,
    pdfPath: record.pdfPath,
    title: record.title,
    progress: texts.progress,
    channel: texts.channel,
  });
}

/** Stops and deletes the OCR of a book that left the library. */
export function discardOcr(bookId: string): Promise<void> {
  return ocr.discard({ bookId });
}

/**
 * Waits until every page of the book is saved, reporting each saved page. A "done" that came
 * before the listener is caught by reading the status right after listening.
 */
export function waitForOcr(
  bookId: string,
  onProgress: (ready: number, total: number) => void,
): Promise<OcrStatus> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const handle = ocr.addListener("ocr", (event) => {
      if (event.bookId !== bookId) return;
      if (event.type === "progress") onProgress(event.done, event.total);
      else if (event.type === "done") void check();
      else finish(() => reject(new OcrFailedError("ocr failed")));
    });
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
        else if (!settled) onProgress(status.ready, status.total);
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
