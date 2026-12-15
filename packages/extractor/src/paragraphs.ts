import type { RawDocument, RawPage, RawTextItem } from "@pagepace/schema";
import { detectColumns, type PageColumns } from "./columns";
import { paragraphHyphenText } from "./hyphen";
import { groupItemLines, type TextLine } from "./lines";
import { stripRepeatedRegions } from "./repeated";
import { splitSideRegions } from "./sidebars";
import { lineText } from "./spaces";
import { documentStats } from "./stats";

/**
 * Lines → paragraphs (E2-T04).
 *
 * Repeated regions (E3-T02) leave the flow first: `documentParagraphs` strips
 * the running heads, feet and page numbers before grouping, so a header never
 * becomes a paragraph of its own. The signals below therefore only see body
 * lines.
 *
 * A paragraph is a run of consecutive lines; a new one starts when one of
 * three signals fires, in this order:
 *
 * 1. **First-line indent** — the next line starts more than
 *    `PARAGRAPH_INDENT_FACTOR` em to the right of the previous one (the
 *    continuation lines of a paragraph come back to the margin, so only the
 *    first line of the next paragraph moves right).
 * 2. **Extra vertical space** — the baseline-to-baseline distance exceeds
 *    `PARAGRAPH_EXTRA_SPACE_FACTOR` times the typical line spacing of the
 *    document. Both sides are line-to-line distances and agree for the body
 *    font the median is taken from; a bigger heading only widens the gap, so
 *    headings are caught here.
 * 3. **Short last line** — only where the page is justified
 *    (`PARAGRAPH_JUSTIFIED_MIN_SHARE` of the lines end at the measure): a
 *    justified page ends a paragraph with a line that stops short of the
 *    measure, and the next line starts flush left and runs to the measure
 *    again. In ragged text every line may end anywhere, so the signal says
 *    nothing and is not used.
 *
 * Signals are ORed; each one alone is enough. Measurements behind the
 * numbers (indent of 1,2–3 em and paragraph gaps of 25pt against a 15pt
 * leading in the corpus) live in ADR-041.
 *
 * Lists and dialogue (REV-T07, ADR-126) refine the signals:
 *
 * - a line that opens with a **bullet glyph** (`BULLET_LINE`) always starts a
 *   paragraph — two items set one leading apart are two items, not one
 *   block with two bullets;
 * - on a justified page, a line that opens with a **dash and a space**
 *   (`DASH_LINE`) after a short line starts a paragraph — the next speech
 *   of a dialogue, or the next hyphen item — when that line runs to the
 *   measure or ends a sentence. A dash after a full line is the speech tag
 *   of the sentence that wraps there, and a short dash line with no stop is
 *   the attribution of an epigraph; both stay;
 * - a line at the **paragraph indent** right under a line at the same
 *   indent that ends a sentence starts a paragraph, justified page or not
 *   (REV-X01): a short speech followed by short indented paragraphs. The
 *   lines of an inset quote rarely end a sentence at each line, so they stay
 *   together; a one-word line ("Aims.") is a run-in label, not a sentence;
 *   only the first line of a paragraph counts (the hanging lines of a
 *   reference sit at the indent too);
 * - the **hanging line** of an item — the paragraph's first line opens with
 *   a list marker and the next line sits to its right, without a marker of
 *   its own — continues the item instead of firing signal 1.
 *
 * Columns (E6-T02 + E6-T04): a page whose items project onto more than one
 * column (`detectColumns`, E6-T01) is read column by column — items split by
 * the detected columns, lines grouped inside each column (same-baseline items
 * of different columns never share a line) and the flow read spanning band
 * first, then each column left to right, and a full-width block that starts
 * below the columns (the footnote of a two-column page) last. Every line of
 * a column page carries its `band` (`0` = spanning strip, `1..n` = columns)
 * so `buildBook` measures each band on its own — a body paragraph of the
 * second column is flush left **of its column**, not indented against the
 * page (E6-T04). A single-column page keeps the trivial top-to-bottom order
 * of E2 and the whole-page measure of E2/E4/E5.
 *
 * Side regions (E6-T03): a band of prose beside the body — a sidebar box in
 * the outer margin — is claimed by `splitSideRegions` before the lines are
 * built, so its items never glue to the body lines sharing the baseline.
 * The main flow is read first and the side paragraphs last; their lines
 * carry `side: true` and `buildBook` marks the blocks with
 * `flags: ["sidebar"]`.
 *
 * Seams (REV-T11): a PDF page that carries two book pages (the n1-pt-curinga
 * text layer) prints the folio of the first one in the middle of the flow.
 * The repeated pass removes it and reports its baseline as a seam; across a
 * seam the blank lines and the short last line of the book page say nothing,
 * and the page-join signals decide instead — the paragraph goes on when the
 * line above stops mid-sentence and the line below starts flush, in the same
 * size, without a bullet or a speech dash.
 *
 * Known limits: paragraphs never cross a page (the layout decides where the
 * text resumes) and never cross a **column break** either (a paragraph split
 * by the gutter stays two blocks — joining them needs the E3-T04 signals
 * inside one page), a full-width block that crosses the columns' height
 * (a mid-page figure) still reads before them, a band with a column's share
 * of the items is left to the column detector even when narrow, and a
 * heading with no space above it on a justified page is only caught by
 * signal 2.
 */

