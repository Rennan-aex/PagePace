import type { PageMeasure } from "./headings";
import type { TextLine } from "./lines";
import type { JoinedParagraph } from "./pagejoin";
import { QUOTE_MIN_INDENT_EM } from "./quotes";
import { lineText } from "./spaces";

/**
 * Lists (E5-T05 — layer 4 "semântica").
 *
 * A paragraph is a **list item** when its first line opens with a marker — a
 * bullet (`•`, `-`, `*`) or a number/letter label (`1.`, `2)`, `(3)`, `(a)`)
 * followed by a space (`LIST_MARKER`, the same shapes the heading gate
 * refuses so a title like `1. Introduction` stays body-adjacent). The marker
 * is enough on its own: a bullet inside an indented quote is still a list
 * item, so a marked item outranks the quote pass (E5-T04) in `buildBook`.
 *
 * A dash of dialogue never opens an item (backlog 3A): `— Rom, rom, rom! —
 * ronronou ele.` (n1-pt-sofia) is spoken prose, and the em/en dash is the
 * speech mark the typesetter prints, not a bullet — the marker list keeps
 * the hyphen `-`, which is the printed bullet, and drops `–—`.
 *
 * The hyphen itself is the speech mark of many Portuguese books set without
 * the em dash (REV-T07, ADR-126: 585 "items" in one novel). A paragraph that
 * opens with `- ` is **dialogue**, not a list, when its first line starts
 * flush with the text area (a printed list sits in a recuo) and either
 * (a) it wraps and every line stays flush (a wrapped item hangs under its
 * text), (b) it carries a second dash between spaces — the speech tag of
 * `- Você está louco - limitei-me a dizer` — or (c) it touches another
 * dialogue paragraph in a run of flush hyphen paragraphs. A lone flush
 * `- item` with none of these keeps the list reading — unless the book
 * itself speaks with the hyphen (`DIALOGUE_BOOK_MIN_SIGNALS`), where every
 * `- ` paragraph is a speech.
 *
 * A second, weaker rule reads **indent alone**: every line of the block sits
 * between `LIST_MIN_INDENT_EM` and the block-quote gate
 * (`QUOTE_MIN_INDENT_EM`) away from the page's left edge — the shallow recuo
 * of a hanging list, one step below the recuo of a block quote. A first-line
 * only indent never counts (the continuation lines sit flush left, so the
 * minimum indent is 0). Accepted by the indent alone the item carries
 * `flags: ["uncertain-list"]` and the reduced `LIST_UNCERTAIN_CONFIDENCE`
 * (ARCHITECTURE decision 6).
 *
 * Known limits: a marker on the second line (a wrapped item whose first line
 * has no marker) is not a list; lettered items with a period (`iv.`, `A.`)
 * are not markers (initials in prose would be false positives); a list that
 * crosses pages is judged by the page it starts on; and a numbered item set
 * smaller than the body inside the page foot can still read as a footnote
 * (E5-T01 owns that region first).
 */

/** Minimum left inset (fraction of the line's font size) of an indent-only list item. */
export const LIST_MIN_INDENT_EM = 0.8;
/** Flag of a list item accepted by the indent rule alone. */
export const UNCERTAIN_LIST_FLAG = "uncertain-list";
/** Reduced confidence of a block carrying `UNCERTAIN_LIST_FLAG`. */
export const LIST_UNCERTAIN_CONFIDENCE = 0.7;

/** Bullets and list numbers (`•`, `-`, `*`, `1.`, `2)`, `(3)`) that open a list item. */
export const LIST_MARKER = /^(?:[-•‣◦▪*·]|\(?\w{1,2}\)|\d{1,3}[.)])\s+/;

/** One decision per input paragraph, in the same order. */
export interface ListDecision {
  list: boolean;
  /** Only when `list` is true: the item opens with a marker or a number. */
  marked: boolean;
  /** Only when `list` is true: accepted by the indent rule alone. */
  uncertain: boolean;
}

/** Everything the decision needs from the document, measured once. */
export interface ListContext {
  /** Text area each paragraph is judged against, in paragraph order (E6-T04): the band it starts in — a column of a two-column page or the full-width strip — or its page's text area. */
  measures: readonly PageMeasure[];
}

