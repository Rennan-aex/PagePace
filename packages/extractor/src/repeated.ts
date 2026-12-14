import type { RawDocument, RawTextItem } from "@pagepace/schema";
import { groupLines, type TextLine } from "./lines";
import { isMarginRefText } from "./marginrefs";
import { lineText } from "./spaces";
import { documentStats } from "./stats";
import { normalizeForReader } from "./unicode";

/**
 * Repeated regions — running heads, feet and page numbers (E3-T02, layer 3).
 *
 * A line leaves the reading flow when it is one of the two edges of its page
 * (first or last line), its font is not larger than the body
 * (`REPEATED_FONT_MAX_FACTOR` — the chapter title that opens a page is bigger,
 * so it can never be a candidate), its text repeats across pages at a stable
 * baseline (`REPEATED_BASELINE_TOLERANCE_FACTOR` of the line spacing) and it
 * does so on enough pages (`REPEATED_MIN_PAGES` and
 * `REPEATED_MIN_PAGE_SHARE`). Text "repeats" either exactly, or with every
 * digit run masked when the remaining decoration is at most
 * `PAGE_LABEL_DECORATION_MAX` characters — that is how "42", "- 42 -" and
 * "Page 42" are one region while "Chapter 1" and "Chapter 2" are not (they
 * would be a lost chapter title).
 *
 * What a region removes is the line, with every item that rides on it (spaces
 * and pdf.js line-end markers included). The printed number of a numbered
 * foot survives as `pageLabels[page]`, which `buildBook` writes to
 * `origin.originalPageLabel` (REQ-EXT-06).
 *
 * A folio the typesetter put in the **middle of the flow** (the `flow` band)
 * has no stable baseline and no edge to sit on, so it can not cluster like a
 * head or a foot. Its proof is the sequence itself: a numbered line, small
 * like the body, with blank space on one of its sides
 * (`FLOW_FOLIO_ISOLATION_FACTOR` of the line spacing) whose values increase
 * from page to page by at most `FLOW_FOLIO_MAX_STEP`, on at least the same
 * share of pages a region needs. Numbered edge lines the edge pass could not
 * cluster (their baseline wanders) join the same proof. Every qualifying
 * sequence is removed as one region and feeds `pageLabels` like a numbered
 * foot.
 *
 * A journal foot ("Filosofia Unisinos, 27(1):1-11, 2026 | e27103 3") carries
 * far more decoration than `PAGE_LABEL_DECORATION_MAX` allows, so its digits
 * never mask into one signature and every page looks unique — the signature
 * can not cluster it. It still qualifies as an edge candidate when it sits on
 * the **bottom** edge, starts or ends in a digit run and floats a blank line
 * above the text (the shape of furniture, never of a body line that happens
 * to end in a number): the sequence of printed values proves it, and each
 * page keeps its folio as a label. The value of any numbered line is the
 * digit run closest to the physical page (`page + 1`), which is what lets a
 * foot whose decoration contains its own numbers ("27(1):1-11 … 3") label
 * with the folio instead of the range.
 *
 * A running line that carries a folio **and** a text the signature can not
 * mask — the Rebus foot "PHILOSOPHY OF MIND 5" on odd pages and "6 SUBSTANCE
 * DUALISM IN DESCARTES" on even ones, or the roman "PHILOSOPHY OF MIND VII"
 * of the front matter (REV-T03) — is proven by its folio instead: an edge
 * line that floats free of the text block (`FOLIO_DETACH_FACTOR` of the line
 * spacing), whose first or last token is a page number (arabic or roman)
 * that sits at a constant distance from the physical page (`value - page`).
 * Lines of one distance whose baselines cluster on enough pages are a region,
 * whatever their text; a shorter group (`REPEATED_MIN_PAGES`, a roman front
 * matter or a run after a dropped blank page) joins only at the baseline of a
 * region already proven by its folios, and a bare folio (the number alone)
 * of a proven distance joins wherever its baseline sits (a scanned page moves
 * its foot, not its numbering). A bare folio may be set up to
 * `FOLIO_FONT_MAX_FACTOR` times the body. Only lines that share their page with
 * text count as proof; once they prove a region, it may also empty a page
 * whose only line is the folio (a blank page of the book) — the constant
 * distance and the shared baseline are the proof the one-line guard of the
 * other passes lacks.
 *
 * A removed line with text above and below it on its page (a flow folio)
 * leaves its baseline in `seams` (REV-T11), so the paragraph layer can read
 * the gap it leaves like a page break instead of a paragraph break.
 *
 * Known limits: only the first and the last line of a page are edge
 * candidates, and only isolated numbered lines are flow candidates, so a
 * repeated line that is neither is never found; the digit-at-the-foot rule
 * never fires on a head, so a folio printed at the top of the page relies on
 * its exact signature alone; a page whose only line repeats with the
 * neighbours loses it; a document with fewer than `REPEATED_MIN_PAGES` pages
 * keeps everything; and every public entry point strips once — feed these
 * functions the raw document, never one that already went through
 * `stripRepeatedRegions`.
 */