/** First-line indent (as a fraction of the next line's font size) that starts a paragraph. */
export const PARAGRAPH_INDENT_FACTOR = 0.5;
/** Deepest first-line indent (in em of the line) read as a paragraph indent, not an inset (REV-X01). */
export const PARAGRAPH_INDENT_MAX_FACTOR = 4;
/** Share of the text width a line must fill to count as a prose line of the margin (REV-X01). */
export const PROSE_LINE_SHARE = 0.6;
/** Extra space (as a fraction of the typical line spacing) that starts a paragraph. */
export const PARAGRAPH_EXTRA_SPACE_FACTOR = 1.5;
/** Share of lines ending at the measure that makes a page count as justified. */
export const PARAGRAPH_JUSTIFIED_MIN_SHARE = 0.5;
/** Distance from the measure (as a fraction of the text width) below which a line is short. */
export const PARAGRAPH_MEASURE_TOLERANCE = 0.02;
/** A line that opens with a bullet glyph: always the start of a new item (REV-T07). */
export const BULLET_LINE = /^[•‣◦▪]\s/;
/** A line that opens with a dash and a space: a speech or a hyphen item (REV-T07). */
export const DASH_LINE = /^[-–—]\s/;
/** A sentence stop at the end of a line, before any closing quote or bracket. */
const SENTENCE_END = /[.!?…]["'”’»)\]]*$/u;
/** A sentence stop or a colon (the "disse:" before a speech) at the end of a line (REV-X01). */
const CLAUSE_END = /[.!?…:]["'”’»)\]]*$/u;
/** Largest relative size difference of the two lines around a seam that still continue. */
export const SEAM_FONT_TOLERANCE = 0.05;
/** Same shapes as `LIST_MARKER` in `lists.ts`: the first line of an item whose wrapped lines hang. */
const ITEM_OPENING = /^(?:[-–—•‣◦▪*·]|\(?\w{1,2}\)|\d{1,3}[.)])\s+/;

interface PageMeasure {
  /** Left edge of the leftmost line of the page. */
  left: number;
  /** Right edge of the rightmost line of the page. */
  right: number;
  /** Width of the text area (`right - left`). */
  width: number;
  /** Whether most lines run to the measure (justified text). */
  justified: boolean;
  /**
   * Left edge of the long prose lines (at least `PROSE_LINE_SHARE` of the
   * width): the margin a paragraph indent is measured from, which a number
   * printed in the margin does not pull left (REV-X01).
   */
  proseLeft: number;
  /**
   * First-line indents the page shows (REV-X01): left edge and font size of
   * each line at an indent that wraps mid-sentence onto a line back at
   * `proseLeft` — the first line of a paragraph, not the last line of a
   * hanging entry (which ends its entry and is followed by the next marker).
   */
  indents: { x: number; size: number }[];
}

function measureOf(lines: readonly TextLine[]): PageMeasure {
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  for (const line of lines) {
    left = Math.min(left, line.x);
    right = Math.max(right, line.x + line.width);
  }
  const width = right - left;
  if (lines.length === 0 || !(width > 0)) {
    return { left, right, width: 0, justified: false, proseLeft: left, indents: [] };
  }
  const tolerance = PARAGRAPH_MEASURE_TOLERANCE * width;
  let atMeasure = 0;
  let proseLeft = Number.POSITIVE_INFINITY;
  for (const line of lines) {
    if (line.x + line.width >= right - tolerance) atMeasure++;
    if (line.width >= PROSE_LINE_SHARE * width) proseLeft = Math.min(proseLeft, line.x);
  }
  const margin = Number.isFinite(proseLeft) ? proseLeft : left;
  const indents: { x: number; size: number }[] = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    const line = lines[i] as TextLine;
    const next = lines[i + 1] as TextLine;
    const em = next.fontSize;
    const indent = line.x - margin;
    const wraps = next.bottom > line.bottom && next.bottom - line.bottom <= 2 * em;
    if (
      wraps &&
      Math.abs(next.fontSize - line.fontSize) <= SEAM_FONT_TOLERANCE * line.fontSize &&
      indent > PARAGRAPH_INDENT_FACTOR * em &&
      indent <= PARAGRAPH_INDENT_MAX_FACTOR * em &&
      Math.abs(next.x - margin) <= PARAGRAPH_INDENT_FACTOR * em &&
      !CLAUSE_END.test(lineText(line.items).trim())
    ) {
      indents.push({ x: line.x, size: line.fontSize });
    }
  }
  return {
    left,
    right,
    width,
    justified: atMeasure / lines.length >= PARAGRAPH_JUSTIFIED_MIN_SHARE,
    proseLeft: margin,
    indents,
  };
}

