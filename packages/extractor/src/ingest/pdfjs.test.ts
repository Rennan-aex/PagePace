import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import {
  buildOutline,
  collectMcidBoxes,
  fontFlagsOf,
  fontSizeOf,
  glyphBox,
  isScannedPdf,
  type PdfjsTextItem,
  readInfoString,
  readMarked,
  resolveFontName,
  resolvePageIndex,
  stripSubsetPrefix,
} from "./pdfjs";

// Unit suite of the pure helpers of the pdf.js adapter, with fakes in place
// of pdf.js objects. The ingestion itself is covered with real PDFs in
// `test/pdfjs-ingest.test.ts`.

const LETTER: readonly [number, number, number, number] = [0, 0, 612, 792];

function textItem(extra: Partial<PdfjsTextItem>): PdfjsTextItem {
  return {
    str: "word",
    transform: [10, 0, 0, 10, 72, 700],
    width: 20,
    height: 10,
    fontName: "g_d0_f1",
    ...extra,
  };
}

/** A page whose `commonObjs.get` answers from `fonts`, throwing on unknown ids. */
function fakePage(fonts: Record<string, unknown>): PDFPageProxy {
  return {
    commonObjs: {
      get(id: string) {
        if (!(id in fonts)) throw new Error(`unresolved ${id}`);
        return fonts[id];
      },
    },
  } as unknown as PDFPageProxy;
}

describe("stripSubsetPrefix", () => {
  it("drops a six-letter subset tag and keeps any other name", () => {
    expect(stripSubsetPrefix("ABCDEF+Garamond-Bold")).toBe("Garamond-Bold");
    expect(stripSubsetPrefix("abcdef+Times")).toBe("Times");
    expect(stripSubsetPrefix("ABCDE+Short")).toBe("ABCDE+Short");
    expect(stripSubsetPrefix("Helvetica")).toBe("Helvetica");
  });
});

describe("readMarked", () => {
  it("reads Marked from a Map and from a plain object", () => {
    expect(readMarked(new Map([["Marked", true]]))).toBe(true);
    expect(readMarked(new Map([["Marked", false]]))).toBe(false);
    expect(readMarked({ Marked: true })).toBe(true);
    expect(readMarked({ Marked: "true" })).toBe(false);
  });

  it("is false for null and non-objects", () => {
    expect(readMarked(null)).toBe(false);
    expect(readMarked(undefined)).toBe(false);
    expect(readMarked("Marked")).toBe(false);
  });
});

describe("glyphBox", () => {
  it("mirrors the baseline to top-left coordinates", () => {
    expect(glyphBox(textItem({}), LETTER)).toEqual({ x: 72, y: 82, width: 20, height: 10 });
  });

  it("offsets by the view origin", () => {
    const view: readonly [number, number, number, number] = [10, 20, 622, 812];
    expect(glyphBox(textItem({}), view)).toEqual({ x: 62, y: 102, width: 20, height: 10 });
  });

  it("clamps a negative or non-finite size and position to zero", () => {
    const box = glyphBox(
      textItem({ width: -5, height: Number.NaN, transform: [1, 0, 0, 1, Number.NaN, Infinity] }),
      LETTER,
    );
    expect(box).toEqual({ x: 0, y: 792, width: 0, height: 0 });
  });
});

describe("fontSizeOf", () => {
  it("reads the scale of the text matrix", () => {
    expect(fontSizeOf(textItem({ transform: [12, 0, 0, 12, 0, 0] }))).toBe(12);
    expect(fontSizeOf(textItem({ transform: [3, 4, -4, 3, 0, 0] }))).toBe(5);
  });

  it("falls back to the second column, then to 1", () => {
    expect(fontSizeOf(textItem({ transform: [0, 0, 0, 9, 0, 0] }))).toBe(9);
    expect(fontSizeOf(textItem({ transform: [0, 0, 0, 0, 0, 0] }))).toBe(1);
  });
});

describe("resolveFontName", () => {
  it("prefers the loaded font name, without its subset tag", () => {
    const page = fakePage({ f1: { name: " XYZABC+Minion-Italic " } });
    expect(resolveFontName(page, "f1", { f1: { fontFamily: "serif" } })).toBe("Minion-Italic");
  });

  it("falls back to the style family, then to 'unknown'", () => {
    const page = fakePage({ f1: { name: "  " } });
    expect(resolveFontName(page, "f1", { f1: { fontFamily: " sans-serif " } })).toBe("sans-serif");
    expect(resolveFontName(page, "missing", {})).toBe("unknown");
  });
});

describe("fontFlagsOf", () => {
  it("asserts only serif and monospace", () => {
    expect(fontFlagsOf({ f: { fontFamily: "serif" } }, "f")).toEqual({ serif: true });
    expect(fontFlagsOf({ f: { fontFamily: "monospace" } }, "f")).toEqual({ monospace: true });
    expect(fontFlagsOf({ f: { fontFamily: "sans-serif" } }, "f")).toBeUndefined();
    expect(fontFlagsOf({}, "f")).toBeUndefined();
  });
});

