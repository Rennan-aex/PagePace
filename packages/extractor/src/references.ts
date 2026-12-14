import { normalizeSectionTitle } from "./endnotes";
import type { HeadingDecision } from "./headings";
import type { JoinedParagraph } from "./pagejoin";
import { lineText } from "./spaces";

/**
 * Bibliographic references (E5-T06 — REQ-EXT-08/19, layer 4 "semântica").
 *
 * A book gathers its bibliography under a title of its own — `References`,
 * `Bibliography`, `Works Cited`, `Referências`, `Bibliografia`, `Obras
 * citadas` — matched by **exact normalized equality** the same way the
 * endnote pass matches its own lexicon (`normalizeSectionTitle`, shared):
 * the title has to be the word itself, so "References in Everyday Life" is
 * a chapter, not a section.
 *
 * Inside the section, the paragraphs that follow the title become
 * `reference` blocks. An entry has to **open like a reference**
 * (`opensLikeReference`): a bracketed label (`[1]`, `[12b]`), a year
 * (`(2020)`, `2019,` — author-date style) or an upper-case letter, a digit
 * or an opening quote (the author, or a numbered entry of the numeric
 * style). The section closes at the first paragraph that fails that shape
 * and at the first heading; the title itself is never a reference.
 *
 * The section title is the evidence — the layout of an entry is too varied
 * to open a section on its own (a hanging indent, the "recuo deslocado" of
 * the typeset bibliography, looks like a shallow list to E5-T05 and like a
 * quote when it grows). So the indent neither opens nor closes the section;
 * inside it, `reference` simply outranks every other kind in `buildBook`,
 * including the foot-region note of E5-T01 (a numbered entry set smaller
 * than the body reads as a footnote to that pass — the backlog audit of
 * 2026-10-16 measured exactly that).
 *
 * Hanging indent (REV-T08): the paragraph layer reads the recuo deslocado
 * backwards — the indented wrap line looks like a new paragraph — so an
 * entry comes out cut in two or three paragraphs. Inside the section, a
 * paragraph whose every line sits to the right of the first line of the
 * entry before it (by `HANGING_INDENT_MIN_EM` to `HANGING_INDENT_MAX_EM`
 * em, same page, same band; a margin number is never an entry start) is
 * that entry's continuation:
 * `continuation: true`, and `mergeReferenceContinuations` glues it back so
 * the whole entry is one `reference` block.
 *
 * Known limits: a bibliography with no titled section is not detected; a
 * continuation at the top of the next page is not glued (the entry start
 * is measured on its own page); an entry split by the paragraph layer
 * without a hanging indent closes the section early; a genuine footnote standing inside the
 * section is read as a reference; and a title the lexicon does not hold
 * ("Literaturverzeichnis", "Fuentes") opens nothing. Deterministic: same
 * paragraphs, same decisions.
 */

/** Section titles, normalized (NFC, lowercase): a title has to equal one of them. */
export const REFERENCE_SECTION_TITLES = [
  "references",
  "bibliography",
  "works cited",
  "referências",
  "bibliografia",
  "obras citadas",
  // REV-T08: the reading list that follows the references in a textbook
  // chapter is a section of the same kind.
  "further reading",
  "suggested reading",
  "suggested readings",
  "recommended reading",
  "recommended readings",
  "additional reading",
  "referências bibliográficas",
  "leituras recomendadas",
  "leitura recomendada",
  "leituras complementares",
  "leitura complementar",
  "sugestões de leitura",
  "bibliografia recomendada",
  "bibliografia complementar",
] as const;

/** Bracketed entry label (`[1]`, `[12b]`) that opens a numbered reference. */
export const REFERENCE_BRACKET_LABEL = /^\[[0-9]{1,4}[a-z]?\]/;

/** A year opening an author-date reference (`(2020) …`, `2019, …`). */
export const REFERENCE_YEAR_OPENING = /^\(?(?:1[5-9]|20)[0-9]{2}[a-z]?\)?[.,\s]/;