/**
 * Where the text of an item starts, right after its marker: the left edge of
 * the first item past the marker glyph, or — when marker and text share one
 * item — the marker's share of that item's width. `null` when the line does
 * not open with a marker.
 */
function itemTextStart(first: TextLine): number | null {
  const marker = ITEM_OPENING.exec(lineText(first.items))?.[0];
  if (marker === undefined) return null;
  let skipped = 0;
  for (const entry of first.items) {
    const trimmed = entry.text.replace(/^\s+/, "");
    if (trimmed.length === 0) continue;
    if (skipped >= marker.trim().length) return entry.x;
    const remaining = marker.trim().length - skipped;
    if (trimmed.length > remaining) {
      const share =
        (entry.text.length - trimmed.length + marker.length - skipped) / entry.text.length;
      return entry.x + entry.width * Math.min(1, share);
    }
    skipped += trimmed.length;
  }
  return null;
}

/**
 * Whether `next` is a wrapped line hanging under the item `first` opens
 * (REV-T07): it has no marker of its own and sits where the item's text
 * starts, within half an em — the recuo of a hanging list, not the deeper
 * first-line indent of the next paragraph.
 */
function hangsUnder(first: TextLine, next: TextLine, nextText: string): boolean {
  if (ITEM_OPENING.test(nextText)) return false;
  const textStart = itemTextStart(first);
  if (textStart === null || !(next.x > first.x)) return false;
  return Math.abs(next.x - textStart) <= PARAGRAPH_INDENT_FACTOR * next.fontSize;
}

/**
 * Whether `line` sits at a first-line indent the page itself shows: a line
 * there wraps back to the margin somewhere on the page. A block inset on
 * every line (a list of entries, a quote) shows no such indent.
 */
function atParagraphIndent(line: TextLine, measure: PageMeasure): boolean {
  const tolerance = PARAGRAPH_INDENT_FACTOR * line.fontSize;
  return measure.indents.some(
    ({ x, size }) =>
      Math.abs(line.x - x) <= tolerance &&
      Math.abs(line.fontSize - size) <= SEAM_FONT_TOLERANCE * size,
  );
}

