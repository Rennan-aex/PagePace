// M2-T02/T03/T04: dynamic reader screen (TELAS-leitor-dinamico §§1-4; DESIGN §8).
// Paused (simple or context pause), countdown, reading, end of passage and end
// of book, with the interactive track, the reading settings of the book, the
// pages to skip and the saved position.

import { registerPlugin } from "@capacitor/core";
import type { Book } from "@pagepace/schema";
import { isDesktop } from "../library/desktop";
import { panelWidth } from "../library/desktop-viewer-geometry";
import { button, icon, modal, node, switchRow, type Text, vectorIcon } from "../ui";
import {
  type BookReading,
  DEFAULT_PASSAGE_KEY,
  DEFAULT_SPEED_KEY,
  defaultSettings,
  FOCUS_LETTER_KEY,
  LETTER_SIZES,
  LETTER_WEIGHT_KEY,
  LETTER_WEIGHTS,
  type LetterSize,
  type LetterWeight,
  letterWeightFrom,
  RESUME_AT_KEY,
  type ReaderSettings,
  type ResumeAt,
  readingProgress,
  resumeAtFrom,
  resumePosition,
} from "./book-reading";
import {
  BELOW_CONTEXT_KEY,
  belowContextFrom,
  belowScroll,
  belowTone,
  insetCenter,
  type PcPause,
  pcPauseFrom,
  pcPauseParts,
  readerKey,
} from "./desktop-reading";
import { focusParts } from "./focus";
import {
  buildReadingPlan,
  type Passage,
  type PassageKind,
  passagesOf,
  type ReadingPlan,
  withoutPages,
} from "./passages";
import {
  centerShift,
  contextPage,
  contextParagraphs,
  contextTone,
  dragPosition,
  isTap,
  neighborIndex,
  PAUSE_MODE_KEY,
  type PauseMode,
  pauseModeFrom,
  trackFill,
  trackPosition,
  type WordBox,
  wordAtPoint,
} from "./pause";
import { Playback, type PlaybackSession, type PlaybackSnapshot } from "./playback";
import { passageOptions } from "./preparation-view";
import { devicePresence, type ReadingPresence } from "./presence";
import {
  gapField,
  segmented,
  settingsHint,
  settingsLabel,
  skipPagesRow,
  speedField,
} from "./reading-settings-view";
import { wordDurations, wordWeights } from "./rhythm";
import { firstWordAtPage } from "./selection";

export interface DynamicReaderOptions {
  /** Saved state of the book; without it the global defaults apply. */
  reading?: BookReading;
  /** PDF page count, for the skip list and the library progress (A-029). */
  pageCount?: number;
  /** Overrides the global resume preference (a restart keeps the exact word). */
  resumeAt?: ResumeAt;
  /**
   * Called on every pause, end and exit with the state to keep and the PDF page (from 0)
   * of the current word, so the standard reading opens at the same page (A-029).
   */
  save?: (reading: BookReading, progress: number, page: number | null) => void;
  /** Opens at the first word of this PDF page (from 0): "Ler em dinâmico daqui" (A-029). */
  startPage?: number;
  /** Opens at this word of the whole book: ⏭ after a selected passage (A-028). */
  startWord?: number;
  /** Called after the reader leaves the screen (the library refreshes its progress). */
  closed?: () => void;
  presence?: ReadingPresence;
  /** Overrides of the book settings and of the pause (S-A7 rehearsal hook). */
  speedWpm?: number;
  passageKind?: PassageKind;
  continueAtChunkEnd?: boolean;
  pauseMode?: PauseMode;
  /** Reads only a passage selected in the PDF (A-028, TELAS-leitor-dinamico §5). */
  selection?: SelectionReading;
  /**
   * Windows program (M5D-T07): "Voltar ao PDF" in the top bar closes the reader and opens
   * the PDF at this page (from 0) of the current word.
   */
  toPdf?: (page: number | null) => void;
  /** Windows program: a restart reopens with Ajustes de leitura open... */
  panelOpen?: boolean;
  /** ...and with the focus back on the control that changed (see `focusKey`). */
  focusControl?: string;
}

/** The dynamic reader of a passage selected in the PDF: nothing is saved (A-028). */
export interface SelectionReading {
  plan: ReadingPlan;
  /** Seconds of countdown before each play (Configurações · Leitura). */
  countdownSeconds: number;
  /** Back, Voltar do Android and ▶ at the end of the passage return to the PDF. */
  backToPdf(): void;
  /** ⏭ at the end: the book's dynamic reading from the end of the passage, when it has text. */
  continueInBook?: () => void;
}

/** A page with a folded corner: "Voltar ao PDF" of the PC top bar (frame PC 35). */
const PAGE_PATH = "M7 3h7l4 4v14H7zM14 3v4h4";
/** Width of Ajustes de leitura on the PC, dragged by its edge (DESIGN-pc §6). */
const PANEL_WIDTH_KEY = "pagepace.dynPanelWidth";

const GEAR_PATH =
  "M18.94 10.08L21.39 10.57L21.39 13.43L18.94 13.92L18.26 15.55L19.65 17.63L17.63 19.65L15.55 18.26L13.92 18.94L13.43 21.39L10.57 21.39L10.08 18.94L8.45 18.26L6.37 19.65L4.35 17.63L5.74 15.55L5.06 13.92L2.61 13.43L2.61 10.57L5.06 10.08L5.74 8.45L4.35 6.37L6.37 4.35L8.45 5.74L10.08 5.06L10.57 2.61L13.43 2.61L13.92 5.06L15.55 5.74L17.63 4.35L19.65 6.37L18.26 8.45ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z";

/** The numbered countdown shows once per app session (A-051). */
const countdownSession: PlaybackSession = { numberedCountdownSeen: false };

const motionPreferences = registerPlugin<{ get(): Promise<{ reduced: boolean }> }>(
  "MotionPreferences",
);

/** Word changes of the last reading run, for the S-A7 rehearsal on the device. */
export interface ReadingRun {
  positions: number[];
  times: number[];
  plannedMs: number[];
}

let lastRun: ReadingRun = { positions: [], times: [], plannedMs: [] };
let reopen: ((options: DynamicReaderOptions) => void) | undefined;
/** Sideways movement, in CSS pixels, before a touch on the paused screen becomes a drag. */
const DRAG_SLOP_PX = 10;
/**
 * A touch held this long is no longer a tap: it turns into the drag (Android's default
 * long-press timeout, ViewConfiguration).
 */
