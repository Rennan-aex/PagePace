// M5D-T03 (A-116): the reading lines of the book menu (frame 7) and their short
// dialogs, one book at a time (TELAS-biblioteca §6): Modo de leitura (frame 70),
// Velocidade (frame 71) and Tamanho do trecho (frame 72).
import type { ReadingMode } from "../reading/book-reading";
import type { PassageKind } from "../reading/passages";
import { passageOptions } from "../reading/preparation-view";
import { settingsHint, speedField } from "../reading/reading-settings-view";
import { button, modal, node, type Text } from "../ui";
import type { ReadingFlow } from "./reading-flow";
import type { BookRecord } from "./storage";

type Summary = Awaited<ReturnType<ReadingFlow["readingSummary"]>>;

/** A menu line with the current value at the right, as in frame 7. */
function valueLine(label: string, value: string, action: () => void) {
  const line = button("", action, "menu-value-line");
  line.append(node("span", label, "menu-value-label"), node("span", value, "menu-value"));
  return line;
}

function bookDialog(title: string, book: BookRecord) {
  const { dialog, body, heading } = modal(title);
  dialog.classList.add("book-reading-dialog");
  heading.after(node("p", book.title, "open-book-title"));
  heading.tabIndex = -1;
  heading.autofocus = true;
  return { dialog, body };
}

/**
 * Radio lines with a title and a description; choosing one saves it and closes the
 * dialog (frames 70 and 72 have no button).
 */
function radioDialog<T extends string>(
  title: string,
  book: BookRecord,
  options: ReadonlyArray<{ value: T; label: string; desc: string }>,
  current: T,
  choose: (value: T) => void,
) {
  const { dialog, body } = bookDialog(title, book);
  const group = node("div", undefined, "book-reading-options");
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", title);
  for (const option of options) {
    const line = button(
      "",
      () => {
        dialog.close();
        if (option.value !== current) choose(option.value);
      },
      "book-reading-option",
    );
    line.setAttribute("role", "radio");
    line.setAttribute("aria-checked", String(option.value === current));
    const label = node("span", undefined, "book-reading-option-text");
    label.append(
      node("span", option.label, "book-reading-option-title"),
      node("span", option.desc, "book-reading-option-desc"),
    );
    line.append(node("span", undefined, "book-reading-radio"), label);
    group.append(line);
  }
  body.append(group);
  dialog.showModal();
}

export function bookReadingLines(
  text: Text,
  flow: ReadingFlow,
  book: BookRecord,
  summary: Summary,
  later: (action: () => void) => void,
) {
  const number = new Intl.NumberFormat(document.documentElement.lang);
  const save = (change: { mode?: ReadingMode; speedWpm?: number; passageKind?: PassageKind }) =>
    void flow.changeReading(book.id, change).catch(() => undefined);
  const modes: ReadingMode[] = ["dynamic", "standard"];
  const mode = valueLine(text("menu.mode"), text(`menu.mode.${summary.mode}`), () =>
    later(() =>
      radioDialog(
        text("menu.mode"),
        book,
        modes.map((value) => ({
          value,
          label: text(`open.${value}`),
          desc: text(`open.${value}.desc`),
        })),
        summary.mode,
        (value) => save({ mode: value }),
      ),
    ),
  );
  const speed = valueLine(
    text("speed.label"),
    text("speed.short").replace("{n}", number.format(summary.speedWpm)),
    () =>
      later(() => {
        const { dialog, body } = bookDialog(text("speed.label"), book);
        const field = speedField(text, summary.speedWpm);
        body.append(
          field.wrapper,
          settingsHint(text("speed.hint")),
          button(
            text("common.done"),
            () => {
              dialog.close();
              if (field.value !== summary.speedWpm) save({ speedWpm: field.value });
            },
            "primary book-reading-done",
          ),
        );
        dialog.showModal();
      }),
  );
  const passage = valueLine(text("chunk.label"), text(`chunk.${summary.passageKind}`), () =>
    later(() =>
      radioDialog(
        text("chunk.label"),
        book,
        passageOptions(text).map((option) => ({
          ...option,
          desc: text(`chunk.${option.value}.desc`),
        })),
        summary.passageKind,
        (value) => save({ passageKind: value }),
      ),
    ),
  );
  // The dynamic settings need the extracted text.
  return book.pageCount > 0 ? [mode, speed, passage] : [];
}
