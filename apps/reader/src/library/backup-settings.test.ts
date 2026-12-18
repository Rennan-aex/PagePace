import { describe, expect, it } from "vitest";
import {
  applySettings,
  backupFolderName,
  restoreFailureText,
  schemaVersion,
  settingsSnapshot,
} from "./backup-settings";
import { libraryMigrations } from "./storage";

function memoryStorage(entries: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(entries));
  return {
    get length() {
      return map.size;
    },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, String(value)),
    removeItem: (key) => void map.delete(key),
    clear: () => map.clear(),
  };
}

const text = (key: string) => `<${key}>{date}`;

describe("backup settings (M5-T04)", () => {
  it("saves the app's settings without the probe keys or other sites' keys", () => {
    const storage = memoryStorage({
      "pagepace.theme": "dusk",
      "pagepace.defaultSpeed": "320",
      "pagepace.probeHoldMs": "500",
      "other.key": "x",
    });
    expect(JSON.parse(settingsSnapshot(storage))).toEqual({
      "pagepace.defaultSpeed": "320",
      "pagepace.theme": "dusk",
    });
  });

  it("puts back exactly the settings of the backup", () => {
    const storage = memoryStorage({
      "pagepace.theme": "night",
      "pagepace.focusLetter": "true",
      "pagepace.probeHoldMs": "500",
      "other.key": "x",
    });
    applySettings(
      storage,
      JSON.stringify({ "pagepace.theme": "dusk", "pagepace.speed": 3, "evil.key": "y" }),
    );
    expect(storage.getItem("pagepace.theme")).toBe("dusk");
    expect(storage.getItem("pagepace.focusLetter")).toBeNull();
    expect(storage.getItem("pagepace.speed")).toBeNull();
    expect(storage.getItem("evil.key")).toBeNull();
    expect(storage.getItem("pagepace.probeHoldMs")).toBe("500");
    expect(storage.getItem("other.key")).toBe("x");
  });

  it("leaves the settings alone when the saved JSON is broken", () => {
    const storage = memoryStorage({ "pagepace.theme": "night" });
    applySettings(storage, "{not json");
    applySettings(storage, "[]");
    expect(storage.getItem("pagepace.theme")).toBe("night");
  });

  it("names the folder with the local date", () => {
    expect(backupFolderName(text, new Date(2026, 0, 5, 23, 59))).toBe("<backup.folder>2026-01-05");
  });

  it("explains each refusal of the shell", () => {
    const say = (key: string) => key;
    expect(restoreFailureText(say, { code: "NOT_A_BACKUP" })).toBe("restore.notBackup");
    expect(restoreFailureText(say, { code: "TOO_NEW" })).toBe("restore.tooNew");
    expect(restoreFailureText(say, { code: "CORRUPT_BACKUP" })).toBe("restore.corrupt");
    expect(restoreFailureText(say, { code: "BUSY" })).toBe("restore.busy");
    expect(restoreFailureText(say, new Error("disk"))).toBe("restore.failed");
  });

  it("refuses backups newer than the last migration", () => {
    expect(schemaVersion).toBe(libraryMigrations.at(-1)?.toVersion);
  });
});
