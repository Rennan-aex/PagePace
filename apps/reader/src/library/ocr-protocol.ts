import type { Book } from "@pagepace/schema";
import type { OcrBookSource } from "./ocr-book";

/** Asks the OCR worker to read the saved pages and build the Book (M4-T02). */
export interface OcrBookRequest extends OcrBookSource {
  /** URL of the book's `ocr/<sha256>` folder, as the WebView can fetch it. */
  folderUrl: string;
}

export type OcrBookResponse = { type: "done"; book: Book } | { type: "error" };
