// M5-T03 (A-110): the standard reading in the Windows program. On Android the PDF opens in
// the Kotlin viewer (A-042); here the same `PdfViewer` plugin is drawn in the page with
// PDF.js: canvas pages, the PDF.js text layer for the selection, our selection bar and the
// saved marks. It sends the events of the Kotlin viewer, so `reading-flow.ts` is the same.
import { WebPlugin } from "@capacitor/core";
import { HIGHLIGHT_COLORS, type HighlightColor, type HighlightStyle } from "@pagepace/schema";
import {
  getDocument,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
  type PDFPageProxy,
  type RenderTask,
  TextLayer,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import { button, icon, modal, node, popover, toast, vectorIcon } from "../ui";
import { desktopFileUrl } from "./desktop";
import {
  type DesktopMark,
  fitWidth,
  lineRects,
  marksAt,
  nextZoom,
  pagePoints,
  pagesInBand,
  parseMarks,
  renderScale,
  topPosition,
  typedPage,
  viewerKey,
} from "./desktop-viewer-geometry";
import { shortDate } from "./details-format";
import type { PageRect, PdfViewerOptions } from "./pdf-viewer-android";
import { warmPdfjs } from "./pdfjs-worker-adapter";

/** Widest page at 1×, in CSS pixels (LACUNAS M5-T03): about a printed page at 125%. */
const READING_WIDTH = 960;
const PAGE_MARGIN = 16;
const PAGE_GAP = 12;
/** Canvas pixels of one page at most: keeps memory flat at 4× on a large screen. */
const MAX_PAGE_PIXELS = 12_000_000;
const LINE_PX = 48;
/** The top bar (64) and the space above the first page: where a page "starts" on screen. */
const TOP_INSET = 80;
const PICKER_STYLES: HighlightStyle[] = ["underline", "half", "marker"];
const NOTE_STYLES: HighlightStyle[] = ["underline", "half", "marker", "none"];
const DEFAULT_STYLE: HighlightStyle = "half";
const DEFAULT_COLOR: HighlightColor = "yellow";
const BACK_PATH = "M19 12H5M11 6l-6 6 6 6";
const MORE_PATH = "M12 5h.01M12 12h.01M12 19h.01";
const CLOSE_PATH = "M6 6l12 12M18 6L6 18";
const HIGHLIGHT_PATH = "M4 20h16M7 16l9-9 3 3-9 9H7z";
const NOTE_PATH = "M5 4h14v12l-4 4H5zM15 20v-4h4";
const DYNAMIC_PATH = "M8 5v14l11-7z";

type Emit = (event: string, data: Record<string, unknown>) => void;

/** What the probe of the shell reads about the viewer (`desktop-probe.ts`). */
export interface ViewerProbe {
  firstPageMs: number | null;
  pageCount: number;
  rendered: () => number;
  scrollTo(page: number): void;
  idle(): Promise<void>;
  close(): void;
}

let current: ViewerSession | undefined;
let firstPaint: ((probe: ViewerProbe) => void) | undefined;

/** Resolves with the next viewer that shows its first page (the probe of the shell). */
export function nextViewer(): Promise<ViewerProbe> {
  return new Promise((resolve) => {
    firstPaint = resolve;
  });
}

export class DesktopPdfViewer extends WebPlugin {
  async open(options: PdfViewerOptions): Promise<void> {
    current?.close(false);
    current = new ViewerSession(options, (event, data) => this.notifyListeners(event, data, true));
    await current.ready;
  }
}

interface PageState {
  element: HTMLDivElement;
  marks: HTMLDivElement;
  width: number;
  height: number;
  known: boolean;
  canvas?: HTMLCanvasElement;
  text?: HTMLDivElement;
  task?: RenderTask;
  layer?: TextLayer;
  proxy?: PDFPageProxy;
  scale?: number;
  generation: number;
}

interface Selected {
  page: number;
  pageWidth: number;
  pageHeight: number;
  text: string;
  rects: PageRect[];
}

class ViewerSession {
  readonly ready: Promise<void>;
  private readonly root = node("section", undefined, "pdfv");
  private readonly top = node("header", undefined, "pdfv-top");
  private readonly scroller = node("div", undefined, "pdfv-scroll");
  private readonly sheet = node("div", undefined, "pdfv-pages");
  private readonly pageField = node("input", undefined, "pdfv-page-field");
  private readonly pageTotal = node("span", undefined, "pdfv-page-total");
  private readonly bar = node("div", undefined, "pdfv-bar");
  private readonly balloon = node("div", undefined, "pdfv-balloon");
  private readonly app = document.querySelector("main");
  /** Whether the library was already out of reach (the Highlights screen is open below). */
  private readonly appWasInert = this.app?.inert ?? false;
  private readonly returnFocus = document.activeElement as HTMLElement | null;
  private loading?: PDFDocumentLoadingTask;
  private doc?: PDFDocumentProxy;
  private pages: PageState[] = [];
  private tops: number[] = [];
  private heights: number[] = [];
  private marks: DesktopMark[];
  private zoom = 1;
  private baseScale = 1;
  private lastScroll = 0;
  private frame = 0;
  private closed = false;
  private selected?: Selected;
  private pinned?: DesktopMark;
  private picker?: { style: HighlightStyle; color: HighlightColor; editing?: DesktopMark };
  private preview?: HTMLDivElement;
  private pointerDown?: { x: number; y: number };
  private firstPageMs: number | null = null;
  private readonly opened = performance.now();
  private readonly cleanup: Array<() => void> = [];
  private renders = new Set<Promise<void>>();

  constructor(
    private readonly options: PdfViewerOptions,
    private readonly emit: Emit,
  ) {
    this.marks = parseMarks(options.annotations);
    this.build();
    this.ready = this.load().catch((error) => {
      this.showFailure();
      throw error;
    });
  }

  private get labels() {
    return this.options.labels;
  }

  private build() {
    const { labels } = this;
    this.root.setAttribute("aria-label", labels.page);
    const back = icon(labels.back, "", () => this.close(true), "icon pdfv-icon");
    back.append(vectorIcon(BACK_PATH));
    this.pageField.inputMode = "numeric";
    this.pageField.setAttribute("aria-label", labels.page);
    this.pageField.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      const page = typedPage(this.pageField.value, this.pages.length);
      if (page !== undefined) this.goToPage(page - 1);
      this.showPage();
      this.scroller.focus({ preventScroll: true });
    });
    this.pageField.addEventListener("blur", () => this.showPage());
    const pageBox = node("label", undefined, "pdfv-page");
    pageBox.append(this.pageField, this.pageTotal);
    const more = icon(labels.more, "", () => this.openMenu(more), "icon pdfv-icon");
    more.append(vectorIcon(MORE_PATH));
    this.top.append(back, pageBox, more);
    this.scroller.tabIndex = 0;
    this.scroller.setAttribute("aria-label", labels.page);
    this.scroller.append(this.sheet);
    this.bar.hidden = true;
    this.bar.setAttribute("role", "toolbar");
    // A press on the bar keeps the text selected (TELAS-leitor-pdf §2).
    this.bar.addEventListener("pointerdown", (event) => {
      if (!(event.target instanceof HTMLTextAreaElement)) event.preventDefault();
    });
    this.balloon.hidden = true;
    this.balloon.setAttribute("role", "status");
    this.root.append(this.top, this.scroller, this.bar, this.balloon);

    this.listen(this.scroller, "scroll", () => this.onScroll());
    this.listen(this.scroller, "wheel", (event) => this.onWheel(event as WheelEvent), {
      passive: false,
    });
    this.listen(this.scroller, "pointerdown", (event) => {
      const { clientX: x, clientY: y } = event as PointerEvent;
      this.pointerDown = { x, y };
    });
    this.listen(this.scroller, "pointerup", (event) => this.onPointerUp(event as PointerEvent));
    this.listen(this.scroller, "pointermove", (event) => this.onHover(event as PointerEvent));
    this.listen(this.scroller, "pointerleave", () => {
      if (!this.pinned) this.hideBalloon();
    });
    this.listen(document, "selectionchange", () => this.onSelection());
    this.listen(window, "keydown", (event) => this.onKey(event as KeyboardEvent));
    this.listen(window, "resize", () => this.layout(true));
    this.listen(window, "pagepace-back", (event) => this.onBack(event));
    this.listen(document, "visibilitychange", () => {
      if (document.hidden) this.savePosition();
    });

    if (this.app) this.app.inert = true;
    document.body.append(this.root);
    this.scroller.focus({ preventScroll: true });
  }

  private listen(
    target: EventTarget,
    type: string,
    handler: (event: Event) => void,
    options?: AddEventListenerOptions,
  ) {
    target.addEventListener(type, handler, options);
    this.cleanup.push(() => target.removeEventListener(type, handler, options));
  }

  private async load() {
    await warmPdfjs();
    const url = await desktopFileUrl(this.options.path);
    const assets = new URL(`${import.meta.env.BASE_URL}pdfjs/`, location.origin);
    this.loading = getDocument({
      url,
      standardFontDataUrl: new URL("standard_fonts/", assets).href,
      cMapUrl: new URL("cmaps/", assets).href,
      cMapPacked: true,
      wasmUrl: new URL("wasm/", assets).href,
    });
    const doc = await this.loading.promise;
    if (this.closed) return;
    this.doc = doc;
    const start = this.options.start;
    const focus = this.marks.find((mark) => mark.id === this.options.focusId);
    const passage = this.passageBoxes();
    const startPage = focus?.page ?? passage[0]?.page ?? start?.page ?? 0;
    const target = Math.min(doc.numPages - 1, Math.max(0, startPage));
    // The page to open and the first one give the sizes before anything is drawn.
    const first = await doc.getPage(1);
    const size = first.getViewport({ scale: 1 });
    for (let index = 0; index < doc.numPages; index += 1) {
      const element = node("div", undefined, "pdfv-page-box");
      element.dataset.page = String(index);
      const marks = node("div", undefined, "pdfv-marks");
      element.append(marks);
      this.pages.push({
        element,
        marks,
        width: size.width,
        height: size.height,
        known: index === 0,
        generation: 0,
      });
      this.sheet.append(element);
    }
    if (target > 0) await this.measure(target);
    this.pageTotal.textContent = `/ ${doc.numPages}`;
    this.layout(false);
    for (const state of this.pages.keys()) this.drawMarks(state);
    this.drawPassage(passage);
    if (focus) this.centerOn(focus.page, focus.rects);
    else if (passage[0])
      this.centerOn(
        passage[0].page,
        passage.filter((box) => box.page === passage[0]?.page),
      );
    else if (start) this.scrollToPosition(target, start.offset);
    this.update();
    if (focus) this.flash(focus.page, focus.rects);
    else if (passage[0])
      this.flash(
        passage[0].page,
        passage.filter((box) => box.page === passage[0]?.page),
      );
  }

  private async measure(index: number) {
    const state = this.pages[index];
    if (!this.doc || !state || state.known) return;
    const page = await this.doc.getPage(index + 1);
    const viewport = page.getViewport({ scale: 1 });
    state.width = viewport.width;
    state.height = viewport.height;
    state.known = true;
  }

  /** Sizes of every page box at the current zoom; keeps the page at the top in place. */
  private layout(keep: boolean) {
    const before = keep ? topPosition(this.tops, this.heights, this.viewTop()) : undefined;
    const reference = this.pages[0]?.width ?? 612;
    const width = fitWidth(this.scroller.clientWidth, READING_WIDTH, PAGE_MARGIN);
    this.baseScale = width / reference;
    const scale = this.baseScale * this.zoom;
    for (const state of this.pages) {
      state.element.style.width = `${Math.round(state.width * scale)}px`;
      state.element.style.height = `${Math.round(state.height * scale)}px`;
    }
    this.sheet.style.gap = `${PAGE_GAP}px`;
    this.measureTops();
    if (before) this.scrollToPosition(before.page, before.offset);
    if (keep) this.update();
  }

  private measureTops() {
    this.tops = this.pages.map((state) => state.element.offsetTop);
    this.heights = this.pages.map((state) => state.element.offsetHeight);
  }

  private scrollToPosition(page: number, offset: number) {
    const top = this.tops[page] ?? 0;
    this.scroller.scrollTop = top + (this.heights[page] ?? 0) * offset - TOP_INSET;
  }

  /** The point of the content just under the top bar. */
  private viewTop() {
    return this.scroller.scrollTop + TOP_INSET;
  }

  private goToPage(page: number) {
    const index = Math.min(this.pages.length - 1, Math.max(0, page));
    this.scrollToPosition(index, 0);
  }

  /** Puts the rectangles (shares or points) of a page in the middle of the screen. */
  private centerOn(page: number, rects: ReadonlyArray<PageRect | PassageBox>) {
    const state = this.pages[page];
    if (!state || rects.length === 0) return;
    const shares = rects.map((rect) => this.share(page, rect));
    const top = Math.min(...shares.map((rect) => rect.top));
    const bottom = Math.max(...shares.map((rect) => rect.bottom));
    const middle = (this.tops[page] ?? 0) + ((top + bottom) / 2) * (this.heights[page] ?? 0);
    this.scroller.scrollTop = middle - this.scroller.clientHeight / 2;
  }

  /** A passage box is in points; a mark is already in shares. */
  private share(page: number, rect: PageRect | PassageBox): PageRect {
    if (!("page" in rect)) return rect;
    const state = this.pages[page];
    const width = state?.width ?? 1;
    const height = state?.height ?? 1;
    return {
      left: rect.left / width,
      top: rect.top / height,
      right: rect.right / width,
      bottom: rect.bottom / height,
    };
  }

  private passageBoxes(): PassageBox[] {
    const values = this.options.passage ?? [];
    const boxes: PassageBox[] = [];
    for (let index = 0; index + 4 < values.length; index += 5) {
      const [page = -1, left = 0, top = 0, right = 0, bottom = 0] = values.slice(index, index + 5);
      if (Number.isInteger(page) && page >= 0 && right > left && bottom > top)
        boxes.push({ page, left, top, right, bottom });
    }
    return boxes;
  }

  private onScroll() {
    const scrollTop = this.scroller.scrollTop;
    // The top bar leaves when the page scrolls down and comes back when it scrolls up.
    const down = scrollTop > this.lastScroll + 2;
    const up = scrollTop < this.lastScroll - 2;
    if (down && scrollTop > 64 && !this.pageField.matches(":focus"))
      this.top.classList.add("pdfv-away");
    else if (up) this.top.classList.remove("pdfv-away");
    this.lastScroll = scrollTop;
    if (!this.pinned) this.hideBalloon();
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.update();
    });
  }

  /** Draws the pages near the screen and lets go of the others (TELAS-leitor-pdf §1). */
  private update() {
    if (this.closed || !this.doc) return;
    const top = this.scroller.scrollTop;
    const height = this.scroller.clientHeight;
    const near = new Set(pagesInBand(this.tops, this.heights, top - height, top + 2 * height));
    const scale = this.baseScale * this.zoom;
    for (const [index, state] of this.pages.entries()) {
      if (!near.has(index)) this.release(state);
      else if (state.scale !== scale) this.track(this.render(index, scale));
    }
    this.showPage();
  }

  private track(work: Promise<void>) {
    this.renders.add(work);
    void work.finally(() => this.renders.delete(work));
  }

  private showPage() {
    if (this.pageField.matches(":focus")) return;
    const { page } = topPosition(this.tops, this.heights, this.viewTop() + 1);
    this.pageField.value = String(page + 1);
  }

  private async render(index: number, scale: number) {
    const state = this.pages[index];
    if (!state || !this.doc) return;
    this.release(state);
    state.scale = scale;
    const generation = ++state.generation;
    let page: PDFPageProxy;
    try {
      page = await this.doc.getPage(index + 1);
    } catch {
      this.pageError(index);
      return;
    }
    if (generation !== state.generation || this.closed) return;
    state.proxy = page;
    const shown = page.getViewport({ scale: 1 });
    if (!state.known || shown.width !== state.width || shown.height !== state.height) {
      state.width = shown.width;
      state.height = shown.height;
      state.known = true;
      this.layout(true);
      if (state.scale !== scale) return;
    }
    const viewport = page.getViewport({ scale });
    const pixels = renderScale(scale, devicePixelRatio, shown.width, shown.height, MAX_PAGE_PIXELS);
    const output = page.getViewport({ scale: pixels });
    const canvas = node("canvas", undefined, "pdfv-canvas");
    canvas.width = Math.floor(output.width);
    canvas.height = Math.floor(output.height);
    canvas.setAttribute("aria-hidden", "true");
    state.canvas = canvas;
    state.element.prepend(canvas);
    const task = page.render({ canvas, viewport: output });
    state.task = task;
    try {
      await task.promise;
    } catch (error) {
      if ((error as { name?: string })?.name !== "RenderingCancelledException")
        this.pageError(index);
      return;
    }
    if (generation !== state.generation || this.closed) return;
    state.task = undefined;
    if (this.firstPageMs === null) {
      this.firstPageMs = Math.round(performance.now() - this.opened);
      firstPaint?.(this.probe());
      firstPaint = undefined;
    }
    const text = node("div", undefined, "textLayer");
    text.style.setProperty("--total-scale-factor", String(scale));
    text.style.setProperty("--scale-round-x", "1px");
    text.style.setProperty("--scale-round-y", "1px");
    state.text = text;
    state.element.append(text);
    const layer = new TextLayer({
      textContentSource: page.streamTextContent(),
      container: text,
      viewport,
    });
    state.layer = layer;
    await layer.render().catch(() => undefined);
  }

  private release(state: PageState) {
    state.generation += 1;
    state.scale = undefined;
    state.task?.cancel();
    state.task = undefined;
    state.layer?.cancel();
    state.layer = undefined;
    if (state.canvas) {
      // A zero size frees the canvas memory at once in Chromium.
      state.canvas.width = 0;
      state.canvas.height = 0;
      state.canvas.remove();
      state.canvas = undefined;
    }
    state.text?.remove();
    state.text = undefined;
    state.proxy?.cleanup();
    state.proxy = undefined;
    state.element.querySelector(".pdfv-page-error")?.remove();
  }

  private pageError(index: number) {
    const state = this.pages[index];
    if (!state) return;
    this.release(state);
    const box = node("div", undefined, "pdfv-page-error");
    const retry = button(this.labels.retry, () => {
      box.remove();
      this.track(this.render(index, this.baseScale * this.zoom));
    });
    box.append(node("p", this.labels.pageError), retry);
    state.element.append(box);
  }

  private setZoom(next: number) {
    const zoom = Math.min(4, Math.max(1, next));
    if (zoom === this.zoom) return;
    this.zoom = zoom;
    this.layout(true);
  }

  private onWheel(event: WheelEvent) {
    if (!event.ctrlKey) return;
    // Ctrl and the wheel zoom the page, not the window.
    event.preventDefault();
    this.setZoom(nextZoom(this.zoom, event.deltaY < 0 ? 1 : -1));
  }

  private onKey(event: KeyboardEvent) {
    if (this.closed || event.defaultPrevented || document.querySelector("dialog[open]")) return;
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
    if (target instanceof HTMLButtonElement && (event.key === " " || event.key === "Enter")) return;
    const key = viewerKey(event);
    if (!key) return;
    event.preventDefault();
    const height = this.scroller.clientHeight;
    const { page } = topPosition(this.tops, this.heights, this.viewTop() + 1);
    switch (key.kind) {
      case "scroll":
        this.scroller.scrollBy({
          top: key.direction * (key.by === "line" ? LINE_PX : height * 0.9),
        });
        break;
      case "page":
        this.goToPage(page + key.direction);
        break;
      case "edge":
        this.goToPage(key.to === "first" ? 0 : this.pages.length - 1);
        break;
      case "zoom":
        this.setZoom(key.direction === 0 ? 1 : nextZoom(this.zoom, key.direction));
        break;
      case "goToPage":
        this.top.classList.remove("pdfv-away");
        this.pageField.select();
        this.pageField.focus();
        break;
    }
  }

  /** Esc and the back of the window: the balloon, then the selection, then the viewer. */
  private onBack(event: Event) {
    if (event.defaultPrevented || this.closed) return;
    event.preventDefault();
    if (this.pinned || !this.balloon.hidden) {
      this.hideBalloon();
      return;
    }
    if (this.picker || this.selected) {
      this.endSelection();
      return;
    }
    this.close(true);
  }

  // Selection (TELAS-leitor-pdf §2)

  private onSelection() {
    if (this.picker) return;
    const selection = document.getSelection();
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    const pageOf = (target: Node | null) =>
      (target instanceof Element ? target : target?.parentElement)?.closest<HTMLElement>(
        ".pdfv-page-box",
      );
    if (!selection || !range || selection.isCollapsed) {
      this.selected = undefined;
      this.showBar();
      return;
    }
    const start = pageOf(range.startContainer);
    const end = pageOf(range.endContainer);
    // A selection stays inside one page (crossing pages is for later, TELAS §2).
    if (!start || start !== end || !this.root.contains(start)) {
      this.selected = undefined;
      this.showBar();
      return;
    }
    const index = Number(start.dataset.page);
    const state = this.pages[index];
    const words = selection.toString().replace(/\s+/g, " ").trim();
    if (!state || words === "") {
      this.selected = undefined;
      this.showBar();
      return;
    }
    const box = start.getBoundingClientRect();
    const lines = lineRects(
      [...range.getClientRects()].filter(
        (rect) =>
          rect.right > box.left &&
          rect.left < box.right &&
          rect.bottom > box.top &&
          rect.top < box.bottom,
      ),
    );
    const rects = pagePoints(lines, box, state.width, state.height);
    if (rects.length === 0) return;
    this.selected = {
      page: index + 1,
      pageWidth: state.width,
      pageHeight: state.height,
      text: words,
      rects,
    };
    this.hideBalloon();
    this.showBar();
  }

  private selectionEvent(selected: Selected) {
    return {
      bookId: this.options.bookId,
      page: selected.page,
      pageWidth: selected.pageWidth,
      pageHeight: selected.pageHeight,
      text: selected.text,
      rects: selected.rects.flatMap(({ left, top, right, bottom }) => [left, top, right, bottom]),
    };
  }

  private showBar() {
    if (this.picker) return;
    const selected = this.selected;
    this.bar.classList.remove("pdfv-picker");
    if (!selected) {
      this.bar.hidden = true;
      this.bar.replaceChildren();
      return;
    }
    const { labels } = this;
    const action = (label: string, path: string, run: () => void) => {
      const control = button("", run, "pdfv-action");
      control.append(vectorIcon(path), node("span", label));
      return control;
    };
    this.bar.replaceChildren(
      action(labels.highlight, HIGHLIGHT_PATH, () => this.openPicker()),
      action(labels.note, NOTE_PATH, () => this.openNote()),
      action(labels.dynamic, DYNAMIC_PATH, () => {
        const event = this.selectionEvent(selected);
        this.close(true);
        this.emit("selectionAction", { action: "dynamic", ...event });
      }),
    );
    this.bar.hidden = false;
  }

  private endSelection() {
    this.picker = undefined;
    this.clearPreview();
    this.selected = undefined;
    document.getSelection()?.removeAllRanges();
    this.bar.classList.remove("pdfv-picker");
    this.bar.hidden = true;
    this.bar.replaceChildren();
  }

  /** The style and colour picker in the expanded bar ("Destacar"), also to edit a mark. */
  private openPicker(editing?: DesktopMark) {
    const { labels } = this;
    this.picker = {
      style: editing && editing.style !== "none" ? editing.style : DEFAULT_STYLE,
      color: editing?.color ?? DEFAULT_COLOR,
      ...(editing ? { editing } : {}),
    };
    const picker = this.picker;
    const header = node("div", undefined, "pdfv-picker-header");
    const close = icon(labels.close, "", () => this.endSelection(), "icon pdfv-icon");
    close.append(vectorIcon(CLOSE_PATH));
    header.append(node("h2", labels.highlight, "pdfv-picker-title"), close);
    const styles = this.choices(
      labels.marking,
      PICKER_STYLES.map((style) => ({ value: style, label: this.styleLabel(style) })),
      picker.style,
      (style) => {
        picker.style = style;
        this.showPreview();
      },
    );
    const colors = this.colorChoices(picker.color, (color) => {
      picker.color = color;
      this.showPreview();
    });
    const apply = button(labels.apply, () => this.applyHighlight(), "primary");
    this.bar.replaceChildren(header, styles, colors, apply);
    this.bar.classList.add("pdfv-picker");
    this.bar.hidden = false;
    this.showPreview();
    apply.focus({ preventScroll: true });
  }

  private applyHighlight() {
    const picker = this.picker;
    if (!picker) return;
    if (picker.editing) {
      const mark = { ...picker.editing, style: picker.style, color: picker.color };
      this.emit("annotationEdited", {
        id: mark.id,
        bookId: this.options.bookId,
        style: mark.style,
        color: mark.color,
        note: mark.noteText ?? null,
      });
      this.replaceMark({ ...mark, updatedAt: Date.now() });
      this.endSelection();
      return;
    }
    const selected = this.selected;
    if (!selected) return;
    this.save(selected, picker.style, picker.color);
    this.endSelection();
  }

  private save(selected: Selected, style: HighlightStyle, color: HighlightColor, note?: string) {
    const id = crypto.randomUUID();
    this.emit("annotationSaved", {
      ...this.selectionEvent(selected),
      id,
      style,
      color,
      ...(note === undefined ? {} : { note }),
    });
    const now = Date.now();
    this.replaceMark({
      id,
      page: selected.page - 1,
      rects: selected.rects.map((rect) => ({
        left: rect.left / selected.pageWidth,
        top: rect.top / selected.pageHeight,
        right: rect.right / selected.pageWidth,
        bottom: rect.bottom / selected.pageHeight,
      })),
      quote: selected.text,
      style,
      color,
      ...(note === undefined ? {} : { noteText: note }),
      createdAt: now,
      updatedAt: now,
    });
  }

  /** "Nota": the note dialog for a selection, or to edit a saved note. */
  private openNote(editing?: DesktopMark) {
    const { labels } = this;
    const selected = this.selected;
    if (!editing && !selected) return;
    const { dialog, body } = modal(labels.newNote);
    dialog.classList.add("pdfv-note-dialog");
    let style: HighlightStyle = editing?.style ?? DEFAULT_STYLE;
    let color: HighlightColor = editing?.color ?? DEFAULT_COLOR;
    const quote = node("blockquote", editing?.quote ?? selected?.text ?? "", "annotation-quote");
    const field = node("textarea", undefined, "annotation-note");
    field.setAttribute("aria-label", labels.note);
    field.value = editing?.noteText ?? "";
    const styles = this.choices(
      labels.marking,
      NOTE_STYLES.map((value) => ({ value, label: this.styleLabel(value) })),
      style,
      (value) => {
        style = value;
      },
    );
    const colors = this.colorChoices(color, (value) => {
      color = value;
    });
    const cancel = button(labels.cancel, () => dialog.close());
    const save = button(
      labels.saveNote,
      () => {
        const note = field.value;
        if (note.trim() === "") return;
        if (editing) {
          this.emit("annotationEdited", {
            id: editing.id,
            bookId: this.options.bookId,
            style,
            color,
            note,
          });
          this.replaceMark({ ...editing, style, color, noteText: note, updatedAt: Date.now() });
        } else if (selected) {
          this.save(selected, style, color, note);
          this.endSelection();
        }
        dialog.close();
      },
      "primary",
    );
    const sync = () => {
      save.disabled = field.value.trim() === "";
    };
    field.addEventListener("input", sync);
    sync();
    const actions = node("div", undefined, "pdfv-note-actions");
    actions.append(cancel, save);
    body.append(
      quote,
      field,
      node("p", labels.marking, "annotation-label"),
      styles,
      colors,
      actions,
    );
    dialog.addEventListener("close", () => this.scroller.focus({ preventScroll: true }), {
      once: true,
    });
    dialog.showModal();
    field.focus();
  }

  private styleLabel(style: HighlightStyle) {
    const { labels } = this;
    return {
      underline: labels.underline,
      half: labels.half,
      marker: labels.marker,
      none: labels.none,
    }[style];
  }

  private choices<T extends string>(
    label: string,
    options: ReadonlyArray<{ value: T; label: string }>,
    initial: T,
    changed: (value: T) => void,
  ) {
    const group = node("div", undefined, "segmented segmented-compact");
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-label", label);
    const items = options.map((option) => {
      const choice = button(
        option.label,
        () => {
          for (const other of items) other.setAttribute("aria-checked", String(other === choice));
          changed(option.value);
        },
        "segmented-option",
      );
      choice.setAttribute("role", "radio");
      choice.setAttribute("aria-checked", String(option.value === initial));
      return choice;
    });
    group.append(...items);
    return group;
  }

  private colorChoices(initial: HighlightColor, changed: (color: HighlightColor) => void) {
    const group = node("div", undefined, "annotation-colors");
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-label", this.labels.color);
    const dots = HIGHLIGHT_COLORS.map((color, index) => {
      const dot = button(
        "",
        () => {
          for (const other of dots) other.setAttribute("aria-checked", String(other === dot));
          changed(color);
        },
        `annotation-color hl-${color}`,
      );
      dot.setAttribute("role", "radio");
      dot.setAttribute("aria-label", `${this.labels.color} ${index + 1}`);
      dot.setAttribute("aria-checked", String(color === initial));
      return dot;
    });
    group.append(...dots);
    return group;
  }

  private showPreview() {
    this.clearPreview();
    const picker = this.picker;
    if (!picker) return;
    if (picker.editing) {
      const mark = { ...picker.editing, style: picker.style, color: picker.color };
      this.replaceMark(mark, false);
      return;
    }
    const selected = this.selected;
    const state = selected && this.pages[selected.page - 1];
    if (!selected || !state) return;
    this.preview = this.markElement({
      id: "preview",
      page: selected.page - 1,
      rects: selected.rects.map((rect) =>
        this.share(selected.page - 1, { ...rect, page: selected.page - 1 }),
      ),
      quote: selected.text,
      style: picker.style,
      color: picker.color,
      createdAt: 0,
      updatedAt: 0,
    });
    state.marks.append(this.preview);
  }

  private clearPreview() {
    this.preview?.remove();
    this.preview = undefined;
    const editing = this.picker?.editing;
    if (editing) this.drawMarks(editing.page);
  }

  // Saved marks (M3-T03, M3-T04)

  private replaceMark(mark: DesktopMark, keep = true) {
    if (keep) {
      this.marks = [...this.marks.filter((other) => other.id !== mark.id), mark];
      this.drawMarks(mark.page);
      return;
    }
    const state = this.pages[mark.page];
    if (!state) return;
    const shown = this.marks.map((other) => (other.id === mark.id ? mark : other));
    this.paintMarks(
      state,
      shown.filter((other) => other.page === mark.page),
    );
  }

  private drawMarks(page: number) {
    const state = this.pages[page];
    if (state)
      this.paintMarks(
        state,
        this.marks.filter((mark) => mark.page === page),
      );
  }

  private paintMarks(state: PageState, marks: readonly DesktopMark[]) {
    const elements = marks.map((mark) => this.markElement(mark));
    // One dot in the right margin for each note, on its first line (REV-X02).
    const dots = marks
      .filter((mark) => mark.noteText !== undefined)
      .map((mark) => {
        const first = [...mark.rects].sort((a, b) => a.top - b.top || a.left - b.left)[0];
        const dot = button("", () => this.pin(mark), `pdfv-note-dot hl-${mark.color}`);
        dot.setAttribute("aria-label", this.labels.note);
        dot.style.top = `${(((first?.top ?? 0) + (first?.bottom ?? 0)) / 2) * 100}%`;
        dot.addEventListener("pointerenter", () => {
          if (!this.pinned) this.showBalloon(mark, false);
        });
        return dot;
      });
    state.marks.replaceChildren(...elements, ...dots);
    if (this.preview) state.marks.append(this.preview);
  }

  private markElement(mark: DesktopMark) {
    const element = node("div", undefined, `pdfv-mark pdfv-${mark.style} hl-${mark.color}`);
    element.dataset.id = mark.id;
    if (mark.noteText !== undefined) element.classList.add("pdfv-noted");
    for (const rect of mark.rects) {
      const piece = node("span", undefined, "pdfv-mark-rect");
      this.place(piece, rect);
      element.append(piece);
    }
    return element;
  }

  private place(element: HTMLElement, rect: PageRect) {
    element.style.left = `${rect.left * 100}%`;
    element.style.top = `${rect.top * 100}%`;
    element.style.width = `${(rect.right - rect.left) * 100}%`;
    element.style.height = `${(rect.bottom - rect.top) * 100}%`;
  }

  /** "Ver original" (M3-T05): the passage stays underlined while the viewer is open. */
  private drawPassage(boxes: readonly PassageBox[]) {
    for (const box of boxes) {
      const state = this.pages[box.page];
      if (!state) continue;
      const line = node("span", undefined, "pdfv-passage");
      this.place(line, this.share(box.page, box));
      state.marks.append(line);
    }
  }

  /** Flashes the rectangles once (250 ms up, 1 s out, REV-X03). */
  private flash(page: number, rects: ReadonlyArray<PageRect | PassageBox>) {
    const state = this.pages[page];
    if (!state) return;
    for (const rect of rects) {
      const glow = node("span", undefined, "pdfv-flash");
      this.place(glow, this.share(page, rect));
      glow.addEventListener("animationend", () => glow.remove(), { once: true });
      state.element.append(glow);
    }
  }

  /** The marks under the pointer, if it is on a page. */
  private marksUnder(event: PointerEvent): DesktopMark[] {
    const target = event.target instanceof Element ? event.target : null;
    const box = target?.closest<HTMLElement>(".pdfv-page-box");
    if (!box) return [];
    const page = Number(box.dataset.page);
    const bounds = box.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    return marksAt(this.marks, page, x, y, 2 / bounds.width, 2 / bounds.height);
  }

  /** M5-T03: a note shows its balloon while the pointer rests on its passage. */
  private onHover(event: PointerEvent) {
    if (this.pinned || this.picker || event.buttons !== 0) return;
    const note = this.marksUnder(event).find((mark) => mark.noteText !== undefined);
    this.root.classList.toggle("pdfv-over-note", note !== undefined);
    if (!note) {
      if (!this.balloon.hidden && !(event.target as Element)?.closest?.(".pdfv-note-dot"))
        this.hideBalloon();
      return;
    }
    if (this.balloon.dataset.id !== note.id) this.showBalloon(note, false);
  }

  /** A click on a mark (without selecting) opens its balloon with Editar and Excluir. */
  private onPointerUp(event: PointerEvent) {
    const start = this.pointerDown;
    this.pointerDown = undefined;
    if (event.button !== 0 || !start) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return;
    if (this.picker) return;
    const selection = document.getSelection();
    if (selection && !selection.isCollapsed) return;
    const mark = this.marksUnder(event)[0];
    if (mark) this.pin(mark);
    else this.hideBalloon();
  }

  private pin(mark: DesktopMark) {
    this.pinned = mark;
    this.showBalloon(mark, true);
  }

  private dated(template: string, time: number) {
    const locale = this.options.locale;
    const date = shortDate(locale, time);
    const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(
      time,
    );
    return template.replace("{date}", date).replace("{time}", clock);
  }

  private showBalloon(mark: DesktopMark, pinned: boolean) {
    const { labels } = this;
    const state = this.pages[mark.page];
    if (!state) return;
    this.balloon.dataset.id = mark.id;
    this.balloon.classList.toggle("pdfv-pinned", pinned);
    const parts: HTMLElement[] = [];
    if (mark.noteText !== undefined) parts.push(node("p", mark.noteText, "pdfv-balloon-note"));
    const dates =
      mark.noteText !== undefined
        ? [
            this.dated(labels.created, mark.createdAt),
            ...(mark.updatedAt > mark.createdAt ? [this.dated(labels.edited, mark.updatedAt)] : []),
          ]
        : [this.dated(labels.highlighted, mark.createdAt)];
    parts.push(node("p", dates.join(" · "), "pdfv-balloon-dates"));
    if (pinned) {
      const actions = node("div", undefined, "pdfv-balloon-actions");
      actions.append(
        button(labels.edit, () => {
          this.hideBalloon();
          if (mark.noteText !== undefined) this.openNote(mark);
          else this.openPicker(mark);
        }),
        button(labels.delete, () => this.remove(mark), "danger-outline"),
      );
      parts.push(actions);
    }
    this.balloon.replaceChildren(...parts);
    this.balloon.hidden = false;
    // Below the passage, arrow up (TELAS-leitor-pdf §2); above it near the bottom.
    const bounds = state.element.getBoundingClientRect();
    const left = Math.min(...mark.rects.map((rect) => rect.left)) * bounds.width + bounds.left;
    const bottom = Math.max(...mark.rects.map((rect) => rect.bottom)) * bounds.height + bounds.top;
    const top = Math.min(...mark.rects.map((rect) => rect.top)) * bounds.height + bounds.top;
    const width = this.balloon.offsetWidth;
    const height = this.balloon.offsetHeight;
    const x = Math.min(window.innerWidth - width - 8, Math.max(8, left));
    const below = bottom + 8 + height < window.innerHeight - 8;
    this.balloon.classList.toggle("pdfv-above", !below);
    this.balloon.style.left = `${x}px`;
    this.balloon.style.top = `${below ? bottom + 8 : Math.max(8, top - 8 - height)}px`;
    if (pinned) this.balloon.querySelector("button")?.focus({ preventScroll: true });
  }

  private hideBalloon() {
    this.pinned = undefined;
    this.balloon.hidden = true;
    delete this.balloon.dataset.id;
    this.root.classList.remove("pdfv-over-note");
  }

  /** Excluir: at once, with Desfazer for 5 s (TELAS-leitor-pdf §2). */
  private remove(mark: DesktopMark) {
    const { labels } = this;
    this.hideBalloon();
    this.emit("annotationDeleted", { id: mark.id, bookId: this.options.bookId });
    this.marks = this.marks.filter((other) => other.id !== mark.id);
    this.drawMarks(mark.page);
    toast(mark.noteText !== undefined ? labels.noteDeleted : labels.highlightDeleted, {
      label: labels.undo,
      run: () => {
        if (this.closed) return;
        const state = this.pages[mark.page];
        const width = state?.width ?? 1;
        const height = state?.height ?? 1;
        this.emit("annotationSaved", {
          id: mark.id,
          bookId: this.options.bookId,
          page: mark.page + 1,
          pageWidth: width,
          pageHeight: height,
          text: mark.quote,
          rects: mark.rects.flatMap((rect) => [
            rect.left * width,
            rect.top * height,
            rect.right * width,
            rect.bottom * height,
          ]),
          style: mark.style,
          color: mark.color,
          ...(mark.noteText === undefined ? {} : { note: mark.noteText }),
        });
        this.replaceMark(mark);
      },
    });
  }

  // Menu, position and closing

  private openMenu(anchor: HTMLElement) {
    const { labels } = this;
    const items: HTMLElement[] = [];
    const page = topPosition(this.tops, this.heights, this.viewTop() + 1).page;
    if (this.options.dynamicAvailable) {
      items.push(
        button(labels.menuDynamic, () => {
          this.close(true);
          this.emit("viewerAction", { action: "dynamicHere", bookId: this.options.bookId, page });
        }),
      );
    }
    items.push(
      button(labels.highlights, () => {
        this.close(true);
        this.emit("viewerAction", { action: "highlights", bookId: this.options.bookId, page });
      }),
    );
    popover(anchor, labels.more, items);
  }

  private savePosition() {
    if (!this.doc || this.pages.length === 0) return;
    const position = topPosition(this.tops, this.heights, this.viewTop());
    this.emit("positionChanged", { bookId: this.options.bookId, ...position });
  }

  private showFailure() {
    const box = node("div", undefined, "pdfv-page-error pdfv-open-error");
    box.append(node("p", this.labels.pageError));
    this.sheet.replaceChildren(box);
  }

  private probe(): ViewerProbe {
    return {
      firstPageMs: this.firstPageMs,
      pageCount: this.pages.length,
      rendered: () => this.pages.filter((state) => state.canvas).length,
      // The scroll event comes a frame later: the pages are asked for at once.
      scrollTo: (page) => {
        this.goToPage(page);
        this.update();
      },
      idle: async () => {
        await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
        while (this.renders.size > 0) await Promise.allSettled([...this.renders]);
      },
      close: () => this.close(true),
    };
  }

  close(save: boolean) {
    if (this.closed) return;
    if (save) this.savePosition();
    this.closed = true;
    if (current === this) current = undefined;
    cancelAnimationFrame(this.frame);
    for (const undo of this.cleanup) undo();
    for (const state of this.pages) this.release(state);
    void this.loading?.destroy();
    this.root.remove();
    if (this.app) this.app.inert = this.appWasInert;
    this.returnFocus?.focus({ preventScroll: true });
  }
}

interface PassageBox extends PageRect {
  page: number;
}
