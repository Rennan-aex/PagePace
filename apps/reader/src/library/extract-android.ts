import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import type { Book } from "@pagepace/schema";
import { desktopFileUrl, isDesktop } from "./desktop";
import type {
  ExtractionControl,
  ExtractionFailure,
  ExtractionRequest,
  ExtractionResponse,
  ExtractionUpdate,
} from "./extraction-protocol";
import { INLINE_PDFJS_WORKER } from "./pdfjs-inline";
import type { BookRecord } from "./storage";

export class PdfExtractionError extends Error {
  constructor(readonly reason: ExtractionFailure) {
    super(reason);
  }
}

export async function extractPrivatePdf(
  record: BookRecord,
  onUpdate: (update: ExtractionUpdate) => void,
  signal?: AbortSignal,
  onPause?: (listener: (paused: boolean) => void) => void,
): Promise<{ book: Book; extractionMs: number }> {
  signal?.throwIfAborted();
  const url = isDesktop()
    ? await desktopFileUrl(record.pdfPath)
    : Capacitor.convertFileSrc(
        (await Filesystem.getUri({ directory: Directory.Data, path: record.pdfPath })).uri,
      );
  // Vite needs each worker's options written out to bundle it.
  const worker = isDesktop()
    ? new Worker(new URL("./extraction.worker.ts", import.meta.url), {
        type: "module",
        name: INLINE_PDFJS_WORKER,
      })
    : new Worker(new URL("./extraction.worker.ts", import.meta.url), { type: "module" });

  try {
    return await new Promise((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<ExtractionResponse>) => {
        if (data.type === "done") resolve(data);
        else if (data.type === "error") reject(new PdfExtractionError(data.reason));
        else onUpdate(data);
      };
      const fail = () => reject(new PdfExtractionError("failed"));
      worker.onerror = fail;
      worker.onmessageerror = fail;
      // Holding keeps the pages read so far (A-117); only an abort stops the worker.
      onPause?.((paused) => {
        const message: ExtractionControl = { type: paused ? "pause" : "resume" };
        worker.postMessage(message);
      });
      signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
      const request: ExtractionRequest = {
        url,
        sha256: record.id,
        fileName: record.fileName ?? `${record.title}.pdf`,
      };
      worker.postMessage(request);
    });
  } finally {
    worker.terminate();
  }
}
