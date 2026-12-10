import { GlobalWorkerOptions, getDocument as loadDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import PdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs?worker";
import type { DocumentInitParameters } from "pdfjs-dist/types/src/display/api";

export function getDocument(options: DocumentInitParameters) {
  // A worker has no window from which PDF.js can resolve its own worker URL.
  GlobalWorkerOptions.workerPort ??= new PdfWorker();
  return loadDocument({
    ...options,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: true,
  });
}
