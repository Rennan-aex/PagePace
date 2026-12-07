import { SCHEMA_VERSION } from "../../../../packages/schema/src/version.ts";

export const volume = { books: 200, notes: 5_000, boxes: 300_000 };
export const term = "girassol";
export const tag = "tema-7";
export const sampleBook = 100;
export const samplePage = 12;

const paragraph = "O céu mudou de cor. Pela manhã, as crianças anotaram os sinais de chuva e desenharam as nuvens. ";
const noteText = "A personagem volta à biblioteca para conferir o diário de viagem. A sequência ajuda a localizar a referência no capítulo.";

export function makeBook(id, bytes) {
  const blocks = Array.from({ length: Math.ceil(bytes / 670) }, (_, index) => {
    const page = Math.floor(index / 4);
    return {
      id: `b${index}`,
      kind: "paragraph",
      runs: [{ text: paragraph.repeat(5) }],
      origin: { pageFrom: page, pageTo: page },
      confidence: 1,
      flags: [],
    };
  });
  const book = {
    schemaVersion: SCHEMA_VERSION,
    id: id.toString(16).padStart(64, "0"),
    source: { fileName: `livro-${id}.pdf`, pageCount: Math.ceil(blocks.length / 4) },
    metadata: { title: `Livro sintético ${id}`, language: "pt" },
    toc: [],
    blocks,
    extraction: { tool: "synthetic", version: "1", avgConfidence: 1, warnings: [] },
  };
  const encoder = new TextEncoder();
  const padding = bytes - encoder.encode(JSON.stringify(book)).byteLength;
  const charactersPerBlock = Math.floor(padding / blocks.length);
  for (const block of blocks) block.runs[0].text += "x".repeat(charactersPerBlock);
  blocks.at(-1).runs[0].text += "x".repeat(padding % blocks.length);
  const payload = JSON.stringify(book);
  if (encoder.encode(payload).byteLength !== bytes) throw new Error("Unexpected Book size");
  return { id, payload };
}

export function makeNote(id) {
  return {
    id,
    bookId: id % volume.books,
    blockId: `b${id % 70}`,
    startOffset: 0,
    endOffset: 8,
    body: `Nota ${id}. ${noteText} ${id % 43 === 0 ? term : "capítulo"}.`,
    tag: `tema-${id % 25}`,
  };
}

export function makeBox(id) {
  const column = id % 5;
  const row = Math.floor(id / 5) % 10;
  return {
    id,
    bookId: Math.floor(id / 1500),
    page: Math.floor(id / 50) % 30 + 1,
    text: ["paisagem", "viagem", "próximo", "página", "diário"][column],
    x: 20 + column * 115,
    y: 32 + row * 64,
    width: 92 - id % 13,
    height: 15 + id % 5,
  };
}
