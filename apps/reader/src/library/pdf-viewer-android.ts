import { registerPlugin } from "@capacitor/core";
import {
  type Annotation,
  HIGHLIGHT_COLORS,
  HIGHLIGHT_STYLES,
  type HighlightColor,
  type HighlightStyle,
  parseAnnotation,
} from "@pagepace/schema";
import type { Text } from "../ui";
import type { BookRecord, LibraryStorage, PdfPosition } from "./storage";

export interface PdfViewerOptions {
  path: string;
  bookId: string;
  dark: boolean;
  labels: {
    back: string;
    page: string;
    pageError: string;
    retry: string;
    highlight: string;
    note: string;
    dynamic: string;
    close: string;
    cancel: string;
    underline: string;
    half: string;
    marker: string;
    none: string;
    color: string;
    apply: string;
    marking: string;
    newNote: string;
    saveNote: string;
    more: string;
    menuDynamic: string;
    highlights: string;
    edit: string;
    delete: string;
    undo: string;
    done: string;
    noteDeleted: string;
    highlightDeleted: string;
    /** "Criada em {date} · {time}", "Editada em …" and "Destacado em …" (TEXTOS.md). */
    created: string;
    edited: string;
    highlighted: string;
    autosaved: string;
    ocrTitle: string;
    ocrBody: string;
    ocrStopped: string;
    ocrStoppedBody: string;
    ocrStop: string;
    ocrResume: string;
  };
  /** BCP 47 tag of the app language, for the dates of the passage balloon. */
  locale: string;
  /** Where to open (A-029); without it the first page. */
  start?: PdfPosition;
  /** "Ir para o trecho": the annotation to centre and flash once (A-019). */
  focusId?: string;
  /**
   * "Ver original" (M3-T05): boxes of the passage as page (from 0), left, top, right and
   * bottom in PDF points, five numbers each. The viewer centres it, flashes it once and
   * keeps it underlined while it stays open; nothing is saved.
   */
  passage?: number[];
  /**
   * REV-X03: the first and last words of a passage that starts or ends inside its boxes (a
   * split). The viewer finds them on the page and underlines only the lines between.
   */
  passageStart?: string;
  passageEnd?: string;
  /** "Ler em dinâmico daqui" needs the extracted text of the book. */
  dynamicAvailable: boolean;
  /** M5D-T06: the book title, shown in the toolbar of the PC viewer. */
  title?: string;
  /** M5D-T06 (TELAS-pc §6): texts only the viewer of the Windows program shows. */
  pc: PcViewerLabels;
  /** `#rrggbb` or `#aarrggbb`, as Android's `Color.parseColor` reads them. */
  colors: Record<ViewerColor, string>;
  /** The saved annotations of the book, as JSON of {@link ViewerMark}. */
  annotations: string;
}

export interface PcViewerLabels {
  /** "{name} · {key}" for the tips of the toolbar. */
  tip: string;
  goPage: string;
  zoomIn: string;
  zoomOut: string;
  onePage: string;
  twoPages: string;
  panel: string;
  full: string;
  copy: string;
  viewNote: string;
  toc: string;
  tocEmpty: string;
  notes: string;
  notesEmpty: string;
  highlightsEmpty: string;
  /** "Pág. {n}" */
  page: string;
  hasNote: string;
}

type ViewerColor =
  | "bg"
  | "ink"
  | "ink2"
  | "card"
  | "line"
  | "selection"
  | "amber"
  | "hot1"
  | "hot2"
  | "onAmber"
  | "scrim"
  | "danger"
  | "toastBg"
  | "toastInk"
  | HighlightColor;

/** What the viewer needs to draw a saved annotation: page from 0, rectangles as shares. */
export interface ViewerMark {
  id: string;
  page: number;
  /** left, top, right, bottom of each rectangle, as shares of the page. */
  rects: number[];
  /** The passage, shown in the note editor of the balloon (M3-T04). */
  quote: string;
  style: HighlightStyle;
  color: HighlightColor;
  note: boolean;
  /** The note text, for the passage balloon (M3-T04). */
  noteText?: string;
  /** Milliseconds since 1970, for "Criada em", "Editada em" and "Destacado em". */
  createdAt: number;
  updatedAt: number;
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
  /** The book of the viewer that sent it (M3-T04). */
  bookId?: string;
}

type Listener = { remove(): Promise<void> };
type ViewerEvent =
  | "selectionAction"
  | "annotationSaved"
  | "annotationEdited"
  | "annotationDeleted"
  | "positionChanged"
  | "viewerAction";

