const element = (id) => document.getElementById(id);
const isEnglish = navigator.language.startsWith("en");
const language = isEnglish ? "en-US" : "pt-BR";
const label = (key) => window.probeLabels[key][Number(isEnglish)];
document.documentElement.lang = language;
document.title = label("title");
for (const node of document.querySelectorAll("[data-label]")) {
  node.textContent = label(node.dataset.label);
}
AndroidProbe.notificationTitle(label("ocrService"));

function showReport(message) {
  const node = element("reports");
  const lines = node.textContent.split("\n").filter(Boolean);
  node.textContent = [...lines.slice(-19), message].join("\n");
}

function log(message) {
  AndroidProbe.log(message);
  showReport(message);
}

function showImports(json) {
  const entries = Object.entries(JSON.parse(json));
  element("imports").replaceChildren(
    ...entries.map(([kind, result]) => {
      const row = document.createElement("li");
      row.textContent = [label(kind), label(result.available ? "ok" : "error"), result.measurement]
        .filter(Boolean)
        .join(" · ");
      return row;
    }),
  );
}

function updateExclusion() {
  if (element("reading").hidden || !element("exclusion").checked) {
    AndroidProbe.exclude(-1, -1);
    return;
  }
  const handle = element("handle").getBoundingClientRect();
  AndroidProbe.exclude(
    Math.floor(handle.top * devicePixelRatio),
    Math.ceil(handle.bottom * devicePixelRatio),
  );
}

function showReader(enabled) {
  element("home").hidden = enabled;
  element("reading").hidden = !enabled;
  AndroidProbe.showReader(enabled);
  updateExclusion();
}

window.addEventListener("resize", updateExclusion);
element("reader").onclick = () => showReader(true);
element("back").onclick = () => showReader(false);
element("fullscreen").onclick = () => AndroidProbe.fullscreen();
element("exclusion").onchange = updateExclusion;
element("pick").onclick = () => AndroidProbe.select();
element("check").onclick = () => AndroidProbe.verifyFiles();

const handle = element("handle");
let startX;
handle.onpointerdown = (event) => {
  startX = event.clientX;
  handle.setPointerCapture(event.pointerId);
};
handle.onpointerup = (event) => log(`edge pointerup delta=${Math.round(event.clientX - startX)}dp`);
handle.onpointercancel = () => log("edge pointercancel");

element("webSpeech").onclick = () => {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    log("web tts unavailable");
    return;
  }
  const speech = new SpeechSynthesisUtterance(label("sentence"));
  speech.lang = language;
  log(`web tts voices=${speechSynthesis.getVoices().length}`);
  speech.onstart = () => log("web tts start");
  speech.onboundary = (event) =>
    log(`web tts ${event.name} index=${event.charIndex} length=${event.charLength} at=${event.elapsedTime}s`);
  speech.onend = () => log("web tts end");
  speech.onerror = (event) => log(`web tts error=${event.error}`);
  speechSynthesis.speak(speech);
};
element("androidSpeech").onclick = () => AndroidProbe.speak(label("sentence"), language);

let worker;

async function runOcr(withService) {
  const buttons = [element("ocr"), element("ocrService")];
  buttons.forEach((button) => (button.disabled = true));
  const mode = withService ? "service" : "baseline";
  const origin = window.location.origin;
  try {
    worker ??= await Tesseract.createWorker("por+eng", Tesseract.OEM.LSTM_ONLY, {
      workerPath: `${origin}/ocr/worker.min.js`,
      corePath: `${origin}/ocr/tesseract-core-simd-lstm.wasm.js`,
      langPath: `${origin}/ocr`,
      gzip: false,
      cacheMethod: "none",
      workerBlobURL: false,
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1500;
    const context = canvas.getContext("2d");
    const paper = getComputedStyle(document.body).getPropertyValue("--bg").trim();
    const ink = getComputedStyle(document.body).getPropertyValue("--ink").trim();
    context.fillStyle = paper;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = ink;
    context.font = "36px serif";
    for (let line = 0; line < 24; line++) context.fillText(label("ocrText"), 30, 55 + line * 57);
    if (withService) AndroidProbe.service(true);
    log(`ocr ${mode} start`);
    for (let page = 1; page <= 12; page++) {
      const started = performance.now();
      const { data } = await worker.recognize(canvas);
      if (!data.text.includes(label("ocrText"))) throw new Error("OCR sentence missing");
      log(`ocr ${mode} page=${page} visibility=${document.visibilityState} ms=${Math.round(performance.now() - started)}`);
    }
    log(`ocr ${mode} end`);
  } catch (error) {
    log(`ocr ${mode} error=${error.message}`);
  } finally {
    if (withService) AndroidProbe.service(false);
    buttons.forEach((button) => (button.disabled = false));
  }
}

element("ocr").onclick = () => runOcr(false);
element("ocrService").onclick = () => runOcr(true);
