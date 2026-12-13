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