let desktopViewer: Promise<import("./pdf-viewer-desktop").DesktopPdfViewer> | undefined;

const viewer = registerPlugin<{
  open(options: PdfViewerOptions): Promise<void>;
  addListener(event: ViewerEvent, listener: (data: unknown) => void): Promise<Listener>;
}>("PdfViewer", {
  // M5-T03 (A-110): the Windows program draws the same viewer in the page with PDF.js.
  // Capacitor calls this once per listener added before the first one resolves: one
  // shared viewer, or the events would reach only the listeners of the last one.
  web: () => {
    desktopViewer ??= import("./pdf-viewer-desktop").then(
      ({ DesktopPdfViewer }) => new DesktopPdfViewer(),
    );
    return desktopViewer;
  },
});

/**
 * A CSS colour of tokens.css as Android reads it (`Color.parseColor`: `#rrggbb` or
 * `#aarrggbb`). CSS puts the alpha last (`#rgba`, `#rrggbbaa`) and the build's CSS minifier
 * picks the shortest form, so the Meia-noite scrim (black at 60%) reaches the app as a
 * 4-digit hex (REV-X04). Short and long hex, with or without alpha, and the functional RGB
 * notation are converted; anything else is passed on unchanged.
 */
export function androidColor(value: string): string {
  const css = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(css)?.[1];
  if (hex) {
    const long = hex.length <= 4 ? [...hex].map((digit) => digit + digit).join("") : hex;
    const rgb = long.slice(0, 6);
    return long.length === 8 ? `#${long.slice(6)}${rgb}` : `#${rgb}`;
  }
  const functional =
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(css);
  if (!functional) return css;
  const channel = (value: number) =>
    Math.round(Math.min(255, Math.max(0, value)))
      .toString(16)
      .padStart(2, "0");
  const [red, green, blue] = functional.slice(1, 4).map(Number) as [number, number, number];
  const alpha = functional[4] === undefined ? "" : channel(Number(functional[4]) * 255);
  return `#${alpha}${channel(red)}${channel(green)}${channel(blue)}`;
}

/** The saved annotations in the compact form the viewer draws (M3-T03). */
export function viewerMarks(annotations: readonly Annotation[]): string {
  const marks: ViewerMark[] = annotations.map(
    ({ id, page, rects, quote, style, color, note, createdAt, updatedAt }) => ({
      id,
      page,
      quote,
      rects: rects.flatMap(({ left, top, right, bottom }) => [left, top, right, bottom]),
      style,
      color,
      note: note !== undefined,
      ...(note === undefined ? {} : { noteText: note }),
      createdAt: Date.parse(createdAt),
      updatedAt: Date.parse(updatedAt),
    }),
  );
  return JSON.stringify(marks);
}

/** Where the viewer opens and what else it may offer (M3-T04). */
export interface ViewerOpening {
  start?: PdfPosition | null;
  focusId?: string;
  passage?: PassageBox[];
  passageStart?: string;
  passageEnd?: string;
  dynamicAvailable?: boolean;
  locale?: string;
  title?: string;
}

