import type { Book } from "@pagepace/schema";
import type { BookRecord, LibraryStorage } from "./storage";

export async function saveExtractedBook(library: LibraryStorage, record: BookRecord, book: Book) {
  const updated = {
    ...record,
    title: book.metadata.title?.trim() || record.title,
    author: book.metadata.authors?.join(", ") || record.author,
    pageCount: book.source.pageCount,
  };
  await library.save(updated, book);
  return updated;
}
