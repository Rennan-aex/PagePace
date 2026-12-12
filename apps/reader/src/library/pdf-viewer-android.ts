import { registerPlugin } from "@capacitor/core";
import type { Text } from "../ui";
import type { BookRecord } from "./storage";

export interface PdfViewerOptions {
  path: string;
  dark: boolean;
  labels: {
    back: string;
    page: string;
    pageError: string;
    retry: string;
    highlight: string;
    note: string;
    dynamic: string;
  };
  colors: { bg: string; ink: string; ink2: string; card: string; line: string; selection: string };
}

export type SelectionAction = "highlight" | "note" | "dynamic";

/** Rectangle in PDF points from the top left corner of the page. */
export interface PageRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * A selection the Kotlin viewer hands over with the action chosen in the selection bar
 * (M3-T02): page counted from 1, page size and rectangles in PDF points of the page as
 * shown on screen (A-043).
 */
export interface PdfSelectionAction {
  action: SelectionAction;
  page: number;
  pageWidth: number;
  pageHeight: number;
  text: string;
  rects: PageRect[];
}

type Listener = { remove(): Promise<void> };

const viewer = registerPlugin<{
  open(options: PdfViewerOptions): Promise<void>;
  addListener(event: "selectionAction", listener: (data: unknown) => void): Promise<Listener>;
}>("PdfViewer");

/** Options for the Kotlin viewer: texts from TEXTOS.md and colours of the current theme. */
export function viewerOptions(
  record: Pick<BookRecord, "pdfPath">,
  text: Text,
  color: (token: string) => string,
  dark: boolean,
): PdfViewerOptions {
  return {
    path: record.pdfPath,
    dark,
    labels: {
      back: text("common.back"),
      page: text("pdf.currentPage"),
      pageError: text("pdf.pageError"),
      retry: text("common.retry"),
      highlight: text("sel.highlight"),
      note: text("sel.note"),
      dynamic: text("sel.dynamic"),
    },
    colors: {
      bg: color("--bg"),
      ink: color("--ink"),
      ink2: color("--ink2"),
      card: color("--card"),
      line: color("--line"),
      selection: color("--hl-blue"),
    },
  };
}

const actions: readonly string[] = ["highlight", "note", "dynamic"];

function positive(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Checks the event of the native viewer; anything malformed is dropped. */
export function parseSelectionAction(data: unknown): PdfSelectionAction | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const event = data as Record<string, unknown>;
  const { action, page, pageWidth, pageHeight, text, rects } = event;
  if (typeof action !== "string" || !actions.includes(action)) return undefined;
  if (!positive(page) || !Number.isInteger(page) || !positive(pageWidth) || !positive(pageHeight))
    return undefined;
  if (typeof text !== "string" || text.trim() === "") return undefined;
  if (!Array.isArray(rects) || rects.length === 0 || rects.length % 4 !== 0) return undefined;
  if (!rects.every((value) => typeof value === "number" && Number.isFinite(value)))
    return undefined;
  const boxes: PageRect[] = [];
  for (let index = 0; index < rects.length; index += 4) {
    // The length is a multiple of 4, so the defaults never apply.
    const [left = 0, top = 0, right = 0, bottom = 0] = rects.slice(index, index + 4) as number[];
    if (right <= left || bottom <= top) return undefined;
    boxes.push({ left, top, right, bottom });
  }
  return { action: action as SelectionAction, page, pageWidth, pageHeight, text, rects: boxes };
}

/**
 * Rectangles as shares (0 to 1) of the page without rotation (A-019). The viewer shows a
 * page turned clockwise by `rotation`; `width` and `height` are the page as shown.
 */
export function unrotatedRects(
  rects: readonly PageRect[],
  width: number,
  height: number,
  rotation: 0 | 90 | 180 | 270,
): PageRect[] {
  const turned = rotation === 90 || rotation === 270;
  const pageWidth = turned ? height : width;
  const pageHeight = turned ? width : height;
  const point = (x: number, y: number): [number, number] => {
    if (rotation === 90) return [y, width - x];
    if (rotation === 180) return [width - x, height - y];
    if (rotation === 270) return [height - y, x];
    return [x, y];
  };
  return rects.map((rect) => {
    const [x1, y1] = point(rect.left, rect.top);
    const [x2, y2] = point(rect.right, rect.bottom);
    return {
      left: Math.min(x1, x2) / pageWidth,
      top: Math.min(y1, y2) / pageHeight,
      right: Math.max(x1, x2) / pageWidth,
      bottom: Math.max(y1, y2) / pageHeight,
    };
  });
}

/** Calls `listener` for each valid selection action of the native viewer. */
export function onSelectionAction(listener: (selection: PdfSelectionAction) => void) {
  return viewer.addListener("selectionAction", (data) => {
    const selection = parseSelectionAction(data);
    if (selection) listener(selection);
  });
}

/** Opens the original PDF of a library book in the standard reading (M3-T01, A-088). */
export function openOriginal(record: Pick<BookRecord, "pdfPath">, text: Text) {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  return viewer.open(
    viewerOptions(
      record,
      text,
      (token) => style.getPropertyValue(token).trim(),
      root.style.colorScheme === "dark",
    ),
  );
}
