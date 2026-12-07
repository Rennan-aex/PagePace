import { makeBook, makeBox, makeNote, sampleBook, samplePage, tag, term, volume } from "./data.mjs";

function assertRows(rows, expected, label) {
  if (JSON.stringify(rows) !== JSON.stringify(expected)) {
    throw new Error(`${label}: dados divergentes (${rows?.length} de ${expected.length})`);
  }
}

export async function runBenchmark(open, label, log, sizes = [1_000_000, 5_000_000]) {
  const report = { engine: label, volume, scenarios: [] };
  const notes = Array.from({ length: volume.notes }, (_, id) => makeNote(id));
  const searchIds = notes.filter((note) => note.body.includes(term)).map((note) => note.id);
  const tagIds = notes.filter((note) => note.tag === tag).map((note) => note.id);
  const pageStart = sampleBook * 1500 + (samplePage - 1) * 50;
  const pageBoxes = Array.from({ length: 50 }, (_, index) => makeBox(pageStart + index));

  for (const bytes of sizes) {
    const rounds = [];
    for (let round = 1; round <= 3; round++) {
      log(`${label} · ${bytes / 1_000_000} MB · rodada ${round}/3`);
      const db = await open();
      const ms = {};
      async function measure(name, fn) {
        const start = performance.now();
        const result = await fn();
        ms[name] = (ms[name] ?? 0) + performance.now() - start;
        return result;
      }

      try {
        for (let id = 0; id < volume.books; id++) {
          const book = makeBook(id, bytes);
          await measure("writeBooks", () => db.writeBooks([book]));
        }
        for (let offset = 0; offset < notes.length; offset += 500) {
          const batch = notes.slice(offset, offset + 500);
          await measure("writeNotes", () => db.writeNotes(batch));
        }
        if (db.createSearchIndex) await measure("buildFts", () => db.createSearchIndex());

        for (let offset = 0; offset < volume.boxes; offset += 1000) {
          const batch = Array.from({ length: 1000 }, (_, index) => makeBox(offset + index));
          await measure("writeBoxes", () => db.writeBoxes(batch));
        }

        const book = await measure("readBook", () => db.readBook(sampleBook));
        if (book !== makeBook(sampleBook, bytes).payload) throw new Error("Book divergente");
        const note = await measure("readNote", () => db.readNote(43));
        if (note !== notes[43].body) throw new Error("Nota divergente");
        assertRows(
          await measure("readPageBoxes", () => db.readPageBoxes(sampleBook, samplePage)),
          pageBoxes, "Caixas da página",
        );
        assertRows(await measure("searchScan", () => db.searchScan(term)), searchIds, "Busca");
        if (db.searchFts) {
          assertRows(await measure("searchFts", () => db.searchFts(term)), searchIds, "Busca FTS5");
        }
        assertRows(await measure("filterTag", () => db.filterTag(tag)), tagIds, "Filtro");
        rounds.push({ runtime: db.runtime, fts5: db.fts5, ms });
      } finally {
        await db.dispose();
      }
    }
    report.scenarios.push({
      bytes,
      rounds,
      summary: Object.fromEntries(Object.keys(rounds[0].ms).map((key) => {
        const sorted = rounds.map((round) => round.ms[key]).sort((a, b) => a - b);
        return [key, { median: sorted[1], max: sorted[2] }];
      })),
    });
  }
  return report;
}
