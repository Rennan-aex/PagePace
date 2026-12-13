// M3-T04: the dynamic reader for a passage selected in the PDF (A-028,
// TELAS-leitor-dinamico §5) and the switch between the two reading modes at the
// same page (A-029). Pure: no DOM, no storage.
import { type SegmentLang, splitSentences, splitWords } from "@pagepace/segmenter";
import type { BookReading } from "./book-reading";
import type { Passage, ReadingPlan, ReadingWord } from "./passages";

/** Countdown before a selected passage (Configurações · Leitura): 0 to 3 s, 1 s by default. */
export const PASSAGE_COUNTDOWN_KEY = "pagepace.passageCountdown";
export const PASSAGE_COUNTDOWNS = [0, 1, 2, 3] as const;
export type PassageCountdown = (typeof PASSAGE_COUNTDOWNS)[number];
export const DEFAULT_PASSAGE_COUNTDOWN: PassageCountdown = 1;

export function passageCountdownFrom(value: unknown): PassageCountdown {
  const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return PASSAGE_COUNTDOWNS.includes(number as PassageCountdown)
    ? (number as PassageCountdown)
    : DEFAULT_PASSAGE_COUNTDOWN;
}

/**
 * The selected text as the reader shows it (A-028): a word cut by a line-end hyphen is
 * joined, soft hyphens go, quote marks become plain ones and every run of spaces and
 * line breaks becomes one space.
 */
export function cleanSelection(text: string): string {
  return text
    .replace(/­/g, "")
    .replace(/(\p{L})[-‐‑]\s*[\r\n]+\s*(\p{Ll})/gu, "$1$2")
    .replace(/[“”„‟″«»]/g, '"')
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/\s+/gu, " ")
    .trim();
}

/** A reading plan with only the selection: one paragraph and one page, ids `selection:N`. */
export function selectionPlan(
  text: string,
  lang: SegmentLang,
  page: number,
  bookId = "selection",
): ReadingPlan {
  const clean = cleanSelection(text);
  const words: ReadingWord[] = splitWords(clean).map((token, wordIndex) => ({
    id: `selection:${wordIndex}`,
    blockId: "selection",
    wordIndex,
    text: token.text,
    start: token.start,
    end: token.end,
    page,
    pageEstimated: false,
  }));
  const sentences: Passage[] = [];
  let next = 0;
  for (const span of splitSentences(clean, { lang })) {
    const first = next;
    while (next < words.length && (words[next] as ReadingWord).start < span.end) next += 1;
    if (next > first) sentences.push({ kind: "sentence", startWord: first, endWord: next });
  }
  if (next < words.length)
    sentences.push({ kind: "sentence", startWord: next, endWord: words.length });
  const whole = (kind: Passage["kind"]): Passage[] =>
    words.length ? [{ kind, startWord: 0, endWord: words.length }] : [];
  return {
    bookId,
    lang,
    words,
    sentences,
    paragraphs: whole("paragraph"),
    pages: whole("page"),
  };
}

/** Index of the first word on `page` or after it; the last word when the book ends before. */
export function firstWordAtPage(plan: ReadingPlan, page: number): number {
  if (plan.words.length === 0) return 0;
  const index = plan.words.findIndex((word) => word.page >= page);
  return index < 0 ? plan.words.length - 1 : index;
}

function comparable(word: string): string {
  return word
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();
}

/**
 * Where a selection made on `page` starts in the Book (A-028: block precision): the first
 * place on that page, or on a neighbouring one, whose words match the start of the
 * selection; without a match, the first word of the page.
 */
export function locateSelection(plan: ReadingPlan, page: number, text: string): number {
  const wanted = splitWords(cleanSelection(text))
    .map((token) => comparable(token.text))
    .filter(Boolean)
    .slice(0, 6);
  const fallback = firstWordAtPage(plan, page);
  if (wanted.length === 0) return fallback;
  const candidates = plan.words
    .map((word, index) => ({ word, index }))
    .filter(({ word }) => Math.abs(word.page - page) <= 1)
    .sort(
      (a, b) => Math.abs(a.word.page - page) - Math.abs(b.word.page - page) || a.index - b.index,
    );
  for (const { index } of candidates) {
    const matches = wanted.every(
      (part, offset) => comparable(plan.words[index + offset]?.text ?? "") === part,
    );
    if (matches) return index;
  }
  return fallback;
}

/**
 * The dynamic state after the standard reading stopped on `page` (A-029, a switch keeps
 * the point): the saved word moves to the first word of that page unless it is already
 * there. Without words the state is kept.
 */
export function readingAtPage(reading: BookReading, plan: ReadingPlan, page: number): BookReading {
  if (plan.words.length === 0) return reading;
  const current = plan.words.find((word) => word.id === reading.wordId);
  if (current?.page === page) return reading;
  const word = plan.words[firstWordAtPage(plan, page)];
  return word ? { ...reading, wordId: word.id } : reading;
}

/** Progress of the standard reading (A-029): current page over the page count. */
export function pageProgress(page: number, pageCount: number): number {
  if (pageCount <= 0) return 0;
  return Math.min(100, Math.max(0, Math.floor(((page + 1) / pageCount) * 100)));
}
