/** Whether the app's own screen is on display, and when that changes. */
export interface Visibility {
  visible(): boolean;
  /** Calls `listener` on each change; the returned function stops it. */
  onChange(listener: () => void): () => void;
}

/** The WebView page: hidden while the PDF viewer covers it or the app is in the background. */
export function documentVisibility(target: Document = document): Visibility {
  return {
    visible: () => target.visibilityState !== "hidden",
    onChange(listener) {
      target.addEventListener("visibilitychange", listener);
      return () => target.removeEventListener("visibilitychange", listener);
    },
  };
}

function whenVisible(visibility: Visibility) {
  return new Promise<void>((resolve) => {
    const stop = visibility.onChange(() => {
      if (!visibility.visible()) return;
      stop();
      resolve();
    });
    if (visibility.visible()) {
      stop();
      resolve();
    }
  });
}

/**
 * Runs heavy work only while the app's screen is visible (M3-T06, A-093). With the PDF viewer
 * open, the work would share the phone with the scrolling and go past the memory budget, so it
 * waits; if the screen is hidden mid-way, the signal aborts it and it starts again from the
 * beginning once the screen is back. `waiting` runs each time it has to wait.
 */
export async function runWhileVisible<T>(
  visibility: Visibility,
  work: (signal: AbortSignal) => Promise<T>,
  waiting: () => void = () => undefined,
): Promise<T> {
  for (;;) {
    if (!visibility.visible()) {
      waiting();
      await whenVisible(visibility);
    }
    const controller = new AbortController();
    const stop = visibility.onChange(() => {
      if (!visibility.visible()) controller.abort();
    });
    try {
      return await work(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) throw error;
    } finally {
      stop();
    }
  }
}

/**
 * Runs work that can hold still (A-117): it starts only with the screen visible and, when
 * the screen is hidden mid-way (the PDF viewer opened over the library), it is told to
 * pause and later to resume, keeping its progress. `waiting` runs each time the screen
 * hides and `resumed` each time it comes back.
 */
export async function runPausingWhileHidden<T>(
  visibility: Visibility,
  work: (onPause: (listener: (paused: boolean) => void) => void) => Promise<T>,
  waiting: () => void = () => undefined,
  resumed: () => void = () => undefined,
): Promise<T> {
  if (!visibility.visible()) {
    waiting();
    await whenVisible(visibility);
  }
  let paused = false;
  const listeners: ((paused: boolean) => void)[] = [];
  const stop = visibility.onChange(() => {
    const hidden = !visibility.visible();
    if (hidden === paused) return;
    paused = hidden;
    if (hidden) waiting();
    else resumed();
    for (const listener of listeners) listener(hidden);
  });
  try {
    return await work((listener) => {
      listeners.push(listener);
    });
  } finally {
    stop();
  }
}

/** The book left the library while it was being processed (REV-X03). */
export class BookRemovedError extends Error {
  constructor() {
    super("Book removed");
    this.name = "BookRemovedError";
  }
}

/** A signal that aborts when either of two does, with the first one's reason. */
export function eitherSignal(first: AbortSignal, second: AbortSignal): AbortSignal {
  if (first.aborted) return first;
  if (second.aborted) return second;
  const controller = new AbortController();
  const forward = (source: AbortSignal) => () => {
    first.removeEventListener("abort", fromFirst);
    second.removeEventListener("abort", fromSecond);
    controller.abort(source.reason);
  };
  const fromFirst = forward(first);
  const fromSecond = forward(second);
  first.addEventListener("abort", fromFirst, { once: true });
  second.addEventListener("abort", fromSecond, { once: true });
  return controller.signal;
}
