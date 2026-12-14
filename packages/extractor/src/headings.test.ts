// E4-T02: headings and their levels (layer 4, "semântica"). Every signal of
// `detectHeadings` gets a case here, plus the exclusions that keep body text
// out (a one-line sentence, an indented list item, an italic epigraph).
import type { RawDocument, RawPage, RawTextItem } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import { buildBook } from "./book";
import {
  detectHeadings,
  HEADING_MAX_LEVEL,
  HEADING_MAX_LINES,
  HEADING_SIZE_CLUSTER_FACTOR,
  type HeadingContext,
  type HeadingDecision,
  headingLevels,
  headingLevelsUnderChapters,
  mergeHeadingContinuations,
  pageMeasureOf,
} from "./headings";
import { groupItemLines } from "./lines";
import { type JoinedParagraph, joinCrossPageParagraphs } from "./pagejoin";
import { groupDocumentParagraphs } from "./paragraphs";
import { documentStats } from "./stats";

const BODY = 11;
const LEADING = 15;
const MARGIN = 72;
/** Width of one character in the fixtures (`width = length · size · 0.5`). */
const CHAR = BODY * 0.5;
const INDENT = MARGIN + 2 * BODY;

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

/** A block of lines, the first one on `baseline`, one leading apart. */
function lines(
  texts: readonly string[],
  baseline: number,
  size = BODY,
  extra: Partial<RawTextItem> = {},
): RawTextItem[] {
  return texts.map((text, index) => item(text, MARGIN, baseline + index * LEADING, size, extra));
}

function page(items: RawTextItem[], index = 0): RawPage {
  return { index, width: 612, height: 792, rotation: 0, items };
}

function doc(pages: RawPage[]): RawDocument {
  return {
    schemaVersion: "1.2.0",
    source: {
      fileName: "book.pdf",
      sha256: "a".repeat(64),
      pageCount: pages.length,
      tagged: false,
    },
    pages,
    ingest: { adapter: "pdfjs", adapterVersion: "test" },
  };
}

/** The decisions `buildBook` would make for these pages. */
function decisionsOf(pages: RawPage[]): HeadingDecision[] {
  const document = doc(pages);
  const stats = documentStats(document);
  const grouped = groupDocumentParagraphs(document);
  const paragraphs = joinCrossPageParagraphs(grouped, stats.bodyFontSize);
  const pageMeasures = grouped.map((page) => pageMeasureOf(page.flat()));
  return detectHeadings(paragraphs, {
    bodyFontSize: stats.bodyFontSize,
    lineHeight: stats.lineHeight,
    measures: paragraphs.map(
      (paragraph) => pageMeasures[paragraph.pageFrom] ?? { left: 0, right: 0, width: 0 },
    ),
  });
}

/** A body paragraph of three long lines (keeps the median leading at 15). */
const BODY_LONG = (baseline: number, x = MARGIN): RawTextItem[] =>
  lines(
    [
      "01234567890123456789012345678901234567890123456789",
      "01234567890123456789012345678901234567890123456789",
      "01234567890123456789012345678901234567890123456789",
    ],
    baseline,
    BODY,
    { x },
  );

