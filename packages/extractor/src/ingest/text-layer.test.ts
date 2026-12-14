import { OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import {
  countRenderModeChars,
  isOcrTextLayer,
  OCR_TEXT_LAYER_MAJORITY,
  type OperatorListLike,
  SCANNED_PDF_MESSAGE,
  ScannedPdfError,
} from "./text-layer";

/** Builds an operator list from `[op, args]` pairs. */
function ops(...entries: [number, (readonly unknown[] | null)?][]): OperatorListLike {
  return {
    fnArray: entries.map(([fn]) => fn),
    argsArray: entries.map(([, args]) => args ?? null),
  };
}

/** A `Tj` of `text`: pdf.js passes the glyphs as an array. */
const show = (text: string): [number, readonly unknown[]] => [OPS.showText, [Array.from(text)]];
const mode = (value: number): [number, readonly unknown[]] => [OPS.setTextRenderingMode, [value]];

describe("countRenderModeChars", () => {
  it("counts every character as visible when Tr never changes", () => {
    expect(countRenderModeChars(ops(show("abc"), show("de")))).toEqual({ total: 5, invisible: 0 });
  });

  it("counts the characters drawn while Tr is 3 as invisible", () => {
    expect(countRenderModeChars(ops(show("ab"), mode(3), show("cde"), mode(0), show("f")))).toEqual(
      { total: 6, invisible: 3 },
    );
  });

  it("restores the mode saved by q at the matching Q", () => {
    const list = ops(mode(3), [OPS.save], mode(0), show("ab"), [OPS.restore], show("cd"));
    expect(countRenderModeChars(list)).toEqual({ total: 4, invisible: 2 });
  });

  it("falls back to mode 0 on an unbalanced Q", () => {
    const list = ops(mode(3), [OPS.restore], show("ab"));
    expect(countRenderModeChars(list)).toEqual({ total: 2, invisible: 0 });
  });

  it("reads every text-showing operator and a string payload", () => {
    const list = ops(
      mode(3),
      [OPS.showSpacedText, [["a", -100, "b"]]],
      [OPS.nextLineShowText, ["cd"]],
      [OPS.nextLineSetSpacingShowText, [Array.from("e")]],
    );
    // The spaced array counts its kerning numbers too: the tally is of
    // payload entries, the same walk as the S2 spike.
    expect(countRenderModeChars(list)).toEqual({ total: 6, invisible: 6 });
  });

  it("ignores other operators, missing args and a non-numeric mode", () => {
    const list = ops(
      [OPS.moveText, [10, 10]],
      [OPS.showText, null],
      [OPS.setTextRenderingMode, ["3"]],
      show("ab"),
    );
    expect(countRenderModeChars(list)).toEqual({ total: 2, invisible: 0 });
  });

  it("returns zero for an empty list", () => {
    expect(countRenderModeChars(ops())).toEqual({ total: 0, invisible: 0 });
  });
});

describe("isOcrTextLayer", () => {
  it("needs more than half of the characters invisible across pages", () => {
    expect(OCR_TEXT_LAYER_MAJORITY).toBe(0.5);
    expect(
      isOcrTextLayer([
        { total: 10, invisible: 10 },
        { total: 10, invisible: 1 },
      ]),
    ).toBe(true);
    expect(
      isOcrTextLayer([
        { total: 10, invisible: 5 },
        { total: 10, invisible: 5 },
      ]),
    ).toBe(false);
  });

  it("is false without characters", () => {
    expect(isOcrTextLayer([])).toBe(false);
    expect(isOcrTextLayer([{ total: 0, invisible: 0 }])).toBe(false);
  });
});

describe("ScannedPdfError", () => {
  it("carries the ADR-018 message verbatim", () => {
    const error = new ScannedPdfError();
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ScannedPdfError");
    expect(error.message).toBe(SCANNED_PDF_MESSAGE);
    expect(SCANNED_PDF_MESSAGE).toBe("PDF escaneado: leitura exige OCR, ainda não disponível");
  });
});
