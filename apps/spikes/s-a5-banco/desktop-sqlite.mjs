import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { runBenchmark } from "./src/bench.mjs";
import { openSqliteAdapter } from "./src/sqlite.mjs";

async function openDesktopSqlite() {
  const directory = await mkdtemp(join(tmpdir(), "pagepace-sa5-"));
  const db = new DatabaseSync(join(directory, "bench.sqlite"));
  return openSqliteAdapter({
    execute: (sql) => db.exec(sql),
    batch(sql, rows) {
      const statement = db.prepare(sql);
      db.exec("BEGIN");
      try {
        for (const row of rows) statement.run(...row);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    query: (sql, args = []) => db.prepare(sql).all(...args),
    dispose: async () => {
      db.close();
      await rm(directory, { recursive: true });
    },
  });
}

const report = await runBenchmark(openDesktopSqlite, `SQLite Node ${process.version}`, console.error);
console.log(JSON.stringify(report, null, 2));