/**
 * Whether `next` opens a paragraph at the same indent as `previous`, the
 * first line of its paragraph, which ends a sentence, or a colon before a
 * speech (REV-X01). The wrapped
 * lines of a paragraph come back to the margin, so a second line at the
 * first-line indent is the next paragraph: a short speech and the short narration after it (Sofia, p. 10
 * and 13), where signal 1 never fires and a page full of dialogue is not
 * justified. The lines of an inset quote rarely end a sentence at each line,
 * so they stay together; a one-word line ("Aims.") is a run-in label, not a
 * sentence. The caller only asks after the first line of a paragraph: under
 * a flush first line, indented lines are the hanging lines of an entry.
 */
function followsAtParagraphIndent(
  previous: TextLine,
  next: TextLine,
  measure: PageMeasure,
): boolean {
  const previousText = lineText(previous.items).trim();
  // A colon counts only before a speech ("Jorunn disse:" / "— Vamos…"): in a
  // reference list it is the middle of a title.
  const ends =
    SENTENCE_END.test(previousText) ||
    (CLAUSE_END.test(previousText) && DASH_LINE.test(lineText(next.items)));
  if (!ends || !/\s/u.test(previousText)) return false;
  return (
    atParagraphIndent(previous, measure) &&
    atParagraphIndent(next, measure) &&
    Math.abs(next.x - previous.x) <= PARAGRAPH_INDENT_FACTOR * next.fontSize
  );
}

function startsParagraph(
  first: TextLine,
  previous: TextLine,
  next: TextLine,
  measure: PageMeasure,
  typicalLeading: number,
): boolean {
  const nextText = lineText(next.items);
  if (BULLET_LINE.test(nextText)) return true;
  if (
    next.x - previous.x > PARAGRAPH_INDENT_FACTOR * next.fontSize &&
    !hangsUnder(first, next, nextText)
  ) {
    return true;
  }
  if (next.bottom - previous.bottom > PARAGRAPH_EXTRA_SPACE_FACTOR * typicalLeading) return true;
  if (previous === first && followsAtParagraphIndent(previous, next, measure)) return true;
  if (!measure.justified) return false;
  const tolerance = PARAGRAPH_MEASURE_TOLERANCE * measure.width;
  const previousIsShort = previous.x + previous.width < measure.right - tolerance;
  if (previousIsShort && DASH_LINE.test(nextText)) {
    // A speech either wraps (runs to the measure) or ends its sentence; a
    // short dash line that does neither is the attribution under an
    // epigraph or a quote ("— An Author") and stays with it.
    const nextRunsToMeasure = next.x + next.width >= measure.right - tolerance;
    if (nextRunsToMeasure || SENTENCE_END.test(nextText.trimEnd())) return true;
  }
  const nextIsFlush = next.x <= measure.left + PARAGRAPH_INDENT_FACTOR * next.fontSize;
  const nextIsFull = next.x + next.width >= measure.right - tolerance;
  return previousIsShort && nextIsFlush && nextIsFull;
}

/**
 * Whether two lines share a horizontal stretch of the page. Lines closer than
 * half a font size count too: a call mark set right after the text
 * (Rebus p26, the `4` after "what it is.") touches its line, it does not
 * stand beside it.
 */
function overlapsHorizontally(a: TextLine, b: TextLine): boolean {
  const tolerance = PARAGRAPH_INDENT_FACTOR * Math.min(a.fontSize, b.fontSize);
  return a.x <= b.x + b.width + tolerance && b.x <= a.x + a.width + tolerance;
}

/** Whether a seam (a removed mid-page folio, REV-T11) lies between two lines. */
function crossesSeam(previous: TextLine, next: TextLine, seams: readonly number[]): boolean {
  return seams.some((seam) => seam > previous.bottom && seam < next.bottom);
}

/**
 * The page-join signals at a seam (REV-T11): the paragraph above the folio
 * goes on below it when its last line stops mid-sentence, the next line
 * starts flush in the same size and does not open a bullet or a speech. The
 * blank lines around the folio and the short last line of the book page
 * above it say nothing about the paragraph.
 */