/** Smallest number of pages a region must appear on before it is removed. */
export const REPEATED_MIN_PAGES = 3;
/** Smallest share of the pages that hold text a region must appear on. */
export const REPEATED_MIN_PAGE_SHARE = 0.25;
/** Largest font size of a candidate, as a multiple of the body font size. */
export const REPEATED_FONT_MAX_FACTOR = 1.05;
/** Allowed spread of the baselines of a region, as a fraction of the line spacing. */
export const REPEATED_BASELINE_TOLERANCE_FACTOR = 0.5;
/** Non-digit characters a page label may carry around its number ("- 42 -"). */
export const PAGE_LABEL_DECORATION_MAX = 4;
/** Vertical whitespace (fraction of the line spacing) that must flank a folio on at least one side. */
export const FLOW_FOLIO_ISOLATION_FACTOR = 1.0;
/** Largest step between two consecutive values of one folio sequence (measured max: 4). */
export const FLOW_FOLIO_MAX_STEP = 5;
/**
 * Smallest gap between a running line and the text block, as a fraction of
 * the line spacing: body lines touch their neighbours (gap = spacing - font
 * size, ~0.3 of it), a running head or foot floats free of them.
 */
export const FOLIO_DETACH_FACTOR = 0.5;
/**
 * Largest font size of a bare folio line, as a multiple of the body font
 * size: some books set the page number a little larger than the text (14 on
 * an 11 body). Only the folio pass takes such a line, and only when it is the
 * number alone.
 */
export const FOLIO_FONT_MAX_FACTOR = 1.5;

/** Which part of the page a region lives on. */
export type RepeatedBand = "top" | "bottom" | "flow";

/** One line a region removed, on one page. */
export interface RepeatedOccurrence {
  /** 0-based page index. */
  page: number;
  /** Text of the removed line. */
  text: string;
  /** Printed page number of the line, when the line is a page label. */
  pageLabel: string | null;
}

/** Lines that repeat in the same place of the same edge across pages. */
export interface RepeatedRegion {
  band: RepeatedBand;
  /** What makes the lines "the same" (see `signatureOf`). */
  signature: string;
  /** Pages the region was removed from, ascending. */
  occurrences: RepeatedOccurrence[];
}

export interface StrippedDocument {
  /** The document without the items of every removed line. */
  document: RawDocument;
  /** Regions that were found (empty when the document has none). */
  regions: RepeatedRegion[];
  /** Every removed line, in page order. */
  removed: RepeatedOccurrence[];
  /** Printed page label of each page (`null` when the page has none). */
  pageLabels: (string | null)[];
  /**
   * Per page, the baselines of the removed lines that sat **between** text
   * lines (REV-T11): the folio of a book page printed in the middle of a PDF
   * page. The paragraph layer reads such a seam like a page break.
   */
  seams: number[][];
}

