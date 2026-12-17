// M2-T02: playback clock and states of the dynamic reader (TELAS-leitor-dinamico
// §1, A-026, A-051). No DOM: frames come from an injected scheduler, so tests
// drive it with a simulated clock. Word changes aim at absolute deadlines from
// the start of reading (S-A7): a late frame never delays the following words,
// and at most one word changes per frame.
import type { Passage } from "./passages";

export interface FrameScheduler {
  now(): number;
  request(callback: (time: number) => void): number;
  cancel(handle: number): void;
}

export const browserScheduler: FrameScheduler = {
  now: () => performance.now(),
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/** Each step of the countdown: 3, 2 and 1 on the first play; one silent step after (A-051). */
export const COUNTDOWN_STEP_MS = 500;
export const FIRST_COUNTDOWN_STEPS = 3;
const DEFAULT_FRAME_MS = 1000 / 60;
const FRAME_SAMPLES = 31;

export type PlaybackState = "paused" | "countdown" | "reading" | "chunkEnd" | "bookEnd";

export interface PlaybackSnapshot {
  state: PlaybackState;
  /** Index of the current word in the plan. */
  position: number;
  /** Index of the passage holding the current word. */
  passage: number;
  /** Number shown by the first countdown (3, 2, 1), or null. */
  countdown: number | null;
}

/** Shared by every book of an app session: the numbered countdown shows once. */
export interface PlaybackSession {
  numberedCountdownSeen: boolean;
}

export interface PlaybackOptions {
  /** Milliseconds of each word (see `wordDurations`). */
  durations: readonly number[];
  /** Contiguous passages of the chosen kind, covering every word. */
  passages: readonly Passage[];
  session: PlaybackSession;
  scheduler?: FrameScheduler;
  position?: number;
  /** "Ao fim de cada trecho": false stops (default), true goes on by itself. */
  continueAtChunkEnd?: boolean;
  /**
   * With `continueAtChunkEnd`, milliseconds the last word of a passage stays on screen
   * before the next passage starts ("Pausa antes do próximo trecho"). 0 goes on at once.
   */
  chunkGapMs?: number;
  /**
   * Seconds of a numbered countdown (one number a second) on every play instead of the
   * session countdown: the selected passage of the PDF (A-028). 0 starts at once.
   */
  countdownSeconds?: number;
  onChange: (snapshot: PlaybackSnapshot) => void;
  /** Called on the frame each word appears; used by the S-A7 rehearsal. */
  onWord?: (position: number, frameTime: number) => void;
}

function median(values: readonly number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[ordered.length >> 1] as number;
}

export class Playback {
  private readonly durations: readonly number[];
  private readonly passages: readonly Passage[];
  private readonly session: PlaybackSession;
  private readonly scheduler: FrameScheduler;
  private readonly onChange: PlaybackOptions["onChange"];
  private readonly onWord: PlaybackOptions["onWord"];
  private continueAtChunkEnd: boolean;
  private chunkGapMs: number;
  /** The gap at the end of the current passage was already waited. */
  private gapWaited = false;
  private readonly countdownSeconds: number | undefined;
  private stepMs = COUNTDOWN_STEP_MS;
  private steps = FIRST_COUNTDOWN_STEPS;
  private state: PlaybackState = "paused";
  private position: number;
  private countdown: number | null = null;
  private numbered = false;
  private countdownEnd = 0;
  private deadline = 0;
  private handle: number | undefined;
  private lastFrame: number | undefined;
  private readonly gaps: number[] = [];

  constructor(options: PlaybackOptions) {
    this.durations = options.durations;
    this.passages = options.passages;
    this.session = options.session;
    this.scheduler = options.scheduler ?? browserScheduler;
    this.onChange = options.onChange;
    this.onWord = options.onWord;
    this.continueAtChunkEnd = options.continueAtChunkEnd ?? false;
    this.chunkGapMs = Math.max(0, options.chunkGapMs ?? 0);
    this.countdownSeconds = options.countdownSeconds;
    this.position = this.clamp(options.position ?? 0);
  }

  get snapshot(): PlaybackSnapshot {
    return {
      state: this.state,
      position: this.position,
      passage: this.passageIndex(this.position),
      countdown: this.countdown,
    };
  }

  /** Countdown or reading: the screen stays on and the system bars stay hidden. */
  get active(): boolean {
    return this.state === "countdown" || this.state === "reading";
  }

  /** Median frame period seen so far, used to pick the frame nearest each deadline. */
  get framePeriod(): number {
    return this.gaps.length === 0 ? DEFAULT_FRAME_MS : median(this.gaps);
  }

  setContinueAtChunkEnd(value: boolean): void {
    this.continueAtChunkEnd = value;
  }

  setChunkGapMs(value: number): void {
    this.chunkGapMs = Math.max(0, value);
  }

  play(): void {
    if (this.active || this.state === "bookEnd" || this.durations.length === 0) return;
    if (this.state === "chunkEnd") {
      const next = this.passages[this.passageIndex(this.position) + 1];
      if (next) this.position = next.startWord;
    }
    if (this.countdownSeconds !== undefined) {
      this.steps = Math.max(0, Math.trunc(this.countdownSeconds));
      this.stepMs = 1000;
      this.numbered = this.steps > 0;
    } else {
      this.numbered = !this.session.numberedCountdownSeen;
      this.steps = FIRST_COUNTDOWN_STEPS;
      this.stepMs = COUNTDOWN_STEP_MS;
    }
    const steps = this.countdownSeconds !== undefined ? this.steps : this.numbered ? this.steps : 1;
    this.countdownEnd = this.scheduler.now() + steps * this.stepMs;
    this.countdown = this.numbered ? steps : null;
    this.state = "countdown";
    this.lastFrame = undefined;
    this.emit();
    this.schedule();
  }

  pause(): void {
    if (!this.active) return;
    this.stop("paused");
  }

  /** Moves to a word and leaves the reader paused. */
  seek(position: number): void {
    this.position = this.clamp(position);
    this.stop("paused");
  }

  step(delta: number): void {
    this.seek(this.position + delta);
  }

  /** ⏮: start of the passage; from its first word, start of the previous one. */
  passageStart(): void {
    const index = this.passageIndex(this.position);
    const current = this.passages[index];
    if (!current) return;
    const previous = this.passages[index - 1];
    this.seek(
      this.position > current.startWord || !previous ? current.startWord : previous.startWord,
    );
  }

  /** ⏭: start of the next passage; the last passage stays where it is. */
  nextPassage(): void {
    const next = this.passages[this.passageIndex(this.position) + 1];
    if (next) this.seek(next.startWord);
  }

  destroy(): void {
    this.cancelFrame();
    this.state = "paused";
    this.countdown = null;
  }

  private stop(state: PlaybackState): void {
    this.cancelFrame();
    this.gapWaited = false;
    this.state = state;
    this.countdown = null;
    this.emit();
  }

  private clamp(position: number): number {
    const last = Math.max(0, this.durations.length - 1);
    return Math.min(last, Math.max(0, Math.trunc(position)));
  }

  private passageIndex(position: number): number {
    let low = 0;
    let high = this.passages.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      const passage = this.passages[middle] as Passage;
      if (position < passage.startWord) high = middle - 1;
      else if (position >= passage.endWord) low = middle + 1;
      else return middle;
    }
    return Math.max(0, Math.min(low, this.passages.length - 1));
  }

  private emit(): void {
    this.onChange(this.snapshot);
  }

  private schedule(): void {
    this.handle = this.scheduler.request(this.frame);
  }

  private cancelFrame(): void {
    if (this.handle !== undefined) this.scheduler.cancel(this.handle);
    this.handle = undefined;
  }

  private readonly frame = (time: number): void => {
    this.handle = undefined;
    if (!this.active) return;
    if (this.lastFrame !== undefined) {
      this.gaps.push(time - this.lastFrame);
      if (this.gaps.length > FRAME_SAMPLES) this.gaps.shift();
    }
    this.lastFrame = time;
    // A deadline is met on the frame nearest to it, never more than half a frame early.
    const due = (deadline: number) => time + this.framePeriod / 2 >= deadline;
    if (this.state === "countdown") {
      if (due(this.countdownEnd)) {
        if (this.numbered && this.countdownSeconds === undefined) {
          this.session.numberedCountdownSeen = true;
        }
        this.state = "reading";
        this.countdown = null;
        this.deadline = time + (this.durations[this.position] as number);
        this.onWord?.(this.position, time);
        this.emit();
      } else if (this.numbered) {
        const left = Math.ceil((this.countdownEnd - time) / this.stepMs);
        const shown = Math.min(this.steps, Math.max(1, left));
        if (shown !== this.countdown) {
          this.countdown = shown;
          this.emit();
        }
      }
    } else if (due(this.deadline)) {
      this.advance(time);
    }
    if (this.active) this.schedule();
  };

  private advance(time: number): void {
    const next = this.position + 1;
    if (next >= this.durations.length) {
      this.state = "bookEnd";
      this.emit();
      return;
    }
    const passage = this.passages[this.passageIndex(this.position)];
    if (passage && next >= passage.endWord) {
      if (!this.continueAtChunkEnd) {
        this.state = "chunkEnd";
        this.emit();
        return;
      }
      if (this.chunkGapMs > 0 && !this.gapWaited) {
        // The last word stays on screen for the gap; the next deadline moves the reader on.
        this.gapWaited = true;
        this.deadline += this.chunkGapMs;
        return;
      }
    }
    this.gapWaited = false;
    this.position = next;
    this.deadline += this.durations[next] as number;
    this.onWord?.(next, time);
    this.emit();
  }
}
