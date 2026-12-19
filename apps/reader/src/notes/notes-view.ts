// M3-T04: the Notes tab (TELAS-notas-config §1, frames 28-33): count, search, carousel of
// books with notes, list by last edit grouped by day, and the note dialog.
import type { Annotation } from "@pagepace/schema";
import { libraryDocumentIcon, libraryTopography } from "../library/artwork";
import type { LibraryStorage } from "../library/storage";
import { button, icon, node, type Text, vectorIcon } from "../ui";
import { openAnnotationDialog } from "./annotation-dialog";
import { elasticStrip } from "./elastic-strip";
import {
  markedParts,
  NOTE_GROUPS,
  type NoteBook,
  noteBooks,
  noteGroup,
  selectNotes,
} from "./notes";

export interface NotesDeps {
  library: Pick<
    LibraryStorage,
    "list" | "listAllAnnotations" | "saveAnnotation" | "removeAnnotation"
  >;
  text: Text;
  /** "Ir para o trecho". */
  goTo(annotation: Annotation): void;
  /** Called after a change made here, so the library can follow. */
  changed(): void;
}

const groupKeys = { today: "notes.today", thisWeek: "notes.thisWeek", older: "notes.older" };
const SEARCH_PATH = "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z";
const ALL_PATH = "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5";

function marked(value: string, query: string, className: string) {
  const line = node("span", undefined, className);
  for (const part of markedParts(value, query)) {
    line.append(part.marked ? node("mark", part.text, "search-mark") : part.text);
  }
  return line;
}

