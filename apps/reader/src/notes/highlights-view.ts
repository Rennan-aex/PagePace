// M3-T04: the Highlights screen of a book (TELAS-notas-config §2, frames 34-35), opened
// from the book's ⋮ or the PDF's ⋮. A screen over the library, closed by Voltar. "Ir para o
// trecho" opens the PDF over it, so leaving the PDF comes back here.
import type { Annotation } from "@pagepace/schema";
import { libraryTopography } from "../library/artwork";
import type { BookRecord, LibraryStorage } from "../library/storage";
import { button, icon, node, type Text, vectorIcon } from "../ui";
import { openAnnotationDialog } from "./annotation-dialog";
import { selectHighlights } from "./notes";

export interface HighlightsDeps {
  library: Pick<LibraryStorage, "listAnnotations" | "saveAnnotation" | "removeAnnotation">;
  text: Text;
  goTo(annotation: Annotation): void;
  changed(): void;
  /** Runs the listener after every change of annotations; returns the unsubscribe. */
  subscribe?(listener: () => void): () => void;
}

const PENCIL_PATH = "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z";

export async function openHighlights(
  record: Pick<BookRecord, "id" | "title">,
  deps: HighlightsDeps,
) {
  const { text } = deps;
  const number = new Intl.NumberFormat(document.documentElement.lang);
  const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const screen = node("section", undefined, "highlights-screen");
  screen.setAttribute("aria-label", text("hl.title"));
  const header = node("header", undefined, "settings-header tag-manager-header");
  const back = icon(text("common.back"), "", close, "icon tag-manager-back");
  back.append(vectorIcon("M19 12H5M11 6l-6 6 6 6"));
  const titles = node("div", undefined, "highlights-titles");
  const kicker = node("p", undefined, "settings-kicker highlights-kicker");
  titles.append(node("h1", text("hl.title")), kicker);
  header.append(libraryTopography(true), back, titles);

  const searchBox = node("div", undefined, "search-tools notes-search");
  const glyph = vectorIcon("M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z");
  glyph.classList.add("search-tool-glyph");
  const search = node("input", undefined, "search-input");
  search.type = "search";
  search.placeholder = text("notes.search");
  search.setAttribute("aria-label", search.placeholder);
  searchBox.append(glyph, search);
  const sheet = node("div", undefined, "notes-sheet");
  const empty = node("div", undefined, "library-message notes-empty");
  // Frame 37: a highlighter in the ring.
  const emptyIcon = node("span", undefined, "empty-icon");
  emptyIcon.append(
    vectorIcon("M9 11l-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"),
  );
  empty.append(emptyIcon, node("h2", text("hl.empty.title")), node("p", text("hl.empty.body")));
  const noResult = node("p", text("hl.noResult"), "notes-no-result");
  screen.append(header, searchBox, sheet, noResult, empty);

  let annotations: Annotation[] = [];
  search.addEventListener("input", render);

  function render() {
    const list = selectHighlights(annotations, search.value);
    const total = annotations.length;
    const count =
      total === 1 ? text("hl.countOne") : text("hl.count").replace("{n}", number.format(total));
    // Frame 37: with nothing highlighted, the kicker keeps only the book.
    kicker.textContent = total === 0 ? record.title : `${record.title} · ${count}`;
    empty.hidden = total !== 0;
    searchBox.hidden = total === 0;
    sheet.hidden = list.length === 0;
    noResult.hidden = total === 0 || list.length !== 0;
    sheet.replaceChildren(
      ...list.map((item) => {
        const row = button("", () => openItem(item), "notes-row highlights-row");
        const chip = node("span", undefined, `notes-chip hl-${item.color}`);
        chip.setAttribute("aria-hidden", "true");
        const page = node("span", undefined, "highlights-page");
        if (item.note !== undefined) {
          const pencil = vectorIcon(PENCIL_PATH);
          pencil.setAttribute("aria-hidden", "false");
          pencil.setAttribute("role", "img");
          pencil.setAttribute("aria-label", text("hl.hasNote"));
          page.append(pencil);
        }
        page.append(text("hl.pageShort").replace("{n}", number.format(item.page + 1)));
        row.append(chip, node("span", `“${item.quote}”`, "highlights-quote"), page);
        return row;
      }),
    );
  }

  function openItem(annotation: Annotation) {
    openAnnotationDialog({
      annotation,
      text,
      library: deps.library,
      // The screen stays open behind the PDF: Voltar there comes back to this list.
      goTo: (target) => deps.goTo(target),
      changed() {
        void refresh();
        deps.changed();
      },
    });
  }

  async function refresh() {
    annotations = await deps.library.listAnnotations(record.id).catch(() => annotations);
    render();
  }

  const onBack = (event: Event) => {
    // A screen opened over this one (the PDF on Windows) handles its own Voltar first.
    if (event.defaultPrevented || document.querySelector(".highlights-screen ~ section")) return;
    event.preventDefault();
    close();
  };

  let unsubscribe: (() => void) | undefined;

  function close() {
    unsubscribe?.();
    window.removeEventListener("pagepace-back", onBack);
    screen.remove();
    if (app) app.inert = false;
    returnFocus?.focus({ preventScroll: true });
  }

  // The library stays behind, out of reach of taps and focus, like the dynamic reader.
  const app = document.querySelector("main");
  await refresh();
  if (app) app.inert = true;
  window.addEventListener("pagepace-back", onBack);
  // Highlights changed in the PDF show up when the person comes back.
  unsubscribe = deps.subscribe?.(() => void refresh());
  document.body.append(screen);
  back.focus({ preventScroll: true });
  return { close };
}