describe("detectHeadings", () => {
  it("finds a short isolated line that does not end a sentence", () => {
    const decisions = decisionsOf([
      page([...BODY_LONG(100), ...lines(["Chapter Title"], 155), ...BODY_LONG(180)]),
    ]);
    expect(decisions.map((decision) => decision.heading)).toEqual([false, true, false]);
    expect(decisions[1]?.level).toBe(1);
  });

  it("keeps a one-line sentence as a paragraph (a finished sentence is body text)", () => {
    const decisions = decisionsOf([
      page([...BODY_LONG(100), ...lines(["Alone."], 155), ...BODY_LONG(180)]),
    ]);
    expect(decisions.map((decision) => decision.heading)).toEqual([false, false, false]);
  });

  it("keeps a lead-in that ends in a colon as a paragraph (REV-T07, Rebus p10)", () => {
    const decisions = decisionsOf([
      page([...BODY_LONG(100), ...lines(["The books in the series are:"], 155), ...BODY_LONG(180)]),
    ]);
    expect(decisions.map((decision) => decision.heading)).toEqual([false, false, false]);
  });

  it("keeps an author byline with affiliation markers as a paragraph (backlog 3A)", () => {
    // The A&A cover sets the byline at display size (12 pt over a 9.96 pt
    // body), so the size signal alone claimed it as a level-2 heading.
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...lines(["Ludvig Doeser1, 2,⋆, Simon Ding3, Guilhem Lavaux3, and Jens Jasche1"], 155, 14),
        ...BODY_LONG(190),
      ]),
    ]);
    expect(decisions.map((decision) => decision.heading)).toEqual([false, false, false]);
  });

  it("still headings a display title that carries commas but no affiliation markers", () => {
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...lines(["Results, data, and discussion"], 155, 14),
        ...BODY_LONG(190),
      ]),
    ]);
    expect(decisions.map((decision) => decision.heading)).toEqual([false, true, false]);
  });

  it("keeps a digits-only display line as a paragraph (n4 cover, backlog 3A)", () => {
    // "500" (the exercise count, 72 pt) and "2020" (the year) were cover
    // headings and polluted the fallback table of contents.
    const decisions = decisionsOf([
      page([...BODY_LONG(100), ...lines(["500"], 155, 20), ...BODY_LONG(190)]),
    ]);
    expect(decisions.map((decision) => decision.heading)).toEqual([false, false, false]);
  });

  it("keeps a short lowercase stamp word as a paragraph (n4 cover, backlog 3A)", () => {
    // The n4 cover prints the stamp word "aqui" (36 pt, one lowercase word)
    // below the title; a title shape it is not.
    const decisions = decisionsOf([
      page([...BODY_LONG(100), ...lines(["aqui"], 155, 14), ...BODY_LONG(190)]),
    ]);
    expect(decisions.map((decision) => decision.heading)).toEqual([false, false, false]);
  });

  it("keeps a multi-line block as a paragraph even when its lines are short", () => {
    const decisions = decisionsOf([
      page([
        ...lines(
          [
            "A paragraph that keeps going",
            "over three short lines and",
            "never looks like a title here",
          ],
          100,
        ),
        ...BODY_LONG(155),
      ]),
    ]);
    expect(decisions[0]?.heading).toBe(false);
  });

  it("finds a larger font without needing isolation", () => {
    // The title sits flush against the paragraph below (only the indent of
    // that paragraph keeps the two blocks apart): only the size can speak.
    const decisions = decisionsOf([
      page([
        ...lines(["Large Title"], 100, 14),
        ...lines(["Body text right under the title", "with no extra space above."], 115, BODY, {
          x: INDENT,
        }),
      ]),
    ]);
    expect(decisions).toHaveLength(2);
    expect(decisions[0]).toEqual({ heading: true, level: 1 });
    expect(decisions[1]?.heading).toBe(false);
  });

  it("finds a bold line at the body size without isolation", () => {
    const decisions = decisionsOf([
      page([
        ...lines(["Bold Title"], 100, BODY, { fontName: "Helvetica-Bold" }),
        ...lines(["Body text right under the title", "with no extra space above."], 115, BODY, {
          x: INDENT,
        }),
      ]),
    ]);
    expect(decisions[0]).toEqual({ heading: true, level: 1 });
  });

  it("finds a centered line even though its left edge looks indented", () => {
    const width = 50 * CHAR;
    const titleWidth = "Centered Title".length * CHAR;
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...[item("Centered Title", MARGIN + (width - titleWidth) / 2, 155, BODY)],
        ...BODY_LONG(180),
      ]),
    ]);
    expect(decisions[1]).toEqual({ heading: true, level: 1 });
  });

  it("keeps an indented line as a list item, not a heading", () => {
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...lines(["First point"], 155, BODY, { x: INDENT }),
        ...BODY_LONG(180),
      ]),
    ]);
    expect(decisions[1]?.heading).toBe(false);
  });

  it("lets a display face outrank the indent rule (backlog 3A)", () => {
    // SciELO sets a section number in the left rail and the title one space
    // right of it: the bold 14 pt line reads as indented but is a heading.
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...lines(["1 Considerações iniciais"], 155, 14, {
          x: INDENT,
          fontName: "Helvetica-Bold",
        }),
        ...BODY_LONG(190),
      ]),
    ]);
    expect(decisions[1]?.heading).toBe(true);
  });

  it("keeps an indented bold list item out of the heading kind", () => {
    // The printed marker still wins: size or weight alone never turns a list
    // item into a heading.
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...lines(["1. First point"], 155, 14, { x: INDENT, fontName: "Helvetica-Bold" }),
        ...BODY_LONG(190),
      ]),
    ]);
    expect(decisions[1]?.heading).toBe(false);
  });

  it("keeps a centered list marker as a list item, not a heading", () => {
    // E5-T05: a bullet block can sit on the measure's centre by accident
    // (the Helvetica widths of a synthetic item did) and the layout never
    // outweighs the printed marker — only size or weight do.
    const width = 50 * CHAR;
    const text = "1. First point";
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...[item(text, MARGIN + (width - text.length * CHAR) / 2, 155, BODY)],
        ...BODY_LONG(180),
      ]),
    ]);
    expect(decisions[1]?.heading).toBe(false);
  });

  it("keeps an italic-dominant line as an epigraph, not a heading", () => {
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...lines(["Read slowly"], 155, BODY, { fontName: "Helvetica-Oblique" }),
        ...BODY_LONG(180),
      ]),
    ]);
    expect(decisions[1]?.heading).toBe(false);
  });

  it("finds an italic numbered subsection, the slanted subhead of a journal (backlog 3A)", () => {
    // A&A sets `2.1.` subheads in slanted type at the body size: the number
    // is the title signal and an epigraph never opens with a section number,
    // so the italic share alone must not reject the block.
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...lines(["2.1. Challenges in choosing priors"], 155, BODY, {
          fontName: "Helvetica-Oblique",
        }),
        ...BODY_LONG(180),
      ]),
    ]);
    expect(decisions[1]?.heading).toBe(true);
  });

  it("keeps an italic decimal sentence out of the heading kind (backlog 3A)", () => {
    // The number carries prose here — the word after it is lowercase — so
    // the subsection exemption of the italic gate must not apply.
    const decisions = decisionsOf([
      page([
        ...BODY_LONG(100),
        ...lines(["2.1 of the sample was noise"], 155, BODY, { fontName: "Helvetica-Oblique" }),
        ...BODY_LONG(180),
      ]),
    ]);
    expect(decisions[1]?.heading).toBe(false);
  });

  it("keeps a caption as a caption, not a heading", () => {
    const decisions = decisionsOf([
      page([...BODY_LONG(100), ...lines(["Fig. 3 The village street"], 155), ...BODY_LONG(180)]),
    ]);
    expect(decisions[1]?.heading).toBe(false);
  });

  it("finds a section number (`1.2 The method`) but not a list number (`1. First`)", () => {
    const numbered = decisionsOf([
      page([...BODY_LONG(100), ...lines(["1.2 The method"], 155), ...BODY_LONG(180)]),
    ]);
    expect(numbered[1]?.heading).toBe(true);

    const listed = decisionsOf([
      page([...BODY_LONG(100), ...lines(["1. First point"], 155), ...BODY_LONG(180)]),
    ]);
    expect(listed[1]?.heading).toBe(false);

    // The same list number at a chapter size still wins on the type alone.
    const listedLarge = decisionsOf([
      page([...BODY_LONG(100), ...lines(["1. Introduction"], 155, 14), ...BODY_LONG(180)]),
    ]);
    expect(listedLarge[1]?.heading).toBe(true);
  });

  it("finds a chapter word (`Capítulo 3`)", () => {
    const decisions = decisionsOf([
      page([...BODY_LONG(100), ...lines(["Capítulo 3 O método"], 155), ...BODY_LONG(180)]),
    ]);
    expect(decisions[1]?.heading).toBe(true);
  });

  it("rejects a block deeper than HEADING_MAX_LINES", () => {
    const decisions = decisionsOf([
      page([
        ...lines(
          Array.from(
            { length: HEADING_MAX_LINES + 1 },
            (_, index) => `Short line number ${index} of the block`,
          ),
          100,
        ),
        ...BODY_LONG(175),
      ]),
    ]);
    expect(decisions[0]?.heading).toBe(false);
  });
});

