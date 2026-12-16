import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
} from "@capacitor-community/sqlite";
import { discardOcr } from "./ocr-android";
import { createLibraryStorage, type LibraryStorage, libraryMigrations } from "./storage";

const databaseName = "pagepace_library";
const connection = new SQLiteConnection(CapacitorSQLite);
const fileOptions = { directory: Directory.Data, encoding: Encoding.UTF8 };
let opening: Promise<LibraryStorage> | undefined;
let db: SQLiteDBConnection | undefined;

async function open(): Promise<LibraryStorage> {
  if (!db) {
    // A WebView reload leaves the previous native SQLite connection open.
    await connection.checkConnectionsConsistency();
    await connection.addUpgradeStatement(databaseName, libraryMigrations);
    const version = libraryMigrations.at(-1)?.toVersion ?? 1;
    db = await connection.createConnection(databaseName, false, "no-encryption", version, false);
  }
  await db.open();

  return createLibraryStorage(db, {
    async read(path) {
      const { data } = await Filesystem.readFile({ ...fileOptions, path });
      if (typeof data !== "string") throw new Error("Expected a UTF-8 Book cache file");
      return data;
    },
    async write(path, data) {
      await Filesystem.writeFile({ ...fileOptions, path, data, recursive: true });
    },
    async remove(path) {
      try {
        await Filesystem.deleteFile({ directory: Directory.Data, path });
      } catch (error) {
        if (!(error instanceof Object && "code" in error && error.code === "OS-PLUG-FILE-0008")) {
          throw error;
        }
      }
    },
    discardOcr,
  });
}

export function openAndroidLibrary(): Promise<LibraryStorage> {
  opening ??= open().catch((error) => {
    opening = undefined;
    throw error;
  });
  return opening;
}
