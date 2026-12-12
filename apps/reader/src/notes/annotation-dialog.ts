// M3-T04: the dialog of a note or highlight opened from the Notes tab or the Highlights
// screen (TELAS-notas-config §§1-2, frames 31 and 35).
import { type Annotation, HIGHLIGHT_COLORS, type HighlightColor } from "@pagepace/schema";
import { shortDate } from "../library/details-format";
import type { LibraryStorage } from "../library/storage";
import { button, icon, modal, node, type Text, toast, vectorIcon } from "../ui";

export interface AnnotationDialogOptions {
  annotation: Annotation;
  /** "Livro · pág. N" in the Notes tab; "Pág. N" on the book's Highlights screen. */
  bookTitle?: string;
  text: Text;
  library: Pick<LibraryStorage, "saveAnnotation" | "removeAnnotation">;
  /** Called after each saved change, removal or undo. */
  changed(): void;
  /** "Ir para o trecho": opens the PDF at the annotation (A-019). */
  goTo(annotation: Annotation): void;
}

const AUTOSAVE_MS = 600;

/** "18 nov 2026 · 21:05" pieces in the app language. */
export function dateParts(iso: string): { date: string; time: string } {
  const locale = document.documentElement.lang || "pt-BR";
  const time = Date.parse(iso);
  return {
    date: shortDate(locale, time),
    time: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(time),
  };
}

function dated(template: string, iso: string): string {
  const { date, time } = dateParts(iso);
  return template.replace("{date}", date).replace("{time}", time);
}

/**
 * Opens the dialog. A note is edited in place and saved by itself; a blank note keeps the
 * last saved text (LACUNAS 2026-12-12). Excluir removes at once with a 5 s Desfazer.
 */
export function openAnnotationDialog(options: AnnotationDialogOptions) {
  const { text, library } = options;
  let current = options.annotation;
  const isNote = current.note !== undefined;
  const { dialog, body, heading } = modal(text(isNote ? "sel.note" : "sel.highlight"));
  dialog.classList.add("annotation-dialog");
  heading.hidden = true;
  const close = icon(text("common.close"), "", () => dialog.close(), "icon annotation-close");
  close.append(vectorIcon("M6 6l12 12M18 6L6 18"));
  const page = text("hl.page").replace("{n}", String(current.page + 1));
  const context = options.bookTitle
    ? text("notes.context")
        .replace("{book}", options.bookTitle)
        .replace("{n}", String(current.page + 1))
    : page;
  const quote = node("blockquote", current.quote, "annotation-quote");
  const dates = node("p", undefined, "annotation-dates");
  let pending: number | undefined;
  let saving: Promise<void> = Promise.resolve();

  function showDates() {
    const parts = isNote
      ? [
          dated(text("note.created"), current.createdAt),
          ...(current.updatedAt !== current.createdAt
            ? [dated(text("note.edited"), current.updatedAt)]
            : []),
          text("note.autosaved"),
        ]
      : [dated(text("hl.on"), current.createdAt)];
    dates.textContent = parts.join(" · ");
  }

  function save(next: Annotation) {
    current = next;
    showDates();
    saving = saving.then(() => library.saveAnnotation(next)).then(options.changed, () => undefined);
    return saving;
  }

  const field = node("textarea", undefined, "annotation-note");
  field.setAttribute("aria-label", text("sel.note"));
  field.value = current.note ?? "";
  function saveNote() {
    window.clearTimeout(pending);
    pending = undefined;
    const value = field.value;
    if (!isNote || value.trim() === "" || value === current.note) return;
    void save({ ...current, note: value, updatedAt: new Date().toISOString() });
  }
  field.addEventListener("input", () => {
    window.clearTimeout(pending);
    pending = window.setTimeout(saveNote, AUTOSAVE_MS);
  });

  const colors = node("div", undefined, "annotation-colors");
  colors.setAttribute("role", "radiogroup");
  colors.setAttribute("aria-label", text("hl.color"));
  const dots = HIGHLIGHT_COLORS.map((color, index) => {
    const dot = button("", () => pick(color), `annotation-color hl-${color}`);
    dot.setAttribute("role", "radio");
    // "Cor de destaque 1" … "5": the catalogue has no colour names.
    dot.setAttribute("aria-label", `${text("hl.color")} ${index + 1}`);
    return dot;
  });
  colors.append(...dots);
  function showColor() {
    dots.forEach((dot, index) => {
      dot.setAttribute("aria-checked", String(HIGHLIGHT_COLORS[index] === current.color));
    });
  }
  function pick(color: HighlightColor) {
    if (color === current.color) return;
    saveNote();
    void save({ ...current, color, updatedAt: new Date().toISOString() });
    showColor();
  }

  const remove = button(
    text("common.delete"),
    () => {
      saveNote();
      const removed = current;
      dialog.close();
      void saving
        .then(() => library.removeAnnotation(removed.id))
        .then(options.changed, () => undefined);
      toast(text(isNote ? "toast.noteDeleted" : "toast.highlightDeleted"), {
        label: text("common.undo"),
        run: () => void library.saveAnnotation(removed).then(options.changed, () => undefined),
      });
    },
    "danger-outline",
  );
  const goTo = button(
    "",
    () => {
      saveNote();
      dialog.close();
      options.goTo(current);
    },
    "primary",
  );
  goTo.append(node("span", text("notes.goTo")));
  const actions = node("div", undefined, "annotation-actions");
  actions.append(remove, goTo);

  body.append(close, node("p", context, "annotation-context"), quote);
  if (isNote) body.append(field);
  body.append(dates, node("p", text("hl.color"), "annotation-label"), colors, actions);
  showDates();
  showColor();
  dialog.addEventListener("close", saveNote, { once: true });
  dialog.showModal();
  // The keyboard stays closed until the person taps the note.
  close.focus({ preventScroll: true });
  return dialog;
}
