import { CapacitorSQLite, SQLiteConnection } from "@capacitor-community/sqlite";
import { Capacitor } from "@capacitor/core";
import { runBenchmark } from "./bench.mjs";
import { openIndexedDb } from "./indexed-db.mjs";
import { openSqliteAdapter } from "./sqlite.mjs";

const button = document.querySelector("#run");
const output = document.querySelector("#output");
const connection = new SQLiteConnection(CapacitorSQLite);

async function openNativeSqlite() {
  const name = "pagepace_sa5_benchmark";
  const db = await connection.createConnection(name, false, "no-encryption", 1, false);
  try {
    // A previous interrupted round can leave this benchmark-only database behind.
    await db.delete();
    await db.open();
  } catch (error) {
    await connection.closeConnection(name, false);
    throw error;
  }
  return openSqliteAdapter({
    execute: (sql) => db.execute(sql),
    batch: (statement, values) => db.executeSet([{ statement, values }]),
    query: async (sql, params = []) => (await db.query(sql, params)).values ?? [],
    dispose: async () => {
      try {
        await db.delete();
      } finally {
        await connection.closeConnection(name, false);
      }
    },
  });
}

async function run() {
  button.disabled = true;
  output.textContent = "";
  const backends = [["IndexedDB", openIndexedDb]];
  if (Capacitor.getPlatform() === "android") backends.push(["SQLite Android", openNativeSqlite]);
  try {
    const results = [];
    for (const [label, open] of backends) {
      const result = await runBenchmark(open, label, (line) => {
        output.textContent += `${line}\n`;
      });
      results.push(result);
      output.textContent += `${JSON.stringify(result, null, 2)}\n`;
    }
    return results;
  } catch (error) {
    output.textContent += `Erro: ${error?.message ?? String(error)}\n`;
    throw error;
  } finally {
    button.disabled = false;
  }
}

button.addEventListener("click", () => void run().catch(console.error));
window.runStorageBenchmark = run;
