import { describe, expect, it } from "vitest";
import { parseSelectionAction, unrotatedRects, viewerOptions } from "./pdf-viewer-android";

describe("viewerOptions", () => {
  it("sends the private copy, the catalogue texts and the theme colours", () => {
    const options = viewerOptions(
      { pdfPath: "pdfs/abc.pdf" },
      (key) => `[${key}]`,
      (token) => `value of ${token}`,
      true,
    );
    expect(options).toEqual({
      path: "pdfs/abc.pdf",
      dark: true,
      labels: {
        back: "[common.back]",
        page: "[pdf.currentPage]",
        pageError: "[pdf.pageError]",
        retry: "[common.retry]",
        highlight: "[sel.highlight]",
        note: "[sel.note]",
        dynamic: "[sel.dynamic]",
      },
      colors: {
        bg: "value of --bg",
        ink: "value of --ink",
        ink2: "value of --ink2",
        card: "value of --card",
        line: "value of --line",
        selection: "value of --hl-blue",
      },
    });
  });
});

describe("parseSelectionAction", () => {
  const event = {
    action: "note",
    page: 3,
    pageWidth: 595,
    pageHeight: 842,
    text: "Page 3 line 5",
    rects: [60, 180, 200, 200, 60, 204, 120, 224],
  };

  it("reads the page, the text and one rectangle per four numbers", () => {
    expect(parseSelectionAction(event)).toEqual({
      action: "note",
      page: 3,
      pageWidth: 595,
      pageHeight: 842,
      text: "Page 3 line 5",
      rects: [
        { left: 60, top: 180, right: 200, bottom: 200 },
        { left: 60, top: 204, right: 120, bottom: 224 },
      ],
    });
  });

  it("drops malformed events", () => {
    for (const broken of [
      null,
      "note",
      { ...event, action: "delete" },
      { ...event, page: 0 },
      { ...event, page: 1.5 },
      { ...event, pageWidth: -1 },
      { ...event, text: "  " },
      { ...event, rects: [] },
      { ...event, rects: [1, 2, 3] },
      { ...event, rects: [10, 10, 5, 20] },
      { ...event, rects: [1, 2, 3, Number.NaN] },
    ]) {
      expect(parseSelectionAction(broken)).toBeUndefined();
    }
  });
});

describe("unrotatedRects", () => {
  // A 600 x 800 page; the word sits 60 points from the left and 100 from the top.
  const word = { left: 60, top: 100, right: 180, bottom: 120 };
  const expected = { left: 0.1, top: 0.125, right: 0.3, bottom: 0.15 };

  it("keeps an upright page as shares of its size", () => {
    expect(unrotatedRects([word], 600, 800, 0)).toEqual([expected]);
  });

  it("turns the rectangle back for every rotation", () => {
    // The same word on screen after the page is turned clockwise.
    const shown = {
      90: { width: 800, height: 600, rect: { left: 680, top: 60, right: 700, bottom: 180 } },
      180: { width: 600, height: 800, rect: { left: 420, top: 680, right: 540, bottom: 700 } },
      270: { width: 800, height: 600, rect: { left: 100, top: 420, right: 120, bottom: 540 } },
    } as const;
    for (const rotation of [90, 180, 270] as const) {
      const { width, height, rect } = shown[rotation];
      const result = unrotatedRects([rect], width, height, rotation)[0];
      expect(result?.left).toBeCloseTo(expected.left);
      expect(result?.top).toBeCloseTo(expected.top);
      expect(result?.right).toBeCloseTo(expected.right);
      expect(result?.bottom).toBeCloseTo(expected.bottom);
    }
  });
});
