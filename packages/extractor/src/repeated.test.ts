import type { RawDocument, RawPage, RawTextItem } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import { documentParagraphs, paragraphText } from "./paragraphs";
import {
  detectRepeatedRegions,
  FLOW_FOLIO_ISOLATION_FACTOR,
  FLOW_FOLIO_MAX_STEP,
  FOLIO_DETACH_FACTOR,
  FOLIO_FONT_MAX_FACTOR,
  PAGE_LABEL_DECORATION_MAX,
  REPEATED_BASELINE_TOLERANCE_FACTOR,
  REPEATED_FONT_MAX_FACTOR,
  REPEATED_MIN_PAGE_SHARE,
  REPEATED_MIN_PAGES,
  stripRepeatedRegions,
} from "./repeated";
import { itemsText } from "./spaces";

const BODY = 11;
const HEADER = 9;
const LEADING = 15;
const MARGIN = 72;
// The ingestion uses a top-left origin, so the smaller the baseline the higher
// the line sits: the head lives near the top of the page, the foot near the
// bottom of it.
const HEAD_BASELINE = 72;
const FOOT_BASELINE = 740;

/** One item sitting on `baseline`, the way the ingestion delivers it. */
function item(
  text: string,
  x: number,
  baseline: number,
  size: number,
  extra: Partial<RawTextItem> = {},
): RawTextItem {
  return {
    text,
    x,
    y: baseline - size,
    width: text.length * size * 0.5,
    height: size,
    fontName: "Helvetica",
    fontSize: size,
    ...extra,
  };
}

function page(items: RawTextItem[], index = 0): RawPage {
  return { index, width: 612, height: 792, rotation: 0, items };
}

function doc(pages: RawPage[]): RawDocument {
  return {
    schemaVersion: "1.2.0",
    source: {
      fileName: "repeated.pdf",
      sha256: "0".repeat(64),
      pageCount: pages.length,
      tagged: false,
    },
    pages,
    ingest: { adapter: "pdfjs", adapterVersion: "test" },
  };
}

/** The three body lines every fixture page carries, distinct per page, top first. */
function bodyLines(index: number): RawTextItem[] {
  return [0, 1, 2].map((n) =>
    item(`Body line ${index + 1}.${n + 1} of the page text.`, MARGIN, 670 + n * LEADING, BODY, {
      width: 400,
    }),
  );
}

interface PageOptions {
  /** Running head at the top edge; `null` leaves the page without one. */
  head?: string | null;
  /** Baseline of the head (defaults to `HEAD_BASELINE`). */
  headBaseline?: number;
  /** Foot at the bottom edge, usually the printed page number. */
  foot?: string | null;
  /** Replaces the first body line (a chapter title that opens the page). */
  firstLine?: RawTextItem;
}

/** A page with an optional head, three body lines and an optional foot. */
function fixturePage(index: number, options: PageOptions = {}): RawPage {
  const items: RawTextItem[] = [];
  if (options.head !== null && options.head !== undefined) {
    items.push(item(options.head, MARGIN, options.headBaseline ?? HEAD_BASELINE, HEADER));
  }
  const body = bodyLines(index);
  if (options.firstLine !== undefined) body[0] = options.firstLine;
  items.push(...body);
  if (options.foot !== null && options.foot !== undefined) {
    items.push(item(options.foot, MARGIN, FOOT_BASELINE, HEADER));
  }
  return page(items, index);
}

/** Three pages with a running head "MY BOOK" and a numbered foot each. */
function runningHeadBook(): RawDocument {
  return doc([
    fixturePage(0, { head: "MY BOOK", foot: "1" }),
    fixturePage(1, { head: "MY BOOK", foot: "2" }),
    fixturePage(2, { head: "MY BOOK", foot: "3" }),
  ]);
}

const FLOW_BODY_LINES = 6;

/**
 * The n1-pt-curinga shape: a numbered line in the middle of the flow, body
 * text around it and a baseline that need not repeat from page to page —
 * only the printed value carries the sequence. `folioBaseline = 700` glues
 * the number to the text above it; `tailOffset = 15` closes the blank line
 * below it as well.
 */
