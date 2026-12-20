// M5D-T06 (TELAS-pc §6, frames PC 25, 26 and 30): the panel at the right of the PDF viewer of
// the Windows program, with the tabs Sumário, Destaques and Notas. It replaces the sheets of
// the phone. A click on a line leads to its page; the pointer on a line rings its mark.
import type { HighlightStyle } from "@pagepace/schema";
import { button, icon, node, vectorIcon } from "../ui";
import {
  currentOutlineRow,
  type DesktopMark,
  type OutlineRow,
  panelWidth,
  readingOrder,
} from "./desktop-viewer-geometry";
import type { PcViewerLabels, PdfViewerOptions } from "./pdf-viewer-android";

export type PanelTab = "toc" | "highlights" | "notes";

const TABS: PanelTab[] = ["toc", "highlights", "notes"];
const CLOSE_PATH = "M6 6l12 12M18 6L6 18";
const TAB_KEY = "pagepace.pdfPanel";
const WIDTH_KEY = "pagepace.pdfPanelWidth";

export interface PanelHost {
  labels: PdfViewerOptions["labels"];
  pc: PcViewerLabels;
  marks(): readonly DesktopMark[];
  outline(): Promise<OutlineRow[]>;
  /** The page at the top of the screen, from 0. */
  page(): number;
  goToPage(page: number): void;
  goToMark(mark: DesktopMark): void;
  /** Rings the mark on the page while the pointer rests on its line (frame PC 26). */
  ring(id: string | undefined): void;
  styleLabel(style: HighlightStyle): string;
  /** The panel opened, closed or changed width: the pages fit again. */
  resized(): void;
  /** The panel closed or left the Notas tab with a note being written. */
  leaveNote(): void;
}

export class SidePanel {
  readonly element = node("aside", undefined, "pdfv-panel");
  private readonly tabs = node("div", undefined, "pdfv-tabs");
  private readonly body = node("div", undefined, "pdfv-panel-body");
  private readonly buttons = new Map<PanelTab, HTMLButtonElement>();
  private tab: PanelTab;
  private rows?: Promise<OutlineRow[]>;
  private draft?: HTMLElement;
  private currentRow = -1;