interface Candidate {
  band: RepeatedBand;
  page: number;
  line: TextLine;
  text: string;
  signature: string;
  numbered: boolean;
  /** Bottom edge whose long decoration still ends in a folio (see `isFolioFoot`). */
  edgeFolio: boolean;
  /** Edge line that floats free of the text block (`FOLIO_DETACH_FACTOR`). */
  detached: boolean;
  /** The only line of its page. */
  alone: boolean;
  /** Bare folio larger than `REPEATED_FONT_MAX_FACTOR` allows: folio pass only. */
  oversized: boolean;
}

interface RemovedLine {
  page: number;
  line: TextLine;
  occurrence: RepeatedOccurrence;
}

interface Analysis {
  regions: RepeatedRegion[];
  removedLines: RemovedLine[];
  pageLabels: (string | null)[];
}

/** Comparison form of a line: reader normalization, collapsed spaces, trimmed. */
function normalizeForCompare(text: string): string {
  return normalizeForReader(text).replace(/\s+/g, " ").trim();
}

/**
 * Printed page number of a line: the digit run whose value sits closest to
 * the physical position of the page (`page + 1`); the first run wins ties, so
 * a single-run line labels exactly as a first-run pick would, while a foot
 * that also carries the journal range ("27(1):1-11 … 3") labels with the
 * folio instead of the range.
 */
function labelOf(text: string, page: number): string | null {
  const normalized = normalizeForCompare(text);
  const target = page + 1;
  let label: string | null = null;
  let closest = Number.POSITIVE_INFINITY;
  for (const match of normalized.matchAll(/\d+/g)) {
    const distance = Math.abs(Number(match[0]) - target);
    if (distance < closest) {
      label = match[0];
      closest = distance;
    }
  }
  return label;
}

/**
 * Identity of a line across pages: its normalized text, or that text with
 * every digit run masked when the leftovers are decoration only — the mask is
 * what makes "42" and "- 42 -" one region and keeps "Chapter 1"/"Chapter 2"
 * apart.
 */
function signatureOf(text: string): { signature: string; numbered: boolean } {
  const normalized = normalizeForCompare(text);
  const withoutDigits = normalized.replace(/\d+/g, "");
  const numbered =
    normalized !== withoutDigits && withoutDigits.trim().length <= PAGE_LABEL_DECORATION_MAX;
  if (!numbered) return { signature: `=${normalized}`, numbered: false };
  return { signature: `#${normalized.replace(/\d+/g, "#")}`, numbered: true };
}

const contentOf = (line: TextLine): string => lineText(line.items);

/** A valid roman numeral, all upper case or all lower case ("vii", "XIV"). */
const ROMAN_NUMERAL =
  /^(?:M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})|m{0,3}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3}))$/;
const ROMAN_VALUES: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };
/** Largest arabic folio a running line may carry (four digits). */
const ARABIC_FOLIO = /^\d{1,4}$/;

function romanValue(token: string): number {
  let total = 0;
  const letters = token.toLowerCase();
  for (let index = 0; index < letters.length; index++) {
    const value = ROMAN_VALUES[letters[index] as string] as number;
    const next = ROMAN_VALUES[letters[index + 1] ?? ""] ?? 0;
    total += value < next ? -value : value;
  }
  return total;
}

/** Whether a line is a page number and nothing else ("12", "- 12 -", "xiv"). */
function isBareFolio(text: string): boolean {
  const trimmed = normalizeForCompare(text).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  return !trimmed.includes(" ") && folioTokenOf(trimmed, 0) !== null;
}

/** The page number a running line prints at its start or its end. */
interface FolioToken {
  /** Numeric value (a roman numeral is converted). */
  value: number;
  /** The token as printed ("5", "VII"). */
  label: string;
  roman: boolean;
}

