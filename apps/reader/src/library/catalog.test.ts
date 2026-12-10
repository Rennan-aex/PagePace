import { describe, expect, it } from "vitest";
import { type CatalogFilter, selectBooks } from "./catalog";
import type { CatalogBook } from "./storage";

const tags = [
  { id: 1, name: "Filosofia" },
  { id: 2, name: "Pesquisa" },
];
const basic = { pageCount: 1, pdfPath: "", addedAt: 0, author: null };
const books: CatalogBook[] = [
  { ...basic, id: "a", title: "Ação", author: "Conceição", progress: 0, tagIds: [1] },
  { ...basic, id: "b", title: "Biologia", author: "João", progress: 40, tagIds: [1, 2] },
  { ...basic, id: "c", title: "Anatomia", progress: 100, tagIds: [2] },
];

function ids(filter: Partial<CatalogFilter>) {
  return selectBooks(
    books,
    tags,
    {
      query: "",
      status: null,
      tags: new Set(),
      order: "recent",
      ...filter,
    },
    "pt-BR",
  ).map(({ id }) => id);
}

describe("library catalog", () => {
  it("finds titles, authors and tags without requiring accents or case", () => {
    expect(ids({ query: " ACAO " })).toEqual(["a"]);
    expect(ids({ query: "conceicao" })).toEqual(["a"]);
    expect(ids({ query: "PESQUISA" })).toEqual(["b", "c"]);
    expect(ids({ query: "joao pesquisa" })).toEqual(["b"]);
  });

  it("combines all selected tags with the query and one reading status", () => {
    expect(ids({ tags: new Set([1, 2]) })).toEqual(["b"]);
    expect(ids({ tags: new Set([1, 2]), status: "notStarted" })).toEqual([]);
    expect(ids({ query: "joao", tags: new Set([2]), status: "reading" })).toEqual(["b"]);
  });

  it("sorts by localized title and descending progress while retaining recent order for ties", () => {
    expect(ids({})).toEqual(["a", "b", "c"]);
    expect(ids({ order: "title" })).toEqual(["a", "c", "b"]);
    expect(ids({ order: "progress" })).toEqual(["c", "b", "a"]);
  });
});
