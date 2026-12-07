import { buildBook } from "../../../../packages/extractor/src/book";
import {
  extractionCacheKeyFor,
  readCachedBook,
  writeCachedBook,
} from "../../../../packages/extractor/src/cache";
import { ingestPdfjs } from "../../../../packages/extractor/src/ingest/pdfjs";
import { sha256Hex } from "../../../../packages/extractor/src/ingest/sha256";
import { extractStream } from "../../../../packages/extractor/src/pipeline";
import { openCache } from "./cache";
import type { ExtractionRequest, ExtractionResponse, Metrics, Stage } from "./protocol";

function send(message: ExtractionResponse): void {
  self.postMessage(message);
}

function stage(name: Stage): void {
  send({ type: "stage", stage: name, at: performance.timeOrigin + performance.now() });
}

async function run({ bytes, fileName, mode }: ExtractionRequest): Promise<Metrics> {
  const started = performance.now();
  const input = new Uint8Array(bytes);
  const options = {
    fileName,
    assets: {
      standardFontDataUrl: new URL("/pdfjs/standard_fonts/", self.location.href).href,
      cMapUrl: new URL("/pdfjs/cmaps/", self.location.href).href,
      wasmUrl: new URL("/pdfjs/wasm/", self.location.href).href,
      cMapPacked: true,
    },
  };
  let pages = 0;
  let cacheKeyMs = 0;
  let cacheReadMs = 0;
  let cacheWriteMs = 0;
  let extractionMs = 0;
  let firstPageMs = null;
  let firstBlocksMs = null;
  const pageIntervalsMs: number[] = [];
  const cache = mode === "batch" ? null : await openCache();
  const keyStarted = performance.now();
  const key = cache ? extractionCacheKeyFor(input) : "";
  if (cache) cacheKeyMs = performance.now() - keyStarted;
  let book = null;
  if (cache && mode === "cache") {
    stage("cacheRead");
    const readStarted = performance.now();
    book = await readCachedBook(cache, key);
    cacheReadMs = performance.now() - readStarted;
    if (!book) throw new Error(`Cache miss for ${fileName}`);
  }
  const cacheHit = book !== null;

  if (mode === "batch") {
    stage("batch");
    const extractionStarted = performance.now();
    const raw = await ingestPdfjs(input, options);
    book = buildBook(raw);
    extractionMs = performance.now() - extractionStarted;
  } else if (cache && mode === "stream") {
    stage("stream");
    const extractionStarted = performance.now();
    let lastPage = extractionStarted;
    for await (const event of extractStream(input, options)) {
      const now = performance.now();
      if (event.type === "page") {
        firstPageMs ??= now - extractionStarted;
        pageIntervalsMs.push(now - lastPage);
        lastPage = now;
        send({ type: "page", pages: ++pages });
      } else if (event.type === "blocks") {
        firstBlocksMs ??= now - extractionStarted;
      } else {
        book = event.book;
      }
    }
    extractionMs = performance.now() - extractionStarted;
    if (!book) throw new Error("Extraction did not emit a book");
    stage("cacheWrite");
    const writeStarted = performance.now();
    await writeCachedBook(cache, key, book);
    cacheWriteMs = performance.now() - writeStarted;
  }
  if (!book) throw new Error("Book unavailable");
  stage("bookSize");
  const encoded = new TextEncoder().encode(JSON.stringify(book));
  const bookHash = sha256Hex(encoded);

  return {
    pages: book.source.pageCount, blocks: book.blocks.length, bookBytes: encoded.byteLength, bookHash, cacheHit,
    cacheKeyMs, cacheReadMs, cacheWriteMs, extractionMs, firstPageMs, firstBlocksMs,
    pageIntervalsMs, workerMs: performance.now() - started,
  };
}

self.addEventListener("message", (event: MessageEvent<ExtractionRequest>) => {
  void run(event.data).then(
    (metrics) => send({ type: "done", metrics }),
    (error: unknown) => send({ type: "error", message: String(error) }),
  );
});
