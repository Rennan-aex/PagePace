// REV-T10 spike (finding G): can the "à"/"á" that the broken Calibre font
// writes for the fi/fl ligatures be swapped back inside words without touching
// real "à"/"á"? Reads every digital PDF through the real buildBook pipeline and
// counts, per document, the words holding "à" or "á" by shape. Only counts and
// short word shapes leave this script (run with SHOW=<id> to list one book's
// candidate words locally; never paste book text into docs or PRs).
import { readFileSync } from "node:fs";
import path from "node:path";
import { DOMMatrix, ImageData, Path2D } from "@napi-rs/canvas";
import { BROKEN_FONT_MAPPING, buildBook, ingestPdfjs } from "../src/index";

(globalThis as Record<string, unknown>).DOMMatrix = DOMMatrix;
(globalThis as Record<string, unknown>).ImageData = ImageData;
(globalThis as Record<string, unknown>).Path2D = Path2D;

const privateDir = process.env.CORPUS_PRIVATE_DIR ?? "<CORPUS_PRIVATE_DIR>";
const publicDir = path.join(import.meta.dirname, "../../../corpus/public");
const show = process.env.SHOW;

const PRIVATE = [
  "n1-en-curinga",
  "n1-en-lostworld",
  "n1-en-sofia",
  "n1-pt-curinga",
  "n1-pt-sofia",
  "n2-en-astrofisica",
  "n2-pt-placasdevideo",
  "n3-en-filosofia",
  "n3-pt-filosofia",
  "n3-pt-filosofia2",
  "n4-en-astrofisica",
  "n4-en-fisica",
  "n4-pt-astrofisica",
] as const;
const PUBLIC = [
  "n1-en-rebus-philosophy-mind",
  "n2-en-arxiv-phobos",
  "n3-en-scielo-climatejustice",
  "n3-pt-scielo-wittgenstein",
] as const;

// Real Portuguese words that hold a grave "à": the crase contractions.
const GRAVE_WORDS = /^(?:à|às|àquel[ae]s?|àquilo|àqueloutr[ao]s?)$/iu;
const VOWEL = "aeiouáéíóúâêôãõàü";

type Counts = Record<string, number>;

function bump(counts: Counts, key: string): void {
  counts[key] = (counts[key] ?? 0) + 1;
}

async function scan(id: string, filePath: string): Promise<void> {
  let document;
  try {
    document = await ingestPdfjs(new Uint8Array(readFileSync(filePath)), {
      fileName: path.basename(filePath),
    });
  } catch {
    console.log(`${id}: SKIP`);
    return;
  }
  const book = buildBook(document);
  const counts: Counts = {};
  const listed = new Map<string, number>();
  for (const block of book.blocks) {
    const text = block.runs.map((run) => run.text).join("");
    for (const word of text.match(/\p{L}+/gu) ?? []) {
      const lower = word.toLowerCase();
      if (lower.includes("à")) {
        if (GRAVE_WORDS.test(lower)) bump(counts, "grave-real");
        else bump(counts, "grave-swap");
        if (show === id) listed.set(`à ${lower}`, (listed.get(`à ${lower}`) ?? 0) + 1);
      }
      for (let i = lower.indexOf("á"); i >= 0; i = lower.indexOf("á", i + 1)) {
        const next = lower[i + 1];
        const shape = next === undefined ? "end" : VOWEL.includes(next) ? "vowel" : "consonant";
        bump(counts, `acute-${shape}`);
        if (show === id && shape === "vowel") {
          listed.set(`á ${lower}`, (listed.get(`á ${lower}`) ?? 0) + 1);
        }
      }
    }
  }
  const warned = book.extraction.warnings.includes(BROKEN_FONT_MAPPING);
  console.log(`${id}: warned=${warned} ${JSON.stringify(counts)}`);
  if (show === id) {
    const sorted = [...listed].sort((a, b) => b[1] - a[1]);
    for (const [word, n] of sorted.slice(0, 400)) console.log(`  ${n}\t${word}`);
  }
}

for (const id of PRIVATE) await scan(id, path.join(privateDir, `${id}.pdf`));
for (const id of PUBLIC) await scan(id, path.join(publicDir, `${id}.pdf`));
