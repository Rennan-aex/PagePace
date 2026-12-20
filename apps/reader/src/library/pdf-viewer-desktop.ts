// M5-T03 (A-110): the standard reading in the Windows program. On Android the PDF opens in
// the Kotlin viewer (A-042); here the same `PdfViewer` plugin is drawn in the page with
// PDF.js: canvas pages, the PDF.js text layer for the selection, our selection bar and the
// saved marks. It sends the events of the Kotlin viewer, so `reading-flow.ts` is the same.
// M5D-T06 (TELAS-pc §6, frames PC 23 to 34): the PC layout. A fixed toolbar, one or two
// pages, the side panel, the selection bar above the passage, the right-click menu and F11.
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
import { button, icon, node, popover, toast, vectorIcon } from "../ui";
import { desktopFileUrl, invoke, isDesktop } from "./desktop";
import {
  type DesktopMark,
  fitWidth,
  floatOver,
  lineRects,
  marksAt,
  nextZoom,
  type OutlineNode,
  type OutlineRow,
  outlineRows,
  pagePoints,
  pagesInBand,
  parseMarks,
  renderScale,
  spreads,
  stepPage,
  topPosition,
  typedPage,
  viewerKey,
} from "./desktop-viewer-geometry";
import { shortDate } from "./details-format";
import { pcBand } from "./pc-layout";
import type { PageRect, PcViewerLabels, PdfViewerOptions } from "./pdf-viewer-android";
import { SidePanel } from "./pdf-viewer-desktop-panel";
import { warmPdfjs } from "./pdfjs-worker-adapter";

/** Widest page at 1×, in CSS pixels (LACUNAS M5-T03): about a printed page at 125%. */
const READING_WIDTH = 960;
/** Widest page of a row of two (frame PC 24). */
const TWO_WIDTH = 640;
/** Space around the pages inside the reading area (frame PC 23). */
const PAGE_MARGIN = 24;
const PAGE_GAP = 16;
/** Canvas pixels of one page at most: keeps memory flat at 4× on a large screen. */
const MAX_PAGE_PIXELS = 12_000_000;
const LINE_PX = 48;
/** The space above the first page: where a page "starts" in the reading area. */
const TOP_INSET = PAGE_MARGIN;
const TOOLBAR = 48;
const PICKER_STYLES: HighlightStyle[] = ["underline", "half", "marker"];
const NOTE_STYLES: HighlightStyle[] = ["underline", "half", "marker", "none"];
const DEFAULT_STYLE: HighlightStyle = "half";
const DEFAULT_COLOR: HighlightColor = "yellow";
const BACK_PATH = "M19 12H5M11 6l-6 6 6 6";
const MORE_PATH = "M12 5h.01M12 12h.01M12 19h.01";
// The 20 px icons of the PC prototype (DESIGN-pc §4).
const HIGHLIGHT_PATH =
  "M9 11l-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4";
