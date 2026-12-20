import { describe, expect, it } from "vitest";
import {
  belowContextFrom,
  belowScroll,
  belowTone,
  insetCenter,
  pcPauseFrom,
  pcPauseParts,
  readerKey,
} from "./desktop-reading";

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

  it("keeps the three PC pauses in the two saved preferences (M5D-T07)", () => {
    expect(pcPauseFrom("simple", true)).toBe("below");
    expect(pcPauseFrom("simple", false)).toBe("simple");
    expect(pcPauseFrom("context", true)).toBe("context");
    expect(pcPauseParts("below")).toEqual({ pauseMode: "simple", below: true });
    expect(pcPauseParts("simple")).toEqual({ pauseMode: "simple", below: false });
    expect(pcPauseParts("context")).toEqual({ pauseMode: "context", below: false });
  });

  it("centres the context page between the bars and the panel", () => {
    const shift = { x: 10, y: 20 };
    expect(insetCenter(shift, { top: 48, right: 320, bottom: 80, left: 0 })).toEqual({
      x: -150,
      y: 4,
    });
    expect(insetCenter(shift, { top: 0, right: 0, bottom: 0, left: 0 })).toEqual(shift);
  });
});