  constructor(private readonly host: PanelHost) {
    const saved = localStorage.getItem(TAB_KEY);
    this.tab = TABS.includes(saved as PanelTab) ? (saved as PanelTab) : "toc";
    this.element.hidden = saved === null || saved === "";
    this.element.style.inlineSize = `${panelWidth(Number(localStorage.getItem(WIDTH_KEY) ?? 340))}px`;
    const grip = node("div", undefined, "pdfv-grip");
    grip.setAttribute("aria-hidden", "true");
    this.grip(grip);
    this.tabs.setAttribute("role", "tablist");
    const names: Record<PanelTab, string> = {
      toc: host.pc.toc,
      highlights: host.labels.highlights,
      notes: host.pc.notes,
    };
    for (const tab of TABS) {
      const control = button(names[tab], () => this.open(tab), "pdfv-tab");
      control.setAttribute("role", "tab");
      control.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        event.stopPropagation();
        const step = event.key === "ArrowRight" ? 1 : -1;
        const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length] ?? "toc";
        this.open(next);
        this.buttons.get(next)?.focus();
      });
      this.buttons.set(tab, control);
      this.tabs.append(control);
    }
    const close = icon(
      host.labels.close,
      "",
      () => this.close(),
      "icon pdfv-icon pdfv-panel-close",
    );
    close.title = host.labels.close;
    close.append(vectorIcon(CLOSE_PATH));
    this.tabs.append(node("span", undefined, "pdfv-tabs-space"), close);
    this.body.setAttribute("role", "tabpanel");
    this.element.append(grip, this.tabs, this.body);
  }

  /** Fills the panel left open last time, once the PDF is there. */
  show() {
    if (this.isOpen) this.render();
  }

  get isOpen() {
    return !this.element.hidden;
  }

  get current() {
    return this.tab;
  }

  open(tab: PanelTab = this.tab) {
    if (this.tab === "notes" && tab !== "notes") this.host.leaveNote();
    this.tab = tab;
    const opening = this.element.hidden;
    this.element.hidden = false;
    localStorage.setItem(TAB_KEY, tab);
    this.render();
    if (opening) this.host.resized();
  }

  close() {
    if (this.element.hidden) return;
    if (this.tab === "notes") this.host.leaveNote();
    this.element.hidden = true;
    localStorage.setItem(TAB_KEY, "");
    this.host.ring(undefined);
    this.host.resized();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  /** The note editor at the top of the Notas tab (frame PC 30), or none. */
  setDraft(editor: HTMLElement | undefined) {
    this.draft = editor;
    if (this.tab === "notes" && this.isOpen) this.render();
  }

  /** The marks changed: the lists follow (the editor keeps its focus). */
  refresh() {
    if (!this.isOpen || this.tab === "toc") return;
    this.render();
  }

  /** The reader moved: the current line of the contents follows. */
  pageChanged(page: number) {
    if (!this.isOpen || this.tab !== "toc") return;
    void this.rows?.then((rows) => {
      const row = currentOutlineRow(rows, page);
      if (row === this.currentRow) return;
      this.currentRow = row;
      for (const [index, line] of this.body.querySelectorAll(".pdfv-toc-row").entries())
        line.classList.toggle("pdfv-on", index === row);
    });
  }

  private render() {
    for (const [tab, control] of this.buttons) {
      control.setAttribute("aria-selected", String(tab === this.tab));
      control.tabIndex = tab === this.tab ? 0 : -1;
    }
    this.host.ring(undefined);
    if (this.tab === "toc") this.renderToc();
    else if (this.tab === "highlights") this.renderHighlights();
    else this.renderNotes();
  }

  private renderToc() {
    this.rows ??= this.host.outline().catch(() => []);
    const rows = this.rows;
    this.body.replaceChildren();
    void rows.then((list) => {
      if (this.tab !== "toc" || this.rows !== rows) return;
      if (list.length === 0) {
        this.body.replaceChildren(node("p", this.host.pc.tocEmpty, "pdfv-panel-empty"));
        return;
      }
      this.currentRow = currentOutlineRow(list, this.host.page());
      const lines = list.map((row, index) => {
        const line = button("", () => this.host.goToPage(row.page), "pdfv-toc-row");
        line.classList.add(`pdfv-level-${row.level}`);
        if (index === this.currentRow) line.classList.add("pdfv-on");
        line.title = row.title;
        line.append(
          node("span", row.title, "pdfv-toc-title"),
          node("span", String(row.page + 1), "pdfv-toc-page"),
        );
        return line;
      });
      this.body.replaceChildren(this.list(lines));
    });
  }

  private renderHighlights() {
    const { pc } = this.host;
    const marks = readingOrder(this.host.marks());
    if (marks.length === 0) {
      this.body.replaceChildren(node("p", pc.highlightsEmpty, "pdfv-panel-empty"));
      return;
    }
    const lines = marks.map((mark) =>
      this.item(mark, [
        pc.page.replace("{n}", String(mark.page + 1)),
        mark.noteText !== undefined ? pc.hasNote : this.host.styleLabel(mark.style),
      ]),
    );
    this.body.replaceChildren(this.list(lines));
  }

  private renderNotes() {
    const { pc } = this.host;
    const parts: HTMLElement[] = [];
    if (this.draft) parts.push(this.draft);
    const notes = readingOrder(this.host.marks().filter((mark) => mark.noteText !== undefined));
    if (notes.length > 0)
      parts.push(
        this.list(
          notes.map((mark) =>
            this.item(mark, [pc.page.replace("{n}", String(mark.page + 1))], mark.noteText),
          ),
        ),
      );
    else if (!this.draft) parts.push(node("p", pc.notesEmpty, "pdfv-panel-empty"));
    // Moving the editor would take the focus away from the note being written.
    if (this.draft && this.draft.parentElement === this.body) {
      for (const child of [...this.body.children]) if (child !== this.draft) child.remove();
      this.body.append(...parts.slice(1));
    } else this.body.replaceChildren(...parts);
  }

  private item(mark: DesktopMark, meta: string[], note?: string) {
    const line = button("", () => this.host.goToMark(mark), `pdfv-item hl-${mark.color}`);
    line.dataset.id = mark.id;
    line.append(node("span", mark.quote, "pdfv-item-quote"));
    if (note !== undefined) line.append(node("span", note, "pdfv-item-note"));
    line.append(node("span", meta.join(" · "), "pdfv-item-meta"));
    line.addEventListener("pointerenter", () => this.host.ring(mark.id));
    line.addEventListener("pointerleave", () => this.host.ring(undefined));
    line.addEventListener("focus", () => this.host.ring(mark.id));
    line.addEventListener("blur", () => this.host.ring(undefined));
    return line;
  }

  /** A list whose lines move with ↑ and ↓ (TELAS-pc §10). */
  private list(lines: HTMLElement[]) {
    const list = node("div", undefined, "pdfv-panel-list");
    list.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const index = lines.indexOf(document.activeElement as HTMLElement);
      if (index < 0) return;
      event.preventDefault();
      event.stopPropagation();
      lines[
        Math.min(lines.length - 1, Math.max(0, index + (event.key === "ArrowDown" ? 1 : -1)))
      ]?.focus();
    });
    list.append(...lines);
    return list;
  }

  /** The left edge of the panel changes its width by drag (DESIGN-pc §6). */
  private grip(grip: HTMLElement) {
    grip.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      grip.setPointerCapture(event.pointerId);
      const right = this.element.getBoundingClientRect().right;
      const move = (next: PointerEvent) => {
        this.element.style.inlineSize = `${panelWidth(right - next.clientX)}px`;
        this.host.resized();
      };
      const end = () => {
        grip.removeEventListener("pointermove", move);
        localStorage.setItem(WIDTH_KEY, String(Math.round(this.element.offsetWidth)));
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", end, { once: true });
      grip.addEventListener("pointercancel", end, { once: true });
    });
  }
}
