import { readTitlePages } from "@pagepace/extractor/src/ingest/pdfjs";
import { guessTitle, TITLE_PAGES } from "@pagepace/extractor/src/titlepage";
import type { TitleRequest, TitleResponse } from "./title-protocol";

// REV-X02: the extractor reads the first pages; the app only receives the guess (rule 3).
self.addEventListener("message", (event: MessageEvent<TitleRequest>) => {
  const { url, fileName } = event.data;
  const assets = new URL(`${import.meta.env.BASE_URL}pdfjs/`, self.location.origin);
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
  )
    .then((read) => {
      const response: TitleResponse = guessTitle({ ...read, fileName });
      self.postMessage(response);
    })
    .catch(() => self.postMessage({} satisfies TitleResponse));
});