function continuesAcrossSeam(previous: TextLine, next: TextLine, measure: PageMeasure): boolean {
  const nextText = lineText(next.items);
  if (SENTENCE_END.test(lineText(previous.items).trimEnd())) return false;
  if (BULLET_LINE.test(nextText) || DASH_LINE.test(nextText)) return false;
  const largest = Math.max(previous.fontSize, next.fontSize);
  if (Math.abs(previous.fontSize - next.fontSize) > SEAM_FONT_TOLERANCE * largest) return false;
  return next.x <= measure.left + PARAGRAPH_INDENT_FACTOR * next.fontSize;
}

/**
 * Groups the lines of one page into paragraphs, top to bottom. `seams` are
 * the baselines of the folios `stripRepeatedRegions` took out of the middle
 * of the page (REV-T11): across one, the page-join signals decide instead of
 * the gap and the short line.
 */
export function groupParagraphs(
  lines: readonly TextLine[],
  typicalLeading: number,
  seams: readonly number[] = [],
): TextLine[][] {
  const ordered = [...lines].sort((a, b) => a.top - b.top || a.bottom - b.bottom || a.x - b.x);
  const measure = measureOf(ordered);
  const paragraphs: TextLine[][] = [];
  let current: TextLine[] = [];
  for (const line of ordered) {
    const first = current[0];
    const previous = current[current.length - 1];
    // REV-T09: two blocks side by side on one band (the SciELO masthead: the
    // `Article` label and its doi in the left rail, the title on the right)
    // interleave by height. A line that shares no stretch of the page with
    // the line above it continues the block before, when it sits right
    // under that block's last line.
    if (previous !== undefined && !overlapsHorizontally(previous, line)) {
      const before = paragraphs[paragraphs.length - 1];
      const beforeFirst = before?.[0];
      const beforeLast = before?.[before.length - 1];
      if (
        before !== undefined &&
        beforeFirst !== undefined &&
        beforeLast !== undefined &&
        overlapsHorizontally(beforeLast, line) &&
        !startsParagraph(beforeFirst, beforeLast, line, measure, typicalLeading)
      ) {
        before.push(line);
        continue;
      }
    }
    const breaks =
      first !== undefined &&
      previous !== undefined &&
      (crossesSeam(previous, line, seams)
        ? !continuesAcrossSeam(previous, line, measure)
        : startsParagraph(first, previous, line, measure, typicalLeading));
    if (breaks) {
      paragraphs.push(current);
      current = [];
    }
    current.push(line);
  }
  if (current.length > 0) paragraphs.push(current);
  return paragraphs;
}

/**
 * The paragraphs of one group of items, column-aware (E6-T02 + E6-T04):
 * spanning items first, then each detected column left to right, and a
 * full-width block that sits entirely **below** the columns (a footnote at
 * the page foot) last — the cut a true XY-cut would make. One detected
 * column is the trivial single-column flow of E2. Every line carries the
 * `band` it came from (`0` = spanning strip, `1..n` = columns) so
 * `buildBook` can measure each band on its own (E6-T04).
 */
function columnFlowParagraphs(
  items: readonly RawTextItem[],
  columns: PageColumns,
  lineHeight: number,
  seams: readonly number[],
): TextLine[][] {
  // Spanning items (the title/abstract that crosses the gutter) form their
  // own band; every other item goes to the column that holds its centre. A
  // non-spanning item always finds a column: the detector only keeps a
  // gutter the spanning flags already cover.
  const spanning: RawTextItem[] = [];
  const perColumn: RawTextItem[][] = columns.columns.map(() => []);
  items.forEach((entry, index) => {
    if (columns.spanningItems[index] === true) {
      spanning.push(entry);
      return;
    }
    const center = entry.x + entry.width / 2;
    const slot = columns.columns.findIndex(
      (column) => center >= column.x && center < column.x + column.width,
    );
    perColumn[slot === -1 ? 0 : slot]?.push(entry);
  });
  const columnBands = perColumn.map((group, slot) =>
    groupItemLines(group).map((line) => ({ ...line, band: slot + 1 })),
  );
  const columnLines = columnBands.flat();
  // A spanning line that starts below the lowest column baseline (the
  // footnote of a two-column page, y growing downward) reads after the
  // columns; every other spanning line — the title above, a figure crossing
  // the columns' height — keeps reading first (E6-T02).
  const columnBottom = Math.max(
    -Number.POSITIVE_INFINITY,
    ...columnLines.map((line) => line.bottom),
  );
  const head: TextLine[] = [];
  const foot: TextLine[] = [];
  for (const line of groupItemLines(spanning)) {
    if (columnLines.length > 0 && line.top >= columnBottom) foot.push(line);
    else head.push(line);
  }
  const ordered = groupParagraphs(
    head.map((line) => ({ ...line, band: 0 })),
    lineHeight,
    seams,
  );
  for (const band of columnBands) {
    ordered.push(...groupParagraphs(band, lineHeight, seams));
  }
  ordered.push(
    ...groupParagraphs(
      foot.map((line) => ({ ...line, band: 0 })),
      lineHeight,
      seams,
    ),
  );
  return ordered;
}

