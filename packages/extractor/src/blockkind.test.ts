import { describe, expect, it } from "vitest";
import { type KindVotes, resolveBlockKind } from "./blockkind";

const NONE: KindVotes = {
  marginRef: false,
  reference: false,
  note: false,
  heading: false,
  caption: false,
  markedList: false,
  indentList: false,
  quote: false,
};

const votes = (extra: Partial<KindVotes>): KindVotes => ({ ...NONE, ...extra });

const ALL: KindVotes = {
  marginRef: true,
  reference: true,
  note: true,
  heading: true,
  caption: true,
  markedList: true,
  indentList: true,
  quote: true,
  quoteKind: "blockquote",
};

describe("resolveBlockKind (REV-T12 precedence table)", () => {
  // One row per line of the table: with every vote from that row down on,
  // the row's own kind wins.
  const rows: [string, Partial<KindVotes>, string][] = [
    ["margin number", {}, "margin_ref"],
    ["reference", { marginRef: false }, "reference"],
    ["note", { marginRef: false, reference: false }, "footnote"],
    ["heading", { marginRef: false, reference: false, note: false }, "heading"],
    ["caption", { marginRef: false, reference: false, note: false, heading: false }, "caption"],
    [
      "marked list",
      { marginRef: false, reference: false, note: false, heading: false, caption: false },
      "list_item",
    ],
    [
      "quote",
      {
        marginRef: false,
        reference: false,
        note: false,
        heading: false,
        caption: false,
        markedList: false,
      },
      "blockquote",
    ],
    [
      "indent-only list",
      {
        marginRef: false,
        reference: false,
        note: false,
        heading: false,
        caption: false,
        markedList: false,
        quote: false,
        quoteKind: undefined,
      },
      "list_item",
    ],
  ];
  for (const [name, off, kind] of rows) {
    it(`${name} wins over every row below it`, () => {
      expect(resolveBlockKind({ ...ALL, ...off }).kind).toBe(kind);
    });
  }

  it("reads a paragraph when nothing voted", () => {
    const resolved = resolveBlockKind(NONE);
    expect(resolved.kind).toBe("paragraph");
    expect(resolved.quoteKind).toBeUndefined();
  });

  it("reads each vote alone as its own kind", () => {
    expect(resolveBlockKind(votes({ marginRef: true })).kind).toBe("margin_ref");
    expect(resolveBlockKind(votes({ reference: true })).kind).toBe("reference");
    expect(resolveBlockKind(votes({ note: true })).kind).toBe("footnote");
    expect(resolveBlockKind(votes({ heading: true })).kind).toBe("heading");
    expect(resolveBlockKind(votes({ caption: true })).kind).toBe("caption");
    expect(resolveBlockKind(votes({ markedList: true })).kind).toBe("list_item");
    expect(resolveBlockKind(votes({ indentList: true })).kind).toBe("list_item");
    expect(resolveBlockKind(votes({ quote: true, quoteKind: "epigraph" })).kind).toBe("epigraph");
  });

  it("drops the quote vote under a structural kind, so its doubt is not carried", () => {
    for (const structural of ["marginRef", "reference", "note", "heading"] as const) {
      const resolved = resolveBlockKind(
        votes({ [structural]: true, quote: true, quoteKind: "blockquote" }),
      );
      expect(resolved.quote).toBe(false);
      expect(resolved.quoteKind).toBeUndefined();
    }
  });

  it("keeps a quote vote with no kind: the block stays a paragraph", () => {
    const resolved = resolveBlockKind(votes({ quote: true }));
    expect(resolved.quote).toBe(true);
    expect(resolved.kind).toBe("paragraph");
  });

  it("drops the indent-only list under a caption or a marked list", () => {
    expect(resolveBlockKind(votes({ caption: true, indentList: true })).indentList).toBe(false);
    expect(resolveBlockKind(votes({ markedList: true, indentList: true })).indentList).toBe(false);
  });

  it("lets a quote take an indent-only item's indent, keeping the list vote", () => {
    const resolved = resolveBlockKind(
      votes({ quote: true, quoteKind: "blockquote", indentList: true }),
    );
    expect(resolved.kind).toBe("blockquote");
    // The vote survives; `buildBlockChunks` drops its doubt flag (REV-T11).
    expect(resolved.indentList).toBe(true);
  });

  it("drops the note under a margin number or a reference", () => {
    expect(resolveBlockKind(votes({ marginRef: true, note: true })).footnote).toBe(false);
    expect(resolveBlockKind(votes({ reference: true, note: true })).footnote).toBe(false);
  });

  it("keeps the heading vote under a reference (current behaviour, BACKLOG)", () => {
    const resolved = resolveBlockKind(votes({ reference: true, heading: true }));
    expect(resolved.kind).toBe("reference");
    expect(resolved.heading).toBe(true);
  });
});
