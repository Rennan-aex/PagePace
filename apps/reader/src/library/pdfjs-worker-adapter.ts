import { GlobalWorkerOptions, getDocument as loadDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import PdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs?worker";
import type { DocumentInitParameters } from "pdfjs-dist/types/src/display/api";
import { INLINE_PDFJS_WORKER } from "./pdfjs-inline";

const inline = typeof self !== "undefined" && self.name === INLINE_PDFJS_WORKER;
let inlineReady: Promise<void> | undefined;

/** Starts the PDF.js worker ahead of the first document (REV-X02: the quick title). */
export function warmPdfjs(): Promise<void> {
  if (inline) {
    // PDF.js runs in this thread when `globalThis.pdfjsWorker` holds its worker module.
    inlineReady ??= (async () => {
      // Loaded in a worker, pdf.worker.mjs says "ready" to its parent, which here is the
      // app's screen and not PDF.js: that greeting is dropped.
      const scope = self as unknown as { postMessage: (...args: unknown[]) => void };
      const post = scope.postMessage;
      scope.postMessage = () => undefined;
      try {
        const module = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
        (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = module;
      } finally {
        scope.postMessage = post;
      }
    })();
    return inlineReady;
  }
  GlobalWorkerOptions.workerPort ??= new PdfWorker();
  return Promise.resolve();
}

export function getDocument(options: DocumentInitParameters) {
  // A worker has no window from which PDF.js can resolve its own worker URL.
  if (!inline) void warmPdfjs();
  return loadDocument({
    ...options,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: true,
  });
}
