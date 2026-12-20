// M5D-T08 (TELAS-pc §8, frames PC 42-45): the Notes tab of the Windows program. Wide window:
// books, notes and the open note side by side; medium: the books in a dropdown; narrow: the
// list, with the note in a panel over it. The Highlights of a book (its ⋮) are this same
// screen, filtered by the book, with highlights and notes.
import { type Annotation, HIGHLIGHT_COLORS, type HighlightColor } from "@pagepace/schema";
import type { LibraryStorage } from "../library/storage";
import { mountTopography } from "../library/topography-motion";
import { button, icon, node, popover, type Text, toast, vectorIcon } from "../ui";
import { dateParts } from "./annotation-dialog";
import {
  createNoteIndex,
  markedParts,
  NOTE_GROUPS,
  type NoteBook,
  type NoteMode,
  noteGroup,
} from "./notes";

export interface PcNotesDeps {
  library: Pick<
    LibraryStorage,
    "list" | "listAllAnnotations" | "saveAnnotation" | "removeAnnotation"
  >;
  text: Text;
  /** "Ir para o trecho": opens the PDF over this screen. */
  goTo(annotation: Annotation): void;
  /** Called after a change made here, so the library can follow. */
  changed(): void;
}

const groupKeys = { today: "notes.today", thisWeek: "notes.thisWeek", older: "notes.older" };
const SEARCH_PATH = "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z";
const ALL_PATH = "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5";
const NOTE_PATH = "M7 3h10v18H7zM10 8h4M10 12h4M10 16h2";
const TRASH_PATH = "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3";
const CLOSE_PATH = "M6 6l12 12M18 6L6 18";
const AUTOSAVE_MS = 600;
/** Rows drawn at once; more are added while scrolling, so 5,000 notes stay quick. */
const PAGE_ROWS = 120;

function marked(value: string, query: string, className: string) {
  const line = node("span", undefined, className);
  for (const part of markedParts(value, query)) {
    line.append(part.marked ? node("mark", part.text, "search-mark") : part.text);
  }
  return line;
}

function glyph(path: string) {
  const graphic = vectorIcon(path);
  graphic.classList.add("pc-notes-glyph");
  return graphic;
}

