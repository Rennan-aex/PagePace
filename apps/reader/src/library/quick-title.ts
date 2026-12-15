import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import type { TitleRequest, TitleResponse } from "./title-protocol";

/**
 * How long the import dialog waits for the title of the first pages (REV-X02). The PO
 * asked for 100 ms; on the Redmi, PDF.js takes about 0.4 s to open a book and read its
 * first pages, so the dialog waits longer and only fields the user has not touched change
 * (LACUNAS L-REV-X02-4).
 */
export const QUICK_TITLE_WAIT_MS = 1500;

let warm: Worker | undefined;

/** Starts the title worker before the file arrives (when the picker opens). */
export function warmQuickTitle() {
  warm ??= new Worker(new URL("./title.worker.ts", import.meta.url), { type: "module" });
}

/**
 * Starts reading the title and author of a just-copied PDF in a worker. Resolves with
 * whatever was found, or nothing after [limitMs]; the worker stops either way.
 */
export function readQuickTitle(
  pdfPath: string,
  fileName: string,
  limitMs = 2000,
): Promise<TitleResponse> {
  return new Promise((resolve) => {
    let worker: Worker | undefined;
    const started = performance.now();
    const done = (response: TitleResponse) => {
      clearTimeout(timer);
      worker?.terminate();
      // How long the first pages took, for the 100 ms of the dialog (read over DevTools).
      performance.clearMeasures("pagepace-quick-title");
      performance.measure("pagepace-quick-title", {
        start: started,
        duration: performance.now() - started,
        detail: response,
      });
      resolve(response);
    };
    const timer = setTimeout(() => done({}), limitMs);
    Filesystem.getUri({ directory: Directory.Data, path: pdfPath })
      .then(({ uri }) => {
        worker =
          warm ?? new Worker(new URL("./title.worker.ts", import.meta.url), { type: "module" });
        warm = undefined;
        worker.onmessage = ({ data }: MessageEvent<TitleResponse>) => done(data);
        worker.onerror = () => done({});
        const request: TitleRequest = { url: Capacitor.convertFileSrc(uri), fileName };
        worker.postMessage(request);
      })
      .catch(() => done({}));
  });
}

/** [guess] if it arrives within [waitMs], otherwise nothing (the dialog keeps its default). */
export function within<T extends object>(
  guess: Promise<T>,
  waitMs = QUICK_TITLE_WAIT_MS,
): Promise<Partial<T>> {
  return Promise.race([
    guess,
    new Promise<Partial<T>>((resolve) => setTimeout(() => resolve({}), waitMs)),
  ]);
}