/**
 * Folio printed at the first or the last token of a line (punctuation at the
 * ends ignored): an arabic run of at most four digits or a roman numeral.
 * When both ends qualify, the value closest to the physical page wins, like
 * `labelOf`.
 */
function folioTokenOf(text: string, page: number): FolioToken | null {
  const trimmed = normalizeForCompare(text).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  if (trimmed === "") return null;
  const tokens = trimmed.split(" ");
  const ends = tokens.length > 1 ? [tokens[0], tokens[tokens.length - 1]] : [tokens[0]];
  let best: FolioToken | null = null;
  for (const token of ends as string[]) {
    let folio: FolioToken | null = null;
    if (ARABIC_FOLIO.test(token)) folio = { value: Number(token), label: token, roman: false };
    else if (token !== "" && ROMAN_NUMERAL.test(token)) {
      folio = { value: romanValue(token), label: token, roman: true };
    }
    if (folio === null) continue;
    if (best === null || Math.abs(folio.value - (page + 1)) < Math.abs(best.value - (page + 1))) {
      best = folio;
    }
  }
  return best;
}

/**
 * A foot whose decoration is too long for the digit mask of `signatureOf`
 * but which still carries a folio: the bottom edge, a digit run touching the
 * start or the end of the line, and a blank line between it and the text
 * above. The blank line is what keeps a body line that happens to end in a
 * number ("… see Table 3") out of the sequence — furniture floats free of the
 * text block, body lines touch their neighbours.
 */
function isFolioFoot(
  band: RepeatedBand,
  line: TextLine,
  lines: readonly TextLine[],
  isolation: number,
): boolean {
  if (band !== "bottom") return false;
  const normalized = normalizeForCompare(contentOf(line));
  if (!/^\d/.test(normalized) && !/\d$/.test(normalized)) return false;
  const previous = lines[lines.length - 2] as TextLine;
  return line.top - previous.bottom >= isolation;
}

/**
 * Whether an edge line floats free of the text block: the gap to the line
 * below a head (or above a foot) is at least `gap` points. The only line of
 * a page has no text block to touch.
 */
function isDetached(
  band: RepeatedBand,
  line: TextLine,
  lines: readonly TextLine[],
  gap: number,
): boolean {
  if (lines.length === 1) return true;
  if (band === "top") return (lines[1] as TextLine).top - line.bottom >= gap;
  return line.top - (lines[lines.length - 2] as TextLine).bottom >= gap;
}

/**
 * Edge candidates (first and last line of each page) plus the mid-flow
 * candidates: numbered lines, small like the body, with a blank line on at
 * least one side (`FLOW_FOLIO_ISOLATION_FACTOR` of the line spacing) — the
 * shape of a folio printed between paragraphs, whether or not the typesetter
 * left air on both sides of it.
 *
 * One page at a time (E8-T03, fatia 3): the caller builds the lines of a
 * page, takes its candidates out and lets the rest of the lines die with the
 * page — a document-wide line array used to stay alive here until every page
 * had been visited, doubling the transient cost of the pass that strips the
 * regions.
 */
