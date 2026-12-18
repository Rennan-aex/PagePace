import { readTitlePages } from "@pagepace/extractor/src/ingest/pdfjs";
import { guessTitle, TITLE_PAGES } from "@pagepace/extractor/src/titlepage";
import { warmPdfjs } from "./pdfjs-worker-adapter";
import type { TitleRequest, TitleResponse } from "./title-protocol";

// Started while the file picker is open, so PDF.js is ready when the file arrives.
const ready = warmPdfjs();

// REV-X02: the extractor reads the first pages; the app only receives the guess (rule 3).
self.addEventListener("message", (event: MessageEvent<TitleRequest>) => {
  const { url, fileName } = event.data;
  const started = performance.now();
  const assets = new URL(`${import.meta.env.BASE_URL}pdfjs/`, self.location.origin);
  ready
    .then(() =>
      readTitlePages(
        { url, sha256: "" },
        {
          pages: TITLE_PAGES,
          assets: {
            standardFontDataUrl: new URL("standard_fonts/", assets).href,
            cMapUrl: new URL("cmaps/", assets).href,
            wasmUrl: new URL("wasm/", assets).href,
            cMapPacked: true,
          },
        },
      ),
    )
    .then((read) => {
      const response: TitleResponse = {
        ...guessTitle({ ...read, fileName }),
        readMs: performance.now() - started,
      };
      self.postMessage(response);
    })
    .catch(() => self.postMessage({} satisfies TitleResponse));
});
