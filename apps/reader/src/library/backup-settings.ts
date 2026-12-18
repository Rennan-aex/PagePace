// M5-T04 (A-111): the pure parts of the Windows backup (settings, names, messages).
import type { Text } from "../ui";
import { libraryMigrations } from "./storage";

const PREFIX = "pagepace.";
/** Keys of the probe only: never part of a backup. */
const PROBE_PREFIX = "pagepace.probe";

export const schemaVersion = Math.max(...libraryMigrations.map(({ toVersion }) => toVersion));

function ownKeys(storage: Storage): string[] {
  return Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
    (key): key is string => key !== null && key.startsWith(PREFIX) && !key.startsWith(PROBE_PREFIX),
  );
}

/** The app's settings in localStorage, as the JSON saved with a backup. */
export function settingsSnapshot(storage: Storage): string {
  const settings: Record<string, string> = {};
  for (const key of ownKeys(storage).sort()) settings[key] = storage.getItem(key) ?? "";
  return JSON.stringify(settings);
}

/** Puts back the settings of a backup: the app's keys become exactly those. */
export function applySettings(storage: Storage, json: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return;
  const entries = Object.entries(parsed).filter(
    ([key, value]) =>
      key.startsWith(PREFIX) && !key.startsWith(PROBE_PREFIX) && typeof value === "string",
  );
  for (const key of ownKeys(storage)) storage.removeItem(key);
  for (const [key, value] of entries) storage.setItem(key, value as string);
}

/** The folder name proposed for a backup, with the local date (YYYY-MM-DD). */
export function backupFolderName(text: Text, now: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return text("backup.folder").replace("{date}", date);
}

export function failureCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code: unknown }).code)
    : undefined;
}

/** The message of a failed restore, by the code `backup.rs` gives. */
export function restoreFailureText(text: Text, error: unknown): string {
  switch (failureCode(error)) {
    case "NOT_A_BACKUP":
      return text("restore.notBackup");
    case "TOO_NEW":
      return text("restore.tooNew");
    case "CORRUPT_BACKUP":
      return text("restore.corrupt");
    case "BUSY":
      return text("restore.busy");
    default:
      return text("restore.failed");
  }
}
