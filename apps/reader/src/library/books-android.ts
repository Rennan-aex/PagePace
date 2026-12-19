import type { Book } from "@pagepace/schema";
import { button, node, type Text, vectorIcon } from "../ui";
import { libraryDocumentIcon } from "./artwork";
import { isDesktop } from "./desktop";
import { saveExtractedBook } from "./extract";
import { extractPrivatePdf, PdfExtractionError } from "./extract-android";
import type { ExtractionFailure, ExtractionUpdate } from "./extraction-protocol";
import {
  BookRemovedError,
  documentVisibility,
  eitherSignal,
  runPausingWhileHidden,
  runWhileVisible,
} from "./foreground-work";
import {
  buildOcrPrivateBook,
  cancelOcr,
  OcrFailedError,
  OcrStoppedError,
  ocrStatus,
  startOcr,
  waitForOcr,
  watchOcr,
} from "./ocr-android";
import { type OcrStatus, ocrFinished } from "./ocr-book";
import { nextOcrProgress, type OcrProgress, ocrMenuAction } from "./ocr-state";
import type { ReadingFlow } from "./reading-flow";
import type { BookRecord, LibraryStorage } from "./storage";

const failureText = {
  scanned: "import.noText",
  password: "card.password",
  failed: "card.corrupt",
  ocr: "card.corrupt",
  reopen: "import.openBookFailed",
  save: "import.saveBookFailed",
} as const;

type BookFailure = ExtractionFailure | "ocr" | "reopen" | "save";

// M5D-T03 (frame 63): a PDF that cannot be opened has an empty dashed cover with a lock or a
// warning sign in place of the page.
const ghostGlyph: Partial<Record<BookFailure, string>> = {
  password: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
  failed: "M12 3l10 18H2zM12 10v5M12 18v.5",
};

