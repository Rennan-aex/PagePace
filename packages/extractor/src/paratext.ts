import type { BlockKind, BlockRole } from "@pagepace/schema";

/**
 * Printed table of contents, back-of-book index, lists of figures and tables,
 * back-cover praise and "other books by the author" (REV-T05, ADR-125).
 *
 * Marks the blocks the dynamic reader must skip with the `toc`, `index`,
 * `figure_list` or `promo` role (schema 1.4.0, ADR-122). The text stays in the
 * book: only the role changes. Signals, all text-only (the `Block` carries no
 * font size or position on the line):
 *
 * - **Section title:** a heading (or a short block standing alone) whose whole
 *   text is one of `SECTION_TITLES` ("Contents", "Sumário", "Index", "List of
 *   figures", "Praise for the book", "Also by"...) opens the section, on the
 *   first or last `matterPages(pageCount)` pages only.
 * - **Entries (toc, index, figure_list):** after the title the section goes on
 *   while the blocks look like entries: a dot leader with a folio, a folio
 *   (arabic, lowercase roman or a range) at the end of a short block, folios
 *   dense in a block the line grouping glued together, or a short label with
 *   no sentence end (an author's name, "Part I"), or the first half of an
 *   entry cut in two (short, no sentence end, an entry right after). The
 *   first block that is none of these (a prose paragraph, a heading without a folio) closes it,
 *   and so does `SECTION_MAX_PAGES`.
 * - **Promo:** praise and "also by" pages are prose, so every block up to the
 *   next heading (within `PROMO_MAX_PAGES`) belongs to the section.
 * - **No title:** a run of at least `DOT_LEADER_MIN_RUN` blocks in a row, each
 *   an entry with a dot leader, is a table of contents.
 *
 * Blocks that already carry a role (credits, REV-T04) keep it. Known misses:
 * a table of contents with no title and no dot leaders; an index whose title
 * was glued to its first entry. Pure and deterministic.
 */

/** Share of the page count, at each end, where these sections may sit. */
export const MATTER_SHARE = 0.25;
/** Most pages, at each end, where these sections may sit. */
export const MATTER_MAX_PAGES = 40;
/** Most pages an entry section (toc, index, lists) runs past its title page. */
export const SECTION_MAX_PAGES = 30;
/** Most pages a promo section runs past its title page. */
export const PROMO_MAX_PAGES = 3;
/** Most words of a block that ends with a folio and is still one entry. */
export const ENTRY_MAX_WORDS = 25;
/** Most words of a label between entries (an author's name, "Part I"). */
export const LABEL_MAX_WORDS = 8;
/** Most words of a label that ends with a period ("Part I."). */
export const LABEL_PERIOD_MAX_WORDS = 3;
/** Folios per word above which a long block is several entries glued together. */
export const FOLIO_DENSITY = 0.08;
/** Fewest entries with a dot leader, in a row, that make a table of contents with no title. */
export const DOT_LEADER_MIN_RUN = 3;
/** Most words of a section title written as a plain block (not a heading). */
const TITLE_MAX_WORDS = 6;

/** Section titles, matched against the whole block text (case and accents folded). */
export const SECTION_TITLES: ReadonlyArray<{ role: BlockRole; title: RegExp }> = [
  {
    role: "toc",
    title:
      /^(?:(?:table of )?contents|sumario|indice(?: geral)?|conteudo|contenido|table des matieres|sommaire)$/u,
  },
  {
    role: "index",
    title:
      /^(?:(?:general |subject |name |author )?index(?: of (?:names|subjects|authors))?|indice (?:remissivo|onomastico|analitico|de assuntos|de nomes)|indice remissivo e onomastico)$/u,
  },
  {
    role: "figure_list",
    title:
      /^(?:list of (?:figures|tables|illustrations|plates|maps|charts)(?: and (?:figures|tables|illustrations))?|lista de (?:figuras|tabelas|ilustracoes|quadros|graficos|mapas)(?: e (?:figuras|tabelas|quadros|graficos))?)$/u,
  },
  {
    role: "promo",
    title:
      /^(?:(?:advance )?praise for (?:the |this )?(?:book|novel|\S+(?: \S+){0,6})|advance praise|elogios (?:a|ao|para|para o|para a) .{1,60}|o que (?:disseram|dizem) (?:sobre|de) .{1,60}|also by .{1,60}|other books by .{1,60}|books by the (?:same )?author|by the same author|do mesmo autor|da mesma autora|(?:outros|outras) (?:livros|obras|titulos) (?:do|da|de) .{1,60}|outras obras|obras d[oa] autora?)$/u,
  },
];

