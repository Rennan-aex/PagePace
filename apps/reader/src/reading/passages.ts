// M2-T01: map the Book text to navigable words and to the three passage kinds
// of the dynamic reader (sentence, paragraph, PagePace page). Pure and
// deterministic: the same Book and options always give the same plan.
import { type Block, type BlockKind, type Book, isOutOfDynamic, type Run } from "@pagepace/schema";
import { type SegmentLang, splitSentences, splitWords } from "@pagepace/segmenter";

export type PassageKind = "sentence" | "paragraph" | "page";

/**
 * Where a PagePace page ends when its word budget runs out mid-sentence
 * (app open question 5, answered: finish the sentence): `"sentence"` finishes the sentence, `"word"` stops
 * exactly at the budget.
 */
export type PageBreak = "sentence" | "word";

export interface PassageOptions {
  /** Words a PagePace page aims for. Positive integer. */
  pageWordBudget?: number;
  pageBreak?: PageBreak;
  /**
   * Also read the blocks marked as paratext (`role`, ADR-122). Only to line up the words of
   * two versions of a book; the dynamic reader always skips them (REV-T06).
   */
  includeParatext?: boolean;
}

export const DEFAULT_PAGE_WORD_BUDGET = 250;
export const DEFAULT_PAGE_BREAK: PageBreak = "sentence";

/** Block kinds the dynamic reader skips (A-015: non-textual content and notes). */
export const SKIPPED_BLOCK_KINDS: ReadonlySet<BlockKind> = new Set<BlockKind>([
  "footnote",
  "reference",
  "caption",
  "figure",
  "table",
  "equation",
  "code",
  "margin_ref",
]);

export interface ReadingWord {
  /** Stable identity: `${blockId}:${wordIndex}`. */
  id: string;
  blockId: string;
  /** Index of the word among the navigable words of its block. */
  wordIndex: number;
  /** Text shown to the reader, with punctuation attached and note calls removed. */
  text: string;
  /** Half-open offsets in the block text (`runs[].text` concatenated). */
  start: number;
  end: number;
  /** 0-based page of the original PDF. */
  page: number;
  /** True when the block spans pages and `page` is estimated from its boxes. */
  pageEstimated: boolean;
}

export interface Passage {
  kind: PassageKind;
  /** Half-open range in `ReadingPlan.words`. */
  startWord: number;
  endWord: number;
}

export interface ReadingPlan {
  bookId: string;
  lang: SegmentLang;
  words: ReadingWord[];
  sentences: Passage[];
  paragraphs: Passage[];
  pages: Passage[];
}

/** The segmenter language for a Book; mixed or unknown books use Portuguese. */
export function segmentLang(book: Book): SegmentLang {
  return book.metadata.language === "en" ? "en" : "pt";
}

interface CleanText {
  text: string;
  /** `map[i]` is the offset in the block text of `text[i]`; `map[text.length]` is the end. */
  map: number[];
}

/** Footnote call markers: superscript runs or bare numbers and note symbols. */
const CALL_MARKER = /^[\s\d\u00b9\u00b2\u00b3\u2070-\u2079*\u2020\u2021\u00a7()[\]]+$/u;

function isNoteCall(run: Run): boolean {
  return run.noteRef !== undefined && (run.sup === true || CALL_MARKER.test(run.text));
}

/** Block text without the characters of note calls, with an offset map back. */
function cleanBlockText(block: Block): CleanText {
  let text = "";
  const map: number[] = [];
  let offset = 0;
  for (const run of block.runs) {
    if (!isNoteCall(run)) {
      for (let i = 0; i < run.text.length; i += 1) map.push(offset + i);
      text += run.text;
    }
    offset += run.text.length;
  }
  map.push(offset);
  return { text, map };
}

/** Share of the block on each of its pages, from the box heights when they match. */
function pageShares(block: Block): number[] {
  const { pageFrom, pageTo, bbox } = block.origin;
  const count = pageTo - pageFrom + 1;
  if (bbox !== undefined && bbox.length === count) {
    const heights = bbox.map((box) => box.height);
    const total = heights.reduce((sum, value) => sum + value, 0);
    if (total > 0) return heights.map((value) => value / total);
  }
  return Array.from({ length: count }, () => 1 / count);
}

function pageOfWord(block: Block, shares: number[], index: number, total: number): number {
  const position = (index + 0.5) / total;
  let accumulated = 0;
  for (let i = 0; i < shares.length; i += 1) {
    accumulated += shares[i] as number;
    if (position < accumulated) return block.origin.pageFrom + i;
  }
  return block.origin.pageTo;
}

interface BlockWords {
  words: ReadingWord[];
  /** Sentence ranges as half-open word indices inside the block. */
  sentences: Array<[number, number]>;
}

