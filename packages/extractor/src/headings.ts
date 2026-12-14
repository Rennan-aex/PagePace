import { classifyFontName, isSymbolFontName } from "./fontstyle";
import { paragraphHyphenText } from "./hyphen";
import type { TextLine } from "./lines";
import { endsSentence, type JoinedParagraph } from "./pagejoin";

/**
 * Headings and their levels (E4-T02 — REQ-EXT-04, layer 4 "semântica").
 *
 * A paragraph is a heading when it passes the **gate** and carries at least
 * one **display signal**. The gate keeps body text out: at most
 * `HEADING_MAX_LINES` lines, never smaller than the body, flush left (a
 * centered block is exempt, because its left edge sits inside the measure),
 * not italic-dominant (an epigraph), not a caption (`Fig. 3`), not an author
 * byline with affiliation markers (`Ludvig Doeser1, 2,⋆, Simon Ding3…`),
 * not a bare number and not a one-word lowercase stamp (`500`, `aqui` — the
 * n4 cover). The signals are the ones the typesetter uses to make a title
 * look like one: a larger
 * font (`HEADING_SIZE_FACTOR`), a bold face (`HEADING_BOLD_SHARE`),
 * centering, chapter numbering (`1.2`, `Capítulo 3`) or a short line
 * isolated by extra space on both sides that does not end a sentence (a
 * one-line paragraph is body text). A line that opens like a list item
 * (`1.`, `•`) needs the size or the weight alone.
 *
 * Everything is relative to the body font size, the typical leading and the
 * measure of the page, so one set of numbers works at any type size.
 *
 * Levels come from the **font-size clusters** of the headings of the book:
 * the largest cluster is level 1 and each smaller cluster goes one level
 * deeper (cap `HEADING_MAX_LEVEL`). When every heading shares one size there
 * is no size evidence at all, so the level falls back to the reading order
 * (the first heading is level 1). Bookmarks (`raw.outline`) would settle the
 * hierarchy and belong to E4-T03.
 *
 * REV-T09: a short line in the exact type (family, size, weight) of a
 * heading found elsewhere, in a face other than the body's, is a heading too;
 * a heading that continues the one above it (a title on two lines, or the
 * title under its `CHAPTER 1.` label) is glued to it and a labelled chapter
 * is level 1; a line carrying a page number that opens 3+ pages is a running
 * head; on an OCR layer with noisy word sizes the size is the median.
 *
 * Known limits: a heading with no space above it on a justified page needs a
 * display signal of its own (the short-line signal needs isolation), a
 * heading sitting at the foot of a page can be swallowed by the cross-page
 * join (E3-T04 guards on size only), a one-column measure is assumed (E6),
 * a chapter titled `1. Introduction` in the body font is read as a list
 * item, and a book whose headings are all the same size gets levels by order
 * of appearance.
 */

/** Lines above which a block is body text, never a heading. */
export const HEADING_MAX_LINES = 3;
/** A heading is never set below this fraction of the body font size. */
export const HEADING_MIN_SIZE_FACTOR = 0.95;
/** Font size (fraction of the body) that on its own marks a heading. */
export const HEADING_SIZE_FACTOR = 1.2;
/** First-line indent (fraction of the font size) that rules a paragraph out. */
export const HEADING_INDENT_MAX_FACTOR = 0.5;
/** Italic share above which a block reads as an epigraph, not a heading. */
export const HEADING_ITALIC_MAX_SHARE = 0.6;
/** Bold share (fraction of the characters) that on its own marks a heading. */
export const HEADING_BOLD_SHARE = 0.6;
/** Distance from the measure centre (fraction of the measure) that is centered. */
export const HEADING_CENTER_TOLERANCE = 0.03;
/** Width (fraction of the measure) a centered heading may occupy. */
export const HEADING_CENTER_WIDTH_SHARE = 0.9;
/** Lines of the "short isolated line" signal. */
export const HEADING_SHORT_MAX_LINES = 2;
/** Width (fraction of the measure) of the "short isolated line" signal. */
export const HEADING_SHORT_WIDTH_SHARE = 0.7;
/** Extra space (fraction of the typical leading) that counts as isolation. */
export const HEADING_ISOLATION_FACTOR = 1.5;
/**
 * Sizes closer than this fraction of the larger one share one level. 0,06
 * and not 0,05 (backlog 3A): the half-title of `n4-pt-astrofisica` sets its
 * title at 29,75 pt and the author at 28,08 pt — 1,7 pt apart, the same
 * display band by eye, but a whole level apart at 0,05, so the cover read
 * 1/2/4 with a skipped level. Measured on the corpus before changing: n1
 * (curinga) and n3 (filosofia) keep every cluster, n2 only merges the
 * 17,22/16,35 pt title pair, and the synthetic headings (14/16/18 pt over a
 * 9 pt body) stay one level apart.
 */
