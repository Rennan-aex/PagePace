// M2-T04: controls shared by the preparation dialog ("Como você quer ler?",
// TELAS-biblioteca §5), the reading settings (TELAS-leitor-dinamico §3) and
// Configurações · Leitura: speed field, segmented choice, pages to skip.
import { button, modal, node, type Text, vectorIcon } from "../ui";
import {
  clampChunkGap,
  clampSpeed,
  MAX_CHUNK_GAP_SECONDS,
  MAX_SPEED_WPM,
  MIN_SPEED_WPM,
  normalizePages,
  pageSnippets,
  stepSpeed,
} from "./book-reading";
import { focusParts } from "./focus";
import type { ReadingPlan } from "./passages";

const MINUS_PATH = "M5 12h14";
const PLUS_PATH = "M12 5v14M5 12h14";

/** − and + of a numeric field: outline circles with the icons of frame 9. */
function stepButton(action: () => void, path: string) {
  const control = button("", action, "number-step");
  control.append(vectorIcon(path));
  return control;
}

/** Numeric field (frame 9): − , typed value, + and the unit beside them (DESIGN §4). */
export function speedField(text: Text, initial: number, changed?: (value: number) => void) {
  let value = clampSpeed(initial);
  const wrapper = node("div", undefined, "number-field");
  const input = node("input");
  input.type = "number";
  input.inputMode = "numeric";
  input.min = String(MIN_SPEED_WPM);
  input.max = String(MAX_SPEED_WPM);
  input.value = String(value);
  input.setAttribute("aria-label", `${text("speed.label")}, ${text("speed.unit")}`);
  const set = (next: number) => {
    value = clampSpeed(next);
    input.value = String(value);
    changed?.(value);
  };
  const minus = stepButton(() => set(stepSpeed(value, -1)), MINUS_PATH);
  minus.setAttribute("aria-label", `${text("speed.label")} −`);
  const plus = stepButton(() => set(stepSpeed(value, 1)), PLUS_PATH);
  plus.setAttribute("aria-label", `${text("speed.label")} +`);
  input.addEventListener("change", () => set(Number(input.value)));
  const unit = node("span", text("speed.unit"), "number-unit");
  unit.setAttribute("aria-hidden", "true");
  const box = node("div", undefined, "number-box");
  box.append(input);
  wrapper.append(minus, box, plus, unit);
  return {
    wrapper,
    get value() {
      // A value still being typed counts when the dialog closes.
      if (input.value !== String(value)) set(Number(input.value));
      return value;
    },
  };
}

/** Seconds before the next passage: typed value plus − and +, one second a press. */
export function gapField(text: Text, initial: number) {
  let value = clampChunkGap(initial);
  const wrapper = node("div", undefined, "number-field");
  const input = node("input");
  input.type = "number";
  input.inputMode = "numeric";
  input.min = "0";
  input.max = String(MAX_CHUNK_GAP_SECONDS);
  input.value = String(value);
  input.setAttribute("aria-label", `${text("dyn.gap")}, ${text("dyn.gap.unit")}`);
  const set = (next: number) => {
    value = clampChunkGap(next);
    input.value = String(value);
  };
  const minus = stepButton(() => set(value - 1), MINUS_PATH);
  minus.setAttribute("aria-label", `${text("dyn.gap")} −`);
  const plus = stepButton(() => set(value + 1), PLUS_PATH);
  plus.setAttribute("aria-label", `${text("dyn.gap")} +`);
  input.addEventListener("change", () => set(Number(input.value)));
  const unit = node("span", text("dyn.gap.unit"), "number-unit");
  unit.setAttribute("aria-hidden", "true");
  const box = node("div", undefined, "number-box");
  box.append(input);
  wrapper.append(minus, box, plus, unit);
  return {
    wrapper,
    get value() {
      if (input.value !== String(value)) set(Number(input.value));
      return value;
    },
  };
}

/** Segmented control (DESIGN §4): ink border, selected flat amber. */
export function segmented<T extends string>(
  label: string,
  options: ReadonlyArray<{ value: T; label: string }>,
  initial: T,
  changed?: (value: T) => void,
) {
  let value = initial;
  const group = node("div", undefined, "segmented");
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", label);
  const choices = options.map((option) => {
    const choice = button(
      option.label,
      () => {
        value = option.value;
        for (const other of choices) other.setAttribute("aria-checked", String(other === choice));
        changed?.(value);
      },
      "segmented-option",
    );
    choice.setAttribute("role", "radio");
    choice.setAttribute("aria-checked", String(option.value === initial));
    return choice;
  });
  group.append(...choices);
  return {
    group,
    get value() {
      return value;
    },
  };
}

