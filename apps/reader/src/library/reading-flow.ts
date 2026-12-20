// M3-T04: how a book moves between the standard reading (Kotlin PDF viewer), the dynamic
// reader, a selected passage and the Highlights screen, keeping one reading point (A-029).
import type { Annotation, Book } from "@pagepace/schema";
import { openHighlights } from "../notes/highlights-view";
import {
  type BookReading,
  changeBookReading,
  DEFAULT_PASSAGE_KEY,
  DEFAULT_SPEED_KEY,
  defaultSettings,
  lastReadingMode,
  newBookReading,
  parseBookReading,
  type ReadingMode,
} from "../reading/book-reading";
import { openDynamicReader } from "../reading/dynamic-view";
import { buildReadingPlan, type PassageKind, segmentLang } from "../reading/passages";
import { openPreparation } from "../reading/preparation-view";
import {
  locateSelection,
  PASSAGE_COUNTDOWN_KEY,
  pageProgress,
  passageCountdownFrom,
  readingAtPage,
  selectionPlan,
} from "../reading/selection";
import type { Text } from "../ui";
import { correctedBook, emptyOverlay, remapWordId } from "./corrections";
import { openCorrections as openCorrectionsView } from "./corrections-view";
import {
  blockPassage,
  onSelectionAction,
  onViewerAction,
  onViewerPosition,
  openOriginal,
  type PdfSelectionAction,
  saveViewerAnnotations,
  syncViewerChanges,
  type ViewerOpening,
} from "./pdf-viewer-android";
import type { BookRecord, CatalogBook, LibraryStorage } from "./storage";

export type ReadingFlow = ReturnType<typeof createReadingFlow>;

/** Where the dynamic reading of a book starts. */
type DynamicStart = { page: number } | { word: number } | undefined;

