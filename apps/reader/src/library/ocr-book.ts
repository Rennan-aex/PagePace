import { buildBook } from "@pagepace/extractor/src/book";
import { ingestOcr, type OcrLine, type OcrPageInput } from "@pagepace/extractor/src/ingest/ocr";
import type { Book } from "@pagepace/schema";

/**
 * The pages the native batch OCR saved (M4-T02, A-098), turned into the library Book. The
 * Kotlin service writes `ocr/<sha256>/page-NNNN.json` in page order, each one the extractor's
 * `OcrPageInput`; the app reads them back, checks their shape and runs the same `ingestOcr` +
 * `buildBook` path the CLI uses, so the reading modes get an ordinary Book (confidence 0.5 and
 * the `ocr-text-layer` warning, ADR-096).
 */

export interface OcrStatus {
  /** The book's OCR was started at least once. */
  started: boolean;
  /** Pages of the PDF, or -1 before the service opened it. */
  total: number;
  /** Pages saved, counted from the first. */
  ready: number;
  /** The service holds the book now (recognising it or waiting for its turn). */
  active: boolean;
  /** The user stopped the book's OCR (M4-T03); it waits for Continuar, keeping its pages. */
  cancelled: boolean;
  /** Engine and version, recorded as `ingest.adapterVersion`. */
  engine: string;
}

export function ocrFinished(status: OcrStatus): boolean {
  return status.total > 0 && status.ready >= status.total;
}

/** File name of a saved page; `index` counts from 0 (`OcrPages.pageName` in Kotlin). */
export function ocrPageName(index: number): string {
  return `page-${String(index + 1).padStart(4, "0")}.json`;
}

/** Path of a saved page inside the app's data folder. */
export function ocrPagePath(bookId: string, index: number): string {
  return `ocr/${bookId}/${ocrPageName(index)}`;
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseLines(raw: unknown): OcrLine[] {
  if (!Array.isArray(raw)) throw new TypeError("lines must be an array");
  return raw.map((line: unknown) => {
    const words = (line as { words?: unknown } | null)?.words;
    if (!Array.isArray(words)) throw new TypeError("a line needs its words");
    return {
      words: words.map((word: unknown) => {
        const { text, bbox, confidence } = (word ?? {}) as Record<string, unknown>;
        const box = (bbox ?? {}) as Record<string, unknown>;
        if (typeof text !== "string" || ![box.x0, box.y0, box.x1, box.y1].every(finite)) {
          throw new TypeError("a word needs its text and box");
        }
        return {
          text,
          bbox: {
            x0: box.x0 as number,
            y0: box.y0 as number,
            x1: box.x1 as number,
            y1: box.y1 as number,
          },
          confidence: finite(confidence) ? confidence : 0,
        };
      }),
    };
  });
}

/** A saved page, or a TypeError when the file is not the page `index` the service wrote. */
export function parseOcrPage(raw: unknown, index: number): OcrPageInput {
  const page = (raw ?? {}) as Record<string, unknown>;
  const { imageWidth, imageHeight } = page;
  if (page.index !== index) throw new TypeError(`expected page ${index}`);
  if (!finite(imageWidth) || !finite(imageHeight) || imageWidth <= 0 || imageHeight <= 0) {
    throw new TypeError("a page needs its image size");
  }
  return { index, imageWidth, imageHeight, lines: parseLines(page.lines) };
}

export interface OcrBookSource {
  sha256: string;
  fileName: string;
  pageCount: number;
  engine: string;
}

/** The Book of the saved pages, in page order; pages not yet saved are simply absent. */
export function buildOcrBook(pages: readonly OcrPageInput[], source: OcrBookSource): Book {
  const ordered = [...pages].sort((a, b) => a.index - b.index);
  return buildBook(
    ingestOcr(ordered, {
      fileName: source.fileName,
      sha256: source.sha256,
      pageCount: source.pageCount,
      adapterVersion: source.engine || "tesseract4android",
    }),
  );
}
