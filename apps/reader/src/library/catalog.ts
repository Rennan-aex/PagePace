import type { CatalogBook, Tag } from "./storage";

export const statuses = ["reading", "notStarted", "done"] as const;
export const orders = ["recent", "title", "progress"] as const;

export interface CatalogFilter {
  query: string;
  status: (typeof statuses)[number] | null;
  tags: ReadonlySet<number>;
  order: (typeof orders)[number];
}

function searchable(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function selectBooks(
  books: readonly CatalogBook[],
  tags: readonly Tag[],
  filter: CatalogFilter,
  locale: string,
): CatalogBook[] {
  const names = new Map(tags.map(({ id, name }) => [id, name]));
  const words = searchable(filter.query.trim()).split(/\s+/).filter(Boolean);
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
  const selected = books.filter((book) => {
    const status = book.progress >= 100 ? "done" : book.progress > 0 ? "reading" : "notStarted";
    if (filter.status && filter.status !== status) return false;
    for (const id of filter.tags) {
      if (!book.tagIds.includes(id)) return false;
    }
    const fields = [book.title, book.author ?? "", ...book.tagIds.map((id) => names.get(id) ?? "")];
    const searchFields = fields.map(searchable);
    return words.every((word) => searchFields.some((field) => field.includes(word)));
  });
  // SQLite already returns the recent order, including the insertion order for ties.
  if (filter.order === "title") selected.sort((a, b) => collator.compare(a.title, b.title));
  if (filter.order === "progress") selected.sort((a, b) => b.progress - a.progress);
  return selected;
}
