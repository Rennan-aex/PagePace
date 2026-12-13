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
 * the new plan is the same word.
 */
export function remapWordId(before: Book, after: Book, wordId: string | null): string | null {
  if (wordId === null) return null;
  const position = buildReadingPlan(before).words.findIndex((word) => word.id === wordId);
  if (position < 0) return wordId;
  const words = buildReadingPlan(after).words;
  return words[Math.min(position, words.length - 1)]?.id ?? null;
}
