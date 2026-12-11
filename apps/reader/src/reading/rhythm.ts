// M2-T02: proportional rhythm of the dynamic reader. Each word gets a weight
// from its length and from where it sits in the text (clause, sentence and
// paragraph ends). Durations keep the chosen speed as the real average over the
// book. Pure and deterministic. Weights are provisional (app open question 4, A-084).
import type { ReadingPlan } from "./passages";

/** Default speed of a new book (TELAS-notas-config "Velocidade padrão · 400 ppm"). */
export const DEFAULT_SPEED_WPM = 400;

export interface RhythmWeights {
  /** Letters a word may have before it starts to take longer. */
  plainLetters: number;
  /** Extra weight for each letter past `plainLetters`. */
  perExtraLetter: number;
  /** Ceiling of the length bonus. */
  maxLengthBonus: number;
  /** Word ending in a comma, semicolon, colon or dash. */
  clauseEnd: number;
  /** Last word of a sentence. */
  sentenceEnd: number;
  /** Last word of a paragraph (replaces the sentence bonus, never adds to it). */
  paragraphEnd: number;
}

/** Provisional weights (A-084): a plain word weighs 1. */
export const DEFAULT_RHYTHM_WEIGHTS: Readonly<RhythmWeights> = {
  plainLetters: 6,
  perExtraLetter: 0.08,
  maxLengthBonus: 0.8,
  clauseEnd: 0.5,
  sentenceEnd: 1,
  paragraphEnd: 1.5,
};

const LETTER = /[\p{L}\p{N}]/gu;
const TRAILING_CLOSERS = /[)\]}"'»”’]+$/u;
const CLAUSE_MARK = /[,;:–—]$/u;

/** Letters and digits of a word, ignoring punctuation. */
export function letterCount(text: string): number {
  return text.match(LETTER)?.length ?? 0;
}

function lastWords(passages: ReadingPlan["sentences"]): Set<number> {
  return new Set(passages.map((passage) => passage.endWord - 1));
}

/** Weight of each navigable word of the plan, in plan order. */
export function wordWeights(
  plan: ReadingPlan,
  weights: Readonly<RhythmWeights> = DEFAULT_RHYTHM_WEIGHTS,
): number[] {
  const sentenceEnds = lastWords(plan.sentences);
  const paragraphEnds = lastWords(plan.paragraphs);
  return plan.words.map((word, index) => {
    const extraLetters = Math.max(0, letterCount(word.text) - weights.plainLetters);
    let weight = 1 + Math.min(weights.maxLengthBonus, extraLetters * weights.perExtraLetter);
    if (paragraphEnds.has(index)) weight += weights.paragraphEnd;
    else if (sentenceEnds.has(index)) weight += weights.sentenceEnd;
    else if (CLAUSE_MARK.test(word.text.replace(TRAILING_CLOSERS, ""))) {
      weight += weights.clauseEnd;
    }
    return weight;
  });
}

/**
 * Milliseconds each word stays on screen at `speedWpm`. The durations are
 * proportional to the weights and their mean is exactly 60 000 / speed, so the
 * chosen speed is the real average over the whole book.
 */
export function wordDurations(weights: readonly number[], speedWpm: number): number[] {
  if (!Number.isFinite(speedWpm) || speedWpm <= 0) {
    throw new RangeError(`speedWpm must be a positive number, got ${String(speedWpm)}`);
  }
  if (weights.length === 0) return [];
  const mean = weights.reduce((sum, weight) => sum + weight, 0) / weights.length;
  const interval = 60_000 / speedWpm;
  return weights.map((weight) => (interval * weight) / mean);
}