function candidatesOfPage(
  lines: readonly TextLine[],
  page: number,
  bodyFontSize: number,
  lineHeight: number,
): Candidate[] {
  const candidates: Candidate[] = [];
  if (lines.length === 0) return candidates;
  const isolation = FLOW_FOLIO_ISOLATION_FACTOR * lineHeight;
  // A page with a single line can only lose it as a header: treating it as
  // a foot as well would let a one-line page be emptied by a page number.
  const edges: readonly (readonly [RepeatedBand, TextLine])[] =
    lines.length > 1
      ? [
          ["top", lines[0] as TextLine],
          ["bottom", lines[lines.length - 1] as TextLine],
        ]
      : [["top", lines[0] as TextLine]];
  for (const [band, line] of edges) {
    const text = contentOf(line);
    if (text.trim() === "") continue;
    // REV-T03: a bare folio set a little larger than the body is still a
    // folio; only the folio pass may take it (`oversized`).
    const oversized = line.fontSize > REPEATED_FONT_MAX_FACTOR * bodyFontSize;
    if (
      oversized &&
      !(line.fontSize <= FOLIO_FONT_MAX_FACTOR * bodyFontSize && isBareFolio(text))
    ) {
      continue;
    }
    // E5-T07: a Bekker/Stephanus number ("1094a") is margin numbering, not
    // furniture — a lettered sequence must never strip as a region.
    if (isMarginRefText(text)) continue;
    const { signature, numbered } = signatureOf(text);
    const edgeFolio = !numbered && isFolioFoot(band, line, lines, isolation);
    const detached = isDetached(band, line, lines, FOLIO_DETACH_FACTOR * lineHeight);
    candidates.push({
      band,
      page,
      line,
      text,
      signature,
      numbered,
      edgeFolio,
      detached,
      alone: lines.length === 1,
      oversized,
    });
  }
  lines.forEach((line, index) => {
    if (index === 0 || index === lines.length - 1) return;
    if (line.fontSize > REPEATED_FONT_MAX_FACTOR * bodyFontSize) return;
    const text = contentOf(line);
    if (text.trim() === "") return;
    // E5-T07: same guard as the edge pass — a margin number is content.
    if (isMarginRefText(text)) return;
    const { signature, numbered } = signatureOf(text);
    if (!numbered) return;
    const above = line.top - (lines[index - 1] as TextLine).bottom;
    const below = (lines[index + 1] as TextLine).top - line.bottom;
    if (above < isolation && below < isolation) return;
    candidates.push({
      band: "flow",
      page,
      line,
      text,
      signature,
      numbered,
      edgeFolio: false,
      detached: false,
      alone: false,
      oversized: false,
    });
  });
  return candidates;
}

/**
 * Longest run of candidates whose baselines sit inside one window of
 * `tolerance` points. A stray body line that happens to share the text of a
 * running head sits elsewhere on the page and is left out of the region.
 */
function stableCluster(candidates: readonly Candidate[], tolerance: number): Candidate[] {
  const sorted = [...candidates].sort((a, b) => a.line.bottom - b.line.bottom || a.page - b.page);
  let best: Candidate[] = [];
  let start = 0;
  for (let end = 0; end < sorted.length; end++) {
    while (
      (sorted[end] as Candidate).line.bottom - (sorted[start] as Candidate).line.bottom >
      tolerance
    ) {
      start++;
    }
    const window = sorted.slice(start, end + 1);
    if (window.length > best.length) best = window;
  }
  return best;
}

const BAND_RANK: Record<RepeatedBand, number> = { top: 0, bottom: 1, flow: 2 };

function compareRegions(a: RepeatedRegion, b: RepeatedRegion): number {
  const band = BAND_RANK[a.band] - BAND_RANK[b.band];
  if (band !== 0) return band;
  const firstA = a.occurrences[0]?.page ?? 0;
  const firstB = b.occurrences[0]?.page ?? 0;
  if (firstA !== firstB) return firstA - firstB;
  return a.signature < b.signature ? -1 : a.signature > b.signature ? 1 : 0;
}

/**
 * Greedy runs of flow candidates whose printed values increase page after
 * page by at most `FLOW_FOLIO_MAX_STEP`: a value that repeats, decreases or
 * jumps too far starts a new run, and only a run long enough to be a region
 * (`minimum` pages) is kept. The sequence is the proof — the baselines of a
 * folio wander (chapter openings, part titles), so they can not cluster like
 * a head or a foot. Candidates are read top to bottom inside each page, the
 * way the book prints them.
 */
