import type { RawDocument, RawPage, RawTextItem } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import { groupLines, type TextLine } from "./lines";
import {
  BULLET_LINE,
  DASH_LINE,
  documentParagraphs,
  groupParagraphs,
  PARAGRAPH_EXTRA_SPACE_FACTOR,
  PARAGRAPH_INDENT_FACTOR,
  PARAGRAPH_JUSTIFIED_MIN_SHARE,
  PARAGRAPH_MEASURE_TOLERANCE,
  paragraphText,
} from "./paragraphs";

const BODY = 11;
const LEADING = 15;
const MARGIN = 72;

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

/** A line as the paragraph layer receives it: one item, width controlled by the test. */
function line(text: string, baseline: number, extra: Partial<RawTextItem> = {}): TextLine[] {
  const lines = groupLines(page([item(text, MARGIN, baseline, BODY, extra)]));
  if (lines.length !== 1) throw new Error(`fixture produced ${lines.length} lines`);
  return lines;
}

function page(items: RawTextItem[], index = 0): RawPage {
  return { index, width: 612, height: 792, rotation: 0, items };
}

function doc(pages: RawPage[]): RawDocument {
  return {
    schemaVersion: "1.2.0",
    source: {
      fileName: "paragraphs.pdf",
      sha256: "0".repeat(64),
      pageCount: pages.length,
      tagged: false,
    },
    pages,
    ingest: { adapter: "pdfjs", adapterVersion: "test" },
  };
}

/** Lengths of the paragraphs produced, the shape every test asserts on. */
function lengths(paragraphs: TextLine[][]): number[] {
  return paragraphs.map((paragraph) => paragraph.length);
}

/** A full-measure line (72..540 of the 612pt page) plus its width override. */
const FULL = { width: 468 };

