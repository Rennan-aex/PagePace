// M3-T05: the user's corrections of the extracted text (A-032). They live in an Overlay
// next to the Book: the extraction and the original PDF never change, and `applyOverlay`
// replays the corrections on every opening (ADR-072). Each user action is one group of
// ops sharing an id ("<group>" and "<group>+space"), so Desfazer removes it whole.
import {
  type Anchor,
  applyOverlay,
  type Block,
  type Book,
  blockText,
  type CorrectionOp,
  isOutOfDynamic,
  type Overlay,
  SCHEMA_VERSION,
} from "@pagepace/schema";
import { splitWords } from "@pagepace/segmenter";
import { buildReadingPlan } from "../reading/passages";

/** Level of a block marked as heading by the user (LACUNAS 2026-12-13). */
export const MARKED_HEADING_LEVEL = 2;
/** Characters of context kept around an anchor, to re-anchor after a re-extraction. */
const CONTEXT = 16;
/** Longest quote of a block-wide anchor. */
const QUOTE = 48;

export interface Stamp {
  /** Group id of the action; unique per overlay. */
  id: string;
  /** ISO-8601 with timezone. */
  at: string;
}

export function emptyOverlay(bookId: string): Overlay {
  return { schemaVersion: SCHEMA_VERSION, bookId, ops: [] };
}

/** The book as the dynamic reader shows it: extraction plus corrections. */
export function correctedBook(book: Book, overlay: Overlay | null): Book {
  if (!overlay || overlay.ops.length === 0) return book;
  return applyOverlay(book, overlay).book;
}

/** Anchor on `[start, end)` of a block, with a little context on each side. */
export function anchorAt(block: Block, start: number, end: number): Anchor {
  const text = blockText(block);
  return {
    blockId: block.id,
    start,
    end,
    quote: text.slice(start, end),
    prefix: text.slice(Math.max(0, start - CONTEXT), start),
    suffix: text.slice(end, end + CONTEXT),
  };
}

function wordBounds(text: string): { start: number; end: number }[] {
  return splitWords(text).map(({ start, end }) => ({ start, end }));
}

/**
 * "Juntar com o seguinte": the block absorbs the next one. `applyOverlay` concatenates the
 * runs, so when neither side has a space at the seam an `edit_text` puts one there, over
 * the last word before it and the first word after it (a hyphen at the end joins as is).
 */
export function mergeOps(book: Book, index: number, stamp: Stamp): CorrectionOp[] | null {
  const block = book.blocks[index];
  const next = book.blocks[index + 1];
  if (!block || !next) return null;
  const first = blockText(block);
  const second = blockText(next);
  const ops: CorrectionOp[] = [
    {
      id: stamp.id,
      createdAt: stamp.at,
      target: anchorAt(block, Math.max(0, first.length - QUOTE), first.length),
      op: "merge_with_next",
    },
  ];
  const glued = /\S$/u.test(first) && /^\S/u.test(second) && !/[-‐]$/u.test(first);
  if (!glued) return ops;
  const before = wordBounds(first).at(-1)?.start ?? first.length;
  const after = wordBounds(second)[0]?.end ?? 0;
  const joined: Block = { ...block, runs: [...block.runs, ...next.runs] };
  const target = anchorAt(joined, before, first.length + after);
  ops.push({
    id: `${stamp.id}+space`,
    createdAt: stamp.at,
    target,
    op: "edit_text",
    replacement: `${first.slice(before)} ${second.slice(0, after)}`,
  });
  return ops;
}

/** Offsets where a block can be split: the start of each word after the first. */
export function splitPoints(block: Block): number[] {
  return wordBounds(blockText(block))
    .slice(1)
    .map(({ start }) => start);
}

/** "Separar": a new paragraph starts at `offset` of the block. */
export function splitOp(
  book: Book,
  index: number,
  offset: number,
  stamp: Stamp,
): CorrectionOp | null {
  const block = book.blocks[index];
  if (!block) return null;
  const length = blockText(block).length;
  if (!(offset > 0 && offset < length)) return null;
  return {
    id: stamp.id,
    createdAt: stamp.at,
    target: anchorAt(block, Math.max(0, offset - QUOTE / 2), Math.min(length, offset + QUOTE / 2)),
    op: "split_at",
    offset,
  };
}

/** "Marcar como título" or "Marcar como parágrafo". */
export function kindOp(
  book: Book,
  index: number,
  kind: "heading" | "paragraph",
  stamp: Stamp,
): CorrectionOp | null {
  const block = book.blocks[index];
  if (!block) return null;
  const target = anchorAt(block, 0, Math.min(blockText(block).length, QUOTE));
  if (kind === "heading") {
    return {
      id: stamp.id,
      createdAt: stamp.at,
      target,
      op: "set_kind",
      kind,
      level: MARKED_HEADING_LEVEL,
    };
  }
  return { id: stamp.id, createdAt: stamp.at, target, op: "set_kind", kind };
}

/**
 * "Tirar do Dinâmico" (role `paratext`) or "Ler no Dinâmico" (no role) (REV-T06, ADR-122).
 * The text stays in the book; only the dynamic reader skips it.
 */