describe("headingLevels", () => {
  it("ranks the font-size clusters, largest first", () => {
    expect(headingLevels([18, 12, 14])).toEqual([1, 3, 2]);
    expect(headingLevels([18, 14, 12])).toEqual([1, 2, 3]);
  });

  it("shares one level between sizes closer than the cluster factor", () => {
    const close = BODY * (1 + HEADING_SIZE_CLUSTER_FACTOR / 2);
    expect(headingLevels([close, BODY])).toEqual([1, 1]);
  });

  it("keeps the cover of n4-pt-astrofisica free of a skipped level (backlog 3A)", () => {
    // Its cover and half-title set the title at 36/29,75 pt and the author at
    // 28,08 pt: 1,7 pt apart, the same display band, so the author sits one
    // level below the title instead of two (the cover read 1/2/4).
    expect(headingLevels([36, 29.75, 28.08, 24.79, 12])).toEqual([1, 2, 2, 3, 4]);
    // A journal subsection stays below its section: 9,46 against 10,36 pt.
    expect(headingLevels([10.36, 9.46])).toEqual([1, 2]);
  });

  it("falls back to the reading order when every heading has one size", () => {
    expect(headingLevels([BODY, BODY])).toEqual([1, 2]);
    expect(headingLevels([BODY, BODY, BODY])).toEqual([1, 2, 3]);
    expect(headingLevels([BODY])).toEqual([1]);
  });

  it("never goes deeper than HEADING_MAX_LEVEL", () => {
    expect(headingLevels(Array.from({ length: 9 }, () => BODY))).toEqual([
      1,
      2,
      3,
      4,
      5,
      HEADING_MAX_LEVEL,
      HEADING_MAX_LEVEL,
      HEADING_MAX_LEVEL,
      HEADING_MAX_LEVEL,
    ]);
  });
});

