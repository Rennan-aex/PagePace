import type { Annotation } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import {
  androidColor,
  annotationFromViewer,
  parseSelectionAction,
  parseViewerAnnotation,
  unrotatedRects,
  viewerOptions,
} from "./pdf-viewer-android";

const bookId = "ab".repeat(32);
const highlight: Annotation = {
  id: "h1",
  bookId,
  page: 2,
  rects: [
    { left: 0.1, top: 0.2, right: 0.5, bottom: 0.25 },
    { left: 0.1, top: 0.25, right: 0.3, bottom: 0.3 },
  ],
  quote: "Page 3 line 5",
  style: "marker",
  color: "green",
  createdAt: "2026-12-12T10:00:00.000Z",
  updatedAt: "2026-12-12T10:00:00.000Z",
};

describe("viewerOptions", () => {
  it("sends the private copy, the catalogue texts, the theme colours and the marks", () => {
    const options = viewerOptions(
      { id: bookId, pdfPath: "pdfs/abc.pdf" },
      (key) => `[${key}]`,
      (token) => (token === "--scrim" ? "rgba(47, 51, 56, 0.32)" : "#ABCDEF"), // design-allow: colour conversion fixture
      true,
      [highlight, { ...highlight, id: "n1", note: "Read again." }],
    );
    expect(options).toMatchObject({
      path: "pdfs/abc.pdf",
      bookId,
      dark: true,
      labels: {
        back: "[common.back]",
        highlight: "[sel.highlight]",
        note: "[sel.note]",
        dynamic: "[sel.dynamic]",
        close: "[common.close]",
        cancel: "[common.cancel]",
        underline: "[hl.style.underline]",
        half: "[hl.style.half]",
        marker: "[hl.style.marker]",
        apply: "[hl.apply]",
        marking: "[hl.marking]",
        newNote: "[note.new]",
        saveNote: "[note.save]",
      },
      colors: { bg: "#abcdef", hot1: "#abcdef", scrim: "#522f3338", yellow: "#abcdef" }, // design-allow: colour conversion fixture
    });
    expect(JSON.parse(options.annotations)).toEqual([
      {
        id: "h1",
        page: 2,
        rects: [0.1, 0.2, 0.5, 0.25, 0.1, 0.25, 0.3, 0.3],
        style: "marker",
        color: "green",
        note: false,
      },
      {
        id: "n1",
        page: 2,
        rects: [0.1, 0.2, 0.5, 0.25, 0.1, 0.25, 0.3, 0.3],
        style: "marker",
        color: "green",
        note: true,
      },
    ]);
  });

  it("uses flat amber for the primary button with Reduzir efeitos", () => {
    const options = viewerOptions(
      { id: bookId, pdfPath: "pdfs/abc.pdf" },
      (key) => key,
      (token) =>
        ({ "--amber": "#FFB000", "--hot-1": "#ffc400", "--hot-2": "#ff6a00" })[token] ?? "#000000", // design-allow: colour conversion fixture
      false,
      [],
      true,
    );
    expect(options.colors).toMatchObject({ hot1: "#ffb000", hot2: "#ffb000" }); // design-allow: colour conversion fixture
    expect(options.annotations).toBe("[]");
  });
});

describe("androidColor", () => {
  it("turns the token formats into what Color.parseColor reads", () => {
    expect(androidColor(" #FFD84D ")).toBe("#ffd84d"); // design-allow: colour conversion fixture
    expect(androidColor("#fff")).toBe("#ffffff"); // design-allow: colour conversion fixture
    expect(androidColor("rgba(0, 0, 0, 0.6)")).toBe("#99000000"); // design-allow: colour conversion fixture
    expect(androidColor("rgb(47,51,56)")).toBe("#2f3338"); // design-allow: colour conversion fixture
  });
});

describe("parseViewerAnnotation and annotationFromViewer", () => {
  const event = {
    id: "f3b2",
    bookId,
    page: 3,
    pageWidth: 600,
    pageHeight: 800,
    text: "Page 3 line 5",
    rects: [60, 160, 300, 200],
    style: "underline",
    color: "pink",
  };

  it("saves a highlight on the 0-based page with rectangles as shares", () => {
    const parsed = parseViewerAnnotation(event);
    if (!parsed) throw new Error("expected an annotation");
    expect(annotationFromViewer(parsed, new Date("2026-12-12T10:00:00Z"))).toEqual({
      id: "f3b2",
      bookId,
      page: 2,
      rects: [{ left: 0.1, top: 0.2, right: 0.5, bottom: 0.25 }],
      quote: "Page 3 line 5",
      style: "underline",
      color: "pink",
      createdAt: "2026-12-12T10:00:00.000Z",
      updatedAt: "2026-12-12T10:00:00.000Z",
    });
  });

  it("keeps the text of a note and clamps rectangles to the page", () => {
    const parsed = parseViewerAnnotation({
      ...event,
      note: "Read again.",
      rects: [-2, 160, 610, 200],
    });
    if (!parsed) throw new Error("expected an annotation");
    const note = annotationFromViewer(parsed, new Date("2026-12-12T10:00:00Z"));
    expect(note.note).toBe("Read again.");
    expect(note.rects).toEqual([{ left: 0, top: 0.2, right: 1, bottom: 0.25 }]);
  });

  it("drops malformed events", () => {
    for (const bad of [
      { ...event, id: "" },
      { ...event, bookId: 3 },
      { ...event, style: "strike" },
      { ...event, color: "#ffd84d" }, // design-allow: colour conversion fixture
      { ...event, note: "  " },
      { ...event, rects: [] },
      null,
    ]) {
      expect(parseViewerAnnotation(bad)).toBeUndefined();
    }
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
