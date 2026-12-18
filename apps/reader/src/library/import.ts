import { fileTitle } from "./file-title";
import type { BookRecord, LibraryStorage } from "./storage";

export type CopiedPdf = Pick<BookRecord, "id" | "title" | "pdfPath" | "fileName">;

/** Copies picked PDFs into the app's private folder: Android plugin or Windows shell. */
export interface PdfImporter {
  addListener(
    event: "sourcesAvailable",
    listener: () => void,
  ): Promise<{ remove(): Promise<void> }>;
  pick(): Promise<void>;
  copyNext(): Promise<CopiedPdf | undefined>;
  finish(options: { id: string; keep: boolean }): Promise<void>;
  cancel(): Promise<void>;
}

export async function registerCopiedPdf(
  source: CopiedPdf,
  openLibrary: () => Promise<LibraryStorage>,
  finish: (keep: boolean) => Promise<void>,
  untitled: string,
): Promise<"added" | "duplicate"> {
  let keep = false;
  try {
    const library = await openLibrary();
    const existing = (await library.list()).find(({ id }) => id === source.id);
    if (existing) {
      keep = existing.pdfPath === source.pdfPath;
      return "duplicate";
    }

    // REV-X02: the file name, cleaned, until the dialog, the first pages or the user say more.
    const title = fileTitle(source.fileName) || source.title || untitled;
    await library.save({ ...source, title, author: null, pageCount: 0 });
    keep = true;
    return "added";
  } finally {
    await finish(keep);
  }
}
