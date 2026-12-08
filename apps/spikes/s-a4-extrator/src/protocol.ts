export type Mode = "batch" | "stream" | "cache";

export interface ExtractionRequest {
  bytes: ArrayBuffer;
  fileName: string;
  mode: Mode;
}

export type Stage = "batch" | "stream" | "cacheRead" | "cacheWrite" | "bookSize";

export type ExtractionResponse =
  | { type: "stage"; stage: Stage; at: number }
  | { type: "page"; pages: number }
  | { type: "done"; metrics: Metrics }
  | { type: "error"; message: string };

export interface Metrics {
  pages: number;
  blocks: number;
  bookBytes: number;
  bookHash: string;
  cacheHit: boolean;
  cacheKeyMs: number;
  cacheReadMs: number;
  cacheWriteMs: number;
  extractionMs: number;
  firstPageMs: number | null;
  firstBlocksMs: number | null;
  pageIntervalsMs: number[];
  workerMs: number;
}