/** A box of a passage on one page of the original PDF, in points from the top left. */
export interface PassageBox {
  page: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The boxes of a Book block, one per page it covers (VIEW-ORIGINAL.md). A block joined
 * from two on the same page has more boxes than pages: their pages are unknown, so only
 * the first box, on the first page, is kept.
 */
export function blockPassage(origin: {
  pageFrom: number;
  pageTo: number;
  bbox?: { x: number; y: number; width: number; height: number }[];
}): PassageBox[] {
  const boxes = origin.bbox ?? [];
  const known = boxes.length === origin.pageTo - origin.pageFrom + 1 ? boxes : boxes.slice(0, 1);
  return known
    .map((box, index) => ({
      page: origin.pageFrom + index,
      left: box.x,
      top: box.y,
      right: box.x + box.width,
      bottom: box.y + box.height,
    }))
    .filter((box) => box.right > box.left && box.bottom > box.top);
}

/** The flat list the plugin reads: page, left, top, right, bottom for each box. */
export function passageValues(boxes: readonly PassageBox[]): number[] {
  return boxes.flatMap(({ page, left, top, right, bottom }) => [page, left, top, right, bottom]);
}

/**
 * Options for the Kotlin viewer: texts from TEXTOS.md, colours of the current theme and the
 * saved annotations of the book. With "Reduzir efeitos" the gradient becomes flat amber.
 */
export function viewerOptions(
  record: Pick<BookRecord, "id" | "pdfPath">,
  text: Text,
  color: (token: string) => string,
  dark: boolean,
  annotations: readonly Annotation[] = [],
  reduceEffects = false,
  opening: ViewerOpening = {},
): PdfViewerOptions {
  const token = (name: string) => androidColor(color(name));
  return {
    path: record.pdfPath,
    bookId: record.id,
    dark,
    labels: {
      back: text("common.back"),
      page: text("pdf.currentPage"),
      pageError: text("pdf.pageError"),
      retry: text("common.retry"),
      highlight: text("sel.highlight"),
      note: text("sel.note"),
      dynamic: text("sel.dynamic"),
      close: text("common.close"),
      cancel: text("common.cancel"),
      underline: text("hl.style.underline"),
      half: text("hl.style.half"),
      marker: text("hl.style.marker"),
      none: text("hl.style.none"),
      color: text("hl.color"),
      apply: text("hl.apply"),
      marking: text("hl.marking"),
      newNote: text("note.new"),
      saveNote: text("note.save"),
      more: text("card.more"),
      menuDynamic: text("pdf.menu.dynamic"),
      highlights: text("hl.title"),
      edit: text("common.edit"),
      delete: text("common.delete"),
      undo: text("common.undo"),
      done: text("common.done"),
      noteDeleted: text("toast.noteDeleted"),
      highlightDeleted: text("toast.highlightDeleted"),
      created: text("note.created"),
      edited: text("note.edited"),
      highlighted: text("hl.on"),
      autosaved: text("note.autosaved"),
      ocrTitle: text("pdf.ocr.title"),
      ocrBody: text("pdf.ocr.body"),
      ocrStopped: text("pdf.ocr.stopped"),
      ocrStoppedBody: text("pdf.ocr.stoppedBody"),
      ocrStop: text("ocr.stop"),
      ocrResume: text("ocr.resume"),
    },
    pc: {
      tip: text("pc.tip"),
      goPage: text("pc.goPage"),
      zoomIn: text("pc.zoomIn"),
      zoomOut: text("pc.zoomOut"),
      onePage: text("pc.onePage"),
      twoPages: text("pc.twoPages"),
      panel: text("pc.panel"),
      full: text("pc.full"),
      copy: text("pc.copy"),
      viewNote: text("pc.viewNote"),
      toc: text("pdf.menu.toc"),
      tocEmpty: text("pdf.toc.empty"),
      notes: text("notes.title"),
      notesEmpty: text("pc.notesHint"),
      highlightsEmpty: text("hl.empty.body"),
      page: text("hl.page"),
      hasNote: text("hl.hasNote"),
    },
    ...(opening.title ? { title: opening.title } : {}),
    locale: opening.locale ?? "pt-BR",
    ...(opening.start ? { start: opening.start } : {}),
    ...(opening.focusId ? { focusId: opening.focusId } : {}),
    ...(opening.passage?.length ? { passage: passageValues(opening.passage) } : {}),
    ...(opening.passage?.length && opening.passageStart
      ? { passageStart: opening.passageStart }
      : {}),
    ...(opening.passage?.length && opening.passageEnd ? { passageEnd: opening.passageEnd } : {}),
    dynamicAvailable: opening.dynamicAvailable ?? false,
    colors: {
      bg: token("--bg"),
      ink: token("--ink"),
      ink2: token("--ink2"),
      card: token("--card"),
      line: token("--line"),
      selection: token("--hl-blue"),
      amber: token("--amber"),
      hot1: token(reduceEffects ? "--amber" : "--hot-1"),
      hot2: token(reduceEffects ? "--amber" : "--hot-2"),
      onAmber: token("--on-amber"),
      scrim: token("--scrim"),
      danger: token("--danger"),
      toastBg: token("--tbg"),
      toastInk: token("--tfg"),
      yellow: token("--hl-yellow"),
      orange: token("--hl-orange"),
      green: token("--hl-green"),
      blue: token("--hl-blue"),
      pink: token("--hl-pink"),
    },
    annotations: viewerMarks(annotations),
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
  const { bookId } = event;
  return {
    action: action as SelectionAction,
    page,
    pageWidth,
    pageHeight,
    text,
    rects: boxes,
    ...(typeof bookId === "string" && bookId !== "" ? { bookId } : {}),
  };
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

/** A highlight or note the viewer drew and hands over to be saved (M3-T03). */
export interface ViewerAnnotation {
  id: string;
  bookId: string;
  page: number;
  pageWidth: number;
  pageHeight: number;
  text: string;
  rects: PageRect[];
  style: HighlightStyle;
  color: HighlightColor;
  note?: string;
}

/** Checks the `annotationSaved` event of the native viewer; anything malformed is dropped. */
export function parseViewerAnnotation(data: unknown): ViewerAnnotation | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const event = data as Record<string, unknown>;
  const { id, bookId, style, color, note } = event;
  const selection = parseSelectionAction({ ...event, action: "highlight" });
  if (!selection || typeof id !== "string" || id === "" || typeof bookId !== "string")
    return undefined;
  if (!(HIGHLIGHT_STYLES as readonly unknown[]).includes(style)) return undefined;
  if (!(HIGHLIGHT_COLORS as readonly unknown[]).includes(color)) return undefined;
  if (note !== undefined && note !== null && (typeof note !== "string" || note.trim() === ""))
    return undefined;
  // "none" draws only the note line: without a note nothing would show.
  if (style === "none" && typeof note !== "string") return undefined;
  const { action: _, bookId: __, ...rest } = selection;
  return {
    ...rest,
    id,
    bookId,
    style: style as HighlightStyle,
    color: color as HighlightColor,
    ...(typeof note === "string" ? { note } : {}),
  };
}

/**
 * The annotation to save for a viewer event, created now. The viewer shows pages as the
 * renderer turns them and the app does not know the page rotation yet, so the rectangles
 * are shares of the page as shown (rotation 0, A-090).
 */
export function annotationFromViewer(event: ViewerAnnotation, now: Date): Annotation {
  const time = now.toISOString();
  return parseAnnotation({
    id: event.id,
    bookId: event.bookId,
    page: event.page - 1,
    rects: unrotatedRects(event.rects, event.pageWidth, event.pageHeight, 0).map((rect) => ({
      left: Math.min(1, Math.max(0, rect.left)),
      top: Math.min(1, Math.max(0, rect.top)),
      right: Math.min(1, Math.max(0, rect.right)),
      bottom: Math.min(1, Math.max(0, rect.bottom)),
    })),
    quote: event.text,
    style: event.style,
    color: event.color,
    ...(event.note === undefined ? {} : { note: event.note }),
    createdAt: time,
    updatedAt: time,
  });
}

/**
 * Saves each highlight and note of the native viewer as soon as it arrives (A-014). The
 * plugin keeps an event that comes before this listener, so none is lost at startup.
 */
export function saveViewerAnnotations(library: Pick<LibraryStorage, "saveAnnotation">) {
  return viewer.addListener("annotationSaved", (data) => {
    const event = parseViewerAnnotation(data);
    if (!event) return;
    let annotation: Annotation;
    try {
      annotation = annotationFromViewer(event, new Date());
    } catch {
      return;
    }
    void library.saveAnnotation(annotation).catch(() => undefined);
  });
}

/** Calls `listener` for each valid selection action of the native viewer. */
export function onSelectionAction(listener: (selection: PdfSelectionAction) => void) {
  return viewer.addListener("selectionAction", (data) => {
    const selection = parseSelectionAction(data);
    if (selection) listener(selection);
  });
}

/** A note edited or a colour changed in the passage balloon (M3-T04). */
export interface ViewerEdit {
  id: string;
  bookId: string;
  style: HighlightStyle;
  color: HighlightColor;
  /** The note text; null keeps a plain highlight. */
  note: string | null;
}

/** Checks the `annotationEdited` event of the native viewer. */
export function parseViewerEdit(data: unknown): ViewerEdit | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const { id, bookId, style, color, note } = data as Record<string, unknown>;
  if (typeof id !== "string" || id === "" || typeof bookId !== "string") return undefined;
  if (!(HIGHLIGHT_STYLES as readonly unknown[]).includes(style)) return undefined;
  if (!(HIGHLIGHT_COLORS as readonly unknown[]).includes(color)) return undefined;
  if (note !== undefined && note !== null && (typeof note !== "string" || note.trim() === ""))
    return undefined;
  // "none" draws only the note line: without a note nothing would show.
  if (style === "none" && typeof note !== "string") return undefined;
  return {
    id,
    bookId,
    style: style as HighlightStyle,
    color: color as HighlightColor,
    note: typeof note === "string" ? note : null,
  };
}

/** The saved annotation with the edit applied now; `updatedAt` never goes back. */
export function editedAnnotation(saved: Annotation, edit: ViewerEdit, now: Date): Annotation {
  const { note: _, ...rest } = saved;
  const time = new Date(Math.max(now.getTime(), Date.parse(saved.createdAt))).toISOString();
  return parseAnnotation({
    ...rest,
    style: edit.style,
    color: edit.color,
    ...(edit.note === null ? {} : { note: edit.note }),
    updatedAt: time,
  });
}

/** What the viewer asks the app to do after it closes (TELAS-leitor-pdf §1 ⋮, §2 Dinâmico). */
export type ViewerAction =
  | { action: "dynamicHere"; bookId: string; page: number }
  | { action: "highlights"; bookId: string; page: number };

export function parseViewerAction(data: unknown): ViewerAction | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const { action, bookId, page } = data as Record<string, unknown>;
  if (action !== "dynamicHere" && action !== "highlights") return undefined;
  if (typeof bookId !== "string" || bookId === "") return undefined;
  if (typeof page !== "number" || !Number.isInteger(page) || page < 0) return undefined;
  return { action, bookId, page };
}

