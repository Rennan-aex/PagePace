// M5-T03 (A-110): what the opening probe of the Windows shell checks in the two readers
// (`smoke.mjs`, `--probe-reader`). It opens the PDF as soon as the copy is in the library,
// while the text is still being extracted, measures the first page, the scroll and the
// memory, then drives the selection, the note under the pointer, the shortcuts and the
// dynamic reader with its context below, as the checklist asks a person to do.
import { defaultSettings } from "../reading/book-reading";
import type { CatalogBook, LibraryStorage } from "./storage";

const RECORD_WAIT_MS = 30_000;
const BOOK_WAIT_MS = 150_000;
const NOTE_TEXT = "Nota do teste";
const text = (key: string) => key;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Set in the probe's own profile to look at each step (screenshots): milliseconds. */
const hold = () => sleep(Number(localStorage.getItem("pagepace.probeHoldMs") ?? 0));
const frames = async (count = 2) => {
  for (let index = 0; index < count; index += 1)
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
};

function heapMb(): number | null {
  const memory = (performance as { memory?: { usedJSHeapSize: number } }).memory;
  return memory ? Math.round((memory.usedJSHeapSize / 1048576) * 10) / 10 : null;
}

function key(name: string, extra: KeyboardEventInit = {}) {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: name, cancelable: true, ...extra }));
  window.dispatchEvent(new KeyboardEvent("keyup", { key: name, cancelable: true, ...extra }));
}

async function waitFor<T>(read: () => Promise<T | undefined>, ms: number): Promise<T | undefined> {
  const started = performance.now();
  while (performance.now() - started < ms) {
    const value = await read();
    if (value !== undefined) return value;
    await sleep(200);
  }
  return undefined;
}

function percentile(values: number[], share: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0);
}

/** The element once it shows up (selectionchange reaches the page a little later). */
async function until<T extends Element>(selector: string, ms = 3000): Promise<T | null> {
  const started = performance.now();
  while (performance.now() - started < ms) {
    const found = document.querySelector<T>(selector);
    if (found) return found;
    await sleep(25);
  }
  return null;
}

async function selectSpan(index: number): Promise<boolean> {
  const spans = [
    ...document.querySelectorAll<HTMLElement>(".pdfv-page-box[data-page='0'] .textLayer span"),
  ].filter((span) => (span.textContent ?? "").trim().length > 3);
  const span = spans[index];
  if (!span) return false;
  const range = document.createRange();
  range.selectNodeContents(span);
  const selection = document.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  await frames();
  await sleep(50);
  return true;
}