function flowFolioPage(
  index: number,
  folio: string | null,
  folioBaseline = 715,
  folioSize = BODY,
  tailOffset = 30,
): RawPage {
  const items: RawTextItem[] = [];
  for (let n = 0; n < FLOW_BODY_LINES; n++) {
    items.push(
      item(`Body line ${index + 1}.${n + 1} of the page text.`, MARGIN, 610 + n * LEADING, BODY, {
        width: 400,
      }),
    );
  }
  if (folio !== null) {
    items.push(item(folio, MARGIN, folioBaseline, folioSize));
    items.push(
      item(
        `Closing line ${index + 1} of the page text.`,
        MARGIN,
        folioBaseline + tailOffset,
        BODY,
        {
          width: 400,
        },
      ),
    );
  } else {
    items.push(
      item(`Closing line ${index + 1} of the page text.`, MARGIN, 715, BODY, { width: 400 }),
    );
  }
  return page(items, index);
}

/** A page whose folio opens it: an edge number with a baseline that wanders. */
function edgeFolioPage(index: number, folio: string, folioBaseline: number): RawPage {
  const items: RawTextItem[] = [item(folio, MARGIN, folioBaseline, BODY)];
  for (let n = 0; n < FLOW_BODY_LINES; n++) {
    items.push(
      item(
        `Body line ${index + 1}.${n + 1} of the page text.`,
        MARGIN,
        folioBaseline + 45 + n * LEADING,
        BODY,
        { width: 400 },
      ),
    );
  }
  return page(items, index);
}

/** Four pages carrying the folios 16 to 19 between the body lines. */
function flowFolioBook(): RawDocument {
  return doc([
    flowFolioPage(0, "16", 715),
    flowFolioPage(1, "17", 720),
    flowFolioPage(2, "18", 712),
    flowFolioPage(3, "19", 725),
  ]);
}

