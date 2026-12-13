import { describe, expect, it } from "vitest";
import {
  isDotLeaderEntry,
  isEntryText,
  MATTER_MAX_PAGES,
  matterPages,
  type ParatextBlockLike,
  paratextRoles,
  sectionTitleRole,
} from "./paratext";

const BODY =
  "The river ran slowly past the old mill, and the children watched the water turn the wheel " +
  "while the miller counted the sacks of grain one by one before the evening bell.";

function block(
  page: number,
  text: string,
  kind: ParatextBlockLike["kind"] = "paragraph",
  role?: ParatextBlockLike["role"],
): ParatextBlockLike {
  return role === undefined ? { kind, text, page } : { kind, text, page, role };
}

function rolesOf(blocks: ParatextBlockLike[], pageCount: number): Array<string | undefined> {
  const roles = paratextRoles(blocks, pageCount);
  return blocks.map((_, index) => roles.get(index));
}

describe("matterPages", () => {
  it("takes a quarter of the book at each end, between 1 and the maximum", () => {
    expect(matterPages(1)).toBe(1);
    expect(matterPages(10)).toBe(3);
    expect(matterPages(99)).toBe(25);
    expect(matterPages(400)).toBe(MATTER_MAX_PAGES);
  });
});

describe("sectionTitleRole", () => {
  it("knows the titles in English and Portuguese, any case, accents folded", () => {
    expect(sectionTitleRole("heading", "CONTENTS")).toBe("toc");
    expect(sectionTitleRole("heading", "Sumário")).toBe("toc");
    expect(sectionTitleRole("heading", "Table of Contents")).toBe("toc");
    expect(sectionTitleRole("heading", "Índice remissivo")).toBe("index");
    expect(sectionTitleRole("heading", "Index")).toBe("index");
    expect(sectionTitleRole("heading", "List of Figures")).toBe("figure_list");
    expect(sectionTitleRole("heading", "Lista de tabelas")).toBe("figure_list");
    expect(sectionTitleRole("heading", "PRAISE FOR THE BOOK")).toBe("promo");
    expect(sectionTitleRole("heading", "Also by the same author")).toBe("promo");
    expect(sectionTitleRole("heading", "Outros livros da autora")).toBe("promo");
  });

  it("takes a short plain block as a title, never a sentence or a chapter title", () => {
    expect(sectionTitleRole("paragraph", "Contents")).toBe("toc");
    expect(sectionTitleRole("paragraph", BODY)).toBeNull();
    expect(sectionTitleRole("heading", "The contents of the box")).toBeNull();
    expect(sectionTitleRole("heading", "Praise")).toBeNull();
    expect(sectionTitleRole("heading", "Books by women")).toBeNull();
    expect(sectionTitleRole("list_item", "Contents")).toBeNull();
  });
});

describe("isEntryText", () => {
  it("takes a folio at the end, a dot leader or dense folios", () => {
    expect(isEntryText("3. Functionalism 22")).toBe(true);
    expect(isEntryText("Chronology xxxiii")).toBe(true);
    expect(isEntryText("Introduction .......... 7")).toBe(true);
    expect(isEntryText("Descartes, René, 5, 12–14, 30")).toBe(true);
    expect(isEntryText("Metaphysics 31 The question of being")).toBe(true);
    expect(isDotLeaderEntry("Chapter one . . . . 12")).toBe(true);
  });

  it("refuses prose, even with a number in it", () => {
    expect(isEntryText(BODY)).toBe(false);
    expect(isEntryText("In 1998 the war ended and the town was rebuilt by its people.")).toBe(
      false,
    );
    expect(isEntryText("Paul Richard Blum")).toBe(false);
  });
});

describe("paratextRoles", () => {
  it("marks a printed table of contents up to the first chapter", () => {
    const blocks = [
      block(4, "CONTENTS", "heading"),
      block(4, "Preface vii", "list_item"),
      block(4, "PART I. CHAPTERS"),
      block(4, "1. Substance Dualism 5", "list_item"),
      block(4, "Paul Richard Blum"),
      block(4, "2. Materialism 13", "list_item"),
      block(6, "WHAT IS AN OPEN TEXTBOOK?", "heading"),
      block(6, BODY),
    ];
    expect(rolesOf(blocks, 99)).toEqual([
      "toc",
      "toc",
      "toc",
      "toc",
      "toc",
      "toc",
      undefined,
      undefined,
    ]);
  });

  it("follows an entry cut in two by the line grouping, headings included", () => {
    const blocks = [
      block(10, "SUMÁRIO", "heading"),
      block(10, "INTRODUÇÃO 15", "heading"),
      block(10, "HISTORICIDADE DAS DECISÕES", "heading"),
      block(10, "METAFÍSICAS 31 A METAFÍSICA COMO INVESTIGAÇÃO", "heading"),
      block(10, "DO SER DO ENTE 37"),
      block(12, "PREFÁCIO", "heading"),
      block(12, BODY),
    ];
    expect(rolesOf(blocks, 163)).toEqual(["toc", "toc", "toc", "toc", "toc", undefined, undefined]);
  });

  it("marks the index at the back and the praise pages up to the next heading", () => {
    const blocks = [
      block(12, "Praise for the book", "heading"),
      block(12, BODY),
      block(12, "— A reviewer, Some University"),
      block(13, "Acknowledgements", "heading"),
      block(13, BODY),
      block(95, "Index", "heading"),
      block(95, "Abraham, 100, 180"),
      block(95, "accountability, 47, 51, 56, 58,"),
      block(96, "Zeno, 12"),
    ];
    expect(rolesOf(blocks, 99)).toEqual([
      "promo",
      "promo",
      "promo",
      undefined,
      undefined,
      "index",
      "index",
      "index",
      "index",
    ]);
  });

  it("leaves a section title in the middle of the book alone", () => {
    const blocks = [block(50, "Contents", "heading"), block(50, "Chapter 1 3")];
    expect(rolesOf(blocks, 200)).toEqual([undefined, undefined]);
  });

  it("keeps the role already set and marks a run of dot leaders with no title", () => {
    const blocks = [
      block(2, "ISBN 978-0-00-000000-0", "paragraph", "credits"),
      block(3, "Preface ........ v"),
      block(3, "One .......... 1"),
      block(3, "Two .......... 9"),
      block(3, BODY),
      block(4, "Lonely ........ 4"),
      block(4, "Pair .......... 5"),
    ];
    expect(rolesOf(blocks, 100)).toEqual([
      undefined,
      "toc",
      "toc",
      "toc",
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("is deterministic", () => {
    const blocks = [block(1, "Contents", "heading"), block(1, "One 1"), block(2, BODY)];
    expect(paratextRoles(blocks, 30)).toEqual(paratextRoles(blocks, 30));
  });
});
