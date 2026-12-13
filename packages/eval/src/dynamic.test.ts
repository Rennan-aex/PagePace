import { readFileSync } from "node:fs";
import path from "node:path";
import type { Block, BlockKind } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "./corpus";
import {
  DYNAMIC_SKIPPED_KINDS,
  type DynamicHypothesisBlock,
  type DynamicReferenceBlock,
  dynamicReading,
  isReadInDynamic,
} from "./dynamic";
import { bookDynamicReading } from "./eval";
import type { Golden } from "./golden";

const BODY =
  "The ship floats because its form is nothing separate from the ship, except in thought.";
const LICENCE = "This book is licensed under a Creative Commons Attribution 4.0 License.";
const NOTE = "1. The standard edition is cited by volume and page number.";

function ref(
  text: string,
  options: Partial<Omit<DynamicReferenceBlock, "text">> = {},
): DynamicReferenceBlock {
  return { text, kind: "paragraph", pageFrom: 1, pageTo: 1, dynamic: true, ...options };
}

function hyp(
  text: string,
  options: Partial<Omit<DynamicHypothesisBlock, "text">> = {},
): DynamicHypothesisBlock {
  return { text, kind: "paragraph", pageFrom: 1, pageTo: 1, read: true, ...options };
}

describe("dynamicReading", () => {
  it("scores a perfect dynamic reading", () => {
    const result = dynamicReading(
      [ref(LICENCE, { dynamic: false }), ref(BODY), ref(NOTE, { kind: "footnote" })],
      [hyp(LICENCE, { read: false }), hyp(BODY), hyp(NOTE, { kind: "footnote", read: false })],
    );
    expect(result.counts).toEqual({ book: 1, skipped: 1, paratext: 1, noise: 0 });
    expect(result.paratextRecall).toBe(1);
    expect(result.falsePositive).toBe(0);
    expect(result.noise).toBe(0);
    expect(result.noiseBlocks).toEqual([]);
  });

  it("counts read paratext and a running foot the golden does not hold as noise", () => {
    const result = dynamicReading(
      [ref(LICENCE, { dynamic: false }), ref(BODY)],
      [hyp(LICENCE), hyp(BODY), hyp("PHILOSOPHY OF MIND 5"), hyp("7")],
    );
    expect(result.counts).toEqual({ book: 1, skipped: 0, paratext: 1, noise: 2 });
    expect(result.paratextRecall).toBe(0);
    expect(result.read).toBe(4);
    expect(result.readNoise).toBe(3);
    expect(result.noise).toBe(0.75);
    expect(result.noiseBlocks.map((block) => block.label)).toEqual(["paratext", "noise", "noise"]);
  });

  it("counts book text the reader skips as a false positive", () => {
    const result = dynamicReading([ref(BODY)], [hyp(BODY, { kind: "reference", read: false })]);
    expect(result.bookHidden).toBe(1);
    expect(result.falsePositive).toBe(1);
    expect(result.noise).toBe(0);
  });

  it("labels a block the extraction cut or merged by the golden block that holds it", () => {
    const half = BODY.slice(0, 40);
    const merged = `${BODY} PHILOSOPHY OF MIND 5`;
    const result = dynamicReading([ref(BODY)], [hyp(half), hyp(merged)]);
    expect(result.counts.book).toBe(2);
    expect(result.counts.noise).toBe(0);
  });

  it("matches only golden blocks on the same pages", () => {
    const result = dynamicReading(
      [
        ref(LICENCE, { dynamic: false, pageFrom: 4, pageTo: 4 }),
        ref(BODY, { pageFrom: 5, pageTo: 6 }),
      ],
      [hyp(LICENCE, { pageFrom: 5, pageTo: 5 }), hyp(BODY, { pageFrom: 6, pageTo: 6 })],
    );
    expect(result.counts).toEqual({ book: 1, skipped: 0, paratext: 0, noise: 1 });
  });

  it("picks the golden block sharing the most text when several hold the block", () => {
    const title = "Rebus Community";
    const body = `Please let us know on the ${title} platform and on our form.`;
    const result = dynamicReading([ref(title, { dynamic: false }), ref(body)], [hyp(body)]);
    expect(result.counts).toEqual({ book: 1, skipped: 0, paratext: 0, noise: 0 });
  });

  it("matches texts under four characters only when equal and ignores empty blocks", () => {
    const result = dynamicReading(
      [ref("vii", { dynamic: false }), ref(BODY)],
      [hyp("vii"), hyp("viii"), hyp("   ", { kind: "figure", read: false })],
    );
    expect(result.counts).toEqual({ book: 0, skipped: 0, paratext: 1, noise: 1 });
  });

  it("scores the empty cases without dividing by zero", () => {
    const result = dynamicReading([], []);
    expect(result.paratextRecall).toBe(1);
    expect(result.falsePositive).toBe(0);
    expect(result.noise).toBe(0);
  });
});

