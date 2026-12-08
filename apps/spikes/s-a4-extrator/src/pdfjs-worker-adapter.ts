import type { DocumentInitParameters } from "pdfjs-dist/types/src/display/api";
import { getDocument as loadDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import PdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs?worker";

export function getDocument(options: DocumentInitParameters) {
  // Use an explicit port so the legacy build never tries to consult window.location.
  GlobalWorkerOptions.workerPort ??= new PdfWorker();
  return loadDocument({
    ...options,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: true,
  });
}
