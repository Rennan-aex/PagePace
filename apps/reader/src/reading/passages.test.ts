import type { Block, Book } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import { buildReadingPlan, passageIndexAt, type ReadingPlan } from "./passages";

function block(
  id: string,
  kind: Block["kind"],
  text: string | Block["runs"],
  extra: Partial<Block> = {},
): Block {
  return {
    id,
    kind,
    runs: typeof text === "string" ? [{ text }] : text,
    origin: { pageFrom: 0, pageTo: 0 },
    confidence: 1,
    flags: [],
    ...extra,
  };
}

function book(blocks: Block[], language: Book["metadata"]["language"] = "pt"): Book {
  return {
    schemaVersion: "1.2.0",
    id: "0123456789abcdef".repeat(4),
    source: { fileName: "sample.pdf", pageCount: 3 },
    metadata: { language },
    toc: [],
    blocks,
    extraction: { tool: "test", version: "0", avgConfidence: 1, warnings: [] },
  };
}

function texts(plan: ReadingPlan, list: ReadingPlan["sentences"]): string[] {
  return list.map((p) =>
    plan.words
      .slice(p.startWord, p.endWord)
      .map((w) => w.text)
      .join(" "),
  );
}

const crossPage = block(
  "p1",
  "paragraph",
  "Primeira frase curta. Esta frase atravessa a quebra da página original.",
  {
    origin: {
      pageFrom: 0,
      pageTo: 1,
      bbox: [
        { x: 0, y: 700, width: 400, height: 30 },
        { x: 0, y: 60, width: 400, height: 30 },
      ],
    },
  },
);

const sample = book([
  block("h1", "heading", "Capítulo um", { level: 1 }),
  crossPage,
  block("n1", "footnote", "Nota de rodapé que não entra.", { origin: { pageFrom: 1, pageTo: 1 } }),
  block("f1", "figure", [{ text: " " }], { origin: { pageFrom: 1, pageTo: 1 } }),
  block("e1", "paragraph", [{ text: "   " }], { origin: { pageFrom: 1, pageTo: 1 } }),
  block(
    "p2",
    "paragraph",
    [
      { text: "O Sr. Silva leu o livro" },
      { text: "3", sup: true, noteRef: "n1" },
      { text: ". Fim." },
    ],
    { origin: { pageFrom: 2, pageTo: 2 } },
  ),
]);

describe("buildReadingPlan", () => {
  it("is deterministic for the same Book", () => {
    const first = buildReadingPlan(sample);
    expect(buildReadingPlan(sample)).toEqual(first);
    expect(buildReadingPlan(JSON.parse(JSON.stringify(sample)) as Book)).toEqual(first);
  });

  it("keeps a sentence that crosses the page break as one passage", () => {
    const plan = buildReadingPlan(sample);
    const crossing = plan.sentences[2];
    expect(texts(plan, plan.sentences).slice(1, 3)).toEqual([
      "Primeira frase curta.",
      "Esta frase atravessa a quebra da página original.",
    ]);
    const pages = plan.words.slice(crossing?.startWord, crossing?.endWord).map((w) => w.page);
    expect(pages[0]).toBe(0);
    expect(pages.at(-1)).toBe(1);
    expect(plan.words.filter((w) => w.blockId === "p1").every((w) => w.pageEstimated)).toBe(true);
  });

  it("skips notes, blocks without text and note calls", () => {
    const plan = buildReadingPlan(sample);
    expect(plan.paragraphs.map((p) => plan.words[p.startWord]?.blockId)).toEqual([
      "h1",
      "p1",
      "p2",
    ]);
    expect(
      plan.words.some((w) => w.blockId === "n1" || w.blockId === "f1" || w.blockId === "e1"),
    ).toBe(false);
    expect(texts(plan, plan.sentences).slice(-2)).toEqual(["O Sr. Silva leu o livro.", "Fim."]);
    const call = plan.words.find((w) => w.text === "livro.");
    expect(call).toMatchObject({ start: 18, end: 25, page: 2, pageEstimated: false });
  });

  it("gives every word a stable identity and its offsets in the block text", () => {
    const plan = buildReadingPlan(sample);
    expect(new Set(plan.words.map((w) => w.id)).size).toBe(plan.words.length);
    const p1 = plan.words.filter((w) => w.blockId === "p1");
    expect(p1.map((w) => w.wordIndex)).toEqual(p1.map((_, i) => i));
    const text = crossPage.runs.map((r) => r.text).join("");
    for (const word of p1) expect(text.slice(word.start, word.end)).toBe(word.text);
    expect(p1[0]?.id).toBe("p1:0");
  });

  it("finishes the sentence or stops at the budget, by option", () => {
    const short = book([
      block("a", "paragraph", "Um dois três. Quatro cinco seis sete. Oito nove."),
    ]);
    const bySentence = buildReadingPlan(short, { pageWordBudget: 5 });
    expect(bySentence.pages.map((p) => [p.startWord, p.endWord])).toEqual([
      [0, 7],
      [7, 9],
    ]);
    const byWord = buildReadingPlan(short, { pageWordBudget: 5, pageBreak: "word" });
    expect(byWord.pages.map((p) => [p.startWord, p.endWord])).toEqual([
      [0, 5],
      [5, 9],
    ]);
  });

  it("covers every word once in each passage kind", () => {
    const plan = buildReadingPlan(sample, { pageWordBudget: 4 });
    for (const list of [plan.sentences, plan.paragraphs, plan.pages]) {
      expect(list[0]?.startWord).toBe(0);
      expect(list.at(-1)?.endWord).toBe(plan.words.length);
      for (let i = 1; i < list.length; i += 1)
        expect(list[i]?.startWord).toBe(list[i - 1]?.endWord);
    }
  });

  it("finds the passage of a word", () => {
    const plan = buildReadingPlan(sample);
    expect(passageIndexAt(plan, "paragraph", 0)).toBe(0);
    expect(passageIndexAt(plan, "paragraph", plan.words.length - 1)).toBe(2);
    expect(passageIndexAt(plan, "sentence", plan.words.length)).toBe(-1);
  });

  it("uses the English rules for English books and rejects a bad budget", () => {
    const english = book([block("a", "paragraph", "Dr. Smith left. He was late.")], "en");
    const plan = buildReadingPlan(english);
    expect(plan.lang).toBe("en");
    expect(texts(plan, plan.sentences)).toEqual(["Dr. Smith left.", "He was late."]);
    expect(() => buildReadingPlan(english, { pageWordBudget: 0 })).toThrow(RangeError);
  });

  it("skips paratext: the reading starts at the book's first text and counts only it", () => {
    const withParatext = book([
      block("c1", "paragraph", "Copyright 2020. Todos os direitos reservados.", {
        role: "credits",
      }),
      block("t1", "list_item", "Capítulo um ..... 5", { role: "toc" }),
      ...sample.blocks,
      block("i1", "list_item", "Silva, 3, 7", {
        role: "index",
        origin: { pageFrom: 2, pageTo: 2 },
      }),
    ]);
    const plan = buildReadingPlan(withParatext);
    const plain = buildReadingPlan(sample);
    expect(plan.words[0]?.text).toBe("Capítulo");
    expect(plan.words.map((w) => w.id)).toEqual(plain.words.map((w) => w.id));
    expect(plan.pages.at(-1)?.endWord).toBe(plain.words.length);
    const all = buildReadingPlan(withParatext, { includeParatext: true });
    expect(all.words[0]?.blockId).toBe("c1");
    expect(all.words.at(-1)?.blockId).toBe("i1");
  });
});
