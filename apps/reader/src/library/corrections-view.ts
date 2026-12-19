// M3-T05: the text correction screen (A-032), opened from the book's ⋮. It lists the
// passages of the extracted text; a tap opens the actions of one passage: join with the
// next, split at a word, mark as heading or paragraph, take it out of the dynamic reader or
// give it back (REV-T06), and see the page in the original PDF. Every change is saved at once in the correction layer; Desfazer drops the last one.
import {
  applyOverlay,
  type Block,
  type Book,
  blockText,
  isOutOfDynamic,
  type Overlay,
} from "@pagepace/schema";
import { splitWords } from "@pagepace/segmenter";
import { button, icon, modal, node, type Text, toast, vectorIcon } from "../ui";
import {
  addCorrection,
  correctedBook,
  correctionCount,
  kindOp,
  mergeOps,
  roleOp,
  type SourcePassage,
  type Stamp,
  sourcePassage,
  splitOp,
  undoLast,
} from "./corrections";
import type { BookRecord } from "./storage";

export interface CorrectionsDeps {
  text: Text;
  /** The extracted Book (null without text) and the saved corrections. */
  load(): Promise<{ book: Book | null; overlay: Overlay }>;
  /** Saves the corrections; `before` and `after` are the corrected books around the change. */
  save(next: Overlay, before: Book, after: Book): Promise<void>;
  /**
   * "Ver original": the PDF at the passage, which flashes and stays underlined there.
   * `source` holds the extracted blocks behind the corrected one and, for a split, the
   * words where it starts or ends inside them (`sourcePassage`).
   */
  original(source: SourcePassage): void;
}

/** Rows added at a time, so a long book opens without building every passage. */
const BATCH = 120;