describe("buildBook with headings (E4-T02)", () => {
  it("emits a heading block with its level and keeps the others as paragraphs", () => {
    const book = buildBook(
      doc([page([...BODY_LONG(100), ...lines(["Chapter Title"], 155), ...BODY_LONG(180)])]),
    );
    expect(book.blocks.map((block) => block.kind)).toEqual(["paragraph", "heading", "paragraph"]);
    expect(book.blocks[1]?.level).toBe(1);
    expect(book.blocks[1]?.runs.map((run) => run.text)).toEqual(["Chapter Title"]);
  });

  it("ranks a chapter title above a section title by font size", () => {
    const book = buildBook(
      doc([
        page([
          ...lines(["Chapter One"], 100, 18),
          ...BODY_LONG(140),
          ...lines(["1.1 The beginning"], 195, 14),
          ...BODY_LONG(230),
        ]),
      ]),
    );
    const levels = book.blocks
      .filter((block) => block.kind === "heading")
      .map((block) => ({ text: block.runs.map((run) => run.text).join(""), level: block.level }));
    expect(levels).toEqual([
      { text: "Chapter One", level: 1 },
      { text: "1.1 The beginning", level: 2 },
    ]);
  });
});

describe("heading runs vs the title style (E4-T05)", () => {
  it("does not carry the title style's bold as run bold", () => {
    // The heading is bold face at the body size: the weight says "title" and
    // `kind` + `level` already carry that meaning, so no run keeps `bold`.
    const book = buildBook(
      doc([
        page([
          ...BODY_LONG(100),
          ...lines(["Bold Title"], 155, BODY, { fontName: "Helvetica-Bold" }),
          ...BODY_LONG(180),
        ]),
      ]),
    );
    const heading = book.blocks.find((block) => block.kind === "heading");
    expect(heading?.runs).toEqual([{ text: "Bold Title" }]);
  });

  it("keeps word-level bold inside a heading whose face is not bold", () => {
    // Detected by size alone (14 >= 1.2 · 11); "One" is bold for emphasis,
    // not as the title face (3 of the 10 non-space characters), so it stays.
    const title = [
      item("Chapter ", MARGIN, 155, 14),
      item("One", MARGIN + "Chapter ".length * 7, 155, 14, { fontName: "Helvetica-Bold" }),
    ];
    const book = buildBook(doc([page([...BODY_LONG(100), ...title, ...BODY_LONG(180)])]));
    const heading = book.blocks.find((block) => block.kind === "heading");
    expect(heading?.runs).toEqual([{ text: "Chapter " }, { text: "One", bold: true }]);
  });

  it("strips the bold of a bold-dominant heading and merges the plain fragment", () => {
    // 7 of the 10 non-space characters are bold (>= HEADING_BOLD_SHARE): the
    // whole face is the title style, so the plain fragment loses the split.
    const title = [
      item("Chapter ", MARGIN, 155, 14, { fontName: "Helvetica-Bold" }),
      item("One", MARGIN + "Chapter ".length * 7, 155, 14),
    ];
    const book = buildBook(doc([page([...BODY_LONG(100), ...title, ...BODY_LONG(180)])]));
    const heading = book.blocks.find((block) => block.kind === "heading");
    expect(heading?.runs).toEqual([{ text: "Chapter One" }]);
  });
});