describe("groupParagraphs", () => {
  it("keeps one paragraph when every gap is the typical leading", () => {
    const lines = [...line("one", 100), ...line("two", 115), ...line("three", 130)];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([3]);
  });

  it("breaks where the vertical gap exceeds the typical leading", () => {
    const lines = [
      ...line("one", 100),
      ...line("two", 115),
      ...line("three", 130),
      ...line("four", 155),
    ];
    const paragraphs = groupParagraphs(lines, LEADING);
    expect(lengths(paragraphs)).toEqual([3, 1]);
  });

  it("uses the leading it is given: the same gap on a looser book stays inside", () => {
    const lines = [...line("one", 100), ...line("two", 115), ...line("three", 140)];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([2, 1]);
    expect(lengths(groupParagraphs(lines, 25))).toEqual([3]);
  });

  it("breaks at a first-line indent of half an em or more", () => {
    const lines = [
      ...line("one", 100),
      ...line("two", 115),
      ...line("indented", 130, { x: MARGIN + 18 }),
      ...line("four", 145),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([2, 2]);
  });

  it("keeps a paragraph whose first line is indented and then returns to the margin", () => {
    const lines = [
      ...line("indented", 100, { x: MARGIN + 18 }),
      ...line("two", 115),
      ...line("three", 130),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([3]);
  });

  it("ignores an indent below the threshold", () => {
    const lines = [
      ...line("one", 100),
      ...line("two", 115, { x: MARGIN + 4 }),
      ...line("three", 130, { x: MARGIN + 4 }),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([3]);
  });

  it("breaks on a short line followed by a full-measure line on a justified page", () => {
    const lines = [
      ...line("one", 100, FULL),
      ...line("two", 115, FULL),
      ...line("short", 130, { width: 200 }),
      ...line("four", 145, FULL),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([3, 1]);
  });

  it("does not break on a short line of a ragged page", () => {
    const lines = [
      ...line("one", 100, { width: 300 }),
      ...line("two", 115, { width: 250 }),
      ...line("short", 130, { width: 200 }),
      ...line("four", 145, FULL),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([4]);
  });

  it("does not break when the next line also misses the measure", () => {
    const lines = [
      ...line("one", 100, FULL),
      ...line("two", 115, FULL),
      ...line("short", 130, { width: 200 }),
      ...line("also short", 145, { width: 300 }),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([4]);
  });

  it("orders paragraphs top to bottom and ignores the input order", () => {
    const items = [
      item("four", MARGIN, 155, BODY),
      item("one", MARGIN, 100, BODY),
      item("three", MARGIN, 130, BODY),
      item("two", MARGIN, 115, BODY),
    ];
    const direct = groupParagraphs(groupLines(page(items)), LEADING);
    expect(lengths(direct)).toEqual([3, 1]);
    expect(groupParagraphs([...direct].reverse().flat(), LEADING)).toEqual(direct);
  });

  it("returns one paragraph per page, even a page with a single line", () => {
    expect(groupParagraphs(line("only", 100), LEADING)).toHaveLength(1);
    expect(groupParagraphs([], LEADING)).toEqual([]);
  });

  it("exposes named, relative thresholds", () => {
    expect(PARAGRAPH_INDENT_FACTOR).toBeGreaterThan(0);
    expect(PARAGRAPH_INDENT_FACTOR).toBeLessThan(1);
    expect(PARAGRAPH_EXTRA_SPACE_FACTOR).toBeGreaterThan(1);
    expect(PARAGRAPH_JUSTIFIED_MIN_SHARE).toBeGreaterThan(0);
    expect(PARAGRAPH_JUSTIFIED_MIN_SHARE).toBeLessThanOrEqual(1);
    expect(PARAGRAPH_MEASURE_TOLERANCE).toBeGreaterThan(0);
    expect(PARAGRAPH_MEASURE_TOLERANCE).toBeLessThan(0.1);
  });
});

describe("groupParagraphs: lists and dialogue (REV-T07)", () => {
  /** A bullet item line: the glyph and its text as separate items, as pdf.js gives them. */
  const bulletItem = (text: string, baseline: number): RawTextItem[] => [
    item("•", MARGIN + 20, baseline, BODY, { width: 5 }),
    item(text, MARGIN + 33, baseline, BODY),
  ];
  const linesOf = (items: RawTextItem[]): TextLine[] => groupLines(page(items));

  it("starts a new item at every bullet, even one leading apart", () => {
    const lines = linesOf([
      ...bulletItem("Access is often limited to a short time;", 100),
      ...bulletItem("Students cannot buy used copies;", 115),
    ]);
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([1, 1]);
  });

  it("keeps the hanging line of an item inside the item (not a quote)", () => {
    const lines = linesOf([
      ...bulletItem("Students cannot buy used copies from others, nor sell", 100),
      item("their own copies to save money;", MARGIN + 33, 115, BODY),
      ...bulletItem("Depending on the platform, there may be limits", 130),
      item("to how students take notes on the books.", MARGIN + 33, 145, BODY),
    ]);
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([2, 2]);
  });

  it("still breaks at the first-line indent of the paragraph after a flush dash line", () => {
    const lines = [
      ...line("- Vou.", 100),
      ...line("Ele saiu correndo pela rua, sem olhar para trás,", 115, { x: MARGIN + 18 }),
      ...line("e a avó voltou à costura.", 130),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([1, 2]);
  });

  it("starts a speech at a dash after a short line of a justified page", () => {
    const lines = [
      ...line("Logo escureceu, e já estava quase pegando no sono", 100, FULL),
      ...line("quando ouvi meu pai dizer:", 115, { width: 200 }),
      ...line("- Pausa para um cigarrinho.", 130, { width: 220 }),
      ...line("Descemos do carro e respiramos o ar puro da noite", 145, FULL),
      ...line("enquanto ele acendia o cigarro.", 160, FULL),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([2, 1, 2]);
  });

  it("starts a paragraph at an indented line after a short line (REV-X01)", () => {
    // Sofia, p. 10: a short speech and the short lines after it all sit at the
    // paragraph indent, so the indent against the line above never fires.
    const indent = { x: MARGIN + 18 };
    const lines = [
      ...line("Na escola ensinavam que Deus havia criado o mundo, e", 100, FULL),
      ...line("agora ela procurava acalmar sua mente achando que", 115, FULL),
      ...line("aquela era a melhor explicação para o problema todo.", 130, FULL),
      ...line("Tudo que existia tinha que ter tido um começo.", 145, { width: 250 }),
      ...line("- Droga!", 160, { ...indent, width: 40 }),
      ...line("Ela abriu os dois envelopes novamente.", 175, { ...indent, width: 230 }),
      ...line("Quem é você?", 190, { ...indent, width: 70 }),
      ...line("Que perguntas mais espinhosas! E quem enviara", 205, { ...indent, width: 450 }),
      ...line("aquelas cartas? Isso era quase tão misterioso quanto", 220, FULL),
      ...line("elas próprias.", 235, { width: 90 }),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([4, 1, 1, 1, 3]);
  });

  it("keeps the indented lines of a verse or quote after a full line", () => {
    const indent = { x: MARGIN + 18 };
    const lines = [
      ...line("Na escola ensinavam que Deus havia criado o mundo, e", 100, FULL),
      ...line("agora ela procurava acalmar sua mente achando que", 115, FULL),
      ...line("aquela era a melhor explicação para o problema todo,", 130, FULL),
      ...line("mas a dúvida voltava sempre que ela pensava nisso.", 145, FULL),
      ...line("Que perguntas mais espinhosas! E quem enviara", 160, { ...indent, width: 450 }),
      ...line("aquelas cartas? Isso era quase tão misterioso.", 175, { width: 250 }),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([4, 2]);
  });

  it("keeps a dash after a full line: the speech tag of the sentence that wraps", () => {
    const lines = [
      ...line("- Imagine se de repente tudo isso ganhasse vida", 100, FULL),
      ...line("- disse ele, olhando os bonecos.", 115, { width: 200 }),
      ...line("Fiquei quieto, pensando no que ele tinha dito e", 130, FULL),
      ...line("no sorvete que ainda não tinha chegado.", 145, FULL),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([2, 2]);
  });

  it("keeps the short dash attribution of an epigraph with it", () => {
    const lines = [
      ...line("Logo escureceu, e já estava quase pegando no sono", 100, FULL),
      ...line("quando ouvi meu pai dizer as palavras do poeta:", 115, FULL),
      ...line("Tudo vale a pena se a alma não é pequena", 130, { width: 260 }),
      ...line("- Fernando Pessoa", 145, { width: 120 }),
    ];
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([4]);
  });

  it("recognises bullet and dash openings", () => {
    expect(BULLET_LINE.test("• item")).toBe(true);
    expect(BULLET_LINE.test("- item")).toBe(false);
    expect(DASH_LINE.test("- Vou.")).toBe(true);
    expect(DASH_LINE.test("— Rom, rom!")).toBe(true);
    expect(DASH_LINE.test("-5 graus")).toBe(false);
  });
});

describe("documentParagraphs", () => {
  it("groups every page of the document", () => {
    const pages = [
      page([
        item("one", MARGIN, 100, BODY),
        item("two", MARGIN, 115, BODY),
        item("three", MARGIN, 140, BODY),
      ]),
      page([item("one", MARGIN, 100, BODY), item("two", MARGIN, 115, BODY)]),
    ];
    const paragraphs = documentParagraphs(doc(pages));
    expect(paragraphs.map(lengths)).toEqual([[2, 1], [2]]);
  });

  it("takes the typical leading from the whole document, not from the page", () => {
    // Page 1 pins the document leading at 15pt; page 2 alone would read 20pt
    // (its only gaps are 15 and 25) and would never break at 25pt.
    const pages = [
      page([
        item("one", MARGIN, 100, BODY),
        item("two", MARGIN, 115, BODY),
        item("three", MARGIN, 130, BODY),
        item("four", MARGIN, 145, BODY),
        item("five", MARGIN, 160, BODY),
        item("six", MARGIN, 175, BODY),
      ]),
      page([
        item("one", MARGIN, 100, BODY),
        item("two", MARGIN, 115, BODY),
        item("three", MARGIN, 140, BODY),
      ]),
    ];
    expect(documentParagraphs(doc(pages))[1]).toHaveLength(2);
  });

  it("returns no paragraph for a document without text", () => {
    expect(documentParagraphs(doc([page([])]))).toEqual([[]]);
  });
});

describe("groupDocumentParagraphs: two-column pages (E6-T02)", () => {
  const COL1_X = 72;
  const COL2_X = 318;
  const COL_W = 222;
  /** A full-column-width line of the fixture, on `baseline`, in the column at `x`. */
  function columnLine(text: string, x: number, baseline: number): RawTextItem {
    return item(text, x, baseline, BODY, { width: COL_W });
  }
  /** Two paragraphs of two lines per column, interleaved by baseline the way a real page prints them. */
  const twoColumns = page([
    columnLine("Left alpha one.", COL1_X, 700),
    columnLine("Left alpha two.", COL1_X, 715),
    columnLine("Left beta one.", COL1_X, 740),
    columnLine("Left beta two.", COL1_X, 755),
    columnLine("Right gamma one.", COL2_X, 700),
    columnLine("Right gamma two.", COL2_X, 715),
    columnLine("Right delta one.", COL2_X, 740),
    columnLine("Right delta two.", COL2_X, 755),
  ]);

  it("reads each column on its own, left column first", () => {
    const [paragraphs] = documentParagraphs(doc([twoColumns]));
    expect(paragraphs).toHaveLength(4);
    expect(lengths(paragraphs ?? [])).toEqual([2, 2, 2, 2]);
    expect(paragraphs?.map((paragraph) => paragraphText(paragraph))).toEqual([
      "Left alpha one. Left alpha two.",
      "Left beta one. Left beta two.",
      "Right gamma one. Right gamma two.",
      "Right delta one. Right delta two.",
    ]);
  });

  it("puts the spanning title first, then the columns left to right", () => {
    const title = item("A title that spans both columns of the page", MARGIN, 660, BODY, {
      width: 468,
    });
    const [paragraphs] = documentParagraphs(doc([page([...twoColumns.items, title])]));
    expect(paragraphs?.map((paragraph) => paragraphText(paragraph))).toEqual([
      "A title that spans both columns of the page",
      "Left alpha one. Left alpha two.",
      "Left beta one. Left beta two.",
      "Right gamma one. Right gamma two.",
      "Right delta one. Right delta two.",
    ]);
  });

  it("reads a full-width block at the foot of the page after both columns (E6-T04)", () => {
    // The footnote sits entirely below the lowest column baseline (y grows
    // downward), spans the gutter and must come last — the cut a true
    // XY-cut would make. One leading below the columns keeps the document
    // leading at 15pt (a wider gap would move the median and merge the
    // columns' paragraphs). Every line also carries its band.
    const foot = item("A footnote line that spans the columns", MARGIN, 770, BODY, {
      width: 468,
    });
    const [paragraphs] = documentParagraphs(doc([page([...twoColumns.items, foot])]));
    expect(paragraphs?.map((paragraph) => paragraphText(paragraph))).toEqual([
      "Left alpha one. Left alpha two.",
      "Left beta one. Left beta two.",
      "Right gamma one. Right gamma two.",
      "Right delta one. Right delta two.",
      "A footnote line that spans the columns",
    ]);
    expect(paragraphs?.map((paragraph) => paragraph[0]?.band)).toEqual([1, 1, 2, 2, 0]);
  });

  it("keeps the trivial order on a single-column page", () => {
    const [paragraphs] = documentParagraphs(
      doc([
        page([
          item("one", MARGIN, 100, BODY),
          item("two", MARGIN + 30, 100, BODY),
          item("three", MARGIN, 115, BODY),
        ]),
      ]),
    );
    expect(paragraphs).toHaveLength(1);
    expect(paragraphText(paragraphs?.[0] ?? [])).toBe("one two three");
  });
});

describe("paragraphText", () => {
  it("joins the lines of a paragraph with a single space", () => {
    const lines = [
      ...line("The light came", 100, { width: 121 }),
      ...line("slowly over the hills.", 115),
    ];
    const paragraphs = groupParagraphs(lines, LEADING);
    expect(lengths(paragraphs)).toEqual([2]);
    expect(paragraphText(paragraphs[0] as TextLine[])).toBe(
      "The light came slowly over the hills.",
    );
  });

  it("lets the space rule of the core split items of the same line", () => {
    const lines = groupLines(
      page([item("word", MARGIN, 100, BODY), item("next", MARGIN + 25, 100, BODY)]),
    );
    expect(paragraphText(lines)).toBe("word next");
  });

  it("keeps a word whole when pdf.js dropped a hasEOL marker mid-line", () => {
    // The marker sits on the baseline of the line between two touching runs:
    // the block text must come out as one word, with no line break inside.
    const lines = groupLines(
      page([
        item("Mama we", MARGIN, 100, 12),
        item("", MARGIN + 42, 100, 12, { hasEOL: true, width: 0, y: 100, height: 0 }),
        item("nt out", MARGIN + 42.2, 100, 12),
      ]),
    );
    expect(paragraphText(lines)).toBe("Mama went out");
  });

  it("keeps no line break inside the block when the marker splits runs of one line", () => {
    // Equation shape (n4-pt-astrofisica): the producer put an end-of-line
    // marker between two runs groupLines merged into one line (a superscript
    // above the baseline). Whatever the geometry, block text never carries \n.
    const lines = groupLines(
      page([
        item("R", MARGIN, 100, 12),
        item("", MARGIN + 6, 95, 12, { hasEOL: true, width: 0, y: 95, height: 0 }),
        item("2", MARGIN + 6, 95, 8),
      ]),
    );
    expect(lines).toHaveLength(1);
    expect(paragraphText(lines)).toBe("R2");
  });

  it("is empty for an empty paragraph", () => {
    expect(paragraphText([])).toBe("");
  });
});

describe("side-by-side blocks (REV-T09)", () => {
  it("keeps a left-rail label with its doi while a title runs on the right", () => {
    const items = [
      // The label starts a little higher than the title, as on the SciELO masthead.
      item("Article", 69, 114, 10),
      item("Climate justice and land", 303, 122, 16.5),
      item("doi: 10.4013/x", 56, 132, 10),
      item("emissions and health", 326, 140, 16.5),
    ];
    const paragraphs = groupParagraphs(groupLines(page(items)), LEADING);
    expect(paragraphs.map((paragraph) => paragraph.map((entry) => entry.items[0]?.text))).toEqual([
      ["Article", "doi: 10.4013/x"],
      ["Climate justice and land"],
      ["emissions and health"],
    ]);
  });
});

describe("groupParagraphs: seams of a mid-page folio (REV-T11)", () => {
  // The n1-pt-curinga shape: two book pages per PDF page, the folio of the
  // first one between them (taken out by the repeated pass), blank lines
  // around it and a short last line above it.
  const SEAM = 160;
  const around = (
    lastAbove: string,
    firstBelow: string,
    belowExtra: Partial<RawTextItem> = FULL,
  ) => [
    ...line("one", 100, FULL),
    ...line("two", 115, FULL),
    ...line(lastAbove, 130, { width: 200 }),
    ...line(firstBelow, 190, belowExtra),
    ...line("five", 205, FULL),
  ];

  it("continues the paragraph across the seam when the line above stops mid-sentence", () => {
    const lines = around("and the story runs", "on below the folio");
    expect(lengths(groupParagraphs(lines, LEADING, [SEAM]))).toEqual([5]);
    // Without the seam the gap and the short line break it, as before.
    expect(lengths(groupParagraphs(lines, LEADING))).toEqual([3, 2]);
  });

  it("breaks at the seam when the line above ends a sentence", () => {
    const lines = around("and the story ends.", "A new paragraph");
    expect(lengths(groupParagraphs(lines, LEADING, [SEAM]))).toEqual([3, 2]);
  });

  it("breaks at the seam before a speech or an indented line", () => {
    expect(lengths(groupParagraphs(around("and he said", "- Yes, I do"), LEADING, [SEAM]))).toEqual(
      [3, 2],
    );
    expect(
      lengths(
        groupParagraphs(
          around("and the story runs", "indented", { width: 450, x: MARGIN + 18 }),
          LEADING,
          [SEAM],
        ),
      ),
    ).toEqual([3, 2]);
  });

  it("ignores a seam that does not lie between the two lines", () => {
    const lines = around("and the story runs", "on below the folio");
    expect(lengths(groupParagraphs(lines, LEADING, [400]))).toEqual([3, 2]);
  });
});
