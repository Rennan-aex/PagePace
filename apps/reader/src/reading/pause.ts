// M2-T03: paused screen of the dynamic reader (TELAS-leitor-dinamico §§1-3,
// DESIGN §8, A-050). Pure helpers: simple pause neighbours, context page,
// centering of the current word and the interactive track.
import { type Passage, passageIndexAt, type ReadingPlan } from "./passages";

/** "simple": neighbours on the word's line. "context": the page around the word. */
export type PauseMode = "simple" | "context";

/** Global preference, like the focus letter. Default chosen by the PO (A-086). */
export const PAUSE_MODE_KEY = "pagepace.pauseMode";
export const DEFAULT_PAUSE_MODE: PauseMode = "simple";

export function pauseModeFrom(stored: string | null): PauseMode {
  return stored === "context" || stored === "simple" ? stored : DEFAULT_PAUSE_MODE;
}

/**
 * Word shown `offset` places away from `position` in the simple pause, or null
 * when it falls outside the passage: the passage limits the neighbours.
 */
export function neighborIndex(position: number, offset: number, passage: Passage): number | null {
  const index = position + offset;
  return index >= passage.startWord && index < passage.endWord ? index : null;
}

/** Opacity class of a word of the context page: current, same passage, other. */
export type ContextTone = "current" | "passage" | "other";

export function contextTone(index: number, position: number, passage: Passage): ContextTone {
  if (index === position) return "current";
  return index >= passage.startWord && index < passage.endWord ? "passage" : "other";
}

/**
 * The PagePace page around a word: the context of the context pause. It does
 * not depend on the passage kind, so the text keeps its place when it changes.
 */
export function contextPage(plan: ReadingPlan, position: number): Passage {
  const page = plan.pages[passageIndexAt(plan, "page", position)];
  return page ?? { kind: "page", startWord: 0, endWord: plan.words.length };
}

/** Paragraphs of a word range: consecutive words of the same block. */
export function contextParagraphs(plan: ReadingPlan, range: Passage): Array<[number, number]> {
  const paragraphs: Array<[number, number]> = [];
  for (let index = range.startWord; index < range.endWord; index += 1) {
    const last = paragraphs.at(-1);
    if (last && plan.words[index - 1]?.blockId === plan.words[index]?.blockId) last[1] = index + 1;
    else paragraphs.push([index, index + 1]);
  }
  return paragraphs;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Shift of the laid out text that brings the word's center to the viewport's center. */
export function centerShift(word: Box, viewport: { width: number; height: number }) {
  return {
    x: viewport.width / 2 - (word.x + word.width / 2),
    y: viewport.height / 2 - (word.y + word.height / 2),
  };
}

/**
 * Word of the passage under a point of the track: `ratio` 0 is the left end
 * and 1 the right end. Each word owns an equal slice; points outside clamp.
 */
export function trackPosition(passage: Passage, ratio: number): number {
  const length = passage.endWord - passage.startWord;
  if (length <= 0) return passage.startWord;
  const clamped = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
  return passage.startWord + Math.min(length - 1, Math.floor(clamped * length));
}

/**
 * The word a horizontal drag on the paused screen reaches (REV-X02, PO): the same as
 * dragging the track by [dx] pixels from the word where the finger came down, so a drag
 * across the whole track width runs through the whole passage, right to go forward.
 */
export function dragPosition(
  passage: Passage,
  from: number,
  dx: number,
  trackWidth: number,
): number {
  const length = passage.endWord - passage.startWord;
  if (length <= 0 || !(trackWidth > 0)) return from;
  const start = (from - passage.startWord + 0.5) / length;
  return trackPosition(passage, start + dx / trackWidth);
}

/** Filled part of the track for a word: the last word fills it. */
export function trackFill(passage: Passage, position: number): number {
  const length = passage.endWord - passage.startWord;
  if (length <= 0) return 0;
  return Math.min(1, Math.max(0, (position - passage.startWord + 1) / length));
}

/** Screen box of a word that a tap on the paused screen can jump to. */
export interface WordBox {
  index: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Word under a tap: a box that holds the point, grown by `pad` on every side so that a
 * short word is easy to hit; when several do, the one whose edge is nearest (a point
 * inside a word always picks it).
 */
export function wordAtPoint(
  boxes: readonly WordBox[],
  x: number,
  y: number,
  pad: number,
): number | null {
  let best: { index: number; distance: number } | null = null;
  for (const box of boxes) {
    if (box.right <= box.left || box.bottom <= box.top) continue;
    if (x < box.left - pad || x > box.right + pad || y < box.top - pad || y > box.bottom + pad)
      continue;
    const dx = Math.max(box.left - x, 0, x - box.right);
    const dy = Math.max(box.top - y, 0, y - box.bottom);
    const distance = Math.hypot(dx, dy);
    if (!best || distance < best.distance) best = { index: box.index, distance };
  }
  return best ? best.index : null;
}

/** A touch is a tap when it ends quickly and the finger stayed within the slop. */
export function isTap(heldMs: number, moved: number, slopPx: number, longPressMs: number): boolean {
  return heldMs < longPressMs && moved <= slopPx;
}
