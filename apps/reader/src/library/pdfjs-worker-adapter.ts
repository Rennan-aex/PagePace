import { GlobalWorkerOptions, getDocument as loadDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import PdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs?worker";
import type { DocumentInitParameters } from "pdfjs-dist/types/src/display/api";

/** Starts the PDF.js worker ahead of the first document (REV-X02: the quick title). */
export function warmPdfjs() {
  GlobalWorkerOptions.workerPort ??= new PdfWorker();
}

export function getDocument(options: DocumentInitParameters) {
  // A worker has no window from which PDF.js can resolve its own worker URL.
  warmPdfjs();
  return loadDocument({
    ...options,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: true,
  });
}
