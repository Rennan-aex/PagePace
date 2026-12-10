import type { Book } from "@pagepace/schema";

export interface ExtractionRequest {
  url: string;
  sha256: string;
  fileName: string;
}

export type ExtractionUpdate =
  | { type: "page"; page: number; total: number }
  | { type: "organizing" };

export type ExtractionFailure = "scanned" | "password" | "failed";

export type ExtractionResponse =
  | ExtractionUpdate
  | { type: "done"; book: Book; extractionMs: number }
  | { type: "error"; reason: ExtractionFailure };