export function mountNotes(host: HTMLElement, deps: NotesDeps) {
  const { text } = deps;
  const number = new Intl.NumberFormat(document.documentElement.lang);
  const header = node("header", undefined, "settings-header notes-header");
  const kicker = node("p", undefined, "settings-kicker");
  kicker.setAttribute("role", "status");
  header.append(libraryTopography(true), node("h1", text("notes.title")), kicker);

  const searchBox = node("div", undefined, "search-tools notes-search");
  const glyph = vectorIcon(SEARCH_PATH);
  glyph.classList.add("search-tool-glyph");
  const search = node("input", undefined, "search-input");
  search.type = "search";
  search.placeholder = text("notes.search");
  search.setAttribute("aria-label", search.placeholder);
  const clear = icon(
    text("notes.clear"),
    "",
    () => {
      search.value = "";
      render();
      search.focus({ preventScroll: true });
    },
    "icon search-sort",
  );
  const clearGlyph = vectorIcon("M6 6l12 12M18 6L6 18");
  clearGlyph.classList.add("search-tool-glyph");
  clear.append(clearGlyph);
  searchBox.append(glyph, search, clear);

  const carousel = node("div", undefined, "notes-carousel");
  carousel.setAttribute("role", "group");
  carousel.setAttribute("aria-label", text("notes.all"));
  // REV-X03: the carousel moves under the finger even with few books, like a rubber band.
  elasticStrip(
    carousel,
    () =>
      document.documentElement.classList.contains("reduce-effects") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const sheet = node("div", undefined, "notes-sheet");
  const empty = node("div", undefined, "library-message notes-empty");
  const emptyIcon = node("span", undefined, "empty-icon");
  // Frame 34: the pencil of the note, in the ring.
  emptyIcon.append(vectorIcon("M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"));
  empty.append(
    emptyIcon,
    node("h2", text("notes.empty.title")),
    node("p", text("notes.empty.hint")),
  );
  const noResult = node("p", text("notes.noResult"), "notes-no-result");
  host.append(header, searchBox, carousel, sheet, noResult, empty);

  let annotations: Annotation[] = [];
  let books: NoteBook[] = [];
  let bookId: string | null = null;
  search.addEventListener("input", () => render());

  function cover(book: NoteBook | null, size: "large" | "small") {
    const box = node(
      "span",
      undefined,
      `notes-cover notes-cover-${size}${book ? "" : " notes-cover-all"}`,
    );
    box.setAttribute("aria-hidden", "true");
    box.append(book ? libraryDocumentIcon() : vectorIcon(ALL_PATH));
    return box;
  }

  function count(value: number, one: string, many: string) {
    return value === 1 ? text(one) : text(many).replace("{n}", number.format(value));
  }

  function render() {
    const query = search.value;
    clear.hidden = query === "";
    const withNotes = annotations.filter((item) => item.note !== undefined);
    const shownBooks = noteBooks(annotations, books, query);
    if (bookId !== null && !shownBooks.some((book) => book.id === bookId)) bookId = null;
    const list = selectNotes(annotations, books, { query, bookId });
    const selected = books.find((book) => book.id === bookId);
    const total = selectNotes(annotations, books, { query: "", bookId: null });
    if (query.trim()) kicker.textContent = count(list.length, "notes.resultOne", "notes.results");
    else if (selected) {
      kicker.textContent = `${count(list.length, "notes.noteOne", "notes.notes")} · ${selected.title}`;
    } else {
      const bookCount = new Set(total.map((item) => item.bookId)).size;
      kicker.textContent = `${count(total.length, "notes.noteOne", "notes.notes")} · ${count(bookCount, "notes.bookOne", "notes.books")}`;
    }
    const nothing = withNotes.length === 0 || total.length === 0;
    if (nothing && !query.trim()) kicker.textContent = text("notes.none");
    empty.hidden = !nothing;
    searchBox.hidden = nothing;
    carousel.hidden = nothing;
    sheet.hidden = nothing || list.length === 0;
    noResult.hidden = nothing || list.length !== 0;

    const choices = [null, ...shownBooks].map((book) => {
      const choice = button("", () => {
        bookId = book?.id ?? null;
        render();
      });
      choice.className = "notes-book";
      choice.setAttribute("aria-pressed", String((book?.id ?? null) === bookId));
      choice.append(cover(book, "large"), node("small", book?.title ?? text("notes.all")));
      return choice;
    });
    const focused =
      document.activeElement instanceof HTMLElement && carousel.contains(document.activeElement)
        ? [...carousel.children].indexOf(document.activeElement)
        : -1;
    const scroll = carousel.scrollLeft;
    carousel.replaceChildren(...choices);
    carousel.scrollLeft = scroll;
    if (focused >= 0)
      choices[Math.min(focused, choices.length - 1)]?.focus({ preventScroll: true });

    sheet.replaceChildren();
    const now = Date.now();
    for (const group of NOTE_GROUPS) {
      const rows = list.filter((item) => noteGroup(item.updatedAt, now) === group);
      if (rows.length === 0) continue;
      sheet.append(node("h2", text(groupKeys[group]), "notes-group"));
      for (const item of rows) {
        const book = books.find(({ id }) => id === item.bookId);
        const row = button("", () => openNote(item, book?.title ?? ""), "notes-row");
        const lines = node("span", undefined, "notes-row-text");
        if (selected) {
          const chip = node("span", undefined, `notes-chip hl-${item.color}`);
          chip.setAttribute("aria-hidden", "true");
          row.append(chip);
          lines.append(node("span", `“${item.quote}”`, "notes-line notes-quote"));
        } else {
          row.append(cover(book ?? null, "small"));
          lines.append(marked(book?.title ?? "", query, "notes-line notes-title"));
        }
        lines.append(marked(item.note ?? "", query, "notes-line notes-text"));
        row.append(lines);
        sheet.append(row);
      }
    }
  }

  function openNote(annotation: Annotation, title: string) {
    openAnnotationDialog({
      annotation,
      bookTitle: title,
      text,
      library: deps.library,
      goTo: deps.goTo,
      changed() {
        void refresh();
        deps.changed();
      },
    });
  }

  let revision = 0;
  async function refresh() {
    const current = ++revision;
    const [all, catalog] = await Promise.all([
      deps.library.listAllAnnotations(),
      deps.library.list(),
    ]);
    if (current !== revision) return;
    annotations = all;
    books = catalog.map(({ id, title }) => ({ id, title }));
    render();
  }

  return { refresh };
}
