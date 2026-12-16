import type { OcrPageInput } from "@pagepace/extractor/src/ingest/ocr";
import { buildOcrBook, ocrPageName, parseOcrPage } from "./ocr-book";
import type { OcrBookRequest, OcrBookResponse } from "./ocr-protocol";

function send(message: OcrBookResponse) {
  self.postMessage(message);
}

/** Reads every saved page in order and builds the Book off the screen thread (A-093). */
async function build(request: OcrBookRequest) {
  const pages: OcrPageInput[] = [];
  for (let index = 0; index < request.pageCount; index += 1) {
    const name = ocrPageName(index);
    const response = await fetch(`${request.folderUrl}/${name}`);
    if (!response.ok) throw new Error(`missing ${name}`);
    pages.push(parseOcrPage(await response.json(), index));
  }
  send({ type: "done", book: buildOcrBook(pages, request) });
}

self.addEventListener("message", (event: MessageEvent<OcrBookRequest>) => {
  void build(event.data).catch(() => send({ type: "error" }));
});
