import type { TextLine } from "./lines";
import { PARAGRAPH_INDENT_FACTOR } from "./paragraphs";
import { lineText } from "./spaces";

/**
 * Cross-page paragraph join (E3-T04 — REQ-EXT-18).
 *
 * A paragraph that runs out of room at the foot of a page and resumes at the
 * head of the next one becomes a single block for the reader, with
 * `origin.pageFrom` and `origin.pageTo` pointing at both pages. The layout
 * gives two signals at the page boundary:
 *
 * 1. **No sentence stop** — the last line of the page does not end with
 *    `.`, `!`, `?` or `…` (trailing closing quotes/brackets are ignored
 *    before the test). A paragraph that ends mid-sentence almost always
 *    continues on the next page.
 * 2. **No first-line indent** — the first line of the next page starts at
 *    the page's left margin, not indented to the right (the same signal the
 *    paragraph layer uses inside a page, E2-T04). An indented first line
 *    means a new paragraph began there.
 *
 * A third guard keeps headings out of the join: a line whose font size
 * exceeds `PAGE_JOIN_TITLE_FONT_FACTOR` times the document body size is a
 * heading, and a heading never continues the previous page's paragraph.
 *
 * A word the typesetter broke with a hyphen at the page foot (`pala-` at
 * the end of page N, `vra` at the start of page N+1) joins automatically:
 * once the lines of both pages are in the same paragraph,
 * `paragraphHyphenText`/`joinHyphenatedLines` (E3-T03) see the site and
 * glue the word back.
 *
 * REV-T03: the indent signal measures against the **body margin** — the most
 * common left edge of the page's lines (`PAGE_JOIN_MARGIN_MIN_LINES` share
 * it), or of the book's lines when the page is too short to tell — never the
 * single leftmost line of the book, which a hanging list number ("10." in
 * the margin) pulls out and makes every flush page head look indented. The
 * two boundary lines must share their font size (`PAGE_JOIN_FONT_TOLERANCE`),
 * and a page whose text stops well above the usual text bottom (the last
 * page of a chapter, `PAGE_JOIN_SHORT_PAGE_FACTOR`) ends its paragraph.
 * And the notes at a page foot (every line smaller than
 * `PAGE_JOIN_NOTE_FONT_FACTOR` times the body) do not stand between the two
 * halves: the boundary is judged on the last body paragraph above them, and
 * the notes follow the joined paragraph in the flow (a page head in note
 * type still continues the note above it).
 *
 * REV-T11: a quote that runs across the page break keeps its recuo on the
 * next page, so the head's indent alone does not end it. When every line of
 * the paragraph's foot sits inset from its page margin, the head sits at the
 * same inset (`PAGE_JOIN_QUOTE_INSET_TOLERANCE`) and the foot reads as a
 * quote (two or more inset lines, or one set smaller than the body,
 * `PAGE_JOIN_QUOTE_FONT_FACTOR`), the head continues the quote (Rebus
 * p25–26).
 *
 * Known limits: one boundary is judged at a time (a paragraph can only
 * continue from the last page it occupies), a hyphen site across pages is
 * not scored by the eval's `hyphen_join_acc` (that metric walks the
 * per-page paragraphs), and a line ending with a digit after a period
 * (footnote reference) is not treated as a sentence stop. A side-region
 * paragraph (E6-T03, `side: true`) never joins across pages in either
 * direction: its last line and the next page's body are different flows.
 */

/** Font-size factor above which a line counts as a heading (blocks the join). */
export const PAGE_JOIN_TITLE_FONT_FACTOR = 1.2;

/**
 * Font-size factor below which every line of a page-foot paragraph marks it
 * as a note (Rebus notes: 8.4 on an 11 body; a small-type quote at 9.9 stays
 * body and may continue on the next page).
 */
export const PAGE_JOIN_NOTE_FONT_FACTOR = 0.85;

/**
 * Largest relative difference between the font sizes of the two boundary
 * lines: a paragraph keeps its size across the page break, while a heading
 * that opens the next page (the Rebus "WHAT IS AN OPEN TEXTBOOK?", 12.1 on
 * an 11 body) or a copyright page in small type does not.
 */
export const PAGE_JOIN_FONT_TOLERANCE = 0.05;

/**
 * How far above the usual text bottom (in body font sizes, ~3.5 lines) the
 * lowest line of a page may stop before the page counts as short: the last
 * page of a chapter ends its paragraph, whatever its punctuation (the Rebus
 * image credit "… under a Public Domain license" before "CHAPTER 6.").
 */
export const PAGE_JOIN_SHORT_PAGE_FACTOR = 5;

/** Lines that must share a left edge before it counts as the page's own margin. */
export const PAGE_JOIN_MARGIN_MIN_LINES = 3;