const NOTE_PATH = "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z";
const DYNAMIC_PATH = "M13 2L3 14h9l-1 8 10-12h-9l1-8z";
const COPY_PATH = "M8 8h12v12H8zM16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3";
const MINUS_PATH = "M5 12h14";
const PLUS_PATH = "M12 5v14M5 12h14";
const ONE_PAGE_PATH = "M7 3h10v18H7z";
const TWO_PAGES_PATH = "M2.5 4h9v16h-9zM12.5 4h9v16h-9z";
const PANEL_PATH = "M3 4h18v16H3zM15 4v16";
const FULL_PATH = "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5";
/** Two pages is remembered per book (P-24). */
const TWO_KEY = "pagepace.pdfTwoPages.";
/** A note is saved this long after the last key (frame PC 30, "Salva automaticamente"). */
const NOTE_SAVE_MS = 600;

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
  private readonly main = node("div", undefined, "pdfv-body");
  private readonly scroller = node("div", undefined, "pdfv-scroll");
  private readonly sheet = node("div", undefined, "pdfv-pages");
  private readonly pageField = node("input", undefined, "pdfv-page-field");
  private readonly pageTotal = node("span", undefined, "pdfv-page-total");
  private readonly zoomValue = node("span", "100%", "pdfv-zoom-value");
  private readonly bar = node("div", undefined, "pdfv-bar");
  private readonly balloon = node("div", undefined, "pdfv-balloon");
  private readonly app = document.querySelector("main");
  /** Whether the library was already out of reach (the Highlights screen is open below). */
  private readonly appWasInert = this.app?.inert ?? false;
  private readonly returnFocus = document.activeElement as HTMLElement | null;
  private readonly panel: SidePanel;
  private onePage!: HTMLButtonElement;
  private twoPages!: HTMLButtonElement;
  private panelButton!: HTMLButtonElement;
  private loading?: PDFDocumentLoadingTask;
  private doc?: PDFDocumentProxy;
  private pages: PageState[] = [];
  private tops: number[] = [];
  private heights: number[] = [];
  private marks: DesktopMark[];
  private zoom = 1;
  private baseScale = 1;
  private frame = 0;
  private fitFrame = 0;
  private closed = false;
  /** Two pages chosen for this book; shown only in the wide band (P-24). */
  private twoChosen: boolean;
  private two = false;
  private fullscreen = false;
  private selected?: Selected;
  private pinned?: DesktopMark;
  private picker?: { style: HighlightStyle; color: HighlightColor; editing?: DesktopMark };
  private draft?: NoteDraft;
  private preview?: HTMLDivElement;
  private ringed?: string;
  private pointerDown?: { x: number; y: number };
  private firstPageMs: number | null = null;
  private readonly opened = performance.now();
  private readonly cleanup: Array<() => void> = [];
  private renders = new Set<Promise<void>>();
  private outline?: Promise<OutlineRow[]>;

  constructor(
    private readonly options: PdfViewerOptions,
    private readonly emit: Emit,
  ) {
    this.marks = parseMarks(options.annotations);
    this.twoChosen = localStorage.getItem(TWO_KEY + options.bookId) === "true";
    this.panel = new SidePanel({
      labels: options.labels,
      pc: this.pc,
      marks: () => this.marks,
      outline: () => this.readOutline(),
      page: () => this.topPage(),
      goToPage: (page) => {
        this.goToPage(page);
        this.afterPanelJump();
      },
      goToMark: (mark) => {
        this.centerOn(mark.page, mark.rects);
        this.flash(mark.page, mark.rects);
        this.afterPanelJump();
      },
      ring: (id) => this.ring(id),
      styleLabel: (style) => this.styleLabel(style),
      resized: () => this.panelChanged(),
      leaveNote: () => this.endNote(),
    });
    this.build();
    this.ready = this.load().catch((error) => {
      this.showFailure();
      throw error;
    });
  }

  private get labels() {
    return this.options.labels;
  }

  private get pc(): PcViewerLabels {
    return this.options.pc;
  }

  private tip(name: string, key?: string) {
    return key ? this.pc.tip.replace("{name}", name).replace("{key}", key) : name;
  }

  private tool(label: string, path: string, run: () => void, key?: string) {
    const control = icon(label, "", run, "icon pdfv-icon");
    control.title = this.tip(label, key);
    control.append(vectorIcon(path));
    return control;
  }

  private build() {
    const { labels, pc } = this;
    this.root.setAttribute("aria-label", this.options.title ?? labels.page);
    const back = this.tool(labels.back, BACK_PATH, () => this.close(true), "Esc");
    const title = node("span", this.options.title ?? "", "pdfv-title");
    title.title = this.options.title ?? "";
    this.pageField.inputMode = "numeric";
    this.pageField.setAttribute("aria-label", labels.page);
    this.pageField.title = this.tip(pc.goPage, "Ctrl+G");
    this.pageField.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      const page = typedPage(this.pageField.value, this.pages.length);
      if (page !== undefined) this.goToPage(page - 1);
      this.showPage();
      this.scroller.focus({ preventScroll: true });
    });
    this.pageField.addEventListener("focus", () => this.pageField.select());
    this.pageField.addEventListener("blur", () => this.showPage());
    const pageBox = node("label", undefined, "pdfv-page");
    pageBox.append(this.pageField, this.pageTotal);
    const zoomOut = this.tool(pc.zoomOut, MINUS_PATH, () => this.stepZoom(-1), "Ctrl+−");
    const zoomIn = this.tool(pc.zoomIn, PLUS_PATH, () => this.stepZoom(1), "Ctrl++");
    this.onePage = this.tool(pc.onePage, ONE_PAGE_PATH, () => this.chooseTwo(false));
    this.twoPages = this.tool(pc.twoPages, TWO_PAGES_PATH, () => this.chooseTwo(true));
    this.panelButton = this.tool(pc.panel, PANEL_PATH, () => this.panel.toggle());
    const full = this.tool(pc.full, FULL_PATH, () => void this.toggleFullscreen(), "F11");
    full.classList.add("pdfv-full-button");
    const more = this.tool(labels.more, MORE_PATH, () => this.openMenu(more));
    more.classList.add("pdfv-more");
    const separator = () => node("span", undefined, "pdfv-separator");
    this.top.append(
      back,
      title,
      node("span", undefined, "pdfv-space"),
      pageBox,
      separator(),
      zoomOut,
      this.zoomValue,
      zoomIn,
      separator(),
      this.onePage,
      this.twoPages,
      separator(),
      this.panelButton,
      full,
      more,
    );
    this.top.setAttribute("role", "toolbar");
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
    this.main.append(this.scroller, this.panel.element);
    this.root.append(this.top, this.main, this.bar, this.balloon);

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
    this.listen(this.root, "pointermove", (event) => this.revealTop(event as PointerEvent));
    this.listen(this.root, "contextmenu", (event) => this.onContextMenu(event as MouseEvent));
    this.listen(document, "selectionchange", () => this.onSelection());
    this.listen(window, "keydown", (event) => this.onKey(event as KeyboardEvent));
    this.listen(window, "resize", () => this.applyTwo());
    this.listen(window, "pagepace-back", (event) => this.onBack(event));
    this.listen(document, "visibilitychange", () => {
      if (document.hidden) this.savePosition();
    });
    // The reading area changes with the window, the panel and full screen: the pages follow.
    const observer = new ResizeObserver(() => this.scheduleFit());
    observer.observe(this.scroller);
    this.cleanup.push(() => observer.disconnect());

    if (this.app) this.app.inert = true;
    document.body.append(this.root);
    this.syncTools();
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
    }
    if (target > 0) await this.measure(target);
    this.pageTotal.textContent = `/ ${doc.numPages}`;
    this.two = this.twoChosen && this.wide();
    this.arrange();
    this.syncTools();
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
    this.panel.show();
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

  /** The page boxes in rows: one page each, or two with the cover alone (P-24). */
  private arrange() {
    const rows = spreads(this.pages.length, this.two).map((row) => {
      const line = node("div", undefined, "pdfv-row");
      for (const page of row) {
        const state = this.pages[page];
        if (state) line.append(state.element);
      }
      return line;
    });
    this.sheet.replaceChildren(...rows);
    this.sheet.classList.toggle("pdfv-two", this.two);
  }

  private wide() {
    return pcBand(window.innerWidth) === "wide";
  }

  /** Sizes of every page box at the current zoom; keeps the page at the top in place. */
  private layout(keep: boolean) {
    const before = keep ? topPosition(this.tops, this.heights, this.viewTop()) : undefined;
    const reference = this.pages[0]?.width ?? 612;
    const available = this.scroller.clientWidth;
    const width = this.two
      ? fitWidth(available - PAGE_GAP, 2 * TWO_WIDTH, PAGE_MARGIN) / 2
      : fitWidth(available, READING_WIDTH, PAGE_MARGIN);
    this.baseScale = width / reference;
    const scale = this.baseScale * this.zoom;
    for (const state of this.pages) {
      state.element.style.width = `${Math.floor(state.width * scale)}px`;
      state.element.style.height = `${Math.round(state.height * scale)}px`;
    }
    this.sheet.style.setProperty("--pdfv-gap", `${PAGE_GAP}px`);
    this.zoomValue.textContent = `${Math.round(this.zoom * 100)}%`;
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
    // The toolbar stays (TELAS-pc §6); the floating bar follows its passage.
    if (!this.pinned) this.hideBalloon();
    this.placeBar();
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

  private topPage() {
    return topPosition(this.tops, this.heights, this.viewTop() + 1).page;
  }

  private showPage() {
    const page = this.topPage();
    this.panel.pageChanged(page);
    if (this.pageField.matches(":focus")) return;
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
    this.placeBar();
  }

  private stepZoom(direction: 1 | -1) {
    this.setZoom(nextZoom(this.zoom, direction));
  }

  /** "Uma página" or "Duas páginas", remembered for this book (P-24). */
  private chooseTwo(two: boolean) {
    this.twoChosen = two;
    localStorage.setItem(TWO_KEY + this.options.bookId, String(two));
    this.applyTwo();
  }

  /** Two pages only in the wide band; a narrower window goes back to one page at once. */
  private applyTwo() {
    const two = this.twoChosen && this.wide();
    if (two !== this.two && this.doc) {
      const before = topPosition(this.tops, this.heights, this.viewTop());
      this.two = two;
      this.arrange();
      this.layout(false);
      this.scrollToPosition(before.page, before.offset);
      this.update();
    }
    this.syncTools();
  }

  private syncTools() {
    const wide = this.wide();
    this.onePage.setAttribute("aria-pressed", String(!this.two));
    this.twoPages.setAttribute("aria-pressed", String(this.two));
    this.twoPages.disabled = !wide;
    this.panelButton.setAttribute("aria-pressed", String(this.panel.isOpen));
    this.root.classList.toggle("pdfv-panel-over", pcBand(window.innerWidth) === "narrow");
  }

  /** The reading area changed size: one fit per frame, keeping the page in place. */
  private scheduleFit() {
    if (this.fitFrame || !this.doc) return;
    this.fitFrame = requestAnimationFrame(() => {
      this.fitFrame = 0;
      if (this.closed) return;
      this.layout(true);
      this.placeBar();
    });
  }

  private panelChanged() {
    this.syncTools();
    this.scheduleFit();
  }

  /** In the narrow band the panel covers the page: a jump from it closes it. */
  private afterPanelJump() {
    if (pcBand(window.innerWidth) === "narrow") this.panel.close();
  }

  /** F11 (TELAS-pc §6): the window fills the screen and the toolbar leaves. */
  private async toggleFullscreen(want = !this.fullscreen) {
    let now = want;
    if (isDesktop()) {
      now = await invoke<boolean>("window_fullscreen", { on: want }).catch(() => this.fullscreen);
    } else {
      try {
        if (want) await document.documentElement.requestFullscreen();
        else if (document.fullscreenElement) await document.exitFullscreen();
      } catch {
        now = this.fullscreen;
      }
    }
    if (this.closed && now) {
      void this.toggleFullscreen(false);
      return;
    }
    this.fullscreen = now;
    this.root.classList.toggle("pdfv-fullscreen", now);
    this.top.classList.remove("pdfv-top-shown");
  }

  /** In full screen the toolbar comes back with the pointer at the top (TELAS-pc §6). */
  private revealTop(event: PointerEvent) {
    if (!this.fullscreen) return;
    if (event.clientY <= 8) this.top.classList.add("pdfv-top-shown");
    else if (event.clientY > TOOLBAR + 24 && !this.top.contains(document.activeElement))
      this.top.classList.remove("pdfv-top-shown");
  }

  private onWheel(event: WheelEvent) {
    if (!event.ctrlKey) return;
    // Ctrl and the wheel zoom the page, not the window.
    event.preventDefault();
    this.stepZoom(event.deltaY < 0 ? 1 : -1);
  }

  private onKey(event: KeyboardEvent) {
    if (this.closed || event.defaultPrevented || document.querySelector("dialog[open]")) return;
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
    if (target instanceof HTMLButtonElement && (event.key === " " || event.key === "Enter")) return;
    const key = viewerKey(event);
    if (!key) return;
    // Arrows move inside the panel lists and tabs, not the page.
    if (
      target instanceof Element &&
      target.closest(".pdfv-panel, .pdfv-top, .pdfv-bar") &&
      (key.kind === "scroll" || key.kind === "page")
    )
      return;
    event.preventDefault();
    const height = this.scroller.clientHeight;
    const page = this.topPage();
    switch (key.kind) {
      case "scroll":
        this.scroller.scrollBy({
          top: key.direction * (key.by === "line" ? LINE_PX : height * 0.9),
        });
        break;
      case "page":
        this.goToPage(stepPage(page, key.direction, this.two, this.pages.length));
        break;
      case "edge":
        this.goToPage(key.to === "first" ? 0 : this.pages.length - 1);
        break;
      case "zoom":
        this.setZoom(key.direction === 0 ? 1 : nextZoom(this.zoom, key.direction));
        break;
      case "goToPage":
        if (this.fullscreen) this.top.classList.add("pdfv-top-shown");
        this.pageField.select();
        this.pageField.focus();
        break;
      case "fullscreen":
        void this.toggleFullscreen();
        break;
      case "menu":
        this.keyboardMenu();
        break;
    }
  }

  /**
   * Esc and the back of the window: the balloon, the selection, the note being written,
   * full screen, the panel over the page, then the viewer.
   */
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
    if (this.panel.element.contains(document.activeElement)) {
      this.endNote();
      this.scroller.focus({ preventScroll: true });
      return;
    }
    if (this.fullscreen) {
      void this.toggleFullscreen(false);
      return;
    }
    if (this.panel.isOpen && pcBand(window.innerWidth) === "narrow") {
      this.panel.close();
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

  /** The small bar just above the selection (frame PC 27). */
  private showBar() {
    if (this.picker) return;
    const selected = this.selected;
    this.bar.classList.remove("pdfv-picker");
    if (!selected) {
      this.bar.hidden = true;
      this.bar.replaceChildren();
      return;
    }
    this.bar.replaceChildren(
      ...this.selectionActions(selected).map(([label, path, run, key]) => {
        const control = button("", run, "pdfv-action");
        control.title = this.tip(label, key);
        control.append(vectorIcon(path), node("span", label));
        return control;
      }),
    );
    this.bar.hidden = false;
    this.placeBar();
  }

  /** Copiar, Destacar, Nota and Dinâmico: the bar and the right-click menu (TELAS-pc §10). */
  private selectionActions(
    selected: Selected,
  ): Array<[string, string, () => void, string | undefined]> {
    const { labels, pc } = this;
    return [
      [pc.copy, COPY_PATH, () => this.copy(selected), "Ctrl+C"],
      [labels.highlight, HIGHLIGHT_PATH, () => this.openPicker(), undefined],
      [labels.note, NOTE_PATH, () => this.startNote({ selected }), undefined],
      [
        labels.dynamic,
        DYNAMIC_PATH,
        () => {
          const event = this.selectionEvent(selected);
          this.close(true);
          this.emit("selectionAction", { action: "dynamic", ...event });
        },
        undefined,
      ],
    ];
  }

  private copy(selected: Selected) {
    void navigator.clipboard.writeText(selected.text).catch(() => document.execCommand("copy"));
  }

  /** The passage the floating bar belongs to, on screen: the selection or the mark edited. */
  private anchorRect() {
    const editing = this.picker?.editing;
    if (editing) return this.screenRect(editing.page, editing.rects);
    const selected = this.selected;
    if (!selected) return undefined;
    return this.screenRect(
      selected.page - 1,
      selected.rects.map((rect) => this.share(selected.page - 1, { ...rect, page: 0 })),
    );
  }

  /** Rectangles (shares of a page) as one box on screen. */
  private screenRect(page: number, rects: readonly PageRect[]) {
    const box = this.pages[page]?.element.getBoundingClientRect();
    if (!box || rects.length === 0) return undefined;
    const first = [...rects].sort((a, b) => a.top - b.top)[0] ?? rects[0];
    return {
      left: box.left + (first?.left ?? 0) * box.width,
      top: box.top + Math.min(...rects.map((rect) => rect.top)) * box.height,
      bottom: box.top + Math.max(...rects.map((rect) => rect.bottom)) * box.height,
    };
  }

  private placeBar() {
    if (this.bar.hidden) return;
    const anchor = this.anchorRect();
    if (!anchor) return;
    const area = this.scroller.getBoundingClientRect();
    const place = floatOver(
      anchor,
      { width: this.bar.offsetWidth, height: this.bar.offsetHeight },
      area,
    );
    this.bar.style.left = `${place.left}px`;
    this.bar.style.top = `${place.top}px`;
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

  /** "Destacar": style and colour right there, also to edit a mark (frame PC 28). */
  private openPicker(editing?: DesktopMark) {
    const { labels } = this;
    this.picker = {
      style: editing && editing.style !== "none" ? editing.style : DEFAULT_STYLE,
      color: editing?.color ?? DEFAULT_COLOR,
      ...(editing ? { editing } : {}),
    };
    const picker = this.picker;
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
    const cancel = button(labels.cancel, () => this.endSelection());
    const apply = button(labels.apply, () => this.applyHighlight(), "primary");
    const actions = node("div", undefined, "pdfv-picker-actions");
    actions.append(cancel, apply);
    this.bar.replaceChildren(
      node("p", labels.marking, "pdfv-label"),
      styles,
      node("p", labels.color, "pdfv-label"),
      colors,
      actions,
    );
    this.bar.classList.add("pdfv-picker");
    this.bar.hidden = false;
    this.placeBar();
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

  private save(
    selected: Selected,
    style: HighlightStyle,
    color: HighlightColor,
    note?: string,
  ): DesktopMark {
    const id = crypto.randomUUID();
    this.emit("annotationSaved", {
      ...this.selectionEvent(selected),
      id,
      style,
      color,
      ...(note === undefined ? {} : { note }),
    });
    const now = Date.now();
    const mark: DesktopMark = {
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
    };
    this.replaceMark(mark);
    return mark;
  }

  // Notes in the panel (frame PC 30)

  /**
   * "Nota": the note opens in the panel, Notas tab, with the passage quoted and the field
   * in focus. It saves itself while typed ("Salva automaticamente"); an empty note is not
   * kept. A saved note opens there too to be edited.
   */
  private startNote(from: { selected: Selected } | { mark: DesktopMark }) {
    const { labels } = this;
    this.endNote();
    const mark = "mark" in from ? from.mark : undefined;
    const draft: NoteDraft = {
      ...("selected" in from ? { selected: from.selected } : {}),
      ...(mark ? { mark } : {}),
      style: mark?.style ?? DEFAULT_STYLE,
      color: mark?.color ?? DEFAULT_COLOR,
      text: mark?.noteText ?? "",
      timer: 0,
    };
    this.draft = draft;
    const editor = node("div", undefined, "pdfv-note-editor");
    const quote = node("blockquote", mark?.quote ?? draft.selected?.text ?? "", "pdfv-note-quote");
    const field = node("textarea", undefined, "pdfv-note-field");
    field.rows = 5;
    field.setAttribute("aria-label", labels.note);
    field.value = draft.text;
    field.addEventListener("input", () => {
      draft.text = field.value;
      this.scheduleNote(draft);
    });
    field.addEventListener("blur", () => this.flushNote(draft));
    const styles = this.choices(
      labels.marking,
      NOTE_STYLES.map((value) => ({ value, label: this.styleLabel(value) })),
      draft.style,
      (value) => {
        draft.style = value;
        this.notePreview(draft);
        this.scheduleNote(draft);
      },
    );
    const colors = this.colorChoices(draft.color, (value) => {
      draft.color = value;
      this.notePreview(draft);
      this.scheduleNote(draft);
    });
    editor.append(
      node("p", mark ? labels.edit : labels.newNote, "pdfv-label"),
      quote,
      field,
      node("p", labels.autosaved, "pdfv-note-saved"),
      node("p", labels.marking, "pdfv-label"),
      styles,
      colors,
    );
    this.endSelection();
    this.panel.setDraft(editor);
    this.panel.open("notes");
    this.notePreview(draft);
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }

  private scheduleNote(draft: NoteDraft) {
    window.clearTimeout(draft.timer);
    draft.timer = window.setTimeout(() => this.flushNote(draft), NOTE_SAVE_MS);
  }

  /** Saves the note as typed: the first text creates it, later ones edit it. */
  private flushNote(draft: NoteDraft) {
    window.clearTimeout(draft.timer);
    draft.timer = 0;
    const note = draft.text;
    if (note.trim() === "") return;
    const saved = draft.mark;
    if (!saved) {
      if (!draft.selected) return;
      this.clearPreview();
      draft.mark = this.save(draft.selected, draft.style, draft.color, note);
      this.panel.refresh();
      return;
    }
    if (saved.noteText === note && saved.style === draft.style && saved.color === draft.color)
      return;
    this.emit("annotationEdited", {
      id: saved.id,
      bookId: this.options.bookId,
      style: draft.style,
      color: draft.color,
      note,
    });
    draft.mark = {
      ...saved,
      style: draft.style,
      color: draft.color,
      noteText: note,
      updatedAt: Date.now(),
    };
    this.replaceMark(draft.mark);
    this.panel.refresh();
  }

  /** While a new note has no text yet, its passage shows how it will look. */
  private notePreview(draft: NoteDraft) {
    if (draft.mark) {
      this.replaceMark({ ...draft.mark, style: draft.style, color: draft.color }, false);
      return;
    }
    const selected = draft.selected;
    if (!selected) return;
    this.preview?.remove();
    const state = this.pages[selected.page - 1];
    if (!state) return;
    this.preview = this.markElement({
      id: "preview",
      page: selected.page - 1,
      rects: selected.rects.map((rect) =>
        this.share(selected.page - 1, { ...rect, page: selected.page - 1 }),
      ),
      quote: selected.text,
      style: draft.style,
      color: draft.color,
      noteText: "",
      createdAt: 0,
      updatedAt: 0,
    });
    state.marks.append(this.preview);
  }

  /** The note leaves the panel: what was typed is saved, an empty new note is dropped. */
  private endNote() {
    const draft = this.draft;
    if (!draft) return;
    this.flushNote(draft);
    this.draft = undefined;
    this.preview?.remove();
    this.preview = undefined;
    if (draft.mark) this.drawMarks(draft.mark.page);
    this.panel.setDraft(undefined);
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
  private marksUnder(event: MouseEvent): DesktopMark[] {
    const target = event.target instanceof Element ? event.target : null;
    const box = target?.closest<HTMLElement>(".pdfv-page-box");
    if (!box) return [];
    const page = Number(box.dataset.page);
    const bounds = box.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    return marksAt(this.marks, page, x, y, 2 / bounds.width, 2 / bounds.height);
  }

  /** The mark a click or right click means: a note before a highlight it lies on. */
  private markUnder(event: MouseEvent): DesktopMark | undefined {
    const marks = this.marksUnder(event);
    return marks.find((mark) => mark.noteText !== undefined) ?? marks[0];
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
    const mark = this.markUnder(event);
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
    if (mark.noteText !== undefined) {
      const quote = node("p", mark.quote, `pdfv-balloon-quote hl-${mark.color}`);
      parts.push(quote, node("p", mark.noteText, "pdfv-balloon-note"));
    }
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
        button(labels.edit, () => this.edit(mark)),
        button(labels.delete, () => this.remove(mark), "pdfv-delete"),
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

  private edit(mark: DesktopMark) {
    this.hideBalloon();
    if (mark.noteText !== undefined) this.startNote({ mark });
    else this.openPicker(mark);
  }

  /** ⋮ of the viewer (frame PC 32). */
  private openMenu(anchor: HTMLElement) {
    const { labels, pc } = this;
    const items: HTMLElement[] = [];
    const page = this.topPage();
    if (this.options.dynamicAvailable) {
      items.push(
        this.menuItem(labels.menuDynamic, DYNAMIC_PATH, () => {
          this.close(true);
          this.emit("viewerAction", { action: "dynamicHere", bookId: this.options.bookId, page });
        }),
      );
    }
    items.push(
      this.menuItem(pc.toc, undefined, () => this.panel.open("toc")),
      this.menuItem(labels.highlights, HIGHLIGHT_PATH, () => this.panel.open("highlights")),
    );
    popover(anchor, labels.more, items, { className: "pdfv-menu" });
  }

  private menuItem(label: string, path: string | undefined, run: () => void, key?: string) {
    // The action runs once the menu has closed and given the focus back, so a field it
    // focuses (Nota) keeps it.
    const item = button("", () => window.setTimeout(run, 0));
    const glyph = path ? vectorIcon(path) : node("span", undefined, "pdfv-menu-blank");
    item.append(glyph, node("span", label, "pdfv-menu-label"));
    if (key) item.append(node("span", key, "pdfv-menu-key"));
    return item;
  }

  /** A menu of the PC (never the WebView2 one) at a point of the window. */
  private menuAt(x: number, y: number, items: HTMLElement[]) {
    const anchor = node("span", undefined, "pc-pointer-anchor");
    anchor.style.left = `${x}px`;
    anchor.style.top = `${y}px`;
    document.body.append(anchor);
    const menu = popover(anchor, this.labels.more, items, {
      align: "start",
      className: "pdfv-menu",
    });
    anchor.remove();
    return menu;
  }

  /** The menu of the selection takes the place of its bar while open (frame PC 29). */
  private selectionMenuAt(x: number, y: number, selected: Selected) {
    const items = this.selectionActions(selected).map(([label, path, run, key]) =>
      this.menuItem(label, path, run, key),
    );
    this.bar.hidden = true;
    const menu = this.menuAt(x, y, items);
    menu.addEventListener("close", () => {
      if (this.selected === selected && !this.picker && !this.draft) this.showBar();
    });
  }

  private markMenu(mark: DesktopMark) {
    const { labels, pc } = this;
    const items: HTMLElement[] = [];
    if (mark.noteText !== undefined)
      items.push(this.menuItem(pc.viewNote, NOTE_PATH, () => this.pin(mark)));
    items.push(
      this.menuItem(labels.edit, HIGHLIGHT_PATH, () => this.edit(mark)),
      this.menuItem(labels.delete, undefined, () => this.remove(mark)),
    );
    return items;
  }

  /**
   * Right click (TELAS-pc §10): on the selected text Copiar, Destacar, Nota and Dinâmico;
   * on a highlight or note Ver nota, Editar and Excluir; elsewhere nothing. Text fields keep
   * their own menu (LACUNAS M5D-T05).
   */
  private onContextMenu(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("input, textarea")) return;
    event.preventDefault();
    const box = target?.closest<HTMLElement>(".pdfv-page-box");
    if (!box) return;
    const selected = this.selected;
    if (selected && Number(box.dataset.page) === selected.page - 1 && !this.picker) {
      this.selectionMenuAt(event.clientX, event.clientY, selected);
      return;
    }
    const mark = this.markUnder(event);
    if (mark) {
      this.hideBalloon();
      this.menuAt(event.clientX, event.clientY, this.markMenu(mark));
    }
  }

  /** Shift+F10 and the Menu key: the menu of the selection, or of the open balloon. */
  private keyboardMenu() {
    const selected = this.selected;
    const anchor = this.anchorRect();
    if (selected && anchor && !this.picker) {
      this.selectionMenuAt(anchor.left, anchor.bottom, selected);
      return;
    }
    const mark = this.pinned;
    if (!mark) return;
    const rect = this.screenRect(mark.page, mark.rects);
    this.hideBalloon();
    if (rect) this.menuAt(rect.left, rect.bottom, this.markMenu(mark));
  }

  /** The pointer on a line of the panel rings its mark on the page (frame PC 26). */
  private ring(id: string | undefined) {
    if (this.ringed === id) return;
    for (const element of this.sheet.querySelectorAll(".pdfv-ring"))
      element.classList.remove("pdfv-ring");
    this.ringed = id;
    if (id === undefined) return;
    for (const element of this.sheet.querySelectorAll<HTMLElement>(".pdfv-mark"))
      if (element.dataset.id === id) element.classList.add("pdfv-ring");
  }

  /** The outline of the PDF as rows with a page each (Sumário, frame PC 25). */
  private readOutline(): Promise<OutlineRow[]> {
    this.outline ??= this.ready.then(async () => {
      const doc = this.doc;
      if (!doc) return [];
      const items = (await doc.getOutline()) ?? [];
      const pageOf = async (dest: unknown): Promise<number | null> => {
        try {
          const explicit = typeof dest === "string" ? await doc.getDestination(dest) : dest;
          if (!Array.isArray(explicit) || explicit.length === 0) return null;
          const [ref] = explicit;
          if (typeof ref === "number") return ref;
          if (ref && typeof ref === "object") return await doc.getPageIndex(ref);
          return null;
        } catch {
          return null;
        }
      };
      type Item = { title: string; dest: unknown; items: Item[] };
      const resolve = (list: Item[]): Promise<OutlineNode[]> =>
        Promise.all(
          list.map(async (item) => ({
            title: item.title,
            page: await pageOf(item.dest),
            items: await resolve(item.items ?? []),
          })),
        );
      return outlineRows(await resolve(items as Item[]));
    });
    return this.outline;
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
    this.endNote();
    if (save) this.savePosition();
    if (this.fullscreen) void this.toggleFullscreen(false);
    this.closed = true;
    cancelAnimationFrame(this.fitFrame);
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

interface NoteDraft {
  selected?: Selected;
  /** The note once saved: later text edits it. */
  mark?: DesktopMark;
  style: HighlightStyle;
  color: HighlightColor;
  text: string;
  timer: number;
}
