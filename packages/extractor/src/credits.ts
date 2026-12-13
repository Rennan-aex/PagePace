import type { BlockKind } from "@pagepace/schema";

/**
 * Credits, copyright, licence, ISBN and catalogue card (REV-T04, ADR-124).
 *
 * Marks the blocks the dynamic reader must skip with the `credits` role
 * (schema 1.4.0, ADR-122). The text never leaves the book: only the role
 * changes. Signals, all text-only (the `Block` carries no font size):
 *
 * - **Position:** only the edge pages of the document — the first and the
 *   last `edgePages(pageCount)` pages (`CREDITS_EDGE_SHARE` of the book,
 *   between 1 and `CREDITS_EDGE_MAX_PAGES`). A 10-page article has one page
 *   per edge, a 300-page book has eight.
 * - **Markers:** `CREDITS_MARKERS` (©, copyright, ISBN, a line opening with "doi:", CIP, "all rights
 *   reserved", "direitos reservados", Creative Commons, arXiv stamp, received
 *   / accepted dates, "how to cite", contact e-mail...). A block is credits
 *   when it *opens* with a marker (or, on the front edge, with an
 *   institution: the affiliation line) and is short
 *   (`CREDITS_ANCHORED_MAX_WORDS`; `CREDITS_HEADING_MAX_WORDS` for a heading,
 *   so a stamp glued to body text stays), when it holds two
 *   different markers at any length (the copyright paragraph), or when it
 *   holds one marker and is very short (`CREDITS_LOOSE_MAX_WORDS`, not a
 *   heading — the title of an article may carry its DOI).
 * - **Title page:** in a book (the first credits page is not the first page)
 *   the pages before the first credits page are the cover, the half title
 *   and the title page when every block on them is short
 *   (`TITLE_PAGE_MAX_WORDS`) and none ends a sentence.
 *
 * Known misses: the journal name alone ("Article"), a DOI glued to the
 * article title by the line grouping, the printed table of contents (REV-T05)
 * and an affiliation split over two blocks whose second half carries no
 * marker. An "also by the author" page in front of the copyright page passes
 * the title-page test and gets `credits`, not `promo` (out of the reader
 * either way).
 */

/** Share of the page count at each edge where credits may sit. */
export const CREDITS_EDGE_SHARE = 0.1;
/** Most pages, at each edge, where credits may sit. */
export const CREDITS_EDGE_MAX_PAGES = 8;
/** Most words of a block that opens with a marker. */
export const CREDITS_ANCHORED_MAX_WORDS = 60;
/** Most words of a heading that opens with a marker (an arXiv stamp, "Copyright"). */
export const CREDITS_HEADING_MAX_WORDS = 12;
/** Most words of a block with a single marker anywhere (not at its start). */
export const CREDITS_LOOSE_MAX_WORDS = 25;
/** Most words of any block of a title page. */
export const TITLE_PAGE_MAX_WORDS = 40;

/** Kinds the dynamic reader reads: the only ones worth a role. */
const MARKABLE_KINDS: ReadonlySet<BlockKind> = new Set<BlockKind>([
  "heading",
  "paragraph",
  "blockquote",
  "epigraph",
  "list_item",
]);

/**
 * The credits markers, one entry per kind of evidence: two different entries
 * in one block count as two markers; the same entry twice counts once.
 */
export const CREDITS_MARKERS: readonly RegExp[] = [
  /©|\bcopyright\b/iu,
  /\bISBN\b|\bISSN\b|\bCIP\b/u,
  /^doi\s*:\s*10\./iu,
  /\ball rights reserved\b|\bdireitos reservados\b|\breservados todos os direitos\b/iu,
  /\bcreative commons\b|\bCC[ -]BY\b|\bCC0\b|\blicen[cs]ed under\b|\blicenciad[oa] (?:sob|com)\b/iu,
  /\bcatalog(?:a[çc][ãa]o|ing)[ -](?:na|in)[ -]publica(?:[çc][ãa]o|tion)\b|\bficha catalogr[áa]fica\b|\blibrary of congress\b/iu,
  /\barXiv:\s?\d{4}\.\d{4,5}/u,
  /\b(?:received|recebido)\b.{0,60}\b(?:accepted|aceito)\b/iu,
  /^(?:como citar|how to cite|cite this (?:article|book|chapter))\b/iu,
  /^edit(?:ores|or|ora|ors)(?: respons[áa]ve(?:is|l))?\s*:/iu,
  /\bmanuscript no\./iu,
  /\be-?mail\s*:\s*\S+@\S+/iu,
  /\bprinted in\b|\bimpresso no brasil\b|\btypeset in\b|\bcomposto em\b/iu,
];

