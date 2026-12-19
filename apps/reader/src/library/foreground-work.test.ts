import { describe, expect, it } from "vitest";
import {
  BookRemovedError,
  eitherSignal,
  runPausingWhileHidden,
  runWhileVisible,
  type Visibility,
} from "./foreground-work";

function fakeVisibility(initial: boolean) {
  let visible = initial;
  const listeners = new Set<() => void>();
  const visibility: Visibility = {
    visible: () => visible,
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    visibility,
    listeners,
    set(next: boolean) {
      visible = next;
      for (const listener of [...listeners]) listener();
    },
  };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("runWhileVisible", () => {
  it("runs at once while the screen is visible", async () => {
    const screen = fakeVisibility(true);
    let waited = 0;
    const result = await runWhileVisible(
      screen.visibility,
      async () => "book",
      () => waited++,
    );
    expect(result).toBe("book");
    expect(waited).toBe(0);
    expect(screen.listeners.size).toBe(0);
  });

  it("waits while the viewer covers the screen and starts when it is back", async () => {
    const screen = fakeVisibility(false);
    let started = 0;
    let waited = 0;
    const result = runWhileVisible(
      screen.visibility,
      async () => {
        started++;
        return started;
      },
      () => waited++,
    );
    await tick();
    expect(started).toBe(0);
    expect(waited).toBe(1);
    screen.set(true);
    await expect(result).resolves.toBe(1);
  });

  it("aborts when the screen is hidden mid-way and starts again from the beginning", async () => {
    const screen = fakeVisibility(true);
    const signals: AbortSignal[] = [];
    let waited = 0;
    const result = runWhileVisible(
      screen.visibility,
      (signal) => {
        signals.push(signal);
        if (signals.length === 2) return Promise.resolve("second run");
        return new Promise<string>((_, reject) => {
          signal.addEventListener("abort", () => reject(new Error("terminated")));
        });
      },
      () => waited++,
    );
    await tick();
    screen.set(false);
    await tick();
    expect(signals[0]?.aborted).toBe(true);
    expect(signals).toHaveLength(1);
    expect(waited).toBe(1);
    screen.set(true);
    await expect(result).resolves.toBe("second run");
    expect(signals).toHaveLength(2);
    expect(screen.listeners.size).toBe(0);
  });

  it("passes on a failure that did not come from hiding the screen", async () => {
    const screen = fakeVisibility(true);
    await expect(
      runWhileVisible(screen.visibility, async () => {
        throw new Error("scanned");
      }),
    ).rejects.toThrow("scanned");
    expect(screen.listeners.size).toBe(0);
  });
});

describe("eitherSignal (REV-X03)", () => {
  it("aborts with the reason of whichever signal aborts first", () => {
    const visible = new AbortController();
    const removal = new AbortController();
    const both = eitherSignal(visible.signal, removal.signal);
    expect(both.aborted).toBe(false);
    const reason = new BookRemovedError();
    removal.abort(reason);
    expect(both.aborted).toBe(true);
    expect(both.reason).toBe(reason);
    visible.abort(new Error("hidden"));
    expect(both.reason).toBe(reason);
  });

  it("is already aborted when one of them is", () => {
    const removal = new AbortController();
    removal.abort(new BookRemovedError());
    const both = eitherSignal(new AbortController().signal, removal.signal);
    expect(both.aborted).toBe(true);
    expect(both.reason).toBeInstanceOf(BookRemovedError);
  });
});

describe("runPausingWhileHidden (A-117)", () => {
  it("pauses while the viewer covers the screen and resumes without starting over", async () => {
    const screen = fakeVisibility(true);
    const events: string[] = [];
    let starts = 0;
    let finish: (value: string) => void = () => undefined;
    const result = runPausingWhileHidden(
      screen.visibility,
      (onPause) => {
        starts++;
        onPause((paused) => events.push(paused ? "pause" : "resume"));
        return new Promise<string>((resolve) => {
          finish = resolve;
        });
      },
      () => events.push("waiting"),
      () => events.push("resumed"),
    );
    await tick();
    screen.set(false);
    screen.set(false);
    screen.set(true);
    finish("book");
    expect(await result).toBe("book");
    expect(starts).toBe(1);
    expect(events).toEqual(["waiting", "pause", "resumed", "resume"]);
    expect(screen.listeners.size).toBe(0);
  });

  it("waits for the screen before it starts", async () => {
    const screen = fakeVisibility(false);
    let starts = 0;
    const result = runPausingWhileHidden(screen.visibility, async () => ++starts);
    await tick();
    expect(starts).toBe(0);
    screen.set(true);
    expect(await result).toBe(1);
  });

  it("lets a failure through and stops listening", async () => {
    const screen = fakeVisibility(true);
    await expect(
      runPausingWhileHidden(screen.visibility, async () => {
        throw new Error("failed");
      }),
    ).rejects.toThrow("failed");
    expect(screen.listeners.size).toBe(0);
  });
});