/** The `positionChanged` event: book, page from 0 and share of that page above the screen. */
export function parseViewerPosition(
  data: unknown,
): { bookId: string; position: PdfPosition } | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const { bookId, page, offset } = data as Record<string, unknown>;
  if (typeof bookId !== "string" || bookId === "") return undefined;
  if (typeof page !== "number" || !Number.isInteger(page) || page < 0) return undefined;
  if (typeof offset !== "number" || !Number.isFinite(offset)) return undefined;
  return { bookId, position: { page, offset: Math.min(1, Math.max(0, offset)) } };
}

/** The `annotationDeleted` event: the id of a highlight or note removed in the viewer. */
export function parseViewerDeletion(data: unknown): { id: string; bookId: string } | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const { id, bookId } = data as Record<string, unknown>;
  if (typeof id !== "string" || id === "" || typeof bookId !== "string") return undefined;
  return { id, bookId };
}

/**
 * Applies the edits and removals of the passage balloon as they arrive (A-014). An edit
 * of an annotation that is no longer saved is dropped.
 */
export function syncViewerChanges(
  library: Pick<LibraryStorage, "listAnnotations" | "saveAnnotation" | "removeAnnotation">,
  changed: () => void = () => undefined,
) {
  const edits = viewer.addListener("annotationEdited", (data) => {
    const edit = parseViewerEdit(data);
    if (!edit) return;
    void library
      .listAnnotations(edit.bookId)
      .then(async (saved) => {
        const current = saved.find((annotation) => annotation.id === edit.id);
        if (!current) return;
        await library.saveAnnotation(editedAnnotation(current, edit, new Date()));
        changed();
      })
      .catch(() => undefined);
  });
  const removals = viewer.addListener("annotationDeleted", (data) => {
    const removal = parseViewerDeletion(data);
    if (!removal) return;
    void library
      .removeAnnotation(removal.id)
      .then(changed)
      .catch(() => undefined);
  });
  return Promise.all([edits, removals]);
}