describe("multi-line titles and same-type sections (REV-T09)", () => {
  /** Kinds and texts of the blocks `buildBook` emits. */
  function headingsOf(pages: RawPage[]): { text: string; level: number | undefined }[] {
    return buildBook(doc(pages))
      .blocks.filter((block) => block.kind === "heading")
      .map((block) => ({ text: block.runs.map((run) => run.text).join(""), level: block.level }));
  }

  it("reads a title set on two lines as one heading", () => {
    const size = 18;
    const right = 540;
    const first = "Climate and the land";
    const second = "use of the century";
    const width = (text: string): number => text.length * size * 0.5;
    const headings = headingsOf([
      page([
        item(first, right - width(first), 100, size),
        item(second, right - width(second), 100 + size * 1.2, size),
        ...BODY_LONG(170),
        ...BODY_LONG(230),
      ]),
    ]);
    expect(headings).toEqual([{ text: "Climate and the land use of the century", level: 1 }]);
  });

  it("keeps two same-size headings apart when a body gap separates them", () => {
    const headings = headingsOf([
      page([
        ...lines(["First Part"], 100, 18),
        ...lines(["Second Part"], 160, 18),
        ...BODY_LONG(200),
      ]),
    ]);
    expect(headings.map((heading) => heading.text)).toEqual(["First Part", "Second Part"]);
  });

  it("glues a chapter label onto the title under it and ranks it level 1", () => {
    const headings = headingsOf([
      page([
        ...lines(["Front Matter Title"], 100, 24),
        ...BODY_LONG(150),
        ...lines(["CHAPTER 1."], 260, BODY),
        ...lines(["THE TITLE OF THE CHAPTER"], 290, 12, { fontName: "Helvetica-Bold" }),
        ...BODY_LONG(340),
        ...lines(["A Section"], 410, BODY, { fontName: "Helvetica-Bold" }),
        ...BODY_LONG(440),
      ]),
    ]);
    expect(headings).toEqual([
      { text: "Front Matter Title", level: 1 },
      { text: "CHAPTER 1. THE TITLE OF THE CHAPTER", level: 1 },
      { text: "A Section", level: 2 },
    ]);
  });

  it("finds a section title set in a heading's type even without the spacing", () => {
    const sans = { fontName: "Lato-Regular" };
    const serif = { fontName: "Crimson-Roman" };
    const body = (baseline: number): RawTextItem[] =>
      lines(
        [
          "01234567890123456789012345678901234567890123456789",
          "01234567890123456789012345678901234567890123456789",
          "01234567890123456789012345678901234567890123456789",
        ],
        baseline,
        BODY,
        serif,
      );
    const decisions = decisionsOf([
      page([
        ...body(100),
        // Isolated: the spacing signal finds it.
        ...lines(["THE FIRST SECTION"], 160, BODY, sans),
        ...body(185),
        // Tight below: only the type says it is a section title.
        ...lines(["THE SECOND SECTION"], 245, BODY, sans),
        ...body(260),
      ]),
    ]);
    expect(decisions.map((decision) => decision.heading)).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
  });

  it("keeps a body-face line that ends a statement out of the same-type rule", () => {
    const sans = { fontName: "Lato-Regular" };
    const serif = { fontName: "Crimson-Roman" };
    const body = (baseline: number): RawTextItem[] =>
      lines(
        [
          "01234567890123456789012345678901234567890123456789",
          "01234567890123456789012345678901234567890123456789",
          "01234567890123456789012345678901234567890123456789",
        ],
        baseline,
        BODY,
        serif,
      );
    const decisions = decisionsOf([
      page([
        ...body(100),
        ...lines(["THE FIRST SECTION"], 160, BODY, sans),
        ...body(185),
        ...lines(["A caption in the sans face:"], 245, BODY, sans),
        ...body(260),
      ]),
    ]);
    expect(decisions[3]?.heading).toBe(false);
  });

  it("drops a running head that carries the page number (REV-T09, Lost World)", () => {
    const pages = [0, 1, 2].map((index) =>
      page(
        [
          ...lines([`${index * 2 + 10} THE BOOK TITLE`], 60, 14),
          ...BODY_LONG(100),
          ...BODY_LONG(160),
        ],
        index,
      ),
    );
    const decisions = decisionsOf(pages);
    expect(decisions.filter((decision) => decision.heading)).toEqual([]);
  });

  it("measures an OCR block by its median character, not its largest word", () => {
    // One 16 pt word among 11 pt words: the guessed size of one OCR word.
    const line = [
      item("some", MARGIN, 155, BODY),
      item("words", MARGIN + 30, 155, 16),
      item("of the body line that runs to the end.", MARGIN + 80, 155, BODY),
    ];
    const pages = [page([...BODY_LONG(100), ...line, ...BODY_LONG(200)])];
    const document = doc(pages);
    const stats = documentStats(document);
    const grouped = groupDocumentParagraphs(document);
    const paragraphs = joinCrossPageParagraphs(grouped, stats.bodyFontSize);
    const pageMeasures = grouped.map((entry) => pageMeasureOf(entry.flat()));
    const context = {
      bodyFontSize: stats.bodyFontSize,
      // No spacing evidence: only the size signal could make it a heading.
      lineHeight: 0,
      measures: paragraphs.map((paragraph) => pageMeasures[paragraph.pageFrom] ?? pageMeasures[0]),
    };
    const digital = detectHeadings(paragraphs, context as HeadingContext);
    const ocr = detectHeadings(paragraphs, { ...context, ocrTextLayer: true } as HeadingContext);
    expect(digital[1]?.heading).toBe(true);
    expect(ocr[1]?.heading).toBe(false);
  });
});

