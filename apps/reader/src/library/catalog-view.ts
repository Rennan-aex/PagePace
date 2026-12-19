import { registerPlugin } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import {
  actions,
  button,
  field,
  icon,
  modal,
  node,
  popover,
  popoverDivider,
  type Text,
  vectorIcon,
} from "../ui";
import { libraryDocumentIcon, libraryTopography } from "./artwork";
import { bookReadingLines } from "./book-reading-menu";
import { mountBooks } from "./books-android";
import { type CatalogFilter, orders, selectBooks, statuses } from "./catalog";
import { desktopFileSize, isDesktop } from "./desktop";
import { languageName, megabytes, shortDate } from "./details-format";
import { within } from "./quick-title";
import type { ReadingFlow } from "./reading-flow";
import type { BookRecord, CatalogBook, LibraryStorage, Tag } from "./storage";

const motionPreferences = registerPlugin<{ get(): Promise<{ reduced: boolean }> }>(
  "MotionPreferences",
);

// The private copy's size; null when it cannot be read (for example in a browser).
async function fileSize(path: string) {
  if (!path) return null;
  if (isDesktop()) return desktopFileSize(path);
  try {
    const { size } = await Filesystem.stat({ directory: Directory.Data, path });
    return size;
  } catch {
    return null;
  }
}