describe("isReadInDynamic", () => {
  it("mirrors SKIPPED_BLOCK_KINDS of the reader (A-015)", () => {
    const source = readFileSync(
      path.join(REPO_ROOT, "apps", "reader", "src", "reading", "passages.ts"),
      "utf8",
    );
    const declaration = /SKIPPED_BLOCK_KINDS[^=]*=\s*new Set<BlockKind>\(\[([^\]]*)\]/.exec(source);
    expect(declaration).not.toBeNull();
    const kinds = [...(declaration?.[1] ?? "").matchAll(/"([a-z_]+)"/g)].map((match) => match[1]);
    expect(new Set(kinds)).toEqual(new Set(DYNAMIC_SKIPPED_KINDS));
    expect(isReadInDynamic({ kind: "paragraph" })).toBe(true);
    expect(isReadInDynamic({ kind: "footnote" })).toBe(false);
  });

  it("does not read a block that carries a paratext role (ADR-122)", () => {
    expect(isReadInDynamic({ kind: "paragraph", role: "credits" })).toBe(false);
    expect(isReadInDynamic({ kind: "list_item", role: "toc" })).toBe(false);
  });
});

function block(id: string, kind: BlockKind, text: string, page: number): Block {
  return {
    id,
    kind,
    ...(kind === "heading" ? { level: 1 } : {}),
    runs: [{ text }],
    origin: { pageFrom: page - 1, pageTo: page - 1 },
    confidence: 0.9,
    flags: [],
  };
}

describe("bookDynamicReading (synthetic Book)", () => {
  const golden: Golden = {
    id: "syn-dynamic",
    schemaVersion: "1.2.0",
    source: "hand-annotated",
    coverage: [1, 2],
    blocks: [
      {
        kind: "paragraph",
        runs: [{ text: LICENCE }],
        origin: { pageFrom: 1, pageTo: 1 },
        dynamic: false,
      },
      {
        kind: "heading",
        level: 1,
        runs: [{ text: "Chapter One" }],
        origin: { pageFrom: 2, pageTo: 2 },
      },
      { kind: "paragraph", runs: [{ text: BODY }], origin: { pageFrom: 2, pageTo: 2 } },
      { kind: "footnote", runs: [{ text: NOTE }], origin: { pageFrom: 2, pageTo: 2 } },
    ],
  };

  it("crops the Book to the coverage and measures what the reader meets", () => {
    const book = {
      blocks: [
        block("b0", "paragraph", LICENCE, 1),
        block("b1", "heading", "Chapter One", 2),
        block("b2", "paragraph", BODY, 2),
        block("b3", "footnote", NOTE, 2),
        block("b4", "paragraph", "PHILOSOPHY OF MIND 5", 2),
        block("b5", "paragraph", "Outside the coverage, never measured.", 3),
      ],
    };
    const result = bookDynamicReading(golden, book);
    expect(result.counts).toEqual({ book: 2, skipped: 1, paratext: 1, noise: 1 });
    expect(result.paratextRecall).toBe(0);
    expect(result.falsePositive).toBe(0);
    expect(result.read).toBe(4);
    expect(result.noise).toBe(0.5);
  });

  it("gives full marks when the paratext and the foot are out of the reading", () => {
    const book = {
      blocks: [
        block("b0", "reference", LICENCE, 1),
        block("b1", "heading", "Chapter One", 2),
        block("b2", "paragraph", BODY, 2),
        block("b3", "footnote", NOTE, 2),
      ],
    };
    const result = bookDynamicReading(golden, book);
    expect(result.paratextRecall).toBe(1);
    expect(result.falsePositive).toBe(0);
    expect(result.noise).toBe(0);
  });
});