export function mountPcNotes(host: HTMLElement, deps: PcNotesDeps) {
  const { text } = deps;
  const number = new Intl.NumberFormat(document.documentElement.lang);
  const count = (value: number, one: string, many: string) =>
    value === 1 ? text(one) : text(many).replace("{n}", number.format(value));
  const page = (annotation: Annotation, title: string) =>
    text("notes.context")
      .replace("{book}", title)
      .replace("{n}", number.format(annotation.page + 1));
  host.classList.add("pc-notes");

  // Title band, as in the library and the settings (A-120).
  const band = node("header", undefined, "pc-band pc-notes-band");
  const art = node("div", undefined, "pc-band-topography");
  art.setAttribute("aria-hidden", "true");
  mountTopography(art);
  const heading = node("h1");
  const kicker = node("span", undefined, "pc-kicker");
  kicker.setAttribute("role", "status");
  const bookButton = button("", () => openBookMenu(), "pc-dropdown pc-notes-book-button");
  bookButton.setAttribute("aria-haspopup", "dialog");
  const bookLabel = node("span", undefined, "pc-notes-book-label");
  const caret = vectorIcon("M6 9l6 6 6-6");
  caret.classList.add("pc-caret");
  bookButton.append(vectorIcon(ALL_PATH), bookLabel, caret);
  const searchBox = node("label", undefined, "pc-search pc-notes-search");
  searchBox.title = text("pc.tip")
    .replace("{name}", text("notes.search"))
    .replace("{key}", "Ctrl+F");
  const search = node("input", undefined, "search-input");
  search.type = "search";
  search.placeholder = text("notes.search");
  search.setAttribute("aria-label", search.placeholder);
  const searchGlyph = vectorIcon(SEARCH_PATH);
  searchGlyph.classList.add("search-tool-glyph");
  searchBox.append(searchGlyph, search);
  band.append(
    art,
    heading,
    kicker,
    node("span", undefined, "pc-band-space"),
    bookButton,
    searchBox,
  );

  const body = node("div", undefined, "pc-notes-body");
  const bookColumn = node("nav", undefined, "pc-notes-books");
  bookColumn.setAttribute("aria-label", text("pc.books"));
  const listColumn = node("div", undefined, "pc-notes-list");
  listColumn.setAttribute("role", "list");
  const detail = node("section", undefined, "pc-notes-open");
  const detailHead = node("div", undefined, "pc-notes-panel-head");
  const detailTitle = node("h2");
  const detailClose = icon(text("common.close"), "", () => closePanel(true), "pc-notes-icon");
  detailClose.append(glyph(CLOSE_PATH));
  detailHead.append(detailTitle, detailClose);
  const detailBody = node("div", undefined, "pc-notes-open-body");
  detail.append(detailHead, detailBody);
  body.append(bookColumn, listColumn, detail);

  const empty = node("div", undefined, "pc-notes-empty");
  const emptyTile = node("span", undefined, "pc-notes-empty-tile");
  emptyTile.setAttribute("aria-hidden", "true");
  emptyTile.append(glyph(NOTE_PATH));
  const emptyTitle = node("h2");
  const emptyHint = node("p");
  empty.append(emptyTile, emptyTitle, emptyHint);
  host.append(band, body, empty);

  let annotations: Annotation[] = [];
  let books: NoteBook[] = [];
  let index = createNoteIndex([], []);
  let mode: NoteMode = "notes";
  let bookId: string | null = null;
  let items: Annotation[] = [];
  let selectedId: string | null = null;
  let drawn = 0;
  let panelOpen = false;
  const rows = new Map<string, HTMLButtonElement>();

  const narrow = () => document.documentElement.classList.contains("pc-narrow");
  search.addEventListener("input", () => render());

  function rebuild() {
    index = createNoteIndex(annotations, books);
  }

  function bookChoice(book: NoteBook | null, total: number, selected: boolean) {
    const choice = button("", () => pickBook(book?.id ?? null), "pc-notes-book");
    choice.setAttribute("aria-pressed", String(selected));
    const mini = node("span", undefined, `pc-notes-mini${book ? "" : " pc-notes-mini-all"}`);
    mini.setAttribute("aria-hidden", "true");
    if (!book) mini.append(glyph(ALL_PATH));
    choice.append(
      mini,
      node("span", book?.title ?? text("notes.all"), "pc-notes-book-name"),
      node("span", number.format(total), "pc-notes-book-count"),
    );
    if (book) choice.title = book.title;
    return choice;
  }

  function pickBook(id: string | null) {
    // "Todos" leaves the Highlights of a book for all the notes.
    if (id === null && mode === "highlights") mode = "notes";
    bookId = id;
    selectedId = null;
    render();
  }

  function openBookMenu() {
    const selection = index.select(mode, null, search.value);
    const choices = [
      bookChoice(null, selection.total, bookId === null),
      ...selection.books.map(({ book, count: total }) =>
        bookChoice(book, total, book.id === bookId),
      ),
    ];
    const menu = popover(bookButton, text("pc.books"), choices, {
      className: "pc-notes-book-menu",
      gap: 2,
      align: "start",
    });
    (
      choices.find((choice) => choice.getAttribute("aria-pressed") === "true") ?? choices[0]
    )?.focus();
    menu.addEventListener("keydown", (event) => moveWithin(event, choices));
  }

  function moveWithin(event: KeyboardEvent, list: HTMLElement[]) {
    const at = list.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (event.key === "ArrowDown") next = Math.min(list.length - 1, at + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, at - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = list.length - 1;
    if (next < 0) return false;
    event.preventDefault();
    list[next]?.focus();
    return true;
  }

  function render() {
    const query = search.value;
    const all = index.select(mode, null, "");
    const selection = index.select(mode, bookId, query);
    items = selection.items;
    const book = books.find(({ id }) => id === bookId) ?? null;
    if (bookId !== null && !book) bookId = null;

    heading.textContent = text(mode === "highlights" ? "hl.title" : "notes.title");
    if (mode === "highlights") {
      kicker.textContent = `${book?.title ?? ""} · ${count(all.items.filter((item) => item.bookId === bookId).length, "hl.countOne", "hl.count")}`;
    } else if (query.trim()) {
      kicker.textContent = count(items.length, "notes.resultOne", "notes.results");
    } else if (book) {
      kicker.textContent = `${count(items.length, "notes.noteOne", "notes.notes")} · ${book.title}`;
    } else if (all.total === 0) {
      kicker.textContent = text("notes.none");
    } else {
      kicker.textContent = `${count(all.total, "notes.noteOne", "notes.notes")} · ${count(all.books.length, "notes.bookOne", "notes.books")}`;
    }

    // Nothing at all: the empty message takes the whole area (frame PC 45).
    const nothing =
      mode === "highlights" ? !all.items.some((item) => item.bookId === bookId) : all.total === 0;
    empty.hidden = !nothing;
    body.hidden = nothing;
    searchBox.hidden = nothing && mode === "notes";
    bookButton.hidden = nothing && mode === "notes";
    emptyTitle.textContent = text(mode === "highlights" ? "hl.empty.title" : "notes.empty.title");
    emptyHint.textContent = text(mode === "highlights" ? "hl.empty.body" : "pc.notesHint");

    // Books column (wide) and dropdown (medium, narrow).
    const listed = selection.books.slice();
    if (book && !listed.some((entry) => entry.book.id === book.id)) listed.push({ book, count: 0 });
    const focusedBook = bookColumn.contains(document.activeElement)
      ? [...bookColumn.querySelectorAll("button")].indexOf(
          document.activeElement as HTMLButtonElement,
        )
      : -1;
    const choices = [
      bookChoice(null, selection.total, bookId === null),
      ...listed.map(({ book: entry, count: total }) =>
        bookChoice(entry, total, entry.id === bookId),
      ),
    ];
    bookColumn.replaceChildren(node("p", text("pc.books"), "pc-notes-label"), ...choices);
    if (focusedBook >= 0) choices[Math.min(focusedBook, choices.length - 1)]?.focus();
    bookLabel.textContent = `${book?.title ?? text("notes.all")} · ${number.format(book ? (listed.find((entry) => entry.book.id === book.id)?.count ?? 0) : selection.total)}`;

    // Keep the open note when it is still listed; otherwise the first one (not in narrow).
    if (selectedId !== null && !items.some((item) => item.id === selectedId)) selectedId = null;
    if (selectedId === null && !narrow()) selectedId = items[0]?.id ?? null;
    drawList(query);
    showDetail();
  }

  function drawList(query: string) {
    const keepFocus = listColumn.contains(document.activeElement);
    rows.clear();
    drawn = 0;
    listColumn.replaceChildren();
    if (items.length === 0) {
      listColumn.append(
        node("p", text(mode === "highlights" ? "hl.noResult" : "notes.noResult"), "pc-notes-none"),
      );
      return;
    }
    const at = selectedId ? items.findIndex((item) => item.id === selectedId) : 0;
    drawMore(query, Math.max(PAGE_ROWS, at + 1));
    if (keepFocus && selectedId) rows.get(selectedId)?.focus({ preventScroll: true });
    if (selectedId) rows.get(selectedId)?.scrollIntoView({ block: "nearest" });
  }

  let lastGroup = "";
  function drawMore(query: string, upTo: number) {
    const now = Date.now();
    const end = Math.min(items.length, upTo);
    if (drawn === 0) lastGroup = "";
    for (; drawn < end; drawn += 1) {
      const item = items[drawn] as Annotation;
      const group = noteGroup(item.updatedAt, now);
      if (group !== lastGroup) {
        lastGroup = group;
        listColumn.append(node("h3", text(groupKeys[group]), "pc-notes-group"));
      }
      listColumn.append(row(item, query));
    }
  }

  listColumn.addEventListener(
    "scroll",
    () => {
      if (drawn >= items.length) return;
      if (listColumn.scrollTop + listColumn.clientHeight > listColumn.scrollHeight - 400) {
        drawMore(search.value, drawn + PAGE_ROWS);
      }
    },
    { passive: true },
  );

  function row(item: Annotation, query: string) {
    const title = index.title(item.bookId);
    const line = button("", () => choose(item.id, true), `pc-note-row hl-${item.color}`);
    line.setAttribute("role", "listitem");
    line.dataset.id = item.id;
    fillRow(line, item, title, query);
    line.classList.toggle("on", item.id === selectedId);
    line.addEventListener("keydown", (event) => onRowKey(event, item.id));
    line.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      choose(item.id, false);
      rowMenu(item.id, event.clientX, event.clientY);
    });
    rows.set(item.id, line);
    return line;
  }

  function fillRow(line: HTMLElement, item: Annotation, title: string, query: string) {
    const highlights = mode === "highlights";
    const quote = highlights
      ? marked(item.quote, query, "pc-note-quote")
      : node("span", item.quote, "pc-note-quote");
    const parts: HTMLElement[] = [quote];
    if (item.note !== undefined) parts.push(marked(item.note, query, "pc-note-text"));
    const meta = highlights
      ? node("span", page(item, title), "pc-note-meta")
      : marked(page(item, title), query, "pc-note-meta");
    parts.push(meta);
    line.replaceChildren(...parts);
  }

  function choose(id: string, open: boolean) {
    const changed = id !== selectedId;
    rows.get(selectedId ?? "")?.classList.remove("on");
    selectedId = id;
    rows.get(id)?.classList.add("on");
    if (changed) showDetail();
    if (open && narrow()) openPanel();
  }

  function onRowKey(event: KeyboardEvent, id: string) {
    const at = items.findIndex((item) => item.id === id);
    let next = -1;
    if (event.key === "ArrowDown") next = Math.min(items.length - 1, at + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, at - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next >= 0) {
      event.preventDefault();
      if (next >= drawn) drawMore(search.value, next + PAGE_ROWS);
      const target = items[next] as Annotation;
      choose(target.id, false);
      rows.get(target.id)?.focus();
      rows.get(target.id)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(id, false);
      if (narrow()) openPanel();
      focusDetail();
    } else if (event.key === "Delete") {
      event.preventDefault();
      remove(id);
    } else if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      event.preventDefault();
      const bounds = rows.get(id)?.getBoundingClientRect();
      if (bounds) rowMenu(id, bounds.left + 24, bounds.bottom);
    }
  }

  function rowMenu(id: string, x: number, y: number) {
    const item = items.find((entry) => entry.id === id);
    if (!item) return;
    const anchor = node("span", undefined, "pc-pointer-anchor");
    anchor.style.left = `${x}px`;
    anchor.style.top = `${y}px`;
    document.body.append(anchor);
    const later = (action: () => void) => window.setTimeout(action, 0);
    const go = button(text("notes.goTo"), () => later(() => goTo(item)));
    const del = button(text("common.delete"), () => later(() => remove(id)), "danger-text");
    const menu = popover(anchor, text("card.more"), [go, del], { gap: 0, align: "start" });
    anchor.remove();
    go.focus();
    menu.addEventListener("keydown", (event) => moveWithin(event, [go, del]));
    menu.addEventListener("close", () => rows.get(id)?.focus({ preventScroll: true }), {
      once: true,
    });
  }

  // ---------- the open note ----------
  let field: HTMLTextAreaElement | null = null;
  let firstControl: HTMLElement | null = null;
  let pending: number | undefined;
  let saving: Promise<void> = Promise.resolve();
  let shownId: string | null = null;

  function current() {
    return annotations.find((item) => item.id === shownId) ?? null;
  }

  function showDetail() {
    if (shownId === selectedId && shownId !== null && detailBody.childElementCount > 0) return;
    flushNote();
    shownId = selectedId;
    field = null;
    firstControl = null;
    const item = current();
    detailBody.replaceChildren();
    detail.hidden = narrow() && (!panelOpen || !item);
    if (!item) {
      closePanel(false);
      return;
    }
    const title = index.title(item.bookId);
    detailTitle.textContent = title;
    detailTitle.title = title;
    const quote = node("blockquote", `“${item.quote}”`, `pc-notes-quote hl-${item.color}`);
    detailBody.append(node("p", page(item, title), "pc-notes-meta"), quote);
    if (item.note !== undefined) {
      field = node("textarea", undefined, "pc-notes-field");
      field.setAttribute("aria-label", text("sel.note"));
      field.rows = 6;
      field.value = item.note;
      field.addEventListener("input", () => {
        window.clearTimeout(pending);
        pending = window.setTimeout(flushNote, AUTOSAVE_MS);
      });
      field.addEventListener("blur", flushNote);
      detailBody.append(field);
    }
    const colorRow = node("div", undefined, "pc-notes-colors");
    const colorLabel = node("span", text("hl.color"), "pc-notes-label-strong");
    const dots = node("div", undefined, "pc-notes-dots");
    dots.setAttribute("role", "radiogroup");
    dots.setAttribute("aria-label", text("hl.color"));
    const choices = HIGHLIGHT_COLORS.map((color, position) => {
      const dot = button("", () => pick(color), `pc-notes-dot hl-${color}`);
      dot.setAttribute("role", "radio");
      dot.setAttribute("aria-label", `${text("hl.color")} ${position + 1}`);
      dot.setAttribute("aria-checked", String(color === item.color));
      dot.tabIndex = color === item.color ? 0 : -1;
      dot.addEventListener("keydown", (event) => {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const next = HIGHLIGHT_COLORS[(position + step + 5) % 5] as HighlightColor;
        pick(next);
        dots.querySelector<HTMLElement>(`.hl-${next}`)?.focus();
      });
      return dot;
    });
    dots.append(...choices);
    colorRow.append(colorLabel, dots);
    const dates = node("p", datesOf(item), "pc-notes-meta pc-notes-dates");
    const actions = node("div", undefined, "pc-notes-actions");
    const go = button(text("notes.goTo"), () => goTo(current() ?? item), "pc-notes-go");
    const del = button("", () => remove(item.id), "pc-notes-delete");
    del.append(glyph(TRASH_PATH), node("span", text("common.delete")));
    del.title = text("pc.tip").replace("{name}", text("common.delete")).replace("{key}", "Delete");
    actions.append(go, del);
    detailBody.append(colorRow, dates, actions);
    firstControl = field ?? go;
  }

  function datesOf(item: Annotation) {
    const dated = (key: string, iso: string) => {
      const { date, time } = dateParts(iso);
      return text(key).replace("{date}", date).replace("{time}", time);
    };
    if (item.note === undefined) return dated("hl.on", item.createdAt);
    const parts = [dated("note.created", item.createdAt)];
    if (item.updatedAt !== item.createdAt) parts.push(dated("note.edited", item.updatedAt));
    return parts.join(" · ");
  }

  function focusDetail() {
    firstControl?.focus();
  }

  function replace(next: Annotation) {
    annotations = annotations.map((item) => (item.id === next.id ? next : item));
    rebuild();
    items = items.map((item) => (item.id === next.id ? next : item));
    const line = rows.get(next.id);
    if (line) {
      line.className = `pc-note-row hl-${next.color}${next.id === selectedId ? " on" : ""}`;
      fillRow(line, next, index.title(next.bookId), search.value);
    }
    const dates = detailBody.querySelector(".pc-notes-dates");
    if (dates && shownId === next.id) dates.textContent = datesOf(next);
  }

  function save(next: Annotation) {
    replace(next);
    saving = saving
      .then(() => deps.library.saveAnnotation(next))
      .then(deps.changed, () => undefined);
    return saving;
  }

  /** A blank note keeps the last saved text (LACUNAS 2026-12-12). */
  function flushNote() {
    window.clearTimeout(pending);
    pending = undefined;
    const item = current();
    if (!field || !item || item.note === undefined) return;
    const value = field.value;
    if (value.trim() === "" || value === item.note) return;
    void save({ ...item, note: value, updatedAt: new Date().toISOString() });
  }

  function pick(color: HighlightColor) {
    const item = current();
    if (!item || color === item.color) return;
    flushNote();
    const next = { ...(current() ?? item), color, updatedAt: new Date().toISOString() };
    void save(next);
    for (const dot of detailBody.querySelectorAll<HTMLElement>(".pc-notes-dot")) {
      const on = dot.classList.contains(`hl-${color}`);
      dot.setAttribute("aria-checked", String(on));
      dot.tabIndex = on ? 0 : -1;
    }
    detailBody
      .querySelector(".pc-notes-quote")
      ?.setAttribute("class", `pc-notes-quote hl-${color}`);
  }

  function goTo(item: Annotation) {
    flushNote();
    closePanel(false);
    deps.goTo(item);
  }

  function remove(id: string) {
    if (id === shownId) flushNote();
    const removed = annotations.find((item) => item.id === id);
    if (!removed) return;
    const at = items.findIndex((item) => item.id === id);
    const hadFocus =
      listColumn.contains(document.activeElement) || detail.contains(document.activeElement);
    annotations = annotations.filter((item) => item.id !== id);
    rebuild();
    const after = items.filter((item) => item.id !== id);
    selectedId = narrow() ? null : (after[Math.min(at, after.length - 1)]?.id ?? null);
    if (id === shownId) shownId = null;
    render();
    if (hadFocus) (selectedId ? rows.get(selectedId) : search)?.focus({ preventScroll: true });
    void saving.then(() => deps.library.removeAnnotation(id)).then(deps.changed, () => undefined);
    // DESIGN §9: no confirmation, a 5 s Desfazer (also Ctrl+Z while it shows).
    toast(text(removed.note !== undefined ? "toast.noteDeleted" : "toast.highlightDeleted"), {
      label: text("common.undo"),
      run: () => {
        annotations = [...annotations.filter((item) => item.id !== id), removed];
        rebuild();
        selectedId = removed.id;
        render();
        rows.get(removed.id)?.focus({ preventScroll: true });
        void saving
          .then(() => deps.library.saveAnnotation(removed))
          .then(deps.changed, () => undefined);
      },
    });
  }

  // ---------- narrow window: the note in a panel over the list ----------
  let returnFocus: HTMLElement | null = null;
  function openPanel() {
    if (!current()) return;
    returnFocus = rows.get(selectedId ?? "") ?? null;
    panelOpen = true;
    detail.hidden = false;
    host.classList.add("pc-notes-panel-open");
  }

  function closePanel(restore: boolean) {
    if (!panelOpen) return;
    flushNote();
    panelOpen = false;
    host.classList.remove("pc-notes-panel-open");
    if (narrow()) detail.hidden = true;
    if (restore) returnFocus?.focus({ preventScroll: true });
  }

  window.addEventListener("pagepace-back", (event) => {
    if (event.defaultPrevented || host.hidden || !panelOpen || !narrow()) return;
    if (document.querySelector("main")?.inert) return;
    event.preventDefault();
    closePanel(true);
  });

  // The band changes with the window: the open note follows without losing anything.
  new MutationObserver(() => {
    if (!narrow()) {
      panelOpen = false;
      host.classList.remove("pc-notes-panel-open");
      if (selectedId === null && items[0]) choose(items[0].id, false);
      detail.hidden = false;
    } else if (!panelOpen) detail.hidden = true;
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  // ---------- loading ----------
  let revision = 0;
  async function refresh() {
    const asked = ++revision;
    const [all, catalog] = await Promise.all([
      deps.library.listAllAnnotations(),
      deps.library.list(),
    ]);
    if (asked !== revision) return;
    annotations = all;
    books = catalog.map(({ id, title }) => ({ id, title }));
    rebuild();
    // A note being typed keeps its text; the rest follows the library.
    if (shownId && field && document.activeElement === field) {
      const typed = field.value;
      render();
      if (field && field.value !== typed) field.value = typed;
    } else {
      shownId = null;
      render();
    }
  }

  return {
    refresh,
    /** Ctrl+F on this screen. */
    focusSearch() {
      search.focus();
      search.select();
    },
    /** The ⋮ of a book: this screen with its highlights and notes (TELAS-pc §8). */
    async showHighlights(id: string) {
      mode = "highlights";
      bookId = id;
      selectedId = null;
      search.value = "";
      await refresh();
    },
    /** The Notes tab picked in the sidebar: the notes again, not a book's highlights. */
    showNotes() {
      if (mode !== "highlights") return;
      mode = "notes";
      bookId = null;
      selectedId = null;
      search.value = "";
    },
  };
}
