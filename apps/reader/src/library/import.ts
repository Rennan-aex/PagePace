import type { BookRecord, LibraryStorage } from "./storage";

export type CopiedPdf = Pick<BookRecord, "id" | "title" | "pdfPath" | "fileName">;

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

    await library.save({ ...source, title: source.title || untitled, author: null, pageCount: 0 });
    keep = true;
    return "added";
  } finally {
    await finish(keep);
  }
}
