import * as pdfjs from "pdfjs-dist";
import PdfWorker from "pdfjs-dist/build/pdf.worker.mjs?worker";
import "../../../../docs/app/ux/tokens.css";
import "pdfjs-dist/web/pdf_viewer.css";
import "./style.css";
import { readSelection, type SelectionData } from "./selection";
import { Viewer, type FileKey } from "./viewer";

pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker();

type Args = Record<string, unknown>;

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("#app not found");
}

const header = document.createElement("header");
const title = document.createElement("h1");
title.textContent = "PagePace · S-A3 · seleção de texto";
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

const state = { file: "phobos" as FileKey, text: true };

const scroller = document.createElement("div");
scroller.className = "scroller";
const pages = document.createElement("div");
pages.className = "pages";
scroller.append(pages);

const viewer = new Viewer(scroller, pages);
viewer.onChange = () => refresh();

const bar = document.createElement("div");
bar.className = "selbar";
const SEL_BUTTONS = [
  { key: "sel.highlight", label: "Destacar" },
  { key: "sel.note", label: "Nota" },
  { key: "sel.dynamic", label: "Dinâmico" },
] as const;
let lastAction: string | null = null;

for (const spec of SEL_BUTTONS) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.key = spec.key;
  b.textContent = spec.label;
  const act = (e: Event): void => {
    e.preventDefault();
    lastAction = spec.label;
    panel.action = spec.label;
    refresh();
  };
  b.addEventListener("touchstart", act, { passive: false });
  b.addEventListener("mousedown", act);
  bar.append(b);
}

const statusEl = document.createElement("pre");
statusEl.className = "status";

const panel: { run?: unknown; action: string | null; selection: SelectionData | null } = {
  action: null,
  selection: null,
};

function render(): void {
  const s = panel.selection;
  const lines: string[] = [`action: ${panel.action ?? "-"}`];
  if (s) {
    lines.push(
      `pages: [${s.pages.join(", ")}]  rects: ${s.rectCount}  coveredByBar: ${s.coveredByBar}`,
    );
    lines.push(`text (${s.text.length} chars):`);
    lines.push(s.text);
    for (const p of s.perPage) {
      lines.push(`p${p.page}: ${p.rects.length} retangulos (pageW ${p.pageW}, pageH ${p.pageH})`);
      lines.push(JSON.stringify(p.rects));
    }
  } else {
    lines.push("selection: null");
  }
  if (panel.run !== undefined) {
    lines.push(`run: ${JSON.stringify(panel.run)}`);
  }
  statusEl.textContent = lines.join("\n");
}

function refresh(): void {
  const data = readSelection(viewer, bar);
  bar.classList.toggle("visible", data !== null);
  document.documentElement.classList.toggle("selbar-on", data !== null);
  panel.selection = data;
  render();
}

document.addEventListener("selectionchange", () => refresh());

let scrollTimer = 0;
scroller.addEventListener(
  "scroll",
  () => {
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(refresh, 250);
  },
  { passive: true },
);

async function run(action: string, args: Args = {}): Promise<unknown> {
  let result: unknown;
  switch (action) {
    case "open":
      result = await viewer.open(
        (args.mode as "bridge" | "range") ?? "range",
        (args.file as FileKey) ?? state.file,
        Boolean(args.text ?? state.text),
      );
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
  panel.run = result;
  refresh();
  return result;
}

function pageEl(pageNo: number): HTMLElement {
  const info = viewer.pagesInfo().find((p) => p.index === pageNo - 1);
  if (!info) {
    throw new Error(`página ${pageNo} fora da janela`);
  }
  return info.el;
}

function spanAt(pageNo: number, index: number): HTMLElement {
  const spans = pageEl(pageNo).querySelectorAll<HTMLElement>(".textLayer span");
  const el = spans[index];
  if (!el) {
    throw new Error(`span ${index} não existe na página ${pageNo} (${spans.length} spans)`);
  }
  return el;
}

function spanTexts(pageNo: number): string[] {
  return Array.from(pageEl(pageNo).querySelectorAll<HTMLElement>(".textLayer span")).map(
    (s) => s.textContent ?? "",
  );
}

function pageBox(pageNo: number): { w: number; h: number; textScale: number } {
  const info = viewer.pagesInfo().find((p) => p.index === pageNo - 1);
  if (!info) {
    throw new Error(`página ${pageNo} fora da janela`);
  }
  return {
    w: info.pagePts?.w ?? 0,
    h: info.pagePts?.h ?? 0,
    textScale: info.textScale,
  };
}

function selectRange(pA: number, iA: number, pB: number, iB: number): SelectionData | null {
  const a = spanAt(pA, iA);
  const b = spanAt(pB, iB);
  const range = document.createRange();
  range.setStart(a, 0);
  range.setEnd(b, b.childNodes.length);
  const sel = window.getSelection();
  if (!sel) {
    return null;
  }
  sel.removeAllRanges();
  sel.addRange(range);
  const data = readSelection(viewer, bar);
  bar.classList.toggle("visible", data !== null);
  document.documentElement.classList.toggle("selbar-on", data !== null);
  panel.selection = data;
  render();
  return data;
}

function clearSelection(): null {
  window.getSelection()?.removeAllRanges();
  refresh();
  return null;
}

function scrollToPage(pageNo: number, frac: number): number {
  const el = pageEl(pageNo);
  const delta = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  scroller.scrollTop += delta + el.offsetHeight * frac;
  refresh();
  return scroller.scrollTop;
}

controls.append(
  button("phobos", () => {
    state.file = "phobos";
  }),
  button("rebus", () => {
    state.file = "rebus";
  }),
  button("n5", () => {
    state.file = "n5";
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
app.append(header, scroller, bar, statusEl);

declare global {
  interface Window {
    __sa3: {
      run(action: string, args?: Args): Promise<unknown>;
      read(): SelectionData | null;
      selectRange(pA: number, iA: number, pB: number, iB: number): SelectionData | null;
      clear(): null;
      spanTexts(pageNo: number): string[];
      items(pageNo: number): Promise<
        { str: string; transform: number[]; width: number; height: number }[]
      >;
      pageBox(pageNo: number): { w: number; h: number; textScale: number };
      scrollToPage(pageNo: number, frac: number): number;
      bar(): { visible: boolean; height: number; top: number };
      lastAction(): string | null;
    };
  }
}

window.__sa3 = {
  run,
  read: () => {
    const data = readSelection(viewer, bar);
    bar.classList.toggle("visible", data !== null);
    panel.selection = data;
    render();
    return data;
  },
  selectRange,
  clear: clearSelection,
  spanTexts,
  items: (pageNo: number) => viewer.textItems(pageNo),
  pageBox,
  scrollToPage,
  bar: () => ({
    visible: bar.classList.contains("visible"),
    height: bar.offsetHeight,
    top: window.innerHeight - bar.offsetHeight,
  }),
  lastAction: () => lastAction,
};

render();
