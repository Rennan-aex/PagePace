import { describe, expect, it } from "vitest";
import { MB, MemoryGovernor, MemoryLimitError, type MemorySample } from "./memory";

const sample = (rss: number): MemorySample => ({ rss, heapUsed: 0, external: 0 });

/** A probe that replays `values` in order, one per boundary. */
function replay(values: readonly number[]): () => MemorySample {
  let next = 0;
  return () => sample(values[next++] ?? 0);
}

describe("MemoryGovernor (unit)", () => {
  it("starts with nothing observed and no streak", () => {
    const governor = new MemoryGovernor(10 * MB, () => sample(1));
    expect(governor.observedBytes).toBe(0);
    expect(governor.overBudgetStreak).toBe(0);
    expect(governor.limitBytes).toBe(10 * MB);
  });

  it("treats a sample exactly at the budget as under it", () => {
    const governor = new MemoryGovernor(10 * MB, () => sample(10 * MB));
    expect(governor.samplePageBoundary(1)).toBe("ok");
    expect(governor.samplePageBoundary(2)).toBe("ok");
    expect(governor.overBudgetStreak).toBe(0);
  });

  it("needs two consecutive overages: over, ok, over never throws", () => {
    const governor = new MemoryGovernor(10 * MB, replay([11 * MB, 9 * MB, 11 * MB, 9 * MB]));
    expect(governor.samplePageBoundary(1)).toBe("over");
    expect(governor.samplePageBoundary(2)).toBe("ok");
    expect(governor.overBudgetStreak).toBe(0);
    expect(governor.samplePageBoundary(3)).toBe("over");
    expect(governor.samplePageBoundary(4)).toBe("ok");
  });

  it("samples the probe once per boundary and reports the last rss", () => {
    let calls = 0;
    const governor = new MemoryGovernor(10 * MB, () => {
      calls++;
      return sample(calls * MB);
    });
    governor.samplePageBoundary(1);
    governor.samplePageBoundary(2);
    expect(calls).toBe(2);
    expect(governor.observedBytes).toBe(2 * MB);
  });

  it("throws on the second overage with the pages read so far", () => {
    const governor = new MemoryGovernor(10 * MB, replay([12 * MB, 13 * MB]));
    governor.samplePageBoundary(7);
    expect(() => governor.samplePageBoundary(8)).toThrow(MemoryLimitError);
    expect(governor.observedBytes).toBe(13 * MB);
  });
});

describe("MemoryLimitError", () => {
  it("carries the numbers and rounds the message to whole MB", () => {
    const error = new MemoryLimitError(100 * MB, 150.6 * MB, 3);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("MemoryLimitError");
    expect(error.limitBytes).toBe(100 * MB);
    expect(error.observedBytes).toBe(150.6 * MB);
    expect(error.pagesProcessed).toBe(3);
    expect(error.message).toBe(
      "limite de memória: 151 MB observados > 100 MB em duas fronteiras de página seguidas (páginas lidas: 3)",
    );
  });

  it("defines MB as 1024 × 1024 bytes", () => {
    expect(MB).toBe(1_048_576);
  });
});
