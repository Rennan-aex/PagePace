import { ScannedPdfError } from "@pagepace/extractor/src/ingest/text-layer";
import { extractStream } from "@pagepace/extractor/src/pipeline";
import type {
  ExtractionControl,
  ExtractionRequest,
  ExtractionResponse,
} from "./extraction-protocol";
import { warmPdfjs } from "./pdfjs-worker-adapter";

function send(message: ExtractionResponse) {
  self.postMessage(message);
}

// A-117: while the PDF viewer covers the library the extraction holds between two pages,
// keeping what it read, instead of starting over when the library is back.
let release: (() => void) | null = null;
let hold: Promise<void> | null = null;

function control({ type }: ExtractionControl) {
  if (type === "pause") {
    hold ??= new Promise((resolve) => {
      release = resolve;
    });
    return;
  }
  release?.();
  release = null;
  hold = null;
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
      // The next page is read only once the library is on screen again.
      while (hold) await hold;
    } else if (event.type === "blocks" && !organizing) {
      organizing = true;
      send({ type: "organizing" });
    } else if (event.type === "book") {
      send({ type: "done", book: event.book, extractionMs: performance.now() - started });
    }
  }
}

self.addEventListener("message", (event: MessageEvent<ExtractionRequest | ExtractionControl>) => {
  if ("type" in event.data) {
    control(event.data);
    return;
  }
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
