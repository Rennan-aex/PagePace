import * as pdfjs from "pdfjs-dist";
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";
import { Capacitor } from "@capacitor/core";
import { Filesystem } from "@capacitor/filesystem";
import {
  FrameRecorder,
  nextFrame,
  renderSummary,
  sleep,
  type FrameStats,
  type RenderSample,
} from "./metrics";

const DEVICE_DIR = "/sdcard/Documents/PagePace/";

export const FILES = {
  n5: "n5-pt-astrofisica.pdf",
  phobos: "n2-en-arxiv-phobos.pdf",
  rebus: "n1-en-rebus-philosophy-mind.pdf",
  worst: "n2-en-astrofisica.pdf",
} as const;

export type FileKey = keyof typeof FILES;
export type OpenMode = "bridge" | "range";

const PREVIEW = 0.5;
const NEIGHBORS = 1;
const MAX_CANVAS_PX = 8_000_000;
const IDLE_MS = 200;
const CHUNK = 65536;

type Level = "none" | "preview" | "full";

type Slot = {
  index: number;
  el: HTMLDivElement;
  pg: HTMLDivElement;
  canvas: HTMLCanvasElement;
  buf: HTMLCanvasElement;
  tl: HTMLDivElement;
  level: Level;
  gen: number;
  rendering: number;
  task: RenderTask | null;
  text: { cancel(): void } | null;
  page: PDFPageProxy | null;
  textScale: number;
  /** Largura da camada de texto no momento em que o texto foi construído. */
  textBoxW: number;
  pagePts: { w: number; h: number } | null;
};

export type PageInfo = {
  index: number;
  el: HTMLElement;
  textScale: number;
  pagePts: { w: number; h: number } | null;
};

export type TextItem = {
  str: string;
  transform: number[];
  width: number;
  height: number;
};

export type OpenResult = {
  mode: OpenMode;
  file: string;
  bytes: number | null;
  bridgeMs: number | null;
  decodeMs: number | null;
  probeMs: number | null;
  rangeStatus: number | null;
  acceptRanges: string | null;
  contentRange: string | null;
  loadMs: number;
  firstPageMs: number;
  pages: number;
  textEnabled: boolean;
  errors: string[];
};

export type ScrollResult = {
  pages: number;
  elapsedMs: number;
  slotHeight: number;
  frames: FrameStats;
  renders: ReturnType<typeof renderSummary>;
  renderedPages: number;
  errors: string[];
};

export type PinchResult = {
  zoom: number;
  steps: number;
  gestureMs: number;
  commitMs: number;
  frames: FrameStats;
  errors: string[];
};

const r2 = (x: number): number => Math.round(x * 100) / 100;

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function isCancel(err: unknown): boolean {
  return err instanceof Error && err.name === "RenderingCancelledException";
}

export class Viewer {
  private scroller: HTMLElement;
  private pagesEl: HTMLElement;
  private doc: PDFDocumentProxy | null = null;
  private loadingTask: pdfjs.PDFDocumentLoadingTask | null = null;
  private slots: Slot[] = [];
  private pending = new Set<Promise<void>>();
  private renderTimes: RenderSample[] = [];
  private errors: string[] = [];
  private zoom = 1;
  private textEnabled = false;
  private scrolling = false;
  private idleTimer = 0;
  private scheduled = false;
  private slotWidth = 0;
  private slotHeight = 0;
  private targetScale = 1;
  private capScale = 1;
  private aspect = 1.414;
  private v1 = { width: 595, height: 842 };
  private firstPageAt: number | null = null;
  private pinchStartDist = 0;
  private pinchK = 0;
  private pinchAnchor: { x: number; y: number } = { x: 0, y: 0 };
  private pinchOrigin: { x: number; y: number } = { x: 0, y: 0 };
  private pendingCommit: Promise<{ zoom: number; commitMs: number }> | null = null;
  onChange: (() => void) | null = null;

  constructor(scroller: HTMLElement, pagesEl: HTMLElement) {
    this.scroller = scroller;
    this.pagesEl = pagesEl;
    scroller.addEventListener("scroll", () => this.onScroll(), { passive: true });
    scroller.addEventListener("touchstart", (e) => this.onTouch(e), { passive: false });
    scroller.addEventListener("touchmove", (e) => this.onTouch(e), { passive: false });
    scroller.addEventListener("touchend", (e) => this.onTouch(e), { passive: false });
  }

