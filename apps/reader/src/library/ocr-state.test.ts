import { describe, expect, it } from "vitest";
import { nextOcrProgress, type OcrEvent, ocrMenuAction } from "./ocr-state";

const event = (type: OcrEvent["type"], done: number, total = 10): OcrEvent => ({
  type,
  bookId: "b",
  done,
  total,
});

describe("nextOcrProgress", () => {
  it("counts only the saved pages and finishes on the last one", () => {
    let progress = nextOcrProgress({ phase: "running", ready: 0, total: 10 }, event("progress", 1));
    expect(progress).toEqual({ phase: "running", ready: 1, total: 10 });
    progress = nextOcrProgress(progress, event("progress", 10));
    expect(progress.phase).toBe("finished");
    expect(nextOcrProgress(progress, event("done", 10)).phase).toBe("finished");
  });

  it("stops during a page without counting the page in hand", () => {
    const running = { phase: "running", ready: 4, total: 10 } as const;
    const stopped = nextOcrProgress(running, event("cancelled", 4));
    expect(stopped).toEqual({ phase: "stopped", ready: 4, total: 10 });
    // A late progress cannot restart a stopped book; it only fixes the count.
    expect(nextOcrProgress(stopped, event("progress", 5))).toEqual({
      phase: "stopped",
      ready: 5,
      total: 10,
    });
    // Android's pause does not undo the user's stop.
    expect(nextOcrProgress(stopped, event("paused", 4)).phase).toBe("stopped");
  });

  it("pauses on Android's limit and never counts backwards", () => {
    const running = { phase: "running", ready: 7, total: 10 } as const;
    expect(nextOcrProgress(running, event("paused", 7))).toEqual({
      phase: "paused",
      ready: 7,
      total: 10,
    });
    expect(nextOcrProgress(running, event("progress", 6)).ready).toBe(7);
    expect(nextOcrProgress(running, event("failed", 0))).toEqual(running);
    expect(
      nextOcrProgress({ phase: "running", ready: 0, total: -1 }, event("progress", 1, 5)),
    ).toEqual({ phase: "running", ready: 1, total: 5 });
  });
});

describe("ocrMenuAction", () => {
  it("offers Parar while running and Continuar once stopped or paused", () => {
    expect(ocrMenuAction(null)).toBeNull();
    expect(ocrMenuAction({ phase: "running", ready: 1, total: 2 })).toBe("stop");
    expect(ocrMenuAction({ phase: "stopped", ready: 1, total: 2 })).toBe("resume");
    expect(ocrMenuAction({ phase: "paused", ready: 1, total: 2 })).toBe("resume");
    expect(ocrMenuAction({ phase: "finished", ready: 2, total: 2 })).toBeNull();
  });
});
