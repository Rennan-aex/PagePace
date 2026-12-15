import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import type { TitleRequest, TitleResponse } from "./title-protocol";

/** How long the import dialog waits for the title of the first pages (REV-X02, PO). */
export const QUICK_TITLE_WAIT_MS = 100;

/**
 * Starts reading the title and author of a just-copied PDF in a worker. Resolves with
 * whatever was found, or nothing after [limitMs]; the worker stops either way.
 */
export function readQuickTitle(
  pdfPath: string,
  fileName: string,
  limitMs = 5000,
): Promise<TitleResponse> {
  return new Promise((resolve) => {
    let worker: Worker | undefined;
    const done = (response: TitleResponse) => {
      clearTimeout(timer);
      worker?.terminate();
      resolve(response);
    };
    const timer = setTimeout(() => done({}), limitMs);
    Filesystem.getUri({ directory: Directory.Data, path: pdfPath })
      .then(({ uri }) => {
        worker = new Worker(new URL("./title.worker.ts", import.meta.url), { type: "module" });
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