/** Kinds the dynamic reader reads: the only ones worth a role. */
const MARKABLE_KINDS: ReadonlySet<BlockKind> = new Set<BlockKind>([
  "heading",
  "paragraph",
  "blockquote",
  "epigraph",
  "list_item",
]);

/** A folio: arabic page number or range, or a lowercase roman numeral. */
const FOLIO_TOKEN =
  /^(?:\d{1,4}(?:[-–]\d{1,4})?|(?=[ivxlc]+$)c{0,3}(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3}))$/u;
/** A dot leader (three dots or more, spaced or not, or ellipses) before a folio at the end. */
const DOT_LEADER_ENTRY = /(?:(?:\.\s?){3,}|…{2,}|(?:·\s?){3,})\s*(?:\d{1,4}|[ivxlc]{1,7})\s*$/u;
/** Sentence end at the end of a block. */
const SENTENCE_END = /[.!?…]["'”’)]*\s*$/u;
/** Punctuation around a token that a folio can carry (`12,` `(xiv)`). */
const TOKEN_EDGES = /^[([{"'“‘]+|[)\]}"'”’,.;:]+$/gu;

export interface ParatextBlockLike {
  kind: BlockKind;
  /** The block's text (runs joined). */
  text: string;
  /** 0-based page where the block starts. */
  page: number;
  /** Role already set (credits); such a block keeps it. */
  role?: BlockRole | undefined;
}

/** Pages at each end of a document of `pageCount` pages. */
export function matterPages(pageCount: number): number {
  return Math.max(1, Math.min(MATTER_MAX_PAGES, Math.ceil(pageCount * MATTER_SHARE)));
}

function words(text: string): string[] {
  const trimmed = text.trim();
  return trimmed === "" ? [] : trimmed.split(/\s+/u);
}

function isFolio(token: string): boolean {
  const bare = token.replace(TOKEN_EDGES, "");
  return bare !== "" && FOLIO_TOKEN.test(bare);
}

/** Lower case, accents folded, spaces collapsed, edge punctuation dropped. */
function titleKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/gu, " ")
    .replace(/^[\s.:–—-]+|[\s.:–—-]+$/gu, "");
}

/** The role a section title opens, or `null` when the block is not one. */
export function sectionTitleRole(kind: BlockKind, text: string): BlockRole | null {
  if (kind !== "heading" && kind !== "paragraph") return null;
  if (kind === "paragraph" && words(text).length > TITLE_MAX_WORDS) return null;
  const key = titleKey(text);
  for (const { role, title } of SECTION_TITLES) if (title.test(key)) return role;
  return null;
}

/** Is this block a table-of-contents entry with a dot leader? */
export function isDotLeaderEntry(text: string): boolean {
  return DOT_LEADER_ENTRY.test(text);
}

/**
 * Is this block one entry (or several glued) of a toc, index or list: a dot
 * leader, a folio at the end of a short block, or dense folios?
 */
export function isEntryText(text: string): boolean {
  if (isDotLeaderEntry(text)) return true;
  const tokens = words(text);
  if (tokens.length < 2) return false;
  const last = tokens[tokens.length - 1] ?? "";
  if (isFolio(last) && tokens.length <= ENTRY_MAX_WORDS) return true;
  // An index entry often lists folios after commas: "Descartes, 5, 12–14".
  // Entries glued by the line grouping ("Metaphysics 31 The question of being")
  // need one folio when no sentence ends the block, two otherwise.
  const folios = tokens.filter(isFolio).length;
  const needed = SENTENCE_END.test(text) ? 2 : 1;
  return folios >= needed && folios / tokens.length >= FOLIO_DENSITY;
}

/** A short label between entries: an author's name, "Part I. Chapters". */
function isLabelText(text: string): boolean {
  const count = words(text).length;
  if (count === 0 || count > LABEL_MAX_WORDS) return false;
  // "Part I." may end with a period; a longer line that does is a sentence.
  return !SENTENCE_END.test(text) || (count <= LABEL_PERIOD_MAX_WORDS && /\.\s*$/u.test(text));
}

/**
 * Is this block the first half of an entry the line grouping cut in two
 * ("1 The teaching of philosophy between the" + "pedagogical question 19")?
 * It must be short, end no sentence, and the next readable block must be an
 * entry. A heading qualifies too: a title in capitals often comes out as one.
 */
function isWrappedEntryStart(text: string, next: ParatextBlockLike | undefined): boolean {
  const count = words(text).length;
  if (count === 0 || count > ENTRY_MAX_WORDS || SENTENCE_END.test(text)) return false;
  return next !== undefined && isEntryText(next.text);
}

/** The next block the dynamic reader would read, after `index`. */
function nextMarkable(
  blocks: readonly ParatextBlockLike[],
  index: number,
): ParatextBlockLike | undefined {
  for (let next = index + 1; next < blocks.length; next++) {
    const block = blocks[next];
    if (block !== undefined && MARKABLE_KINDS.has(block.kind)) return block;
  }
  return undefined;
}

/**
 * The role of each block that leaves the dynamic reader as toc, index, list
 * of figures or promo. Blocks with a role already are left out.
 */
export function paratextRoles(
  blocks: readonly ParatextBlockLike[],
  pageCount: number,
): Map<number, BlockRole> {
  const edge = matterPages(pageCount);
  const inMatter = (page: number): boolean => page < edge || page >= pageCount - edge;
  const roles = new Map<number, BlockRole>();
  const mark = (index: number, role: BlockRole): void => {
    const block = blocks[index];
    if (block === undefined || block.role !== undefined || !MARKABLE_KINDS.has(block.kind)) return;
    roles.set(index, role);
  };

  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index];
    if (block === undefined || !inMatter(block.page)) continue;
    const role = sectionTitleRole(block.kind, block.text);
    if (role === null) continue;
    mark(index, role);
    const lastPage = block.page + (role === "promo" ? PROMO_MAX_PAGES : SECTION_MAX_PAGES);
    let next = index + 1;
    for (; next < blocks.length; next++) {
      const candidate = blocks[next];
      if (candidate === undefined || candidate.page > lastPage) break;
      if (!MARKABLE_KINDS.has(candidate.kind)) continue;
      if (role === "promo") {
        if (candidate.kind === "heading") break;
      } else if (!isEntryText(candidate.text)) {
        const label = candidate.kind !== "heading" && isLabelText(candidate.text);
        if (!label && !isWrappedEntryStart(candidate.text, nextMarkable(blocks, next))) break;
      }
      mark(next, role);
    }
    index = next - 1;
  }

  // A table of contents with no title: dot-leader entries in a row.
  let runStart = -1;
  const closeRun = (end: number): void => {
    if (runStart >= 0 && end - runStart >= DOT_LEADER_MIN_RUN) {
      for (let index = runStart; index < end; index++) if (!roles.has(index)) mark(index, "toc");
    }
    runStart = -1;
  };
  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index];
    const entry =
      block !== undefined &&
      inMatter(block.page) &&
      MARKABLE_KINDS.has(block.kind) &&
      isDotLeaderEntry(block.text);
    if (entry) {
      if (runStart < 0) runStart = index;
    } else closeRun(index);
  }
  closeRun(blocks.length);
  return roles;
}