describe("headingLevelsUnderChapters (REV-T09)", () => {
  it("puts every heading as large as a labelled chapter at level 1", () => {
    expect(headingLevelsUnderChapters([24, 12, 11, 11], 12)).toEqual([1, 1, 2, 2]);
  });

  it("falls back to the size clusters without a labelled chapter", () => {
    expect(headingLevelsUnderChapters([24, 12, 11], null)).toEqual(headingLevels([24, 12, 11]));
  });
});

describe("mergeHeadingContinuations", () => {
  it("glues a continuation onto the heading before it and keeps the indices", () => {
    const make = (text: string, baseline: number): JoinedParagraph => ({
      lines: groupItemLines([item(text, MARGIN, baseline, 18)]),
      pageFrom: 0,
      pageTo: 0,
    });
    const merged = mergeHeadingContinuations(
      [make("One", 100), make("Two", 120), make("Body", 200)],
      [
        { heading: true, level: 1 },
        { heading: true, level: 1, continuation: true },
        { heading: false },
      ],
    );
    expect(merged.paragraphs.map((paragraph) => paragraph.lines.length)).toEqual([2, 1]);
    expect(merged.sources).toEqual([0, 2]);
    expect(merged.decisions).toEqual([{ heading: true, level: 1 }, { heading: false }]);
  });
});
