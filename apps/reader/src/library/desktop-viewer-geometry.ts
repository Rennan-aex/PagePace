// M5-T03: the pure parts of the PDF viewer of the Windows program (pdf-viewer-desktop.ts):
// selection rectangles, zoom steps, page window and keyboard. No DOM and no PDF.js here, so
// they run in the unit tests.
import type { PageRect } from "./pdf-viewer-android";

/** A rectangle on screen: left, top, right and bottom in CSS pixels. */
export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * One rectangle per line from the rectangles of a selection (one per text span): rectangles
 * whose heights overlap by more than half of the smaller one share a line. Empty rectangles
 * are dropped. Lines come top to bottom.
 */
export function lineRects(rects: readonly ScreenRect[]): ScreenRect[] {
  const lines: ScreenRect[] = [];
  const sorted = rects
    .filter((rect) => rect.right - rect.left > 0.5 && rect.bottom - rect.top > 0.5)
    .sort((a, b) => a.top - b.top || a.left - b.left);
  for (const rect of sorted) {
    const line = lines.find((candidate) => {
      const overlap = Math.min(candidate.bottom, rect.bottom) - Math.max(candidate.top, rect.top);
      const smaller = Math.min(candidate.bottom - candidate.top, rect.bottom - rect.top);
      return overlap > smaller / 2;
    });
    if (!line) {
      // A DOMRect keeps its sides as getters: spreading it would copy nothing.
      lines.push({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
      continue;
    }
    line.left = Math.min(line.left, rect.left);
    line.top = Math.min(line.top, rect.top);
    line.right = Math.max(line.right, rect.right);
    line.bottom = Math.max(line.bottom, rect.bottom);
  }
  return lines.sort((a, b) => a.top - b.top);
}

/**
 * Screen rectangles of a page shown at `page` (its box on screen) as PDF points from its top
 * left corner, for a page `width` by `height` points as shown (A-043). Clamped to the page.
 */
export function pagePoints(
  rects: readonly ScreenRect[],
  page: ScreenRect,
  width: number,
  height: number,
): PageRect[] {
  const shownWidth = page.right - page.left;
  const shownHeight = page.bottom - page.top;
  if (shownWidth <= 0 || shownHeight <= 0) return [];
  const x = (value: number) =>
    Math.min(width, Math.max(0, ((value - page.left) / shownWidth) * width));
  const y = (value: number) =>
    Math.min(height, Math.max(0, ((value - page.top) / shownHeight) * height));
  return rects
    .map((rect) => ({
      left: x(rect.left),
      top: y(rect.top),
      right: x(rect.right),
      bottom: y(rect.bottom),
    }))
    .filter((rect) => rect.right > rect.left && rect.bottom > rect.top);
}

/** The zoom of the viewer: 1× is the page at the reading width, up to 4× (TELAS-leitor-pdf §1). */
export const ZOOM_STEPS = [1, 1.25, 1.5, 2, 3, 4] as const;

/** The next zoom step up (`direction` 1) or down (-1) from `zoom`. */
export function nextZoom(zoom: number, direction: 1 | -1): number {
  if (direction > 0) return ZOOM_STEPS.find((step) => step > zoom + 0.001) ?? 4;
  return [...ZOOM_STEPS].reverse().find((step) => step < zoom - 0.001) ?? 1;
}

/**
 * Width in CSS pixels of a page at 1×: the width of the window less the margins, but no
 * wider than `readingWidth` so a wide window keeps lines of a readable length (LACUNAS
 * M5-T03).
 */
export function fitWidth(available: number, readingWidth: number, margin: number): number {
  return Math.max(120, Math.min(readingWidth, available - 2 * margin));
}

/**
 * Scale of the rendered canvas over the page at 1 point = 1 CSS pixel, with the screen's
 * pixel ratio, capped so that one page never takes more than `maxPixels` of canvas.
 */
export function renderScale(
  cssScale: number,
  pixelRatio: number,
  width: number,
  height: number,
  maxPixels: number,
): number {
  const wanted = cssScale * Math.max(1, pixelRatio);
  const pixels = width * height * wanted * wanted;
  return pixels <= maxPixels ? wanted : Math.sqrt(maxPixels / (width * height));
}

/** Pages (from 0) whose box meets the band `top`..`bottom` of the scrolled content. */
export function pagesInBand(
  tops: readonly number[],
  heights: readonly number[],
  top: number,
  bottom: number,
): number[] {
  const pages: number[] = [];
  for (let index = 0; index < tops.length; index += 1) {
    const start = tops[index] ?? 0;
    const end = start + (heights[index] ?? 0);
    if (end >= top && start <= bottom) pages.push(index);
  }
  return pages;
}

/**
 * The page at the top of the screen and the share of it already above the screen (A-029),
 * from the page boxes in the scrolled content. The page counts once its bottom passes the top.
 */
export function topPosition(
  tops: readonly number[],
  heights: readonly number[],
  scrollTop: number,
): { page: number; offset: number } {
  for (let index = 0; index < tops.length; index += 1) {
    const start = tops[index] ?? 0;
    const height = heights[index] ?? 0;
    if (start + height > scrollTop) {
      const offset = height > 0 ? (scrollTop - start) / height : 0;
      return { page: index, offset: Math.min(1, Math.max(0, offset)) };
    }
  }
  return { page: Math.max(0, tops.length - 1), offset: 0 };
}

/** What a key does in the PDF viewer of the Windows program (checklist M5-T03). */
export type ViewerKey =
  | { kind: "scroll"; by: "line" | "screen"; direction: 1 | -1 }
  | { kind: "page"; direction: 1 | -1 }
  | { kind: "edge"; to: "first" | "last" }
  | { kind: "zoom"; direction: 1 | -1 | 0 }
  | { kind: "goToPage" };

export interface KeyPress {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

export function viewerKey(press: KeyPress): ViewerKey | undefined {
  const command = press.ctrlKey || press.metaKey;
  if (press.altKey) return undefined;
  if (command) {
    if (press.key === "+" || press.key === "=") return { kind: "zoom", direction: 1 };
    if (press.key === "-" || press.key === "_") return { kind: "zoom", direction: -1 };
    if (press.key === "0") return { kind: "zoom", direction: 0 };
    if (press.key.toLowerCase() === "g") return { kind: "goToPage" };
    return undefined;
  }
  switch (press.key) {
    case "ArrowDown":
      return { kind: "scroll", by: "line", direction: 1 };
    case "ArrowUp":
      return { kind: "scroll", by: "line", direction: -1 };
    case "PageDown":
      return { kind: "scroll", by: "screen", direction: 1 };
    case "PageUp":
      return { kind: "scroll", by: "screen", direction: -1 };
    case " ":
      return { kind: "scroll", by: "screen", direction: press.shiftKey ? -1 : 1 };
    case "ArrowRight":
      return { kind: "page", direction: 1 };
    case "ArrowLeft":
      return { kind: "page", direction: -1 };
    case "Home":
      return { kind: "edge", to: "first" };
    case "End":
      return { kind: "edge", to: "last" };
    default:
      return undefined;
  }
}

/** A page number typed in the page field, from 1, or undefined when it is not one. */
export function typedPage(value: string, pageCount: number): number | undefined {
  const digits = value.trim().split("/")[0]?.trim() ?? "";
  if (!/^\d+$/.test(digits)) return undefined;
  const page = Number(digits);
  return page >= 1 && page <= pageCount ? page : undefined;
}

/** A saved mark as the viewer draws it: page from 0, rectangles as shares of the page. */
export interface DesktopMark {
  id: string;
  page: number;
  rects: PageRect[];
  quote: string;
  style: "underline" | "half" | "marker" | "none";
  color: "yellow" | "orange" | "green" | "blue" | "pink";
  noteText?: string;
  createdAt: number;
  updatedAt: number;
}

const MARK_STYLES = ["underline", "half", "marker", "none"];
const MARK_COLORS = ["yellow", "orange", "green", "blue", "pink"];

/** The marks of `viewerMarks` (pdf-viewer-android.ts); anything out of place is dropped. */
export function parseMarks(json: string): DesktopMark[] {
  let values: unknown;
  try {
    values = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(values)) return [];
  const marks: DesktopMark[] = [];
  for (const value of values) {
    if (typeof value !== "object" || value === null) continue;
    const mark = value as Record<string, unknown>;
    const { id, page, rects, quote, style, color, note, noteText, createdAt, updatedAt } = mark;
    if (typeof id !== "string" || id === "") continue;
    if (typeof page !== "number" || !Number.isInteger(page) || page < 0) continue;
    if (!MARK_STYLES.includes(style as string) || !MARK_COLORS.includes(color as string)) continue;
    if (style === "none" && note !== true) continue;
    if (!Array.isArray(rects) || rects.length === 0 || rects.length % 4 !== 0) continue;
    if (!rects.every((n) => typeof n === "number" && n >= 0 && n <= 1)) continue;
    const boxes: PageRect[] = [];
    for (let index = 0; index < rects.length; index += 4) {
      const [left = 0, top = 0, right = 0, bottom = 0] = rects.slice(index, index + 4) as number[];
      if (right > left && bottom > top) boxes.push({ left, top, right, bottom });
    }
    if (boxes.length === 0) continue;
    marks.push({
      id,
      page,
      rects: boxes,
      quote: typeof quote === "string" ? quote : "",
      style: style as DesktopMark["style"],
      color: color as DesktopMark["color"],
      ...(note === true && typeof noteText === "string" && noteText.trim() !== ""
        ? { noteText }
        : {}),
      createdAt: typeof createdAt === "number" ? createdAt : 0,
      updatedAt: typeof updatedAt === "number" ? updatedAt : 0,
    });
  }
  return marks;
}

/**
 * The marks under the pointer on `page`, at `x` and `y` as shares of the page, each
 * rectangle grown by `slopX` and `slopY`; top to bottom (as `PdfMarks.marksAt` in Kotlin).
 */
export function marksAt(
  marks: readonly DesktopMark[],
  page: number,
  x: number,
  y: number,
  slopX = 0,
  slopY = 0,
): DesktopMark[] {
  return marks
    .filter(
      (mark) =>
        mark.page === page &&
        mark.rects.some(
          (rect) =>
            x >= rect.left - slopX &&
            x <= rect.right + slopX &&
            y >= rect.top - slopY &&
            y <= rect.bottom + slopY,
        ),
    )
    .sort(
      (a, b) =>
        Math.min(...a.rects.map((rect) => rect.top)) - Math.min(...b.rects.map((rect) => rect.top)),
    );
}