/** Calls `listener` with each position the viewer reports when it leaves the screen. */
export function onViewerPosition(
  listener: (bookId: string, position: PdfPosition) => void,
): Promise<Listener> {
  return viewer.addListener("positionChanged", (data) => {
    const event = parseViewerPosition(data);
    if (event) listener(event.bookId, event.position);
  });
}

/** Calls `listener` with each ⋮ action of the viewer, after it closed. */
export function onViewerAction(listener: (action: ViewerAction) => void): Promise<Listener> {
  return viewer.addListener("viewerAction", (data) => {
    const event = parseViewerAction(data);
    if (event) listener(event);
  });
}

/**
 * Opens the original PDF of a library book in the standard reading (M3-T01, A-088), with
 * its saved highlights and notes (M3-T03), at the saved position or at an annotation
 * (M3-T04). The PDF still opens when they cannot be read.
 */
export async function openOriginal(
  record: Pick<BookRecord, "id" | "pdfPath"> & { title?: string },
  text: Text,
  library: Pick<LibraryStorage, "listAnnotations" | "readPdfPosition">,
  opening: Omit<ViewerOpening, "locale"> = {},
) {
  const [annotations, saved] = await Promise.all([
    library.listAnnotations(record.id).catch(() => []),
    opening.start === undefined && !opening.focusId
      ? library.readPdfPosition(record.id).catch(() => null)
      : Promise.resolve(opening.start ?? null),
  ]);
  const root = document.documentElement;
  const style = getComputedStyle(root);
  return viewer.open(
    viewerOptions(
      record,
      text,
      (token) => style.getPropertyValue(token).trim(),
      root.style.colorScheme === "dark",
      annotations,
      root.classList.contains("reduce-effects"),
      {
        ...opening,
        start: saved,
        locale: root.lang || "pt-BR",
        ...(record.title ? { title: record.title } : {}),
      },
    ),
  );
}
