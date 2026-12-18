import { describe, expect, it } from "vitest";
import { belowContextFrom, belowScroll, belowTone, readerKey } from "./desktop-reading";

describe("dynamic reader on the Windows program (M5-T03)", () => {
  it("maps the reading shortcuts", () => {
    expect(readerKey({ key: " " })).toEqual({ kind: "toggle" });
    expect(readerKey({ key: "ArrowLeft" })).toEqual({ kind: "step", delta: -1 });
    expect(readerKey({ key: "ArrowRight", shiftKey: true })).toEqual({ kind: "step", delta: 5 });
    expect(readerKey({ key: "ArrowLeft", shiftKey: true })).toEqual({ kind: "step", delta: -5 });
    expect(readerKey({ key: "PageUp" })).toEqual({ kind: "passage", direction: -1 });
    expect(readerKey({ key: "ArrowDown" })).toEqual({ kind: "passage", direction: 1 });
    expect(readerKey({ key: " ", ctrlKey: true })).toBeUndefined();
    expect(readerKey({ key: "a" })).toBeUndefined();
  });

  it("keeps the context below on unless it was turned off", () => {
    expect(belowContextFrom(null)).toBe(true);
    expect(belowContextFrom("true")).toBe(true);
    expect(belowContextFrom("false")).toBe(false);
  });

  it("tones the words below by the reading point", () => {
    expect(belowTone(3, 5)).toBe("read");
    expect(belowTone(5, 5)).toBe("current");
    expect(belowTone(6, 5)).toBe("unread");
  });

  it("scrolls the context below only when the word leaves the middle", () => {
    expect(belowScroll(300, 20, 100, 600)).toBe(100);
    expect(belowScroll(1000, 20, 100, 600)).toBe(800);
    expect(belowScroll(50, 20, 100, 600)).toBe(0);
  });
});