export const HEADING_SIZE_CLUSTER_FACTOR = 0.06;
/**
 * Baseline distance (in font sizes of the lower heading) that still makes two
 * same-face headings one title set on two lines (REV-T09). A title's own
 * leading is 1.1–1.4 of its size (SciELO: 16,5 pt type, 20 pt apart); two
 * separate headings stand further apart than that.
 */
export const HEADING_CONTINUATION_GAP_FACTOR = 1.6;
/**
 * Baseline distance (in font sizes of the title) between a bare chapter
 * label (`CHAPTER 1.`) and the title under it that still makes one heading
 * (REV-T09: Rebus sets the label 31 pt above a 12,1 pt title, 2,6 sizes).
 */
export const HEADING_LABEL_GAP_FACTOR = 4;
/**
 * Edge distance (in font sizes) that still aligns two lines of one title:
 * the same left edge, the same right edge (SciELO sets its titles flush
 * right) or the same centre.
 */
export const HEADING_ALIGN_TOLERANCE_FACTOR = 1;
/**
 * A chapter label alone on its line (`CHAPTER 1.`, `Capítulo III`, `Part
 * Two` is not covered): the title of the chapter sits under it.
 */
export const HEADING_CHAPTER_LABEL =
  /^(?:Cap[ií]tulo|Chapter|Parte|Part|Livro|Book|Se[çc][ãa]o|Section|Anexo|Appendix)\s+(?:[IVXLC]+|\d+)\s*[.:]?$/i;
/**
 * A page number glued to a line, at its start or its end (`2 THE LOST
 * WORLD`, `QUESTION! 37`, OCR's `M9` for 17): a token of at most four
 * characters with a digit in it.
 */
export const HEADING_FOLIO_START = /^(?=\S*\d)\S{1,4}\s+/;
export const HEADING_FOLIO_END = /\s+(?=\S*\d)\S{1,4}$/;
/**
 * Pages a folio-carrying line must repeat on (its text without the number)
 * before it reads as the running head the repeated-region pass missed
 * (REV-T09: the OCR layer of the Lost World shifts every head a little, so
 * 200 of them survived as headings).
 */
export const HEADING_RUNNING_HEAD_MIN_PAGES = 3;
/**
 * A chapter title opened by its label (`CHAPTER 1. …`, `Capítulo 3 …`): the
 * book says this is a chapter, so it is level 1 whatever the front matter
 * sets larger (REV-T09).
 */
export const HEADING_CHAPTER_WORD = /^(?:Cap[ií]tulo|Chapter)\s+(?:[IVXLC]+|\d+)\b/i;
/**
 * Share of letters (over non-space characters) a line needs before the
 * same-type rule may call it a title (REV-T09): the math of `n4-pt` sets
 * `L⊙` and formula fragments in the faces of its headings.
 */
export const HEADING_TYPE_MIN_LETTER_SHARE = 0.8;
/**
 * A word of at least this many letters is what the same-type rule needs to
 * see before it calls a line a title: math (`nO nFe`, `d ln ν`) has none.
 */
export const HEADING_TYPE_MIN_WORD = /\p{L}{4}/u;
/** Size ratio between two words of one line that counts as OCR noise. */
export const HEADING_NOISY_SIZE_RATIO = 1.2;
/** Share of the lines with noisy word sizes that marks the whole layer as noise. */
export const HEADING_NOISY_LINE_SHARE = 0.3;
/** Rounding step (points) of the font size in a heading's type signature. */
export const HEADING_SIGNATURE_SIZE_STEP = 0.5;

/** Deepest heading level the schema accepts (`@pagepace/schema`). */
export const HEADING_MAX_LEVEL = 6;

/** Caption markers (`Fig. 3`, `Table 2`...) a heading never starts with. */
export const HEADING_CAPTION_MARKER =
  /^(?:Fig(?:ure|\.)?|Figura|Table|Tabela|Quadro|Chart|Gr[aá]fico|Exhibit|Plate|Source|Fonte|Listing|Scheme)\.?\s*\d/i;

/**
 * Affiliation marker of a byline (backlog 3A): a letter glued to one or two
 * digits (`Doeser1`, `Ding3`, `Jasche1`) — the superscript the paper prints
 * after each author. A title keeps its digits apart (`COVID-19`, `Chapter 3`).
 */
export const HEADING_BYLINE_MARK = /[\p{L}]\d{1,2}(?![\p{L}\d])/gu;
/** Affiliation markers a line needs before it reads as an author list. */
export const HEADING_BYLINE_MIN_MARKS = 2;
/** Commas a line needs before it reads as an author list. */
export const HEADING_BYLINE_MIN_COMMAS = 3;