export function mountCatalog(
  host: HTMLElement,
  add: HTMLButtonElement,
  library: LibraryStorage,
  text: Text,
  removeBook: (id: string) => Promise<void>,
  flow: ReadingFlow,
) {
  const locale = document.documentElement.lang;
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent" });
  const header = node("header", undefined, "library-header");
  const headerArtwork = libraryTopography(true);
  const ornament = node("div", undefined, "empty-library-ornament");
  const stripes = vectorIcon("M0 188L390 104M0 641L390 683", "0 0 390 844");
  stripes.setAttribute("preserveAspectRatio", "none");
  stripes.classList.add("library-stripes");
  ornament.hidden = true;
  ornament.append(libraryTopography(), stripes);
  const arrow = vectorIcon("M6 54C10 30 30 18 56 10M42 6l16 4-8 14", "0 0 64 60");
  arrow.classList.add("library-add-arrow");
  const counts = node("p", undefined, "library-count");
  const countLabel = node("span");
  countLabel.id = "library-result-count";
  countLabel.setAttribute("role", "status");
  const filterControls = node("span", undefined, "library-filter-controls");
  filterControls.hidden = true;
  const separator = node("span", text("lib.filterSeparator"));
  separator.setAttribute("aria-hidden", "true");
  const clear = button(text("common.clear"), clearFilters, "clear-filter");
  clear.setAttribute("aria-label", text("lib.clearFilters"));
  filterControls.append(separator, clear);
  counts.append(countLabel, filterControls);
  let requestedSearchOpen = false;
  let chipScrollLeft = 0;
  const searchButton = icon(
    text("lib.searchBtn"),
    "",
    () => {
      requestedSearchOpen = !requestedSearchOpen;
      void setSearchOpen(requestedSearchOpen);
    },
    "icon library-search",
  );
  const searchGlyph = vectorIcon("M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0zm-1.8 4.2L21 21");
  searchGlyph.classList.add("library-search-glyph");
  searchButton.append(searchGlyph);
  const panel = node("section", undefined, "search-panel");
  panel.id = "library-search-panel";
  panel.hidden = true;
  searchButton.setAttribute("aria-controls", panel.id);
  searchButton.setAttribute("aria-expanded", "false");
  const panelContent = node("div", undefined, "search-panel-content");
  const search = node("input", undefined, "search-input");
  search.type = "search";
  search.placeholder = text("search.placeholder");
  search.setAttribute("aria-label", search.placeholder);
  const sort = icon(
    text("sort.label"),
    "",
    () => {
      const menu = popover(
        sort,
        text("sort.label"),
        orders.map((order) => {
          const option = button(
            "",
            () => {
              filter.order = order;
              render();
            },
            "sort-option",
          );
          const checkmark = vectorIcon("M5 12l5 5L20 7");
          checkmark.classList.add("sort-checkmark");
          option.append(node("span", text(`sort.${order}`)), checkmark);
          option.setAttribute("aria-pressed", String(order === filter.order));
          return option;
        }),
        { className: "sort-popover", gap: 16 },
      );
      menu.tabIndex = -1;
      menu.focus({ preventScroll: true });
    },
    "icon search-sort",
  );
  const fieldGlyph = vectorIcon("M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z");
  const sortGlyph = vectorIcon("M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4");
  fieldGlyph.classList.add("search-tool-glyph");
  sortGlyph.classList.add("search-tool-glyph");
  sort.setAttribute("aria-haspopup", "dialog");
  sort.append(sortGlyph);
  const chips = node("div", undefined, "chips");
  const toolbar = node("div", undefined, "search-tools");
  const list = node("div", undefined, "pdf-books");
  const empty = node("div", undefined, "library-message library-empty");
  const documentIcon = node("span", undefined, "empty-icon");
  documentIcon.append(libraryDocumentIcon());
  empty.append(
    documentIcon,
    node("h2", text("lib.empty.title"), "empty-library-title"),
    node("p", text("lib.empty.hint"), "empty-library-hint"),
  );
  const noResults = node("div", undefined, "library-no-results");
  const clearResults = button("", clearFilters, "primary library-no-results-action");
  clearResults.append(node("span", text("lib.clearFilters")));
  noResults.append(
    node("h2", text("lib.noResult.title"), "library-no-results-title"),
    node("p", text("lib.noResult.hint"), "library-no-results-hint"),
    clearResults,
  );
  const feedback = node("p");
  feedback.setAttribute("role", "status");
  const title = node("h1", text("app.name"));
  header.append(title, searchButton, add, counts, arrow);
  toolbar.append(fieldGlyph, search, sort);
  panelContent.append(toolbar, chips);
  panel.append(panelContent);
  host.append(ornament, headerArtwork, header, panel, feedback, list, empty, noResults);

  const selectedTags = new Set<number>();
  const filter: CatalogFilter = { query: "", status: null, tags: selectedTags, order: "recent" };
  const makeBook = mountBooks(
    library,
    text,
    () => void refresh().catch(showIssue),
    flow,
    (id) => {
      const book = books.find((item) => item.id === id);
      if (book) confirmDelete(book);
    },
  );
  const cards = new Map<
    string,
    {
      card: HTMLElement;
      view: ReturnType<typeof makeBook>;
      tag: HTMLElement;
      tagLabel: HTMLElement;
      tagCount: HTMLElement;
      more: HTMLButtonElement;
    }
  >();
  let books: CatalogBook[] = [];
  let tags: Tag[] = [];
  search.addEventListener("input", () => {
    filter.query = search.value;
    render();
  });
  function showIssue() {
    feedback.textContent = text("catalog.changeFailed");
  }

  async function setSearchOpen(open: boolean) {
    const reducedMotion =
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (await motionPreferences.get().then(
        ({ reduced }) => reduced,
        () => false,
      ));
    if (open !== requestedSearchOpen || panel.hidden === !open) return;

    const previousTop = list.getBoundingClientRect().top;
    for (const animation of list.getAnimations()) animation.cancel();
    for (const animation of panelContent.getAnimations()) animation.cancel();
    if (!open) chipScrollLeft = chips.scrollLeft;
    panel.hidden = !open;
    searchButton.setAttribute("aria-expanded", String(open));
    if (open) search.focus({ preventScroll: true });
    if (books.length) render();
    if (open) chips.scrollLeft = chipScrollLeft;
    if (!reducedMotion) {
      const offset = previousTop - list.getBoundingClientRect().top;
      if (offset) {
        const frames = [{ transform: `translateY(${offset}px)` }, { transform: "translateY(0)" }];
        const timing = { duration: 250, easing: "ease-out" };
        list.animate(frames, timing);
        if (open) panelContent.animate(frames, timing);
      }
    }
  }

  function clearFilters() {
    const restoreFocus =
      document.activeElement === clear || document.activeElement === clearResults;
    search.value = filter.query = "";
    filter.status = null;
    selectedTags.clear();
    render();
    if (restoreFocus) searchButton.focus({ preventScroll: true });
  }

  function addCard(record: BookRecord, extract = false, after?: Promise<unknown>) {
    if (cards.has(record.id)) return;
    const cover = node("div", undefined, "book-cover");
    const view = makeBook(record, cover, extract, after);
    const card = node("article", undefined, "book-card");
    const tag = node("span", undefined, "cover-tag");
    const tagLabel = node("span", undefined, "cover-tag-label");
    const tagCount = node("span", undefined, "cover-tag-count");
    tag.append(tagLabel, tagCount);
    cover.append(libraryDocumentIcon(), tag);
    const more = icon(
      text("card.more"),
      "⋮",
      () => void bookMenu(record.id, more),
      "icon book-card-menu",
    );
    card.append(cover, view.cardBody, more);
    cards.set(record.id, { card, view, tag, tagLabel, tagCount, more });
  }

  function refreshChips() {
    const scrollLeft = chips.scrollLeft;
    const focused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset.filter
        : undefined;
    const controls: HTMLButtonElement[] = [];
    function addChip(key: string, label: string, active: boolean, action: () => void) {
      const chip = button("", action, "chip");
      chip.append(node("span", label, "chip-label"));
      chip.setAttribute("aria-pressed", String(active));
      chip.dataset.filter = key;
      controls.push(chip);
      return chip;
    }
    chips.replaceChildren(
      ...statuses.map((status) =>
        addChip(status, text(`status.${status}`), filter.status === status, () => {
          filter.status = filter.status === status ? null : status;
          render();
        }),
      ),
    );
    if (tags.length) chips.append(node("span", undefined, "chip-divider"));
    for (const { id, name } of tags) {
      chips.append(
        addChip(String(id), name, selectedTags.has(id), () => {
          if (!selectedTags.delete(id)) selectedTags.add(id);
          render();
        }),
      );
    }
    controls.find((control) => control.dataset.filter === focused)?.focus({ preventScroll: true });
    chips.scrollLeft = scrollLeft;
  }

  function render() {
    const selected = selectBooks(books, tags, filter, locale);
    const isEmpty = books.length === 0;
    const active = Boolean(filter.query.trim() || filter.status || selectedTags.size);
    host.classList.toggle("library-is-empty", isEmpty);
    headerArtwork.toggleAttribute("hidden", isEmpty);
    ornament.hidden = !isEmpty;
    searchButton.hidden = isEmpty;
    const activeWhenClosed = active && !isEmpty && panel.hidden === true;
    searchButton.classList.toggle("has-filters", activeWhenClosed);
    if (activeWhenClosed) searchButton.setAttribute("aria-describedby", countLabel.id);
    else searchButton.removeAttribute("aria-describedby");
    filterControls.hidden = isEmpty || !active;
    const countText = isEmpty
      ? text("lib.countEmpty")
      : text(active ? "lib.filtered" : books.length === 1 ? "lib.countOne" : "lib.count")
          .replace("{n}", number.format(active ? selected.length : books.length))
          .replace("{m}", number.format(books.length));
    if (countLabel.textContent !== countText) countLabel.textContent = countText;
    empty.hidden = !isEmpty;
    noResults.hidden = isEmpty || selected.length !== 0;
    if (isEmpty) {
      requestedSearchOpen = false;
      chipScrollLeft = 0;
      panel.hidden = true;
      searchButton.setAttribute("aria-expanded", "false");
    }

    for (const entry of cards.values()) entry.card.hidden = true;
    let next = list.firstElementChild;
    for (const book of selected) {
      const entry = cards.get(book.id);
      if (!entry) continue;
      if (entry.card !== next) list.insertBefore(entry.card, next);
      next = entry.card.nextElementSibling;
      entry.card.hidden = false;
      const names = tagsFor(book).map(({ name }) => name);
      const first = names[0];
      entry.tag.hidden = !first;
      entry.tagLabel.textContent = first ?? "";
      entry.tagCount.textContent = names.length > 1 ? `+${number.format(names.length - 1)}` : "";
      const pages = number.format(book.pageCount);
      const metadata = book.pageCount
        ? text(book.author ? "card.meta" : "card.pages")
            .replace("{author}", book.author ?? "")
            .replace("{n}", pages)
        : (book.author ?? "");
      entry.more.setAttribute("aria-label", `${text("card.more")} · ${book.title}`);
      entry.view.update(
        book.title,
        metadata,
        text("card.progress").replace("{n}", number.format(book.progress)),
        book.progress,
      );
    }
    refreshChips();
  }

  function tagsFor(book: CatalogBook) {
    return book.tagIds.flatMap((id) => tags.find((tag) => tag.id === id) ?? []);
  }

  let revision = 0;
  async function refresh() {
    const current = ++revision;
    const [updatedBooks, updatedTags] = await Promise.all([library.list(), library.listTags()]);
    if (current !== revision) return;
    books = updatedBooks;
    tags = updatedTags;
    for (const id of selectedTags) {
      if (!tags.some((tag) => tag.id === id)) selectedTags.delete(id);
    }
    const available = new Set(books.map(({ id }) => id));
    for (const [id, entry] of cards) {
      if (available.has(id)) continue;
      entry.card.remove();
      cards.delete(id);
    }
    for (const book of books) addCard(book);
    render();
  }

  let menuOpening = false;
  async function bookMenu(id: string, anchor: HTMLElement) {
    const book = books.find((entry) => entry.id === id);
    if (!book || menuOpening) return;
    const later = (action: () => void) => window.setTimeout(action, 0);
    // Frame 7: mode, speed and passage of the book first, with their values (A-116).
    menuOpening = true;
    const summary = await flow.readingSummary(book).catch(() => null);
    menuOpening = false;
    const reading = summary ? bookReadingLines(text, flow, book, summary, later) : [];
    // M4-T03: a scanned book being processed stops or continues here (TELAS-leitor-pdf §4).
    const ocr = cards.get(id)?.view.ocrAction();
    const menu = popover(
      anchor,
      text("card.more"),
      [
        ...(ocr ? [button(ocr.label, () => later(ocr.run)), popoverDivider()] : []),
        ...(reading.length > 0 ? [...reading, popoverDivider()] : []),
        button(text("menu.highlights"), () => later(() => void flow.showHighlights(book))),
        button(text("tags.heading"), () => later(() => void editTags(id).catch(showIssue))),
        button(text("menu.rename"), () => later(() => void editBook(id).catch(showIssue))),
        button(text("menu.details"), () => later(() => void showDetails(book).catch(showIssue))),
        // Corrections need the extracted text (M3-T05, A-032); last before Excluir (frame n14).
        ...(book.pageCount > 0
          ? [button(text("menu.fixText"), () => later(() => void flow.openCorrections(book)))]
          : []),
        popoverDivider(),
        button(text("common.delete"), () => later(() => confirmDelete(book)), "danger-text"),
      ],
      // Frame 7 opens the menu just below the three dots, over the lower edge of the button.
      { className: "book-popover", gap: -8 },
    );
    menu.tabIndex = -1;
    menu.focus({ preventScroll: true });
  }

  function tagEditor(selected: Set<number>, suggestions: boolean) {
    const editor = node("fieldset", undefined, "tag-editor");
    editor.append(node("legend", text("title.tags")));
    const options = node("div", undefined, "tag-options");
    const tagName = field(text("tags.newField"));
    tagName.wrapper.hidden = true;
    const suggestionNames = suggestions
      ? ["tag.book", "tag.article", "tag.document"].map(text)
      : [];
    // The title dialog shows "+ New" as the last chip.
    const showNew = button(
      text("tag.new"),
      () => {
        tagName.wrapper.hidden = false;
        tagName.input.focus();
      },
      "chip",
    );
    const proposed = new Set<string>();
    function refreshOptions() {
      options.replaceChildren();
      for (const { id, name } of tags) {
        // Frame 73 shows saved tags as chips: outlined when off, gradient when on.
        const chip = button(
          name,
          () => {
            if (!selected.delete(id)) selected.add(id);
            chip.setAttribute("aria-pressed", String(selected.has(id)));
          },
          "chip tag-chip",
        );
        chip.setAttribute("aria-pressed", String(selected.has(id)));
        options.append(chip);
      }
      for (const name of suggestionNames) {
        const chip = button(
          name,
          () => {
            if (!proposed.delete(name)) proposed.add(name);
            chip.setAttribute("aria-pressed", String(proposed.has(name)));
          },
          "chip",
        );
        chip.setAttribute("aria-pressed", String(proposed.has(name)));
        options.append(chip);
      }
      options.append(showNew);
    }
    refreshOptions();
    editor.append(options);
    if (suggestionNames.length) editor.append(node("p", text("title.suggestions"), "dialog-note"));
    editor.append(tagName.wrapper);
    return {
      editor,
      async save() {
        const manual = tagName.input.value.trim();
        if (manual) proposed.add(manual);
        for (const name of proposed) selected.add(await ensureTag(name));
        return [...selected];
      },
    };
  }

  // Returns the id of the tag with this name, creating it when no tag matches.
  async function ensureTag(name: string) {
    const key = (value: string) => value.normalize("NFC").toLowerCase();
    const match = (tag: Tag) => key(tag.name) === key(name);
    if (!tags.some(match)) {
      await library.saveTag(name);
      tags = await library.listTags();
    }
    const found = tags.find(match);
    if (!found) throw new Error("Tag not saved");
    return found.id;
  }

  // Frame 91: one row per tag with a box and its count, "New tag" + Create, then Done.
  async function editTags(id: string) {
    await cards.get(id)?.view.settled();
    const book = (await library.list()).find((entry) => entry.id === id);
    if (!book) return;
    const selected = new Set(book.tagIds);
    const others = (await library.list()).filter((entry) => entry.id !== id);
    let created = false;
    const { dialog, body } = modal(text("tags.heading"));
    dialog.classList.add("tags-dialog");
    const list = node("div", undefined, "book-tag-list");
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", text("tags.heading"));
    const countOf = (tagId: number) =>
      others.filter(({ tagIds }) => tagIds.includes(tagId)).length + (selected.has(tagId) ? 1 : 0);
    function renderList() {
      list.replaceChildren();
      for (const { id: tagId, name } of tags) {
        const row = node("label", undefined, "book-tag-row");
        const check = node("input");
        check.type = "checkbox";
        check.checked = selected.has(tagId);
        const count = node("span", undefined, "book-tag-count");
        const showCount = () => {
          const n = countOf(tagId);
          // The frame shows the bare number; the full phrase stays for screen readers.
          count.textContent = number.format(n);
          check.setAttribute(
            "aria-description",
            text(n === 1 ? "tags.countOne" : "tags.count").replace("{n}", number.format(n)),
          );
        };
        check.addEventListener("change", () => {
          if (check.checked) selected.add(tagId);
          else selected.delete(tagId);
          showCount();
        });
        showCount();
        count.setAttribute("aria-hidden", "true");
        row.append(check, node("span", name, "book-tag-name"), count);
        list.append(row);
      }
      list.hidden = !tags.length;
    }
    renderList();
    const create = node("div", undefined, "book-tag-create");
    const newName = node("input");
    newName.placeholder = text("tags.newField");
    newName.setAttribute("aria-label", text("tags.newField"));
    newName.enterKeyHint = "done";
    const createButton = button(
      text("common.create"),
      () => void addTag().catch(showIssue),
      "primary",
    );
    async function addTag() {
      const name = newName.value.trim();
      if (!name) {
        newName.focus();
        return;
      }
      createButton.disabled = true;
      try {
        selected.add(await ensureTag(name));
        created = true;
        newName.value = "";
        renderList();
        list.lastElementChild?.scrollIntoView({ block: "nearest" });
      } finally {
        createButton.disabled = false;
      }
    }
    newName.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      void addTag().catch(showIssue);
    });
    create.append(newName, createButton);
    const form = actions(
      text,
      dialog,
      "common.done",
      async () => {
        await library.edit(id, {
          title: book.title,
          author: book.author ?? null,
          tagIds: [...selected],
        });
        await refresh();
      },
      false,
      false,
    );
    form.prepend(list, create);
    body.append(node("p", book.title, "dialog-subtitle"), form);
    const closed = new Promise<string>((resolve) => {
      dialog.addEventListener("close", () => resolve(dialog.returnValue), { once: true });
    });
    dialog.showModal();
    // A tag created and then dismissed still exists, so the filter chips must learn about it.
    if ((await closed) !== "saved" && created) await refresh();
  }

  async function editBook(
    id: string,
    mode: "rename" | "import" = "rename",
    suggestion?: Promise<{ title?: string; author?: string }>,
  ) {
    // REV-X02: the import dialog opens at once, while the book is still being read.
    if (mode === "rename") await cards.get(id)?.view.settled();
    const book = (await library.list()).find((entry) => entry.id === id);
    if (!book) return;
    const { dialog, body, heading } = modal(text("title.heading"));
    const titleField = field(text("title.heading"), book.title, true);
    const author = field(text("title.author"), book.author ?? "");
    const options = tagEditor(new Set(book.tagIds), mode === "import" && !tags.length);
    const form = actions(text, dialog, "common.save", async () => {
      const title = titleField.input.value.trim();
      if (!title) throw new Error("Empty title");
      await library.edit(id, {
        title,
        author: author.input.value.trim() || null,
        tagIds: await options.save(),
      });
      await refresh();
    });
    const fields: HTMLElement[] = [titleField.wrapper, author.wrapper, options.editor];
    if (book.fileName) {
      fields.push(node("p", text("title.file").replace("{file}", book.fileName), "dialog-note"));
    }
    if (mode === "import") fields.push(node("p", text("title.cancelNote"), "dialog-note"));
    form.prepend(...fields);
    body.append(form);
    dialog.classList.add("title-dialog");
    const closed = new Promise<string>((resolve) => {
      dialog.addEventListener("close", () => resolve(dialog.returnValue), { once: true });
    });
    dialog.showModal();
    // Opening on the heading keeps the keyboard closed, so the whole dialog stays visible.
    heading.tabIndex = -1;
    heading.focus();
    if (suggestion) {
      // The first pages have 100 ms to name the book; a field the user touched stays theirs.
      const shown = { title: titleField.input.value, author: author.input.value };
      void within(suggestion).then((found) => {
        if (!dialog.open) return;
        if (found.title && titleField.input.value === shown.title)
          titleField.input.value = found.title;
        if (found.author && author.input.value === shown.author) author.input.value = found.author;
      });
    }
    if ((await closed) !== "saved" && mode === "import") await removeBook(id);
  }

  function confirmDelete(book: CatalogBook) {
    const { dialog, body } = modal(text("delete.title"));
    dialog.classList.add("delete-dialog");
    body.append(
      node("p", text("delete.body").replace("{title}", book.title)),
      actions(text, dialog, "common.delete", () => removeBook(book.id), true),
    );
    dialog.showModal();
  }

  async function showDetails(book: CatalogBook) {
    const saved = await library.read(book.id);
    if (!saved) return;
    const size = await fileSize(book.pdfPath);
    const { dialog, body } = modal(text("menu.details"));
    dialog.classList.add("details-dialog");
    const details = node("dl", undefined, "book-details");
    const row = (key: string, value: HTMLElement) => {
      const entry = node("div", undefined, "details-row");
      entry.append(node("dt", text(`details.${key}`)), value);
      details.append(entry);
    };
    const value = (content: string) => {
      const cell = node("dd");
      cell.append(node("span", content, "details-value"));
      return cell;
    };
    const tagValues = node("dd", undefined, "details-tags");
    for (const { id, name } of tagsFor(book)) {
      tagValues.append(
        button(
          name,
          () => {
            selectedTags.add(id);
            dialog.close();
            render();
          },
          "chip",
        ),
      );
    }
    // Order of frame 13: identity first, then the file facts, then reading state.
    const rows: [string, string | null | undefined][] = [
      ["title", book.title],
      ["author", book.author],
      ["file", book.fileName ?? saved.book?.source.fileName],
      ["language", languageName(locale, saved.book?.metadata.language)],
      ["tags", null],
      ["pages", book.pageCount ? number.format(book.pageCount) : null],
      ["size", size === null ? null : megabytes(locale, size)],
      ["added", book.addedAt ? shortDate(locale, book.addedAt * 1000) : null],
      ["progress", percent.format(book.progress / 100)],
    ];
    for (const [key, content] of rows) {
      if (key === "tags") {
        if (tagValues.childElementCount) row(key, tagValues);
      } else if (content) row(key, value(content));
    }
    body.append(
      details,
      button(text("common.close"), () => dialog.close(), "details-close"),
    );
    dialog.showModal();
    startMarquees(details);
  }

  // A value wider than its cell scrolls back and forth, so it never leaves the dialog.
  function startMarquees(details: HTMLElement) {
    for (const span of details.querySelectorAll<HTMLElement>(".details-value")) {
      const cell = span.parentElement;
      if (!cell) continue;
      const overflow = span.scrollWidth - cell.clientWidth;
      if (overflow <= 1) continue;
      cell.classList.add("marquee");
      cell.style.setProperty("--marquee-shift", `${-Math.ceil(overflow)}px`);
      cell.style.setProperty("--marquee-time", `${Math.max(4, overflow / 20).toFixed(1)}s`);
    }
  }

  // Frame 92: one card row per tag with its book count, pencil and bin, then the hint and New tag.
  async function manageTags(host: HTMLElement) {
    await refresh();
    const list = node("div", undefined, "settings-group tag-manager-list");
    list.setAttribute("role", "list");
    const create = button(text("tags.newBtn"), () => tagDialog(), "primary tag-manager-new");
    host.replaceChildren(list, node("p", text("tags.deleteHint"), "tag-manager-hint"), create);
    const changed = async () => {
      await refresh();
      redraw();
    };
    function tagDialog(tag?: Tag) {
      const editor = modal(text(tag ? "menu.rename" : "tags.newBtn"));
      editor.dialog.classList.add("title-dialog", "tag-name-dialog");
      const name = field(text("tags.nameField"), tag?.name, true);
      name.input.autocomplete = "off";
      const form = actions(text, editor.dialog, tag ? "common.save" : "common.create", async () => {
        if (!name.input.value.trim()) throw new Error("Empty tag");
        await library.saveTag(name.input.value, tag?.id);
        await changed();
      });
      form.prepend(name.wrapper);
      editor.body.append(form);
      editor.dialog.showModal();
      name.input.focus();
    }
    // Same card as the book delete dialog (frame 11): title, muted note, Cancel and Delete.
    function confirmRemove(tag: Tag) {
      const { dialog, body } = modal(text("tags.deleteTitle").replace("{name}", tag.name));
      dialog.classList.add("delete-dialog");
      body.append(
        node("p", text("tags.deleteHint")),
        actions(
          text,
          dialog,
          "common.delete",
          async () => {
            await library.removeTag(tag.id);
            await changed();
          },
          true,
        ),
      );
      dialog.showModal();
    }
    const rowIcon = (label: string, path: string, action: () => void) => {
      const control = icon(label, "", action, "icon tag-manager-icon");
      control.append(vectorIcon(path));
      return control;
    };
    function redraw() {
      list.replaceChildren();
      list.hidden = !tags.length;
      for (const tag of tags) {
        const count = books.filter(({ tagIds }) => tagIds.includes(tag.id)).length;
        const row = node("div", undefined, "settings-row tag-manager-row");
        row.setAttribute("role", "listitem");
        row.append(
          node("span", tag.name, "settings-row-text"),
          node(
            "span",
            text(count === 1 ? "tags.countOne" : "tags.count").replace("{n}", number.format(count)),
            "tag-manager-count",
          ),
          rowIcon(
            text("tags.renameLabel").replace("{name}", tag.name),
            "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z",
            () => tagDialog(tag),
          ),
          rowIcon(
            text("tags.deleteLabel").replace("{name}", tag.name),
            "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
            () => confirmRemove(tag),
          ),
        );
        list.append(row);
      }
    }
    redraw();
  }

  return {
    addCard,
    refresh,
    editImported: (id: string, suggestion?: Promise<{ title?: string; author?: string }>) =>
      editBook(id, "import", suggestion),
    manageTags,
    tagCount: () => tags.length,
    feedback,
    settled: (id: string) => cards.get(id)?.view.settled(),
    /** REV-X03: stops the book's processing before it is deleted. */
    cancel: (id: string) => cards.get(id)?.view.cancel(),
    open(id: string) {
      clearFilters();
      const entry = cards.get(id);
      if (!entry) return;
      entry.card.scrollIntoView({ block: "nearest" });
      // The notice's Abrir opens the book that is already there, like a tap on its card.
      entry.view.open();
    },
  };
}
