import type { RawDocument, RawPage, RawTextItem } from "@pagepace/schema";

/**
 * Items → visual lines (E2-T02).
 *
 * An item joins the closest line above it when one of two signals holds: its
 * baseline (`y + height` — the ingestion keeps the box anchored on the PDF
 * baseline) is within `LINE_BASELINE_TOLERANCE_FACTOR` of its own font size,
 * or the two boxes overlap by `LINE_OVERLAP_MIN_FACTOR` of the item's height
 * (raised/lowered items: superscripts, subscripts, mixed sizes on a line).
 *
 * pdf.js also emits zero-height items for spaces and line ends; they join a
 * line whose box fits them vertically but never open one, so a marker can not
 * create a phantom line. Lines come out top to bottom, items left to right.
 *
 * Known limits: grouping the whole page still joins same-baseline items
 * across a column gutter — the column-aware paragraph layer (E6-T02) calls
 * `groupItemLines` per column instead — and the tolerance never sees the page
 * statistics, only the item itself, which keeps the function pure and per call.
 */

/** Baseline distance (as a fraction of the item's font size) that still joins a line. */
export const LINE_BASELINE_TOLERANCE_FACTOR = 0.5;
/** Vertical overlap (as a fraction of the item's height) that still joins a line. */
export const LINE_OVERLAP_MIN_FACTOR = 0.5;
/**
 * Horizontal gap (in font sizes of the larger neighbour) past which two items
 * of different sizes on one baseline are two lines (REV-T09): the SciELO
 * masthead sets the section label `Article` at 10 pt in the left rail and
 * the 16,5 pt title 205 pt to its right (12 sizes), on the same baseline.
 * Measured on the corpus: 3 sizes also cut formulas and superscripts glued
 * across a column gutter, so the factor stays high and both sides must be
 * words ({@link LINE_SPLIT_MIN_LETTERS}).
 */
export const LINE_SPLIT_GAP_FACTOR = 8;
/** Size ratio (larger over smaller) that makes two neighbours different type. */
export const LINE_SPLIT_SIZE_RATIO = 1.2;
/** Letters each side of a size-jump cut needs: a word, never a superscript or a math symbol. */
export const LINE_SPLIT_MIN_LETTERS = 4;

const letterCount = (item: RawTextItem): number => item.text.match(/\p{L}/gu)?.length ?? 0;

export interface TextLine {
  /** Items of the line ordered left to right (spaces and markers included). */
  items: RawTextItem[];
  /** Top edge of the line's text, in points. */
  top: number;
  /** Baseline of the line (`y + height` of its items), in points. */
  bottom: number;
  /** Left edge of the items that carry text, in points. */
  x: number;
  /** Width of the items that carry text (`right - left`), in points. */
  width: number;
  /** Largest font size of the items that carry text, in points. */
  fontSize: number;
  /** The line belongs to a side region (E6-T03): out of the main flow, kept by `splitSideRegions`. */
  side?: true;
  /**
   * Band of the page the line belongs to when it has columns (E6-T04):
   * `0` is the full-width spanning strip, `1..n` the detected columns left to
   * right. Absent on a single-column page and on side-region lines — the
   * measure of the band is what the E4/E5 gates judge the line against.
   */
  band?: number;
}

interface MutableLine extends LineBox {
  items: RawTextItem[];
}

const hasContent = (item: RawTextItem): boolean => item.text.trim() !== "";
const baselineOf = (item: RawTextItem): number => item.y + item.height;

/**
 * Vertical box a line accumulates as items join it: the anchor baseline the
 * candidates compare to, plus the outermost top and bottom so far.
 */
export interface LineBox {
  /** Baseline of the first (topmost) item — the reference new items compare to. */
  anchor: number;
  top: number;
  bottom: number;
}

/**
 * Whether `item` belongs to the line box: the baseline test `groupLines` joins
 * by, plus the overlap fallback for raised/lowered items (superscripts). This
 * is one rule for both callers — `groupLines` builds lines with it and
 * `itemsText` asks it before a pdf.js line-end marker may break the text, so
 * a marker can never break where the line grouping itself would not.
 */
export function joinsLineBox(item: RawTextItem, box: LineBox): boolean {
  const tolerance = LINE_BASELINE_TOLERANCE_FACTOR * item.fontSize;
  if (Math.abs(baselineOf(item) - box.anchor) <= tolerance) return true;
  const overlap = Math.min(baselineOf(item), box.bottom) - Math.max(item.y, box.top);
  return overlap >= LINE_OVERLAP_MIN_FACTOR * item.height;
}

function joinsLine(item: RawTextItem, line: LineBox): boolean {
  return joinsLineBox(item, line);
}

function startLine(item: RawTextItem): MutableLine {
  return {
    anchor: baselineOf(item),
    top: item.y,
    bottom: baselineOf(item),
    items: [item],
  };
}

function growLine(line: MutableLine, item: RawTextItem): void {
  line.items.push(item);
  line.top = Math.min(line.top, item.y);
  line.bottom = Math.max(line.bottom, baselineOf(item));
}