export function roleOp(
  book: Book,
  index: number,
  inDynamic: boolean,
  stamp: Stamp,
): CorrectionOp | null {
  const block = book.blocks[index];
  if (!block || isOutOfDynamic(block) === !inDynamic) return null;
  return {
    id: stamp.id,
    createdAt: stamp.at,
    target: anchorAt(block, 0, Math.min(blockText(block).length, QUOTE)),
    op: "set_role",
    role: inDynamic ? null : "paratext",
  };
}

function groupOf(op: CorrectionOp): string {
  return op.id.split("+")[0] ?? op.id;
}

/** Number of user actions in the overlay (one per group). */
export function correctionCount(overlay: Overlay): number {
  return new Set(overlay.ops.map(groupOf)).size;
}

export function addCorrection(overlay: Overlay, ops: readonly CorrectionOp[]): Overlay {
  return { ...overlay, ops: [...overlay.ops, ...ops] };
}

/** "Desfazer": removes the last action, with every op of its group. */
export function undoLast(overlay: Overlay): Overlay {
  const last = overlay.ops.at(-1);
  if (!last) return overlay;
  const group = groupOf(last);
  return { ...overlay, ops: overlay.ops.filter((op) => groupOf(op) !== group) };
}

/**
 * The saved word of the dynamic reading after a correction. Joining, splitting and marking
 * keep the sequence of words, only their ids change, so the word at the same position of
 * the new text is the same word. The words are lined up with the paratext in, because
 * "Tirar do Dinâmico" takes words out of the reading (REV-T06): a saved word that left the
 * reading moves to the next word still read, or to the last one before it.
 */
export function remapWordId(before: Book, after: Book, wordId: string | null): string | null {
  if (wordId === null) return null;
  const all = { includeParatext: true };
  const position = buildReadingPlan(before, all).words.findIndex((word) => word.id === wordId);
  if (position < 0) return wordId;
  const read = new Set(buildReadingPlan(after).words.map((word) => word.id));
  const words = buildReadingPlan(after, all).words;
  const at = Math.min(position, words.length - 1);
  for (let i = at; i < words.length; i += 1) {
    const id = (words[i] as { id: string }).id;
    if (read.has(id)) return id;
  }
  for (let i = at - 1; i >= 0; i -= 1) {
    const id = (words[i] as { id: string }).id;
    if (read.has(id)) return id;
  }
  return null;
}

/** Letters and marks of a text, without whitespace: corrections never change them. */
function inked(text: string): number {
  return text.replace(/\s/gu, "").length;
}

/** Words sent to the viewer to find where a passage starts or ends inside its block. */
export const EDGE_WORDS = 8;

/** What "Ver original" shows for a corrected block (REV-X03). */
export interface SourcePassage {
  /** The extracted blocks behind the corrected one: their boxes on the PDF pages. */
  blocks: Block[];
  /**
   * The first words of the passage when it starts after the start of its first block (a
   * split): the viewer looks for them to leave out the lines before.
   */
  start?: string;
  /** The last words of the passage when it ends before the end of its last block. */
  end?: string;
}

/**
 * The extracted blocks behind block `index` of the corrected book, for "Ver original". The
 * corrections only move the seams between blocks and add spaces, so the text without
 * whitespace is the same in both books: the corrected block covers a range of it, and the
 * extracted blocks that share that range are its source. A joined and split again passage
 * maps back to its own extracted block, never to the one it was joined with.
 */
export function sourceBlocks(extracted: Book, corrected: Book, index: number): Block[] {
  return sourcePassage(extracted, corrected, index).blocks;
}

/**
 * `sourceBlocks` plus where the passage starts and ends inside them (REV-X03). A split
 * leaves both halves with the whole block's boxes, so without these edges "Ver original"
 * underlined the paragraph that the split took away too.
 */
export function sourcePassage(extracted: Book, corrected: Book, index: number): SourcePassage {
  const target = corrected.blocks[index];
  if (!target) return { blocks: [] };
  let start = 0;
  for (let i = 0; i < index; i += 1) start += inked(blockText(corrected.blocks[i] as Block));
  const end = start + inked(blockText(target));
  const found: Block[] = [];
  let first = -1;
  let last = -1;
  let at = 0;
  for (const block of extracted.blocks) {
    const size = inked(blockText(block));
    const from = at;
    at += size;
    if (from >= end) break;
    // A block without letters (a figure) counts only strictly inside the range.
    if (size > 0 ? at > start : from > start) {
      if (found.length === 0) first = from;
      found.push(block);
      last = at;
    }
  }
  if (found.length === 0) return { blocks: [target] };
  const words = splitWords(blockText(target));
  const text = blockText(target);
  const result: SourcePassage = { blocks: found };
  if (words.length > 0 && start > first) {
    const upTo = words[Math.min(EDGE_WORDS, words.length) - 1] as { end: number };
    result.start = text.slice((words[0] as { start: number }).start, upTo.end);
  }
  if (words.length > 0 && end < last) {
    const from = words[Math.max(0, words.length - EDGE_WORDS)] as { start: number };
    result.end = text.slice(from.start, (words.at(-1) as { end: number }).end);
  }
  return result;
}
