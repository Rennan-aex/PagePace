import * as pdfjs from "pdfjs-dist";
import PdfWorker from "pdfjs-dist/build/pdf.worker.mjs?worker";
import "../../../../docs/app/ux/tokens.css";
import "pdfjs-dist/web/pdf_viewer.css";
import "./style.css";
import { sleep } from "./metrics";
import { OCR_SCALE, OcrRunner, type OcrSummary } from "./ocr";
import { BookRun, qualityProbe } from "./batch";
import { Viewer, type FileKey } from "./viewer";

pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker();

type Args = Record<string, unknown>;

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("#app not found");
}

const header = document.createElement("header");
const title = document.createElement("h1");
title.textContent = "PagePace · S-A6 · OCR no aparelho";
const controls = document.createElement("div");
controls.className = "controls";

function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn";
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

const state = { file: "n5" as FileKey };

const scroller = document.createElement("div");
scroller.className = "scroller";
const pages = document.createElement("div");
pages.className = "pages";
scroller.append(pages);

const viewer = new Viewer(scroller, pages);
const ocr = new OcrRunner((pageNo, scale) => viewer.renderForOcr(pageNo, scale));

const renderPage = (pageNo: number, scale: number) => viewer.renderForOcr(pageNo, scale);
const book = new BookRun(renderPage, () => ocr.worker());

function pageList(args: Args): number[] {
  if (Array.isArray(args.pages)) return (args.pages as unknown[]).map(Number);
  const from = Number(args.from ?? 1);
  const to = Number(args.to ?? viewer.numPages);
  const out: number[] = [];
  for (let p = from; p <= to; p++) out.push(p);
  return out;
}

const statusEl = document.createElement("pre");
statusEl.className = "status";
const panel: { run?: unknown } = {};

type LoopItem = { page: number; at: number; ms: number; chars: number };
type Loop = {
  running: boolean;
  t0: number;
  tEnd: number;
  stopAt: number;
  scale: number;
  items: LoopItem[];
  errors: string[];
};
const loop: Loop = {
  running: false,
  t0: 0,
  tEnd: 0,
  stopAt: 0,
  scale: OCR_SCALE,
  items: [],
  errors: [],
};

const r2 = (x: number): number => Math.round(x * 100) / 100;

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

function render(): void {
  statusEl.textContent = `run: ${JSON.stringify(panel.run)}`;
}

async function startLoop(seconds: number, scale: number): Promise<Record<string, unknown>> {
  if (loop.running) {
    return { started: false, reason: "already running", count: loop.items.length };
  }
  loop.running = true;
  loop.t0 = Date.now();
  loop.tEnd = loop.t0 + seconds * 1000;
  loop.stopAt = 0;
  loop.scale = scale;
  loop.items = [];
  loop.errors = [];
  const total = Math.min(viewer.numPages, 10);
  void (async () => {
    let i = 0;
    while (loop.running && Date.now() < loop.tEnd) {
      const pageNo = (i % Math.max(1, total)) + 1;
      i++;
      try {
        const res: OcrSummary = await ocr.run([pageNo], 1, scale);
        const s = res.samples[0];
        loop.items.push({
          page: pageNo,
          at: Date.now(),
          ms: s?.recognizeMs ?? 0,
          chars: s?.chars ?? 0,
        });
        if (res.errors.length > 0) loop.errors.push(...res.errors);
      } catch (err) {
        loop.errors.push(String(err));
      }
    }
    loop.running = false;
    loop.stopAt = Date.now();
  })();
  return { started: true, t0: loop.t0, tEnd: loop.tEnd, seconds, scale };
}

async function waitLoopEnd(maxMs: number): Promise<void> {
  const t0 = Date.now();
  while (loop.running && Date.now() - t0 < maxMs) {
    await sleep(250);
  }
}

function loopState(): Record<string, unknown> {
  const times = loop.items.map((i) => i.ms);
  return {
    running: loop.running,
    t0: loop.t0,
    tEnd: loop.tEnd,
    stopAt: loop.stopAt,
    elapsedMs: loop.t0 === 0 ? 0 : (loop.stopAt || Date.now()) - loop.t0,
    pagesDone: loop.items.length,
    medianMs: r2(median(times)),
    worstMs: times.length > 0 ? Math.max(...times) : 0,
    charsTotal: loop.items.reduce((acc, i) => acc + i.chars, 0),
    items: loop.items.slice(-80),
    errors: loop.errors.slice(-5),
    bootMs: ocr.bootMs,
    workerReady: ocr.workerReady,
  };
}