/** Fewest flush hyphen paragraphs with a dialogue signal that make the hyphen a book's speech mark. */
export const DIALOGUE_BOOK_MIN_SIGNALS = 3;
/** A paragraph that opens with a hyphen and a space. */
const HYPHEN_OPENING = /^-\s/;
/** A second dash between spaces, past the opening one: the speech tag of a line of dialogue. */
const SPEECH_TAG = /\s[-–—],?\s/;
/** A sentence that ends inside the text, with more text after it: prose, not a list entry. */
const INNER_SENTENCE_END = /[.!?…]["”»]?\s+\S/u;

const NOT_A_LIST: ListDecision = { list: false, marked: false, uncertain: false };

/** Smallest left inset of the block's lines, in em (fraction of each line's font size). */
function minIndentEmOf(lines: readonly TextLine[], measure: PageMeasure): number {
  let minIndentEm = Number.POSITIVE_INFINITY;
  for (const line of lines) {
    if (line.fontSize <= 0) continue;
    minIndentEm = Math.min(minIndentEm, (line.x - measure.left) / line.fontSize);
  }
  return Number.isFinite(minIndentEm) ? minIndentEm : 0;
}

/**
 * One decision per paragraph: which paragraphs are list items. Deterministic
 * — same paragraphs and context, same decisions.
 */
export function detectLists(
  paragraphs: readonly JoinedParagraph[],
  context: ListContext,
): ListDecision[] {
  const dialogue = detectHyphenDialogue(paragraphs, context);
  return paragraphs.map((paragraph, index) => {
    if (dialogue[index] === true) return NOT_A_LIST;
    const first = paragraph.lines[0] as TextLine;
    if (LIST_MARKER.test(lineText(first.items))) {
      return { list: true, marked: true, uncertain: false };
    }
    const measure = context.measures[index] ?? { left: 0, right: 0, width: 0 };
    const minIndentEm = minIndentEmOf(paragraph.lines, measure);
    if (minIndentEm >= LIST_MIN_INDENT_EM && minIndentEm < QUOTE_MIN_INDENT_EM) {
      return { list: true, marked: false, uncertain: true };
    }
    return NOT_A_LIST;
  });
}

/**
 * Which paragraphs are hyphen dialogue (REV-T07). A flush `- ` paragraph
 * with a signal of its own — flush wrapped lines or a speech tag — is a
 * speech. In a **dialogue book** (at least `DIALOGUE_BOOK_MIN_SIGNALS`
 * signals, on at least half of the flush `- ` paragraphs) the hyphen is the
 * book's speech mark, so every flush `- ` paragraph is a speech, and so is an
 * indented one — a story told inside the story — that carries a speech tag
 * or more than one sentence, or stands alone; two or more short indented
 * `- ` entries with neither are still a printed list. Finally a run of consecutive `- ` paragraphs is
 * judged as one: one speech in it makes all of it dialogue (rule c).
 */
function detectHyphenDialogue(
  paragraphs: readonly JoinedParagraph[],
  context: ListContext,
): boolean[] {
  const facts = paragraphs.map((paragraph, index) => {
    const first = paragraph.lines[0] as TextLine;
    const hyphen = HYPHEN_OPENING.test(lineText(first.items));
    if (!hyphen) return { hyphen, flush: false, prose: false, signal: false };
    const measure = context.measures[index] ?? { left: 0, right: 0, width: 0 };
    const isFlush = (line: TextLine) => minIndentEmOf([line], measure) < LIST_MIN_INDENT_EM;
    const flush = isFlush(first);
    const wrapsFlush = paragraph.lines.length > 1 && paragraph.lines.every(isFlush);
    const text = paragraph.lines
      .map((line) => lineText(line.items))
      .join(" ")
      .slice(2);
    const tag = SPEECH_TAG.test(text);
    const prose = tag || INNER_SENTENCE_END.test(text);
    return { hyphen, flush, prose, signal: flush && (wrapsFlush || tag) };
  });
  const flushCount = facts.filter((fact) => fact.hyphen && fact.flush).length;
  const signalCount = facts.filter((fact) => fact.signal).length;
  const dialogueBook = signalCount >= DIALOGUE_BOOK_MIN_SIGNALS && 2 * signalCount >= flushCount;
  const dialogue = facts.map(
    (fact) => fact.signal || (dialogueBook && fact.hyphen && (fact.flush || fact.prose)),
  );
  let start = 0;
  while (start < facts.length) {
    if (!facts[start]?.hyphen) {
      start++;
      continue;
    }
    let end = start;
    while (end + 1 < facts.length && facts[end + 1]?.hyphen) end++;
    // A lone `- ` paragraph of a dialogue book is a speech: a printed list
    // has at least two entries.
    const lone = dialogueBook && end === start;
    if (lone || dialogue.slice(start, end + 1).some(Boolean)) dialogue.fill(true, start, end + 1);
    start = end + 1;
  }
  return dialogue;
}
