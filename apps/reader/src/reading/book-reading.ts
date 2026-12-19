// M2-T04: what the dynamic reader keeps for each book (settings, pages to skip
// and position) and the global reading preferences (A-027, A-029). Pure: the
// storage adapters only read and write the serialized value.
import type { FilteredPlan, Passage, PassageKind, ReadingPlan } from "./passages";
import { DEFAULT_SPEED_WPM } from "./rhythm";

export type LetterSize = "small" | "medium" | "large" | "huge";
export const LETTER_SIZES: readonly LetterSize[] = ["small", "medium", "large", "huge"];
export const PASSAGE_KINDS: readonly PassageKind[] = ["sentence", "paragraph", "page"];

/** Settings of one book (TELAS-leitor-dinamico §3); new books copy the global defaults. */
export interface ReaderSettings {
  speedWpm: number;
  passageKind: PassageKind;
  letterSize: LetterSize;
  continueAtChunkEnd: boolean;
  /** With `continueAtChunkEnd`: seconds before the next passage ("Pausa antes do próximo trecho"). */
  chunkGapSeconds: number;
}

/** The last way the book was read: it opens that way from the library (TELAS-biblioteca §5). */
export type ReadingMode = "dynamic" | "standard";

export interface BookReading {
  mode: ReadingMode;
  settings: ReaderSettings;
  /** 0-based PDF pages left out of the session, ascending. */
  skippedPages: number[];
  /** `ReadingWord.id` of the saved position, or null before the first pause. */
  wordId: string | null;
}

/** Global preference (A-027): off by default; unset until the first dynamic reading. */
export const FOCUS_LETTER_KEY = "pagepace.focusLetter";

/** Weight of the word in the dynamic reader, a global taste (asked by the PO in M5D-T03). */
export type LetterWeight = "regular" | "bold";
export const LETTER_WEIGHTS: readonly LetterWeight[] = ["regular", "bold"];
export const LETTER_WEIGHT_KEY = "pagepace.letterWeight";

/** The thinner letter unless "bold" was chosen. */
export function letterWeightFrom(value: unknown): LetterWeight {
  return value === "bold" ? "bold" : "regular";
}

export const MIN_SPEED_WPM = 100;
export const MAX_SPEED_WPM = 1000;
export const SPEED_STEP_WPM = 25;

/** Global defaults for new books (Configurações · Leitura, A-086). */
export const DEFAULT_SPEED_KEY = "pagepace.defaultSpeed";
export const DEFAULT_PASSAGE_KEY = "pagepace.defaultPassage";
export const DEFAULT_PASSAGE_KIND: PassageKind = "paragraph";

/** Global: the saved position goes back to the passage start (default) or the exact word. */
export type ResumeAt = "passage" | "word";
export const RESUME_AT_KEY = "pagepace.resumeAt";
export const DEFAULT_RESUME_AT: ResumeAt = "passage";

export const MAX_CHUNK_GAP_SECONDS = 60;

/** Whole seconds from 0 to 60; anything else falls back to 0. */
export function clampChunkGap(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(MAX_CHUNK_GAP_SECONDS, Math.max(0, Math.round(value)));
}

export function clampSpeed(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SPEED_WPM;
  return Math.min(MAX_SPEED_WPM, Math.max(MIN_SPEED_WPM, Math.round(value)));
}

/** One − or + press: the next multiple of the step in that direction. */
export function stepSpeed(value: number, direction: 1 | -1): number {
  const base = clampSpeed(value);
  const next =
    direction > 0
      ? Math.floor(base / SPEED_STEP_WPM) * SPEED_STEP_WPM + SPEED_STEP_WPM
      : Math.ceil(base / SPEED_STEP_WPM) * SPEED_STEP_WPM - SPEED_STEP_WPM;
  return clampSpeed(next);
}

export function passageKindFrom(value: unknown): PassageKind {
  return PASSAGE_KINDS.includes(value as PassageKind)
    ? (value as PassageKind)
    : DEFAULT_PASSAGE_KIND;
}

export function resumeAtFrom(value: unknown): ResumeAt {
  return value === "word" || value === "passage" ? value : DEFAULT_RESUME_AT;
}

export function defaultSettings(speed: unknown, passage: unknown): ReaderSettings {
  const parsed = typeof speed === "string" && speed.trim() !== "" ? Number(speed) : speed;
  return {
    speedWpm: typeof parsed === "number" ? clampSpeed(parsed) : DEFAULT_SPEED_WPM,
    passageKind: passageKindFrom(passage),
    letterSize: "medium",
    continueAtChunkEnd: false,
    chunkGapSeconds: 0,
  };
}