async function standardReader(library: LibraryStorage, record: CatalogBook) {
  const { nextViewer } = await import("./pdf-viewer-desktop");
  const { openOriginal } = await import("./pdf-viewer-android");
  const longTasks: number[] = [];
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) longTasks.push(entry.duration);
  });
  try {
    observer.observe({ type: "longtask", buffered: false });
  } catch {
    // Long tasks are reported only where the engine supports them.
  }
  const heapBefore = heapMb();
  const shown = nextViewer();
  void openOriginal(record, text, library);
  const viewer = await Promise.race([shown, sleep(30_000).then(() => undefined)]);
  if (!viewer) return { error: "first page not shown" };
  const heapFirstPage = heapMb();

  // Scroll: every page in turn, waiting until the pages near the screen are drawn.
  const times: number[] = [];
  let maxCanvases = 0;
  const scrollStarted = performance.now();
  for (let page = 0; page < viewer.pageCount; page += 1) {
    const started = performance.now();
    viewer.scrollTo(page);
    await viewer.idle();
    times.push(performance.now() - started);
    maxCanvases = Math.max(maxCanvases, document.querySelectorAll(".pdfv-canvas").length);
  }
  const scroll = {
    pages: viewer.pageCount,
    totalMs: Math.round(performance.now() - scrollStarted),
    p50Ms: percentile(times, 0.5),
    p95Ms: percentile(times, 0.95),
    maxMs: percentile(times, 1),
    maxCanvases,
    longTasks: longTasks.length,
    longestTaskMs: Math.round(Math.max(0, ...longTasks)),
  };
  observer.disconnect();
  const heapAfterScroll = heapMb();

  // Selection bar, highlight and note (TELAS-leitor-pdf §2).
  viewer.scrollTo(0);
  await viewer.idle();
  const scroller = document.querySelector<HTMLElement>(".pdfv-scroll");
  const textSpans = document.querySelectorAll(
    ".pdfv-page-box[data-page='0'] .textLayer span",
  ).length;
  await selectSpan(0);
  await until(".pdfv-bar:not([hidden]) .pdfv-action");
  const actions = document.querySelectorAll<HTMLButtonElement>(".pdfv-bar .pdfv-action");
  const selectionBar = actions.length === 3;
  actions[0]?.click();
  const picker = document.querySelector(".pdfv-bar.pdfv-picker") !== null;
  await hold();
  document.querySelector<HTMLButtonElement>(".pdfv-bar .primary")?.click();
  await sleep(400);
  await until(".pdfv-bar[hidden]");
  await selectSpan(1);
  await until(".pdfv-bar:not([hidden]):not(.pdfv-picker) .pdfv-action");
  document.querySelectorAll<HTMLButtonElement>(".pdfv-bar .pdfv-action")[1]?.click();
  const field = await until<HTMLTextAreaElement>(".pdfv-note-dialog textarea");
  if (field) {
    field.value = NOTE_TEXT;
    field.dispatchEvent(new Event("input"));
  }
  document.querySelector<HTMLButtonElement>(".pdfv-note-dialog .primary")?.click();
  await sleep(400);
  const saved = await library.listAnnotations(record.id);
  const note = saved.find((annotation) => annotation.note === NOTE_TEXT);

  // The note shows under the pointer (M5-T03).
  const noted = document.querySelector<HTMLElement>(".pdfv-noted .pdfv-mark-rect");
  let hoverNote = false;
  if (noted) {
    const box = noted.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    (document.elementFromPoint(x, y) ?? noted).dispatchEvent(
      new PointerEvent("pointermove", { bubbles: true, clientX: x, clientY: y }),
    );
    const balloon = document.querySelector<HTMLElement>(".pdfv-balloon");
    hoverNote = balloon?.hidden === false && (balloon.textContent ?? "").includes(NOTE_TEXT);
    await hold();
  }

  // Shortcuts: PageDown scrolls, Ctrl and + zooms, Esc leaves (balloon first).
  const beforeScroll = scroller?.scrollTop ?? 0;
  key("PageDown");
  await frames();
  const pageDown = (scroller?.scrollTop ?? 0) > beforeScroll;
  const firstBox = document.querySelector<HTMLElement>(".pdfv-page-box");
  const widthBefore = firstBox?.offsetWidth ?? 0;
  key("=", { ctrlKey: true });
  await frames();
  const zoomIn = (firstBox?.offsetWidth ?? 0) > widthBefore;
  key("0", { ctrlKey: true });
  for (let press = 0; press < 3 && document.querySelector(".pdfv"); press += 1) {
    key("Escape");
    await frames();
  }
  const escapeCloses = document.querySelector(".pdfv") === null;
  await sleep(300);
  const position = await library.readPdfPosition(record.id).catch(() => null);

  // "Ir para o trecho": the PDF opens on the note, which flashes once (A-019).
  let goToNote = false;
  if (note) {
    const again = nextViewer();
    void openOriginal(record, text, library, { focusId: note.id });
    const reopened = await Promise.race([again, sleep(20_000).then(() => undefined)]);
    goToNote = reopened !== undefined && document.querySelector(".pdfv-flash") !== null;
    await hold();
    reopened?.close();
  }
  return {
    firstPageMs: viewer.firstPageMs,
    textSpans,
    heapMb: { before: heapBefore, firstPage: heapFirstPage, afterScroll: heapAfterScroll },
    scroll,
    selectionBar,
    picker,
    highlightSaved: saved.some((annotation) => annotation.note === undefined),
    noteSaved: note !== undefined,
    hoverNote,
    pageDown,
    zoomIn,
    escapeCloses,
    positionSaved: position !== null,
    goToNote,
  };
}

async function dynamicReader(library: LibraryStorage, record: CatalogBook) {
  const stored = await waitFor(
    async () => (await library.read(record.id))?.book ?? undefined,
    BOOK_WAIT_MS,
  );
  if (!stored) return { error: "book not extracted" };
  const { openDynamicReader } = await import("../reading/dynamic-view");
  const reader = openDynamicReader(stored, record.title, text, {
    reading: {
      mode: "dynamic",
      settings: defaultSettings(null, null),
      skippedPages: [],
      wordId: null,
    },
    pageCount: stored.source.pageCount,
  });
  await frames();
  const panel = document.querySelector<HTMLElement>(".dyn-below-panel");
  const belowShown =
    (panel?.offsetHeight ?? 0) > 0 && (panel?.querySelectorAll("[data-word]").length ?? 0) > 0;
  await hold();
  key("ArrowRight");
  const oneWord = reader.playback.snapshot.position === 1;
  key("ArrowRight", { shiftKey: true });
  const fiveWords = reader.playback.snapshot.position === 6;
  key(" ");
  const playing = reader.playback.active;
  await sleep(2500);
  const read = reader.playback.snapshot.position;
  const currentTone = panel?.querySelector(`[data-word="${read}"]`)?.getAttribute("data-tone");
  key(" ");
  const paused = !reader.playback.active;
  const target = panel?.querySelectorAll<HTMLElement>("[data-word]")[20];
  target?.click();
  const clickedWord =
    target !== undefined && reader.playback.snapshot.position === Number(target.dataset.word);
  key("Escape");
  await frames();
  const escapeCloses = document.querySelector(".dyn-reader") === null;
  if (!escapeCloses) reader.close();
  return {
    belowShown,
    oneWord,
    fiveWords,
    playing,
    movedWhileReading: read > 6,
    currentInBelow: currentTone === "current",
    paused,
    clickedWord,
    escapeCloses,
  };
}

export async function runReaderProbe(library: LibraryStorage) {
  const record = await waitFor(async () => (await library.list())[0], RECORD_WAIT_MS);
  if (!record) return { error: "no book" };
  const extractingAtOpen = record.pageCount === 0;
  const standard = await standardReader(library, record).catch((error) => ({
    error: String(error),
  }));
  const dynamic = await dynamicReader(library, record).catch((error) => ({ error: String(error) }));
  return { extractingAtOpen, standard, dynamic };
}
