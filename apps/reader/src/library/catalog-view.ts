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
import { infoPanelSide } from "./pc-layout";
import { within } from "./quick-title";
import type { ReadingFlow } from "./reading-flow";
import type { BookRecord, CatalogBook, LibraryStorage, Tag } from "./storage";
import { mountTopography } from "./topography-motion";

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

// Icons of the PC book menu (frame PC 6), in the stroke style of the phone prototype.
const MENU_GLYPHS = {
  read: "M8 5l11 7-11 7z",
  highlights: "M9 11l-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4",
  tags: "M3 12V4h8l10 10-8 8zM7.5 8.5h.01",
  rename: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z",
  remove: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
} as const;

export function mountCatalog(
  host: HTMLElement,
  add: HTMLButtonElement,
  library: LibraryStorage,
  text: Text,
  removeBook: (id: string) => Promise<void>,
  flow: ReadingFlow,
) {
  const locale = document.documentElement.lang;
  // M5D-T05 (TELAS-pc §4): the Windows program has a library of its own shape.
  const pc = isDesktop();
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
  function openSort(anchor: HTMLElement, align: "start" | "end" = "end") {
    const menu = popover(
      anchor,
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
      { className: "sort-popover", gap: pc ? 4 : 16, align },
    );
    menu.tabIndex = -1;
    menu.focus({ preventScroll: true });
  }
  const sort = icon(text("sort.label"), "", () => openSort(sort), "icon search-sort");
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
  const clearResults = button(
    "",
    clearFilters,
    pc ? "library-no-results-action" : "primary library-no-results-action",
  );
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

  const pcKicker = node("span", undefined, "pc-kicker");
  const pcCount = node("span", undefined, "pc-filter-count");
  const pcCountLabel = node("span");
  pcCountLabel.setAttribute("role", "status");
  const pcClear = button(text("common.clear"), clearFilters, "pc-link");
  pcClear.setAttribute("aria-label", text("lib.clearFilters"));
  pcCount.append(pcCountLabel, pcClear);
  const pcTabs: HTMLButtonElement[] = [];
  const caret = () => {
    const graphic = vectorIcon("M6 9l6 6 6-6");
    graphic.classList.add("pc-caret");
    return graphic;
  };
  const tagsButton = button("", () => openTagFilter(), "pc-dropdown");
  const tagsBadge = node("b", undefined, "pc-dropdown-count");
  const tagGlyph = vectorIcon("M3 12V4h8l10 10-8 8zM7.5 8.5h.01");
  tagsButton.append(tagGlyph, node("span", text("title.tags")), tagsBadge, caret());
  tagsButton.setAttribute("aria-haspopup", "dialog");
  const sortButton = button("", () => openSort(sortButton, "start"), "pc-dropdown");
  const sortValue = node("span", undefined, "pc-dropdown-value");
  const sortIcon = vectorIcon("M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4");
  sortButton.append(
    sortIcon,
    node("span", `${text("sort.label")}:`, "pc-dropdown-key"),
    sortValue,
    caret(),
  );
  sortButton.setAttribute("aria-haspopup", "dialog");
  if (pc) {
    host.classList.add("pc-library");
    list.classList.add("pc-grid");
    const band = node("header", undefined, "pc-band");
    const bandArt = node("div", undefined, "pc-band-topography");
    bandArt.setAttribute("aria-hidden", "true");
    mountTopography(bandArt);
    const searchBox = node("label", undefined, "pc-search");
    searchBox.title = text("pc.tip")
      .replace("{name}", text("lib.searchBtn"))
      .replace("{key}", "Ctrl+F");
    const shortcut = node("kbd", "Ctrl+F");
    shortcut.setAttribute("aria-hidden", "true");
    searchBox.append(fieldGlyph, search, shortcut);
    band.append(bandArt, node("h1", text("set.group.library")), pcKicker, searchBox);
    const bar = node("div", undefined, "pc-filter-bar");
    const tabs = node("div", undefined, "pc-tabs");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", text("lib.searchBtn"));
    for (const status of [null, ...statuses]) {
      const tab = button(
        text(status ? `status.${status}` : "notes.all"),
        () => {
          filter.status = status;
          render();
        },
        "pc-tab",
      );
      tab.dataset.status = status ?? "";
      pcTabs.push(tab);
      tabs.append(tab);
    }
    bar.append(tabs, node("span", undefined, "pc-bar-space"), pcCount, tagsButton, sortButton);
    // Frame PC 12: the empty library is one drop target, with the ornament and the button.
    empty.classList.add("pc-empty");
    const emptyArt = node("div", undefined, "pc-empty-topography");
    emptyArt.setAttribute("aria-hidden", "true");
    mountTopography(emptyArt);
    const hint = empty.querySelector(".empty-library-hint");
    if (hint) hint.textContent = text("pc.dropHint");
    const emptyAdd = button("", () => add.click(), "primary pc-empty-add");
    const plus = vectorIcon("M12 5v14M5 12h14");
    emptyAdd.append(plus, node("span", text("lib.add")));
    empty.prepend(emptyArt);
    empty.append(emptyAdd);
    host.replaceChildren(band, bar, feedback, list, empty, noResults);
  }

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
      pc?: ReturnType<typeof pcCard>;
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
      () => void bookMenu(record.id, more, pc ? "start" : "end"),
      "icon book-card-menu",
    );
    card.append(cover, view.cardBody, more);
    const pcParts = pc ? pcCard(record.id, card, cover, view, more) : undefined;
    cards.set(record.id, { card, view, tag, tagLabel, tagCount, more, pc: pcParts });
  }

  // TELAS-pc §4 (card): a large cover with the title set in type until thumbnails exist; a
  // click slides the information out beside the cover, over the next cards, so the row never
  // jumps; Enter or a double click opens the book; the right button is the ⋮ menu.
  let openInfo: { card: HTMLElement; info: HTMLElement } | null = null;
  function closeInfo() {
    if (!openInfo) return;
    openInfo.card.classList.remove("info-open");
    openInfo = null;
  }
  function toggleInfo(card: HTMLElement, info: HTMLElement, fill: () => void) {
    if (openInfo?.card === card) {
      closeInfo();
      return;
    }
    closeInfo();
    fill();
    const cover = card.querySelector(".book-cover")?.getBoundingClientRect();
    const grid = list.getBoundingClientRect();
    if (cover) {
      const side = infoPanelSide(
        cover.left - grid.left,
        cover.right - grid.left,
        info.getBoundingClientRect().width,
        grid.width,
      );
      card.classList.toggle("info-left", side === "left");
    }
    card.classList.add("info-open");
    openInfo = { card, info };
  }
  if (pc) {
    document.addEventListener(
      "pointerdown",
      (event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (openInfo && target && !openInfo.card.contains(target) && !target.closest("dialog")) {
          closeInfo();
        }
      },
      true,
    );
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape" || !openInfo || document.querySelector("dialog[open]")) return;
        event.preventDefault();
        const entry = openInfo.card.querySelector<HTMLElement>(".book-entry");
        closeInfo();
        entry?.focus();
      },
      true,
    );
  }

  /** Opens the book menu at the pointer (right button) instead of under the ⋮ button. */
  async function menuAt(id: string, x: number, y: number) {
    const anchor = node("span", undefined, "pc-pointer-anchor");
    anchor.style.left = `${x}px`;
    anchor.style.top = `${y}px`;
    document.body.append(anchor);
    try {
      await bookMenu(id, anchor, "start");
    } finally {
      anchor.remove();
    }
  }

  function moveFocus(from: HTMLElement, key: string) {
    const entries = [...list.querySelectorAll<HTMLElement>(".book-card:not([hidden]) .book-entry")];
    const index = entries.indexOf(from);
    if (index < 0) return;
    let next: HTMLElement | undefined;
    if (key === "ArrowLeft") next = entries[index - 1];
    else if (key === "ArrowRight") next = entries[index + 1];
    else {
      const here = from.getBoundingClientRect();
      const down = key === "ArrowDown";
      const rows = entries.filter((entry) => {
        const box = entry.getBoundingClientRect();
        return down ? box.top > here.bottom - 1 : box.bottom < here.top + 1;
      });
      const rowTop = down
        ? Math.min(...rows.map((entry) => entry.getBoundingClientRect().top))
        : Math.max(...rows.map((entry) => entry.getBoundingClientRect().top));
      const row = rows.filter((entry) => Math.abs(entry.getBoundingClientRect().top - rowTop) < 2);
      next = row.sort(
        (a, b) =>
          Math.abs(a.getBoundingClientRect().left - here.left) -
          Math.abs(b.getBoundingClientRect().left - here.left),
      )[0];
    }
    if (!next) return;
    next.focus();
    next.scrollIntoView({ block: "nearest" });
  }

  function pcCard(
    id: string,
    card: HTMLElement,
    cover: HTMLElement,
    view: ReturnType<typeof makeBook>,
    more: HTMLButtonElement,
  ) {
    card.classList.add("pc-card");
    const art = node("div", undefined, "pc-cover-art");
    const coverTitle = node("span", undefined, "pc-cover-title");
    const coverAuthor = node("span", undefined, "pc-cover-author");
    art.append(coverTitle, node("i", undefined, "pc-cover-rule"), coverAuthor);
    const bar = node("span", undefined, "pc-cover-progress");
    const fillBar = node("i");
    bar.append(fillBar);
    cover.append(art, bar, more);
    const info = node("div", undefined, "pc-info");
    const panel = node("div", undefined, "pc-info-panel");
    const infoTitle = node("p", undefined, "pc-info-title");
    const infoMeta = node("p", undefined, "pc-info-meta");
    const facts = node("dl", undefined, "pc-info-facts");
    const find = () => books.find((book) => book.id === id);
    const read = button(
      text("pc.read"),
      () => {
        closeInfo();
        view.open();
      },
      "primary",
    );
    const details = button(text("menu.details"), () => {
      const book = find();
      if (book) void showDetails(book).catch(showIssue);
    });
    const remove = button(
      text("common.remove"),
      () => {
        const book = find();
        if (book) confirmDelete(book);
      },
      "danger",
    );
    const infoMore = icon(
      text("card.more"),
      "⋮",
      () => void bookMenu(id, infoMore),
      "icon pc-info-more",
    );
    const infoActions = node("div", undefined, "pc-info-actions");
    infoActions.append(read, details, remove, infoMore);
    panel.append(infoTitle, infoMeta, facts, infoActions);
    info.append(panel);
    const row = node("div", undefined, "pc-cover-row");
    row.append(cover, info);
    card.replaceChildren(row, view.cardBody);
    let current: { book: CatalogBook; names: string[] } | null = null;
    function fill() {
      const book = find() ?? current?.book;
      if (!book) return;
      const broken = cover.classList.contains("ghost");
      infoTitle.textContent = book.title;
      infoMeta.textContent = book.author ?? card.querySelector(".book-meta")?.textContent ?? "";
      facts.replaceChildren();
      const fact = (key: string, value: string) => {
        if (!value) return;
        facts.append(node("dt", text(`details.${key}`)), node("dd", value));
      };
      if (!broken) {
        if (book.pageCount) fact("pages", number.format(book.pageCount));
        fact(
          "progress",
          book.progress >= 100
            ? text("status.done")
            : book.progress <= 0
              ? text("status.notStarted")
              : percent.format(book.progress / 100),
        );
        fact("tags", (current?.names ?? []).join(", "));
        if (book.addedAt) fact("added", shortDate(locale, book.addedAt * 1000));
      }
      read.hidden = broken;
      details.hidden = broken;
      remove.hidden = !broken;
    }
    const insideControl = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest("button, .pc-info"));
    card.addEventListener(
      "click",
      (event) => {
        if (insideControl(event.target)) return;
        event.stopPropagation();
        toggleInfo(card, info, fill);
      },
      true,
    );
    card.addEventListener("dblclick", (event) => {
      if (insideControl(event.target)) return;
      closeInfo();
      view.open();
    });
    card.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      void menuAt(id, event.clientX, event.clientY);
    });
    card.addEventListener(
      "keydown",
      (event) => {
        const target = event.target instanceof HTMLElement ? event.target : null;
        if (!target?.classList.contains("book-entry")) return;
        const stop = () => {
          event.preventDefault();
          event.stopPropagation();
        };
        if (event.key === " ") {
          stop();
          toggleInfo(card, info, fill);
        } else if (event.key === "F2") {
          stop();
          void editBook(id).catch(showIssue);
        } else if (event.key === "Delete") {
          stop();
          const book = find();
          if (book) confirmDelete(book);
        } else if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
          stop();
          void bookMenu(id, more);
        } else if (event.key.startsWith("Arrow")) {
          stop();
          moveFocus(target, event.key);
        }
      },
      true,
    );
    return {
      update(book: CatalogBook, names: string[]) {
        current = { book, names };
        coverTitle.textContent = book.title;
        coverAuthor.textContent = book.author ?? "";
        fillBar.style.inlineSize = `${Math.max(0, Math.min(100, book.progress))}%`;
        card.title = book.title;
      },
    };
  }

  function openTagFilter() {
    const rows = tags.map(({ id, name }) => {
      const row = node("label", undefined, "pc-tag-row");
      const check = node("input");
      check.type = "checkbox";
      check.checked = selectedTags.has(id);
      check.addEventListener("change", () => {
        if (check.checked) selectedTags.add(id);
        else selectedTags.delete(id);
        render();
      });
      const count = books.filter(({ tagIds }) => tagIds.includes(id)).length;
      row.append(
        check,
        node("span", name, "pc-tag-name"),
        node("span", number.format(count), "pc-tag-count"),
      );
      return row;
    });
    const manage = button(
      "",
      () => document.dispatchEvent(new CustomEvent("pagepace:manage-tags")),
      "pc-tag-manage",
    );
    const manageGlyph = node("span", undefined, "pc-menu-glyph");
    manageGlyph.setAttribute("aria-hidden", "true");
    manageGlyph.append(vectorIcon(MENU_GLYPHS.tags));
    manage.append(manageGlyph, node("span", text("tags.manage"), "pc-menu-label"));
    const menu = popover(tagsButton, text("title.tags"), [...rows, popoverDivider(), manage], {
      className: "pc-tag-popover",
      gap: 4,
      align: "start",
    });
    menu.tabIndex = -1;
    menu.focus({ preventScroll: true });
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

    if (pc) {
      closeInfo();
      const total = isEmpty
        ? text("lib.countEmpty")
        : text(books.length === 1 ? "lib.countOne" : "lib.count").replace(
            "{n}",
            number.format(books.length),
          );
      pcKicker.textContent = total;
      pcCount.hidden = isEmpty || !active;
      pcCountLabel.textContent = text("lib.filtered")
        .replace("{n}", number.format(selected.length))
        .replace("{m}", number.format(books.length));
      for (const tab of pcTabs) {
        tab.setAttribute("aria-pressed", String((tab.dataset.status || null) === filter.status));
      }
      tagsButton.hidden = !tags.length;
      tagsBadge.textContent = selectedTags.size ? number.format(selectedTags.size) : "";
      tagsButton.classList.toggle("active", selectedTags.size > 0);
      sortValue.textContent = text(`sort.${filter.order}`);
      host.querySelector(".pc-band")?.toggleAttribute("hidden", false);
      host.querySelector(".pc-filter-bar")?.toggleAttribute("hidden", isEmpty);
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
      entry.pc?.update(book, names);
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

  // A menu row: plain on the phone; on the PC with an icon column and the shortcut at the right.
  function menuEntry(
    label: string,
    action: () => void,
    { glyph, key, className }: { glyph?: string; key?: string; className?: string },
  ) {
    const entry = button(pc ? "" : label, action, className);
    if (!pc) return entry;
    const mark = node("span", undefined, "pc-menu-glyph");
    mark.setAttribute("aria-hidden", "true");
    if (glyph) mark.append(vectorIcon(glyph));
    entry.append(mark, node("span", label, "pc-menu-label"));
    if (key) {
      const hint = node("span", key, "pc-menu-key");
      hint.setAttribute("aria-hidden", "true");
      entry.append(hint);
      entry.setAttribute("aria-keyshortcuts", key);
    }
    return entry;
  }

  let menuOpening = false;
  async function bookMenu(id: string, anchor: HTMLElement, align: "start" | "end" = "end") {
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
        // Frame PC 6: on the PC the menu starts with Ler and shows icons and shortcuts.
        ...(pc
          ? [
              menuEntry(text("pc.read"), () => later(() => cards.get(id)?.view.open()), {
                glyph: MENU_GLYPHS.read,
                key: "Enter",
              }),
            ]
          : []),
        ...(ocr ? [button(ocr.label, () => later(ocr.run)), popoverDivider()] : []),
        ...(reading.length > 0 ? [...reading, popoverDivider()] : []),
        menuEntry(text("menu.highlights"), () => later(() => void flow.showHighlights(book)), {
          glyph: MENU_GLYPHS.highlights,
        }),
        menuEntry(text("tags.heading"), () => later(() => void editTags(id).catch(showIssue)), {
          glyph: MENU_GLYPHS.tags,
        }),
        menuEntry(text("menu.rename"), () => later(() => void editBook(id).catch(showIssue)), {
          glyph: MENU_GLYPHS.rename,
          key: "F2",
        }),
        menuEntry(
          text("menu.details"),
          () => later(() => void showDetails(book).catch(showIssue)),
          {},
        ),
        // Corrections need the extracted text (M3-T05, A-032); last before Excluir (frame n14).
        ...(book.pageCount > 0
          ? [
              menuEntry(
                text("menu.fixText"),
                () => later(() => void flow.openCorrections(book)),
                {},
              ),
            ]
          : []),
        popoverDivider(),
        menuEntry(text("common.delete"), () => later(() => confirmDelete(book)), {
          glyph: MENU_GLYPHS.remove,
          key: "Delete",
          className: "danger-text",
        }),
      ],
      // Frame 7 opens the menu just below the three dots, over the lower edge of the button.
      { className: "book-popover", gap: pc ? 2 : -8, align },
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
    if (mode === "import")
      fields.push(node("p", text(pc ? "pc.cancelNote" : "title.cancelNote"), "dialog-note"));
    form.prepend(...fields);
    if (pc) {
      // TELAS-pc §4: the cover at the left, the fields at the right; the typeset cover follows
      // what is typed, the same cover the grid will show.
      const cover = node("div", undefined, "pc-title-cover");
      cover.setAttribute("aria-hidden", "true");
      const coverTitle = node("span", undefined, "pc-cover-title");
      const coverAuthor = node("span", undefined, "pc-cover-author");
      cover.append(coverTitle, node("i", undefined, "pc-cover-rule"), coverAuthor);
      const follow = () => {
        coverTitle.textContent = titleField.input.value;
        coverAuthor.textContent = author.input.value;
      };
      follow();
      titleField.input.addEventListener("input", follow);
      author.input.addEventListener("input", follow);
      dialog.addEventListener("pagepace-suggested", follow);
      const columns = node("div", undefined, "pc-title-columns");
      columns.append(cover, form);
      body.append(columns);
    } else {
      body.append(form);
    }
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
        dialog.dispatchEvent(new Event("pagepace-suggested"));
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
