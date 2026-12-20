// M2-T04: first opening of a book, "Como você quer ler?" (TELAS-biblioteca §5).
// M5D-T03 (question 27, A-116): from the library the dialog first offers the two
// cards (frame 8); Leitura dinâmica turns into its preparation panel (frame 9) with
// "Escolher outro modo", and Leitura padrão opens the PDF.
// M5D-T07 (TELAS-pc §5, frames PC 21 and 22): on the PC the dialog is wide, the two cards
// side by side; choosing Leitura dinâmica shows its controls at the right of the card,
// with the passage as a list, without leaving the cards.
import { isDesktop } from "../library/desktop";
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
  /** With it, the dialog starts on the two mode cards (frame 8). */
  standard?: () => void;
  /**
   * The book is still being processed: the dynamic card stays off, saying it comes once
   * the text is ready, and only the PDF opens (LACUNAS M5D-T03).
   */
  dynamicWaiting?: boolean;
  /** Share of the text already processed (0–1), for the bar of the waiting card (frame n05). */
  waitingProgress?: () => number | null;
}

export function passageOptions(text: Text) {
  return (["sentence", "paragraph", "page"] as const).map((value) => ({
    value,
    label: text(`chunk.${value}`),
  }));
}

/** Frame PC 22: the passage as a list, with the line that says what the choice reads. */
function passageList(text: Text, initial: PassageKind) {
  const wrapper = node("div", undefined, "open-chunk");
  const list = node("select", undefined, "pc-select");
  list.setAttribute("aria-label", text("chunk.label"));
  for (const option of passageOptions(text)) {
    const item = node("option", option.label);
    item.value = option.value;
    list.append(item);
  }
  list.value = initial;
  const hint = settingsHint(text(`chunk.${initial}.desc`));
  list.addEventListener("change", () => {
    hint.textContent = text(`chunk.${list.value}.desc`);
  });
  wrapper.append(list, hint);
  return {
    group: wrapper,
    get value() {
      return list.value as PassageKind;
    },
  };
}

function modeText(text: Text, mode: "dynamic" | "standard") {
  const label = node("span", undefined, "open-card-text");
  label.append(
    node("span", text(`open.${mode}`), "open-card-title"),
    node("span", text(`open.${mode}.desc`), "open-card-desc"),
  );
  return label;
}

/** Frame 8: a small page with two heading lines, text lines and one highlight. */
function miniPage() {
  const page = node("div", undefined, "open-preview open-mini-page");
  page.setAttribute("aria-hidden", "true");
  page.append(
    node("i", undefined, "mini-heading"),
    node("i", undefined, "mini-heading mini-short"),
    node("i", undefined, "mini-lines"),
    node("i", undefined, "mini-mark"),
  );
  return page;
}

export function openPreparation(text: Text, options: PreparationOptions) {
  const { dialog, body, heading } = modal(text("open.title"));
  dialog.classList.add("dyn-settings", "open-dialog");
  const pc = isDesktop();
  if (pc) dialog.classList.add("pc-open-dialog");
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
  // Frame 8: the two modes as buttons; the panel below stays hidden until one is chosen.
  const chooser = node("div", undefined, "open-modes");
  const panel = node("div", undefined, "open-panel");

  const speed = speedField(text, options.defaults.speedWpm);
  const passage = pc
    ? passageList(text, options.defaults.passageKind)
    : segmented<PassageKind>(
        text("chunk.label"),
        passageOptions(text),
        options.defaults.passageKind,
      );
  const skip = skipPagesRow(text, options.plan, options.pageCount, []);
  // On the PC the chosen card stays in the row and the panel only holds the controls.
  if (!pc) panel.append(card);
  panel.append(
    settingsLabel(text("speed.label")),
    speed.wrapper,
    settingsHint(text("speed.hint")),
    settingsLabel(text("chunk.label")),
    passage.group,
    skip.row,
  );
  body.append(chooser, panel);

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
    panel.append(settingsLabel(text("focus.title")), group, settingsHint(text("focus.later")));
  }
  const chooserWord = previewWord(false);
  words.push(chooserWord);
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
  panel.append(start);

  const { standard } = options;
  if (standard) {
    const showPanel = (shown: boolean) => {
      chooser.hidden = shown;
      panel.hidden = !shown;
      heading.focus({ preventScroll: true });
      dialog.scrollTop = 0;
    };
    // Frame PC 22: the controls open at the right of the dynamic card, the PDF card stays.
    const choosePc = () => {
      dynamicChoice.classList.add("open-chosen");
      dynamicChoice.setAttribute("aria-expanded", "true");
      panel.hidden = false;
      speed.wrapper.querySelector("input")?.focus({ preventScroll: true });
    };
    const dynamicChoice = button(
      "",
      () => (pc ? choosePc() : showPanel(true)),
      "open-card open-mode",
    );
    const dynamicPreview = node("div", undefined, "open-preview");
    dynamicPreview.append(chooserWord.element);
    const dynamicText = modeText(text, "dynamic");
    if (options.dynamicWaiting) {
      dynamicChoice.disabled = true;
      dynamicText.append(node("span", text("open.dynamic.waiting"), "open-card-desc open-waiting"));
      // Frame n05: a thin bar under the notice follows the card's processing.
      const { waitingProgress } = options;
      if (waitingProgress) {
        const track = node("span", undefined, "open-waiting-track");
        const fill = node("span", undefined, "open-waiting-fill");
        track.append(fill);
        dynamicText.append(track);
        const update = () => {
          const share = waitingProgress();
          track.hidden = share === null;
          if (share !== null)
            fill.style.inlineSize = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
        };
        update();
        const timer = window.setInterval(update, 500);
        stops.push(() => window.clearInterval(timer));
      }
    }
    dynamicChoice.append(dynamicPreview, dynamicText);
    const standardChoice = button(
      "",
      () => {
        dialog.close();
        standard();
      },
      "open-card open-mode open-mode-standard",
    );
    standardChoice.append(miniPage(), modeText(text, "standard"));
    chooser.append(dynamicChoice, standardChoice);
    if (pc) {
      dynamicChoice.setAttribute("aria-expanded", "false");
      chooser.insertBefore(panel, standardChoice);
    } else panel.append(button(text("open.other"), () => showPanel(false), "open-other"));
    panel.hidden = true;
  } else if (pc) {
    card.classList.add("open-chosen");
    chooser.append(card, panel);
  } else chooser.hidden = true;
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
