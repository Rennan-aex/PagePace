import type { RawPage, RawTextItem } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import { guessTitle, looksLikeName } from "./titlepage";

function item(text: string, y: number, fontSize: number, x = 72): RawTextItem {
  return {
    text,
    x,
    y,
    width: text.length * fontSize * 0.5,
    height: fontSize,
    fontName: "Serif",
    fontSize,
  };
}

function page(index: number, items: RawTextItem[]): RawPage {
  return { index, width: 595, height: 842, rotation: 0, items } as RawPage;
}

const body = (index: number, y = 100) =>
  page(index, [
    item("Body text of the book that goes on for a while to set the usual size.", y, 11),
    item("More body text, a second line with the same size as the first one.", y + 14, 11),
    item("And a third line so that the body size is clearly eleven points.", y + 28, 11),
  ]);

describe("guessTitle (REV-X02)", () => {
  it("keeps a sound Info title and finds the author on the title page", () => {
    const cover = page(0, [item("The Glass Orchard", 200, 30), item("Marta Vale Lins", 260, 16)]);
    expect(guessTitle({ title: "The Glass Orchard", pages: [cover, body(1)] })).toEqual({
      title: "The Glass Orchard",
      author: "Marta Vale Lins",
    });
  });

  it("reads the largest text when Info is producer noise, joining its lines", () => {
    const cover = page(0, [
      item("o ensino das coisas", 200, 27),
      item("no limiar do tempo", 230, 27),
      item("JOANA DE SOUZA", 300, 14),
    ]);
    expect(
      guessTitle({
        title: "Ensino_das_coisas-3Prova.pmd",
        author: "xp",
        pages: [cover, body(1), body(2)],
      }),
    ).toEqual({ title: "o ensino das coisas no limiar do tempo", author: "Joana de Souza" });
  });

  it("does not take a later chapter opening or an arXiv stamp for the title", () => {
    const front = page(0, [
      item("arXiv:2601.00001v1 [astro-ph.CO] 1 Jan 2026", 50, 20),
      item("A Quiet Sky", 120, 18),
    ]);
    const chapter = page(2, [item("Chapter One Begins", 90, 18.2), item("text", 140, 11)]);
    expect(guessTitle({ pages: [front, body(1), chapter] }).title).toBe("A Quiet Sky");
  });

  it("leaves the title out when nothing stands above the body", () => {
    expect(guessTitle({ author: "Administrator", pages: [body(0), body(1)] })).toEqual({});
  });

  it("does not read a line of the title as its author", () => {
    const cover = page(0, [
      item("THE", 100, 12.7),
      item("LOST", 120, 12.8),
      item("WORLD", 140, 15.1),
    ]);
    expect(guessTitle({ title: "the lost world", pages: [cover, body(1)] }).author).toBeUndefined();
  });
});

describe("looksLikeName", () => {
  it("accepts names with particles and refuses sentences or labels", () => {
    expect(looksLikeName("by Ana de Castro")).toBe("Ana de Castro");
    expect(looksLikeName("IMMANUEL KANT")).toBe("Immanuel Kant");
    expect(looksLikeName("Tradução: João Silva")).toBeUndefined();
    expect(looksLikeName("A Novel about the History")).toBeUndefined();
    expect(looksLikeName("Copyright 1995 Someone")).toBeUndefined();
  });
});
