import { describe, expect, it } from "vitest";
import type { Passage } from "./passages";
import { type FrameScheduler, Playback, type PlaybackSnapshot } from "./playback";

/** A 60 Hz display; `jitter` returns extra milliseconds for each frame. */
function simulatedClock(jitter: (frame: number) => number = () => 0) {
  const period = 1000 / 60;
  let time = 0;
  let frame = 0;
  let next = 1;
  const pending = new Map<number, (time: number) => void>();
  const scheduler: FrameScheduler = {
    now: () => time,
    request(callback) {
      pending.set(next, callback);
      return next++;
    },
    cancel(handle) {
      pending.delete(handle);
    },
  };
  return {
    scheduler,
    get time() {
      return time;
    },
    /** Runs frames until `until` (ms) or until nothing waits for a frame. */
    run(until: number) {
      while (pending.size > 0 && time < until) {
        frame += 1;
        time = frame * period + jitter(frame);
        const callbacks = [...pending.values()];
        pending.clear();
        for (const callback of callbacks) callback(time);
      }
    },
  };
}

function passages(...sizes: number[]): Passage[] {
  let start = 0;
  return sizes.map((size) => {
    const passage: Passage = { kind: "sentence", startWord: start, endWord: start + size };
    start += size;
    return passage;
  });
}

function setup(durations: number[], list: Passage[], clock = simulatedClock()) {
  const session = { numberedCountdownSeen: false };
  const changes: Array<PlaybackSnapshot & { time: number }> = [];
  const shown: Array<[number, number]> = [];
  const playback = new Playback({
    durations,
    passages: list,
    session,
    scheduler: clock.scheduler,
    onChange: (snapshot) => changes.push({ ...snapshot, time: clock.time }),
    onWord: (position, time) => shown.push([position, time]),
  });
  return { playback, session, changes, shown, clock };
}

describe("Playback countdown", () => {
  it("counts 3, 2, 1 for 1.5 s on the first play and 0.5 s silently after", () => {
    const { playback, changes, shown, clock } = setup(Array(20).fill(100), passages(20));
    playback.play();
    clock.run(1_400);
    expect(changes.map((change) => change.countdown).filter((n) => n !== null)).toEqual([3, 2, 1]);
    clock.run(1_600);
    expect(shown[0]?.[0]).toBe(0);
    expect(Math.abs((shown[0]?.[1] ?? 0) - 1_500)).toBeLessThanOrEqual(1000 / 120);

    playback.pause();
    const pausedAt = clock.time;
    playback.play();
    clock.run(pausedAt + 1_000);
    const resumed = shown.find(([, time]) => time > pausedAt) as [number, number];
    expect(changes.filter((c) => c.time > pausedAt).every((c) => c.countdown === null)).toBe(true);
    expect(Math.abs(resumed[1] - pausedAt - 500)).toBeLessThanOrEqual(1000 / 60);
  });

  it("shows the numbers again when the first countdown is interrupted", () => {
    const { playback, session, changes, clock } = setup(Array(5).fill(100), passages(5));
    playback.play();
    clock.run(600);
    playback.pause();
    expect(session.numberedCountdownSeen).toBe(false);
    changes.length = 0;
    playback.play();
    clock.run(clock.time + 400);
    expect(changes[0]?.countdown).toBe(3);
  });

  it("keeps the session flag across books", () => {
    const session = { numberedCountdownSeen: true };
    const clock = simulatedClock();
    const states: PlaybackSnapshot[] = [];
    const playback = new Playback({
      durations: [100, 100],
      passages: passages(2),
      session,
      scheduler: clock.scheduler,
      onChange: (snapshot) => states.push(snapshot),
    });
    playback.play();
    expect(states[0]).toMatchObject({ state: "countdown", countdown: null });
  });

  it("counts the seconds chosen for a selected passage on every play (A-028)", () => {
    const clock = simulatedClock();
    const session = { numberedCountdownSeen: true };
    const changes: PlaybackSnapshot[] = [];
    const shown: number[] = [];
    const playback = new Playback({
      durations: Array(30).fill(100),
      passages: passages(30),
      session,
      scheduler: clock.scheduler,
      countdownSeconds: 2,
      onChange: (snapshot) => changes.push(snapshot),
      onWord: (_, time) => shown.push(time),
    });
    playback.play();
    clock.run(2_100);
    expect(changes.map((change) => change.countdown).filter((n) => n !== null)).toEqual([2, 1]);
    expect(Math.abs((shown[0] ?? 0) - 2_000)).toBeLessThanOrEqual(1000 / 60);
    playback.pause();
    changes.length = 0;
    playback.play();
    expect(changes[0]?.countdown).toBe(2);
  });

  it("starts a selected passage at once with no countdown", () => {
    const clock = simulatedClock();
    const states: PlaybackSnapshot[] = [];
    const playback = new Playback({
      durations: [100, 100],
      passages: passages(2),
      session: { numberedCountdownSeen: false },
      scheduler: clock.scheduler,
      countdownSeconds: 0,
      onChange: (snapshot) => states.push(snapshot),
    });
    playback.play();
    clock.run(20);
    expect(states.map((state) => state.state)).toEqual(["countdown", "reading"]);
    expect(states.every((state) => state.countdown === null)).toBe(true);
  });
});

