import type { Block, RawDocument, RawPage, RawTextItem } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import { buildBook } from "./book";
import { ExplainPageError, explainPage, noteLinkDecision } from "./explain";

// Unit suite of `explainPage` over hand-built RawDocuments (no PDF); the
// minipdf suite in `test/explain.test.ts` covers the ingested path.

const BODY = 11;
const TITLE = 20;
const MARGIN = 72;

function item(text: string, x: number, baseline: number, size: number): RawTextItem {
  return {
    text,
    x,
    y: baseline - size,
    width: text.length * size * 0.5,
    height: size,
    fontName: "Helvetica",
    fontSize: size,
  };
}

function page(items: RawTextItem[], index: number): RawPage {
  return { index, width: 612, height: 792, rotation: 0, items };
}

function doc(pages: RawPage[]): RawDocument {
  return {
    schemaVersion: "1.2.0",
    source: {
      fileName: "book.pdf",
      sha256: "b".repeat(64),
      pageCount: pages.length,
      tagged: false,
    },
    pages,
    ingest: { adapter: "pdfjs", adapterVersion: "test" },
  };
}

/** Page 1: a title over a paragraph; page 2: one more paragraph. */
const twoPages = doc([
  page(
    [
      item("A Short Title", MARGIN, 100, TITLE),
      item("The first line of body text runs along here", MARGIN, 140, BODY),
      item("and the second line ends the paragraph.", MARGIN, 155, BODY),
    ],
    0,
  ),
  page(
    [
      item("Another paragraph sits alone on the second", MARGIN, 100, BODY),
      item("page of the document.", MARGIN, 115, BODY),
    ],
    1,
  ),
]);

function block(extra: Partial<Block>): Block {
  return {
    id: "p0-b0-00000000",
    kind: "paragraph",
    runs: [{ text: "text" }],
    origin: { pageFrom: 0, pageTo: 0 },
    confidence: 1,
    flags: [],
    ...extra,
  };
}

describe("explainPage (unit)", () => {
  it("rejects page 0, a fraction and a page past the end", () => {
    expect(() => explainPage(twoPages, 0)).toThrow(ExplainPageError);
    expect(() => explainPage(twoPages, 1.5)).toThrow(ExplainPageError);
    expect(() => explainPage(twoPages, 3)).toThrow(/2 página\(s\) \(1\.\.2\)/);
  });

  it("names the error class", () => {
    const error = new ExplainPageError("x");
    expect(error.name).toBe("ExplainPageError");
    expect(error).toBeInstanceOf(Error);
  });

  it("explains only the paragraphs that touch the page", () => {
    const first = explainPage(twoPages, 1);
    const second = explainPage(twoPages, 2);
    expect(first.page).toBe(1);
    expect(first.pageCount).toBe(2);
    expect(first.paragraphs.map((p) => p.pages)).toEqual([[1], [1]]);
    expect(second.paragraphs.map((p) => p.pages)).toEqual([[2]]);
  });

  it("agrees with the Book on kind, level and text", () => {
    const book = buildBook(twoPages);
    const explained = [
      ...explainPage(twoPages, 1).paragraphs,
      ...explainPage(twoPages, 2).paragraphs,
    ];
    expect(explained.map((p) => p.kind)).toEqual(book.blocks.map((b) => b.kind));
    expect(explained.map((p) => p.text)).toEqual(
      book.blocks.map((b) => b.runs.map((run) => run.text).join("")),
    );
    const title = explained[0];
    expect(title?.kind).toBe("heading");
    expect(title?.level).toBe(book.blocks[0]?.level);
    expect(title?.layers.map((layer) => layer.layer)).toContain("heading");
  });

  it("reports each line with its page and a top-left box", () => {
    const body = explainPage(twoPages, 1).paragraphs[1];
    expect(body?.lines).toHaveLength(2);
    const line = body?.lines[0];
    expect(line?.page).toBe(1);
    expect(line?.text).toBe("The first line of body text runs along here");
    expect(line?.bbox.x).toBe(MARGIN);
    expect(line?.bbox.y).toBe(140 - BODY);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(explainPage(twoPages, 1))).toBe(JSON.stringify(explainPage(twoPages, 1)));
  });
});

describe("noteLinkDecision", () => {
  it("says there is no link on a plain paragraph", () => {
    expect(noteLinkDecision(block({}))).toBe("sem ligação de nota");
  });

  it("counts the calls of a block", () => {
    const calls = block({
      runs: [{ text: "a" }, { text: "1", noteRef: "n1" }, { text: "2", noteRef: "n2" }],
    });
    expect(noteLinkDecision(calls)).toBe("2 chamada(s) ligada(s) a nota(s)");
  });

  it("names the call a linked note answers", () => {
    const note = block({
      kind: "footnote",
      anchor: { blockId: "p0-b1-00000000", runIndex: 1, offset: 0, label: "1" },
    });
    expect(noteLinkDecision(note)).toBe("é nota ligada à chamada 1");
  });

  it("reports the unlinked note and the unlinked call flags together", () => {
    const both = block({ flags: ["note-without-call", "call-without-note"] });
    expect(noteLinkDecision(both)).toBe(
      "nota sem chamada na página; chamada sem nota correspondente",
    );
  });

  it("says a footnote with nothing else has no matching call", () => {
    expect(noteLinkDecision(block({ kind: "footnote" }))).toBe("sem chamada correspondente");
  });
});