  async open(mode: OpenMode, fileKey: FileKey, text: boolean): Promise<OpenResult> {
    const path = DEVICE_DIR + FILES[fileKey];
    const t0 = performance.now();
    this.errors = [];
    this.textEnabled = text;
    await this.close();

    let bytes: number | null = null;
    let bridgeMs: number | null = null;
    let decodeMs: number | null = null;
    let probeMs: number | null = null;
    let rangeStatus: number | null = null;
    let acceptRanges: string | null = null;
    let contentRange: string | null = null;
    let data: Uint8Array | undefined;
    let url: string | undefined;

    if (mode === "bridge") {
      const b0 = performance.now();
      const res = await Filesystem.readFile({ path });
      bridgeMs = r2(performance.now() - b0);
      const d0 = performance.now();
      data = b64ToBytes(String(res.data));
      decodeMs = r2(performance.now() - d0);
      bytes = data.byteLength;
    } else {
      url = Capacitor.convertFileSrc(path);
      const p0 = performance.now();
      const resp = await fetch(url, { headers: { Range: "bytes=0-1023" } });
      rangeStatus = resp.status;
      acceptRanges = resp.headers.get("accept-ranges");
      contentRange = resp.headers.get("content-range");
      await resp.arrayBuffer();
      probeMs = r2(performance.now() - p0);
    }

    const l0 = performance.now();
    const loading = pdfjs.getDocument(
      mode === "bridge" ? { data } : { url, rangeChunkSize: CHUNK },
    );
    this.loadingTask = loading;
    const doc = await loading.promise;
    const page1 = await doc.getPage(1);
    const v1 = page1.getViewport({ scale: 1 });
    const loadMs = r2(performance.now() - l0);

    this.doc = doc;
    this.v1 = { width: v1.width, height: v1.height };
    this.aspect = v1.height / v1.width;
    this.zoom = 1;
    this.pinchStartDist = 0;
    this.firstPageAt = null;
    this.renderTimes = [];
    this.buildSlots(doc.numPages);
    this.relayout();
    this.scroller.scrollTop = 0;
    this.scrolling = false;
    this.schedule();
    await this.waitForIdle(20000);

    const firstPageMs =
      this.firstPageAt === null ? r2(performance.now() - t0) : r2(this.firstPageAt - t0);

    return {
      mode,
      file: FILES[fileKey],
      bytes,
      bridgeMs,
      decodeMs,
      probeMs,
      rangeStatus,
      acceptRanges,
      contentRange,
      loadMs,
      firstPageMs,
      pages: doc.numPages,
      textEnabled: text,
      errors: [...this.errors],
    };
  }

  async scroll(pages: number, ms: number): Promise<ScrollResult> {
    if (!this.doc) {
      throw new Error("no document");
    }
    this.scroller.scrollTop = 0;
    await sleep(500);
    await this.waitForIdle(8000);
    this.renderTimes = [];

    const dist = this.slotHeight * pages;
    const rec = new FrameRecorder();
    rec.start();
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const tick = (t: number): void => {
        const k = Math.min(1, (t - t0) / ms);
        this.scroller.scrollTop = dist * k;
        if (k < 1) {
          requestAnimationFrame(tick);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(tick);
    });
    const elapsed = performance.now() - t0;
    const frames = rec.stop();
    await sleep(500);
    await this.waitForIdle(8000);

    const unique = new Set(this.renderTimes.map((s) => s.page));
    return {
      pages,
      elapsedMs: r2(elapsed),
      slotHeight: this.slotHeight,
      frames,
      renders: renderSummary(this.renderTimes),
      renderedPages: unique.size,
      errors: [...this.errors],
    };
  }