/** A display line of bare digits (`500`, the exercise count on the n4 cover). */
export const HEADING_DIGITS_ONLY = /^\d+$/;
/**
 * A single short word with no capital (`aqui`, the stamp on the n4 cover):
 * pt/en book titles capitalize their words, so a lone lowercase run of at
 * most four characters is cover furniture, not a title.
 */
export const HEADING_STAMP_WORD = /^[^\p{Lu}]{1,4}$/u;

/** An author list: several names joined by commas, each marked with an affiliation digit. */
function isByline(text: string): boolean {
  const marks = text.match(HEADING_BYLINE_MARK) ?? [];
  if (marks.length < HEADING_BYLINE_MIN_MARKS) return false;
  const commas = text.match(/,/g)?.length ?? 0;
  return commas >= HEADING_BYLINE_MIN_COMMAS;
}

/** Chapter/section words that open a numbered heading (`Capítulo 3`). */
export const HEADING_NUMBERING_WORD =
  /^(?:Cap[ií]tulo|Chapter|Parte|Part|Se[çc][ãa]o|Section|Anexo|Appendix)\s+(?:[IVXLClvxl]+|\d+)/i;

/** Section numbers of a heading (`1.2 Title`, `1.2.3`); a bare `1.` is not one. */
export const HEADING_SECTION_NUMBERING = /^\d+(?:\.\d+)+\s*\S/;

/**
 * Section numbering followed by a capitalised word (`2.1. Challenges in
 * choosing priors`). The numbered face of a subsection the typesetter sets
 * italic (A&A sets `2.1.` subheads in slanted type) is a title, so the
 * italic gate must not reject it — an epigraph never opens with a section
 * number, and prose that starts with a decimal keeps its lowercase word
 * after the number (backlog 3A).
 */
export const HEADING_SECTION_TITLE = /^\d+(?:\.\d+)+\.?\s+\p{Lu}/u;

/** Bullets and list numbers (`•`, `-`, `1.`, `1)`, `(a)`) a heading never starts with. */
export const HEADING_LIST_MARKER = /^(?:[-–—•▪◦*]|\(?\w{1,2}\)|\d{1,3}[.)])\s+/;

/** Text area of a page, in points (0-based page index). */
export interface PageMeasure {
  left: number;
  right: number;
  /** Width of the text area (`right - left`), 0 when the page has no line. */
  width: number;
}

/** Everything the decision needs from the document, measured once. */
export interface HeadingContext {
  /** Body font size of the document (`documentStats().bodyFontSize`). */
  bodyFontSize: number;
  /** Typical line spacing of the document (`documentStats().lineHeight`). */
  lineHeight: number;
  /** Text area each paragraph is judged against, in paragraph order (E6-T04): the band it starts in — a column of a two-column page or the full-width strip — or its page's text area. */
  measures: readonly PageMeasure[];
  /**
   * The text comes from an OCR layer (`source.ocrTextLayer`, REV-T09). When
   * that layer guesses one size per word ({@link noisySizes}), the size of a
   * block is the median of its characters instead of its largest item.
   */
  ocrTextLayer?: boolean;
}

/** One decision per input paragraph, in the same order. */
export interface HeadingDecision {
  heading: boolean;
  /** Only when `heading` is true (1..6, required by the schema). */
  level?: number;
  /**
   * The paragraph is the next line of the heading before it (REV-T09): a
   * title set on two lines, or the title under its `CHAPTER 1.` label.
   * {@link mergeHeadingContinuations} glues it onto that heading.
   */
  continuation?: true;
}

/** Text area of one page: the leftmost and rightmost edges of its lines. */
export function pageMeasureOf(lines: readonly TextLine[]): PageMeasure {
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  for (const line of lines) {
    left = Math.min(left, line.x);
    right = Math.max(right, line.x + line.width);
  }
  const width = right - left;
  return { left, right, width: Number.isFinite(width) && width > 0 ? width : 0 };
}

/** Share of the non-space characters of the lines carrying a font style. */
function styleShare(lines: readonly TextLine[], style: "bold" | "italic"): number {
  let styled = 0;
  let total = 0;
  for (const line of lines) {
    for (const item of line.items) {
      const chars = item.text.replace(/\s+/g, "").length;
      if (chars === 0) continue;
      total += chars;
      const font = classifyFontName(item.fontName);
      const flagged =
        style === "bold"
          ? font.bold === true || item.fontFlags?.bold === true
          : font.italic === true || item.fontFlags?.italic === true;
      if (flagged) styled += chars;
    }
  }
  return total === 0 ? 0 : styled / total;
}

