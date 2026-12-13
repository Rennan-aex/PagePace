import { type Block, type Book, blockText, SCHEMA_VERSION } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import { buildReadingPlan } from "../reading/passages";
import {
  addCorrection,
  correctedBook,
  correctionCount,
  emptyOverlay,
  kindOp,
  MARKED_HEADING_LEVEL,
  mergeOps,
  remapWordId,
  splitOp,
  splitPoints,
  undoLast,
} from "./corrections";

const ID = "ef".repeat(32);

function block(id: string, text: string, page: number, kind: Block["kind"] = "paragraph"): Block {
  return {
    id,
    kind,
    ...(kind === "heading" ? { level: 1 } : {}),
    runs: [{ text }],
    origin: { pageFrom: page, pageTo: page },
    confidence: 0.9,
    flags: [],
  };
}

const book: Book = {
  schemaVersion: SCHEMA_VERSION,
  id: ID,
  source: { fileName: "teste.pdf", pageCount: 3 },
  metadata: { language: "pt" },
  toc: [],
  blocks: [
    block("b1", "Capítulo um", 0),
    block("b2", "O texto começa aqui e continua", 0),
    block("b3", "na página seguinte. Outro assunto começa logo depois.", 1),
    block("b4", "Fim do capítulo.", 2),
  ],
  extraction: { tool: "test", version: "1", avgConfidence: 0.9, warnings: [] },
};

let clock = 0;
function stamp() {
  clock += 1;
  return { id: `fix-${clock}`, at: `2026-12-13T10:00:0${clock % 10}.000Z` };
}

function texts(target: Book): string[] {
  return target.blocks.map(blockText);
}

describe("text corrections (M3-T05)", () => {
  it("joins a paragraph broken across pages with a space at the seam", () => {
    const ops = mergeOps(book, 1, stamp());
    expect(ops?.map((op) => op.op)).toEqual(["merge_with_next", "edit_text"]);
    const fixed = correctedBook(book, addCorrection(emptyOverlay(ID), ops ?? []));
    expect(texts(fixed)).toEqual([
      "Capítulo um",
      "O texto começa aqui e continua na página seguinte. Outro assunto começa logo depois.",
      "Fim do capítulo.",
    ]);
    // The joined block still points at both pages of the original PDF.
    expect(fixed.blocks[1]?.origin).toMatchObject({ pageFrom: 0, pageTo: 1 });
    expect(mergeOps(book, 3, stamp())).toBeNull();
  });

  it("joins without a new space when the seam already has one or ends in a hyphen", () => {
    const spaced: Book = {
      ...book,
      blocks: [block("a", "uma frase ", 0), block("b", "termina", 0), block("c", "pala-", 0)],
    };
    expect(mergeOps(spaced, 0, stamp())).toHaveLength(1);
    const hyphen: Book = { ...spaced, blocks: [block("c", "pala-", 0), block("d", "vra", 1)] };
    const ops = mergeOps(hyphen, 0, stamp()) ?? [];
    expect(ops).toHaveLength(1);
    expect(texts(correctedBook(hyphen, addCorrection(emptyOverlay(ID), ops)))).toEqual([
      "pala-vra",
    ]);
  });

  it("splits a paragraph at the start of a word", () => {
    const target = book.blocks[2] as Block;
    const points = splitPoints(target);
    const at = blockText(target).indexOf("Outro");
    expect(points).toContain(at);
    expect(points).not.toContain(0);
    const op = splitOp(book, 2, at, stamp());
    const fixed = correctedBook(book, addCorrection(emptyOverlay(ID), op ? [op] : []));
    expect(texts(fixed).slice(2, 4)).toEqual([
      "na página seguinte. ",
      "Outro assunto começa logo depois.",
    ]);
    expect(fixed.blocks[3]).toMatchObject({ id: "b3#2", origin: { pageFrom: 1 } });
    expect(splitOp(book, 2, 0, stamp())).toBeNull();
  });

  it("marks a heading and a paragraph", () => {
    const heading = kindOp(book, 3, "heading", stamp());
    const paragraph = kindOp(book, 0, "paragraph", stamp());
    const overlay = addCorrection(
      emptyOverlay(ID),
      [heading, paragraph].flatMap((op) => op ?? []),
    );
    const fixed = correctedBook(book, overlay);
    expect(fixed.blocks[3]).toMatchObject({ kind: "heading", level: MARKED_HEADING_LEVEL });
    expect(fixed.blocks[0]?.kind).toBe("paragraph");
    expect(fixed.blocks[0]).not.toHaveProperty("level");
  });

  it("undoes the last action whole and counts actions, not ops", () => {
    let overlay = addCorrection(emptyOverlay(ID), mergeOps(book, 1, stamp()) ?? []);
    const heading = kindOp(book, 0, "paragraph", stamp());
    overlay = addCorrection(overlay, heading ? [heading] : []);
    expect(overlay.ops).toHaveLength(3);
    expect(correctionCount(overlay)).toBe(2);
    overlay = undoLast(overlay);
    expect(correctionCount(overlay)).toBe(1);
    overlay = undoLast(overlay);
    expect(overlay.ops).toEqual([]);
    expect(correctedBook(book, overlay)).toBe(book);
    expect(undoLast(overlay)).toBe(overlay);
  });

  it("replays the saved corrections the same way after a reopening", () => {
    const split = splitOp(book, 2, blockText(book.blocks[2] as Block).indexOf("Outro"), stamp());
    const overlay = addCorrection(
      addCorrection(emptyOverlay(ID), mergeOps(book, 1, stamp()) ?? []),
      split ? [split] : [],
    );
    const stored = JSON.parse(JSON.stringify(overlay));
    expect(correctedBook(book, stored)).toEqual(correctedBook(book, overlay));
  });

  it("keeps the dynamic reading on the same word after a correction", () => {
    const before = book;
    const after = correctedBook(
      book,
      addCorrection(emptyOverlay(ID), mergeOps(book, 1, stamp()) ?? []),
    );
    const word = buildReadingPlan(before).words.find((item) => item.text === "seguinte.");
    const moved = remapWordId(before, after, word?.id ?? null);
    expect(buildReadingPlan(after).words.find((item) => item.id === moved)?.text).toBe("seguinte.");
    expect(remapWordId(before, after, null)).toBeNull();
    expect(remapWordId(before, after, "gone:0")).toBe("gone:0");
  });
});