describe("stripRepeatedRegions", () => {
  it("removes the running head and the numbered foot of every page", () => {
    const stripped = stripRepeatedRegions(runningHeadBook());

    // Page by page: head, then foot. The three different numbers are one
    // region because only their digits differ.
    expect(stripped.removed.map((occurrence) => occurrence.text)).toEqual([
      "MY BOOK",
      "1",
      "MY BOOK",
      "2",
      "MY BOOK",
      "3",
    ]);
    expect(stripped.pageLabels).toEqual(["1", "2", "3"]);

    expect(stripped.regions.map((region) => region.band)).toEqual(["top", "bottom"]);
    for (const region of stripped.regions) {
      expect(region.occurrences.map((occurrence) => occurrence.page)).toEqual([0, 1, 2]);
    }
    expect(stripped.regions[1]?.occurrences.map((occurrence) => occurrence.pageLabel)).toEqual([
      "1",
      "2",
      "3",
    ]);

    const secondPage = stripped.document.pages[1] as RawPage;
    expect(secondPage.items.map((current) => current.text)).toEqual([
      "Body line 2.1 of the page text.",
      "Body line 2.2 of the page text.",
      "Body line 2.3 of the page text.",
    ]);
    expect(stripped.document.pages).toHaveLength(3);
    expect(stripped.document.source).toEqual(runningHeadBook().source);
  });

  it("leaves a book too short to prove a pattern alone", () => {
    const stripped = stripRepeatedRegions(
      doc([
        fixturePage(0, { head: "MY BOOK", foot: "1" }),
        fixturePage(1, { head: "MY BOOK", foot: "2" }),
      ]),
    );
    expect(stripped.removed).toEqual([]);
    expect(stripped.regions).toEqual([]);
    expect(stripped.pageLabels).toEqual([null, null]);
    expect(stripped.document.pages[0]?.items).toHaveLength(5);
  });

  it("keeps a chapter title that opens the page: it is bigger than the body", () => {
    const title = item("CHAPTER ONE", MARGIN, 670, 18);
    const stripped = stripRepeatedRegions(
      doc([
        fixturePage(0, { firstLine: title }),
        fixturePage(1, { firstLine: item("CHAPTER ONE", MARGIN, 670, 18) }),
        fixturePage(2, { firstLine: item("CHAPTER ONE", MARGIN, 670, 18) }),
      ]),
    );
    expect(stripped.removed).toEqual([]);
    expect(itemsText((stripped.document.pages[0] as RawPage).items)).toContain("CHAPTER ONE");
  });

  it("keeps a small title that appears on a single page", () => {
    const stripped = stripRepeatedRegions(
      doc([
        fixturePage(0),
        fixturePage(1, { firstLine: item("Introduction", MARGIN, 670, BODY) }),
        fixturePage(2),
      ]),
    );
    expect(stripped.removed).toEqual([]);
    expect(itemsText((stripped.document.pages[1] as RawPage).items)).toContain("Introduction");
  });

  it("does not join different chapter numbers: digits alone do not match", () => {
    const stripped = stripRepeatedRegions(
      doc([
        fixturePage(0, { firstLine: item("Chapter 1", MARGIN, 670, BODY) }),
        fixturePage(1, { firstLine: item("Chapter 2", MARGIN, 670, BODY) }),
        fixturePage(2, { firstLine: item("Chapter 3", MARGIN, 670, BODY) }),
      ]),
    );
    expect(stripped.removed).toEqual([]);
  });

  it("keeps a head that moves: the baselines must be stable", () => {
    // The third head sits 20pt above the others, outside the 0.5 leading
    // tolerance: the cluster breaks and nothing is a region any more.
    const stripped = stripRepeatedRegions(
      doc([
        fixturePage(0, { head: "MY BOOK" }),
        fixturePage(1, { head: "MY BOOK" }),
        fixturePage(2, { head: "MY BOOK", headBaseline: HEAD_BASELINE - 20 }),
      ]),
    );
    expect(stripped.removed).toEqual([]);
    expect(stripped.document.pages[2]?.items[0]?.text).toBe("MY BOOK");
  });

  it("counts a page of a single line only as a head, and never empties it", () => {
    const stripped = stripRepeatedRegions(
      doc([
        fixturePage(0, { head: "MY BOOK", foot: "1" }),
        fixturePage(1, { head: "MY BOOK", foot: "2" }),
        page([item("3", MARGIN, HEAD_BASELINE, HEADER)], 2),
      ]),
    );
    expect(stripped.removed).toEqual([]);
    expect(stripped.document.pages[2]?.items.map((current) => current.text)).toEqual(["3"]);
  });

  it("is a no-op on a document without text", () => {
    const stripped = stripRepeatedRegions(doc([page([]), page([])]));
    expect(stripped.removed).toEqual([]);
    expect(stripped.regions).toEqual([]);
    expect(stripped.pageLabels).toEqual([null, null]);
    expect(stripped.document.pages.map((current) => current.items)).toEqual([[], []]);
  });

  it("exposes named, relative thresholds", () => {
    expect(REPEATED_MIN_PAGES).toBeGreaterThanOrEqual(2);
    expect(REPEATED_MIN_PAGE_SHARE).toBeGreaterThan(0);
    expect(REPEATED_MIN_PAGE_SHARE).toBeLessThanOrEqual(1);
    expect(REPEATED_FONT_MAX_FACTOR).toBeGreaterThan(1);
    expect(REPEATED_BASELINE_TOLERANCE_FACTOR).toBeGreaterThan(0);
    expect(REPEATED_BASELINE_TOLERANCE_FACTOR).toBeLessThan(1);
    expect(PAGE_LABEL_DECORATION_MAX).toBeGreaterThanOrEqual(0);
    // One blank line of whitespace (1.0 leading) isolates a folio; the
    // measured corpus never stepped a folio sequence by more than 4.
    expect(FLOW_FOLIO_ISOLATION_FACTOR).toBe(1);
    expect(FLOW_FOLIO_MAX_STEP).toBe(5);
  });
});

/**
 * The n3-pt-scielo-wittgenstein foot: long decoration with the folio at the
 * trailing edge on odd pages, at the leading edge on even pages, and after a
 * URL on page 1 — no two lines share a signature, so only the sequence of
 * printed values can prove they are one region.
 */
function journalFootBook(): RawDocument {
  const foot = (index: number): string => {
    const folio = index + 1;
    if (folio === 1) {
      return "https://revistas.unisinos.br/index.php/ Filosofia Unisinos, 27(1):1-11, 2026 | e27103 1";
    }
    const core = "Filosofia Unisinos, 27(1):1-11, 2026 | e27103";
    return folio % 2 === 0 ? `${folio} ${core}` : `${core} ${folio}`;
  };
  return doc(
    Array.from({ length: 11 }, (_, index) => fixturePage(index, { head: null, foot: foot(index) })),
  );
}