async function run(action: string, args: Args = {}): Promise<unknown> {
  let result: unknown;
  const scale = Number(args.scale ?? OCR_SCALE);
  switch (action) {
    case "open":
      result = await viewer.open(
        (args.mode as "bridge" | "range") ?? "range",
        (args.file as FileKey) ?? state.file,
        Boolean(args.text ?? false),
      );
      break;
    case "status":
      result = viewer.status();
      break;
    case "scroll":
      result = await viewer.scroll(Number(args.pages ?? 100), Number(args.ms ?? 20000));
      break;
    case "ocrRun": {
      const pagesToRead = (args.pages as number[] | undefined) ?? [1, 2, 3];
      const rounds = Number(args.rounds ?? 3);
      result = await ocr.run(pagesToRead, rounds, scale);
      break;
    }
    case "ocrStart":
      result = await startLoop(Number(args.seconds ?? 60), scale);
      break;
    case "ocrStop":
      loop.running = false;
      loop.stopAt = loop.stopAt || Date.now();
      result = loopState();
      break;
    case "ocrState":
      result = loopState();
      break;
    case "ocrCombo": {
      const seconds = Number(args.seconds ?? 40);
      const scrollPages = Number(args.scrollPages ?? 100);
      const scrollMs = Number(args.scrollMs ?? 20000);
      const started = await startLoop(seconds, scale);
      await sleep(500);
      const scroll = await viewer.scroll(scrollPages, scrollMs);
      await waitLoopEnd(seconds * 1000 + 30000);
      result = { started, scroll, loop: loopState() };
      break;
    }
    case "bookStart":
      result = book.start({
        pages: pageList(args),
        scale,
        skipBelow: args.skipBelow === undefined || args.skipBelow === null ? null : Number(args.skipBelow),
        label: String(args.label ?? ""),
      });
      break;
    case "bookState":
      result = book.snapshot(Boolean(args.full));
      break;
    case "bookStop":
      book.stop();
      result = book.snapshot();
      break;
    case "bookStored":
      result = BookRun.stored();
      break;
    case "quality": {
      const scales = (args.scales as number[] | undefined) ?? [1, 2];
      const samples = await qualityProbe(renderPage, () => ocr.worker(), pageList(args), scales);
      const ref: Record<number, string> = {};
      if (args.ref) {
        for (const p of new Set(samples.map((s) => s.page))) {
          ref[p] = (await viewer.textItems(p)).map((t) => t.str).join(" ");
        }
      }
      result = { samples, ref };
      break;
    }
    default:
      throw new Error(`ação desconhecida: ${action}`);
  }
  panel.run = result;
  render();
  return result;
}

controls.append(
  button("n5", () => {
    state.file = "n5";
  }),
  button("phobos", () => {
    state.file = "phobos";
  }),
  button("abrir", () => void run("open")),
  button("ocr 3x3", () => void run("ocrRun", { pages: [1, 2, 3], rounds: 3 })),
  button("combinado", () => void run("ocrCombo")),
  button("fundo 60s", () => void run("ocrStart", { seconds: 60 })),
  button("parar", () => void run("ocrStop")),
  button("estado", () => void run("ocrState")),
  button("status", () => void run("status")),
);

header.append(title, controls);
app.append(header, scroller, statusEl);

declare global {
  interface Window {
    __sa6: {
      run(action: string, args?: Args): Promise<unknown>;
      loopState(): Record<string, unknown>;
      bootMs(): number;
      workerReady(): boolean;
      diag(): { errors: string[]; logs: string[]; pageErrors: string[] };
    };
  }
}

const pageErrors: string[] = [];
window.addEventListener("error", (e) => pageErrors.push(`error: ${e.message}`));
window.addEventListener("unhandledrejection", (e) =>
  pageErrors.push(`rejection: ${String(e.reason)}`),
);

window.__sa6 = {
  run,
  loopState,
  bootMs: () => ocr.bootMs,
  workerReady: () => ocr.workerReady,
  diag: () => ({ ...ocr.diagnostics(), pageErrors: [...pageErrors] }),
};

render();
