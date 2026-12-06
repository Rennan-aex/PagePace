import { createWorker, OEM, type Page, type Worker } from "tesseract.js";

/**
 * OCR page by page with tesseract.js in the WebView (S-A6).
 *
 * Every asset is served from the app origin (ADR-094: no CDN): the worker,
 * the WASM core and the `best_int` `.traineddata.gz` files are copied to
 * `public/ocr/` by `scripts/prepare-ocr-assets.mjs` at build time. One worker
 * is created on the first page and reused (S7: the cold start pays for the
 * core + models, a worker per page would pay it every time).
 */

export const OCR_LANGS = "por+eng";
export const OCR_SCALE = 2;
const ORIGIN = window.location.origin;
const OCR_DIR = `${ORIGIN}/ocr`;
const WORKER_PATH = `${OCR_DIR}/worker.min.js`;
const CORE_PATH = `${OCR_DIR}/tesseract-core-simd-lstm.wasm.js`;

export type OcrSample = {
  page: number;
  round: number;
  renderMs: number;
  recognizeMs: number;
  chars: number;
  words: number;
  head: string;
  atMs: number;
};

export type OcrSummary = {
  samples: OcrSample[];
  medianMs: number;
  worstMs: number;
  perPage: { page: number; medianMs: number; worstMs: number }[];
  bootMs: number;
  firstLoadMs: number;
  charsTotal: number;
  errors: string[];
};

const r2 = (x: number): number => Math.round(x * 100) / 100;

function countWords(page: Page): number {
  let n = 0;
  for (const block of page.blocks ?? []) {
    for (const paragraph of block?.paragraphs ?? []) {
      for (const line of paragraph?.lines ?? []) {
        n += line?.words?.length ?? 0;
      }
    }
  }
  return n;
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

type PageRenderer = (pageNo: number, scale: number) => Promise<HTMLCanvasElement>;

export class OcrRunner {
  private workerPromise: Promise<Worker> | null = null;
  private readonly renderPage: PageRenderer;
  private errors: string[] = [];
  bootMs = 0;
  firstLoadMs = 0;

  constructor(renderPage: PageRenderer) {
    this.renderPage = renderPage;
  }

  get workerReady(): boolean {
    return this.workerPromise !== null;
  }

  private worker(): Promise<Worker> {
    this.workerPromise ??= (async () => {
      const t0 = performance.now();
      const w = await createWorker(OCR_LANGS, OEM.LSTM_ONLY, {
        workerPath: WORKER_PATH,
        corePath: CORE_PATH,
        langPath: OCR_DIR,
        gzip: true,
        logger: () => {},
      });
      this.bootMs = r2(performance.now() - t0);
      return w;
    })();
    return this.workerPromise;
  }

  /** Renders `pages` and recognises each page `rounds` times (PROTOCOLO §3). */
  async run(pages: readonly number[], rounds: number, scale: number): Promise<OcrSummary> {
    const runStart = performance.now();
    const worker = await this.worker();
    const samples: OcrSample[] = [];
    for (let round = 1; round <= rounds; round++) {
      for (const page of pages) {
        try {
          const r0 = performance.now();
          const canvas = await this.renderPage(page, scale);
          const renderMs = r2(performance.now() - r0);
          const c0 = performance.now();
          const { data } = await worker.recognize(canvas, {}, { blocks: true });
          const recognizeMs = r2(performance.now() - c0);
          const text = data.text ?? "";
          samples.push({
            page,
            round,
            renderMs,
            recognizeMs,
            chars: text.length,
            words: countWords(data),
            head: text.replace(/\s+/g, " ").trim().slice(0, 120),
            atMs: Date.now(),
          });
          if (samples.length === 1) {
            this.firstLoadMs = r2(performance.now() - runStart);
          }
        } catch (err) {
          this.errors.push(`p${page} r${round}: ${String(err)}`);
        }
      }
    }
    return this.summarize(samples);
  }

  summarize(samples: readonly OcrSample[]): OcrSummary {
    const times = samples.map((s) => s.recognizeMs);
    const pages = [...new Set(samples.map((s) => s.page))];
    return {
      samples: [...samples],
      medianMs: r2(median(times)),
      worstMs: times.length > 0 ? Math.max(...times) : 0,
      perPage: pages.map((page) => {
        const t = samples.filter((s) => s.page === page).map((s) => s.recognizeMs);
        return { page, medianMs: r2(median(t)), worstMs: r2(Math.max(...t)) };
      }),
      bootMs: this.bootMs,
      firstLoadMs: this.firstLoadMs,
      charsTotal: samples.reduce((acc, s) => acc + s.chars, 0),
      errors: [...this.errors],
    };
  }

  async close(): Promise<void> {
    const pending = this.workerPromise;
    this.workerPromise = null;
    if (pending) {
      await (await pending).terminate().catch(() => undefined);
    }
  }
}