describe("a foot the signature can not cluster", () => {
  it("removes the journal foot of every page by its folio sequence", () => {
    const stripped = stripRepeatedRegions(journalFootBook());
    expect(stripped.removed.map((occurrence) => occurrence.text)).toEqual([
      ...Array.from({ length: 11 }, (_, index) => {
        const folio = index + 1;
        if (folio === 1) {
          return "https://revistas.unisinos.br/index.php/ Filosofia Unisinos, 27(1):1-11, 2026 | e27103 1";
        }
        const core = "Filosofia Unisinos, 27(1):1-11, 2026 | e27103";
        return folio % 2 === 0 ? `${folio} ${core}` : `${core} ${folio}`;
      }),
    ]);
    expect(stripped.pageLabels).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"]);
    // REV-T03: the folio at a constant distance from the page proves it at
    // the foot before the flow sequence has to.
    expect(stripped.regions.map((region) => region.band)).toEqual(["bottom"]);
    expect(itemsText((stripped.document.pages[0] as RawPage).items)).toContain(
      "Body line 1.1 of the page text.",
    );
  });

  it("keeps a body line that ends with a number when the line above it touches", () => {
    const tablePage = (index: number, label: string): RawPage => {
      const items = bodyLines(index);
      items.push(item(`See Table ${label}`, MARGIN, 715, BODY, { width: 400 }));
      return page(items, index);
    };
    const stripped = stripRepeatedRegions(
      doc([tablePage(0, "3"), tablePage(1, "4"), tablePage(2, "5")]),
    );
    expect(stripped.removed).toEqual([]);
    expect(itemsText((stripped.document.pages[0] as RawPage).items)).toContain("See Table 3");
  });
});

/**
 * The Rebus foot (REV-T03): three roman pages of front matter
 * ("MY BOOK i" to "MY BOOK iii"), then the body numbered from 1 — odd
 * pages "MY BOOK n", even pages "n CHAPTER ONE" or "n CHAPTER TWO" — and a
 * blank page of the book (page 8) that holds nothing but its foot. No two
 * feet share a signature, and the folio never stands alone.
 */
const ROMAN_FOLIOS = ["i", "ii", "iii"];
function runningFootBook(): RawDocument {
  const pages: RawPage[] = [];
  for (let index = 0; index < 16; index++) {
    let foot: string;
    if (index < ROMAN_FOLIOS.length) foot = `MY BOOK ${ROMAN_FOLIOS[index]}`;
    else {
      const folio = index - ROMAN_FOLIOS.length + 1;
      const chapter = index < 10 ? "CHAPTER ONE" : "CHAPTER TWO";
      foot = folio % 2 === 1 ? `MY BOOK ${folio}` : `${folio} ${chapter}`;
    }
    pages.push(
      index === 8
        ? page([item(foot, MARGIN, FOOT_BASELINE, HEADER)], index)
        : fixturePage(index, { head: null, foot }),
    );
  }
  return doc(pages);
}

