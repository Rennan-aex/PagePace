import type { Block, Book } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import { focusParts } from "./focus";
import { buildReadingPlan } from "./passages";
import { letterCount, wordDurations, wordWeights } from "./rhythm";

function paragraph(id: string, text: string): Block {
  return {
    id,
    kind: "paragraph",
    runs: [{ text }],
    origin: { pageFrom: 0, pageTo: 0 },
    confidence: 1,
    flags: [],
  };
}

function book(blocks: Block[]): Book {
  return {
    schemaVersion: "1.2.0",
    id: "fedcba9876543210".repeat(4),
    source: { fileName: "sample.pdf", pageCount: 1 },
    metadata: { language: "pt" },
    toc: [],
    blocks,
    extraction: { tool: "test", version: "0", avgConfidence: 1, warnings: [] },
  };
}

// Original sample text; no book content.
const plan = buildReadingPlan(
  book([
    paragraph("b1", "O sol nasce cedo, e a extraordinariamente longa manhã começa. Tudo calmo."),
    paragraph("b2", "Fim."),
  ]),
);

describe("wordWeights", () => {
  const weights = wordWeights(plan);
  const at = (text: string) => weights[plan.words.findIndex((word) => word.text === text)];

  it("weighs a plain short word as 1", () => {
    expect(at("sol")).toBe(1);
    expect(at("nasce")).toBe(1);
  });

  it("adds time for clause, sentence and paragraph ends", () => {
    expect(at("cedo,")).toBe(1.5);
    expect(at("começa.")).toBe(2);
    expect(at("calmo.")).toBe(2.5);
    expect(at("Fim.")).toBe(2.5);
  });

  it("adds time for long words up to a ceiling", () => {
    expect(letterCount("extraordinariamente")).toBe(19);
    expect(at("extraordinariamente")).toBe(1.8);
  });

  it("is deterministic", () => {
    expect(wordWeights(plan)).toEqual(weights);
  });
});

describe("wordDurations", () => {
  it("keeps the chosen speed as the average", () => {
    const durations = wordDurations(wordWeights(plan), 400);
    const total = durations.reduce((sum, value) => sum + value, 0);
    expect(total).toBeCloseTo(durations.length * 150, 6);
    expect(durations[1]).toBeLessThan(durations[3] as number);
  });

  it("rejects a speed that is not positive", () => {
    expect(() => wordDurations([1], 0)).toThrow(RangeError);
  });
});

describe("focusParts", () => {
  it("picks the center letter and ignores punctuation", () => {
    expect(focusParts("leitura")).toEqual({ before: "lei", letter: "t", after: "ura" });
    expect(focusParts("“sol,”")).toEqual({ before: "“s", letter: "o", after: "l,”" });
    expect(focusParts("ar")).toEqual({ before: "", letter: "a", after: "r" });
    expect(focusParts("—")).toEqual({ before: "—", letter: "", after: "" });
  });
});