/**
 * Largest horizontal distance (fraction of the font size) between the inset
 * of a quote at the page foot and the inset of the next page head that
 * still reads as the same quote (REV-T11).
 */
export const PAGE_JOIN_QUOTE_INSET_TOLERANCE = 0.25;

/**
 * Size factor below which a one-line quote foot counts as set in quote type
 * (Rebus: 9.9 on an 11 body); a foot of two or more inset lines needs no
 * smaller face to read as a quote.
 */
export const PAGE_JOIN_QUOTE_FONT_FACTOR = 0.95;

/** Sentence-final punctuation that ends a paragraph at a page foot. */
const SENTENCE_STOP: ReadonlySet<string> = new Set([".", "!", "?", "\u2026"]);

/** Closing quotes and brackets stripped before testing for a sentence stop. */
const TRAILING_CLOSERS: ReadonlySet<string> = new Set([
  '"',
  "'",
  ")",
  "]",
  "}",
  "\u2019",
  "\u201D",
  "\u00BB",
]);

export interface JoinedParagraph {
  /** Lines of the paragraph, in reading order (may span pages). */
  lines: TextLine[];
  /** 0-based index of the first page the paragraph touches. */
  pageFrom: number;
  /** 0-based index of the last page the paragraph touches. */
  pageTo: number;
}

/**
 * Whether the text of a line ends a sentence (and thus a paragraph) at the
 * page foot. Trailing closing quotes and brackets are skipped first so
 * `text."` and `text."` both count as a stop.
 */
export function endsSentence(text: string): boolean {
  const trimmed = text.trimEnd();
  if (trimmed === "") return false;
  let end = trimmed.length - 1;
  while (end >= 0 && TRAILING_CLOSERS.has(trimmed.charAt(end))) {
    end--;
  }
  if (end < 0) return false;
  return SENTENCE_STOP.has(trimmed.charAt(end));
}

function isTitleLine(line: TextLine, bodyFontSize: number): boolean {
  return line.fontSize > bodyFontSize * PAGE_JOIN_TITLE_FONT_FACTOR;
}

/**
 * Most common left edge (rounded to the point) of the main-flow lines, with
 * how many lines share it; side regions of E6-T03 never set the margin. Ties
 * go to the leftmost edge, so the body wins over an indent that is as common.
 */
function bodyMarginOf(lines: readonly TextLine[]): { x: number; count: number } {
  const counts = new Map<number, number>();
  for (const line of lines) {
    if (line.side === true) continue;
    const x = Math.round(line.x);
    counts.set(x, (counts.get(x) ?? 0) + 1);
  }
  let best = { x: Number.POSITIVE_INFINITY, count: 0 };
  for (const [x, count] of counts) {
    if (count > best.count || (count === best.count && x < best.x)) best = { x, count };
  }
  return best;
}

function isNoteParagraph(paragraph: readonly TextLine[], bodyFontSize: number): boolean {
  return (
    paragraph.length > 0 &&
    paragraph.every((line) => line.fontSize < bodyFontSize * PAGE_JOIN_NOTE_FONT_FACTOR)
  );
}

/**
 * The paragraph a page head may continue: the last one of the flow, or the
 * last body paragraph above the notes that close its page when the page
 * head (`head`) is body text.
 */
function continuedParagraph(
  joined: readonly JoinedParagraph[],
  head: readonly TextLine[],
  bodyFontSize: number,
): JoinedParagraph | undefined {
  const last = joined[joined.length - 1];
  if (last === undefined) return undefined;
  // A note that opens the page continues the note above it, not the body.
  if (isNoteParagraph(head, bodyFontSize)) return last;
  let index = joined.length - 1;
  while (index >= 0 && isNoteParagraph((joined[index] as JoinedParagraph).lines, bodyFontSize)) {
    index--;
  }
  const target = joined[index];
  // Only the notes of the target's own page may be stepped over.
  if (target === undefined || target.pageTo !== last.pageFrom) return last;
  return target;
}

/** Bottom of the lowest main-flow line of a page, `null` when it has none. */
function lowestBottom(lines: readonly TextLine[]): number | null {
  let bottom: number | null = null;
  for (const line of lines) {
    if (line.side === true) continue;
    if (bottom === null || line.bottom > bottom) bottom = line.bottom;
  }
  return bottom;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] as number;
}

function sameFontSize(a: TextLine, b: TextLine): boolean {
  return (
    Math.abs(a.fontSize - b.fontSize) <= PAGE_JOIN_FONT_TOLERANCE * Math.max(a.fontSize, b.fontSize)
  );
}

function isIndented(line: TextLine, leftMargin: number): boolean {
  return line.x - leftMargin > PARAGRAPH_INDENT_FACTOR * line.fontSize;
}