describe("running lines proven by their folio (REV-T03)", () => {
  it("removes every foot that carries the folio, whatever its text", () => {
    const stripped = stripRepeatedRegions(runningFootBook());
    expect(stripped.removed).toHaveLength(16);
    expect(stripped.removed.map((occurrence) => occurrence.text).slice(3, 7)).toEqual([
      "MY BOOK 1",
      "2 CHAPTER ONE",
      "MY BOOK 3",
      "4 CHAPTER ONE",
    ]);
    expect(stripped.regions.map((region) => region.band)).toEqual(["bottom", "bottom"]);
  });

  it("labels the pages with the printed folio, roman front matter included", () => {
    const stripped = stripRepeatedRegions(runningFootBook());
    expect(stripped.pageLabels).toEqual([
      "i",
      "ii",
      "iii",
      ...Array.from({ length: 13 }, (_, index) => String(index + 1)),
    ]);
  });

  it("empties the blank page of the book once the other pages proved the foot", () => {
    const stripped = stripRepeatedRegions(runningFootBook());
    expect(stripped.document.pages[8]?.items).toEqual([]);
    expect(itemsText((stripped.document.pages[9] as RawPage).items)).toContain(
      "Body line 10.1 of the page text.",
    );
  });

  it("keeps a short roman run that no proven foot anchors", () => {
    // The same front matter, but the arabic feet are gone: three roman
    // lines alone are fewer than a region needs on sixteen pages.
    const pages = runningFootBook().pages.map((current, index) =>
      index < ROMAN_FOLIOS.length ? current : fixturePage(index, { head: null }),
    );
    const stripped = stripRepeatedRegions(doc(pages));
    expect(stripped.removed).toEqual([]);
  });

  it("never empties a document of one-line pages that end with their number", () => {
    const stripped = stripRepeatedRegions(
      doc(
        Array.from({ length: 5 }, (_, index) =>
          page([item(`memory page ${index + 1}`, MARGIN, FOOT_BASELINE, HEADER)], index),
        ),
      ),
    );
    expect(stripped.removed).toEqual([]);
  });

  it("removes a bare folio set a little larger than the body", () => {
    const size = BODY * 1.27;
    const pages = Array.from({ length: 4 }, (_, index) =>
      page([...bodyLines(index), item(String(index + 11), MARGIN, FOOT_BASELINE, size)], index),
    );
    const stripped = stripRepeatedRegions(doc(pages));
    expect(stripped.removed.map((occurrence) => occurrence.text)).toEqual(["11", "12", "13", "14"]);
    expect(stripped.pageLabels).toEqual(["11", "12", "13", "14"]);
    expect(FOLIO_FONT_MAX_FACTOR).toBeGreaterThan(REPEATED_FONT_MAX_FACTOR);
  });

  it("takes the bare folios of a proven numbering wherever their baseline wanders", () => {
    // Sixteen pages (a region needs four): twelve feet sit still, three on
    // pages 4, 9 and 14 drift like a scanned page. Three are too few for the
    // flow sequence, but they share the proven distance to the page.
    const drift = new Map([
      [4, 30],
      [9, -15],
      [14, 18],
    ]);
    const pages = Array.from({ length: 16 }, (_, index) =>
      page(
        [
          ...bodyLines(index),
          item(String(index + 1), MARGIN, FOOT_BASELINE + (drift.get(index) ?? 0), HEADER),
        ],
        index,
      ),
    );
    const stripped = stripRepeatedRegions(doc(pages));
    expect(stripped.removed).toHaveLength(16);
    expect(stripped.pageLabels).toEqual(
      Array.from({ length: 16 }, (_, index) => String(index + 1)),
    );
  });

  it("keeps a numbered last line that touches the text above it", () => {
    // Body-size lines one leading under the text: the folio distance is
    // constant, but nothing floats free of the text block.
    const pages = Array.from({ length: 4 }, (_, index) => {
      const items = bodyLines(index);
      items.push(item(`the count reached ${index + 1}`, MARGIN, 670 + 3 * LEADING, BODY));
      return page(items, index);
    });
    expect(stripRepeatedRegions(doc(pages)).removed).toEqual([]);
    expect(FOLIO_DETACH_FACTOR).toBeGreaterThan(0);
    expect(FOLIO_DETACH_FACTOR).toBeLessThan(1);
  });
});