  async pinch(target: number, steps: number): Promise<PinchResult> {
    if (!this.doc) {
      throw new Error("no document");
    }
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const base = 140;
    const mk = (id: number, x: number, y: number): Touch =>
      new Touch({ identifier: id, target: this.scroller, clientX: x, clientY: y });
    const fire = (type: string, touches: Touch[], changed: Touch[]): void => {
      this.scroller.dispatchEvent(
        new TouchEvent(type, {
          touches,
          targetTouches: touches,
          changedTouches: changed,
          bubbles: true,
          cancelable: true,
        }),
      );
    };

    const rec = new FrameRecorder();
    rec.start();
    const t0 = performance.now();
    fire("touchstart", [mk(1, cx - base / 2, cy), mk(2, cx + base / 2, cy)], [
      mk(1, cx - base / 2, cy),
      mk(2, cx + base / 2, cy),
    ]);
    for (let s = 1; s <= steps; s++) {
      const k = 1 + (target - 1) * (s / steps);
      const d = (base * k) / 2;
      fire("touchmove", [mk(1, cx - d, cy), mk(2, cx + d, cy)], [mk(1, cx - d, cy), mk(2, cx + d, cy)]);
      await nextFrame();
    }
    const gestureMs = performance.now() - t0;
    fire("touchend", [], [mk(1, cx, cy), mk(2, cx, cy)]);
    const c0 = performance.now();
    const commit = this.pendingCommit ?? this.setZoom(target);
    this.pendingCommit = null;
    await commit;
    const commitMs = performance.now() - c0;
    const frames = rec.stop();
    return {
      zoom: target,
      steps,
      gestureMs: r2(gestureMs),
      commitMs: r2(commitMs),
      frames,
      errors: [...this.errors],
    };
  }

  async setZoom(
    target: number,
    anchor?: { x: number; y: number },
  ): Promise<{ zoom: number; commitMs: number }> {
    const t0 = performance.now();
    if (target !== this.zoom) {
      this.applyZoom(target, anchor);
    } else {
      this.pinchStartDist = 0;
      this.pinchK = 0;
      this.pagesEl.style.transform = "";
      this.pagesEl.style.transformOrigin = "";
    }
    this.scrolling = false;
    this.schedule();
    await this.waitForIdle(15000);
    this.onChange?.();
    return { zoom: target, commitMs: r2(performance.now() - t0) };
  }

  /**
   * Troca o zoom mantendo o ponto da pinça fixo na mesma posição da tela.
   * `anchor` é o ponto do gesto em coordenadas da viewport; sem anchor, o
   * centro da tela (comportamento do botão "zoom 2").
   */
  private applyZoom(target: number, anchor?: { x: number; y: number }): void {
    const sc = this.scroller;
    const prev = this.zoom;
    const left = sc.scrollLeft;
    const top = sc.scrollTop;
    const ax = (anchor?.x ?? sc.clientWidth / 2) + left;
    const ay = (anchor?.y ?? sc.clientHeight / 2) + top;
    this.zoom = target;
    this.pinchStartDist = 0;
    this.pinchK = 0;
    this.pagesEl.style.transform = "";
    this.pagesEl.style.transformOrigin = "";
    this.relayout();
    const k = target / prev;
    sc.scrollLeft = Math.round(ax * (k - 1) + left);
    sc.scrollTop = Math.round(ay * (k - 1) + top);
    const i0 = Math.max(0, Math.floor(sc.scrollTop / this.slotHeight));
    const i1 = Math.min(
      this.slots.length - 1,
      Math.ceil((sc.scrollTop + sc.clientHeight) / this.slotHeight),
    );
    for (const slot of this.slots) {
      const inWindow = slot.index >= i0 - NEIGHBORS && slot.index <= i1 + NEIGHBORS;
      if (inWindow) {
        this.cancel(slot);
      } else {
        this.release(slot);
      }
    }
  }

  reset(): { zoom: number } {
    if (this.zoom !== 1) {
      this.applyZoom(1);
    }
    this.scroller.scrollTop = 0;
    this.scroller.scrollLeft = 0;
    this.scrolling = false;
    this.schedule();
    return { zoom: 1 };
  }

  status(): Record<string, unknown> {
    const rendered = this.slots.filter((s) => s.level !== "none");
    return {
      pages: this.doc?.numPages ?? 0,
      zoom: this.zoom,
      text: this.textEnabled,
      rendered: rendered.length,
      renderedLevels: rendered.map((s) => `${s.index + 1}:${s.level}`),
      slotHeight: this.slotHeight,
      targetScale: r2(this.targetScale),
      capScale: r2(this.capScale),
      maxCanvasPx: MAX_CANVAS_PX,
      errors: [...this.errors],
      lastRenders: this.renderTimes.slice(-10),
    };
  }

