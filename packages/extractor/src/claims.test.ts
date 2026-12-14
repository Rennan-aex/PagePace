import { describe, expect, it } from "vitest";
import { claimsByLine, splitParagraphsAtClaims } from "./claims";
import type { TextLine } from "./lines";
import type { JoinedParagraph } from "./pagejoin";

/** A bare line: only identity matters to the claims. */
function line(top: number): TextLine {
  return { items: [], top, bottom: top + 10, x: 72, width: 100, fontSize: 10 };
}

function paragraph(lines: TextLine[], pageFrom = 0, pageTo = pageFrom): JoinedParagraph {
  return { lines, pageFrom, pageTo };
}

/** Every line on page `page`. */
function pagesOf(entries: [TextLine[], number][]): Map<TextLine, number> {
  const pages = new Map<TextLine, number>();
  for (const [lines, page] of entries) for (const l of lines) pages.set(l, page);
  return pages;
}

describe("claimsByLine", () => {
  it("maps every line of every decision to its decision", () => {
    const [a, b, c] = [line(0), line(10), line(20)];
    const first = { lines: [a, b], name: "t1" };
    const second = { lines: [c], name: "t2" };
    const claims = claimsByLine([first, second]);
    expect(claims.size).toBe(3);
    expect(claims.get(a)).toBe(first);
    expect(claims.get(b)).toBe(first);
    expect(claims.get(c)).toBe(second);
  });

  it("lets the later decision win a line claimed twice", () => {
    const a = line(0);
    const first = { lines: [a] };
    const second = { lines: [a] };
    expect(claimsByLine([first, second]).get(a)).toBe(second);
  });

  it("is empty without decisions", () => {
    expect(claimsByLine([]).size).toBe(0);
  });
});

describe("splitParagraphsAtClaims", () => {
  it("keeps the identity of a paragraph with no claim", () => {
    const p = paragraph([line(0), line(10)]);
    const result = splitParagraphsAtClaims([p], new Map(), new Map());
    expect(result.paragraphs).toHaveLength(1);
    expect(result.paragraphs[0]).toBe(p);
    expect(result.claims).toEqual([undefined]);
    expect(result.sources).toEqual([0]);
  });

  it("keeps an empty paragraph as prose", () => {
    const p = paragraph([]);
    const result = splitParagraphsAtClaims([p], new Map(), new Map());
    expect(result.paragraphs[0]).toBe(p);
    expect(result.claims).toEqual([undefined]);
  });

  it("cuts prose / claim / prose into three fragments of one source", () => {
    const lines = [line(0), line(10), line(20), line(30)];
    const [a, b, c, d] = lines as [TextLine, TextLine, TextLine, TextLine];
    const table = { kind: "table" };
    const claims = new Map<TextLine, typeof table>([
      [b, table],
      [c, table],
    ]);
    const result = splitParagraphsAtClaims([paragraph(lines)], claims, pagesOf([[lines, 0]]));
    expect(result.paragraphs.map((p) => p.lines)).toEqual([[a], [b, c], [d]]);
    expect(result.claims).toEqual([undefined, table, undefined]);
    expect(result.sources).toEqual([0, 0, 0]);
  });

  it("separates two different claims that touch", () => {
    const [a, b] = [line(0), line(10)];
    const one = { id: 1 };
    const two = { id: 2 };
    const result = splitParagraphsAtClaims(
      [paragraph([a, b])],
      new Map([
        [a, one],
        [b, two],
      ]),
      new Map(),
    );
    expect(result.claims).toEqual([one, two]);
  });

  it("merges one claim that spans two paragraphs into a single fragment", () => {
    const [a, b, c, d] = [line(0), line(10), line(20), line(30)];
    const equation = { kind: "equation" };
    const claims = new Map([
      [b, equation],
      [c, equation],
    ]);
    const linePages = pagesOf([
      [[a, b], 0],
      [[c, d], 1],
    ]);
    const result = splitParagraphsAtClaims(
      [paragraph([a, b], 0), paragraph([c, d], 1)],
      claims,
      linePages,
    );
    expect(result.paragraphs.map((p) => p.lines)).toEqual([[a], [b, c], [d]]);
    expect(result.claims).toEqual([undefined, equation, undefined]);
    // The merged fragment keeps the source of its first part.
    expect(result.sources).toEqual([0, 0, 1]);
    expect(result.paragraphs[1]).toMatchObject({ pageFrom: 0, pageTo: 1 });
  });

  it("reads fragment pages from the lines, falling back to the paragraph's", () => {
    const [a, b] = [line(0), line(10)];
    const claim = { id: 1 };
    const result = splitParagraphsAtClaims(
      [paragraph([a, b], 3, 4)],
      new Map([[b, claim]]),
      new Map([[a, 3]]),
    );
    expect(result.paragraphs[0]).toMatchObject({ pageFrom: 3, pageTo: 3 });
    // `b` has no page of its own: the paragraph's bounds stand in.
    expect(result.paragraphs[1]).toMatchObject({ pageFrom: 3, pageTo: 4 });
  });

  it("does not mutate the input paragraphs when it cuts", () => {
    const lines = [line(0), line(10)];
    const p = paragraph(lines);
    splitParagraphsAtClaims([p], new Map([[lines[1] as TextLine, { id: 1 }]]), new Map());
    expect(p.lines).toHaveLength(2);
  });
});
