import { describe, expect, it } from "vitest";
import { buildOcrBook, ocrFinished, ocrPagePath, parseOcrPage } from "./ocr-book";

const id = "cd".repeat(32);

/** A page as the Kotlin service writes it: words in image pixels at scale 2. */
function savedPage(index: number, lines: string[][]) {
  return {
    index,
    imageWidth: 1000,
    imageHeight: 1400,
    lines: lines.map((words, row) => ({
      words: words.map((text, column) => ({
        text,
        bbox: {
          x0: 100 + column * 160,
          y0: 200 + row * 40,
          x1: 240 + column * 160,
          y1: 228 + row * 40,
        },
        confidence: 92.5,
      })),
    })),
  };
}

const source = { sha256: id, fileName: "scan.pdf", pageCount: 3, engine: "tesseract test" };

function text(book: ReturnType<typeof buildOcrBook>) {
  return book.blocks.map((block) =>
    "runs" in block ? block.runs.map((r) => r.text).join("") : "",
  );
}

describe("saved OCR pages", () => {
  it("names each page file from 1 inside the book folder", () => {
    expect(ocrPagePath(id, 0)).toBe(`ocr/${id}/page-0001.json`);
    expect(ocrPagePath(id, 318)).toBe(`ocr/${id}/page-0319.json`);
  });

  it("is finished only when every page of a known total is saved", () => {
    const base = { started: true, active: false, cancelled: false, engine: "" };
    expect(ocrFinished({ ...base, total: -1, ready: 0 })).toBe(false);
    expect(ocrFinished({ ...base, total: 3, ready: 2 })).toBe(false);
    expect(ocrFinished({ ...base, total: 3, ready: 3 })).toBe(true);
  });

  it("reads a saved page and rejects a damaged or misplaced one", () => {
    const page = parseOcrPage(JSON.parse(JSON.stringify(savedPage(1, [["Uma", "linha"]]))), 1);
    expect(page.lines[0]?.words.map((w) => w.text)).toEqual(["Uma", "linha"]);
    expect(page.lines[0]?.words[0]?.bbox).toEqual({ x0: 100, y0: 200, x1: 240, y1: 228 });
    expect(() => parseOcrPage(savedPage(1, []), 2)).toThrow(TypeError);
    expect(() => parseOcrPage({ ...savedPage(0, []), imageWidth: 0 }, 0)).toThrow(TypeError);
    expect(() => parseOcrPage({ ...savedPage(0, []), lines: [{}] }, 0)).toThrow(TypeError);
    const noBox = savedPage(0, [["x"]]);
    (noBox.lines[0]?.words[0] as { bbox: unknown }).bbox = { x0: 1 };
    expect(() => parseOcrPage(noBox, 0)).toThrow(TypeError);
    expect(() => parseOcrPage(null, 0)).toThrow(TypeError);
  });

  it("keeps a word without confidence at zero instead of failing", () => {
    const raw = savedPage(0, [["Sem"]]);
    const word: { confidence?: number } = raw.lines[0]?.words[0] ?? {};
    delete word.confidence;
    expect(parseOcrPage(raw, 0).lines[0]?.words[0]?.confidence).toBe(0);
  });

  it("builds an OCR Book in page order, with blank pages and pages still missing", () => {
    const pages = [
      parseOcrPage(savedPage(1, [["Segunda", "página", "do", "livro."]]), 1),
      parseOcrPage(savedPage(0, [["Primeira", "página", "do", "livro."]]), 0),
    ];
    const book = buildOcrBook(pages, source);
    expect(book.id).toBe(id);
    expect(book.source.pageCount).toBe(3);
    expect(book.source.fileName).toBe("scan.pdf");
    const joined = text(book).join(" ");
    expect(joined.indexOf("Primeira")).toBeGreaterThanOrEqual(0);
    expect(joined.indexOf("Primeira")).toBeLessThan(joined.indexOf("Segunda"));
    // OCR text keeps the lowered confidence of ADR-096.
    expect(book.blocks.every((block) => block.confidence <= 0.5)).toBe(true);

    const withBlank = buildOcrBook([...pages, parseOcrPage(savedPage(2, []), 2)], source);
    expect(text(withBlank)).toEqual(text(book));
  });

  it("gives the same Book for the same pages (rule 7)", () => {
    const pages = [parseOcrPage(savedPage(0, [["Igual", "sempre."]]), 0)];
    expect(JSON.stringify(buildOcrBook(pages, source))).toBe(
      JSON.stringify(buildOcrBook(pages, source)),
    );
  });
});