describe("Playback rhythm", () => {
  it("holds each word for its own duration", () => {
    const durations = [100, 300, 100, 500, 100];
    const { playback, shown, clock } = setup(durations, passages(5));
    playback.play();
    clock.run(10_000);
    const gaps = shown.slice(1).map(([, time], i) => time - (shown[i] as [number, number])[1]);
    gaps.forEach((gap, i) => {
      expect(Math.abs(gap - (durations[i] as number))).toBeLessThanOrEqual(1000 / 60);
    });
  });

  it("meets the S-A7 exit at 800 wpm over 1,600 words with a jittery clock", () => {
    // Deterministic jitter of up to ±3 ms and one late frame every 97 frames.
    const jitter = (frame: number) => ((frame * 7919) % 7) - 3 + (frame % 97 === 0 ? 12 : 0);
    const durations = Array(1_600).fill(75);
    const { playback, shown, clock } = setup(durations, passages(1_600), simulatedClock(jitter));
    playback.play();
    clock.run(200_000);
    expect(playback.snapshot.state).toBe("bookEnd");
    expect(shown).toHaveLength(1_600);
    const start = (shown[0] as [number, number])[1];
    const errors = shown
      .slice(1)
      .map(([, time], i) => Math.abs(time - (shown[i] as [number, number])[1] - 75));
    const elapsed = clock.time - start;
    const drift = Math.abs(elapsed - 1_600 * 75) / (1_600 * 75);
    errors.sort((a, b) => a - b);
    expect(drift).toBeLessThan(0.01);
    expect(errors[Math.ceil(errors.length * 0.95) - 1]).toBeLessThanOrEqual(1000 / 60);
  });

  it("changes at most one word per frame after a long stall", () => {
    const stall = (frame: number) => (frame >= 100 ? 300 : 0);
    const { playback, shown, clock } = setup(
      Array(40).fill(20),
      passages(40),
      simulatedClock(stall),
    );
    playback.play();
    clock.run(5_000);
    const times = shown.map(([, time]) => time);
    expect(new Set(times).size).toBe(times.length);
  });
});

describe("Playback passages", () => {
  it("stops at the end of a passage and ▶ goes on to the next one", () => {
    const { playback, clock } = setup(Array(6).fill(100), passages(3, 3));
    playback.play();
    clock.run(10_000);
    expect(playback.snapshot).toMatchObject({ state: "chunkEnd", position: 2, passage: 0 });
    playback.play();
    expect(playback.snapshot).toMatchObject({ state: "countdown", position: 3, passage: 1 });
    clock.run(20_000);
    expect(playback.snapshot).toMatchObject({ state: "bookEnd", position: 5 });
  });

  it("goes on by itself with Continue", () => {
    const { playback, clock } = setup(Array(6).fill(100), passages(3, 3));
    playback.setContinueAtChunkEnd(true);
    playback.play();
    clock.run(10_000);
    expect(playback.snapshot).toMatchObject({ state: "bookEnd", position: 5 });
  });

  it("waits the chosen gap on the last word before the next passage", () => {
    const { playback, shown, clock } = setup(Array(6).fill(100), passages(3, 3));
    playback.setContinueAtChunkEnd(true);
    playback.setChunkGapMs(2_000);
    playback.play();
    clock.run(10_000);
    expect(playback.snapshot).toMatchObject({ state: "bookEnd", position: 5 });
    const lastOfFirst = shown.find(([position]) => position === 2) as [number, number];
    const firstOfNext = shown.find(([position]) => position === 3) as [number, number];
    // 100 ms of the word plus the 2 s gap, to the nearest frame.
    expect(Math.abs(firstOfNext[1] - lastOfFirst[1] - 2_100)).toBeLessThanOrEqual(1000 / 60);
    const secondOfNext = shown.find(([position]) => position === 4) as [number, number];
    expect(Math.abs(secondOfNext[1] - firstOfNext[1] - 100)).toBeLessThanOrEqual(1000 / 60);
  });

  it("waits the gap again after a pause on the last word", () => {
    const { playback, shown, clock } = setup(Array(6).fill(100), passages(3, 3));
    playback.setContinueAtChunkEnd(true);
    playback.setChunkGapMs(2_000);
    playback.play();
    clock.run(2_500);
    expect(playback.snapshot).toMatchObject({ state: "reading", position: 2 });
    playback.pause();
    const pausedAt = clock.time;
    playback.play();
    clock.run(pausedAt + 1_500);
    expect(playback.snapshot.position).toBe(2);
    clock.run(pausedAt + 3_000);
    expect(shown.some(([position]) => position === 3)).toBe(true);
  });

  it("moves by words and passages while paused", () => {
    const { playback } = setup(Array(9).fill(100), passages(3, 3, 3));
    playback.step(4);
    expect(playback.snapshot).toMatchObject({ position: 4, passage: 1 });
    playback.passageStart();
    expect(playback.snapshot.position).toBe(3);
    playback.passageStart();
    expect(playback.snapshot.position).toBe(0);
    playback.nextPassage();
    playback.nextPassage();
    expect(playback.snapshot.position).toBe(6);
    playback.nextPassage();
    expect(playback.snapshot.position).toBe(6);
    playback.step(-50);
    expect(playback.snapshot.position).toBe(0);
    playback.step(50);
    expect(playback.snapshot.position).toBe(8);
  });

  it("pauses from reading and keeps the word", () => {
    const { playback, clock } = setup(Array(10).fill(100), passages(10));
    playback.play();
    clock.run(1_750);
    expect(playback.active).toBe(true);
    playback.pause();
    expect(playback.active).toBe(false);
    expect(playback.snapshot).toMatchObject({ state: "paused", position: 2 });
  });
});