/** First character of an entry: an upper-case letter, a digit or an opening quote. */
export const REFERENCE_OPENING = /^[\p{Lu}\p{N}"'“‘«]/u;

/** Smallest indent of a hanging-indent wrap line, in em of the entry's first line. */
export const HANGING_INDENT_MIN_EM = 0.5;

/** Largest indent of a hanging-indent wrap line, in em (deeper is a quote or a table). */
export const HANGING_INDENT_MAX_EM = 5;

/** One decision per input paragraph, in the same order. */
export interface ReferenceDecision {
  reference: boolean;
  /** REV-T08: the paragraph is the hanging-indent wrap of the entry before it. */
  continuation?: true;
}

/** Everything the decision needs from the document, measured once. */
export interface ReferenceContext {
  /** Heading decisions of the same paragraphs (the output of `detectHeadings`). */
  headings: readonly HeadingDecision[];
  /**
   * REV-T08: margin-number decisions of the same paragraphs (E5-T07), when
   * known. A margin number is never the start of an entry, so the line that
   * follows it is never read as its hanging-indent wrap.
   */
  marginRefs?: readonly { marginRef: boolean }[];
}

const NOT_A_REFERENCE: ReferenceDecision = { reference: false };

/** Whether the first line of a paragraph opens the way a bibliography entry opens. */
export function opensLikeReference(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed === "") return false;
  return (
    REFERENCE_BRACKET_LABEL.test(trimmed) ||
    REFERENCE_YEAR_OPENING.test(trimmed) ||
    REFERENCE_OPENING.test(trimmed)
  );
}

function isSectionTitle(paragraph: JoinedParagraph): boolean {
  const first = paragraph.lines[0];
  if (first === undefined) return false;
  const title = normalizeSectionTitle(lineText(first.items));
  return (REFERENCE_SECTION_TITLES as readonly string[]).includes(title);
}

/**
 * One decision per paragraph: which paragraphs are bibliography entries. A
 * title opens the section (even one the pass is already inside — a second
 * "References" starts it again), the entry-shaped paragraphs that follow
 * belong to it, and the first heading or the first paragraph that does not
 * open like an entry closes it. The title is never a reference.
 * Deterministic: same paragraphs, same decisions.
 */
export function detectReferences(
  paragraphs: readonly JoinedParagraph[],
  context: ReferenceContext,
): ReferenceDecision[] {
  let inSection = false;
  /** The paragraph that opened the current entry (a continuation does not). */
  let entry: JoinedParagraph | undefined;
  return paragraphs.map((paragraph, index) => {
    if (isSectionTitle(paragraph)) {
      inSection = true;
      entry = undefined;
      return NOT_A_REFERENCE;
    }
    if (!inSection) return NOT_A_REFERENCE;
    if (context.headings[index]?.heading === true) {
      inSection = false;
      return NOT_A_REFERENCE;
    }
    if (entry !== undefined && hangsFrom(paragraph, entry)) {
      return { reference: true, continuation: true };
    }
    const first = paragraph.lines[0];
    const text = first === undefined ? "" : lineText(first.items);
    if (!opensLikeReference(text)) {
      inSection = false;
      return NOT_A_REFERENCE;
    }
    entry = context.marginRefs?.[index]?.marginRef === true ? undefined : paragraph;
    return { reference: true };
  });
}

/**
 * Whether every line of `paragraph` sits in the hanging indent of `entry`:
 * same page and band as the entry's last line, and to the right of the
 * entry's first line by `HANGING_INDENT_MIN_EM` to `HANGING_INDENT_MAX_EM`.
 */
function hangsFrom(paragraph: JoinedParagraph, entry: JoinedParagraph): boolean {
  const start = entry.lines[0];
  if (start === undefined || paragraph.lines.length === 0) return false;
  if (paragraph.pageFrom !== entry.pageTo || paragraph.pageTo !== paragraph.pageFrom) return false;
  const em = start.fontSize > 0 ? start.fontSize : 1;
  return paragraph.lines.every((line) => {
    if (line.band !== start.band || line.side !== start.side) return false;
    const indent = (line.x - start.x) / em;
    return indent >= HANGING_INDENT_MIN_EM && indent <= HANGING_INDENT_MAX_EM;
  });
}

/** Paragraphs after {@link mergeReferenceContinuations}, with the survivors' old indices. */
export interface MergedReferences {
  paragraphs: JoinedParagraph[];
  /** `sources[i]` is the index, in the input, of the paragraph that became `paragraphs[i]`. */
  sources: number[];
  /** The decisions of the surviving paragraphs (no `continuation` left). */
  decisions: ReferenceDecision[];
}

/**
 * Glues every `continuation` paragraph onto the entry before it (REV-T08):
 * the lines are appended in order and the page span grows, so the whole
 * entry reads as one paragraph — one `reference` block. Every other
 * paragraph passes through untouched. Deterministic.
 */
export function mergeReferenceContinuations(
  paragraphs: readonly JoinedParagraph[],
  decisions: readonly ReferenceDecision[],
): MergedReferences {
  const merged: JoinedParagraph[] = [];
  const sources: number[] = [];
  const kept: ReferenceDecision[] = [];
  for (const [index, paragraph] of paragraphs.entries()) {
    const decision = decisions[index] ?? NOT_A_REFERENCE;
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
    kept.push(decision.continuation === true ? { reference: decision.reference } : decision);
  }
  return { paragraphs: merged, sources, decisions: kept };
}
