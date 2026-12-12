import type { Book } from "@pagepace/schema";
import {
  type BookReading,
  DEFAULT_PASSAGE_KEY,
  DEFAULT_SPEED_KEY,
  defaultSettings,
  parseBookReading,
} from "../reading/book-reading";
import { openDynamicReader } from "../reading/dynamic-view";
import { buildReadingPlan } from "../reading/passages";
import { openPreparation } from "../reading/preparation-view";
import { button, node, type Text } from "../ui";
import { saveExtractedBook } from "./extract";
import { extractPrivatePdf, PdfExtractionError } from "./extract-android";
import type { ExtractionFailure } from "./extraction-protocol";
import { openOriginal, saveViewerAnnotations } from "./pdf-viewer-android";
import type { BookRecord, LibraryStorage } from "./storage";

const failureText = {
  scanned: "import.noText",
  password: "card.password",
  failed: "card.corrupt",
  reopen: "import.openBookFailed",
  save: "import.saveBookFailed",
} as const;

type BookFailure = ExtractionFailure | "reopen" | "save";

export function mountBooks(library: LibraryStorage, text: Text, changed: () => void) {
  let queue: Promise<void> = Promise.resolve();
  void saveViewerAnnotations(library);

  function add(initial: BookRecord, extractNow = false) {
    let record = initial;
    let busy = false;
    let work: Promise<void> | undefined;
    let loaded = false;
    let failed = false;
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const status = node("p", undefined, "book-progress-label");
    const progress = node("progress", undefined, "book-progress");
    const content = document.createElement("div");
    const retry = document.createElement("button");
    summary.textContent = record.title;
    status.setAttribute("role", "status");
    progress.setAttribute("aria-label", text("import.extracting"));
    progress.hidden = true;
    retry.textContent = text("common.retry");
    retry.hidden = true;
    const cardBody = node("div", undefined, "book-body");
    // The original PDF opens even before or without extracted text (M3-T01, LACUNAS 2026-12-12).
    const standard = button(
      text("open.standard"),
      () => {
        standard.disabled = true;
        void openOriginal(record, text, library)
          .catch(() => {
            status.textContent = text("card.corrupt");
          })
          .finally(() => {
            standard.disabled = false;
          });
      },
      "book-standard",
    );
    content.append(standard);
    details.append(summary, content);
    cardBody.append(details, retry);

    // The first opening asks "Como você quer ler?"; later ones resume the dynamic
    // reader at the saved position (TELAS-biblioteca §5, A-029).
    async function openReading(book: Book) {
      const defaults = defaultSettings(
        localStorage.getItem(DEFAULT_SPEED_KEY),
        localStorage.getItem(DEFAULT_PASSAGE_KEY),
      );
      let stored: string | null = null;
      try {
        stored = await library.readReading(record.id);
      } catch {
        stored = null;
      }
      const save = (reading: BookReading, percent: number) => {
        void library
          .saveReading(record.id, JSON.stringify(reading), percent)
          .catch(() => undefined);
      };
      const open = (reading: BookReading) =>
        openDynamicReader(book, record.title, text, {
          reading,
          pageCount: record.pageCount,
          save,
          closed: changed,
        });
      const reading = parseBookReading(stored, defaults);
      if (reading) {
        open(reading);
        return;
      }
      openPreparation(text, {
        title: record.title,
        plan: buildReadingPlan(book),
        pageCount: record.pageCount,
        defaults,
        start(reading) {
          save(reading, 0);
          open(reading);
        },
      });
    }

    function showChapters(book: Book) {
      const { toc } = book;
      // The library has no reading entry on the card yet: the expanded entry keeps
      // the provisional "Leitura dinâmica" button (LACUNAS 2026-12-11).
      content.append(
        button(text("open.dynamic"), () => void openReading(book), "primary book-dynamic"),
      );
      const heading = document.createElement("h2");
      heading.textContent = text("pdf.menu.toc");
      content.append(heading);
      if (toc.length === 0) {
        const empty = document.createElement("p");
        empty.textContent = text("import.noChapters");
        content.append(empty);
      } else {
        const chapters = document.createElement("ul");
        for (const { title } of toc) {
          const chapter = document.createElement("li");
          chapter.textContent = title;
          chapters.append(chapter);
        }
        content.append(chapters);
      }
      loaded = true;
    }

    async function load() {
      if (busy || loaded) return;
      if (record.pageCount === 0) {
        busy = true;
        const job = queue.then(processPdf);
        queue = job.catch(() => undefined);
        status.textContent = text("import.pending");
        retry.hidden = true;
        await job;
        return;
      }
      busy = true;
      retry.hidden = true;
      try {
        const cached = await library.read(record.id);
        if (!cached?.book) {
          showFailure("reopen");
          return;
        }
        status.textContent = "";
        showChapters(cached.book);
      } catch {
        showFailure("reopen");
      } finally {
        busy = false;
      }
    }

    function showFailure(reason: BookFailure) {
      failed = true;
      status.textContent = text(failureText[reason]);
      retry.hidden = reason === "scanned" || reason === "password";
    }

    async function processPdf() {
      status.textContent = text("import.extracting");
      let failure: BookFailure = "failed";
      try {
        const { book, extractionMs } = await extractPrivatePdf(record, (update) => {
          if (update.type === "organizing") {
            status.textContent = text("import.organizing");
            progress.removeAttribute("value");
          } else {
            progress.max = update.total;
            progress.value = update.page;
            progress.hidden = false;
            status.textContent = text("card.processing")
              .replace("{x}", String(update.page))
              .replace("{y}", String(update.total));
          }
        });
        status.textContent = text("import.savingBook");
        progress.removeAttribute("value");
        failure = "save";
        record = await saveExtractedBook(library, record, book);
        performance.clearMeasures("pagepace-extraction");
        performance.measure("pagepace-extraction", {
          start: 0,
          duration: extractionMs,
          detail: { pages: book.source.pageCount },
        });
        status.textContent = "";
        showChapters(book);
      } catch (error) {
        showFailure(error instanceof PdfExtractionError ? error.reason : failure);
      } finally {
        busy = false;
        progress.hidden = true;
        changed();
      }
    }

    details.addEventListener("toggle", () => {
      if (details.open && !failed && !busy) work = load();
    });
    retry.addEventListener("click", () => {
      if (!busy) work = load();
    });
    if (extractNow) work = load();

    const title = node("span", record.title, "book-title");
    const metadata = node("span", undefined, "book-meta");
    const reading = node("span", undefined, "book-progress-label");
    const readingProgress = node("progress", undefined, "book-progress");
    readingProgress.max = 100;
    summary.replaceChildren(title, metadata, reading, readingProgress, status, progress);
    return {
      cardBody,
      details,
      settled: () => work ?? Promise.resolve(),
      update(name: string, meta: string, readingLabel: string, percent: number) {
        title.textContent = name;
        metadata.textContent = meta;
        readingProgress.hidden = busy || failed || record.pageCount === 0;
        readingProgress.value = percent;
        readingProgress.setAttribute("aria-label", readingLabel);
        reading.textContent = readingProgress.hidden ? "" : readingLabel;
      },
    };
  }

  return add;
}
