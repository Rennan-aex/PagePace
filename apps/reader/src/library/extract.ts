import type { Book } from "@pagepace/schema";
import { isFileTitle } from "./file-title";
import type { BookRecord, LibraryStorage } from "./storage";

/**
 * Saves the Book and fills the record from it. The import dialog now opens before the
 * extraction ends (REV-X02): a title or author the user saved meanwhile stays; the PDF's
 * own title only replaces the one the file name gave.
 */
export async function saveExtractedBook(library: LibraryStorage, record: BookRecord, book: Book) {
  const current = (await library.read(record.id))?.record ?? record;
  const title = book.metadata.title?.trim();
  const updated = {
    ...current,
    title: title && isFileTitle(current.title, current.fileName) ? title : current.title,
    author: current.author ?? (book.metadata.authors?.join(", ") || null),
    pageCount: book.source.pageCount,
  };
  await library.save(updated, book);
  return updated;
}
