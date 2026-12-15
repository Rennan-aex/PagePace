import type { Worker } from "tesseract.js";

/**
 * M4-T01 probes on top of the S-A6 spike: a whole-book OCR loop with a cheap
 * "does this page have ink?" check, and a quality probe that hands back the
 * recognised text next to the PDF text layer of a born-digital page.
 *
 * Nothing here is product code: it only measures what the batch OCR would
 * cost (duration, ms/page, pages done in the background) before M4-T02
 * picks the engine.
 */

type PageRenderer = (pageNo: number, scale: number) => Promise<HTMLCanvasElement>;
type WorkerOf = () => Promise<Worker>;

/** Scale of the ink check render (page points × 0.5). */
export const INK_SCALE = 0.5;
/** Share of each edge ignored by the ink check (scan borders and binding shadow). */
const INK_MARGIN = 0.06;
/** A pixel is ink when it is this much darker than the page background. */
const INK_DELTA = 70;

export type InkResult = { inkPct: number; bgLum: number; checkMs: number };

/**
 * Renders the page small and counts the pixels clearly darker than the
 * page's own background (the median luminance), ignoring the margins.
 */
export async function inkCheck(render: PageRenderer, pageNo: number): Promise<InkResult> {
  const t0 = performance.now();
  const canvas = await render(pageNo, INK_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d indisponivel");
  const w = canvas.width;
  const h = canvas.height;
  const x0 = Math.floor(w * INK_MARGIN);
  const y0 = Math.floor(h * INK_MARGIN);
  const cw = Math.max(1, w - 2 * x0);
  const ch = Math.max(1, h - 2 * y0);
  const data = ctx.getImageData(x0, y0, cw, ch).data;
  const hist = new Uint32Array(256);
  const lum = new Uint8Array(cw * ch);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const l = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
    const v = Math.max(0, Math.min(255, Math.round(l)));
    lum[p] = v;
    hist[v]++;
  }
  let acc = 0;
  let bg = 255;
  const half = lum.length / 2;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= half) {
      bg = v;
      break;
    }
  }
  const limit = bg - INK_DELTA;
  let dark = 0;
  for (let p = 0; p < lum.length; p++) if (lum[p] < limit) dark++;
  return {
    inkPct: Math.round((dark / lum.length) * 10000) / 100,
    bgLum: bg,
    checkMs: Math.round((performance.now() - t0) * 100) / 100,
  };
}

export type BookItem = {
  page: number;
  inkPct: number;
  bgLum: number;
  checkMs: number;
  skipped: boolean;
  renderMs: number;
  recognizeMs: number;
  chars: number;
  words: number;
  conf: number;
  hidden: boolean;
  startAt: number;
  endAt: number;
};

export type BookOptions = {
  pages: number[];
  scale: number;
  /** Skip the OCR when the ink share is below this (percent); null never skips. */
  skipBelow: number | null;
  label: string;
};

const STORE_KEY = "m4t01.book";

/** Whole-book loop: check, render, recognise, one page after the other. */
export class BookRun {
  running = false;
  t0 = 0;
  stopAt = 0;
  items: BookItem[] = [];
  errors: string[] = [];
  options: BookOptions | null = null;

  constructor(
    private readonly render: PageRenderer,
    private readonly workerOf: WorkerOf,
  ) {}

  start(options: BookOptions): Record<string, unknown> {
    if (this.running) return { started: false, reason: "already running" };
    this.running = true;
    this.options = options;
    this.t0 = Date.now();
    this.stopAt = 0;
    this.items = [];
    this.errors = [];
    void this.loop(options);
    return { started: true, t0: this.t0, pages: options.pages.length };
  }

  stop(): void {
    this.running = false;
  }

  private async loop(options: BookOptions): Promise<void> {
    try {
      const worker = await this.workerOf();
      for (const page of options.pages) {
        if (!this.running) break;
        const startAt = Date.now();
        const hidden = document.hidden;
        try {
          const ink = await inkCheck(this.render, page);
          const skipped = options.skipBelow !== null && ink.inkPct < options.skipBelow;
          let renderMs = 0;
          let recognizeMs = 0;
          let chars = 0;
          let words = 0;
          let conf = 0;
          if (!skipped) {
            const r0 = performance.now();
            const canvas = await this.render(page, options.scale);
            renderMs = Math.round(performance.now() - r0);
            const c0 = performance.now();
            const { data } = await worker.recognize(canvas, {}, { blocks: true });
            recognizeMs = Math.round(performance.now() - c0);
            chars = (data.text ?? "").replace(/\s+/g, "").length;
            words = (data.text ?? "").split(/\s+/).filter((s) => s.length > 0).length;
            conf = Math.round(data.confidence ?? 0);
            canvas.width = 0;
            canvas.height = 0;
          }
          this.items.push({
            page,
            ...ink,
            skipped,
            renderMs,
            recognizeMs,
            chars,
            words,
            conf,
            hidden: hidden || document.hidden,
            startAt,
            endAt: Date.now(),
          });
          this.persist();
        } catch (err) {
          this.errors.push(`p${page}: ${String(err)}`);
        }
      }
    } catch (err) {
      this.errors.push(`boot: ${String(err)}`);
    }
    this.running = false;
    this.stopAt = Date.now();
    this.persist();
  }

  private persist(): void {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.snapshot(true)));
    } catch {
      /* quota: the in-memory copy is still there */
    }
  }

  snapshot(full = false): Record<string, unknown> {
    const done = this.items;
    return {
      label: this.options?.label ?? "",
      scale: this.options?.scale ?? 0,
      skipBelow: this.options?.skipBelow ?? null,
      running: this.running,
      t0: this.t0,
      stopAt: this.stopAt,
      elapsedMs: this.t0 === 0 ? 0 : (this.stopAt || Date.now()) - this.t0,
      planned: this.options?.pages.length ?? 0,
      pagesDone: done.length,
      hiddenDone: done.filter((i) => i.hidden).length,
      skipped: done.filter((i) => i.skipped).length,
      errors: this.errors.slice(-10),
      items: full ? done : done.slice(-5),
    };
  }

  static stored(): unknown {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as unknown) : null;
  }
}

export type QualitySample = {
  page: number;
  scale: number;
  renderMs: number;
  recognizeMs: number;
  conf: number;
  ocr: string;
};

/** Recognises each page at each scale and keeps the text for an offline comparison. */
export async function qualityProbe(
  render: PageRenderer,
  workerOf: WorkerOf,
  pages: readonly number[],
  scales: readonly number[],
): Promise<QualitySample[]> {
  const worker = await workerOf();
  const out: QualitySample[] = [];
  for (const page of pages) {
    for (const scale of scales) {
      const r0 = performance.now();
      const canvas = await render(page, scale);
      const renderMs = Math.round(performance.now() - r0);
      const c0 = performance.now();
      const { data } = await worker.recognize(canvas, {}, { blocks: true });
      out.push({
        page,
        scale,
        renderMs,
        recognizeMs: Math.round(performance.now() - c0),
        conf: Math.round(data.confidence ?? 0),
        ocr: data.text ?? "",
      });
      canvas.width = 0;
      canvas.height = 0;
    }
  }
  return out;
}
