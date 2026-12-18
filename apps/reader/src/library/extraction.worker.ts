import { ScannedPdfError } from "@pagepace/extractor/src/ingest/text-layer";
import { extractStream } from "@pagepace/extractor/src/pipeline";
import type { ExtractionRequest, ExtractionResponse } from "./extraction-protocol";
import { warmPdfjs } from "./pdfjs-worker-adapter";

function send(message: ExtractionResponse) {
  self.postMessage(message);
}

async function extract({ url, sha256, fileName }: ExtractionRequest) {
  const started = performance.now();
  await warmPdfjs();
  const assets = new URL(`${import.meta.env.BASE_URL}pdfjs/`, self.location.origin);
  let total = 0;
  let organizing = false;
  for await (const event of extractStream(
    { url, sha256 },
    {
      fileName,
      onPageCount(pageCount) {
        total = pageCount;
        send({ type: "page", page: 0, total });
      },
      assets: {
        standardFontDataUrl: new URL("standard_fonts/", assets).href,
        cMapUrl: new URL("cmaps/", assets).href,
        wasmUrl: new URL("wasm/", assets).href,
        cMapPacked: true,
      },
    },
  )) {
    if (event.type === "page") {
      send({ type: "page", page: event.page.index + 1, total });
    } else if (event.type === "blocks" && !organizing) {
      organizing = true;
      send({ type: "organizing" });
    } else if (event.type === "book") {
      send({ type: "done", book: event.book, extractionMs: performance.now() - started });
    }
  }
}

self.addEventListener("message", (event: MessageEvent<ExtractionRequest>) => {
  void extract(event.data).catch((error: unknown) => {
    const name = error instanceof Error ? error.name : undefined;
    const reason =
      error instanceof ScannedPdfError
        ? "scanned"
        : name === "PasswordException"
          ? "password"
          : "failed";
    send({ type: "error", reason });
  });
});
