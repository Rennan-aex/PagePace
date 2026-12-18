import { describe, expect, it } from "vitest";
import {
  fitWidth,
  lineRects,
  marksAt,
  nextZoom,
  pagePoints,
  pagesInBand,
  parseMarks,
  renderScale,
  topPosition,
  typedPage,
  viewerKey,
} from "./desktop-viewer-geometry";
import { viewerMarks } from "./pdf-viewer-android";

describe("desktop PDF viewer geometry (M5-T03)", () => {
  it("joins the span rectangles of a selection into one per line", () => {
    const lines = lineRects([
      { left: 50, top: 120, right: 90, bottom: 134 },
      { left: 10, top: 100, right: 40, bottom: 114 },
      { left: 42, top: 101, right: 80, bottom: 113 },
      { left: 0, top: 0, right: 0.2, bottom: 10 },
    ]);
    expect(lines).toEqual([
      { left: 10, top: 100, right: 80, bottom: 114 },
      { left: 50, top: 120, right: 90, bottom: 134 },
    ]);
  });

  it("reads DOMRect-like rectangles whose sides are getters", () => {
    class Box {
      constructor(private readonly x: number) {}
      get left() {
        return this.x;
      }
      get right() {
        return this.x + 20;
      }
      get top() {
        return 10;
      }
      get bottom() {
        return 22;
      }
    }
    expect(lineRects([new Box(5), new Box(30)])).toEqual([
      { left: 5, top: 10, right: 50, bottom: 22 },
    ]);
  });

  it("turns screen rectangles into PDF points of the page as shown", () => {
    const page = { left: 100, top: 50, right: 406, bottom: 446 };
    expect(pagePoints([{ left: 100, top: 50, right: 253, bottom: 248 }], page, 612, 792)).toEqual([
      { left: 0, top: 0, right: 306, bottom: 396 },
    ]);
    // Clamped to the page; nothing left of a rectangle outside it.
    expect(pagePoints([{ left: 0, top: 0, right: 50, bottom: 40 }], page, 612, 792)).toEqual([]);
  });

  it("steps the zoom between 1x and 4x", () => {
    expect(nextZoom(1, 1)).toBe(1.25);
    expect(nextZoom(4, 1)).toBe(4);
    expect(nextZoom(2, -1)).toBe(1.5);
    expect(nextZoom(1, -1)).toBe(1);
    expect(nextZoom(1.1, 1)).toBe(1.25);
  });

  it("fits the page to the window up to the reading width", () => {
    expect(fitWidth(800, 960, 16)).toBe(768);
    expect(fitWidth(2560, 960, 16)).toBe(960);
    expect(fitWidth(100, 960, 16)).toBe(120);
  });

  it("caps the canvas of one page", () => {
    expect(renderScale(1, 2, 612, 792, 12_000_000)).toBe(2);
    const capped = renderScale(4, 2, 612, 792, 12_000_000);
    expect(612 * 792 * capped * capped).toBeCloseTo(12_000_000, -2);
  });

  it("finds the pages near the screen and the position at its top", () => {
    const tops = [0, 1010, 2020, 3030];
    const heights = [1000, 1000, 1000, 1000];
    expect(pagesInBand(tops, heights, 900, 2100)).toEqual([0, 1, 2]);
    expect(topPosition(tops, heights, 1510)).toEqual({ page: 1, offset: 0.5 });
    expect(topPosition(tops, heights, 0)).toEqual({ page: 0, offset: 0 });
    // The gap below a page already counts for the next one.
    expect(topPosition(tops, heights, 1005)).toEqual({ page: 1, offset: 0 });
  });

  it("maps the keys of the PDF viewer", () => {
    expect(viewerKey({ key: "PageDown" })).toEqual({ kind: "scroll", by: "screen", direction: 1 });
    expect(viewerKey({ key: " ", shiftKey: true })).toEqual({
      kind: "scroll",
      by: "screen",
      direction: -1,
    });
    expect(viewerKey({ key: "ArrowRight" })).toEqual({ kind: "page", direction: 1 });
    expect(viewerKey({ key: "End" })).toEqual({ kind: "edge", to: "last" });
    expect(viewerKey({ key: "=", ctrlKey: true })).toEqual({ kind: "zoom", direction: 1 });
    expect(viewerKey({ key: "-", ctrlKey: true })).toEqual({ kind: "zoom", direction: -1 });
    expect(viewerKey({ key: "0", ctrlKey: true })).toEqual({ kind: "zoom", direction: 0 });
    expect(viewerKey({ key: "g", ctrlKey: true })).toEqual({ kind: "goToPage" });
    expect(viewerKey({ key: "c", ctrlKey: true })).toBeUndefined();
    expect(viewerKey({ key: "ArrowDown", altKey: true })).toBeUndefined();
  });

  it("reads a typed page number", () => {
    expect(typedPage(" 12 ", 340)).toBe(12);
    expect(typedPage("12 / 340", 340)).toBe(12);
    expect(typedPage("0", 340)).toBeUndefined();
    expect(typedPage("341", 340)).toBeUndefined();
    expect(typedPage("doze", 340)).toBeUndefined();
  });

  it("reads the marks the app sends and finds those under the pointer", () => {
    const time = "2026-12-17T10:00:00.000Z";
    const json = viewerMarks([
      {
        id: "note",
        bookId: "b".repeat(64),
        page: 2,
        rects: [{ left: 0.1, top: 0.5, right: 0.9, bottom: 0.52 }],
        quote: "Trecho",
        style: "half",
        color: "green",
        note: "Ideia",
        createdAt: time,
        updatedAt: time,
      },
      {
        id: "plain",
        bookId: "b".repeat(64),
        page: 2,
        rects: [{ left: 0.1, top: 0.2, right: 0.5, bottom: 0.22 }],
        quote: "Outro",
        style: "marker",
        color: "yellow",
        createdAt: time,
        updatedAt: time,
      },
    ]);
    const marks = parseMarks(json);
    expect(marks.map((mark) => [mark.id, mark.noteText])).toEqual([
      ["note", "Ideia"],
      ["plain", undefined],
    ]);
    expect(marks[0]?.createdAt).toBe(Date.parse(time));
    expect(marksAt(marks, 2, 0.5, 0.51).map((mark) => mark.id)).toEqual(["note"]);
    expect(marksAt(marks, 1, 0.5, 0.51)).toEqual([]);
    expect(marksAt(marks, 2, 0.5, 0.53, 0, 0.02).map((mark) => mark.id)).toEqual(["note"]);
    expect(parseMarks("not json")).toEqual([]);
    expect(
      parseMarks('[{"id":"x","page":0,"rects":[0,0,2,1],"style":"half","color":"yellow"}]'),
    ).toEqual([]);
  });
});
