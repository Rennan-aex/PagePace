#!/usr/bin/env node
// M4-T02: compares the Book the app built from the native OCR with the CLI's
// (`pnpm pagepace extract <pdf> --ocr`, tesseract.js) page by page, without printing any
// text of the book (rule 1): only word counts and the share of words both found.
// usage: node compare-books.mjs <app-book.json> <cli-book.json>
import { readFileSync } from "node:fs";

function wordsByPage(file) {
  const book = JSON.parse(readFileSync(file, "utf8"));
  const pages = new Map();
  for (const block of book.blocks) {
    const text = (block.runs ?? []).map((run) => run.text).join("");
    const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    const page = block.origin.pageFrom;
    pages.set(page, [...(pages.get(page) ?? []), ...words]);
  }
  return { pageCount: book.source.pageCount, pages };
}

/** Dice overlap of two word multisets: 1 = the same words, in any order. */
function overlap(a, b) {
  if (a.length + b.length === 0) return 1;
  const counts = new Map();
  for (const word of a) counts.set(word, (counts.get(word) ?? 0) + 1);
  let common = 0;
  for (const word of b) {
    const left = counts.get(word) ?? 0;
    if (left > 0) {
      common += 1;
      counts.set(word, left - 1);
    }
  }
  return (2 * common) / (a.length + b.length);
}

const app = wordsByPage(process.argv[2]);
const cli = wordsByPage(process.argv[3]);
const rows = [];
let appTotal = 0;
let cliTotal = 0;
for (let page = 0; page < Math.max(app.pageCount, cli.pageCount); page += 1) {
  const a = app.pages.get(page) ?? [];
  const b = cli.pages.get(page) ?? [];
  appTotal += a.length;
  cliTotal += b.length;
  if (a.length + b.length > 0)
    rows.push({ page: page + 1, app: a.length, cli: b.length, overlap: overlap(a, b) });
}
const all = (book) => [...book.pages.values()].flat();
const sorted = rows.map((row) => row.overlap).sort((x, y) => x - y);
const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 1;
console.log(
  `pages app=${app.pageCount} cli=${cli.pageCount}; words app=${appTotal} cli=${cliTotal}`,
);
console.log(
  `overlap whole book ${(overlap(all(app), all(cli)) * 100).toFixed(1)}%; median page ${(median * 100).toFixed(1)}%`,
);
const worst = [...rows].sort((x, y) => x.overlap - y.overlap).slice(0, 5);
for (const row of worst) {
  console.log(
    `  page ${row.page}: app ${row.app} words, cli ${row.cli}, ${(row.overlap * 100).toFixed(1)}%`,
  );
}
