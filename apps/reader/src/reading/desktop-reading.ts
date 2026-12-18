// M5-T03 (A-110): what the dynamic reader adds on the Windows program: keyboard shortcuts
// and the context below ("PC: contexto abaixo", READING-MODES.md). Pure, for the tests.
import type { KeyPress } from "../library/desktop-viewer-geometry";

/** Saved "true"/"false"; on by default (READING-MODES: "desligável"). */
export const BELOW_CONTEXT_KEY = "pagepace.belowContext";

export function belowContextFrom(stored: string | null): boolean {
  return stored !== "false";
}

export type ReaderKey =
  | { kind: "toggle" }
  | { kind: "step"; delta: number }
  | { kind: "passage"; direction: 1 | -1 };

/**
 * Space plays and pauses; ← and → move 1 word (5 with Shift), as ‹1 1› and ‹5 5›; ↑ and
 * PageUp go to the start of the passage (⏮), ↓ and PageDown to the next one (⏭).
 */
export function readerKey(press: KeyPress): ReaderKey | undefined {
  if (press.ctrlKey || press.metaKey || press.altKey) return undefined;
  switch (press.key) {
    case " ":
      return { kind: "toggle" };
    case "ArrowLeft":
      return { kind: "step", delta: press.shiftKey ? -5 : -1 };
    case "ArrowRight":
      return { kind: "step", delta: press.shiftKey ? 5 : 1 };
    case "ArrowUp":
    case "PageUp":
      return { kind: "passage", direction: -1 };
    case "ArrowDown":
    case "PageDown":
      return { kind: "passage", direction: 1 };
    default:
      return undefined;
  }
}

/** Already read words keep the ink, the current one is marked, the rest is dimmed. */
export type BelowTone = "read" | "current" | "unread";

export function belowTone(index: number, position: number): BelowTone {
  if (index === position) return "current";
  return index < position ? "read" : "unread";
}

/**
 * The scroll of the context below that keeps the current word in sight: unchanged while
 * the word stays between 20% and 70% of the panel, else the word goes to one third.
 */
export function belowScroll(
  wordTop: number,
  wordHeight: number,
  scrollTop: number,
  panelHeight: number,
): number {
  const top = wordTop - scrollTop;
  if (top >= panelHeight * 0.2 && top + wordHeight <= panelHeight * 0.7) return scrollTop;
  return Math.max(0, wordTop - panelHeight / 3);
}
