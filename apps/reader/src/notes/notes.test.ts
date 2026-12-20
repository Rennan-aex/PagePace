import type { Annotation } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import {
  byPosition,
  createNoteIndex,
  markedParts,
  noteBooks,
  noteGroup,
  selectHighlights,
  selectNotes,
} from "./notes";

const meditations = { id: "a".repeat(64), title: "Meditações" };
const sofia = { id: "b".repeat(64), title: "O Mundo de Sofia" };
const removed = "c".repeat(64);

function annotation(id: string, extra: Partial<Annotation> = {}): Annotation {
  return {
    id,
    bookId: meditations.id,
    page: 0,
    rects: [{ left: 0.1, top: 0.2, right: 0.5, bottom: 0.25 }],
    quote: "a mente em calma",
    style: "half",
    color: "yellow",
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...extra,
  };
}

const notes = [
  annotation("n1", { note: "Voltar a este ponto", updatedAt: "2026-12-10T10:00:00.000Z" }),
  annotation("n2", {
    bookId: sofia.id,
    note: "Analogia da caverna",
    updatedAt: "2026-12-12T09:00:00.000Z",
  }),
  annotation("n3", { note: "Frase para citar no mundo", updatedAt: "2026-11-01T10:00:00.000Z" }),
  annotation("h1"),
  annotation("n4", { bookId: removed, note: "Livro apagado" }),
];

describe("Notes tab (TELAS-notas-config §1)", () => {
  it("lists only notes of books in the library, last edited first", () => {
    expect(
      selectNotes(notes, [meditations, sofia], { query: "", bookId: null }).map((n) => n.id),
    ).toEqual(["n2", "n1", "n3"]);
    expect(
      selectNotes(notes, [meditations, sofia], { query: "", bookId: meditations.id }).map(
        (n) => n.id,
      ),
    ).toEqual(["n1", "n3"]);
  });

  it("searches the note and the book title, without accents or case", () => {
    const books = [meditations, sofia];
    expect(selectNotes(notes, books, { query: "MUNDO", bookId: null }).map((n) => n.id)).toEqual([
      "n2",
      "n3",
    ]);
    expect(
      selectNotes(notes, books, { query: "meditacoes voltar", bookId: null }).map((n) => n.id),
    ).toEqual(["n1"]);
    // The carousel keeps a book when its title or one of its notes matches.
    expect(noteBooks(notes, books, "caverna")).toEqual([sofia]);
    expect(noteBooks(notes, books, "mundo")).toEqual([meditations, sofia]);
    expect(noteBooks(notes, books, "")).toEqual([meditations, sofia]);
    expect(noteBooks([annotation("h2")], books, "")).toEqual([]);
  });

  it("groups by Hoje, Esta semana and Mais antigas in local days", () => {
    const now = new Date(2026, 11, 12, 15, 0).getTime();
    expect(noteGroup(new Date(2026, 11, 12, 0, 5).toISOString(), now)).toBe("today");
    expect(noteGroup(new Date(2026, 11, 11, 23, 0).toISOString(), now)).toBe("thisWeek");
    expect(noteGroup(new Date(2026, 11, 6, 0, 0).toISOString(), now)).toBe("thisWeek");
    expect(noteGroup(new Date(2026, 11, 5, 23, 59).toISOString(), now)).toBe("older");
    expect(noteGroup("not a date", now)).toBe("older");
  });

  it("marks each query word in the text, accents included", () => {
    expect(markedParts("O Mundo de Sofia", "mundo")).toEqual([
      { text: "O ", marked: false },
      { text: "Mundo", marked: true },
      { text: " de Sofia", marked: false },
    ]);
    expect(markedParts("Meditações", "acoes")).toEqual([
      { text: "Medit", marked: false },
      { text: "ações", marked: true },
    ]);
    expect(markedParts("Sem busca", " ")).toEqual([{ text: "Sem busca", marked: false }]);
  });
});

describe("Highlights of a book (TELAS-notas-config §2)", () => {
  it("lists by page and line, and searches the quote and the note", () => {
    const list = [
      annotation("late", { page: 3 }),
      annotation("low", { rects: [{ left: 0, top: 0.8, right: 1, bottom: 0.82 }] }),
      annotation("high", { quote: "outra frase", note: "Ver depois" }),
    ];
    expect(byPosition(list).map((item) => item.id)).toEqual(["high", "low", "late"]);
    expect(selectHighlights(list, "depois").map((item) => item.id)).toEqual(["high"]);
    expect(selectHighlights(list, "calma").map((item) => item.id)).toEqual(["low", "late"]);
  });
});

describe("Notes screen of the PC (M5D-T08, TELAS-pc §8)", () => {
  const books = [meditations, sofia];

  it("lists notes last edited first, with the books and their counts", () => {
    const index = createNoteIndex(notes, books);
    const all = index.select("notes", null, "");
    expect(all.items.map((item) => item.id)).toEqual(["n2", "n1", "n3"]);
    expect(all.total).toBe(3);
    expect(all.books.map(({ book, count }) => [book.title, count])).toEqual([
      ["Meditações", 2],
      ["O Mundo de Sofia", 1],
    ]);
    const one = index.select("notes", meditations.id, "");
    expect(one.items.map((item) => item.id)).toEqual(["n1", "n3"]);
    expect(one.total).toBe(3);
  });

  it("searches the note and the book title, without accents", () => {
    const index = createNoteIndex(notes, books);
    expect(index.select("notes", null, "meditacoes").items.map((item) => item.id)).toEqual([
      "n1",
      "n3",
    ]);
    expect(index.select("notes", null, "caverna sofia").items.map((item) => item.id)).toEqual([
      "n2",
    ]);
    expect(index.select("notes", null, "kant").books).toEqual([]);
  });

  it("shows highlights and notes of a book in the highlights mode", () => {
    const index = createNoteIndex(notes, books);
    const marks = index.select("highlights", meditations.id, "");
    expect(marks.items.map((item) => item.id)).toEqual(["n1", "h1", "n3"]);
    expect(index.select("highlights", meditations.id, "calma").items).toHaveLength(3);
    expect(index.select("highlights", meditations.id, "citar").items.map((i) => i.id)).toEqual([
      "n3",
    ]);
  });

  it("filters 5,000 notes in under 100 ms", () => {
    const many = Array.from({ length: 5000 }, (_, position) =>
      annotation(`m${position}`, {
        bookId: position % 2 ? meditations.id : sofia.id,
        quote: `trecho número ${position} sobre a razão e a memória`,
        note: `Nota ${position}: comparar com o capítulo ${position % 40}, ação e reflexão.`,
        updatedAt: new Date(Date.UTC(2026, 0, 1) + position * 60_000).toISOString(),
      }),
    );
    const started = performance.now();
    const index = createNoteIndex(many, books);
    const built = performance.now() - started;
    let slowest = 0;
    for (const query of ["", "a", "ac", "acao", "acao refl", "capitulo 3", "sofia"]) {
      const begin = performance.now();
      index.select("notes", null, query);
      index.select("notes", meditations.id, query);
      slowest = Math.max(slowest, performance.now() - begin);
    }
    expect(index.select("notes", null, "").items).toHaveLength(5000);
    expect(built).toBeLessThan(100);
    expect(slowest).toBeLessThan(100);
  });
});
