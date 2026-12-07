import * as pdfjs from "pdfjs-dist";
import PdfWorker from "pdfjs-dist/build/pdf.worker.mjs?worker";
import "../../../../docs/app/ux/tokens.css";
import "pdfjs-dist/web/pdf_viewer.css";
import "./style.css";
import { Viewer, type FileKey, type OpenMode } from "./viewer";

pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker();

type Args = Record<string, unknown>;

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("#app not found");
}

const header = document.createElement("header");
const title = document.createElement("h1");
title.textContent = "PagePace · S-A2 · render do PDF";
const controls = document.createElement("div");
controls.className = "controls";

function button(label: string, onClick: () => void, cls = ""): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `btn ${cls}`.trim();
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

const state = { file: "n5" as FileKey, mode: "range" as OpenMode, text: false };

const scroller = document.createElement("div");
scroller.className = "scroller";
const pages = document.createElement("div");
pages.className = "pages";
scroller.append(pages);

const viewer = new Viewer(scroller, pages);

const statusEl = document.createElement("pre");
statusEl.className = "status";

function show(value: unknown): void {
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  statusEl.textContent = text.length > 4000 ? `${text.slice(0, 4000)}…` : text;
}

async function run(action: string, args: Args = {}): Promise<unknown> {
  let result: unknown;
  switch (action) {
    case "open":
      result = await viewer.open(
        (args.mode as OpenMode) ?? state.mode,
        (args.file as FileKey) ?? state.file,
        Boolean(args.text ?? state.text),
      );
      break;
    case "scroll":
      result = await viewer.scroll(Number(args.pages ?? 100), Number(args.ms ?? 30000));
      break;
    case "pinch":
      result = await viewer.pinch(Number(args.target ?? 2), Number(args.steps ?? 60));
      break;
    case "zoom":
      result = await viewer.setZoom(Number(args.target ?? 2));
      break;
    case "reset":
      result = viewer.reset();
      break;
    case "status":
      result = viewer.status();
      break;
    default:
      throw new Error(`ação desconhecida: ${action}`);
  }
  show(result);
  return result;
}

controls.append(
  button("n5", () => {
    state.file = "n5";
  }),
  button("phobos", () => {
    state.file = "phobos";
  }),
  button("rebus", () => {
    state.file = "rebus";
  }),
  button("ponte", () => {
    state.mode = "bridge";
  }),
  button("range", () => {
    state.mode = "range";
  }),
  button("abrir", () => void run("open")),
  button("texto", () => {
    state.text = !state.text;
  }),
  button("zoom 2", () => void run("zoom", { target: 2 })),
  button("zoom 1", () => void run("reset")),
  button("status", () => void run("status")),
);

header.append(title, controls);
app.append(header, scroller, statusEl);

declare global {
  interface Window {
    __sa2: { run(action: string, args?: Args): Promise<unknown> };
  }
}

window.__sa2 = { run };
show("pronto — use window.__sa2.run(acao, args)");