const LONG_PRESS_MS = 400;
/** Extra room around a word that still counts as a tap on it, in CSS pixels. */
const TAP_PAD_PX = 6;

let seekWord: ((part: string) => number) | undefined;
// Rehearsal hook (S-A7 protocol): read the last run, reopen the current book
// with another speed or passage, or pause on the first word that contains a
// text (long word checks), over the remote DevTools of the debug build.
Object.assign(window, {
  pagepaceDynamic: {
    lastRun: () => lastRun,
    reopen: (options: DynamicReaderOptions) => reopen?.(options),
    seekWord: (part: string) => seekWord?.(part) ?? -1,
  },
});

function selectionPlanMissing(): never {
  throw new Error("The dynamic reader needs a Book or a selected passage");
}

function setText(element: HTMLElement, value: string) {
  if (element.textContent !== value) element.textContent = value;
}

export function openDynamicReader(
  book: Book | null,
  title: string,
  text: Text,
  options: DynamicReaderOptions = {},
) {
  const base: ReaderSettings =
    options.reading?.settings ??
    defaultSettings(
      localStorage.getItem(DEFAULT_SPEED_KEY),
      localStorage.getItem(DEFAULT_PASSAGE_KEY),
    );
  const settings: ReaderSettings = {
    ...base,
    ...(options.speedWpm !== undefined && { speedWpm: options.speedWpm }),
    ...(options.passageKind !== undefined && { passageKind: options.passageKind }),
    ...(options.continueAtChunkEnd !== undefined && {
      continueAtChunkEnd: options.continueAtChunkEnd,
    }),
  };
  const selection = options.selection;
  const pageCount = options.pageCount ?? book?.source.pageCount ?? 0;
  const fullPlan = selection?.plan ?? (book ? buildReadingPlan(book) : selectionPlanMissing());
  let skippedPages = selection ? [] : (options.reading?.skippedPages ?? []);
  let session = withoutPages(fullPlan, skippedPages);
  // Every page skipped would leave nothing to read: the session keeps them all.
  if (session.plan.words.length === 0) {
    skippedPages = [];
    session = withoutPages(fullPlan, skippedPages);
  }
  const plan = session.plan;
  const kind = settings.passageKind;
  const passages = passagesOf(plan, kind);
  const durations = wordDurations(wordWeights(plan), settings.speedWpm);
  const presence = options.presence ?? devicePresence();
  let focusLetter = localStorage.getItem(FOCUS_LETTER_KEY) === "true";
  const resumeAt = options.resumeAt ?? resumeAtFrom(localStorage.getItem(RESUME_AT_KEY));
  // A start page or word wins over the saved word and keeps the exact word.
  const startWordId =
    options.startWord !== undefined
      ? (fullPlan.words[Math.min(options.startWord, fullPlan.words.length - 1)]?.id ?? null)
      : options.startPage !== undefined
        ? (fullPlan.words[firstWordAtPage(fullPlan, options.startPage)]?.id ?? null)
        : (options.reading?.wordId ?? null);
  const pinned = options.startWord !== undefined || options.startPage !== undefined;
  const startPosition = selection
    ? 0
    : resumePosition(fullPlan, session, passages, startWordId, pinned ? "word" : resumeAt);
  const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let pauseMode = options.pauseMode ?? pauseModeFrom(localStorage.getItem(PAUSE_MODE_KEY));

  const screen = node("section", undefined, "dyn-reader");
  screen.dataset.state = "paused";
  screen.setAttribute("aria-label", text("open.dynamic"));
  screen.classList.toggle("dyn-focus", focusLetter);
  screen.dataset.pause = pauseMode;
  screen.dataset.size = settings.letterSize;
  screen.dataset.weight = letterWeightFrom(localStorage.getItem(LETTER_WEIGHT_KEY));
  if (selection) screen.classList.add("dyn-selection");

  const top = node("div", undefined, "dyn-bar dyn-top");
  const back = icon(text("common.back"), "", leave, "icon dyn-back");
  back.append(vectorIcon("M19 12H5M11 6l-6 6 6 6"));
  // On the PC the gear opens Ajustes de leitura as a panel at the right (TELAS-pc §7).
  const gear = icon(
    text("dyn.settings"),
    "",
    () => (isDesktop() ? togglePanel() : openSettings()),
    "icon dyn-back dyn-gear",
  );
  gear.append(vectorIcon(GEAR_PATH));
  top.append(back, gear);

  // Row of the paused screen: far, near, [word], near, far (DESIGN §8).
  const neighbor = (offset: number) => {
    const span = node(
      "span",
      undefined,
      Math.abs(offset) === 1 ? "dyn-neighbor near" : "dyn-neighbor",
    );
    return { span, offset };
  };
  const farBefore = neighbor(-2);
  const nearBefore = neighbor(-1);
  const nearAfter = neighbor(1);
  const farAfter = neighbor(2);
  const neighbors = [farBefore, nearBefore, nearAfter, farAfter];
  const wordBefore = node("span", undefined, "dyn-part");
  const wordCenter = node("span", undefined, "dyn-center");
  const wordAfter = node("span", undefined, "dyn-part");
  const left = node("div", undefined, "dyn-side dyn-before");
  const right = node("div", undefined, "dyn-side dyn-after");
  left.append(farBefore.span, nearBefore.span, wordBefore);
  right.append(wordAfter, nearAfter.span, farAfter.span);
  const words = node("div", undefined, "dyn-words");
  words.append(left, wordCenter, right);
  const passage = node("div", undefined, "dyn-passage");
  passage.append(words);

  // Context pause: the PagePace page with its margins and line breaks, shifted
  // so that the current word sits at the center of the screen (A-050).
  const context = node("div", undefined, "dyn-context");
  context.setAttribute("aria-hidden", "true");
  let contextRange: Passage | null = null;
  let contextWords: HTMLSpanElement[] = [];

  // M5-T03 (A-110): on the Windows program the PagePace page sits in the lower half, read
  // words in ink and the rest dimmed; a click moves the reading (READING-MODES "PC").
  const desktop = isDesktop();
  let belowOn = desktop && belowContextFrom(localStorage.getItem(BELOW_CONTEXT_KEY));
  const below = node("div", undefined, "dyn-below-panel");
  let belowRange: Passage | null = null;
  let belowWords: HTMLSpanElement[] = [];
  let belowShown = -1;
  screen.classList.toggle("dyn-below", belowOn);
  below.addEventListener("pointerdown", (event) => event.stopPropagation());
  below.addEventListener("click", (event) => {
    event.stopPropagation();
    const word =
      event.target instanceof Element ? event.target.closest<HTMLElement>("[data-word]") : null;
    if (word) playback.seek(Number(word.dataset.word));
  });

  const countdown = node("div", undefined, "dyn-countdown");
  countdown.hidden = true;

  const bottom = node("div", undefined, "dyn-bar dyn-bottom");
  const label = node("p", undefined, "dyn-progress-label");
  label.id = "dyn-progress-label";
  const track = node("div", undefined, "dyn-track");
  track.setAttribute("role", "slider");
  track.tabIndex = 0;
  track.setAttribute("aria-labelledby", label.id);
  track.append(node("span", undefined, "dyn-track-fill"));
  // Frame 16: outline icons for the start of the passage and the next passage.
  const previous = button("", () => playback.passageStart(), "dyn-control");
  previous.append(vectorIcon("M6 5v14M19 5l-9 7 9 7z"));
  previous.setAttribute("aria-label", text("dyn.prevChunk"));
  const next = button(
    "",
    () => {
      if (selectionEnd && selection?.continueInBook) {
        close();
        selection.continueInBook();
      } else playback.nextPassage();
    },
    "dyn-control",
  );
  next.append(vectorIcon("M18 5v14M5 5l9 7-9 7z"));
  next.setAttribute("aria-label", text("dyn.nextChunk"));
  const trackRow = node("div", undefined, "dyn-track-row");
  trackRow.append(previous, track, next);
  const step = (glyph: string, key: string, delta: number) => {
    const control = button(glyph, () => playback.step(delta), "dyn-control dyn-step");
    control.setAttribute("aria-label", text(key));
    return control;
  };
  const playIcon = node("span", undefined, "dyn-play-icon");
  playIcon.setAttribute("aria-hidden", "true");
  const play = button(
    "",
    () => {
      if (selectionEnd) leave();
      else playback.play();
    },
    "dyn-play primary",
  );
  // Frame 27: at the end of a selected passage the button goes back to the PDF (↺).
  const returnIcon = vectorIcon("M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3");
  returnIcon.classList.add("dyn-return-icon");
  play.append(playIcon, returnIcon);
  const steps = node("div", undefined, "dyn-steps");
  steps.append(
    step("‹ 5", "dyn.back5", -5),
    step("‹ 1", "dyn.back1", -1),
    play,
    step("1 ›", "dyn.fwd1", 1),
    step("5 ›", "dyn.fwd5", 5),
  );
  bottom.append(label, trackRow, steps);

  // M5D-T07 (TELAS-pc §7, frames PC 35 to 41): on the PC the top bar holds the title and
  // "Voltar ao PDF"; the controls make one strip like a player, with the track across it,
  // the speed and the passage; Ajustes de leitura is a panel at the right.
  const panel = node("aside", undefined, "dyn-panel");
  panel.setAttribute("aria-label", text("dyn.settings"));
  panel.hidden = true;
  let panelShown = false;
  if (desktop) {
    screen.classList.add("dyn-pc");
    const name = node("span", title, "dyn-title");
    name.title = title;
    top.replaceChildren(back, name, node("span", undefined, "dyn-top-space"));
    if (selection || options.toPdf) {
      const toPdfButton = button("", toPdf, "dyn-to-pdf");
      toPdfButton.append(vectorIcon(PAGE_PATH), node("span", text("dyn.backPdf")));
      top.append(toPdfButton);
    }
    top.append(gear);
    gear.setAttribute("aria-pressed", "false");
    const stripSpeed = speedField(text, settings.speedWpm, (value) =>
      rebuild({ ...settings, speedWpm: value }, skippedPages),
    );
    stripSpeed.wrapper.dataset.focus = "speed-strip";
    const wpm = node("span", text("pc.wpm"), "dyn-wpm");
    wpm.setAttribute("aria-hidden", "true");
    stripSpeed.wrapper.append(wpm);
    const chunk = node("select", undefined, "pc-select dyn-chunk");
    chunk.setAttribute("aria-label", text("chunk.label"));
    for (const option of passageOptions(text)) {
      const item = node("option", option.label);
      item.value = option.value;
      chunk.append(item);
    }
    chunk.value = kind;
    chunk.dataset.focus = "chunk-strip";
    chunk.addEventListener("change", () =>
      rebuild({ ...settings, passageKind: chunk.value as PassageKind }, skippedPages),
    );
    steps.prepend(previous);
    steps.append(next);
    const extras = node("div", undefined, "dyn-strip-extras");
    extras.append(stripSpeed.wrapper, chunk);
    const strip = node("div", undefined, "dyn-strip");
    strip.append(label, steps, extras);
    bottom.replaceChildren(track, strip);
  }
  screen.append(context, below, top, passage, countdown, bottom, panel);
  const controls: HTMLElement[] = [
    ...screen.querySelectorAll<HTMLElement>("button, input, select"),
    track,
  ];

  let endDialog: HTMLDialogElement | null = null;
  let newRun = true;
  // The last word of a selected passage: ▶ goes back to the PDF and ⏭ on in the book.
  let selectionEnd = false;

  function paintWord(position: number) {
    const value = plan.words[position]?.text ?? "";
    if (focusLetter) {
      const parts = focusParts(value);
      setText(wordBefore, parts.before);
      setText(wordCenter, parts.letter);
      setText(wordAfter, parts.after);
    } else {
      setText(wordBefore, "");
      setText(wordCenter, value);
      setText(wordAfter, "");
    }
  }

  function paint(snapshot: PlaybackSnapshot) {
    const { state, position } = snapshot;
    screen.dataset.state = state;
    paintWord(position);
    paintBelow(position);
    void presence.setActive(playback.active);
    countdown.hidden = snapshot.countdown === null;
    if (state === "reading") return;
    if (state === "countdown") newRun = true;

    for (const control of controls) control.inert = playback.active;
    panel.inert = playback.active;
    if (snapshot.countdown !== null) {
      const value = String(snapshot.countdown);
      setText(countdown, value);
      countdown.setAttribute("aria-label", text("dyn.countdown").replace("{n}", value));
    }

    const current = passages[snapshot.passage] ?? {
      kind,
      startWord: 0,
      endWord: plan.words.length,
    };
    const start = current.startWord;
    const end = current.endWord;
    for (const { span, offset } of neighbors) {
      const index = neighborIndex(position, offset, current);
      setText(span, index === null ? "" : (plan.words[index]?.text ?? ""));
      if (index === null) delete span.dataset.word;
      else span.dataset.word = String(index);
    }
    paintContext(position, current);
    selectionEnd = selection !== undefined && state === "bookEnd";
    if (selectionEnd) setText(label, text("dyn.endSelection"));
    else if (state === "chunkEnd") setText(label, text(desktop ? "pc.endChunk" : "dyn.endChunk"));
    else {
      setText(
        label,
        text("dyn.progress")
          .replace("{n}", String(snapshot.passage + 1))
          .replace("{m}", String(passages.length))
          .replace("{x}", String(position - start + 1))
          .replace("{y}", String(end - start)),
      );
    }
    track.style.setProperty("--fill", String(trackFill(current, position)));
    track.setAttribute("aria-valuemin", "1");
    track.setAttribute("aria-valuemax", String(end - start));
    track.setAttribute("aria-valuenow", String(position - start + 1));
    track.setAttribute("aria-valuetext", label.textContent ?? "");
    play.classList.toggle("dyn-skip", state === "chunkEnd");
    play.classList.toggle("dyn-return", selectionEnd);
    play.setAttribute(
      "aria-label",
      text(selectionEnd ? "dyn.backPdf" : state === "chunkEnd" ? "dyn.nextChunk" : "dyn.play"),
    );
    play.disabled = state === "bookEnd" && !selectionEnd;
    next.setAttribute("aria-label", text(selectionEnd ? "dyn.continueHere" : "dyn.nextChunk"));
    next.disabled = selectionEnd && !selection?.continueInBook;
    persist(position, state === "bookEnd");
    // The context below ends where the controls start, measured once they hold their text.
    if (belowOn) screen.style.setProperty("--dyn-controls", `${bottom.offsetHeight}px`);
    if (desktop) screen.style.setProperty("--dyn-strip", `${bottom.offsetHeight}px`);
    if (state === "bookEnd" && !selection) showEnd();
  }

  let lastSaved = "";
  function currentReading(position: number): BookReading {
    return {
      mode: "dynamic",
      settings,
      skippedPages,
      wordId: plan.words[position]?.id ?? null,
    };
  }

  // Opening alone saves nothing: a finished book reopened at its last word
  // keeps its 100% until the reader moves or changes a setting.
  let opened = false;
  function persist(position: number, finished: boolean) {
    if (!options.save || selection) return;
    const reading = currentReading(position);
    const key = JSON.stringify([reading.settings, reading.skippedPages, reading.wordId]);
    if (!opened) lastSaved = key;
    if (key === lastSaved && !(finished && opened)) return;
    lastSaved = key;
    options.save(
      reading,
      readingProgress(plan, position, pageCount, finished),
      plan.words[position]?.page ?? null,
    );
  }

  function paintContext(position: number, current: Passage) {
    if (pauseMode !== "context") return;
    const range = contextPage(plan, position);
    if (range.startWord !== contextRange?.startWord || range.endWord !== contextRange.endWord) {
      contextRange = range;
      contextWords = [];
      const paragraphs = contextParagraphs(plan, range).map(([from, to]) => {
        const paragraph = node("p", undefined, "dyn-context-paragraph");
        for (let index = from; index < to; index += 1) {
          const word = node("span", plan.words[index]?.text ?? "");
          contextWords.push(word);
          paragraph.append(word, index + 1 < to ? " " : "");
        }
        return paragraph;
      });
      context.replaceChildren(...paragraphs);
    }
    contextWords.forEach((word, offset) => {
      const tone = contextTone(range.startWord + offset, position, current);
      if (word.dataset.tone !== tone) word.dataset.tone = tone;
    });
    centerContext(position);
  }

  function paintBelow(position: number) {
    if (!belowOn) return;
    const range = contextPage(plan, position);
    if (range.startWord !== belowRange?.startWord || range.endWord !== belowRange.endWord) {
      belowRange = range;
      belowWords = [];
      belowShown = -1;
      const paragraphs = contextParagraphs(plan, range).map(([from, to]) => {
        const paragraph = node("p", undefined, "dyn-below-paragraph");
        for (let index = from; index < to; index += 1) {
          const word = node("span", plan.words[index]?.text ?? "");
          word.dataset.word = String(index);
          belowWords.push(word);
          paragraph.append(word, index + 1 < to ? " " : "");
        }
        return paragraph;
      });
      below.replaceChildren(...paragraphs);
    }
    // Only the words between the last painted one and the current one change tone.
    const start = range.startWord;
    const from = belowShown < 0 ? start : Math.min(belowShown, position);
    const to = belowShown < 0 ? range.endWord - 1 : Math.max(belowShown, position);
    for (let index = Math.max(start, from); index <= Math.min(range.endWord - 1, to); index += 1) {
      const word = belowWords[index - start];
      const tone = belowTone(index, position);
      if (word && word.dataset.tone !== tone) word.dataset.tone = tone;
    }
    belowShown = position;
    const word = belowWords[position - start];
    if (word) {
      below.scrollTop = belowScroll(
        word.offsetTop,
        word.offsetHeight,
        below.scrollTop,
        below.clientHeight,
      );
    }
  }

  function centerContext(position: number) {
    const word = contextRange ? contextWords[position - contextRange.startWord] : undefined;
    if (!word) return;
    let shift = centerShift(
      { x: word.offsetLeft, y: word.offsetTop, width: word.offsetWidth, height: word.offsetHeight },
      { width: screen.clientWidth, height: screen.clientHeight },
    );
    // On the PC the word goes to the centre of what the bars and the panel leave free.
    if (desktop) {
      shift = insetCenter(shift, {
        top: top.offsetHeight,
        right: panelShown && !panelOver() ? panel.offsetWidth : 0,
        bottom: bottom.offsetHeight,
        left: 0,
      });
    }
    context.style.transform = `translate(${shift.x}px, ${shift.y}px)`;
  }

  // Tap or drag on the track picks a word of the current passage (TELAS §2).
  function pickOnTrack(event: PointerEvent) {
    const snapshot = playback.snapshot;
    const current = passages[snapshot.passage];
    if (!current || playback.active) return;
    const bounds = track.getBoundingClientRect();
    const position = trackPosition(current, (event.clientX - bounds.left) / bounds.width);
    if (position !== snapshot.position) playback.seek(position);
  }
  track.addEventListener("pointerdown", (event) => {
    track.setPointerCapture(event.pointerId);
    pickOnTrack(event);
  });
  track.addEventListener("pointermove", (event) => {
    if (track.hasPointerCapture(event.pointerId)) pickOnTrack(event);
  });
  // REV-X02 (PO): on the paused screen a sideways drag anywhere moves through the passage
  // as dragging the track does. Buttons, the track and the bars keep their own touch.
  // REV-X03 (PO): a quick tap that stays still jumps to the word under the finger; it only
  // counts when the finger lifts, so a drag or a long press never jumps. The screen drag
  // follows the words in both pauses (right to left moves forward, REV-X03 for the simple
  // pause, REV-X04 for the context one); the track keeps left to right.
  let drag: {
    id: number;
    x: number;
    y: number;
    from: number;
    moving: boolean;
    moved: number;
    at: number;
    timer: number;
  } | null = null;
  const startMoving = (pointerId: number) => {
    if (!drag || drag.moving) return;
    drag.moving = true;
    window.clearTimeout(drag.timer);
    if (screen.isConnected) screen.setPointerCapture(pointerId);
  };
  screen.addEventListener("pointerdown", (event) => {
    if (playback.active || !event.isPrimary) return;
    if (
      event.target instanceof Element &&
      event.target.closest("button, input, select, .dyn-track, .dyn-bar, .dyn-panel, dialog")
    )
      return;
    const id = event.pointerId;
    drag = {
      id,
      x: event.clientX,
      y: event.clientY,
      from: playback.snapshot.position,
      moving: false,
      moved: 0,
      at: event.timeStamp,
      // Held still past the long press: the drag starts and the lift jumps nowhere.
      timer: window.setTimeout(() => startMoving(id), LONG_PRESS_MS),
    };
  });
  screen.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id || playback.active) return;
    const dx = event.clientX - drag.x;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, event.clientY - drag.y));
    if (!drag.moving) {
      // A sideways move past the slop starts the drag; a vertical one lets it go.
      if (
        Math.abs(event.clientY - drag.y) > DRAG_SLOP_PX &&
        Math.abs(event.clientY - drag.y) > Math.abs(dx)
      ) {
        window.clearTimeout(drag.timer);
        drag = null;
        return;
      }
      if (Math.abs(dx) < DRAG_SLOP_PX) return;
      startMoving(event.pointerId);
    }
    const current = passages[playback.snapshot.passage];
    if (!current) return;
    const along = -dx;
    const position = dragPosition(current, drag.from, along, track.getBoundingClientRect().width);
    if (position !== playback.snapshot.position) playback.seek(position);
  });
  const endDrag = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.id) return;
    const touch = drag;
    drag = null;
    window.clearTimeout(touch.timer);
    if (event.type !== "pointerup" || touch.moving || playback.active) return;
    if (!isTap(event.timeStamp - touch.at, touch.moved, DRAG_SLOP_PX, LONG_PRESS_MS)) return;
    const target = tappedWord(event.clientX, event.clientY);
    if (target !== null && target !== playback.snapshot.position) playback.seek(target);
  };
  screen.addEventListener("pointerup", endDrag);
  screen.addEventListener("pointercancel", endDrag);

  /** Word shown on the paused screen under a point: a neighbor, or a word of the page. */
  function tappedWord(x: number, y: number): number | null {
    const boxes: WordBox[] = [];
    const add = (element: HTMLElement, index: number) => {
      const rect = element.getBoundingClientRect();
      boxes.push({ index, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
    };
    if (pauseMode === "context" && contextRange) {
      const start = contextRange.startWord;
      contextWords.forEach((word, offset) => {
        add(word, start + offset);
      });
    } else {
      for (const { span } of neighbors) {
        if (span.dataset.word !== undefined) add(span, Number(span.dataset.word));
      }
    }
    return wordAtPoint(boxes, x, y, TAP_PAD_PX);
  }
  track.addEventListener("keydown", (event) => {
    const current = passages[playback.snapshot.passage];
    if (!current) return;
    const keys: Record<string, number> = {
      ArrowLeft: -1,
      ArrowDown: -1,
      ArrowRight: 1,
      ArrowUp: 1,
      PageDown: -5,
      PageUp: 5,
    };
    const position = playback.snapshot.position;
    let target: number | undefined;
    if (event.key in keys) target = position + (keys[event.key] as number);
    else if (event.key === "Home") target = current.startWord;
    else if (event.key === "End") target = current.endWord - 1;
    if (target === undefined) return;
    event.preventDefault();
    playback.seek(Math.min(current.endWord - 1, Math.max(current.startWord, target)));
  });

  function setPauseMode(mode: PauseMode) {
    pauseMode = mode;
    localStorage.setItem(PAUSE_MODE_KEY, mode);
    screen.dataset.pause = mode;
    contextRange = null;
    context.replaceChildren();
    paint(playback.snapshot);
  }

  function openSettings() {
    const { dialog, body, heading } = modal(text("dyn.settings"));
    // Frames n06–n07: the title and Pronto stay put; only the choices between them scroll.
    dialog.classList.add("dyn-settings", "dyn-settings-scroll");
    heading.tabIndex = -1;
    heading.autofocus = true;
    const speed = speedField(text, settings.speedWpm);
    const passage = segmented<PassageKind>(text("chunk.label"), passageOptions(text), kind);
    const size = segmented<LetterSize>(
      text("dyn.letterSize"),
      LETTER_SIZES.map((value) => ({ value, label: text(`size.${value}`) })),
      settings.letterSize,
      (value) => {
        settings.letterSize = value;
        screen.dataset.size = value;
        paint(playback.snapshot);
      },
    );
    size.group.classList.add("segmented-compact");
    const weight = segmented<LetterWeight>(
      text("dyn.letterWeight"),
      LETTER_WEIGHTS.map((value) => ({ value, label: text(`weight.${value}`) })),
      letterWeightFrom(screen.dataset.weight),
      (value) => {
        localStorage.setItem(LETTER_WEIGHT_KEY, value);
        screen.dataset.weight = value;
        paint(playback.snapshot);
      },
    );
    const focus = switchRow(text("focus.title"), focusLetter, (value) => {
      focusLetter = value;
      localStorage.setItem(FOCUS_LETTER_KEY, String(value));
      screen.classList.toggle("dyn-focus", value);
      paint(playback.snapshot);
    });
    focus.classList.add("dyn-settings-switch");
    const chunkEnd = segmented<"stop" | "continue">(
      text("dyn.endOfChunk"),
      [
        { value: "stop", label: text("dyn.stop") },
        { value: "continue", label: text("dyn.continue") },
      ],
      settings.continueAtChunkEnd ? "continue" : "stop",
      (value) => {
        gapGroup.hidden = value !== "continue";
      },
    );
    // "Pausa antes do próximo trecho" only makes sense when the reading goes on by itself.
    const gap = gapField(text, settings.chunkGapSeconds);
    const gapGroup = node("div", undefined, "dyn-settings-group");
    gapGroup.append(
      settingsLabel(text("dyn.gap")),
      gap.wrapper,
      settingsHint(text("dyn.gap.hint")),
    );
    gapGroup.hidden = !settings.continueAtChunkEnd;
    const pauseChoice = segmented<PauseMode>(
      text("dyn.pause"),
      [
        { value: "simple", label: text("dyn.pause.simple") },
        { value: "context", label: text("dyn.pause.context") },
      ],
      pauseMode,
      setPauseMode,
    );
    const belowRow = switchRow(
      text("dyn.below"),
      belowOn,
      (value) => {
        belowOn = value;
        localStorage.setItem(BELOW_CONTEXT_KEY, String(value));
        screen.classList.toggle("dyn-below", value);
        belowRange = null;
        below.replaceChildren();
        paint(playback.snapshot);
      },
      text("dyn.below.hint"),
    );
    belowRow.classList.add("dyn-settings-switch");
    // Only the Windows program has room for it (READING-MODES "PC: contexto abaixo").
    belowRow.hidden = !desktop;
    const resume = segmented<ResumeAt>(
      text("resume.label"),
      [
        { value: "passage", label: text("resume.passage") },
        { value: "word", label: text("resume.word") },
      ],
      resumeAtFrom(localStorage.getItem(RESUME_AT_KEY)),
      (value) => localStorage.setItem(RESUME_AT_KEY, value),
    );
    const skip = skipPagesRow(text, fullPlan, pageCount, skippedPages);
    // A selected passage has no pages to skip.
    skip.row.hidden = selection !== undefined;
    const done = button(text("common.done"), () => dialog.close(), "primary");
    body.append(
      settingsLabel(text("speed.label")),
      speed.wrapper,
      settingsHint(text("speed.hint")),
      settingsLabel(text("chunk.label")),
      passage.group,
      settingsLabel(text("dyn.letterSize")),
      size.group,
      settingsLabel(text("dyn.letterWeight")),
      weight.group,
      focus,
      settingsLabel(text("dyn.pause")),
      pauseChoice.group,
      settingsHint(text("dyn.pause.hint")),
      belowRow,
      settingsLabel(text("dyn.endOfChunk")),
      chunkEnd.group,
      settingsHint(text("dyn.endOfChunk.hint")),
      gapGroup,
      settingsLabel(text("resume.label")),
      resume.group,
      settingsHint(text("resume.hint")),
      skip.row,
    );
    dialog.append(done);
    dialog.addEventListener(
      "close",
      () => {
        const next: ReaderSettings = {
          ...settings,
          speedWpm: speed.value,
          passageKind: passage.value,
          continueAtChunkEnd: chunkEnd.value === "continue",
          chunkGapSeconds: gap.value,
        };
        const position = playback.snapshot.position;
        const changed =
          next.speedWpm !== settings.speedWpm ||
          next.passageKind !== settings.passageKind ||
          next.continueAtChunkEnd !== settings.continueAtChunkEnd ||
          JSON.stringify(skip.value) !== JSON.stringify(skippedPages);
        if (next.chunkGapSeconds !== settings.chunkGapSeconds) {
          // The gap changes nothing on screen: the session keeps going with the new value.
          settings.chunkGapSeconds = next.chunkGapSeconds;
          playback.setChunkGapMs(next.chunkGapSeconds * 1000);
        }
        if (!changed) {
          persist(position, playback.snapshot.state === "bookEnd");
          gear.focus({ preventScroll: true });
          return;
        }
        // Speed, passage and skipped pages rebuild the session at the same word.
        const reading: BookReading = {
          mode: "dynamic",
          settings: next,
          skippedPages: skip.value,
          wordId: plan.words[position]?.id ?? null,
        };
        restart(reading);
      },
      { once: true },
    );
    dialog.showModal();
  }

  function restart(
    reading: BookReading,
    extra: Pick<DynamicReaderOptions, "panelOpen" | "focusControl"> = {},
  ) {
    const progress = readingProgress(plan, playback.snapshot.position, pageCount, false);
    close();
    // The new session opens without saving, so its settings are kept here.
    options.save?.(reading, progress, plan.words[playback.snapshot.position]?.page ?? null);
    const {
      speedWpm: _s,
      passageKind: _p,
      continueAtChunkEnd: _c,
      startPage: _page,
      startWord: _word,
      panelOpen: _panel,
      focusControl: _focus,
      ...rest
    } = options;
    const next = openDynamicReader(book, title, text, {
      ...rest,
      ...extra,
      reading,
      resumeAt: "word",
    });
    if (!extra.focusControl) next.focusSettings();
  }

  /**
   * PC (M5D-T07): speed, passage and pages to skip change at once, from the strip or the
   * panel. The session is rebuilt at the same word, as the phone does when its dialog closes,
   * keeping the panel open and the focus on the control that changed.
   */
  function rebuild(next: ReaderSettings, pages: readonly number[]) {
    if (playback.active) return;
    if (
      next.speedWpm === settings.speedWpm &&
      next.passageKind === settings.passageKind &&
      JSON.stringify(pages) === JSON.stringify(skippedPages)
    )
      return;
    const position = playback.snapshot.position;
    const focusControl = focusKey();
    restart(
      {
        mode: "dynamic",
        settings: next,
        skippedPages: [...pages],
        wordId: plan.words[position]?.id ?? null,
      },
      { panelOpen: panelShown, ...(focusControl ? { focusControl } : {}) },
    );
  }

  /** The focused control as "<data-focus of its group>:<index inside it>". */
  function focusKey(): string | undefined {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return undefined;
    const host = active.closest<HTMLElement>("[data-focus]");
    if (!host || !screen.contains(host)) return undefined;
    const items = [...host.querySelectorAll<HTMLElement>("button, input, select")];
    return `${host.dataset.focus}:${items.indexOf(active)}`;
  }

  function restoreFocus(key: string) {
    const [name, index] = key.split(":");
    const host = screen.querySelector<HTMLElement>(`[data-focus="${name}"]`);
    if (!host) return;
    const items = host.querySelectorAll<HTMLElement>("button, input, select");
    (items[Number(index)] ?? host).focus({ preventScroll: true });
  }

  /** Narrow window: the panel lies over the reading instead of beside it (TELAS-pc §1). */
  function panelOver() {
    return document.documentElement.classList.contains("pc-narrow");
  }

  function togglePanel(open = !panelShown, moveFocus = true) {
    panelShown = open;
    if (open) buildPanel();
    else panel.replaceChildren();
    panel.hidden = !open;
    screen.classList.toggle("dyn-panel-open", open);
    gear.setAttribute("aria-pressed", String(open));
    if (moveFocus) {
      const target = open ? panel.querySelector<HTMLElement>(".dyn-panel-title") : gear;
      target?.focus({ preventScroll: true });
    }
    relayout();
  }

  /** After the panel or the window changes size, the context keeps the word in sight. */
  function relayout() {
    if (playback.active) return;
    const position = playback.snapshot.position;
    if (pauseMode === "context") centerContext(position);
    if (belowOn) {
      belowShown = -1;
      paintBelow(position);
    }
  }

  function setPcPause(pause: PcPause) {
    const parts = pcPauseParts(pause);
    belowOn = parts.below;
    localStorage.setItem(BELOW_CONTEXT_KEY, String(parts.below));
    screen.classList.toggle("dyn-below", parts.below);
    belowRange = null;
    below.replaceChildren();
    setPauseMode(parts.pauseMode);
  }

  /** Frame PC 39: Ajustes de leitura in a panel; every choice applies at once. */
  function buildPanel() {
    const heading = node("h2", text("dyn.settings"), "dyn-panel-title");
    heading.tabIndex = -1;
    const shut = icon(text("common.close"), "", () => togglePanel(false), "icon dyn-panel-close");
    shut.append(vectorIcon("M6 6l12 12M18 6L6 18"));
    const head = node("div", undefined, "dyn-panel-head");
    head.append(heading, shut);
    const speed = speedField(text, settings.speedWpm, (value) =>
      rebuild({ ...settings, speedWpm: value }, skippedPages),
    );
    speed.wrapper.dataset.focus = "speed-panel";
    const passageChoice = segmented<PassageKind>(
      text("chunk.label"),
      passageOptions(text),
      kind,
      (value) => rebuild({ ...settings, passageKind: value }, skippedPages),
    );
    passageChoice.group.dataset.focus = "chunk-panel";
    const size = segmented<LetterSize>(
      text("dyn.letterSize"),
      LETTER_SIZES.map((value) => ({ value, label: text(`size.${value}`) })),
      settings.letterSize,
      (value) => {
        settings.letterSize = value;
        screen.dataset.size = value;
        paint(playback.snapshot);
      },
    );
    const weight = segmented<LetterWeight>(
      text("dyn.letterWeight"),
      LETTER_WEIGHTS.map((value) => ({ value, label: text(`weight.${value}`) })),
      letterWeightFrom(screen.dataset.weight),
      (value) => {
        localStorage.setItem(LETTER_WEIGHT_KEY, value);
        screen.dataset.weight = value;
        paint(playback.snapshot);
      },
    );
    const focus = switchRow(text("focus.title"), focusLetter, (value) => {
      focusLetter = value;
      localStorage.setItem(FOCUS_LETTER_KEY, String(value));
      screen.classList.toggle("dyn-focus", value);
      paint(playback.snapshot);
    });
    focus.classList.add("dyn-settings-switch");
    const pauseChoice = segmented<PcPause>(
      text("dyn.pause"),
      [
        { value: "simple", label: text("dyn.pause.simple") },
        { value: "below", label: text("dyn.below") },
        { value: "context", label: text("dyn.pause.context") },
      ],
      pcPauseFrom(pauseMode, belowOn),
      setPcPause,
    );
    const gap = gapField(text, settings.chunkGapSeconds);
    const applyGap = () => {
      const seconds = gap.value;
      if (seconds === settings.chunkGapSeconds) return;
      settings.chunkGapSeconds = seconds;
      playback.setChunkGapMs(seconds * 1000);
      persist(playback.snapshot.position, playback.snapshot.state === "bookEnd");
    };
    gap.wrapper.addEventListener("click", applyGap);
    gap.wrapper.addEventListener("change", applyGap);
    const gapGroup = node("div", undefined, "dyn-settings-group");
    gapGroup.append(
      settingsLabel(text("dyn.gap")),
      gap.wrapper,
      settingsHint(text("dyn.gap.hint")),
    );
    gapGroup.hidden = !settings.continueAtChunkEnd;
    const chunkEnd = segmented<"stop" | "continue">(
      text("dyn.endOfChunk"),
      [
        { value: "stop", label: text("dyn.stop") },
        { value: "continue", label: text("dyn.continue") },
      ],
      settings.continueAtChunkEnd ? "continue" : "stop",
      (value) => {
        settings.continueAtChunkEnd = value === "continue";
        playback.setContinueAtChunkEnd(settings.continueAtChunkEnd);
        gapGroup.hidden = !settings.continueAtChunkEnd;
        persist(playback.snapshot.position, playback.snapshot.state === "bookEnd");
      },
    );
    const resume = segmented<ResumeAt>(
      text("resume.label"),
      [
        { value: "passage", label: text("resume.passage") },
        { value: "word", label: text("resume.word") },
      ],
      resumeAtFrom(localStorage.getItem(RESUME_AT_KEY)),
      (value) => localStorage.setItem(RESUME_AT_KEY, value),
    );
    const skip = skipPagesRow(text, fullPlan, pageCount, skippedPages, (pages) =>
      rebuild(settings, pages),
    );
    skip.row.dataset.focus = "skip";
    skip.row.hidden = selection !== undefined;
    const body = node("div", undefined, "dyn-panel-body");
    body.append(
      settingsLabel(text("speed.label")),
      speed.wrapper,
      settingsHint(text("speed.hint")),
      settingsLabel(text("chunk.label")),
      passageChoice.group,
      settingsLabel(text("dyn.letterSize")),
      size.group,
      settingsLabel(text("dyn.letterWeight")),
      weight.group,
      focus,
      settingsLabel(text("dyn.pause")),
      pauseChoice.group,
      settingsHint(text("pc.pauseHint")),
      settingsLabel(text("dyn.endOfChunk")),
      chunkEnd.group,
      gapGroup,
      settingsLabel(text("resume.label")),
      resume.group,
      settingsHint(text("resume.hint")),
      skip.row,
    );
    const grip = node("div", undefined, "dyn-panel-grip");
    grip.setAttribute("aria-hidden", "true");
    grip.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      grip.setPointerCapture(event.pointerId);
      const right = panel.getBoundingClientRect().right;
      const move = (next: PointerEvent) => {
        screen.style.setProperty("--dyn-panel-width", `${panelWidth(right - next.clientX)}px`);
        relayout();
      };
      const end = () => {
        grip.removeEventListener("pointermove", move);
        localStorage.setItem(PANEL_WIDTH_KEY, String(Math.round(panel.offsetWidth)));
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", end, { once: true });
      grip.addEventListener("pointercancel", end, { once: true });
    });
    panel.replaceChildren(grip, head, body);
  }

  /** "Voltar ao PDF" (frame PC 35): the PDF opens at the page of the current word. */
  function toPdf() {
    if (selection) {
      leave();
      return;
    }
    const page = plan.words[playback.snapshot.position]?.page ?? null;
    close();
    options.toPdf?.(page);
  }

  const playback = new Playback({
    durations,
    passages,
    session: countdownSession,
    position: startPosition,
    ...(selection && { countdownSeconds: selection.countdownSeconds }),
    continueAtChunkEnd: settings.continueAtChunkEnd,
    chunkGapMs: settings.chunkGapSeconds * 1000,
    onChange: paint,
    onWord(position, time) {
      if (newRun) lastRun = { positions: [], times: [], plannedMs: [] };
      newRun = false;
      lastRun.positions.push(position);
      lastRun.times.push(time);
      lastRun.plannedMs.push(durations[position] as number);
    },
  });

  function showEnd() {
    if (endDialog) return;
    const { dialog, body } = modal(text("book.end.title"));
    dialog.classList.add("dyn-end-dialog");
    endDialog = dialog;
    const toLibrary = button(
      "",
      () => {
        dialog.close();
        close();
      },
      "primary",
    );
    const arrow = vectorIcon("M19 12H5M11 6l-6 6 6 6");
    arrow.classList.add("dyn-end-arrow");
    toLibrary.append(arrow, node("span", text("book.end.library")));
    const restart = button(text("book.end.restart"), () => {
      dialog.close();
      playback.seek(0);
    });
    const choices = node("div", undefined, "dyn-end-actions");
    // Frame PC 41: the buttons side by side at the right, the main one last, no arrow.
    if (desktop) {
      arrow.remove();
      choices.append(restart, toLibrary);
    } else choices.append(toLibrary, restart);
    body.append(
      node("p", text("book.end.body").replace("{title}", title), "dyn-end-text"),
      choices,
    );
    dialog.addEventListener("close", () => (endDialog = null), { once: true });
    dialog.showModal();
  }

  const pause = () => playback.pause();
  const onVisibility = () => {
    if (document.hidden) pause();
  };
  const onBack = (event: Event) => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    // Esc closes what is on top first (TELAS-pc §10): the panel, then the reader.
    if (panelShown) togglePanel(false);
    else leave();
  };
  // A tap anywhere pauses the countdown or the reading (TELAS §1.3).
  screen.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("button")) return;
    if (playback.active) pause();
  });
  // M5-T03: keyboard of the Windows program (and of a keyboard on Android).
  const onKey = (event: KeyboardEvent) => {
    if (event.defaultPrevented || document.querySelector("dialog[open]")) return;
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    )
      return;
    const key = readerKey(event);
    if (!key) return;
    event.preventDefault();
    if (key.kind === "toggle") {
      if (playback.active) pause();
      else if (selectionEnd) leave();
      else if (!play.disabled) playback.play();
    } else if (key.kind === "step") playback.step(key.delta);
    else if (key.direction < 0) playback.passageStart();
    else next.click();
  };
  // Space on a focused button would press it as well when the key goes up.
  const onKeyUp = (event: KeyboardEvent) => {
    if (
      event.key === " " &&
      event.target instanceof HTMLButtonElement &&
      screen.contains(event.target)
    )
      event.preventDefault();
  };
  const onResize = () => {
    if (pauseMode === "context" && !playback.active) centerContext(playback.snapshot.position);
  };
  if (desktop) {
    const width = Number(localStorage.getItem(PANEL_WIDTH_KEY));
    screen.style.setProperty("--dyn-panel-width", `${panelWidth(width || 336)}px`);
  }
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", pause);
  window.addEventListener("resize", onResize);
  window.addEventListener("pagepace-back", onBack);
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKeyUp);

  // Back from a selected passage returns to the PDF it came from.
  function leave() {
    close();
    selection?.backToPdf();
  }

  function close() {
    persist(playback.snapshot.position, playback.snapshot.state === "bookEnd");
    playback.destroy();
    void presence.setActive(false);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("blur", pause);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pagepace-back", onBack);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKeyUp);
    endDialog?.close();
    screen.remove();
    if (app) app.inert = false;
    returnFocus?.focus({ preventScroll: true });
    options.closed?.();
  }

  // The library stays behind the reader, out of reach of taps and focus.
  const app = document.querySelector("main");
  if (app) app.inert = true;
  returnFocus?.blur();
  document.body.append(screen);
  paint(playback.snapshot);
  opened = true;
  if (desktop && options.panelOpen) togglePanel(true, false);
  if (options.focusControl) restoreFocus(options.focusControl);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) screen.classList.add("dyn-still");
  else {
    void motionPreferences.get().then(
      ({ reduced }) => screen.classList.toggle("dyn-still", reduced),
      () => undefined,
    );
  }
  seekWord = (part) => {
    const index = plan.words.findIndex((word) => word.text.includes(part));
    if (index >= 0) playback.seek(index);
    return index;
  };
  reopen = (next) => {
    close();
    openDynamicReader(book, title, text, { ...options, ...next });
  };
  return { close, playback, focusSettings: () => gear.focus({ preventScroll: true }) };
}
