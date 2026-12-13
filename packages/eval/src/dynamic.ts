// What the dynamic reader reads, measured against a golden (REV-T01, ADR-121).
//
// The dynamic mode of the app reads every block except the kinds it skips
// (`SKIPPED_BLOCK_KINDS` of `apps/reader/src/reading/passages.ts`, A-015)
// and the blocks the extractor or the user marked with a paratext `role`.
// The golden says, block by block, what the reader *should* meet: the book's
// text (read), notes and other skipped kinds (not read), and paratext marked
// `dynamic: false` (credits, copyright, licence, table of contents... — not
// read). A line the golden does not hold at all (running head, folio, page
// footer) is noise and should never be read.
//
// Three numbers come out of one labelling pass over the extracted blocks:
//   - paratext_recall: paratext blocks the dynamic reader skips / paratext blocks;
//   - paratext_false_positive: book blocks it skips / book blocks;
//   - dynamic_noise: read blocks that are paratext or noise / read blocks.
//
// The unit is the extracted block (what the reader actually meets). Each one
// takes the label of the golden block of the same page(s) that holds the most
// of its text (character trigrams, counted with repeats, after `normalizeText`, at least
// `DYNAMIC_HOLD` either way, so a block the extraction cut or merged still
// finds its golden block). No golden block holds it: noise.

import type { BlockKind, BlockRole } from "@pagepace/schema";
import { isOutOfDynamic } from "@pagepace/schema";
import { normalizeText } from "./metrics";

/**
 * Block kinds the dynamic reader skips. Mirror of `SKIPPED_BLOCK_KINDS` in
 * `apps/reader/src/reading/passages.ts` (A-015); a test keeps both equal.
 */
export const DYNAMIC_SKIPPED_KINDS: ReadonlySet<BlockKind> = new Set<BlockKind>([
  "footnote",
  "reference",
  "caption",
  "figure",
  "table",
  "equation",
  "code",
  "margin_ref",
]);

/**
 * Smallest share of trigrams that must be shared with a golden block for an
 * extracted block to take its label (either the extracted block inside the
 * golden one, or the golden one inside the extracted block).
 */
export const DYNAMIC_HOLD = 0.7;

/**
 * Does the dynamic reader read this block? Not when its kind is skipped, nor
 * when it carries a paratext `role` (schema 1.4.0, ADR-122).
 */
export function isReadInDynamic(block: { kind: BlockKind; role?: BlockRole }): boolean {
  return !DYNAMIC_SKIPPED_KINDS.has(block.kind) && !isOutOfDynamic(block);
}

export interface DynamicReferenceBlock {
  text: string;
  kind: BlockKind;
  /** 1-based pages, like the golden. */
  pageFrom: number;
  pageTo: number;
  /** `false` = paratext (golden `dynamic: false`). */
  dynamic: boolean;
}

export interface DynamicHypothesisBlock {
  text: string;
  kind: BlockKind;
  /** 1-based pages. */
  pageFrom: number;
  pageTo: number;
  /** Whether the dynamic reader reads this block. */
  read: boolean;
}

/** What the golden says an extracted block is. */
export type DynamicLabel = "book" | "skipped" | "paratext" | "noise";

export interface DynamicNoiseBlock {
  page: number;
  label: "paratext" | "noise";
  text: string;
}

export interface DynamicReadingResult {
  /** Extracted blocks per label (empty blocks are left out). */
  counts: Record<DynamicLabel, number>;
  paratextHidden: number;
  /** `paratextHidden / counts.paratext`; 1 when there is no paratext. */
  paratextRecall: number;
  bookHidden: number;
  /** `bookHidden / counts.book`; 0 when there is no book block. */
  falsePositive: number;
  read: number;
  /** Read blocks labelled paratext or noise. */
  readNoise: number;
  /** `readNoise / read`; 0 when nothing is read. */
  noise: number;
  /** The read blocks that should not be read, in reading order. */
  noiseBlocks: DynamicNoiseBlock[];
}

/** Every trigram of a text with how many times it occurs (a multiset). */
function trigramsOf(text: string): Map<string, number> {
  const trigrams = new Map<string, number>();
  for (let i = 0; i + 3 <= text.length; i++) {
    const trigram = text.slice(i, i + 3);
    trigrams.set(trigram, (trigrams.get(trigram) ?? 0) + 1);
  }
  return trigrams;
}

interface Prepared {
  text: string;
  trigrams: Map<string, number>;
  /** Number of trigrams, repeats included (`text.length - 2`). */
  size: number;
}

function prepare(text: string): Prepared {
  const normalized = normalizeText(text);
  return {
    text: normalized,
    trigrams: trigramsOf(normalized),
    size: Math.max(0, normalized.length - 2),
  };
}

/**
 * Trigrams the two texts share, or `-1` when they do not hold each other.
 * Texts under four characters (a folio, "1.") have no meaningful trigrams:
 * they hold only when equal.
 */
function sharedWhenHeld(a: Prepared, b: Prepared): number {
  if (a.text.length < 4 || b.text.length < 4) return a.text === b.text ? 1 : -1;
  let shared = 0;
  for (const [trigram, count] of a.trigrams)
    shared += Math.min(count, b.trigrams.get(trigram) ?? 0);
  const ofA = shared / a.size;
  const ofB = shared / b.size;
  return Math.max(ofA, ofB) >= DYNAMIC_HOLD ? shared : -1;
}

function labelOf(reference: DynamicReferenceBlock): DynamicLabel {
  if (!reference.dynamic) return "paratext";
  return DYNAMIC_SKIPPED_KINDS.has(reference.kind) ? "skipped" : "book";
}

/** Labels each extracted block and counts the three dynamic-reading metrics. */
export function dynamicReading(
  reference: readonly DynamicReferenceBlock[],
  hypothesis: readonly DynamicHypothesisBlock[],
): DynamicReadingResult {
  const golden = reference.map((block) => ({ block, prepared: prepare(block.text) }));
  const counts: Record<DynamicLabel, number> = { book: 0, skipped: 0, paratext: 0, noise: 0 };
  let paratextHidden = 0;
  let bookHidden = 0;
  let read = 0;
  let readNoise = 0;
  const noiseBlocks: DynamicNoiseBlock[] = [];

  for (const block of hypothesis) {
    const prepared = prepare(block.text);
    if (prepared.text === "") continue;
    let best: DynamicReferenceBlock | null = null;
    let bestShared = -1;
    for (const candidate of golden) {
      const target = candidate.block;
      if (target.pageTo < block.pageFrom || target.pageFrom > block.pageTo) continue;
      const shared = sharedWhenHeld(prepared, candidate.prepared);
      if (shared > bestShared) {
        best = target;
        bestShared = shared;
      }
    }
    const label: DynamicLabel = best === null || bestShared < 0 ? "noise" : labelOf(best);
    counts[label]++;
    if (label === "paratext" && !block.read) paratextHidden++;
    if (label === "book" && !block.read) bookHidden++;
    if (block.read) {
      read++;
      if (label === "paratext" || label === "noise") {
        readNoise++;
        noiseBlocks.push({ page: block.pageFrom, label, text: prepared.text });
      }
    }
  }

  return {
    counts,
    paratextHidden,
    paratextRecall: counts.paratext === 0 ? 1 : paratextHidden / counts.paratext,
    bookHidden,
    falsePositive: counts.book === 0 ? 0 : bookHidden / counts.book,
    read,
    readNoise,
    noise: read === 0 ? 0 : readNoise / read,
    noiseBlocks,
  };
}