function flowRuns(candidates: readonly Candidate[], minimum: number): Candidate[][] {
  const sorted = [...candidates].sort((a, b) => a.page - b.page || a.line.top - b.line.top);
  const runs: Candidate[][] = [];
  let run: Candidate[] = [];
  let previousValue = Number.NaN;
  for (const candidate of sorted) {
    const value = Number(labelOf(candidate.text, candidate.page));
    const continues =
      run.length > 0 && value > previousValue && value - previousValue <= FLOW_FOLIO_MAX_STEP;
    if (!continues && run.length >= minimum) runs.push(run);
    if (!continues) run = [];
    run.push(candidate);
    previousValue = value;
  }
  if (run.length >= minimum) runs.push(run);
  return runs;
}

/**
 * Turns accepted candidates into a region, in reading order, and records the
 * removal. A line removed by the sequence is a proven page label even when
 * its decoration is too long for the digit mask; a line removed by the
 * signature alone only labels when the mask made it numbered.
 */
function acceptRegion(
  band: RepeatedBand,
  candidates: readonly Candidate[],
  regions: RepeatedRegion[],
  removedLines: RemovedLine[],
  sequenceProven: boolean,
  folioLabel?: (candidate: Candidate) => string | null,
): void {
  const occurrences: RepeatedOccurrence[] = [];
  for (const candidate of [...candidates].sort(
    (a, b) => a.page - b.page || a.line.top - b.line.top,
  )) {
    const pageLabel =
      folioLabel !== undefined
        ? folioLabel(candidate)
        : candidate.numbered || (sequenceProven && candidate.edgeFolio)
          ? labelOf(candidate.text, candidate.page)
          : null;
    const occurrence: RepeatedOccurrence = {
      page: candidate.page,
      text: candidate.text,
      pageLabel,
    };
    occurrences.push(occurrence);
    removedLines.push({ page: candidate.page, line: candidate.line, occurrence });
  }
  regions.push({ band, signature: (candidates[0] as Candidate).signature, occurrences });
}

interface FolioCandidate {
  candidate: Candidate;
  folio: FolioToken;
}

/** The band most of the lines of a region were found on. */
function majorityBand(candidates: readonly FolioCandidate[]): RepeatedBand {
  const bottoms = candidates.filter(({ candidate }) => candidate.band === "bottom").length;
  return bottoms * 2 >= candidates.length ? "bottom" : "top";
}

/** A proven folio region: where it sits and which numbering it follows. */
interface FolioAnchor {
  bottom: number;
  /** Numbering system and distance to the page (`folioKey`). */
  key: string;
}

/** Groups folios by numbering system and by distance to the physical page. */
function folioKey(roman: boolean, value: number, page: number): string {
  return `${roman ? "roman" : "arabic"}|${value - page}`;
}

/**
 * Running lines proven by their folio (REV-T03): detached edge lines grouped
 * by numbering system and by the distance between the printed value and the
 * physical page. A group whose baselines cluster on `minimum` pages is a
 * region and anchors its baseline and its distance; a group of at least
 * `REPEATED_MIN_PAGES` lines then joins only when it clusters at an anchored
 * baseline. Last, a bare folio (the number alone) whose distance is an
 * anchored one joins wherever its baseline sits — the scan of a book with a
 * text layer moves the foot from page to page, but not its numbering.
 * `anchors` arrives with the numbered regions the signature already proved.
 */
