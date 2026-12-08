import { Capacitor, SystemBars } from "@capacitor/core";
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
const contextWords = [...reader.querySelectorAll<HTMLElement>("[data-offset]")].map((element) => ({
  element,
  offset: Number(element.dataset.offset),
}));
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
let readingBarsHidden = false;
let barsUpdate = Promise.resolve();
let readingWakeLock: WakeLockSentinel | undefined;
const demoSize = sample.length * 50;
const countdownStepMs = 500;

function setReadingBars(hidden: boolean) {
  if (Capacitor.getPlatform() === "android" && readingBarsHidden !== hidden) {
    readingBarsHidden = hidden;
    barsUpdate = barsUpdate
      .then(() => (hidden ? SystemBars.hide() : SystemBars.show()))
      .catch((error: unknown) => console.error("Could not update Android system bars", error));
  }
  return barsUpdate;
}

function wordAt(value: number) {
  return sample[((value % sample.length) + sample.length) % sample.length];
}

async function keepScreenOn(isPlaying: () => boolean) {
  if (!navigator.wakeLock) return;
  try {
    const lock = await navigator.wakeLock.request("screen");
    if (isPlaying() && !document.hidden && reader.dataset.state !== "paused") {
      readingWakeLock = lock;
    } else {
      await lock.release();
    }
  } catch (error) {
    console.warn("Could not keep the screen awake", error);
  }
}

function paintPaused() {
  void setReadingBars(false);
  void readingWakeLock?.release();
  readingWakeLock = undefined;
  reader.dataset.state = "paused";
  countdown.hidden = true;
  for (const button of buttons) button.inert = false;
  wordText.data = wordAt(index);
  for (const { element, offset } of contextWords) {
    const contextIndex = index + offset;
    element.textContent = contextIndex >= 0 && contextIndex < demoSize ? wordAt(contextIndex) : "";
  }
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
  const isPlaying = () => generation === token;
  const numberedCountdown = firstPlay;
  const delay = countdownStepMs * (numberedCountdown ? 3 : 1);
  const deadline = performance.now() + delay;
  const initialIndex = index;
  countdown.hidden = !numberedCountdown;
  hideControls("countdown");
  void keepScreenOn(isPlaying);
  const barsHidden = setReadingBars(true);
  const framePeriod = measureFramePeriod(8);
  try {
    for (let now = performance.now(); now < deadline; now = performance.now()) {
      if (!isPlaying()) return;
      if (numberedCountdown) {
        const seconds = String(Math.ceil((deadline - now) / countdownStepMs));
        if (countdown.textContent !== seconds) {
          countdown.textContent = seconds;
          countdown.setAttribute("aria-label", `Começa em ${seconds}`);
        }
      }
      await nextFrame();
    }
    countdown.hidden = true;
    await barsHidden;
    if (!isPlaying()) return;
    firstPlay = false;
    hideControls("reading");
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
function pauseDemo() {
  if (benchmarkRunning || reader.dataset.state === "paused") return;
  generation++;
  paintPaused();
}
reader.addEventListener("click", (event) => {
  if (event.target instanceof Node && !play.contains(event.target)) pauseDemo();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseDemo();
});
window.addEventListener("blur", pauseDemo);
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
    countdown.hidden = true;
    try {
      await setReadingBars(true);
      hideControls("reading");
      return await measureReading(rate, durationMs, (offset) => {
        wordText.data = wordAt(offset);
      });
    } finally {
      benchmarkRunning = false;
      paintPaused();
      await setReadingBars(false);
    }
  },
};
Object.assign(window, { sa7 });