describe("collectMcidBoxes", () => {
  it("gives every open id the union of its text boxes", () => {
    const boxes = collectMcidBoxes(
      [
        { type: "beginMarkedContentProps", id: "p1" },
        textItem({ transform: [10, 0, 0, 10, 72, 700] }),
        { type: "beginMarkedContentProps", id: "s1" },
        textItem({ transform: [10, 0, 0, 10, 100, 680], width: 30 }),
        { type: "endMarkedContent" },
        { type: "endMarkedContent" },
      ],
      LETTER,
    );
    expect(boxes.get("s1")).toEqual({ x: 100, y: 102, width: 30, height: 10 });
    expect(boxes.get("p1")).toEqual({ x: 72, y: 82, width: 58, height: 30 });
  });

  it("skips text outside any marker and markers without an id", () => {
    const boxes = collectMcidBoxes(
      [textItem({}), { type: "beginMarkedContent" }, textItem({}), { type: "endMarkedContent" }],
      LETTER,
    );
    expect(boxes.size).toBe(0);
  });
});

describe("readInfoString", () => {
  it("returns a trimmed value and undefined when blank or absent", () => {
    const metadata = { info: { Title: "  A Book  ", Author: "   ", Producer: 3 } };
    expect(readInfoString(metadata, "Title")).toBe("A Book");
    expect(readInfoString(metadata, "Author")).toBeUndefined();
    expect(readInfoString(metadata, "Producer")).toBeUndefined();
    expect(readInfoString(metadata, "Language")).toBeUndefined();
    expect(readInfoString(null, "Title")).toBeUndefined();
  });
});

/** A document with `numPages` pages, named destinations and ref → index. */
function fakePdf(options: {
  numPages?: number;
  destinations?: Record<string, unknown>;
  outline?: unknown;
  outlineThrows?: boolean;
}): PDFDocumentProxy {
  return {
    numPages: options.numPages ?? 3,
    async getDestination(name: string) {
      return options.destinations?.[name] ?? null;
    },
    async getPageIndex(ref: { num: number }) {
      if (ref.num < 0) throw new Error("bad ref");
      return ref.num;
    },
    async getOutline() {
      if (options.outlineThrows) throw new Error("broken outline");
      return options.outline ?? null;
    },
  } as unknown as PDFDocumentProxy;
}

describe("resolvePageIndex", () => {
  it("resolves an explicit destination by its page ref", async () => {
    expect(await resolvePageIndex(fakePdf({}), [{ num: 2, gen: 0 }, { name: "XYZ" }])).toBe(2);
  });

  it("follows a named destination", async () => {
    const pdf = fakePdf({ destinations: { chap1: [{ num: 1, gen: 0 }] } });
    expect(await resolvePageIndex(pdf, "chap1")).toBe(1);
    expect(await resolvePageIndex(pdf, ["chap1"])).toBe(1);
  });

  it("is null for a page out of range, a throwing ref or an unknown shape", async () => {
    const pdf = fakePdf({ numPages: 2 });
    expect(await resolvePageIndex(pdf, [{ num: 5, gen: 0 }])).toBeNull();
    expect(await resolvePageIndex(pdf, [{ num: -1, gen: 0 }])).toBeNull();
    expect(await resolvePageIndex(pdf, 42)).toBeNull();
    expect(await resolvePageIndex(pdf, "missing")).toBeNull();
  });

  it("stops a named destination that loops", async () => {
    const pdf = fakePdf({ destinations: { a: ["b"], b: ["a"] } });
    expect(await resolvePageIndex(pdf, "a")).toBeNull();
  });
});

describe("buildOutline", () => {
  it("is undefined without an outline or when reading it throws", async () => {
    expect(await buildOutline(fakePdf({ outline: [] }))).toBeUndefined();
    expect(await buildOutline(fakePdf({}))).toBeUndefined();
    expect(await buildOutline(fakePdf({ outlineThrows: true }))).toBeUndefined();
  });

  it("keeps the tree, blanks an empty title and leaves URL items without a page", async () => {
    const outline = await buildOutline(
      fakePdf({
        outline: [
          {
            title: "Part",
            dest: [{ num: 0, gen: 0 }],
            items: [{ title: "", dest: [{ num: 1, gen: 0 }] }],
          },
          { title: "Site", url: "https://example.org", dest: [{ num: 2, gen: 0 }] },
        ],
      }),
    );
    expect(outline).toEqual([
      { title: "Part", pageIndex: 0, children: [{ title: " ", pageIndex: 1 }] },
      { title: "Site", pageIndex: null },
    ]);
  });
});

describe("isScannedPdf", () => {
  it("rejects an empty input before opening pdf.js", async () => {
    await expect(isScannedPdf(new Uint8Array())).rejects.toThrow(RangeError);
  });
});
