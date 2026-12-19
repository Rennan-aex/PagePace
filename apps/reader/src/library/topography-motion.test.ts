import { describe, expect, it } from "vitest";
import { contour, noise3, relief, TOPOGRAPHY_LEVELS } from "./topography-motion";

function segments(values: number[], columns: number, rows: number, level: number) {
  const out: number[][] = [];
  let start: number[] = [];
  contour(values, columns, rows, 10, level, {
    moveTo: (x, y) => {
      start = [x, y];
    },
    lineTo: (x, y) => out.push([...start, x, y]),
  });
  return out;
}

describe("animated topography (A-120)", () => {
  it("is the same relief every time and stays in range", () => {
    expect(noise3(1.3, 2.7, 0.5)).toBe(noise3(1.3, 2.7, 0.5));
    let low = 0;
    let high = 0;
    for (let i = 0; i < 2000; i++) {
      const value = relief(i * 37, i * 53, i * 0.01);
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
    expect(low).toBeGreaterThan(-1.2);
    expect(high).toBeLessThan(1.2);
    expect(high - low).toBeGreaterThan(0.8);
  });

  it("evolves slowly along the time axis", () => {
    const now = relief(500, 300, 4);
    expect(Math.abs(relief(500, 300, 4.001) - now)).toBeLessThan(0.01);
    expect(relief(500, 300, 6)).not.toBe(now);
  });

  it("draws only the border between the levels", () => {
    // One high sample in the middle of a 3 × 3 grid: a closed diamond of four segments.
    const island = [0, 0, 0, 0, 1, 0, 0, 0, 0];
    const border = segments(island, 3, 3, 0.5);
    expect(border).toHaveLength(4);
    for (const [x1, y1, x2, y2] of border) {
      // Each end sits halfway between the island and its neighbour.
      for (const [x, y] of [
        [x1, y1],
        [x2, y2],
      ]) {
        expect(Math.abs((x ?? 0) - 10) + Math.abs((y ?? 0) - 10)).toBeCloseTo(5);
      }
    }
    expect(segments([1, 1, 1, 1], 2, 2, 0.5)).toHaveLength(0);
    expect(segments([0, 0, 0, 0], 2, 2, 0.5)).toHaveLength(0);
  });

  it("uses three levels, the highest one last (amber)", () => {
    expect(TOPOGRAPHY_LEVELS).toHaveLength(3);
    expect([...TOPOGRAPHY_LEVELS].sort((a, b) => a - b)).toEqual([...TOPOGRAPHY_LEVELS]);
  });
});