/**
 * The paragraphs of one page in reading order (E6-T02 + E6-T03): the side
 * regions are claimed first (`splitSideRegions` — same-baseline items of
 * different bands must never share a line), then the remaining items split
 * by the detected columns (`detectColumns`), lines grouped inside each
 * column, and the flow read spanning band first, then each column left to
 * right. A page with neither side regions nor columns keeps the trivial
 * order of E2. Side paragraphs come after the main flow, with `side: true`
 * on every line.
 */
export function groupPageParagraphs(
  page: RawPage,
  options: { bodyFontSize: number; lineHeight: number; seams?: readonly number[] },
): TextLine[][] {
  const seams = options.seams ?? [];
  const split = splitSideRegions(page.items, options);
  const columns = detectColumns(split.main, {
    bodyFontSize: options.bodyFontSize,
    nonText: page.nonText ?? [],
  });
  const ordered =
    columns.count > 1
      ? columnFlowParagraphs(split.main, columns, options.lineHeight, seams)
      : groupParagraphs(groupItemLines(split.main), options.lineHeight, seams);
  for (const region of split.regions) {
    const lines: TextLine[] = groupItemLines(region.items).map((line) => ({ ...line, side: true }));
    ordered.push(...groupParagraphs(lines, options.lineHeight));
  }
  return ordered;
}

/**
 * Groups every page of a **clean** document (no repeated regions), in page
 * order and, inside a page, in reading order (column-aware — E6-T02). The
 * typical line spacing and the body size come from the document statistics
 * (the median of the whole book), so a page whose own gaps are unusual still
 * breaks at the book's rhythm. `documentParagraphs` and `buildBook` reach
 * this through `stripRepeatedRegions`; never call it with a raw document.
 */
export function groupDocumentParagraphs(
  document: RawDocument,
  seams: readonly (readonly number[])[] = [],
): TextLine[][][] {
  const hasText = document.pages.some((page) => page.items.length > 0);
  if (!hasText) return document.pages.map(() => []);
  const stats = documentStats(document);
  return document.pages.map((page, index) =>
    groupPageParagraphs(page, {
      bodyFontSize: stats.bodyFontSize,
      lineHeight: stats.lineHeight,
      seams: seams[index] ?? [],
    }),
  );
}

/**
 * Groups every page of a raw document, in page order: repeated regions are
 * stripped once here, and the remaining lines become paragraphs (a paragraph
 * never crosses a page).
 */
export function documentParagraphs(document: RawDocument): TextLine[][][] {
  const stripped = stripRepeatedRegions(document);
  return groupDocumentParagraphs(stripped.document, stripped.seams);
}

/**
 * Text of a paragraph as the reader gets it: each line through the space
 * rule, then the hyphenation join of E3-T03 (a line ending in `-` glues to
 * the next one, dropping or keeping the hyphen per `hyphenJoinDecision`).
 * Callers that need the sites or the doubt flag use `paragraphHyphenText`
 * directly (one implementation behind both).
 */
export function paragraphText(paragraph: readonly TextLine[]): string {
  return paragraphHyphenText(paragraph).text;
}