function acceptFolioRegions(
  edges: readonly Candidate[],
  minimum: number,
  tolerance: number,
  anchors: FolioAnchor[],
  regions: RepeatedRegion[],
  removedLines: RemovedLine[],
): void {
  const groups = new Map<string, FolioCandidate[]>();
  for (const candidate of edges) {
    if (!candidate.detached) continue;
    const folio = folioTokenOf(candidate.text, candidate.page);
    if (folio === null) continue;
    const key = folioKey(folio.roman, folio.value, candidate.page);
    const bucket = groups.get(key);
    if (bucket === undefined) groups.set(key, [{ candidate, folio }]);
    else bucket.push({ candidate, folio });
  }
  const labels = new Map<Candidate, string>();
  const accepted = new Set<Candidate>();
  const accept = (cluster: readonly FolioCandidate[]): void => {
    for (const { candidate, folio } of cluster) {
      labels.set(candidate, folio.label);
      accepted.add(candidate);
    }
    acceptRegion(
      majorityBand(cluster),
      cluster.map(({ candidate }) => candidate),
      regions,
      removedLines,
      true,
      (candidate) => labels.get(candidate) ?? null,
    );
  };
  const clusterOf = (bucket: readonly FolioCandidate[]): FolioCandidate[] => {
    const byCandidate = new Map(bucket.map((entry) => [entry.candidate, entry]));
    return stableCluster(
      bucket.map(({ candidate }) => candidate),
      tolerance,
    ).map((candidate) => byCandidate.get(candidate) as FolioCandidate);
  };
  // Only lines that share their page with text prove a region; the only line
  // of a page (a blank page of the book) rides along once the others did.
  const proof = (cluster: readonly FolioCandidate[]): number =>
    cluster.filter(({ candidate }) => !candidate.alone).length;
  const pending: [string, FolioCandidate[]][] = [];
  for (const [key, bucket] of groups) {
    const cluster = clusterOf(bucket);
    if (proof(cluster) >= minimum) {
      accept(cluster);
      anchors.push({ bottom: (cluster[0] as FolioCandidate).candidate.line.bottom, key });
    } else if (proof(cluster) >= REPEATED_MIN_PAGES) {
      pending.push([key, cluster]);
    }
  }
  for (const [key, cluster] of pending) {
    const bottom = (cluster[0] as FolioCandidate).candidate.line.bottom;
    if (anchors.some((anchor) => Math.abs(anchor.bottom - bottom) <= tolerance)) {
      accept(cluster);
      anchors.push({ bottom, key });
    }
  }
  const anchoredKeys = new Set(anchors.map((anchor) => anchor.key));
  for (const [key, bucket] of groups) {
    if (!anchoredKeys.has(key)) continue;
    const stragglers = bucket.filter(
      ({ candidate }) => !accepted.has(candidate) && isBareFolio(candidate.text),
    );
    if (stragglers.length > 0) accept(stragglers);
  }
}