describe("mid-flow folios (the flow band)", () => {
  it("removes the folio sequence in the middle of the flow and fills the page labels", () => {
    const stripped = stripRepeatedRegions(flowFolioBook());
    expect(stripped.removed.map((occurrence) => occurrence.text)).toEqual(["16", "17", "18", "19"]);
    // The baselines wander (712 to 725): only the increasing values prove it.
    expect(stripped.regions.map((region) => region.band)).toEqual(["flow"]);
    expect(stripped.pageLabels).toEqual(["16", "17", "18", "19"]);
    const firstPage = stripped.document.pages[0] as RawPage;
    expect(firstPage.items.map((current) => current.text)).not.toContain("16");
    expect(firstPage.items).toHaveLength(FLOW_BODY_LINES + 1);
  });

  it("reports the baseline of a folio between text lines as a seam (REV-T11)", () => {
    const stripped = stripRepeatedRegions(flowFolioBook());
    expect(stripped.seams).toEqual([[715], [720], [712], [725]]);
  });

  it("reports no seam for a folio at the edge of its page", () => {
    const stripped = stripRepeatedRegions(runningHeadBook());
    expect(stripped.removed.length).toBeGreaterThan(0);
    expect(stripped.seams.every((pageSeams) => pageSeams.length === 0)).toBe(true);
  });

  it("keeps a mid-flow number the blank lines do not isolate", () => {
    const stripped = stripRepeatedRegions(
      doc([
        flowFolioPage(0, "16", 700, BODY, 15),
        flowFolioPage(1, "17", 700, BODY, 15),
        flowFolioPage(2, "18", 700, BODY, 15),
        flowFolioPage(3, "19", 700, BODY, 15),
      ]),
    );
    expect(stripped.removed).toEqual([]);
  });

  it("removes a folio glued to the text above when the blank line sits below", () => {
    const stripped = stripRepeatedRegions(
      doc([
        flowFolioPage(0, "16", 700),
        flowFolioPage(1, "17", 700),
        flowFolioPage(2, "18", 700),
        flowFolioPage(3, "19", 700),
      ]),
    );
    expect(stripped.removed.map((occurrence) => occurrence.text)).toEqual(["16", "17", "18", "19"]);
  });

  it("picks up an edge folio whose baseline wanders", () => {
    // The edge pass needs a stable baseline; a chapter opening pushes the
    // folio down. The sequence still proves it and takes it over.
    const stripped = stripRepeatedRegions(
      doc([
        edgeFolioPage(0, "16", 70),
        edgeFolioPage(1, "17", 85),
        edgeFolioPage(2, "18", 75),
        edgeFolioPage(3, "19", 90),
      ]),
    );
    expect(stripped.removed.map((occurrence) => occurrence.text)).toEqual(["16", "17", "18", "19"]);
    expect(stripped.regions.map((region) => region.band)).toEqual(["flow"]);
  });

  it("keeps the numbers when the sequence jumps: a body number is not a folio", () => {
    const stripped = stripRepeatedRegions(
      doc([
        flowFolioPage(0, "16", 715),
        flowFolioPage(1, "17", 715),
        flowFolioPage(2, "40", 715),
        flowFolioPage(3, "41", 715),
      ]),
    );
    expect(stripped.removed).toEqual([]);
  });

  it("keeps a sequence too short to be a region", () => {
    const stripped = stripRepeatedRegions(
      doc([
        flowFolioPage(0, "16", 715),
        flowFolioPage(1, "17", 715),
        flowFolioPage(2, null),
        flowFolioPage(3, null),
        flowFolioPage(4, null),
        flowFolioPage(5, null),
      ]),
    );
    expect(stripped.removed).toEqual([]);
  });

  it("keeps a mid-flow number bigger than the body font", () => {
    const stripped = stripRepeatedRegions(
      doc([
        flowFolioPage(0, "16", 715, 18),
        flowFolioPage(1, "17", 715, 18),
        flowFolioPage(2, "18", 715, 18),
        flowFolioPage(3, "19", 715, 18),
      ]),
    );
    expect(stripped.removed).toEqual([]);
  });

  it("reports the flow region without touching the document", () => {
    const document = flowFolioBook();
    const regions = detectRepeatedRegions(document);
    expect(regions.map((region) => region.band)).toEqual(["flow"]);
    expect(document.pages[0]?.items.map((current) => current.text)).toContain("16");
  });
});

describe("detectRepeatedRegions", () => {
  it("reports the regions without touching the document", () => {
    const document = runningHeadBook();
    const regions = detectRepeatedRegions(document);
    expect(regions.map((region) => region.band)).toEqual(["top", "bottom"]);
    expect(document.pages[0]?.items).toHaveLength(5);
  });

  it("finds nothing on the already stripped document (strip runs once)", () => {
    // The public entry points strip exactly once and never hand the clean
    // document back to the detector: a second pass would have nothing left.
    expect(detectRepeatedRegions(stripRepeatedRegions(runningHeadBook()).document)).toEqual([]);
  });
});

describe("documentParagraphs after the strip", () => {
  it("drops the repeated regions before grouping: a head is never a paragraph", () => {
    const paragraphs = documentParagraphs(runningHeadBook());
    expect(paragraphs.map((pageParagraphs) => pageParagraphs.length)).toEqual([1, 1, 1]);
    expect(paragraphs.map((pageParagraphs) => pageParagraphs.map(paragraphText))).toEqual([
      [
        "Body line 1.1 of the page text. Body line 1.2 of the page text. Body line 1.3 of the page text.",
      ],
      [
        "Body line 2.1 of the page text. Body line 2.2 of the page text. Body line 2.3 of the page text.",
      ],
      [
        "Body line 3.1 of the page text. Body line 3.2 of the page text. Body line 3.3 of the page text.",
      ],
    ]);
  });

  it("drops a mid-flow folio before grouping: the number is never a paragraph", () => {
    const texts = documentParagraphs(flowFolioBook()).flat().map(paragraphText);
    expect(texts).not.toContain("16");
    expect(texts).not.toContain("17");
  });
});
