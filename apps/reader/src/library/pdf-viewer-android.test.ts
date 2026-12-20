import { readFileSync } from "node:fs";
import type { Annotation } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import {
  androidColor,
  annotationFromViewer,
  blockPassage,
  editedAnnotation,
  parseSelectionAction,
  parseViewerAction,
  parseViewerAnnotation,
  parseViewerDeletion,
  parseViewerEdit,
  parseViewerPosition,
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
        none: "[hl.style.none]",
        apply: "[hl.apply]",
        marking: "[hl.marking]",
        newNote: "[note.new]",
        saveNote: "[note.save]",
        more: "[card.more]",
        menuDynamic: "[pdf.menu.dynamic]",
        highlights: "[hl.title]",
        edit: "[common.edit]",
        delete: "[common.delete]",
        undo: "[common.undo]",
        noteDeleted: "[toast.noteDeleted]",
        highlightDeleted: "[toast.highlightDeleted]",
      },
      pc: {
        tip: "[pc.tip]",
        copy: "[pc.copy]",
        toc: "[pdf.menu.toc]",
        tocEmpty: "[pdf.toc.empty]",
      },
      dynamicAvailable: false,
      colors: { bg: "#abcdef", hot1: "#abcdef", scrim: "#522f3338", yellow: "#abcdef" }, // design-allow: colour conversion fixture
    });
    expect(JSON.parse(options.annotations)).toEqual([
      {
        id: "h1",
        page: 2,
        rects: [0.1, 0.2, 0.5, 0.25, 0.1, 0.25, 0.3, 0.3],
        quote: "Page 3 line 5",
        style: "marker",
        color: "green",
        note: false,
        createdAt: Date.parse("2026-12-12T10:00:00.000Z"),
        updatedAt: Date.parse("2026-12-12T10:00:00.000Z"),
      },
      {
        id: "n1",
        page: 2,
        rects: [0.1, 0.2, 0.5, 0.25, 0.1, 0.25, 0.3, 0.3],
        quote: "Page 3 line 5",
        style: "marker",
        color: "green",
        note: true,
        noteText: "Read again.",
        createdAt: Date.parse("2026-12-12T10:00:00.000Z"),
        updatedAt: Date.parse("2026-12-12T10:00:00.000Z"),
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

  it("moves the alpha of #rgba and #rrggbbaa to the front", () => {
    expect(androidColor("#f80c")).toBe("#ccff8800"); // design-allow: colour conversion fixture
    expect(androidColor("#2F333852")).toBe("#522f3338"); // design-allow: colour conversion fixture
  });

  it("reads the scrim of the four themes as the CSS minifier writes it (REV-X04)", () => {
    expect(androidColor("#2f333852")).toBe("#522f3338"); // design-allow: Tarde scrim, minified
    expect(androidColor("#2f33384d")).toBe("#4d2f3338"); // design-allow: Dia scrim, minified
    expect(androidColor("#00000073")).toBe("#73000000"); // design-allow: Noite scrim, minified
    expect(androidColor("#0009")).toBe("#99000000"); // design-allow: Meia-noite scrim, minified
  });

  it("turns every colour of tokens.css into a colour Android accepts", () => {
    const css = readFileSync(
      new URL("../../../../docs/app/ux/tokens.css", import.meta.url),
      "utf8",
    );
    const colours = css.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g) ?? [];
    expect(colours.length).toBeGreaterThan(20);
    for (const colour of colours) {
      expect(androidColor(colour), colour).toMatch(/^#([0-9a-f]{6}|[0-9a-f]{8})$/);
    }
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

  it("keeps a note shown only by its line (schema 1.5.0)", () => {
    const parsed = parseViewerAnnotation({ ...event, style: "none", note: "Line only." });
    if (!parsed) throw new Error("expected an annotation");
    expect(annotationFromViewer(parsed, new Date("2026-12-15T10:00:00Z")).style).toBe("none");
  });

  it("drops malformed events", () => {
    for (const bad of [
      { ...event, id: "" },
      { ...event, bookId: 3 },
      { ...event, style: "strike" },
      { ...event, color: "#ffd84d" }, // design-allow: colour conversion fixture
      { ...event, note: "  " },
      { ...event, style: "none" }, // the note-only style needs a note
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

describe("opening the viewer at a place", () => {
  it("passes the start position, the focused mark and the dynamic menu", () => {
    const options = viewerOptions(
      { id: bookId, pdfPath: "pdfs/abc.pdf" },
      (key) => key,
      () => "#000000", // design-allow: colour conversion fixture
      false,
      [],
      false,
      { start: { page: 4, offset: 0.25 }, focusId: "h1", dynamicAvailable: true, locale: "pt-BR" },
    );
    expect(options).toMatchObject({
      start: { page: 4, offset: 0.25 },
      focusId: "h1",
      dynamicAvailable: true,
      locale: "pt-BR",
    });
  });
});

describe("Ver original of a corrected passage (M3-T05)", () => {
  it("sends one box per page of the block as flat numbers", () => {
    const passage = blockPassage({
      pageFrom: 3,
      pageTo: 4,
      bbox: [
        { x: 50, y: 600, width: 400, height: 120 },
        { x: 50, y: 60, width: 400, height: 80 },
      ],
    });
    expect(passage).toEqual([
      { page: 3, left: 50, top: 600, right: 450, bottom: 720 },
      { page: 4, left: 50, top: 60, right: 450, bottom: 140 },
    ]);
    const options = viewerOptions(
      { id: bookId, pdfPath: "pdfs/abc.pdf" },
      (key) => key,
      () => "#000000", // design-allow: colour conversion fixture
      false,
      [],
      false,
      { start: { page: 3, offset: 0 }, passage },
    );
    expect(options.passage).toEqual([3, 50, 600, 450, 720, 4, 50, 60, 450, 140]);
  });

  it("keeps only the first box when the pages of the boxes are unknown, and none without boxes", () => {
    const box = { x: 10, y: 20, width: 30, height: 40 };
    expect(blockPassage({ pageFrom: 2, pageTo: 2, bbox: [box, box] })).toEqual([
      { page: 2, left: 10, top: 20, right: 40, bottom: 60 },
    ]);
    expect(blockPassage({ pageFrom: 2, pageTo: 2 })).toEqual([]);
    const plain = viewerOptions(
      { id: bookId, pdfPath: "pdfs/abc.pdf" },
      (key) => key,
      () => "#000000", // design-allow: colour conversion fixture
      false,
      [],
      false,
      { passage: [] },
    );
    expect(plain).not.toHaveProperty("passage");
  });
});

describe("events of the passage balloon and the ⋮ menu", () => {
  it("applies an edit, keeps the creation date and never moves updatedAt back", () => {
    const edit = parseViewerEdit({ id: "h1", bookId, style: "half", color: "blue", note: "New." });
    if (!edit) throw new Error("expected an edit");
    const edited = editedAnnotation(highlight, edit, new Date("2026-12-13T09:00:00Z"));
    expect(edited).toMatchObject({
      id: "h1",
      style: "half",
      color: "blue",
      note: "New.",
      createdAt: highlight.createdAt,
      updatedAt: "2026-12-13T09:00:00.000Z",
    });
    const plain = parseViewerEdit({
      id: "h1",
      bookId,
      style: "marker",
      color: "green",
      note: null,
    });
    if (!plain) throw new Error("expected an edit");
    const back = editedAnnotation({ ...highlight, note: "Old." }, plain, new Date("2020-01-01"));
    expect(back.note).toBeUndefined();
    expect(back.updatedAt).toBe(highlight.createdAt);
  });

  it("drops malformed edits", () => {
    const edit = { id: "h1", bookId, style: "half", color: "blue", note: "x" };
    for (const bad of [
      { ...edit, id: "" },
      { ...edit, style: "strike" },
      { ...edit, color: "red" },
      { ...edit, note: "   " },
      { ...edit, style: "none", note: null },
      null,
    ]) {
      expect(parseViewerEdit(bad)).toBeUndefined();
    }
  });

  it("reads menu actions, positions and deletions", () => {
    expect(parseViewerAction({ action: "highlights", bookId, page: 0 })).toEqual({
      action: "highlights",
      bookId,
      page: 0,
    });
    expect(parseViewerAction({ action: "dynamicHere", bookId, page: 7 })?.page).toBe(7);
    expect(parseViewerAction({ action: "print", bookId, page: 0 })).toBeUndefined();
    expect(parseViewerAction({ action: "highlights", bookId, page: -1 })).toBeUndefined();
    expect(parseViewerPosition({ bookId, page: 3, offset: 1.4 })).toEqual({
      bookId,
      position: { page: 3, offset: 1 },
    });
    expect(parseViewerPosition({ bookId, page: 1.5, offset: 0 })).toBeUndefined();
    expect(parseViewerDeletion({ id: "n1", bookId })).toEqual({ id: "n1", bookId });
    expect(parseViewerDeletion({ id: "", bookId })).toBeUndefined();
  });
});
