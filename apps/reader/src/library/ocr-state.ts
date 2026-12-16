/**
 * Where a scanned book's OCR stands, as the card and the book menu show it (M4-T03). The
 * counter is always the pages the service saved: it moves only on a saved page or a status
 * read from disk, never on a page still being recognised.
 */
export type OcrPhase =
  /** Pages are being recognised (or wait for their turn in the queue). */
  | "running"
  /** The user stopped it; it waits for Continuar. */
  | "stopped"
  /** Android paused the queue (daily `dataSync` time); the next opening resumes it. */
  | "paused"
  /** Every page is saved: the Book can be built. */
  | "finished";

export interface OcrProgress {
  phase: OcrPhase;
  ready: number;
  total: number;
}

/** What the service tells the app about one book (`ocr` event of the plugin). */
export interface OcrEvent {
  type: "progress" | "done" | "failed" | "cancelled" | "paused";
  bookId: string;
  done: number;
  total: number;
}

/**
 * The next phase after an event. A stop is final until Continuar: a late progress of the page
 * that was in hand cannot move a stopped book back to running. Counts never go backwards.
 */
export function nextOcrProgress(current: OcrProgress, event: OcrEvent): OcrProgress {
  const total = event.total > 0 ? event.total : current.total;
  const ready = Math.max(current.ready, event.done);
  switch (event.type) {
    case "progress":
      if (current.phase === "stopped") return { ...current, ready, total };
      return { phase: ready >= total && total > 0 ? "finished" : "running", ready, total };
    case "done":
      return { phase: "finished", ready: total, total };
    case "cancelled":
      return { phase: "stopped", ready, total };
    case "paused":
      return current.phase === "stopped" ? current : { phase: "paused", ready, total };
    case "failed":
      return current;
  }
}

/** The book menu's OCR line: stop while it runs, continue once stopped or paused. */
export function ocrMenuAction(progress: OcrProgress | null): "stop" | "resume" | null {
  if (!progress) return null;
  if (progress.phase === "running") return "stop";
  if (progress.phase === "stopped" || progress.phase === "paused") return "resume";
  return null;
}
