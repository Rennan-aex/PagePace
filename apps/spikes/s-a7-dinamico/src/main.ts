import "./reader.css";
import { compareMounts } from "./compare-mounts";
import { measureFramePeriod, measureReading, nextFrame, playReading } from "./timing";

// Original sample text for exercising word widths; no book content.
const sample = `A luz do entardecer atravessa a janela e colore a mesa. No
quintal silencioso, uma pequena folha cai devagar. A leitura continua com
palavras curtas e compridas: interdisciplinaridade, sol, extraordinariamente,
ar, contrarregra, céu. O relógio da sala acompanha o ritmo de cada palavra.`.split(/\s+/);

function byId<T extends HTMLElement = HTMLElement>(id: string) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: ${id}`);
  return element as T;
}

const reader = document.querySelector<HTMLElement>(".reader")!;
const word = byId("word");
const before = byId("before");
const after = byId("after");
const above = byId("above");
const below = byId("below");
const countdown = byId("countdown");
const position = byId<HTMLProgressElement>("position");
const progress = byId("progress-label");
const play = byId<HTMLButtonElement>("play");
const buttons = [...reader.querySelectorAll("button")];
const wordText = document.createTextNode("");
word.append(wordText);
let index = 0;
let generation = 0;
let firstPlay = true;
let benchmarkRunning = false;
const demoSize = sample.length * 50;

function wordAt(value: number) {
  return sample[((value % sample.length) + sample.length) % sample.length];
}

function context(target: HTMLElement, offsets: number[]) {
  target.replaceChildren(...offsets.map((offset) => {
    const span = document.createElement("span");
    span.classList.toggle("near", Math.abs(offset) === 1);
    span.textContent = wordAt(index + offset);
    return span;
  }));
}

function paintPaused() {
  reader.dataset.state = "paused";
  countdown.hidden = true;
  for (const button of buttons) button.inert = false;
  wordText.data = wordAt(index);
  context(before, [-2, -1]);
  context(after, [1, 2]);
  above.textContent = [-7, -6, -5, -4, -3].map((offset) => wordAt(index + offset)).join(" ");
  below.textContent = [3, 4, 5, 6, 7].map((offset) => wordAt(index + offset)).join(" ");
  progress.textContent = `Trecho 1 de 1 · palavra ${index + 1} de ${demoSize}`;
  position.max = demoSize;
  position.value = index + 1;
}

function hideControls(state: "countdown" | "reading") {
  reader.dataset.state = state;
  for (const button of buttons) button.inert = true;
}

async function demo() {
  const token = ++generation;
  const delay = firstPlay ? 3000 : 1000;
  const deadline = performance.now() + delay;
  const initialIndex = index;
  countdown.hidden = !firstPlay;
  firstPlay = false;
  hideControls("countdown");
  const framePeriod = measureFramePeriod(8);
  const isPlaying = () => generation === token;
  try {
    for (let now = performance.now(); now < deadline; now = await nextFrame()) {
      if (!isPlaying()) return;
      const seconds = Math.ceil((deadline - now) / 1000);
      countdown.textContent = String(seconds);
      countdown.setAttribute("aria-label", `Começa em ${seconds}`);
    }
    hideControls("reading");
    countdown.hidden = true;
    await playReading(800, demoSize - initialIndex, await framePeriod, (offset) => {
      index = initialIndex + offset;
      wordText.data = wordAt(index);
    }, isPlaying);
  } finally {
    if (isPlaying()) paintPaused();
  }
}

function checkCentering() {
  const savedIndex = index;
  const widths = [...new Set([320, 360, Math.round(reader.getBoundingClientRect().width)])];
  const results = widths.map((width) => {
    reader.style.width = `${width}px`;
    let maxOffsetPx = 0;
    for (index = 0; index < sample.length; index++) {
      paintPaused();
      const current = word.getBoundingClientRect();
      const line = reader.getBoundingClientRect();
      maxOffsetPx = Math.max(maxOffsetPx, Math.abs((current.left + current.right - line.left - line.right) / 2));
    }
    return { width, words: sample.length, maxOffsetPx };
  });
  index = savedIndex;
  reader.style.removeProperty("width");
  paintPaused();
  return results;
}

play.addEventListener("click", demo);
reader.addEventListener("click", (event) => {
  if (event.target === play || benchmarkRunning || reader.dataset.state === "paused") return;
  generation++;
  paintPaused();
});
for (const control of buttons) {
  control.addEventListener("click", () => {
    if (control.dataset.step) {
      index = Math.min(demoSize - 1, Math.max(0, index + Number(control.dataset.step)));
      paintPaused();
    }
    if (control.dataset.position) {
      index = control.dataset.position === "start" ? 0 : demoSize - 1;
      paintPaused();
    }
  });
}

paintPaused();

const sa7 = {
  center: checkCentering,
  mounts: compareMounts,
  async timing(rate: number, durationMs = 120_000) {
    if (benchmarkRunning) throw new Error("Measurement already in progress");
    benchmarkRunning = true;
    generation++;
    hideControls("reading");
    countdown.hidden = true;
    try {
      return await measureReading(rate, durationMs, (offset) => {
        wordText.data = wordAt(offset);
      });
    } finally {
      benchmarkRunning = false;
      paintPaused();
    }
  },
};
Object.assign(window, { sa7 });
