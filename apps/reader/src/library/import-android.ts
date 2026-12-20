import { registerPlugin } from "@capacitor/core";
import { button, icon, node, type Text, toast } from "../ui";
import { openAndroidLibrary } from "./android";
import { addGlyph } from "./artwork";
import { mountCatalog } from "./catalog-view";
import { fileTitle } from "./file-title";
import { type CopiedPdf, type PdfImporter, registerCopiedPdf } from "./import";
import { readQuickTitle, warmQuickTitle } from "./quick-title";
import { createReadingFlow } from "./reading-flow";
import type { LibraryStorage } from "./storage";
import type { TitleResponse } from "./title-protocol";

/** Where the PDFs are copied and the library is kept: Android by default, Windows in M5. */
export interface LibraryPlatform {
  importer: PdfImporter;
  openLibrary(): Promise<LibraryStorage>;
}

export const androidPlatform: LibraryPlatform = {
  importer: registerPlugin<PdfImporter>("PdfImport"),
  openLibrary: openAndroidLibrary,
};

export type ImportText = "import.cancelled" | "import.failed" | "import.noSpace";

function copyIssue(error: unknown): ImportText | undefined {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
  if (code === "CANCELLED") return "import.cancelled";
  if (code === "NO_SPACE") return "import.noSpace";
  if (code === "COPY_FAILED") return "import.failed";
  return undefined;
}

export async function mountPdfImport(
  main: HTMLElement,
  text: Text,
  askTitle: () => boolean,
  { importer, openLibrary }: LibraryPlatform = androidPlatform,
) {
  const section = node("section", undefined, "pdf-import");
  const pick = icon(text("lib.add"), "", undefined, "icon primary");
  pick.append(addGlyph());
  // Frame n16 (M5D-T04): the copy floats above the tab bar like a toast, with Cancelar.
  const cancel = button(text("common.cancel"), undefined, "toast-action");
  const progress = node("span", undefined, "toast-text");
  progress.setAttribute("role", "status");
  const copying = node("div", undefined, "toast import-copying");
  copying.append(progress, cancel);
  copying.hidden = true;
  const library = await openLibrary();

  // Copying and deleting the same hash share the same private PDF path.
  let fileOperation: Promise<unknown> = Promise.resolve();
  function withFiles<T>(operation: () => Promise<T>) {
    const result = fileOperation.then(operation);
    fileOperation = result.catch(() => undefined);
    return result;
  }

  // Progress and annotations change while the PDF viewer or the dynamic reader is open.
  let mounted: { refresh(): Promise<void> } | undefined;
  const flow = createReadingFlow(
    library,
    text,
    () => void mounted?.refresh().catch(() => undefined),
  );
  const catalog = mountCatalog(
    section,
    pick,
    library,
    text,
    async (id) => {
      // REV-X03: a book being extracted or recognised stops now instead of finishing first.
      await catalog.cancel(id);
      try {
        await withFiles(() => library.remove(id));
      } finally {
        await catalog.refresh();
      }
    },
    flow,
  );
  mounted = catalog;
  const { feedback } = catalog;
  let duplicateId: string | undefined;
  feedback.after(copying);
  await catalog.refresh();

  let picking = false;
  let draining = false;
  let queued = false;

  async function drain() {
    queued = true;
    if (draining) return;
    draining = true;
    pick.disabled = true;
    duplicateId = undefined;
    let addedText = "";
    const added: string[] = [];
    let received = 0;
    // REV-X02: the first pages are read while the copy ends, for the title dialog.
    let quickTitle: Promise<TitleResponse> | undefined;
    const issues = new Set<ImportText>();

    try {
      await withFiles(async () => {
        queued = false;
        await library.finishRemovals();
        do {
          queued = false;
          while (true) {
            copying.hidden = false;
            progress.textContent = text("import.copying");
            let source: CopiedPdf | undefined;
            try {
              source = await importer.copyNext();
            } catch (error) {
              const issue = copyIssue(error);
              received++;
              issues.add(issue ?? "import.failed");
              if (!issue) break;
              continue;
            }
            copying.hidden = true;
            if (!source?.id) break;
            received++;

            try {
              const result = await registerCopiedPdf(
                source,
                openLibrary,
                (keep) => importer.finish({ id: source.id, keep }),
                text("import.untitled"),
              );
              if (result === "added") {
                added.push(source.id);
                if (added.length === 1 && askTitle()) {
                  quickTitle = readQuickTitle(
                    source.pdfPath,
                    source.fileName ?? `${source.title}.pdf`,
                  );
                }
                catalog.addCard(
                  {
                    ...source,
                    title: fileTitle(source.fileName) || source.title || text("import.untitled"),
                    author: null,
                    pageCount: 0,
                  },
                  true,
                  added.length === 1 ? quickTitle : undefined,
                );
              } else duplicateId = source.id;
            } catch {
              issues.add("import.failed");
            }
          }
        } while (queued);
      });
      copying.hidden = true;
      progress.textContent = "";
      await catalog.refresh();
      const [first] = added;
      if (first && received === 1 && askTitle()) {
        await catalog.editImported(first, quickTitle);
      } else if (added.length) {
        addedText =
          added.length === 1
            ? text("import.addedOne")
            : text("toast.added").replace(
                "{n}",
                new Intl.NumberFormat(document.documentElement.lang).format(added.length),
              );
      }
    } catch {
      issues.add("import.failed");
    } finally {
      draining = false;
      pick.disabled = picking;
      copying.hidden = true;
      progress.textContent = "";
      // M5D-T03 (frames 63 and 81): the outcome floats above the tab bar, with Abrir on a repeat.
      const messages = [...issues].map(text);
      if (duplicateId) messages.unshift(text("toast.duplicate"));
      if (addedText) messages.unshift(addedText);
      const repeated = duplicateId;
      if (messages.length) {
        toast(
          messages.join(". "),
          repeated
            ? { label: text("common.open"), run: () => catalog.open(repeated), undo: false }
            : undefined,
        );
      }
      if (queued) void drain();
    }
  }

  pick.addEventListener("click", async () => {
    picking = true;
    pick.disabled = true;
    if (askTitle()) warmQuickTitle();
    try {
      await importer.pick();
    } catch {
      toast(text("import.failed"));
    } finally {
      picking = false;
      pick.disabled = draining;
    }
  });
  cancel.addEventListener("click", () => {
    void importer.cancel().catch(() => {
      toast(text("import.failed"));
    });
  });

  await importer.addListener("sourcesAvailable", () => {
    void drain();
  });
  main.append(section);
  void drain();
  return { ...catalog, flow, library, add: pick };
}