interface HeadingFeatures {
  lines: readonly TextLine[];
  /** Largest font size of the block, in points (the character median on an OCR layer). */
  fontSize: number;
  /** Font family of most of the characters (`Lato` of `ABCDEF+Lato-Bold`). */
  family: string;
  boldShare: number;
  italicShare: number;
  /** Whole paragraph text (hyphen join already applied). */
  text: string;
  /** First-line indent in em, measured against the page's left edge. */
  indentEm: number;
  /** Widest line as a fraction of the measure. */
  widthShare: number;
  /** Furthest line centre from the measure centre, as a fraction of the measure. */
  offCenter: number;
  /** Baseline distance to the previous block, in leadings; `null` = no neighbour. */
  gapAbove: number | null;
  gapBelow: number | null;
}

/** Font family of a PostScript name: no subset prefix, no style suffix (`-Bold`, `,Italic`). */
export function fontFamilyOf(fontName: string): string {
  return fontName.replace(/^[A-Z]{6}\+/, "").split(/[-,]/)[0] ?? fontName;
}

/** The family and the size most characters of the lines are set in. */
function dominantFace(lines: readonly TextLine[]): { family: string; medianSize: number } {
  const families = new Map<string, number>();
  const sizes: { size: number; chars: number }[] = [];
  let total = 0;
  for (const line of lines) {
    for (const item of line.items) {
      const chars = item.text.replace(/\s+/g, "").length;
      if (chars === 0) continue;
      const family = fontFamilyOf(item.fontName);
      families.set(family, (families.get(family) ?? 0) + chars);
      sizes.push({ size: item.fontSize, chars });
      total += chars;
    }
  }
  let family = "";
  let most = -1;
  for (const [name, chars] of [...families.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (chars > most) {
      family = name;
      most = chars;
    }
  }
  sizes.sort((a, b) => a.size - b.size);
  let seen = 0;
  let medianSize = 0;
  for (const entry of sizes) {
    seen += entry.chars;
    medianSize = entry.size;
    if (seen * 2 >= total) break;
  }
  return { family, medianSize };
}

/**
 * Largest size of the lines, symbol fonts left out (REV-T09): the SciELO
 * masthead prints a 15 pt Wingdings icon before its 10 pt `Article` label,
 * which made the label read as a display line.
 */
function textFontSize(lines: readonly TextLine[]): number {
  let size = 0;
  for (const line of lines) {
    for (const item of line.items) {
      if (item.text.trim() === "" || isSymbolFontName(item.fontName)) continue;
      size = Math.max(size, item.fontSize);
    }
  }
  return size > 0 ? size : Math.max(...lines.map((line) => line.fontSize));
}

function baselineOf(line: TextLine): number {
  return line.bottom;
}

/**
 * Whether the word sizes of a document are noise (REV-T09): on more than
 * {@link HEADING_NOISY_LINE_SHARE} of its lines, two words differ in size by
 * {@link HEADING_NOISY_SIZE_RATIO} or more. The GlyphLessFont layer of the
 * Lost World does (4,9 to 11,4 pt on one line); a typeset layer under an
 * OCR'd scan (`n3-en`) keeps one size per line and its `§3` stays large.
 */
function noisySizes(paragraphs: readonly JoinedParagraph[]): boolean {
  let lines = 0;
  let noisy = 0;
  for (const paragraph of paragraphs) {
    for (const line of paragraph.lines) {
      const sizes = line.items
        .filter((item) => (item.text.match(/\p{L}/gu)?.length ?? 0) >= 2)
        .map((item) => item.fontSize);
      if (sizes.length < 2) continue;
      lines += 1;
      if (Math.max(...sizes) >= HEADING_NOISY_SIZE_RATIO * Math.min(...sizes)) noisy += 1;
    }
  }
  return lines > 0 && noisy > HEADING_NOISY_LINE_SHARE * lines;
}

function featuresOf(
  paragraph: JoinedParagraph,
  index: number,
  context: HeadingContext,
  medianSize: boolean,
): HeadingFeatures {
  const lines = paragraph.lines;
  const first = lines[0] as TextLine;
  const measure = context.measures[index] ?? { left: 0, right: 0, width: 0 };
  const face = dominantFace(lines);
  // REV-T09: an OCR layer guesses one size per word (4,9 to 11,4 pt on one
  // line of the Lost World), so its largest item says nothing; the median
  // character is the size the line was set in.
  const fontSize = medianSize && face.medianSize > 0 ? face.medianSize : textFontSize(lines);
  const widthShare =
    measure.width > 0 ? Math.max(...lines.map((line) => line.width)) / measure.width : 1;
  const offCenter =
    measure.width > 0
      ? Math.max(
          ...lines.map(
            (line) =>
              Math.abs(line.x + line.width / 2 - (measure.left + measure.right) / 2) /
              measure.width,
          ),
        )
      : 1;
  return {
    lines,
    fontSize,
    family: face.family,
    boldShare: styleShare(lines, "bold"),
    italicShare: styleShare(lines, "italic"),
    text: paragraphHyphenText(lines).text,
    indentEm: measure.width > 0 ? (first.x - measure.left) / first.fontSize : 0,
    widthShare,
    offCenter,
    gapAbove: null,
    gapBelow: null,
  };
}

/** Baseline-to-baseline distance between two blocks, in leadings. */
function gapInLeadings(from: TextLine, to: TextLine, lineHeight: number): number | null {
  if (lineHeight <= 0) return null;
  const distance = baselineOf(to) - baselineOf(from);
  return distance / lineHeight;
}

function isNumbered(text: string): boolean {
  return HEADING_SECTION_NUMBERING.test(text) || HEADING_NUMBERING_WORD.test(text);
}

/**
 * A block is centered when every line sits on the measure's centre. A wide
 * line of prose — wider than the short-line share and ending a sentence or
 * opening a speech with a colon — is a paragraph whose first-line indent
 * landed it near the centre by chance (REV-T07: once a dialogue is split
 * into speeches, "Sofia se ergueu bem devagar do balanço e caminhou até
 * ela." stands alone on its line), never a centered title.
 */
function isCentered(features: HeadingFeatures): boolean {
  const text = features.text.trimEnd();
  if (
    features.widthShare > HEADING_SHORT_WIDTH_SHARE &&
    (endsSentence(text) || text.endsWith(":"))
  ) {
    return false;
  }
  return (
    features.widthShare <= HEADING_CENTER_WIDTH_SHARE &&
    features.offCenter <= HEADING_CENTER_TOLERANCE
  );
}

/**
 * Short line with extra space above and below (page edges count as space).
 * A line that finishes a sentence (`endsSentence`, the rule the cross-page
 * join already uses) is a one-line paragraph of body text, never a title;
 * so is a line that ends in a colon, the lead-in of the list or quote that
 * follows (REV-T07: Rebus p10, "The books currently in production for the
 * series are:"). A bold or larger lead-in still has its own signal.
 */
function isShortIsolated(features: HeadingFeatures): boolean {
  if (endsSentence(features.text)) return false;
  if (features.text.trimEnd().endsWith(":")) return false;
  const isolated =
    (features.gapAbove === null || features.gapAbove >= HEADING_ISOLATION_FACTOR) &&
    (features.gapBelow === null || features.gapBelow >= HEADING_ISOLATION_FACTOR);
  return (
    features.lines.length <= HEADING_SHORT_MAX_LINES &&
    features.widthShare <= HEADING_SHORT_WIDTH_SHARE &&
    isolated
  );
}

/** What the gate learned about a block that passed it. */
interface GateResult {
  listed: boolean;
  centered: boolean;
}

/** The exclusions every heading passes before any display signal counts; `null` = body text. */
function headingGate(
  features: HeadingFeatures,
  context: HeadingContext,
  headingType = false,
): GateResult | null {
  const body = context.bodyFontSize;
  if (body <= 0) return null;
  if (features.lines.length > HEADING_MAX_LINES) return null;
  if (features.fontSize < body * HEADING_MIN_SIZE_FACTOR) return null;
  const centered = isCentered(features);
  // A line that opens like a list item (`1.`, `•`) only becomes a heading
  // when the type itself says so — size or weight, never "short and alone"
  // and never "centered" (E5-T05: a bullet block can sit on the measure's
  // centre by accident — the Helvetica widths of a synthetic item did — and
  // must stay a list item).
  const listed = HEADING_LIST_MARKER.test(features.text);
  // A centered block sits in the middle of the measure, so its left edge
  // looks deeply indented: only a flush-left block answers the indent rule.
  // A display face (large or bold) outranks that rule: SciELO sets a section
  // number in the left rail and the title one space right of it, so the bold
  // line reads as indented but is a heading (backlog 3A). A printed list
  // marker never outranks it.
  if (!centered && features.indentEm > HEADING_INDENT_MAX_FACTOR) {
    // REV-T09: the type of a heading found elsewhere is a display face too —
    // Rebus pages carry a footnote marker in the left margin, which pulls
    // the measure 9 pt left of the text and makes every line look indented.
    const display =
      headingType ||
      features.fontSize >= body * HEADING_SIZE_FACTOR ||
      features.boldShare >= HEADING_BOLD_SHARE;
    if (!display || listed) return null;
  }
  if (
    features.italicShare > HEADING_ITALIC_MAX_SHARE &&
    !HEADING_SECTION_TITLE.test(features.text)
  ) {
    return null;
  }
  if (HEADING_CAPTION_MARKER.test(features.text)) return null;
  // Cover furniture the size signal would otherwise claim (backlog 3A): the
  // A&A byline sits at display size, and the n4 cover prints the exercise
  // count "500" and the stamp word "aqui" at title size.
  if (
    isByline(features.text) ||
    HEADING_DIGITS_ONLY.test(features.text) ||
    HEADING_STAMP_WORD.test(features.text)
  ) {
    return null;
  }
  return { listed, centered };
}

function isHeading(features: HeadingFeatures, context: HeadingContext): boolean {
  const gate = headingGate(features, context);
  if (gate === null) return false;
  const body = context.bodyFontSize;
  const { listed, centered } = gate;
  return (
    features.fontSize >= body * HEADING_SIZE_FACTOR ||
    features.boldShare >= HEADING_BOLD_SHARE ||
    (!listed && centered) ||
    (!listed && isNumbered(features.text)) ||
    (!listed && isShortIsolated(features))
  );
}

/** Family, rounded size and weight: the type a heading is set in. */
function typeSignature(features: HeadingFeatures): string {
  const size =
    Math.round(features.fontSize / HEADING_SIGNATURE_SIZE_STEP) * HEADING_SIGNATURE_SIZE_STEP;
  return `${features.family}|${size}|${features.boldShare >= HEADING_BOLD_SHARE ? "b" : "r"}`;
}

/** Family most characters of the document are set in: the body face. */
function bodyFamily(measured: readonly HeadingFeatures[]): string {
  return dominantFace(measured.flatMap((feature) => feature.lines)).family;
}

/**
 * Same type, same kind (REV-T09): a short line set in a face other than the
 * body's, in exactly the type of a heading found elsewhere in the book, is a
 * heading too even when it lacks the spacing that made the first one stand
 * out (Rebus sets every section title in Lato 11 over a Crimson body; the
 * ones with a tight gap below were read as paragraphs). A line ending in a
 * full stop or a colon stays body text — a section title asks (`WHAT ARE
 * QUALIA?`), it does not state.
 */
function sharesHeadingType(
  features: HeadingFeatures,
  context: HeadingContext,
  types: ReadonlySet<string>,
  body: string,
): boolean {
  if (features.family === body || !types.has(typeSignature(features))) return false;
  const gate = headingGate(features, context, true);
  if (gate === null || gate.listed) return false;
  const text = features.text.trimEnd();
  if (/[.:;,]$/.test(text)) return false;
  // A question in sentence case is a line of the story (`n1-pt` sets its
  // letters in a face of its own); a title that asks is set in capitals.
  if (text.endsWith("?") && /\p{Ll}/u.test(text)) return false;
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const visible = text.replace(/\s+/g, "").length;
  if (!HEADING_TYPE_MIN_WORD.test(text) || letters < HEADING_TYPE_MIN_LETTER_SHARE * visible) {
    return false;
  }
  return (
    features.lines.length <= HEADING_SHORT_MAX_LINES &&
    features.widthShare <= HEADING_SHORT_WIDTH_SHARE
  );
}

/** Text of a line without its page number, or `null` when no number is glued to it. */
function withoutFolio(text: string): string | null {
  const trimmed = text.trim();
  const stripped = trimmed.replace(HEADING_FOLIO_START, "").replace(HEADING_FOLIO_END, "");
  if (stripped === trimmed) return null;
  const key = stripped.toUpperCase().replace(/[^\p{L}]+/gu, "");
  return key === "" ? null : key;
}

/**
 * Indices of the candidates that are running heads (REV-T09): the same text
 * with a page number glued to it, on {@link HEADING_RUNNING_HEAD_MIN_PAGES}
 * pages or more. A section title never carries the page number, and the
 * same title on several pages (`INTRODUCTION`) carries none.
 */
function runningHeads(
  paragraphs: readonly JoinedParagraph[],
  measured: readonly HeadingFeatures[],
  candidates: readonly boolean[],
): Set<number> {
  const pagesByKey = new Map<string, Set<number>>();
  // A chapter label or a numbered section (`CHAPTER 1.`, `1.2 Scope`) is a
  // title that carries its own number, never a running head.
  const keys = measured.map((feature, index) =>
    candidates[index] === true &&
    !HEADING_CHAPTER_LABEL.test(feature.text.trim()) &&
    !isNumbered(feature.text)
      ? withoutFolio(feature.text)
      : null,
  );
  keys.forEach((key, index) => {
    if (key === null) return;
    const pages = pagesByKey.get(key) ?? new Set<number>();
    pages.add((paragraphs[index] as JoinedParagraph).pageFrom);
    pagesByKey.set(key, pages);
  });
  const heads = new Set<number>();
  // Only the block that opens its page can be the head: a section title in
  // mid-page keeps its number (`§3 CONCERNING PRIESTCRAFT` in `n3-en`, whose
  // running head repeats the words).
  keys.forEach((key, index) => {
    const paragraph = paragraphs[index] as JoinedParagraph;
    const previous = paragraphs[index - 1];
    const opensPage = previous === undefined || previous.pageTo < paragraph.pageFrom;
    if (
      key !== null &&
      opensPage &&
      (pagesByKey.get(key)?.size ?? 0) >= HEADING_RUNNING_HEAD_MIN_PAGES
    ) {
      heads.add(index);
    }
  });
  return heads;
}

/** Whether two lines share the left edge, the right edge or the centre. */
function aligned(above: TextLine, below: TextLine, tolerance: number): boolean {
  const left = Math.abs(above.x - below.x);
  const right = Math.abs(above.x + above.width - (below.x + below.width));
  const centre = Math.abs(above.x + above.width / 2 - (below.x + below.width / 2));
  return Math.min(left, right, centre) <= tolerance;
}

/**
 * Whether heading `next` continues heading `previous` (REV-T09): same page,
 * and either `previous` is a bare chapter label with the title right under
 * it, or both are set in one type, aligned, one title leading apart — the
 * second line of a title the paragraph layer split off.
 */
function continuesHeading(
  previous: { paragraph: JoinedParagraph; feature: HeadingFeatures },
  next: { paragraph: JoinedParagraph; feature: HeadingFeatures },
): boolean {
  if (previous.paragraph.pageTo !== next.paragraph.pageFrom) return false;
  const above = previous.paragraph.lines[previous.paragraph.lines.length - 1] as TextLine;
  const below = next.paragraph.lines[0] as TextLine;
  const size = next.feature.fontSize;
  if (size <= 0) return false;
  const gap = (baselineOf(below) - baselineOf(above)) / size;
  if (gap <= 0) return false;
  if (HEADING_CHAPTER_LABEL.test(previous.feature.text.trim())) {
    return gap <= HEADING_LABEL_GAP_FACTOR && !HEADING_CHAPTER_LABEL.test(next.feature.text.trim());
  }
  return (
    gap <= HEADING_CONTINUATION_GAP_FACTOR &&
    typeSignature(previous.feature) === typeSignature(next.feature) &&
    aligned(above, below, size * HEADING_ALIGN_TOLERANCE_FACTOR)
  );
}

/** Font-size clusters, descending: the largest size is level 1. */
function sizeLevels(sizes: readonly number[]): Map<number, number> {
  const levels = new Map<number, number>();
  let cluster = -1;
  let representative = Number.POSITIVE_INFINITY;
  for (const size of [...new Set(sizes)].sort((a, b) => b - a)) {
    if (cluster < 0 || size < representative * (1 - HEADING_SIZE_CLUSTER_FACTOR)) {
      cluster += 1;
      representative = size;
    }
    levels.set(size, Math.min(cluster + 1, HEADING_MAX_LEVEL));
  }
  return levels;
}

/**
 * Level of every heading: by font-size cluster, or — when all headings share
 * one size, so the sizes say nothing — by order of appearance.
 */
export function headingLevels(sizes: readonly number[]): number[] {
  const levels = sizeLevels(sizes);
  if (levels.size === 1 && sizes.length > 1) {
    return sizes.map((_, index) => Math.min(index + 1, HEADING_MAX_LEVEL));
  }
  return sizes.map((size) => levels.get(size) ?? 1);
}

/**
 * Levels when the book names its chapters (REV-T09): every heading at least
 * as large as the smallest labelled chapter title is level 1, and the
 * smaller ones take the size clusters from level 2 down. Without a
 * labelled chapter (`chapterSize` null) this is {@link headingLevels}.
 */
export function headingLevelsUnderChapters(
  sizes: readonly number[],
  chapterSize: number | null,
): number[] {
  if (chapterSize === null) return headingLevels(sizes);
  const floor = chapterSize * (1 - HEADING_SIZE_CLUSTER_FACTOR);
  const below = sizeLevels(sizes.filter((size) => size < floor));
  return sizes.map((size) =>
    size >= floor ? 1 : Math.min((below.get(size) ?? 1) + 1, HEADING_MAX_LEVEL),
  );
}

/**
 * One decision per paragraph: which paragraphs are headings and at which
 * level. Deterministic — same paragraphs and context, same decisions.
 */
export function detectHeadings(
  paragraphs: readonly JoinedParagraph[],
  context: HeadingContext,
): HeadingDecision[] {
  const medianSize = context.ocrTextLayer === true && noisySizes(paragraphs);
  const measured = paragraphs.map((paragraph, index) => {
    const feature = featuresOf(paragraph, index, context, medianSize);
    const previous = paragraphs[index - 1];
    const next = paragraphs[index + 1];
    const first = paragraph.lines[0] as TextLine;
    const last = paragraph.lines[paragraph.lines.length - 1] as TextLine;
    // A neighbour on another page leaves no spacing evidence (page edges are
    // not measurable), so the gap stays `null` and counts as isolated.
    if (previous !== undefined && previous.pageTo === paragraph.pageFrom) {
      feature.gapAbove = gapInLeadings(
        previous.lines[previous.lines.length - 1] as TextLine,
        first,
        context.lineHeight,
      );
    }
    if (next !== undefined && next.pageFrom === paragraph.pageFrom) {
      feature.gapBelow = gapInLeadings(last, next.lines[0] as TextLine, context.lineHeight);
    }
    return feature;
  });

  const signalled = measured.map((feature) => isHeading(feature, context));
  const heads = runningHeads(paragraphs, measured, signalled);
  const first = signalled.map((heading, index) => heading && !heads.has(index));
  // REV-T09: the type of every heading found so far, and the short lines set
  // in that same type that the spacing signal missed.
  const body = bodyFamily(measured);
  const types = new Set(
    measured
      .filter((feature, index) => first[index] === true && feature.family !== body)
      .map(typeSignature),
  );
  const accepted = measured.map(
    (feature, index) => first[index] === true || sharesHeadingType(feature, context, types, body),
  );

  // Headings that continue the one before them join its group; a group reads
  // as one heading, at the level of its largest line.
  const groups: { indices: number[]; size: number }[] = [];
  const continuation = new Set<number>();
  measured.forEach((feature, index) => {
    if (accepted[index] !== true) return;
    const group = groups[groups.length - 1];
    const last = group?.indices[group.indices.length - 1];
    if (
      group !== undefined &&
      last === index - 1 &&
      continuesHeading(
        {
          paragraph: paragraphs[last] as JoinedParagraph,
          feature: measured[last] as HeadingFeatures,
        },
        { paragraph: paragraphs[index] as JoinedParagraph, feature },
      )
    ) {
      group.indices.push(index);
      group.size = Math.max(group.size, feature.fontSize);
      continuation.add(index);
      return;
    }
    groups.push({ indices: [index], size: feature.fontSize });
  });

  const chapterSizes = groups
    .filter((group) =>
      HEADING_CHAPTER_WORD.test((measured[group.indices[0] as number] as HeadingFeatures).text),
    )
    .map((group) => group.size);
  const levels = headingLevelsUnderChapters(
    groups.map((group) => group.size),
    chapterSizes.length === 0 ? null : Math.min(...chapterSizes),
  );
  const decisions: HeadingDecision[] = paragraphs.map(() => ({ heading: false }));
  groups.forEach((group, position) => {
    for (const index of group.indices) {
      decisions[index] = continuation.has(index)
        ? { heading: true, level: levels[position], continuation: true }
        : { heading: true, level: levels[position] };
    }
  });
  return decisions;
}

/** Paragraphs after {@link mergeHeadingContinuations}, with the survivors' old indices. */
export interface MergedHeadings {
  paragraphs: JoinedParagraph[];
  /** `sources[i]` is the index, in the input, of the paragraph that became `paragraphs[i]`. */
  sources: number[];
  /** The decisions of the surviving paragraphs (no `continuation` left). */
  decisions: HeadingDecision[];
}

/**
 * Glues every `continuation` heading onto the heading before it (REV-T09):
 * the lines are appended in order, so a title set on two lines — or under
 * its chapter label — reads as one heading block. Deterministic.
 */
export function mergeHeadingContinuations(
  paragraphs: readonly JoinedParagraph[],
  decisions: readonly HeadingDecision[],
): MergedHeadings {
  const merged: JoinedParagraph[] = [];
  const sources: number[] = [];
  const kept: HeadingDecision[] = [];
  for (const [index, paragraph] of paragraphs.entries()) {
    const decision = decisions[index] ?? { heading: false };
    const previous = merged[merged.length - 1];
    if (decision.continuation === true && previous !== undefined) {
      merged[merged.length - 1] = {
        lines: [...previous.lines, ...paragraph.lines],
        pageFrom: previous.pageFrom,
        pageTo: Math.max(previous.pageTo, paragraph.pageTo),
      };
      continue;
    }
    merged.push(paragraph);
    sources.push(index);
    kept.push(
      decision.continuation === true
        ? { heading: decision.heading, level: decision.level }
        : decision,
    );
  }
  return { paragraphs: merged, sources, decisions: kept };
}