export function settingsLabel(label: string) {
  return node("p", label, "dyn-settings-label");
}

export function settingsHint(hint: string) {
  return node("p", hint, "dyn-settings-hint");
}

export function skippedSummary(text: Text, count: number): string {
  if (count === 0) return text("skip.none");
  return count === 1 ? text("skip.one") : text("skip.count").replace("{n}", String(count));
}

/**
 * Row that opens the list of PDF pages with check boxes (TELAS-biblioteca §5,
 * READING-MODES "Páginas a pular": manual selection, never automatic).
 */
export function skipPagesRow(
  text: Text,
  plan: ReadingPlan,
  pageCount: number,
  initial: readonly number[],
  /** Called after Pronto with the new pages (the PC panel applies them at once). */
  changed?: (pages: readonly number[]) => void,
) {
  let selected = normalizePages(initial);
  const value = node("span", skippedSummary(text, selected.length), "settings-value");
  const row = button("", openList, "settings-row skip-row");
  // Frame n07: the arrow of the other rows that open a list (Configurações).
  const chevron = vectorIcon("M9 6l6 6-6 6");
  chevron.classList.add("settings-chevron");
  row.append(node("span", text("skip.label"), "settings-row-text"), value, chevron);

  function openList() {
    const { dialog, body, heading } = modal(text("skip.label"));
    dialog.classList.add("skip-dialog");
    heading.tabIndex = -1;
    heading.autofocus = true;
    const chosen = new Set(selected);
    const snippets = pageSnippets(plan);
    const list = node("div", undefined, "book-tag-list skip-list");
    for (let page = 0; page < pageCount; page += 1) {
      const line = node("label", undefined, "book-tag-row skip-page");
      const check = node("input");
      check.type = "checkbox";
      check.checked = chosen.has(page);
      check.addEventListener("change", () => {
        if (check.checked) chosen.add(page);
        else chosen.delete(page);
        done.disabled = chosen.size >= pageCount;
      });
      const name = node("span", undefined, "skip-page-text");
      name.append(
        node("span", text("skip.page").replace("{n}", String(page + 1)), "book-tag-name"),
        node("span", snippets.get(page) ?? text("skip.noText"), "skip-page-snippet"),
      );
      line.append(check, name);
      list.append(line);
    }
    const done = button(
      text("common.done"),
      () => {
        selected = normalizePages([...chosen]);
        value.textContent = skippedSummary(text, selected.length);
        dialog.close();
        changed?.(selected);
      },
      "primary",
    );
    done.disabled = chosen.size >= pageCount;
    body.append(settingsHint(text("skip.hint")), list, done);
    dialog.addEventListener("close", () => row.focus({ preventScroll: true }), { once: true });
    dialog.showModal();
  }

  return {
    row,
    get value() {
      return selected;
    },
  };
}

/**
 * Animated preview of the dynamic card: one of three sentences, word by word,
 * looping over 4.8 s with a pause (TELAS-biblioteca §5). The sentences use odd
 * word lengths so that the focus letter falls on the center.
 */
export function previewTicker(text: Text, onWord: (word: string) => void) {
  const sentence = text(`open.preview.${1 + Math.floor(Math.random() * 3)}`).split(" ");
  const cycleMs = 4800;
  const pauseMs = 1200;
  const wordMs = (cycleMs - pauseMs) / sentence.length;
  let index = 0;
  let timer = 0;
  const tick = () => {
    onWord(sentence[index] as string);
    const last = index === sentence.length - 1;
    index = last ? 0 : index + 1;
    timer = window.setTimeout(tick, last ? wordMs + pauseMs : wordMs);
  };
  tick();
  return () => window.clearTimeout(timer);
}

/** One preview word, whole or with the focus letter (DESIGN §8). */
export function previewWord(focus: boolean) {
  const element = node("span", undefined, "open-preview-word");
  element.setAttribute("aria-hidden", "true");
  const before = node("span", undefined, "dyn-part");
  const letter = node("span", undefined, focus ? "open-preview-letter" : "");
  const after = node("span", undefined, "dyn-part");
  element.append(before, letter, after);
  return {
    element,
    show(word: string) {
      if (!focus) {
        letter.textContent = word;
        return;
      }
      const parts = focusParts(word);
      before.textContent = parts.before;
      letter.textContent = parts.letter;
      after.textContent = parts.after;
    },
  };
}
