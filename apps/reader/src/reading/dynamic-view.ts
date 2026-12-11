// M2-T02: dynamic reader screen (TELAS-leitor-dinamico §§1, 4; DESIGN §8).
// Paused, countdown, reading, end of passage and end of book. Context pause,
// interactive track, reading settings and saved position come in M2-T03/T04.

import { registerPlugin } from "@capacitor/core";
import type { Book } from "@pagepace/schema";
import { button, icon, modal, node, type Text, vectorIcon } from "../ui";
import { focusParts } from "./focus";
import { buildReadingPlan, type PassageKind, passagesOf } from "./passages";
import { Playback, type PlaybackSession, type PlaybackSnapshot } from "./playback";
import { devicePresence, type ReadingPresence } from "./presence";
import { DEFAULT_SPEED_WPM, wordDurations, wordWeights } from "./rhythm";

/** Global preference (A-027): off by default. */
export const FOCUS_LETTER_KEY = "pagepace.focusLetter";

export interface DynamicReaderOptions {
  speedWpm?: number;
  passageKind?: PassageKind;
  continueAtChunkEnd?: boolean;
  presence?: ReadingPresence;
}

/** The numbered countdown shows once per app session (A-051). */
const session: PlaybackSession = { numberedCountdownSeen: false };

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
// Rehearsal hook (S-A7 protocol): read the last run and reopen the current book
// with another speed or passage over the remote DevTools of the debug build.
Object.assign(window, {
  pagepaceDynamic: {
    lastRun: () => lastRun,
    reopen: (options: DynamicReaderOptions) => reopen?.(options),
  },
});

function setText(element: HTMLElement, value: string) {
  if (element.textContent !== value) element.textContent = value;
}

export function openDynamicReader(
  book: Book,
  title: string,
  text: Text,
  options: DynamicReaderOptions = {},
) {
  const plan = buildReadingPlan(book);
  const kind = options.passageKind ?? "sentence";
  const passages = passagesOf(plan, kind);
  const durations = wordDurations(wordWeights(plan), options.speedWpm ?? DEFAULT_SPEED_WPM);
  const presence = options.presence ?? devicePresence();
  const focusLetter = localStorage.getItem(FOCUS_LETTER_KEY) === "true";
  const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  const screen = node("section", undefined, "dyn-reader");
  screen.dataset.state = "paused";
  screen.setAttribute("aria-label", text("open.dynamic"));
  screen.classList.toggle("dyn-focus", focusLetter);

  const top = node("div", undefined, "dyn-bar dyn-top");
  const back = icon(text("common.back"), "", close, "icon dyn-back");
  back.append(vectorIcon("M19 12H5M11 6l-6 6 6 6"));
  top.append(back);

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

  const countdown = node("div", undefined, "dyn-countdown");
  countdown.hidden = true;

  const bottom = node("div", undefined, "dyn-bar dyn-bottom");
  const label = node("p", undefined, "dyn-progress-label");
  label.id = "dyn-progress-label";
  const track = node("progress", undefined, "dyn-track");
  track.setAttribute("aria-labelledby", label.id);
  const previous = button("⏮", () => playback.passageStart(), "dyn-control");
  previous.setAttribute("aria-label", text("dyn.prevChunk"));
  const next = button("⏭", () => playback.nextPassage(), "dyn-control");
  next.setAttribute("aria-label", text("dyn.nextChunk"));
  const trackRow = node("div", undefined, "dyn-track-row");
  trackRow.append(previous, track, next);
  const step = (glyph: string, key: string, delta: number) => {
    const control = button(glyph, () => playback.step(delta), "dyn-control");
    control.setAttribute("aria-label", text(key));
    return control;
  };
  const playIcon = node("span", undefined, "dyn-play-icon");
  playIcon.setAttribute("aria-hidden", "true");
  const play = button("", () => playback.play(), "dyn-play primary");
  play.append(playIcon);
  const steps = node("div", undefined, "dyn-steps");
  steps.append(
    step("‹5", "dyn.back5", -5),
    step("‹1", "dyn.back1", -1),
    play,
    step("1›", "dyn.fwd1", 1),
    step("5›", "dyn.fwd5", 5),
  );
  bottom.append(label, trackRow, steps);
  screen.append(top, passage, countdown, bottom);
  const controls = [...screen.querySelectorAll("button")];

  let endDialog: HTMLDialogElement | null = null;
  let newRun = true;

  function paintWord(position: number) {
    const value = plan.words[position]?.text ?? "";
    if (focusLetter) {
      const parts = focusParts(value);
      setText(wordBefore, parts.before);
      setText(wordCenter, parts.letter);
      setText(wordAfter, parts.after);
    } else {
      setText(wordCenter, value);
    }
  }

  function paint(snapshot: PlaybackSnapshot) {
    const { state, position } = snapshot;
    screen.dataset.state = state;
    paintWord(position);
    void presence.setActive(playback.active);
    countdown.hidden = snapshot.countdown === null;
    if (state === "reading") return;
    if (state === "countdown") newRun = true;

    for (const control of controls) control.inert = playback.active;
    if (snapshot.countdown !== null) {
      const value = String(snapshot.countdown);
      setText(countdown, value);
      countdown.setAttribute("aria-label", text("dyn.countdown").replace("{n}", value));
    }

    const current = passages[snapshot.passage];
    const start = current?.startWord ?? 0;
    const end = current?.endWord ?? plan.words.length;
    for (const { span, offset } of neighbors) {
      const index = position + offset;
      setText(span, index >= start && index < end ? (plan.words[index]?.text ?? "") : "");
    }
    if (state === "chunkEnd") setText(label, text("dyn.endChunk"));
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
    track.max = end - start;
    track.value = position - start + 1;
    play.classList.toggle("dyn-skip", state === "chunkEnd");
    play.setAttribute("aria-label", text(state === "chunkEnd" ? "dyn.nextChunk" : "dyn.play"));
    play.disabled = state === "bookEnd";
    if (state === "bookEnd") showEnd();
  }

  const playback = new Playback({
    durations,
    passages,
    session,
    continueAtChunkEnd: options.continueAtChunkEnd ?? false,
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
    choices.append(toLibrary, restart);
    body.append(node("p", text("book.end.body").replace("{title}", title)), choices);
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
    close();
  };
  // A tap anywhere pauses the countdown or the reading (TELAS §1.3).
  screen.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("button")) return;
    if (playback.active) pause();
  });
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", pause);
  window.addEventListener("pagepace-back", onBack);

  function close() {
    playback.destroy();
    void presence.setActive(false);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("blur", pause);
    window.removeEventListener("pagepace-back", onBack);
    endDialog?.close();
    screen.remove();
    if (app) app.inert = false;
    returnFocus?.focus({ preventScroll: true });
  }

  // The library stays behind the reader, out of reach of taps and focus.
  const app = document.querySelector("main");
  if (app) app.inert = true;
  returnFocus?.blur();
  document.body.append(screen);
  paint(playback.snapshot);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) screen.classList.add("dyn-still");
  else {
    void motionPreferences.get().then(
      ({ reduced }) => screen.classList.toggle("dyn-still", reduced),
      () => undefined,
    );
  }
  reopen = (next) => {
    close();
    openDynamicReader(book, title, text, { ...options, ...next });
  };
  return { close, playback };
}