/** Reads a stored value; anything missing or invalid falls back to `defaults`. */
export function parseBookReading(raw: string | null, defaults: ReaderSettings): BookReading | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const settings = (
    typeof record.settings === "object" && record.settings !== null ? record.settings : {}
  ) as Record<string, unknown>;
  const pages = Array.isArray(record.skippedPages) ? record.skippedPages : [];
  return {
    mode: record.mode === "standard" ? "standard" : "dynamic",
    settings: {
      speedWpm:
        typeof settings.speedWpm === "number" ? clampSpeed(settings.speedWpm) : defaults.speedWpm,
      passageKind: PASSAGE_KINDS.includes(settings.passageKind as PassageKind)
        ? (settings.passageKind as PassageKind)
        : defaults.passageKind,
      letterSize: LETTER_SIZES.includes(settings.letterSize as LetterSize)
        ? (settings.letterSize as LetterSize)
        : defaults.letterSize,
      continueAtChunkEnd:
        typeof settings.continueAtChunkEnd === "boolean"
          ? settings.continueAtChunkEnd
          : defaults.continueAtChunkEnd,
      chunkGapSeconds:
        settings.chunkGapSeconds === undefined
          ? defaults.chunkGapSeconds
          : clampChunkGap(settings.chunkGapSeconds),
    },
    skippedPages: normalizePages(pages),
    wordId: typeof record.wordId === "string" ? record.wordId : null,
  };
}

/** A book never read in the dynamic mode starts from the global defaults. */
export function newBookReading(mode: ReadingMode, defaults: ReaderSettings): BookReading {
  return { mode, settings: { ...defaults }, skippedPages: [], wordId: null };
}

/**
 * How the library opens a book: its last mode; a book only read in the PDF before the
 * mode was kept (no dynamic reading saved) opens in the PDF; null asks "Como você quer ler?".
 */
export function lastReadingMode(
  reading: BookReading | null,
  hasPdfPosition: boolean,
): ReadingMode | null {
  if (reading) return reading.mode;
  return hasPdfPosition ? "standard" : null;
}

/** The per-book choices of the book menu (frames 70–72), on a saved or a new reading. */
export function changeBookReading(
  reading: BookReading | null,
  defaults: ReaderSettings,
  change: { mode?: ReadingMode; speedWpm?: number; passageKind?: PassageKind },
): BookReading {
  const base = reading ?? newBookReading(change.mode ?? "dynamic", defaults);
  return {
    ...base,
    mode: change.mode ?? base.mode,
    settings: {
      ...base.settings,
      ...(change.speedWpm === undefined ? {} : { speedWpm: clampSpeed(change.speedWpm) }),
      ...(change.passageKind === undefined ? {} : { passageKind: change.passageKind }),
    },
  };
}

export function normalizePages(pages: readonly unknown[]): number[] {
  const valid = pages.filter(
    (page): page is number => typeof page === "number" && Number.isInteger(page) && page >= 0,
  );
  return [...new Set(valid)].sort((a, b) => a - b);
}

function firstAtOrAfter(origin: readonly number[], index: number): number {
  let low = 0;
  let high = origin.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((origin[middle] as number) < index) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * Where the reader opens: the saved word, or the first kept word after it when
 * its page is now skipped; with `resumeAt` "passage", the start of its passage.
 * Unknown or missing positions open at the first word.
 */
export function resumePosition(
  full: ReadingPlan,
  session: FilteredPlan,
  passages: readonly Passage[],
  wordId: string | null,
  resumeAt: ResumeAt,
): number {
  const total = session.plan.words.length;
  if (wordId === null || total === 0) return 0;
  const original = full.words.findIndex((word) => word.id === wordId);
  if (original < 0) return 0;
  const position = Math.min(total - 1, firstAtOrAfter(session.origin, original));
  if (resumeAt === "word") return position;
  const passage = passages.find((item) => position >= item.startWord && position < item.endWord);
  return passage?.startWord ?? position;
}

/**
 * Progress shown in the library (A-029): current PDF page over the page count.
 * Only the end of the book reaches 100.
 */
export function readingProgress(
  plan: ReadingPlan,
  position: number,
  pageCount: number,
  finished: boolean,
): number {
  if (finished) return 100;
  const word = plan.words[position];
  if (!word || pageCount <= 0) return 0;
  return Math.min(99, Math.max(0, Math.floor(((word.page + 1) / pageCount) * 100)));
}

/** First words of each PDF page, to tell the pages apart in the skip list. */
export function pageSnippets(plan: ReadingPlan, wordsPerPage = 8): Map<number, string> {
  const snippets = new Map<number, string[]>();
  for (const word of plan.words) {
    const list = snippets.get(word.page) ?? [];
    if (list.length < wordsPerPage) {
      list.push(word.text);
      snippets.set(word.page, list);
    }
  }
  return new Map([...snippets].map(([page, words]) => [page, words.join(" ")]));
}