  get pagesElement(): HTMLElement {
    return this.pagesEl;
  }

  pagesInfo(): PageInfo[] {
    return this.slots.map((s) => ({
      index: s.index,
      el: s.el,
      textScale: s.textScale,
      pagePts: s.pagePts,
    }));
  }

  async textItems(pageNo: number): Promise<TextItem[]> {
    if (!this.doc) {
      throw new Error("no document");
    }
    const page = await this.doc.getPage(pageNo);
    const content = await page.getTextContent();
    const out: TextItem[] = [];
    for (const it of content.items) {
      if ("str" in it) {
        out.push({ str: it.str, transform: it.transform, width: it.width, height: it.height });
      }
    }
    return out;
  }

  private async close(): Promise<void> {
    for (const slot of this.slots) {
      this.release(slot);
    }
    this.slots = [];
    this.pagesEl.replaceChildren();
    this.renderTimes = [];
    this.doc = null;
    const task = this.loadingTask;
    this.loadingTask = null;
    if (task) {
      await task.destroy().catch(() => undefined);
    }
    await this.waitForIdle(5000);
  }

  private buildSlots(n: number): void {
    const frag = document.createDocumentFragment();
    this.slots = [];
    for (let i = 0; i < n; i++) {
      const el = document.createElement("div");
      el.className = "pg";
      const pg = document.createElement("div");
      pg.className = "pg-inner";
      const canvas = document.createElement("canvas");
      canvas.className = "pg-canvas";
      const buf = document.createElement("canvas");
      buf.className = "pg-canvas";
      buf.style.visibility = "hidden";
      const tl = document.createElement("div");
      tl.className = "textLayer";
      pg.append(canvas, buf, tl);
      el.append(pg);
      frag.append(el);
      this.slots.push({
        index: i,
        el,
        pg,
        canvas,
        buf,
        tl,
        level: "none",
        gen: 0,
        rendering: 0,
        task: null,
        text: null,
        page: null,
        textScale: 0,
        textBoxW: 0,
        pagePts: null,
      });
    }
    this.pagesEl.replaceChildren(frag);
  }

  private relayout(): void {
    const viewport = Math.max(1, this.scroller.clientWidth);
    this.slotWidth = Math.max(1, Math.round(viewport * this.zoom));
    this.slotHeight = Math.max(1, Math.round(this.slotWidth * this.aspect));
    this.targetScale = this.slotWidth / this.v1.width;
    this.capScale = Math.sqrt(MAX_CANVAS_PX / (this.v1.width * this.v1.height));
    this.pagesEl.style.width = `${this.slotWidth}px`;
    for (const slot of this.slots) {
      slot.el.style.width = `${this.slotWidth}px`;
      slot.el.style.height = `${this.slotHeight}px`;
      if (slot.level !== "none") {
        slot.canvas.style.width = `${this.slotWidth}px`;
        slot.canvas.style.height = `${this.slotHeight}px`;
      }
      // A camada de texto existente acompanha o zoom por transform, sem
      // re-layout: a caixa dela fica congelada no tamanho em que o texto foi
      // construído e o scale() leva tudo (posição e fonte) para a nova escala.
      // Assim os nós vivem, a seleção sobrevive e não há o buraco de ~1 s em
      // que não dá para selecionar nada. `textScale` é a escala efetiva, a
      // mesma que a seleção usa para converter px em pontos PDF.
      if (slot.tl.childElementCount > 0 && slot.textBoxW > 0) {
        slot.tl.style.transform = `scale(${this.slotWidth / slot.textBoxW})`;
        slot.textScale = this.targetScale;
      }
    }
  }

