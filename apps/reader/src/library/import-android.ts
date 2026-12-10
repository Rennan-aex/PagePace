import { type PluginListenerHandle, registerPlugin } from "@capacitor/core";
import { openAndroidLibrary } from "./android";
import { type BooksText, mountBooks } from "./books-android";
import { type CopiedPdf, registerCopiedPdf } from "./import";

interface PdfImportPlugin {
  addListener(event: "sourcesAvailable", listener: () => void): Promise<PluginListenerHandle>;
  pick(): Promise<void>;
  copyNext(): Promise<CopiedPdf | undefined>;
  finish(options: { id: string; keep: boolean }): Promise<void>;
  cancel(): Promise<void>;
}

const importer = registerPlugin<PdfImportPlugin>("PdfImport");

export type ImportText =
  | BooksText
  | "lib.add"
  | "common.cancel"
  | "toast.duplicate"
  | "toast.added"
  | "import.addedOne"
  | "import.copying"
  | "import.cancelled"
  | "import.failed"
  | "import.noSpace"
  | "import.untitled";

function copyIssue(error: unknown): ImportText | undefined {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
  if (code === "CANCELLED") return "import.cancelled";
  if (code === "NO_SPACE") return "import.noSpace";
  if (code === "COPY_FAILED") return "import.failed";
  return undefined;
}

export async function mountPdfImport(main: Element, text: (key: ImportText) => string) {
  const section = document.createElement("section");
  section.className = "pdf-import";
  const pick = document.createElement("button");
  pick.className = "pdf-import-add";
  pick.textContent = text("lib.add");
  const cancel = document.createElement("button");
  cancel.textContent = text("common.cancel");
  cancel.hidden = true;
  const progress = document.createElement("p");
  const feedback = document.createElement("p");
  const list = document.createElement("div");
  list.className = "pdf-books";
  progress.setAttribute("role", "status");
  feedback.setAttribute("role", "status");
  section.append(pick, progress, cancel, feedback, list);
  const library = await openAndroidLibrary();
  const addBook = mountBooks(list, library, text);
  for (const record of await library.list()) addBook(record);

  let picking = false;
  let draining = false;
  let queued = false;

  async function drain() {
    queued = true;
    if (draining) return;
    draining = true;
    pick.disabled = true;
    feedback.textContent = "";
    let added = 0;
    let duplicate = false;
    const issues = new Set<ImportText>();

    try {
      do {
        queued = false;
        while (true) {
          cancel.hidden = false;
          progress.textContent = text("import.copying");
          let source: CopiedPdf | undefined;
          try {
            source = await importer.copyNext();
          } catch (error) {
            const issue = copyIssue(error);
            issues.add(issue ?? "import.failed");
            if (!issue) break;
            continue;
          }
          cancel.hidden = true;
          if (!source?.id) break;

          try {
            const result = await registerCopiedPdf(
              source,
              openAndroidLibrary,
              (keep) => importer.finish({ id: source.id, keep }),
              text("import.untitled"),
            );
            if (result === "added") {
              added++;
              addBook(
                {
                  ...source,
                  title: source.title || text("import.untitled"),
                  author: null,
                  pageCount: 0,
                },
                true,
              );
            } else duplicate = true;
          } catch {
            issues.add("import.failed");
          }
        }
      } while (queued);
    } finally {
      draining = false;
      pick.disabled = picking;
      cancel.hidden = true;
      progress.textContent = "";
      const messages = [...issues].map(text);
      if (duplicate) messages.unshift(text("toast.duplicate"));
      if (added) {
        messages.unshift(
          added === 1 ? text("import.addedOne") : text("toast.added").replace("{n}", String(added)),
        );
      }
      feedback.textContent = messages.join(" ");
    }
  }

  pick.addEventListener("click", async () => {
    picking = true;
    pick.disabled = true;
    try {
      await importer.pick();
    } catch {
      feedback.textContent = text("import.failed");
    } finally {
      picking = false;
      pick.disabled = draining;
    }
  });
  cancel.addEventListener("click", () => {
    void importer.cancel().catch(() => {
      feedback.textContent = text("import.failed");
    });
  });

  await importer.addListener("sourcesAvailable", () => {
    void drain();
  });
  main.insertBefore(section, main.querySelector("fieldset"));
  void drain();
}
