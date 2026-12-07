import { GlobalWorkerOptions } from "pdfjs-dist";
import PdfWorker from "pdfjs-dist/build/pdf.worker.mjs?worker";
import "../../../../docs/app/ux/tokens.css";
import "../../s-a2-pdf/src/style.css";
import { Viewer } from "../../s-a2-pdf/src/viewer";
import ExtractionWorker from "./extraction.worker?worker";
import type { ExtractionRequest, ExtractionResponse, Metrics, Mode, Stage } from "./protocol";

const fileInput = document.querySelector<HTMLInputElement>("#file")!;
const pick = document.querySelector<HTMLButtonElement>("#pick")!;
const status = document.querySelector<HTMLPreElement>(".status")!;
const scroller = document.querySelector<HTMLDivElement>(".scroller")!;
const pages = document.querySelector<HTMLDivElement>(".pages")!;
const viewer = new Viewer(scroller, pages);
let file: File | undefined;
let viewerUrl: string | undefined;
let autoRun = true;
let running = false;

function clock(): number {
  return performance.timeOrigin + performance.now();
}

function extract(request: ExtractionRequest, stages: { stage: Stage; at: number }[]): Promise<Metrics> {
  const worker = new ExtractionWorker();
  const result = new Promise<Metrics>((resolve, reject) => {
    worker.addEventListener("error", (event) => reject(new Error(event.message)));
    worker.addEventListener("message", (event: MessageEvent<ExtractionResponse>) => {
      const message = event.data;
      switch (message.type) {
        case "stage":
          stages.push({ stage: message.stage, at: message.at });
          break;
        case "page":
          status.textContent = String(message.pages);
          break;
        case "done":
          resolve(message.metrics);
          break;
        case "error":
          reject(new Error(message.message));
          break;
      }
    });
    worker.postMessage(request, [request.bytes]);
  });
  return result.finally(() => worker.terminate());
}

async function run(mode: Mode = "stream") {
  if (!file) throw new Error("Select a PDF first");
  if (running) throw new Error("Extraction is already running");

  running = true;
  pick.disabled = true;
  try {
    const startedAt = clock();
    const bytes = await file.arrayBuffer();
    const inputReadMs = clock() - startedAt;
    const stages: { stage: Stage; at: number }[] = [];
    const metrics = await extract({ bytes, fileName: file.name, mode }, stages);
    const endedAt = clock();
    const result = { file: file.name, pdfBytes: file.size, mode, startedAt, endedAt, inputReadMs, stages, ...metrics };
    const { pageIntervalsMs: _, ...summary } = result;
    status.textContent = JSON.stringify(summary, null, 2);
    return result;
  } catch (error) {
    status.textContent = String(error);
    throw error;
  } finally {
    running = false;
    pick.disabled = false;
  }
}

pick.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  file = fileInput.files?.[0];
  fileInput.value = "";
  if (file) {
    status.textContent = file.name;
    if (autoRun) void run().catch(console.error);
  }
});

Object.assign(window, {
  sa4: {
    hold: () => { autoRun = false; },
    selected: () => file?.name ?? null,
    run,
    openViewer: async () => {
      if (!file) throw new Error("Select a PDF first");
      GlobalWorkerOptions.workerPort ??= new PdfWorker();
      const previous = viewerUrl;
      viewerUrl = URL.createObjectURL(file);
      try {
        return await viewer.open("range", { url: viewerUrl, name: file.name }, false);
      } finally {
        if (previous) URL.revokeObjectURL(previous);
      }
    },
    combined: async (pageCount: number, durationMs: number) => {
      const scrollStartedAt = clock();
      const scrolling = viewer.scroll(pageCount, durationMs).then((scroll) => ({ ...scroll, endedAt: clock() }));
      const [scroll, extraction] = await Promise.all([scrolling, run("stream")]);
      return { scrollStartedAt, scroll, extraction };
    },
  },
});