export function createReadingFlow(library: LibraryStorage, text: Text, changed: () => void) {
  const listeners = new Set<() => void>();
  function notify() {
    changed();
    for (const listener of listeners) listener();
  }

  function defaults() {
    return defaultSettings(
      localStorage.getItem(DEFAULT_SPEED_KEY),
      localStorage.getItem(DEFAULT_PASSAGE_KEY),
    );
  }

  async function storedReading(id: string): Promise<BookReading | null> {
    const stored = await library.readReading(id).catch(() => null);
    return parseBookReading(stored, defaults());
  }

  async function record(id: string): Promise<CatalogBook | undefined> {
    const books = await library.list().catch(() => []);
    return books.find((book) => book.id === id);
  }

  /** The Book of the dynamic reading: the extraction with the user's corrections (A-032). */
  async function bookOf(id: string): Promise<Book | null> {
    const saved = await library.read(id).catch(() => null);
    if (!saved?.book) return null;
    const overlay = await library.readOverlay(id).catch(() => null);
    try {
      return correctedBook(saved.book, overlay);
    } catch {
      return saved.book;
    }
  }

  /**
   * Changes the saved reading of a book (mode, speed or passage) without moving its
   * progress: the library opens it in its last mode (A-116).
   */
  async function changeReading(
    id: string,
    change: { mode?: ReadingMode; speedWpm?: number; passageKind?: PassageKind },
  ) {
    const [reading, target] = await Promise.all([storedReading(id), record(id)]);
    if (!target) return;
    if (reading && change.mode === reading.mode && Object.keys(change).length === 1) return;
    const next = changeBookReading(reading, defaults(), change);
    await library.saveReading(id, JSON.stringify(next), target.progress);
  }

  /** The standard reading, at the saved position, at a page or at an annotation. */
  function openStandard(target: BookRecord, opening: Omit<ViewerOpening, "locale"> = {}) {
    void changeReading(target.id, { mode: "standard" }).catch(() => undefined);
    return openOriginal(target, text, library, {
      dynamicAvailable: target.pageCount > 0,
      ...opening,
    });
  }

  /**
   * The dynamic reading of a book. The first opening asks "Como você quer ler?"; later
   * ones resume at the saved word, or start at a page or word of a mode switch (A-029).
   */
  async function openDynamic(
    target: BookRecord,
    book: Book,
    start?: DynamicStart,
    standard?: () => void,
  ) {
    const reading = await storedReading(target.id);
    const save = (next: BookReading, percent: number, page: number | null) => {
      void library.saveReading(target.id, JSON.stringify(next), percent).catch(() => undefined);
      // The standard reading follows the page of the dynamic one (A-029).
      if (page === null) return;
      void library
        .readPdfPosition(target.id)
        .then((saved) =>
          saved?.page === page
            ? undefined
            : library.savePdfPosition(target.id, { page, offset: 0 }),
        )
        .catch(() => undefined);
    };
    const open = (state: BookReading, at: DynamicStart) => {
      if (state.mode !== "dynamic") void changeReading(target.id, { mode: "dynamic" });
      return openDynamicReader(book, target.title, text, {
        reading: { ...state, mode: "dynamic" },
        pageCount: target.pageCount,
        save,
        closed: notify,
        // PC (M5D-T07): "Voltar ao PDF" opens the PDF at the page of the current word.
        toPdf: (page) =>
          void openStandard(target, page === null ? {} : { start: { page, offset: 0 } }).catch(
            () => undefined,
          ),
        ...(at && "page" in at ? { startPage: at.page } : {}),
        ...(at && "word" in at ? { startWord: at.word } : {}),
      });
    };
    if (reading) {
      open(reading, start);
      return;
    }
    if (start) {
      // A mode switch keeps the point, so it skips the first-opening dialog.
      open(newBookReading("dynamic", defaults()), start);
      return;
    }
    prepare(target, book, open, standard);
  }

  /** "Como você quer ler?"; with `standard`, it starts on the two mode cards (frame 8). */
  function prepare(
    target: BookRecord,
    book: Book,
    open: (state: BookReading, at: DynamicStart) => unknown,
    standard?: () => void,
  ) {
    openPreparation(text, {
      title: target.title,
      plan: buildReadingPlan(book),
      pageCount: target.pageCount,
      defaults: defaults(),
      start(next) {
        void library.saveReading(target.id, JSON.stringify(next), 0).catch(() => undefined);
        open(next, undefined);
      },
      ...(standard ? { standard } : {}),
    });
  }

  /** Dinâmico on a selection: only the passage, then back to the PDF (A-028). */
  async function openSelection(selection: PdfSelectionAction, bookId: string) {
    const target = await record(bookId);
    if (!target) return;
    const [book, reading] = await Promise.all([bookOf(bookId), storedReading(bookId)]);
    const page = selection.page - 1;
    const lang = book ? segmentLang(book) : document.documentElement.lang === "en" ? "en" : "pt";
    const plan = selectionPlan(selection.text, lang, page, bookId);
    if (plan.words.length === 0) return;
    openDynamicReader(book, target.title, text, {
      reading: reading ?? { mode: "dynamic", settings: defaults(), skippedPages: [], wordId: null },
      pageCount: target.pageCount,
      selection: {
        plan,
        countdownSeconds: passageCountdownFrom(localStorage.getItem(PASSAGE_COUNTDOWN_KEY)),
        backToPdf: () => void openStandard(target).catch(() => undefined),
        ...(book
          ? {
              continueInBook() {
                const full = buildReadingPlan(book);
                const word = locateSelection(full, page, selection.text) + plan.words.length;
                void openDynamic(target, book, { word: Math.min(word, full.words.length - 1) });
              },
            }
          : {}),
      },
    });
  }

  /** M5D-T08: on the PC the Highlights of a book are the Notes screen, filtered by it. */
  let highlightsScreen: ((target: BookRecord) => void) | undefined;

  async function showHighlights(target: BookRecord) {
    if (highlightsScreen) {
      highlightsScreen(target);
      return;
    }
    await openHighlights(target, {
      library,
      text,
      goTo: (annotation) => void goTo(annotation),
      changed: notify,
      subscribe(listener) {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
    });
  }

  /** "Corrigir texto" (M3-T05): corrections saved at once; the reading keeps its word. */
  async function openCorrections(target: BookRecord) {
    await openCorrectionsView(target, {
      text,
      async load() {
        const [saved, overlay] = await Promise.all([
          library.read(target.id).catch(() => null),
          library.readOverlay(target.id).catch(() => null),
        ]);
        return { book: saved?.book ?? null, overlay: overlay ?? emptyOverlay(target.id) };
      },
      async save(next, before, after) {
        await library.saveOverlay(next);
        const reading = await storedReading(target.id);
        const wordId = reading ? remapWordId(before, after, reading.wordId) : null;
        if (reading && wordId !== reading.wordId) {
          const progress = (await record(target.id))?.progress ?? 0;
          await library.saveReading(target.id, JSON.stringify({ ...reading, wordId }), progress);
        }
        notify();
      },
      original(source) {
        const first = source.blocks[0];
        if (!first) return;
        const start = { page: first.origin.pageFrom, offset: 0 };
        const passage = source.blocks.flatMap((block) => blockPassage(block.origin));
        const edges = {
          ...(source.start ? { passageStart: source.start } : {}),
          ...(source.end ? { passageEnd: source.end } : {}),
        };
        void openStandard(target, { start, passage, ...edges }).catch(() => undefined);
      },
    });
  }

  /** "Ir para o trecho": the PDF centred on the annotation, which flashes once (A-019). */
  async function goTo(annotation: Annotation) {
    const target = await record(annotation.bookId);
    if (target) await openStandard(target, { focusId: annotation.id }).catch(() => undefined);
  }

  // The viewer runs in another process: its events reach the app through the plugin.
  void saveViewerAnnotations(library);
  void syncViewerChanges(library, notify);
  void onViewerPosition((bookId, position) => {
    void (async () => {
      const target = await record(bookId);
      if (!target) return;
      const progress = pageProgress(position.page, target.pageCount);
      await library.savePdfPosition(bookId, position, progress);
      // The dynamic reading follows the page of the standard one (A-029).
      const reading = await storedReading(bookId);
      const book = reading ? await bookOf(bookId) : null;
      if (reading && book) {
        const next = readingAtPage(reading, buildReadingPlan(book), position.page);
        if (next !== reading) await library.saveReading(bookId, JSON.stringify(next), progress);
      }
      notify();
    })().catch(() => undefined);
  });
  void onSelectionAction((selection) => {
    if (selection.action === "dynamic" && selection.bookId) {
      void openSelection(selection, selection.bookId);
    }
  });
  void onViewerAction((event) => {
    void (async () => {
      const target = await record(event.bookId);
      if (!target) return;
      if (event.action === "highlights") {
        await showHighlights(target);
        return;
      }
      const book = await bookOf(event.bookId);
      if (book) await openDynamic(target, book, { page: event.page });
    })().catch(() => undefined);
  });

  /** The dynamic reading from the library, on the corrected text. */
  async function readDynamic(target: BookRecord) {
    const book = await bookOf(target.id);
    if (book) await openDynamic(target, book);
  }

  /**
   * A tap on a book in the library (TELAS-biblioteca §5): its last mode, or "Como você
   * quer ler?" the first time. Without extracted text only the PDF can open; while the text
   * is still being processed, the first time still asks, with the dynamic card off.
   */
  async function openBook(
    target: BookRecord,
    processing = false,
    waitingProgress?: () => number | null,
  ) {
    if (target.pageCount === 0) {
      if (!processing) return openStandard(target);
      const reading = await storedReading(target.id);
      const position = reading ? null : await library.readPdfPosition(target.id).catch(() => null);
      if (lastReadingMode(reading, position !== null) !== null) return openStandard(target);
      openPreparation(text, {
        title: target.title,
        plan: {
          bookId: target.id,
          lang: "pt",
          words: [],
          sentences: [],
          paragraphs: [],
          pages: [],
        },
        pageCount: 0,
        defaults: defaults(),
        start: () => undefined,
        standard: () => void openStandard(target).catch(() => undefined),
        dynamicWaiting: true,
        ...(waitingProgress ? { waitingProgress } : {}),
      });
      return;
    }
    const reading = await storedReading(target.id);
    const position = reading ? null : await library.readPdfPosition(target.id).catch(() => null);
    const mode = lastReadingMode(reading, position !== null);
    if (mode === "standard") return openStandard(target);
    const book = await bookOf(target.id);
    if (!book) return openStandard(target);
    if (mode === "dynamic") return openDynamic(target, book);
    return openDynamic(
      target,
      book,
      undefined,
      () => void openStandard(target).catch(() => undefined),
    );
  }

  /** What the book menu shows (frame 7): mode, speed and passage of the book. */
  async function readingSummary(target: BookRecord) {
    const reading = await storedReading(target.id);
    const position = reading ? null : await library.readPdfPosition(target.id).catch(() => null);
    const settings = reading?.settings ?? defaults();
    return {
      mode: lastReadingMode(reading, position !== null) ?? "dynamic",
      speedWpm: settings.speedWpm,
      passageKind: settings.passageKind,
    };
  }

  return {
    openStandard,
    openDynamic,
    readDynamic,
    openBook,
    readingSummary,
    changeReading,
    showHighlights,
    /** Where the Highlights of a book open instead of the phone screen (the PC). */
    useHighlightsScreen(open: (target: BookRecord) => void) {
      highlightsScreen = open;
    },
    openCorrections,
    goTo,
    /** Runs after every change of annotations or reading point. */
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