/**
 * Whether the page head continues an inset quote (REV-T11): every line of
 * the paragraph on its last page sits inset from that page's margin, the
 * page head sits at the same inset, and the foot reads as a quote (two or
 * more inset lines, or one line set smaller than the body). The head's
 * indent is then the quote's recuo, not a first-line indent.
 */
function continuesInsetQuote(
  previous: JoinedParagraph,
  firstLine: TextLine,
  footMargin: number,
  bodyFontSize: number,
): boolean {
  const tail: TextLine[] = [];
  for (let index = previous.lines.length - 1; index >= 0; index--) {
    const line = previous.lines[index] as TextLine;
    if (!isIndented(line, footMargin)) break;
    tail.unshift(line);
  }
  if (tail.length === 0) return false;
  const inset = (tail.at(-1) as TextLine).x;
  if (Math.abs(firstLine.x - inset) > PAGE_JOIN_QUOTE_INSET_TOLERANCE * firstLine.fontSize) {
    return false;
  }
  const smaller = tail.every((line) => line.fontSize < bodyFontSize * PAGE_JOIN_QUOTE_FONT_FACTOR);
  return tail.length >= 2 || smaller;
}

/**
 * Joins the paragraphs of consecutive pages into a flat list: the last
 * paragraph of page N merges with the first paragraph of page N+1 when both
 * layout signals agree (no sentence stop at the foot, no indent at the head)
 * and neither boundary line is a heading. The input pages are not mutated.
 *
 * `pages` is the output of `groupDocumentParagraphs` (one entry per page,
 * in page order). `bodyFontSize` is the document's body size
 * (`documentStats().bodyFontSize`), the reference the heading guard compares
 * against.
 */
export function joinCrossPageParagraphs(
  pages: readonly (readonly TextLine[][])[],
  bodyFontSize: number,
): JoinedParagraph[] {
  const joined: JoinedParagraph[] = [];
  // The indent signal compares the first line of the next page against the
  // body margin of that page, or of the book when the page is too short to
  // show one: a page whose only line is indented would otherwise look flush
  // and the signal would be blind (REV-T03 replaced the leftmost edge).
  const bookMargin = bodyMarginOf(pages.flat(2)).x;
  const pageBottoms = pages.map((paragraphs) => lowestBottom(paragraphs.flat()));
  const textBottom = median(pageBottoms.filter((bottom) => bottom !== null) as number[]);
  const isShortPage = (page: number): boolean => {
    const bottom = pageBottoms[page];
    if (bottom === null || bottom === undefined || textBottom === null) return false;
    return bottom < textBottom - PAGE_JOIN_SHORT_PAGE_FACTOR * bodyFontSize;
  };

  for (const [pageIndex, paragraphs] of pages.entries()) {
    for (const [paragraphIndex, paragraph] of paragraphs.entries()) {
      const previous = continuedParagraph(joined, paragraph, bodyFontSize);
      const isFirstOfPage = paragraphIndex === 0;

      if (previous !== undefined && isFirstOfPage && pageIndex > 0) {
        const lastLine = previous.lines.at(-1);
        const firstLine = paragraph[0];
        if (lastLine !== undefined && firstLine !== undefined) {
          const pageMargin = bodyMarginOf(paragraphs.flat());
          const leftMargin =
            pageMargin.count >= PAGE_JOIN_MARGIN_MIN_LINES ? pageMargin.x : bookMargin;
          const lastText = lineText(lastLine.items);
          const footPage = bodyMarginOf((pages[previous.pageTo] ?? []).flat());
          const footMargin = footPage.count >= PAGE_JOIN_MARGIN_MIN_LINES ? footPage.x : bookMargin;
          const headIndented =
            isIndented(firstLine, leftMargin) &&
            !continuesInsetQuote(previous, firstLine, footMargin, bodyFontSize);
          // E6-T03: a side-region paragraph (either side of the boundary)
          // is a different flow — the signals above would otherwise glue a
          // sidebar foot to the next page's body.
          const sideBoundary = lastLine.side === true || firstLine.side === true;
          if (
            !sideBoundary &&
            !endsSentence(lastText) &&
            !isTitleLine(lastLine, bodyFontSize) &&
            !isTitleLine(firstLine, bodyFontSize) &&
            sameFontSize(lastLine, firstLine) &&
            !isShortPage(previous.pageTo) &&
            !headIndented
          ) {
            previous.lines.push(...paragraph);
            previous.pageTo = pageIndex;
            continue;
          }
        }
      }

      joined.push({
        lines: [...paragraph],
        pageFrom: pageIndex,
        pageTo: pageIndex,
      });
    }
  }

  return joined;
}