/** An affiliation line opens with an institution (after an optional note digit). */
const AFFILIATION_START =
  /^(?:\d{1,2}\s+)?(?:the\s+)?(?:universi(?:dade|dad|ty|té|tät)|institut[oe]?|department of|departamento de|faculdade de|faculty of|laborat(?:oire|ory|ório)|cnrs)(?!\p{L})/iu;

/** Sentence end at the end of a block (a title page has none). */
const SENTENCE_END = /[.!?…]["'”’)]*\s*$/u;

export interface CreditsBlockLike {
  kind: BlockKind;
  /** The block's text (runs joined). */
  text: string;
  /** 0-based page where the block starts. */
  page: number;
}

/** Pages at each edge of a document of `pageCount` pages. */
export function edgePages(pageCount: number): number {
  return Math.max(1, Math.min(CREDITS_EDGE_MAX_PAGES, Math.ceil(pageCount * CREDITS_EDGE_SHARE)));
}

function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/u).length;
}

/** How many different credits markers the text holds. */
export function creditsMarkerCount(text: string): number {
  let count = 0;
  for (const marker of CREDITS_MARKERS) if (marker.test(text)) count++;
  return count;
}

/**
 * Does the text open with a credits marker, or with an institution when
 * `affiliation` is allowed (front pages only: at the back an institution
 * opens a reference line, "University Press, 1998")?
 */
function opensWithMarker(text: string, affiliation: boolean): boolean {
  const head = text.trimStart();
  if (affiliation && AFFILIATION_START.test(head)) return true;
  for (const marker of CREDITS_MARKERS) {
    const match = marker.exec(head);
    if (match !== null && match.index === 0) return true;
  }
  return false;
}

/**
 * Is this block, on its own, a credits block? Position is checked apart;
 * `front` says the block sits on the front edge, where affiliations count.
 */
export function isCreditsText(kind: BlockKind, text: string, front = true): boolean {
  if (!MARKABLE_KINDS.has(kind)) return false;
  const words = wordCount(text);
  if (words === 0) return false;
  const anchoredMax = kind === "heading" ? CREDITS_HEADING_MAX_WORDS : CREDITS_ANCHORED_MAX_WORDS;
  if (opensWithMarker(text, front) && words <= anchoredMax) return true;
  const markers = creditsMarkerCount(text);
  if (markers >= 2) return true;
  return markers === 1 && kind !== "heading" && words <= CREDITS_LOOSE_MAX_WORDS;
}

/**
 * Indices of the blocks that get the `credits` role: credits blocks on the
 * edge pages, plus the title pages that come before the first credits page of
 * a book. Pure and deterministic.
 */
export function creditsBlocks(blocks: readonly CreditsBlockLike[], pageCount: number): Set<number> {
  const edge = edgePages(pageCount);
  const inEdge = (page: number): boolean => page < edge || page >= pageCount - edge;
  const marked = new Set<number>();
  for (const [index, block] of blocks.entries()) {
    if (!inEdge(block.page)) continue;
    if (isCreditsText(block.kind, block.text, block.page < edge)) marked.add(index);
  }

  // Title pages: only in front of the first credits page of the front edge,
  // and only when that page is not the first one (an article has no title page).
  let firstCreditsPage = Number.POSITIVE_INFINITY;
  for (const index of marked) {
    const page = blocks[index]?.page ?? Number.POSITIVE_INFINITY;
    if (page < edge) firstCreditsPage = Math.min(firstCreditsPage, page);
  }
  if (Number.isFinite(firstCreditsPage) && firstCreditsPage > 0) {
    const byPage = new Map<number, number[]>();
    for (const [index, block] of blocks.entries()) {
      if (block.page >= firstCreditsPage || !MARKABLE_KINDS.has(block.kind)) continue;
      const list = byPage.get(block.page) ?? [];
      list.push(index);
      byPage.set(block.page, list);
    }
    for (const indices of byPage.values()) {
      const titlePage = indices.every((index) => {
        const text = blocks[index]?.text ?? "";
        return wordCount(text) <= TITLE_PAGE_MAX_WORDS && !SENTENCE_END.test(text);
      });
      if (titlePage) for (const index of indices) marked.add(index);
    }
  }
  return marked;
}
