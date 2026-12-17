import type { Block, Book } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import type { BookReading } from "./book-reading";
import { buildReadingPlan } from "./passages";
import {
  cleanSelection,
  DEFAULT_PASSAGE_COUNTDOWN,
  firstWordAtPage,
  locateSelection,
  pageProgress,
  passageCountdownFrom,
  readingAtPage,
  selectionPlan,
} from "./selection";

function paragraph(id: string, text: string, page: number): Block {
  return {
    id,
    kind: "paragraph",
    runs: [{ text }],
    origin: { pageFrom: page, pageTo: page },
    confidence: 1,
    flags: [],
  };
}

const book: Book = {
  schemaVersion: "1.3.0",
  id: "0123456789abcdef".repeat(4),
  source: { fileName: "sample.pdf", pageCount: 4 },
  metadata: { language: "pt" },
  toc: [],
  blocks: [
    paragraph("p0", "Ler devagar é estar presente.", 0),
    paragraph("p2a", "A pausa entre frases não é desperdício.", 2),
    paragraph("p2b", "O sentido assenta na pausa entre frases.", 2),
    paragraph("p3", "Fim do texto.", 3),
  ],
  extraction: { tool: "test", version: "0", avgConfidence: 1, warnings: [] },
};
const plan = buildReadingPlan(book);
const reading: BookReading = {
  mode: "dynamic",
  settings: {
    speedWpm: 300,
    passageKind: "sentence",
    letterSize: "medium",
    continueAtChunkEnd: false,
    chunkGapSeconds: 0,
  },
  skippedPages: [],
  wordId: "p0:2",
};

describe("selected passage (A-028)", () => {
  it("joins hyphenated line ends, plain quotes and single spaces", () => {
    expect(cleanSelection("  “Ler de-\n  vagar”  é estar­presente\n\n— o ‘sentido’. ")).toBe(
      "\"Ler devagar\" é estarpresente — o 'sentido'.",
    );
    // A hyphen before a capital or a number stays: it is part of the text.
    expect(cleanSelection("São-\nPaulo e 1990-\n2000")).toBe("São- Paulo e 1990- 2000");
  });

  it("builds a plan with only the selection, sentences inside one paragraph and page", () => {
    const selection = selectionPlan("Primeira frase. Segunda\nfrase aqui.", "pt", 7);
    expect(selection.words.map((word) => word.text)).toEqual([
      "Primeira",
      "frase.",
      "Segunda",
      "frase",
      "aqui.",
    ]);
    expect(selection.words.every((word) => word.page === 7)).toBe(true);
    expect(selection.words[0]?.id).toBe("selection:0");
    expect(selection.sentences).toEqual([
      { kind: "sentence", startWord: 0, endWord: 2 },
      { kind: "sentence", startWord: 2, endWord: 5 },
    ]);
    expect(selection.paragraphs).toEqual([{ kind: "paragraph", startWord: 0, endWord: 5 }]);
    expect(selection.pages).toEqual([{ kind: "page", startWord: 0, endWord: 5 }]);
    expect(selectionPlan("   ", "pt", 0).paragraphs).toEqual([]);
  });

  it("finds the selection in the Book on its page, with accents and punctuation ignored", () => {
    const start = locateSelection(plan, 2, "sentido ASSENTA na pausa");
    expect(plan.words[start]?.id).toBe("p2b:1");
    // Text the extractor did not keep falls back to the first word of the page.
    expect(plan.words[locateSelection(plan, 2, "nada disso")]?.id).toBe("p2a:0");
    expect(plan.words[locateSelection(plan, 2, "")]?.id).toBe("p2a:0");
    // The next page is searched too, for a paragraph that starts on the page before.
    expect(plan.words[locateSelection(plan, 2, "Fim do")]?.id).toBe("p3:0");
  });

  it("reads the countdown preference with 1 s as the default", () => {
    expect(passageCountdownFrom("3")).toBe(3);
    expect(passageCountdownFrom("0")).toBe(0);
    expect(passageCountdownFrom("9")).toBe(DEFAULT_PASSAGE_COUNTDOWN);
    expect(passageCountdownFrom(null)).toBe(1);
  });
});

describe("switching modes at the same page (A-029)", () => {
  it("finds the first word of a page, or the next page with text", () => {
    expect(plan.words[firstWordAtPage(plan, 1)]?.id).toBe("p2a:0");
    expect(plan.words[firstWordAtPage(plan, 9)]?.id).toBe("p3:2");
  });

  it("moves the saved word to the PDF page unless it is already there", () => {
    expect(readingAtPage(reading, plan, 0)).toBe(reading);
    expect(readingAtPage(reading, plan, 2).wordId).toBe("p2a:0");
    expect(readingAtPage({ ...reading, wordId: null }, plan, 3).wordId).toBe("p3:0");
  });

  it("shows the current page over the page count", () => {
    expect(pageProgress(0, 4)).toBe(25);
    expect(pageProgress(3, 4)).toBe(100);
    expect(pageProgress(2, 0)).toBe(0);
  });
});
