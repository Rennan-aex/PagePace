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
  roleOp,
  sourceBlocks,
  sourcePassage,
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

  it("takes a passage out of the dynamic reader and gives it back, with Desfazer", () => {
    const out = roleOp(book, 2, false, stamp());
    expect(out).toMatchObject({ op: "set_role", role: "paratext" });
    const overlay = addCorrection(emptyOverlay(ID), out ? [out] : []);
    // Saved as JSON in the library, replayed the same after the app is closed.
    const stored = JSON.parse(JSON.stringify(overlay));
    const taken = correctedBook(book, stored);
    expect(taken.blocks[2]?.role).toBe("paratext");
    expect(texts(taken)).toEqual(texts(book));
    expect(buildReadingPlan(taken).words.some((word) => word.blockId === "b3")).toBe(false);
    expect(roleOp(taken, 2, false, stamp())).toBeNull();

    const back = roleOp(taken, 2, true, stamp());
    expect(back).toMatchObject({ op: "set_role", role: null });
    const twice = addCorrection(overlay, back ? [back] : []);
    expect(correctedBook(book, twice).blocks[2]?.role).toBeUndefined();
    expect(correctionCount(twice)).toBe(2);
    expect(correctedBook(book, undoLast(twice)).blocks[2]?.role).toBe("paratext");
    expect(correctedBook(book, undoLast(undoLast(twice)))).toEqual(book);
  });

  it("gives back a passage the extraction marked as paratext", () => {
    const marked: Book = {
      ...book,
      blocks: [{ ...(book.blocks[0] as Block), role: "credits" }, ...book.blocks.slice(1)],
    };
    expect(buildReadingPlan(marked).words[0]?.blockId).toBe("b2");
    const op = roleOp(marked, 0, true, stamp());
    const back = correctedBook(marked, addCorrection(emptyOverlay(ID), op ? [op] : []));
    expect(buildReadingPlan(back).words[0]?.blockId).toBe("b1");
  });

  it("moves the saved word to the next word still read when its passage leaves the reading", () => {
    const op = roleOp(book, 2, false, stamp());
    const after = correctedBook(book, addCorrection(emptyOverlay(ID), op ? [op] : []));
    const word = buildReadingPlan(book).words.find((item) => item.text === "Outro");
    const moved = remapWordId(book, after, word?.id ?? null);
    expect(buildReadingPlan(after).words.find((item) => item.id === moved)?.text).toBe("Fim");
    // The last passage leaves: the word goes back to the last one still read.
    const last = roleOp(book, 3, false, stamp());
    const end = correctedBook(book, addCorrection(emptyOverlay(ID), last ? [last] : []));
    const final = buildReadingPlan(book).words.at(-1);
    expect(remapWordId(book, end, final?.id ?? null)).toBe(buildReadingPlan(end).words.at(-1)?.id);
  });

  it("shows the original of a passage joined and split again at its own place (REV-X01)", () => {
    const merge = mergeOps(book, 1, stamp()) ?? [];
    const joined = correctedBook(book, addCorrection(emptyOverlay(ID), merge));
    expect(sourceBlocks(book, joined, 1).map(({ id }) => id)).toEqual(["b2", "b3"]);
    // Split back where the pages met: the second half is b3 again, not the joined passage.
    const offset = blockText(joined.blocks[1] as Block).indexOf("na página");
    const split = splitOp(joined, 1, offset, stamp());
    const overlay = addCorrection(addCorrection(emptyOverlay(ID), merge), split ? [split] : []);
    const back = correctedBook(book, overlay);
    expect(texts(back).map((item) => item.trim())).toEqual(texts(book));
    expect(sourceBlocks(book, back, 1).map(({ id }) => id)).toEqual(["b2"]);
    expect(sourceBlocks(book, back, 2).map(({ id }) => id)).toEqual(["b3"]);
    expect(sourceBlocks(book, back, 3).map(({ id }) => id)).toEqual(["b4"]);
  });

  it("maps both halves of a split passage to the passage it came from", () => {
    const offset = blockText(book.blocks[2] as Block).indexOf("Outro");
    const split = splitOp(book, 2, offset, stamp());
    const after = correctedBook(book, addCorrection(emptyOverlay(ID), split ? [split] : []));
    expect(sourceBlocks(book, after, 2).map(({ id }) => id)).toEqual(["b3"]);
    expect(sourceBlocks(book, after, 3).map(({ id }) => id)).toEqual(["b3"]);
    expect(sourceBlocks(book, after, 4).map(({ id }) => id)).toEqual(["b4"]);
  });

  it("tells where each half of a split passage starts and ends (REV-X03)", () => {
    const offset = blockText(book.blocks[2] as Block).indexOf("Outro");
    const split = splitOp(book, 2, offset, stamp());
    const after = correctedBook(book, addCorrection(emptyOverlay(ID), split ? [split] : []));
    expect(sourcePassage(book, after, 2)).toMatchObject({ end: "na página seguinte." });
    expect(sourcePassage(book, after, 2).start).toBeUndefined();
    expect(sourcePassage(book, after, 3)).toMatchObject({
      start: "Outro assunto começa logo depois.",
    });
    expect(sourcePassage(book, after, 3).end).toBeUndefined();
    // A whole extracted block needs no edges.
    expect(sourcePassage(book, after, 4)).toEqual({ blocks: [book.blocks[3]] });
  });

  it("keeps at most eight words at each edge", () => {
    const long = {
      ...book,
      blocks: [block("c1", "um dois três quatro cinco seis sete oito nove dez onze doze", 0)],
    };
    const offset = blockText(long.blocks[0] as Block).indexOf("três");
    const split = splitOp(long, 0, offset, stamp());
    const after = correctedBook(long, addCorrection(emptyOverlay(ID), split ? [split] : []));
    expect(sourcePassage(long, after, 1).start).toBe("três quatro cinco seis sete oito nove dez");
    expect(sourcePassage(long, after, 0).end).toBe("um dois");
  });

  it("a passage joined across blocks and split inside the second one ends inside it", () => {
    const merge = mergeOps(book, 1, stamp()) ?? [];
    const joined = correctedBook(book, addCorrection(emptyOverlay(ID), merge));
    const offset = blockText(joined.blocks[1] as Block).indexOf("Outro");
    const split = splitOp(joined, 1, offset, stamp());
    const overlay = addCorrection(addCorrection(emptyOverlay(ID), merge), split ? [split] : []);
    const after = correctedBook(book, overlay);
    const left = sourcePassage(book, after, 1);
    expect(left.blocks.map(({ id }) => id)).toEqual(["b2", "b3"]);
    expect(left.start).toBeUndefined();
    // Eight words, across the seam: the viewer drops words from the far side until it finds them.
    expect(left.end).toBe("texto começa aqui e continua na página seguinte.");
    const right = sourcePassage(book, after, 2);
    expect(right.blocks.map(({ id }) => id)).toEqual(["b3"]);
    expect(right.start).toBe("Outro assunto começa logo depois.");
  });
});
