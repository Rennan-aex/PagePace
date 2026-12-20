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
  | { kind: "goToPage" }
  | { kind: "fullscreen" }
  | { kind: "menu" };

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
  // TELAS-pc §10: F11 full screen; Shift+F10 and the Menu key open the right-click menu.
  if (press.key === "F11" && !command) return { kind: "fullscreen" };
  if (press.key === "ContextMenu" || (press.key === "F10" && press.shiftKey && !command))
    return { kind: "menu" };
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

// M5D-T06 (TELAS-pc §6): two pages, the side panel and the table of contents.

/**
 * The rows of pages (from 0): one page per row, or two side by side with the cover alone
 * (P-24), so a printed spread stays together: [0], [1, 2], [3, 4]…
 */
export function spreads(count: number, two: boolean): number[][] {
  const rows: number[][] = [];
  if (count <= 0) return rows;
  if (!two) {
    for (let page = 0; page < count; page += 1) rows.push([page]);
    return rows;
  }
  rows.push([0]);
  for (let page = 1; page < count; page += 2)
    rows.push(page + 1 < count ? [page, page + 1] : [page]);
  return rows;
}

/** The first page of the row that holds `page`. */
export function spreadStart(page: number, two: boolean): number {
  if (!two || page <= 0) return Math.max(0, page);
  return page % 2 === 1 ? page : page - 1;
}

/**
 * The page ← and → lead to: the next or previous page, or the next or previous row of two
 * pages; always inside the book.
 */
export function stepPage(page: number, direction: 1 | -1, two: boolean, count: number): number {
  const start = spreadStart(page, two);
  let next: number;
  if (!two) next = start + direction;
  else if (direction > 0) next = start === 0 ? 1 : start + 2;
  else next = start <= 1 ? 0 : start - 2;
  return Math.min(Math.max(0, count - 1), Math.max(0, next));
}

/** Width of the side panel, dragged by its edge: 280 to 480 px (DESIGN-pc §6). */
export function panelWidth(width: number): number {
  if (!Number.isFinite(width)) return 340;
  return Math.round(Math.min(480, Math.max(280, width)));
}

/** One line of the table of contents: title, page from 0 and depth from 0. */
export interface OutlineRow {
  title: string;
  page: number;
  level: number;
}

/** A node of the PDF outline once its destination is a page (from 0), or null. */
export interface OutlineNode {
  title: string;
  page: number | null;
  items: readonly OutlineNode[];
}

/**
 * The outline as rows in reading order. Entries without a page are skipped, but their
 * children keep their depth; depth stops at 2 so long trees stay readable.
 */
export function outlineRows(nodes: readonly OutlineNode[], level = 0): OutlineRow[] {
  const rows: OutlineRow[] = [];
  for (const item of nodes) {
    const title = item.title.replace(/\s+/g, " ").trim();
    if (item.page !== null && title !== "") rows.push({ title, page: item.page, level });
    rows.push(...outlineRows(item.items, Math.min(2, level + 1)));
  }
  return rows;
}

/** The row of the contents the reader is in: the last one that starts at or before `page`. */
export function currentOutlineRow(rows: readonly OutlineRow[], page: number): number {
  let found = -1;
  for (const [index, row] of rows.entries()) {
    if (row.page <= page && (found < 0 || row.page >= (rows[found]?.page ?? 0))) found = index;
  }
  return found;
}

/** Marks in reading order: page, then the top of the first line, then the left. */
export function readingOrder<T extends Pick<DesktopMark, "page" | "rects">>(
  marks: readonly T[],
): T[] {
  const top = (mark: T) => Math.min(...mark.rects.map((rect) => rect.top));
  const left = (mark: T) => Math.min(...mark.rects.map((rect) => rect.left));
  return [...marks].sort((a, b) => a.page - b.page || top(a) - top(b) || left(a) - left(b));
}

/**
 * Where a small bar floats over a passage (TELAS-pc §6): above its first line, or below the
 * last one when there is no room between the toolbar and the passage; inside the viewport.
 */
export function floatOver(
  passage: { left: number; top: number; bottom: number },
  size: { width: number; height: number },
  area: { left: number; top: number; right: number; bottom: number },
  gap = 8,
): { left: number; top: number; above: boolean } {
  const above = passage.top - gap - size.height >= area.top;
  const top = above
    ? passage.top - gap - size.height
    : Math.min(area.bottom - size.height, passage.bottom + gap);
  const left = Math.min(area.right - size.width - gap, Math.max(area.left + gap, passage.left));
  return { left, top: Math.max(area.top, top), above };
}
