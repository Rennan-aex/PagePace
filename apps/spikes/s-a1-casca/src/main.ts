import * as pdfjs from "pdfjs-dist";
import PdfWorker from "pdfjs-dist/build/pdf.worker.mjs?worker";
import "../../../../docs/app/ux/tokens.css";
import "./style.css";

pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker();

const themes = [
  { cls: "t-tarde", label: "Tarde (padrão)" },
  { cls: "t-dia", label: "Dia" },
  { cls: "t-noite", label: "Noite" },
  { cls: "t-meia", label: "Meia-noite" },
];

function swatchRow(label: string): HTMLElement {
  const row = document.createElement("div");
  row.className = "row";
  const name = document.createElement("span");
  name.className = "row-name";
  name.textContent = label;
  const chip = document.createElement("span");
  chip.className = "chip";
  chip.textContent = "âmbar";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn";
  btn.textContent = "Botão";
  const danger = document.createElement("span");
  danger.className = "danger";
  danger.textContent = "erro";
  row.append(name, chip, btn, danger);
  return row;
}

function themeCard(t: { cls: string; label: string }): HTMLElement {
  const card = document.createElement("section");
  card.className = `card ${t.cls}`;
  const h = document.createElement("h2");
  h.textContent = t.label;
  card.append(h);
  const strip = document.createElement("div");
  strip.className = "card-strip";
  strip.textContent = "superfície --card";
  card.append(strip);
  for (const label of ["Texto principal", "Texto secundário"]) {
    card.append(swatchRow(label));
  }
  const page = document.createElement("div");
  page.className = "page";
  page.textContent = "papel da página";
  card.append(page);
  return card;
}

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("#app not found");
}

const header = document.createElement("header");
const title = document.createElement("h1");
title.textContent = "PagePace · S-A1";
const sub = document.createElement("p");
sub.textContent = "Casca Vite + TypeScript + Capacitor — tokens de design nos 4 temas.";
header.append(title, sub);

const grid = document.createElement("div");
grid.className = "grid";
for (const t of themes) {
  grid.append(themeCard(t));
}

const pdf = document.createElement("section");
pdf.className = "pdf";
const pdfTitle = document.createElement("h2");
pdfTitle.textContent = "PDF de amostra (pdf.js, gerado localmente)";
const canvas = document.createElement("canvas");
canvas.className = "pdf-canvas";
const pdfStatus = document.createElement("p");
pdfStatus.className = "debug";
pdfStatus.textContent = "renderizando /sample.pdf ...";
pdf.append(pdfTitle, pdfStatus, canvas);

async function renderSamplePdf(): Promise<void> {
  const doc = await pdfjs.getDocument({ url: "/sample.pdf" }).promise;
  const page = await doc.getPage(1);
  const host = canvas.parentElement ?? document.body;
  const cssWidth = Math.max(240, host.clientWidth - 2);
  const base = page.getViewport({ scale: 1 });
  const dpr = window.devicePixelRatio || 1;
  const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
  await page.render({ canvas, viewport }).promise;
  pdfStatus.textContent = `render ok — página 1/1 · ${doc.numPages} página(s) em /sample.pdf`;
}

renderSamplePdf().catch((err: unknown) => {
  pdfStatus.textContent = `falha ao renderizar: ${String(err)}`;
});

const dbg = document.createElement("div");
dbg.className = "debug";
dbg.textContent = "verificando /sample.pdf ...";
fetch("/sample.pdf")
  .then(async (res) => {
    const buf = await res.arrayBuffer();
    dbg.textContent = `fetch /sample.pdf -> ${res.status} | ${res.headers.get(
      "content-type",
    )} | bytes=${buf.byteLength}`;
  })
  .catch((err: unknown) => {
    dbg.textContent = `fetch falhou: ${String(err)}`;
  });

app.append(header, dbg, grid, pdf);