export function mountBooks(
  library: LibraryStorage,
  text: Text,
  changed: () => void,
  flow: ReadingFlow,
  askRemove: (id: string) => void,
) {
  let queue: Promise<void> = Promise.resolve();

  function add(
    initial: BookRecord,
    cover: HTMLElement,
    extractNow = false,
    after?: Promise<unknown>,
  ) {
    let record = initial;
    let busy = false;
    let work: Promise<void> | undefined;
    let loaded = false;
    let failed = false;
    // M4-T03: where the book's OCR stands, the wait to abort on Parar, and Continuar's flag.
    let ocr: OcrProgress | null = null;
    let stopRequest: AbortController | null = null;
    let resumeNext = false;
    let stopWatching: (() => void) | null = null;
    // REV-X03: Excluir while the book is processed aborts the work instead of waiting for it.
    const removal = new AbortController();
    const title = node("span", record.title, "book-title");
    const metadata = node("span", undefined, "book-meta");
    const reading = node("span", undefined, "book-progress-label");
    const readingProgress = node("progress", undefined, "book-progress");
    readingProgress.max = 100;
    const status = node("p", undefined, "book-progress-label");
    const progress = node("progress", undefined, "book-progress");
    const retry = button(text("common.retry"), undefined, "book-action");
    status.setAttribute("role", "status");
    progress.setAttribute("aria-label", text("import.extracting"));
    progress.hidden = true;
    retry.hidden = true;
    const resume = button(text("ocr.resume"), () => resumeOcr(), "book-action");
    resume.hidden = true;
    const remove = button(text("common.remove"), () => askRemove(record.id), "book-action danger");
    remove.hidden = true;
    const cardBody = node("div", undefined, "book-body");
    // M5D-T03 (A-116): a tap opens the book in its last mode or asks "Como você quer ler?"
    // the first time (frame 8). The original PDF opens even before or without the text.
    const entry = node("div", undefined, "book-entry");
    entry.setAttribute("role", "button");
    entry.tabIndex = 0;
    let opening = false;
    // Frame n13: a standard reading that did not open leaves its notice on the card.
    const openIssue = node("p", undefined, "book-progress-label book-warning");
    function openBook() {
      if (opening) return;
      openIssue.textContent = "";
      if (record.pageCount === 0 && !busy && !failed) work = load();
      opening = true;
      // A book still being processed (extraction or OCR) asks the mode like any other.
      void flow
        .openBook(record, record.pageCount === 0 && !failed, () =>
          progress.hidden || !progress.max || !progress.hasAttribute("value")
            ? null
            : progress.value / progress.max,
        )
        .catch((error: unknown) => {
          // The reason goes to the log and, for testers' reports, after the notice (REV-X04).
          console.error("Could not open the book", error);
          const reason = error instanceof Error ? error.message : String(error);
          openIssue.textContent = reason
            ? `${text("card.standardFailed")} (${reason})`
            : text("card.standardFailed");
        })
        .finally(() => {
          opening = false;
        });
    }
    entry.addEventListener("click", openBook);
    entry.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openBook();
    });
    cardBody.append(entry, openIssue, retry, resume, remove);

    async function load() {
      if (busy || loaded) return;
      if (record.pageCount > 0) {
        loaded = true;
        return;
      }
      busy = true;
      const job = queue.then(processPdf);
      queue = job.catch(() => undefined);
      status.textContent = text("import.pending");
      retry.hidden = true;
      status.classList.remove("book-warning");
      setCover(null);
      await job;
    }

    function setCover(reason: BookFailure | null) {
      const glyph = reason ? ghostGlyph[reason] : undefined;
      // The notice takes the place of "Autor · N págs", right under the title.
      status.classList.toggle("book-failure", Boolean(glyph));
      if (cover.classList.contains("ghost") === Boolean(glyph)) return;
      cover.classList.toggle("ghost", Boolean(glyph));
      const graphic = glyph ? vectorIcon(glyph) : libraryDocumentIcon();
      if (glyph) graphic.classList.add("ghost-glyph");
      cover.querySelector("svg")?.replaceWith(graphic);
    }

    function showFailure(reason: BookFailure) {
      failed = true;
      status.textContent = text(failureText[reason]);
      // A damaged PDF can only leave the library (frame 63); a failed step can be tried again.
      retry.hidden = reason === "scanned" || reason === "password" || reason === "failed";
      remove.hidden = reason !== "failed";
      // Frame n13: a failure that can be tried again reads as a warning.
      status.classList.toggle("book-warning", !retry.hidden);
      setCover(reason);
    }

    /** Frame 62: while the OCR runs, "Documento digitalizado · N págs" under the title. */
    function showScanned() {
      if (record.pageCount > 0 || !ocr || ocr.total <= 0) return;
      metadata.textContent = text("card.scanned").replace(
        "{n}",
        new Intl.NumberFormat(document.documentElement.lang).format(ocr.total),
      );
    }

    function showOcrProgress(ready: number, total: number) {
      ocr = { phase: "running", ready, total };
      status.classList.remove("book-warning");
      showScanned();
      if (total <= 0) {
        status.textContent = text("import.extracting");
        return;
      }
      progress.max = total;
      progress.value = ready;
      progress.hidden = false;
      status.textContent = text("card.processing")
        .replace("{x}", String(ready))
        .replace("{y}", String(total));
    }

    /**
     * A PDF without text goes to the native batch OCR on its own (A-020, A-098). Each page is
     * saved as it ends, so closing the app keeps them and the next opening resumes the queue;
     * once every page is saved, the Book is built from them like any other.
     */
    async function recognize(known: OcrStatus | null) {
      let current = known;
      if (!current || !ocrFinished(current)) {
        // A book the user stopped waits for Continuar, even when the library opens (M4-T03).
        if (current?.cancelled && !resumeNext) {
          throw new OcrStoppedError("cancelled", current.ready, current.total);
        }
        const resuming = resumeNext;
        resumeNext = false;
        current = await startOcr(
          record,
          { progress: text("card.processing"), channel: text("pdf.ocr.title") },
          resuming,
        );
        showOcrProgress(current.ready, current.total);
        stopRequest = new AbortController();
        if (removal.signal.aborted) stopRequest.abort(removal.signal.reason);
        try {
          // Reads the status again once listening, so an end that came meanwhile is not lost.
          current = await waitForOcr(record.id, showOcrProgress, stopRequest.signal);
        } finally {
          stopRequest = null;
        }
      }
      const finished = current;
      ocr = { phase: "finished", ready: finished.total, total: finished.total };
      status.textContent = text("import.organizing");
      progress.removeAttribute("value");
      return runWhileVisible(
        documentVisibility(),
        (signal) => buildOcrPrivateBook(record, finished, eitherSignal(signal, removal.signal)),
        () => {
          status.textContent = text("import.pending");
          progress.hidden = true;
        },
      );
    }

    /** "Processamento parado · página x de y" with Continuar, counting the saved pages. */
    function showStopped(stopped: OcrProgress) {
      ocr = stopped;
      showScanned();
      if (stopped.total > 0) {
        progress.max = stopped.total;
        progress.value = stopped.ready;
        progress.hidden = false;
      }
      status.textContent = text("card.ocrStopped")
        .replace("{x}", String(stopped.ready))
        .replace("{y}", String(Math.max(stopped.total, stopped.ready)));
      resume.hidden = false;
      // Keeps the count right (the page in hand is dropped) and follows a Continuar given in
      // the reader, which starts the service from its own process.
      stopWatching ??= watchOcr(record.id, (event) => {
        if (!ocr || busy) return;
        const next = nextOcrProgress(ocr, event);
        if (event.type === "progress") {
          void ocrStatus(record.id)
            .then((known) => {
              if (!known.cancelled && known.active && !busy) continueOcr(false);
            })
            .catch(() => undefined);
        }
        if (next.phase === "stopped" || next.phase === "paused") showStopped(next);
      });
    }

    function continueOcr(resuming: boolean) {
      if (busy) return;
      stopWatching?.();
      stopWatching = null;
      resume.hidden = true;
      failed = false;
      resumeNext = resuming;
      work = load();
    }

    /** Continuar on the card or in the book menu: lifts the stop and resumes from the saved pages. */
    function resumeOcr() {
      continueOcr(true);
    }

    /** Parar in the book menu: the service drops the page in hand and keeps the saved ones. */
    async function stopOcr() {
      const request = stopRequest;
      if (!request) return;
      const known = await cancelOcr(record.id);
      request.abort(new OcrStoppedError("cancelled", known.ready, known.total));
    }

    async function extract() {
      // Never alongside the PDF viewer or in the background (M3-T06, A-093): while hidden it
      // holds between two pages and goes on from there when the library is back (A-117).
      let last: ExtractionUpdate | null = null;
      const show = (update: ExtractionUpdate | null) => {
        if (!update) {
          status.textContent = text("import.extracting");
        } else if (update.type === "organizing") {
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
      };
      return runPausingWhileHidden(
        documentVisibility(),
        (onPause) => {
          show(null);
          return extractPrivatePdf(
            record,
            (update) => {
              last = update;
              show(update);
            },
            removal.signal,
            onPause,
          );
        },
        // Once pages were read, the card keeps their count while the extraction holds.
        () => {
          if (last) return;
          status.textContent = text("import.pending");
          progress.hidden = true;
        },
        () => show(last),
      );
    }

    async function processPdf() {
      if (removal.signal.aborted) return;
      status.textContent = text("import.extracting");
      let failure: BookFailure = "failed";
      try {
        const known = await ocrStatus(record.id).catch(() => null);
        let book: Book;
        let extractionMs: number | null = null;
        if (known?.started) {
          book = await recognize(known);
        } else {
          try {
            ({ book, extractionMs } = await extract());
          } catch (error) {
            if (!(error instanceof PdfExtractionError && error.reason === "scanned")) throw error;
            // OCR on Windows has a validation of its own (M5): the card says there is no text.
            if (isDesktop()) throw error;
            book = await recognize(null);
          }
        }
        if (removal.signal.aborted) return;
        status.textContent = text("import.savingBook");
        progress.removeAttribute("value");
        failure = "save";
        record = await saveExtractedBook(library, record, book);
        if (extractionMs !== null) {
          performance.clearMeasures("pagepace-extraction");
          performance.measure("pagepace-extraction", {
            start: 0,
            duration: extractionMs,
            detail: { pages: book.source.pageCount },
          });
        }
        status.textContent = "";
        loaded = true;
      } catch (error) {
        // The book is leaving the library: nothing to show on a card that goes away.
        if (removal.signal.aborted) return;
        if (error instanceof OcrStoppedError) {
          showStopped({
            phase: error.reason === "cancelled" ? "stopped" : "paused",
            ready: error.ready,
            total: error.total,
          });
          return;
        }
        showFailure(
          error instanceof PdfExtractionError
            ? error.reason
            : error instanceof OcrFailedError
              ? "ocr"
              : failure,
        );
      } finally {
        busy = false;
        progress.hidden = resume.hidden;
        changed();
      }
    }

    retry.addEventListener("click", () => {
      if (!busy) work = load();
    });
    if (extractNow && after) {
      // REV-X02: the quick title reads the first pages alone, then the extraction starts.
      busy = true;
      work = after.then(() => {
        busy = false;
        return load();
      });
    } else if (extractNow) work = load();
    else if (record.pageCount === 0) {
      // An OCR that began before the app closed goes on by itself (A-020, M4-T02).
      void ocrStatus(record.id)
        .then((known) => {
          if (known.started && !busy && !loaded && !failed) work = load();
        })
        .catch(() => undefined);
    }

    entry.replaceChildren(title, metadata, reading, readingProgress, status, progress);
    return {
      cardBody,
      /** Abrir on the repeated-book notice: the same as a tap on the card. */
      open: openBook,
      settled: () => work ?? Promise.resolve(),
      /**
       * REV-X03: Excluir. Stops the extraction or the OCR of this book at once (the library
       * then discards the OCR pages with the book) and resolves when the card's work ends.
       */
      cancel(): Promise<void> {
        stopWatching?.();
        stopWatching = null;
        const reason = new BookRemovedError();
        if (!removal.signal.aborted) removal.abort(reason);
        stopRequest?.abort(reason);
        return (work ?? Promise.resolve()).catch(() => undefined);
      },
      /** The book menu's OCR line (M4-T03): Parar while pages are recognised, Continuar after. */
      ocrAction(): { label: string; run: () => void } | null {
        const action = ocrMenuAction(ocr);
        if (action === "stop" && stopRequest) {
          return { label: text("menu.ocrStop"), run: () => void stopOcr().catch(() => undefined) };
        }
        if (action === "resume" && !busy) return { label: text("menu.ocrResume"), run: resumeOcr };
        return null;
      },
      update(name: string, meta: string, readingLabel: string, percent: number) {
        title.textContent = name;
        metadata.textContent = meta;
        showScanned();
        readingProgress.hidden = busy || failed || record.pageCount === 0;
        readingProgress.value = percent;
        readingProgress.setAttribute("aria-label", readingLabel);
        reading.textContent = readingProgress.hidden ? "" : readingLabel;
      },
    };
  }

  return add;
}