/** Content first on ties, then font size and text: order never depends on input order. */
function compareItems(a: RawTextItem, b: RawTextItem): number {
  const rankA = hasContent(a) ? 0 : 1;
  const rankB = hasContent(b) ? 0 : 1;
  if (a.x !== b.x) return a.x - b.x;
  if (rankA !== rankB) return rankA - rankB;
  if (a.fontSize !== b.fontSize) return a.fontSize - b.fontSize;
  return a.text < b.text ? -1 : a.text > b.text ? 1 : 0;
}

function toTextLine(line: MutableLine): TextLine {
  const items = [...line.items].sort(compareItems);
  const content = items.filter(hasContent);
  const left = Math.min(...content.map((entry) => entry.x));
  const right = Math.max(...content.map((entry) => entry.x + entry.width));
  return {
    items,
    top: line.top,
    bottom: line.bottom,
    x: left,
    width: right - left,
    fontSize: Math.max(...content.map((entry) => entry.fontSize)),
  };
}

/**
 * Cuts a grouped line where two neighbouring items set in different sizes
 * stand far apart (REV-T09): a label in the margin and a title on the same
 * baseline are two lines. Items without content follow the piece whose
 * horizontal span holds them (or the nearest one on the left).
 */
function splitAtSizeJumps(line: MutableLine): MutableLine[] {
  const content = line.items.filter(hasContent).sort((a, b) => a.x - b.x);
  const cuts: number[] = [];
  for (let index = 1; index < content.length; index++) {
    const left = content[index - 1] as RawTextItem;
    const right = content[index] as RawTextItem;
    const larger = Math.max(left.fontSize, right.fontSize);
    const smaller = Math.min(left.fontSize, right.fontSize);
    if (smaller <= 0) continue;
    const gap = right.x - (left.x + left.width);
    if (
      gap > LINE_SPLIT_GAP_FACTOR * larger &&
      larger / smaller >= LINE_SPLIT_SIZE_RATIO &&
      letterCount(left) >= LINE_SPLIT_MIN_LETTERS &&
      letterCount(right) >= LINE_SPLIT_MIN_LETTERS
    ) {
      cuts.push(right.x);
    }
  }
  if (cuts.length === 0) return [line];
  const pieces: MutableLine[] = [];
  const pieceOf = (item: RawTextItem): number => {
    let piece = 0;
    for (const cut of cuts) if (item.x >= cut) piece += 1;
    return piece;
  };
  for (const item of [...line.items].sort((a, b) => a.x - b.x)) {
    const index = pieceOf(item);
    const piece = pieces[index];
    if (piece === undefined) {
      pieces[index] = startLine(item);
    } else {
      growLine(piece, item);
    }
  }
  return pieces.filter(
    (piece): piece is MutableLine => piece !== undefined && piece.items.some(hasContent),
  );
}

/**
 * Groups text items into visual lines, top to bottom. The column-aware
 * paragraph layer (E6-T02) calls it with the items of one column only, so the
 * same grouping rule serves a whole page and a single column.
 */
export function groupItemLines(items: readonly RawTextItem[]): TextLine[] {
  const ordered = [...items]
    .filter(hasContent)
    .sort((a, b) => baselineOf(a) - baselineOf(b) || a.x - b.x);
  const lines: MutableLine[] = [];
  for (const item of ordered) {
    let target: MutableLine | undefined;
    for (let index = lines.length - 1; index >= 0; index--) {
      const line = lines[index] as MutableLine;
      if (joinsLine(item, line)) {
        target = line;
        break;
      }
    }
    if (target === undefined) lines.push(startLine(item));
    else growLine(target, item);
  }

  // Spaces and pdf.js line-end markers (no content) ride along with the line
  // they sit in; without content they can not open a line of their own.
  for (const item of items) {
    if (hasContent(item)) continue;
    const baseline = baselineOf(item);
    const inside = lines.find((line) => baseline >= line.top && baseline <= line.bottom);
    if (inside !== undefined) {
      inside.items.push(item);
      continue;
    }
    const tolerance = LINE_BASELINE_TOLERANCE_FACTOR * item.fontSize;
    let nearest: MutableLine | undefined;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const line of lines) {
      const distance = Math.abs(baseline - line.anchor);
      if (distance <= tolerance && distance < nearestDistance) {
        nearest = line;
        nearestDistance = distance;
      }
    }
    if (nearest !== undefined) nearest.items.push(item);
  }

  return lines
    .flatMap(splitAtSizeJumps)
    .map(toTextLine)
    .sort((a, b) => a.top - b.top || a.bottom - b.bottom || a.x - b.x);
}

/** Groups the text items of one page into visual lines, top to bottom. */
export function groupLines(page: RawPage): TextLine[] {
  return groupItemLines(page.items);
}

/** Groups every page of a document, in page order. */
export function documentLines(document: RawDocument): TextLine[][] {
  return document.pages.map(groupLines);
}
