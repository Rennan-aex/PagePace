import { describe, expect, it } from "vitest";
import { dragTarget, flingSpeed, PULL_LIMIT_PX, rubber } from "./elastic-strip";

describe("rubber band of the Notes carousel (REV-X03)", () => {
  it("follows the finger at first and then less and less", () => {
    expect(rubber(0)).toBe(0);
    expect(rubber(4)).toBeGreaterThan(2);
    expect(rubber(40) - rubber(20)).toBeLessThan(rubber(20));
    expect(rubber(400) - rubber(300)).toBeLessThan(5);
  });

  it("never goes past the limit, on either side", () => {
    expect(rubber(10_000)).toBeLessThan(PULL_LIMIT_PX);
    expect(rubber(10_000)).toBeGreaterThan(PULL_LIMIT_PX * 0.95);
    expect(rubber(-60)).toBeCloseTo(-rubber(60));
    expect(rubber(Number.NaN)).toBe(0);
  });

  it("scrolls inside the strip and pulls past its ends", () => {
    expect(dragTarget(50, -30, 200)).toEqual({ scroll: 80, pull: 0 });
    expect(dragTarget(10, 40, 200)).toEqual({ scroll: 0, pull: 30 });
    expect(dragTarget(190, -40, 200)).toEqual({ scroll: 200, pull: -30 });
  });

  it("stretches both ways when there is nothing to scroll", () => {
    expect(dragTarget(0, 25, 0)).toEqual({ scroll: 0, pull: 25 });
    expect(dragTarget(0, -25, -10)).toEqual({ scroll: 0, pull: -25 });
  });

  it("slows a fling down over time", () => {
    expect(flingSpeed(2, 0)).toBe(2);
    expect(flingSpeed(2, 300)).toBeLessThan(1);
    expect(flingSpeed(-2, 300)).toBeGreaterThan(-1);
  });
});