export async function openCorrections(
  record: Pick<BookRecord, "id" | "title">,
  deps: CorrectionsDeps,
) {
  const { text } = deps;
  const number = new Intl.NumberFormat(document.documentElement.lang);
  const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const screen = node("section", undefined, "highlights-screen corrections-screen");
  screen.setAttribute("aria-label", text("fix.title"));
  const header = node("header", undefined, "settings-header tag-manager-header");
  const back = icon(text("common.back"), "", close, "icon tag-manager-back");
  back.append(vectorIcon("M19 12H5M11 6l-6 6 6 6"));
  const titles = node("div", undefined, "highlights-titles");
  const kicker = node("p", undefined, "settings-kicker highlights-kicker");
  titles.append(node("h1", text("fix.title")), kicker);
  const undo = button(text("common.undo"), () => void undoLastCorrection(), "fix-undo");
  header.append(back, titles, undo);
  const hint = node("p", text("fix.hint"), "fix-hint");
  const sheet = node("div", undefined, "notes-sheet fix-sheet");
  const more = node("div", undefined, "fix-more");
  const empty = node("div", undefined, "library-message notes-empty");
  // Frame n04: the ring of the empty Highlights (frame 37).
  const emptyIcon = node("span", undefined, "empty-icon");
  emptyIcon.append(
    vectorIcon("M9 11l-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"),
  );
  empty.append(emptyIcon, node("h2", text("fix.empty.title")), node("p", text("fix.empty.body")));
  screen.append(header, hint, sheet, more, empty);

  const loaded = await deps.load();
  const raw = loaded.book;
  let overlay = loaded.overlay;
  let current = raw ? safeCorrected(raw, overlay) : null;
  let selected: string | null = null;
  let limit = BATCH;
  let busy = false;
  let sequence = 0;

  function safeCorrected(book: Book, layer: Overlay): Book {
    try {
      return correctedBook(book, layer);
    } catch {
      return book;
    }
  }

  function stamp(): Stamp {
    sequence += 1;
    return { id: `fix-${Date.now().toString(36)}-${sequence}`, at: new Date().toISOString() };
  }

  /** "1" or "1–2": a joined or split passage can cover more than one page. */
  function pages({ origin }: Block): string {
    const from = number.format(origin.pageFrom + 1);
    return origin.pageTo > origin.pageFrom ? `${from}–${number.format(origin.pageTo + 1)}` : from;
  }

  function kindLabel(block: Block): string {
    if (block.kind === "heading") return text("fix.kind.heading");
    if (block.kind === "paragraph") return text("fix.kind.paragraph");
    return text("fix.kind.other");
  }

  function render() {
    const count = correctionCount(overlay);
    const blocks = current?.blocks ?? [];
    const rows = blocks
      .map((block, index) => ({ block, index, content: blockText(block).trim() }))
      .filter(({ content }) => content.length > 0);
    // Frame n04: without text, the kicker keeps only the book and Desfazer goes away.
    kicker.textContent =
      rows.length === 0
        ? record.title
        : `${record.title} · ${
            count === 1
              ? text("fix.countOne")
              : text("fix.count").replace("{n}", number.format(count))
          }`;
    undo.hidden = rows.length === 0;
    undo.disabled = busy || overlay.ops.length === 0;
    empty.hidden = rows.length > 0;
    hint.hidden = sheet.hidden = rows.length === 0;
    sheet.replaceChildren(...rows.slice(0, limit).map((row) => passage(row, blocks.length)));
    more.hidden = rows.length <= limit;
  }

  function passage(
    { block, index, content }: { block: Block; index: number; content: string },
    total: number,
  ) {
    const row = node("div", undefined, "fix-row");
    const open = selected === block.id;
    const toggle = button(
      "",
      () => {
        selected = open ? null : block.id;
        render();
      },
      "notes-row fix-passage",
    );
    toggle.setAttribute("aria-expanded", String(open));
    const meta = node("span", undefined, "fix-meta");
    const out = isOutOfDynamic(block);
    const label = node("span", undefined, "fix-label");
    label.append(node("span", kindLabel(block), "fix-kind"));
    // Paratext (credits, printed contents, index, or taken out by the user) is not read.
    if (out) label.append(node("span", text("fix.outOfDynamic"), "fix-out"));
    meta.append(
      label,
      node("span", text("hl.pageShort").replace("{n}", pages(block)), "highlights-page"),
    );
    const words = node(
      "span",
      content,
      `fix-text${block.kind === "heading" ? " fix-heading" : ""}${out ? " fix-text-out" : ""}`,
    );
    const body = node("span", undefined, "notes-row-text");
    body.append(meta, words);
    toggle.append(body);
    row.append(toggle);
    if (!open) return row;

    const tools = node("div", undefined, "fix-actions");
    const merge = button(
      text("fix.merge"),
      () => void change(mergeOps(current as Book, index, stamp())),
    );
    merge.disabled = busy || index >= total - 1;
    const split = button(text("fix.split"), () => chooseSplit(block, index));
    split.disabled = busy || splitWords(blockText(block)).length < 2;
    const heading = block.kind === "heading";
    const mark = button(text(heading ? "fix.toParagraph" : "fix.toHeading"), () => {
      const op = kindOp(current as Book, index, heading ? "paragraph" : "heading", stamp());
      void change(op ? [op] : null);
    });
    mark.disabled = busy;
    const role = button(text(out ? "fix.toDynamic" : "fix.toOutOfDynamic"), () => {
      const op = roleOp(current as Book, index, out, stamp());
      void change(op ? [op] : null);
    });
    role.disabled = busy;
    const original = button(
      text("fix.original"),
      () =>
        deps.original(raw && current ? sourcePassage(raw, current, index) : { blocks: [block] }),
      "fix-original",
    );
    // An eye before the label (frame n02).
    original.prepend(
      vectorIcon(
        "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
      ),
    );
    tools.append(merge, split, mark, role, original);
    row.append(tools);
    return row;
  }

  function chooseSplit(block: Block, index: number) {
    const { dialog, body } = modal(text("fix.split.title"));
    const words = node("div", undefined, "fix-words");
    const content = blockText(block);
    splitWords(content).forEach((word, position) => {
      const choice = button(
        content.slice(word.start, word.end),
        () => {
          dialog.close();
          const op = splitOp(current as Book, index, word.start, stamp());
          void change(op ? [op] : null);
        },
        "fix-word",
      );
      // The first word already starts the paragraph.
      choice.disabled = position === 0;
      words.append(choice);
    });
    const footer = node("div", undefined, "form-actions");
    footer.append(button(text("common.cancel"), () => dialog.close()));
    body.append(node("p", text("fix.split.body")), words, footer);
    dialog.showModal();
  }

  async function commit(next: Overlay) {
    if (!raw || !current || busy) return;
    busy = true;
    render();
    try {
      const after = correctedBook(raw, next);
      await deps.save(next, current, after);
      overlay = next;
      current = after;
    } catch {
      toast(text("fix.failed"));
    } finally {
      busy = false;
      render();
    }
  }

  async function change(ops: Overlay["ops"] | null) {
    if (!ops || !raw || !current) return;
    const next = addCorrection(overlay, ops);
    // A correction that does not apply on the current text is not saved at all.
    const { unapplied } = applyOverlay(raw, next);
    if (ops.some((op) => unapplied.includes(op))) {
      toast(text("fix.failed"));
      return;
    }
    await commit(next);
  }

  async function undoLastCorrection() {
    if (overlay.ops.length === 0) return;
    await commit(undoLast(overlay));
  }

  // More passages appear when the end of the list comes into view.
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    limit += BATCH;
    render();
  });
  observer.observe(more);

  const onBack = (event: Event) => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    close();
  };

  function close() {
    observer.disconnect();
    window.removeEventListener("pagepace-back", onBack);
    screen.remove();
    if (app) app.inert = false;
    returnFocus?.focus({ preventScroll: true });
  }

  // The library stays behind, out of reach of taps and focus, like the Highlights screen.
  const app = document.querySelector("main");
  render();
  if (app) app.inert = true;
  window.addEventListener("pagepace-back", onBack);
  document.body.append(screen);
  back.focus({ preventScroll: true });
  return { close };
}
