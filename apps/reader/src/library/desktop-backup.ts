// M5-T04 (A-111): backup and restore of the library on Windows. The shell (`backup.rs`)
// copies the database, the PDFs and the Book cache to a folder the person picks; the page
// adds its settings (localStorage), shows what a backup holds and reloads after a restore.
import { actions, modal, node, type Text, toast } from "../ui";
import {
  applySettings,
  backupFolderName,
  failureCode,
  restoreFailureText,
  schemaVersion,
  settingsSnapshot,
} from "./backup-settings";
import { invoke } from "./desktop";

/** What `backup.rs` says about a backup folder. */
export interface BackupSummary {
  path: string;
  books: number;
  annotations: number;
  schemaVersion: number;
}

/** Opens the folder picker and writes a backup there. */
export async function makeBackup(text: Text, folder?: string): Promise<BackupSummary | null> {
  return invoke<BackupSummary | null>("backup_create", {
    name: backupFolderName(text, new Date()),
    settings: settingsSnapshot(localStorage),
    folder: folder ?? null,
  });
}

export function inspectBackup(folder?: string): Promise<BackupSummary | null> {
  return invoke<BackupSummary | null>("backup_inspect", {
    folder: folder ?? null,
    maxVersion: schemaVersion,
  });
}

/** Swaps the backup in and writes its settings; the caller reloads the page. */
export async function restoreBackup(path: string): Promise<void> {
  const settings = await invoke<string>("backup_restore", { path, maxVersion: schemaVersion });
  applySettings(localStorage, settings);
}

/** Settings rows of the Windows program ("Aplicativo" group). */
export function backupActions(text: Text) {
  let working = false;
  const backup = async () => {
    if (working) return;
    working = true;
    try {
      const saved = await makeBackup(text);
      if (saved)
        toast(text("backup.saved").replace("{path}", saved.path), undefined, undefined, 8000);
    } catch (error) {
      console.error("Backup failed", error);
      toast(text(failureCode(error) === "NO_SPACE" ? "backup.noSpace" : "backup.failed"));
    } finally {
      working = false;
    }
  };
  const restore = async () => {
    if (working) return;
    working = true;
    try {
      const found = await inspectBackup();
      if (found) confirmRestore(text, found);
    } catch (error) {
      toast(restoreFailureText(text, error));
    } finally {
      working = false;
    }
  };
  return { backup, restore };
}

function confirmRestore(text: Text, found: BackupSummary) {
  const { dialog, body } = modal(text("restore.title"));
  dialog.classList.add("delete-dialog");
  let failure: unknown;
  body.append(
    node(
      "p",
      text("restore.body")
        .replace("{books}", String(found.books))
        .replace("{notes}", String(found.annotations)),
    ),
    node("p", found.path, "dialog-note"),
    actions(
      text,
      dialog,
      "restore.confirm",
      async () => {
        try {
          await restoreBackup(found.path);
        } catch (error) {
          failure = error;
        }
      },
      true,
    ),
  );
  dialog.addEventListener(
    "close",
    () => {
      if (dialog.returnValue !== "saved") return;
      if (failure === undefined) location.reload();
      else toast(restoreFailureText(text, failure));
    },
    { once: true },
  );
  dialog.showModal();
}
