// M2-T04: first opening of a book, "Como você quer ler?" (TELAS-biblioteca §5).
// The standard reading card waits for the Kotlin PDF viewer (M3), so the dialog
// shows the dynamic card and its preparation panel (LACUNAS 2026-12-11).
import { button, modal, node, type Text } from "../ui";
import { type BookReading, FOCUS_LETTER_KEY, type ReaderSettings } from "./book-reading";
import type { PassageKind, ReadingPlan } from "./passages";
import {
  previewTicker,
  previewWord,
  segmented,
  settingsHint,
  settingsLabel,
  skipPagesRow,
  speedField,
} from "./reading-settings-view";

export interface PreparationOptions {
  title: string;
  plan: ReadingPlan;
  pageCount: number;
  defaults: ReaderSettings;
  start(reading: BookReading): void;
}

export function passageOptions(text: Text) {
  return (["sentence", "paragraph", "page"] as const).map((value) => ({
    value,
    label: text(`chunk.${value}`),
  }));
}

export function openPreparation(text: Text, options: PreparationOptions) {
  const { dialog, body, heading } = modal(text("open.title"));
  dialog.classList.add("dyn-settings", "open-dialog");
  heading.after(node("p", options.title, "open-book-title"));
  // Focus starts on the title, as in the other choice dialogs, not on "−".
  heading.tabIndex = -1;
  heading.autofocus = true;
  const stops: Array<() => void> = [];

  // Dynamic card with the animated preview (focus letter off).
  const card = node("div", undefined, "open-card");
  const preview = node("div", undefined, "open-preview");
  const plain = previewWord(false);
  preview.append(plain.element);
  const cardText = node("div", undefined, "open-card-text");
  cardText.append(
    node("p", text("open.dynamic"), "open-card-title"),
    node("p", text("open.dynamic.desc"), "open-card-desc"),
  );
  card.append(preview, cardText);

  const speed = speedField(text, options.defaults.speedWpm);
  const passage = segmented<PassageKind>(
    text("chunk.label"),
    passageOptions(text),
    options.defaults.passageKind,
  );
  const skip = skipPagesRow(text, options.plan, options.pageCount, []);
  body.append(
    card,
    settingsLabel(text("speed.label")),
    speed.wrapper,
    settingsHint(text("speed.hint")),
    settingsLabel(text("chunk.label")),
    passage.group,
    skip.row,
  );

  // Only on the first dynamic reading of all: whole word or focus letter.
  const askFocus = localStorage.getItem(FOCUS_LETTER_KEY) === null;
  let focus = false;
  const words = [plain];
  if (askFocus) {
    const group = node("div", undefined, "open-focus");
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-label", text("focus.title"));
    const choices = [false, true].map((value) => {
      const word = previewWord(value);
      words.push(word);
      const choice = button(
        "",
        () => {
          focus = value;
          for (const other of choices) other.setAttribute("aria-checked", String(other === choice));
        },
        "open-focus-option",
      );
      choice.setAttribute("role", "radio");
      choice.setAttribute("aria-checked", String(!value));
      const label = node("span", undefined, "open-focus-text");
      label.append(
        node("span", text(value ? "focus.title" : "focus.whole"), "open-card-title"),
        node("span", text(value ? "focus.letter.desc" : "focus.whole.desc"), "open-card-desc"),
      );
      const box = node("div", undefined, "open-preview");
      box.append(word.element);
      choice.append(box, label);
      return choice;
    });
    group.append(...choices);
    body.append(settingsLabel(text("focus.title")), group, settingsHint(text("focus.later")));
  }
  stops.push(
    previewTicker(text, (value) => {
      for (const word of words) word.show(value);
    }),
  );

  const start = button(
    text("open.start"),
    () => {
      if (askFocus) localStorage.setItem(FOCUS_LETTER_KEY, String(focus));
      const reading: BookReading = {
        mode: "dynamic",
        settings: { ...options.defaults, speedWpm: speed.value, passageKind: passage.value },
        skippedPages: skip.value,
        wordId: null,
      };
      dialog.close();
      options.start(reading);
    },
    "primary open-start",
  );
  body.append(start);
  dialog.addEventListener(
    "close",
    () => {
      for (const stop of stops) stop();
    },
    { once: true },
  );
  dialog.showModal();
  return dialog;
}