function analyze(document: RawDocument): Analysis {
  // A document with no items can not carry a region. This guard keeps
  // `documentStats` (which throws on an item-less document) out of that path,
  // exactly like the "no page has lines" early return always did.
  if (!document.pages.some((page) => page.items.length > 0)) {
    return { regions: [], removedLines: [], pageLabels: document.pages.map(() => null) };
  }

  const stats = documentStats(document);
  const tolerance = REPEATED_BASELINE_TOLERANCE_FACTOR * stats.lineHeight;

  const groups = new Map<string, Candidate[]>();
  const edgeCandidates: Candidate[] = [];
  const flowCandidates: Candidate[] = [];
  const numberedEdges: Candidate[] = [];
  const singleLinePages = new Set<number>();
  let pagesWithText = 0;
  document.pages.forEach((page, index) => {
    const lines = groupLines(page);
    if (lines.length > 0) pagesWithText++;
    if (lines.length <= 1) singleLinePages.add(index);
    // E8-T03 (fatia 3): the lines of this page die with it — only the
    // candidates keep a reference to the few lines that may still be removed.
    for (const candidate of candidatesOfPage(lines, index, stats.bodyFontSize, stats.lineHeight)) {
      if (candidate.band === "flow") {
        flowCandidates.push(candidate);
        continue;
      }
      edgeCandidates.push(candidate);
      if (candidate.oversized) continue;
      if (candidate.numbered || candidate.edgeFolio) numberedEdges.push(candidate);
      const key = `${candidate.band}|${candidate.signature}`;
      const bucket = groups.get(key);
      if (bucket === undefined) groups.set(key, [candidate]);
      else bucket.push(candidate);
    }
  });
  if (pagesWithText === 0) {
    return { regions: [], removedLines: [], pageLabels: document.pages.map(() => null) };
  }

  const minimum = Math.max(REPEATED_MIN_PAGES, Math.ceil(REPEATED_MIN_PAGE_SHARE * pagesWithText));

  const regions: RepeatedRegion[] = [];
  const removedLines: RemovedLine[] = [];
  for (const bucket of groups.values()) {
    const cluster = stableCluster(bucket, tolerance);
    if (cluster.length < minimum) continue;
    acceptRegion((bucket[0] as Candidate).band, cluster, regions, removedLines, false);
  }
  // REV-T03: running lines whose folio proves them, whatever their text.
  const signatureRemoved = new Set(removedLines.map((entry) => entry.line));
  const anchors: FolioAnchor[] = [];
  for (const { line, occurrence } of removedLines) {
    if (occurrence.pageLabel === null) continue;
    anchors.push({
      bottom: line.bottom,
      key: folioKey(false, Number(occurrence.pageLabel), occurrence.page),
    });
  }
  acceptFolioRegions(
    edgeCandidates.filter((candidate) => !signatureRemoved.has(candidate.line)),
    minimum,
    tolerance,
    anchors,
    regions,
    removedLines,
  );
  // An edge folio whose baseline wanders (a chapter opening pushes it down)
  // or whose decoration defeats the signature (a journal foot) can not
  // cluster like a running head: the sequence picks up the numbered edges
  // the edge pass left behind — except on a page whose only line it is,
  // which no region may ever empty.
  const removedLineSet = new Set(removedLines.map((entry) => entry.line));
  for (const candidate of numberedEdges) {
    if (singleLinePages.has(candidate.page)) continue;
    if (!removedLineSet.has(candidate.line)) flowCandidates.push({ ...candidate, band: "flow" });
  }
  for (const run of flowRuns(flowCandidates, minimum)) {
    acceptRegion("flow", run, regions, removedLines, true);
  }
  regions.sort(compareRegions);
  removedLines.sort((a, b) => a.page - b.page);

  // A foot carries the printed number of its page; a numbered head only fills
  // the pages where no foot could (regions come out top first, so the foot
  // wins every page that has one).
  const pageLabels: (string | null)[] = document.pages.map(() => null);
  for (const { occurrence } of removedLines) {
    if (occurrence.pageLabel !== null) pageLabels[occurrence.page] = occurrence.pageLabel;
  }

  return { regions, removedLines, pageLabels };
}

/** Repeated regions of a document, empty when there is nothing to remove. */
export function detectRepeatedRegions(document: RawDocument): RepeatedRegion[] {
  return analyze(document).regions;
}

/**
 * The document without its repeated regions, plus what was taken out. Called
 * once per entry point (`documentParagraphs`, `buildBook`, the eval text) —
 * never feed the returned document back into the extractor.
 */
export function stripRepeatedRegions(document: RawDocument): StrippedDocument {
  const { regions, removedLines, pageLabels } = analyze(document);
  const drop = new Set<RawTextItem>();
  for (const { line } of removedLines) {
    for (const item of line.items) drop.add(item);
  }
  const pages = document.pages.map((page) => ({
    ...page,
    items: page.items.filter((item) => !drop.has(item)),
  }));
  const seams: number[][] = document.pages.map(() => []);
  for (const { page, line } of removedLines) {
    const kept = pages[page]?.items ?? [];
    const textAbove = kept.some(
      (item) => item.text.trim() !== "" && item.y + item.height <= line.top,
    );
    const textBelow = kept.some((item) => item.text.trim() !== "" && item.y >= line.bottom);
    if (textAbove && textBelow) seams[page]?.push(line.bottom);
  }
  return {
    document: { ...document, pages },
    regions,
    removed: removedLines.map(({ occurrence }) => occurrence),
    pageLabels,
    seams,
  };
}
