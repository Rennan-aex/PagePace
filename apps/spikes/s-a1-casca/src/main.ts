import "../../../../docs/app/ux/tokens.css";
import "./style.css";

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
pdfTitle.textContent = "PDF de amostra (gerado localmente)";
const pdfLink = document.createElement("a");
pdfLink.href = "/sample.pdf";
pdfLink.className = "pdf-link";
pdfLink.textContent = "abrir PDF em tela cheia";
const frame = document.createElement("iframe");
frame.src = "/sample.pdf";
frame.title = "PDF de amostra";
frame.className = "pdf-frame";
pdf.append(pdfTitle, pdfLink, frame);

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