function wordsOfBlock(block: Block, lang: SegmentLang, paratext: boolean): BlockWords | null {
  if (SKIPPED_BLOCK_KINDS.has(block.kind)) return null;
  // Credits, printed contents, index and what the user took out: not the book's text.
  if (!paratext && isOutOfDynamic(block)) return null;
  const clean = cleanBlockText(block);
  const tokens = splitWords(clean.text);
  if (tokens.length === 0) return null;

  const { pageFrom, pageTo } = block.origin;
  const estimated = pageTo > pageFrom;
  const shares = estimated ? pageShares(block) : [1];
  const words = tokens.map((token, wordIndex) => ({
    id: `${block.id}:${wordIndex}`,
    blockId: block.id,
    wordIndex,
    text: token.text,
    start: clean.map[token.start] as number,
    end: (clean.map[token.end - 1] as number) + 1,
    page: estimated ? pageOfWord(block, shares, wordIndex, tokens.length) : pageFrom,
    pageEstimated: estimated,
  }));

  // A word belongs to the sentence that contains its first character.
  const sentences: Array<[number, number]> = [];
  let next = 0;
  for (const span of splitSentences(clean.text, { lang })) {
    const first = next;
    while (next < tokens.length && (tokens[next] as { start: number }).start < span.end) next += 1;
    if (next > first) sentences.push([first, next]);
  }
  if (next < tokens.length) sentences.push([next, tokens.length]);
  return { words, sentences };
}

function assertOptions(budget: number): void {
  if (!Number.isInteger(budget) || budget < 1) {
    throw new RangeError(`pageWordBudget must be a positive integer, got ${String(budget)}`);
  }
}

/** PagePace pages over the sentence passages (open question 5 decides `pageBreak`). */
function paginate(
  sentences: Passage[],
  total: number,
  budget: number,
  pageBreak: PageBreak,
): Passage[] {
  const pages: Passage[] = [];
  let start = 0;
  if (pageBreak === "word") {
    for (; start < total; start += budget) {
      pages.push({ kind: "page", startWord: start, endWord: Math.min(total, start + budget) });
    }
    return pages;
  }
  for (const sentence of sentences) {
    if (sentence.endWord - start >= budget) {
      pages.push({ kind: "page", startWord: start, endWord: sentence.endWord });
      start = sentence.endWord;
    }
  }
  if (start < total) pages.push({ kind: "page", startWord: start, endWord: total });
  return pages;
}

/** Builds the navigable words and the three passage kinds for a Book. */
export function buildReadingPlan(book: Book, options: PassageOptions = {}): ReadingPlan {
  const budget = options.pageWordBudget ?? DEFAULT_PAGE_WORD_BUDGET;
  const pageBreak = options.pageBreak ?? DEFAULT_PAGE_BREAK;
  assertOptions(budget);
  const lang = segmentLang(book);

  const words: ReadingWord[] = [];
  const sentences: Passage[] = [];
  const paragraphs: Passage[] = [];
  for (const block of book.blocks) {
    const result = wordsOfBlock(block, lang, options.includeParatext === true);
    if (result === null) continue;
    const base = words.length;
    words.push(...result.words);
    paragraphs.push({ kind: "paragraph", startWord: base, endWord: words.length });
    for (const [from, to] of result.sentences) {
      sentences.push({ kind: "sentence", startWord: base + from, endWord: base + to });
    }
  }

  return {
    bookId: book.id,
    lang,
    words,
    sentences,
    paragraphs,
    pages: paginate(sentences, words.length, budget, pageBreak),
  };
}

/** The passages of one kind. */
export function passagesOf(plan: ReadingPlan, kind: PassageKind): Passage[] {
  if (kind === "sentence") return plan.sentences;
  if (kind === "paragraph") return plan.paragraphs;
  return plan.pages;
}

/** Index of the passage of `kind` that holds the word at `wordPosition`, or -1. */
export function passageIndexAt(plan: ReadingPlan, kind: PassageKind, wordPosition: number): number {
  const list = passagesOf(plan, kind);
  let low = 0;
  let high = list.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const passage = list[middle] as Passage;
    if (wordPosition < passage.startWord) high = middle - 1;
    else if (wordPosition >= passage.endWord) low = middle + 1;
    else return middle;
  }
  return -1;
}

/** A plan without some PDF pages, and where each kept word was in the full plan. */
export interface FilteredPlan {
  plan: ReadingPlan;
  /** `origin[i]` is the index in the full plan of `plan.words[i]`; increasing. */
  origin: number[];
}

/**
 * Drops the words of the skipped PDF pages (0-based) from the session (M2-T04).
 * Sentences and paragraphs keep their kept words; PagePace pages are rebuilt
 * over the kept sentences with the same budget.
 */
export function withoutPages(
  plan: ReadingPlan,
  skippedPages: Iterable<number>,
  options: PassageOptions = {},
): FilteredPlan {
  const skipped = new Set(skippedPages);
  const origin: number[] = [];
  const words: ReadingWord[] = [];
  // kept[i] = kept words before index i of the full plan.
  const kept = new Array<number>(plan.words.length + 1);
  kept[0] = 0;
  plan.words.forEach((word, index) => {
    if (!skipped.has(word.page)) {
      origin.push(index);
      words.push(word);
    }
    kept[index + 1] = words.length;
  });
  const remap = (list: Passage[]) =>
    list
      .map((passage) => ({
        kind: passage.kind,
        startWord: kept[passage.startWord] as number,
        endWord: kept[passage.endWord] as number,
      }))
      .filter((passage) => passage.endWord > passage.startWord);
  const budget = options.pageWordBudget ?? DEFAULT_PAGE_WORD_BUDGET;
  assertOptions(budget);
  const sentences = remap(plan.sentences);
  return {
    plan: {
      bookId: plan.bookId,
      lang: plan.lang,
      words,
      sentences,
      paragraphs: remap(plan.paragraphs),
      pages: paginate(sentences, words.length, budget, options.pageBreak ?? DEFAULT_PAGE_BREAK),
    },
    origin,
  };
}