  private onScroll(): void {
    this.scrolling = true;
    window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => {
      this.scrolling = false;
      this.schedule();
    }, IDLE_MS);
    this.schedule();
  }

  private onTouch(e: TouchEvent): void {
    if (e.type === "touchend" || e.type === "touchcancel") {
      const k = this.pinchK;
      const anchor = this.pinchAnchor;
      this.pinchStartDist = 0;
      this.pinchK = 0;
      this.pagesEl.style.transform = "";
      this.pagesEl.style.transformOrigin = "";
      if (e.type === "touchend" && k > 0 && Math.abs(k - 1) > 0.02) {
        const target = Math.min(4, Math.max(1, Math.round(k * 100) / 100));
        this.pendingCommit = this.setZoom(target, anchor);
      } else {
        this.onChange?.();
      }
      return;
    }
    if (e.touches.length !== 2) {
      return;
    }
    e.preventDefault();
    const a = e.touches[0];
    const b = e.touches[1];
    const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (e.type === "touchstart") {
      this.pinchStartDist = 0;
      this.pinchK = 0;
      return;
    }
    if (e.type !== "touchmove" || dist <= 0) {
      return;
    }
    if (this.pinchStartDist === 0) {
      this.pinchStartDist = dist;
      const rect = this.scroller.getBoundingClientRect();
      this.pinchAnchor = {
        x: (a.clientX + b.clientX) / 2 - rect.left,
        y: (a.clientY + b.clientY) / 2 - rect.top,
      };
      this.pinchOrigin = {
        x: this.scroller.scrollLeft + this.pinchAnchor.x,
        y: this.scroller.scrollTop + this.pinchAnchor.y,
      };
      return;
    }
    const k = dist / this.pinchStartDist;
    this.pinchK = k;
    this.pagesEl.style.transformOrigin = `${this.pinchOrigin.x}px ${this.pinchOrigin.y}px`;
    this.pagesEl.style.transform = `scale(${k})`;
  }

  private schedule(): void {
    if (this.scheduled) {
      return;
    }
    this.scheduled = true;
    requestAnimationFrame(() => {
      this.scheduled = false;
      this.updateWindow();
    });
  }

  private updateWindow(): void {
    if (!this.doc || this.slots.length === 0 || this.slotHeight <= 0) {
      return;
    }
    if (this.pinchK > 0) {
      return;
    }
    const top = this.scroller.scrollTop;
    const vh = this.scroller.clientHeight;
    const h = this.slotHeight;
    const i0 = Math.max(0, Math.floor(top / h));
    const i1 = Math.min(this.slots.length - 1, Math.ceil((top + vh) / h));
    for (const slot of this.slots) {
      const inWindow = slot.index >= i0 - NEIGHBORS && slot.index <= i1 + NEIGHBORS;
      if (!inWindow) {
        if (slot.level !== "none") {
          this.release(slot);
        }
        continue;
      }
      const wantFull = !this.scrolling && slot.index >= i0 && slot.index <= i1;
      if (wantFull && slot.level !== "full") {
        this.kick(slot, "full");
      } else if (!wantFull && slot.level === "none") {
        this.kick(slot, "preview");
      }
    }
  }

  private kick(slot: Slot, level: Level): void {
    if (slot.rendering !== 0) {
      return;
    }
    const p = this.render(slot, level);
    this.pending.add(p);
    p.finally(() => this.pending.delete(p));
  }

  private async render(slot: Slot, level: Level): Promise<void> {
    if (!this.doc) {
      return;
    }
    const gen = ++slot.gen;
    slot.rendering = gen;
    try {
      const page = await this.doc.getPage(slot.index + 1);
      if (gen !== slot.gen) {
        return;
      }
      slot.page = page;
      const cssScale = this.targetScale * (level === "preview" ? PREVIEW : 1);
      const dpr = window.devicePixelRatio || 1;
      const backing = Math.min(cssScale * dpr, this.capScale);
      const vp = page.getViewport({ scale: backing });
      const w = Math.max(1, Math.floor(vp.width));
      const h = Math.max(1, Math.floor(vp.height));
      const buf = slot.buf;
      buf.width = w;
      buf.height = h;
      const t0 = performance.now();
      const task = page.render({ canvas: buf, viewport: vp });
      slot.task = task;
      await task.promise;
      if (gen !== slot.gen) {
        return;
      }
      const c = slot.canvas;
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.drawImage(buf, 0, 0);
      }
      c.style.width = `${this.slotWidth}px`;
      c.style.height = `${this.slotHeight}px`;
      buf.width = 1;
      buf.height = 1;
      const ms = r2(performance.now() - t0);
      this.renderTimes.push({ page: slot.index + 1, ms, level });
      slot.level = level;
      if (slot.index === 0 && level === "full" && this.firstPageAt === null) {
        this.firstPageAt = performance.now();
      }
      if (level === "full" && this.textEnabled && !this.textUpToDate(slot)) {
        await this.renderText(slot, page, this.targetScale, gen);
      }
    } catch (err) {
      if (!isCancel(err)) {
        this.errors.push(`page ${slot.index + 1}: ${String(err)}`);
      }
      if (gen === slot.gen) {
        slot.level = "none";
      }
    } finally {
      if (slot.rendering === gen) {
        slot.rendering = 0;
      }
      if (gen === slot.gen) {
        slot.task = null;
        this.schedule();
      }
    }
  }

  /**
   * Camada de texto pronta e na escala correta. Nesse caso não vale a pena
   * re-renderizar: os spans são posicionados em % da caixa da página e a
   * fonte sai de calc(var(--scale-factor) * ...), então a camada acompanha o
   * zoom sozinha — e a seleção do usuário sobrevive à troca.
   */
  private textUpToDate(slot: Slot): boolean {
    return (
      slot.text === null &&
      slot.tl.childElementCount > 0 &&
      Math.abs(slot.textScale - this.targetScale) < 1e-6
    );
  }

  private async renderText(
    slot: Slot,
    page: PDFPageProxy,
    cssScale: number,
    gen: number,
  ): Promise<void> {
    slot.tl.replaceChildren();
    slot.pg.style.setProperty("--scale-factor", String(cssScale));
    // congela a caixa da camada na escala desta construção: o zoom daqui em
    // diante entra só no transform (ver relayout), sem re-layout dos spans.
    slot.tl.style.width = `${this.slotWidth}px`;
    slot.tl.style.height = `${this.slotHeight}px`;
    slot.tl.style.transform = "";
    slot.textBoxW = this.slotWidth;
    const vp = page.getViewport({ scale: cssScale });
    const v1 = page.getViewport({ scale: 1 });
    slot.pagePts = { w: v1.width, h: v1.height };
    slot.textScale = cssScale;
    const tl = new pdfjs.TextLayer({
      textContentSource: page.streamTextContent({
        includeMarkedContent: true,
        disableNormalization: true,
      }),
      container: slot.tl,
      viewport: vp,
    });
    slot.text = tl;
    const t0 = performance.now();
    await tl.render();
    if (gen !== slot.gen) {
      // cancelada no meio: o cancel() já descartou a camada parcial
      return;
    }
    if (slot.text === tl) {
      slot.text = null;
    }
    this.renderTimes.push({ page: slot.index + 1, ms: r2(performance.now() - t0), level: "text" });
  }

  /**
   * Cancela o que estiver em voo no slot sem apagar a imagem que já está na
   * tela: ela continua visível (esticada para o tamanho novo) até a próxima
   * pintura trocá-la. É o que elimina o quadro branco e o "pisca" da troca de
   * zoom. `level` volta a "none" para a janela disparar a re-renderização.
   */
  private cancel(slot: Slot): void {
    slot.gen++;
    if (slot.task) {
      try {
        slot.task.cancel();
      } catch {
        /* already finished */
      }
      slot.task = null;
    }
    if (slot.text) {
      try {
        slot.text.cancel();
      } catch {
        /* already finished */
      }
      slot.text = null;
      // só a camada incompleta vai embora; uma camada pronta fica de pé e
      // continua selecionável durante a troca de zoom.
      this.clearText(slot);
    }
    slot.rendering = 0;
    slot.buf.width = 1;
    slot.buf.height = 1;
    slot.buf.style.width = "";
    slot.buf.style.height = "";
    slot.level = "none";
    slot.page = null;
  }

  private clearText(slot: Slot): void {
    slot.tl.replaceChildren();
    slot.tl.style.width = "";
    slot.tl.style.height = "";
    slot.tl.style.transform = "";
    slot.textBoxW = 0;
    slot.textScale = 0;
  }

  private release(slot: Slot): void {
    this.cancel(slot);
    this.clearText(slot);
    slot.canvas.width = 1;
    slot.canvas.height = 1;
    slot.canvas.style.width = "";
    slot.canvas.style.height = "";
  }

  private async waitForIdle(maxMs: number): Promise<void> {
    const t0 = performance.now();
    await nextFrame();
    while (this.pending.size > 0 && performance.now() - t0 < maxMs) {
      await Promise.allSettled([...this.pending]);
      await nextFrame();
    }
  }
}
