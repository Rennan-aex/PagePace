import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { desktopFileUrl, isDesktop } from "./desktop";
import { INLINE_PDFJS_WORKER } from "./pdfjs-inline";
import type { TitleRequest, TitleResponse } from "./title-protocol";

/**
 * How long the import dialog waits for the title of the first pages (REV-X02). The PO
 * asked for 100 ms and accepts up to 1 s: on the Redmi, PDF.js opens the book and reads
 * the text of its first pages in about 0.35 s. Only fields the user has not touched change
 * (LACUNAS L-REV-X02-4).
 */
export const QUICK_TITLE_WAIT_MS = 1000;

let warm: Worker | undefined;

function titleWorker() {
  // Vite needs each worker's options written out to bundle it.
  return isDesktop()
    ? new Worker(new URL("./title.worker.ts", import.meta.url), {
        type: "module",
        name: INLINE_PDFJS_WORKER,
      })
    : new Worker(new URL("./title.worker.ts", import.meta.url), { type: "module" });
}
let dataUri: Promise<string> | undefined;

/** The app's data folder as a URI, asked once: each bridge call costs tens of ms. */
function dataFolder(): Promise<string> {
  dataUri ??= Filesystem.getUri({ directory: Directory.Data, path: "" }).then(({ uri }) =>
    uri.replace(/\/+$/, ""),
  );
  return dataUri;
}

/** Starts the title worker before the file arrives (when the picker opens). */
export function warmQuickTitle() {
  warm ??= titleWorker();
  if (!isDesktop()) void dataFolder().catch(() => (dataUri = undefined));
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
      // How long the first pages took, for the wait of the dialog (read over DevTools).
      performance.clearMeasures("pagepace-quick-title");
      performance.measure("pagepace-quick-title", {
        start: started,
        duration: performance.now() - started,
        detail: response,
      });
      resolve(response);
    };
    const timer = setTimeout(() => done({}), limitMs);
    // Windows (M5-T02): the shell serves the private copy through its asset protocol.
    const url = isDesktop()
      ? desktopFileUrl(pdfPath)
      : dataFolder().then((folder) =>
          Capacitor.convertFileSrc(`${folder}/${pdfPath.replace(/^\/+/, "")}`),
        );
    url
      .then((url) => {
        worker = warm ?? titleWorker();
        warm = undefined;
        worker.onmessage = ({ data }: MessageEvent<TitleResponse>) => done(data);
        worker.onerror = () => done({});
        const request: TitleRequest = { url, fileName };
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
