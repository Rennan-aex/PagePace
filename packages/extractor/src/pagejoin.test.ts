import type { RawTextItem } from "@pagepace/schema";
import { describe, expect, it } from "vitest";
import type { TextLine } from "./lines";
import {
  endsSentence,
  joinCrossPageParagraphs,
  PAGE_JOIN_FONT_TOLERANCE,
  PAGE_JOIN_MARGIN_MIN_LINES,
  PAGE_JOIN_NOTE_FONT_FACTOR,
  PAGE_JOIN_SHORT_PAGE_FACTOR,
  PAGE_JOIN_TITLE_FONT_FACTOR,
} from "./pagejoin";

const BODY = 11;
const MARGIN = 72;

/** A single-item line, the way `groupLines` delivers it. */
function line(text: string, x = MARGIN, baseline = 100, size = BODY): TextLine {
  const item: RawTextItem = {
    text,
    x,
    y: baseline - size,
    width: text.length * size * 0.5,
    height: size,
    fontName: "Helvetica",
    fontSize: size,
  };
  return { items: [item], top: item.y, bottom: baseline, x, width: item.width, fontSize: size };
}

/** One page as `groupDocumentParagraphs` delivers it: paragraphs of lines. */
function page(...paragraphs: TextLine[][]): TextLine[][] {
  return paragraphs;
}

describe("endsSentence", () => {
  it("returns true for . ! ? …", () => {
    expect(endsSentence("Hello.")).toBe(true);
    expect(endsSentence("Stop!")).toBe(true);
    expect(endsSentence("What?")).toBe(true);
    expect(endsSentence("Trailing\u2026")).toBe(true);
  });

  it("returns false for mid-sentence punctuation or no punctuation", () => {
    expect(endsSentence("Hello,")).toBe(false);
    expect(endsSentence("Hello")).toBe(false);
    expect(endsSentence("Hello;")).toBe(false);
    expect(endsSentence("Hello:")).toBe(false);
  });

  it("ignores trailing closing quotes and brackets before the stop", () => {
    expect(endsSentence('He said "stop."')).toBe(true);
    expect(endsSentence("Done.)")).toBe(true);
    expect(endsSentence("Done.]")).toBe(true);
    expect(endsSentence("End.\u2019")).toBe(true);
    expect(endsSentence("End.\u201D")).toBe(true);
    expect(endsSentence("End.\u00BB")).toBe(true);
  });

  it("returns false for empty or whitespace-only text", () => {
    expect(endsSentence("")).toBe(false);
    expect(endsSentence("   ")).toBe(false);
    expect(endsSentence('"""')).toBe(false);
  });
});

describe("joinCrossPageParagraphs", () => {
  it("joins a mid-sentence paragraph across two pages", () => {
    const lastOfPage0 = line("The story continues");
    const firstOfPage1 = line("on the next page.");
    const result = joinCrossPageParagraphs(
      [page([line("A finished thought."), lastOfPage0]), page([firstOfPage1])],
      BODY,
    );
    expect(result).toHaveLength(1);
    expect(result[0]?.pageFrom).toBe(0);
    expect(result[0]?.pageTo).toBe(1);
    expect(result[0]?.lines).toHaveLength(3);
    expect(result[0]?.lines[1]).toBe(lastOfPage0);
    expect(result[0]?.lines[2]).toBe(firstOfPage1);
  });

  it("does not join when the last line of the page ends a sentence", () => {
    const result = joinCrossPageParagraphs(
      [page([line("A complete sentence.")]), page([line("New paragraph.")])],
      BODY,
    );
    expect(result).toHaveLength(2);
    expect(result[0]?.pageTo).toBe(0);
    expect(result[1]?.pageFrom).toBe(1);
  });

  it("does not join when the next page starts indented", () => {
    const result = joinCrossPageParagraphs(
      [page([line("The story continues")]), page([line("indented.", MARGIN + 20)])],
      BODY,
    );
    expect(result).toHaveLength(2);
  });

  it("detects indent against the book margin, not the page margin", () => {
    // The page's only line is indented — the page margin alone would miss it.
    const result = joinCrossPageParagraphs(
      [page([line("Flush left.")]), page([line("Only line, indented.", MARGIN + 20)])],
      BODY,
    );
    expect(result).toHaveLength(2);
  });

  it("does not join when the last line is a heading", () => {
    const heading = line("CHAPTER ONE", MARGIN, 100, BODY * 1.5);
    const result = joinCrossPageParagraphs(
      [page([heading]), page([line("Body text continues.")])],
      BODY,
    );
    expect(result).toHaveLength(2);
  });

  it("does not join when the first line of the next page is a heading", () => {
    const heading = line("CHAPTER TWO", MARGIN, 100, BODY * 1.5);
    const result = joinCrossPageParagraphs(
      [page([line("The story continues")]), page([heading])],
      BODY,
    );
    expect(result).toHaveLength(2);
  });

  it("joins only at the page boundary: a middle paragraph of the next page stays separate", () => {
    const result = joinCrossPageParagraphs(
      [
        page([line("First.")], [line("The story continues")]),
        page([line("on the next page.")], [line("Another.")]),
      ],
      BODY,
    );
    expect(result).toHaveLength(3);
    expect(result[0]?.lines).toHaveLength(1);
    expect(result[0]?.pageTo).toBe(0);
    expect(result[1]?.pageFrom).toBe(0);
    expect(result[1]?.pageTo).toBe(1);
    expect(result[1]?.lines).toHaveLength(2);
    expect(result[2]?.pageFrom).toBe(1);
    expect(result[2]?.pageTo).toBe(1);
    expect(result[2]?.lines).toHaveLength(1);
  });

  it("joins three consecutive pages into one paragraph", () => {
    const result = joinCrossPageParagraphs(
      [page([line("One")]), page([line("two")]), page([line("three.")])],
      BODY,
    );
    expect(result).toHaveLength(1);
    expect(result[0]?.pageFrom).toBe(0);
    expect(result[0]?.pageTo).toBe(2);
    expect(result[0]?.lines).toHaveLength(3);
  });

  it("sets pageFrom and pageTo to the same page for unjoined paragraphs", () => {
    const result = joinCrossPageParagraphs([page([line("One.")]), page([line("Two.")])], BODY);
    expect(result[0]?.pageFrom).toBe(0);
    expect(result[0]?.pageTo).toBe(0);
    expect(result[1]?.pageFrom).toBe(1);
    expect(result[1]?.pageTo).toBe(1);
  });

  it("does not mutate the input pages", () => {
    const pages = [page([line("The story")]), page([line("continues.")])];
    const snapshot = pages.map((paragraphs) => paragraphs.map((paragraph) => [...paragraph]));
    joinCrossPageParagraphs(pages, BODY);
    expect(pages).toEqual(snapshot);
  });

  it("handles an empty document", () => {
    expect(joinCrossPageParagraphs([], BODY)).toEqual([]);
  });

  it("handles a page with no paragraphs", () => {
    const result = joinCrossPageParagraphs([[], page([line("Solo.")])], BODY);
    expect(result).toHaveLength(1);
    expect(result[0]?.pageFrom).toBe(1);
  });

  it("uses PAGE_JOIN_TITLE_FONT_FACTOR as the heading threshold", () => {
    expect(PAGE_JOIN_TITLE_FONT_FACTOR).toBeGreaterThan(1);
    const justUnder = BODY * PAGE_JOIN_TITLE_FONT_FACTOR - 0.01;
    const justOver = BODY * PAGE_JOIN_TITLE_FONT_FACTOR + 0.01;
    // Just under the threshold: not a heading, join happens (both boundary
    // lines share the size, so only the heading guard is under test).
    const joined = joinCrossPageParagraphs(
      [
        page([line("The story", MARGIN, 100, justUnder)]),
        page([line("continues.", MARGIN, 100, justUnder)]),
      ],
      BODY,
    );
    expect(joined).toHaveLength(1);
    // Just over the threshold: heading, join blocked.
    const blocked = joinCrossPageParagraphs(
      [page([line("The story", MARGIN, 100, justOver)]), page([line("continues.")])],
      BODY,
    );
    expect(blocked).toHaveLength(2);
  });
});

/** A full page of body text: `count` lines from `baseline`, 15pt apart. */
function bodyPage(texts: readonly string[], baseline = 100, x = MARGIN): TextLine[] {
  return texts.map((text, index) => line(text, x, baseline + index * 15));
}

/** Lines that fill a page down to the usual text bottom (baseline ~700). */
function fullPage(last: string): TextLine[] {
  return bodyPage([...Array.from({ length: 40 }, (_, index) => `Body line ${index}.`), last]);
}

describe("joinCrossPageParagraphs (REV-T03)", () => {
  it("measures the indent against the body margin, not an outlier line further left", () => {
    // A hanging list number sits left of the body margin on page 1: the
    // flush head of page 2 is still flush.
    const first = page(
      [line("10.", MARGIN - 14, 100)],
      bodyPage(["Item text.", "More text.", "And the story runs"], 130),
    );
    const second = page(bodyPage(["on into the next page.", "Second line.", "Third line."]));
    const joined = joinCrossPageParagraphs([first, second], BODY);
    expect(joined).toHaveLength(2);
    expect(joined[1]?.pageTo).toBe(1);
  });

  it("still sees a real indent at the head of the next page", () => {
    const first = page(bodyPage(["One.", "Two.", "And the story runs"]));
    const second = page(
      [line("A new paragraph", MARGIN + 20, 100)],
      bodyPage(["Second line.", "Third line.", "Fourth line."], 115),
    );
    expect(joinCrossPageParagraphs([first, second], BODY)).toHaveLength(3);
  });

  it("steps over the notes at the page foot and joins the body paragraph above them", () => {
    const note = [line("1. A note in small type.", MARGIN, 730, BODY * 0.75)];
    const first = page(fullPage("and the sentence runs"), note);
    const second = page(bodyPage(["on into the next page.", "More.", "More."]));
    const joined = joinCrossPageParagraphs([first, second], BODY);
    expect(joined).toHaveLength(2);
    expect(joined[0]?.pageTo).toBe(1);
    expect(joined[0]?.lines.at(-3)?.items[0]?.text).toBe("on into the next page.");
    // The note follows the joined paragraph in the flow.
    expect(joined[1]?.lines[0]?.items[0]?.text).toBe("1. A note in small type.");
  });

  it("lets a note that opens the next page continue the note above it", () => {
    const small = BODY * 0.75;
    const first = page(fullPage("and the sentence runs"), [
      line("1. A note that runs", MARGIN, 730, small),
    ]);
    const second = page(
      [line("onto the next page.", MARGIN, 100, small)],
      bodyPage(["Body text.", "Body text."], 130),
    );
    const joined = joinCrossPageParagraphs([first, second], BODY);
    expect(joined.map((paragraph) => [paragraph.pageFrom, paragraph.pageTo])).toEqual([
      [0, 0],
      [0, 1],
      [1, 1],
    ]);
  });

  it("keeps a heading that opens the next page apart, even near the body size", () => {
    const first = page(fullPage("Version History 83"));
    const second = page(
      [line("WHAT IS AN OPEN TEXTBOOK?", MARGIN, 100, BODY * 1.1)],
      bodyPage(["Body text.", "Body text."], 130),
    );
    expect(joinCrossPageParagraphs([first, second], BODY)).toHaveLength(3);
  });

  it("ends the paragraph of a short page (the last page of a chapter)", () => {
    // Most pages run down to the usual text bottom; page 2 stops halfway.
    const pages = [
      page(fullPage("A full page that runs")),
      page(fullPage("and another full page that runs")),
      page(bodyPage(["on and closes.", "Image credit is licensed under a license"])),
      page(bodyPage(["CHAPTER 6.", "Body text.", "Body text."])),
      page(fullPage("Closing line.")),
    ];
    const joined = joinCrossPageParagraphs(pages, BODY);
    expect(joined.map((paragraph) => [paragraph.pageFrom, paragraph.pageTo])).toEqual([
      [0, 2],
      [3, 3],
      [4, 4],
    ]);
  });

  it("exposes named, relative thresholds", () => {
    expect(PAGE_JOIN_NOTE_FONT_FACTOR).toBeGreaterThan(0);
    expect(PAGE_JOIN_NOTE_FONT_FACTOR).toBeLessThan(1);
    expect(PAGE_JOIN_FONT_TOLERANCE).toBeGreaterThan(0);
    expect(PAGE_JOIN_FONT_TOLERANCE).toBeLessThan(PAGE_JOIN_TITLE_FONT_FACTOR - 1);
    expect(PAGE_JOIN_MARGIN_MIN_LINES).toBeGreaterThanOrEqual(2);
    expect(PAGE_JOIN_SHORT_PAGE_FACTOR).toBeGreaterThan(1);
  });
});

describe("joinCrossPageParagraphs: inset quotes (REV-T11)", () => {
  const SMALL = 9.9;
  const INSET = MARGIN + 10;

  it("joins a smaller quote whose page head sits at the same inset", () => {
    const first = page(bodyPage(["One.", "Two.", "Three."]), [
      line("I have a clear idea of myself, in so far as", INSET, 160, SMALL),
    ]);
    const second = page(
      [line("I am simply a thinking thing.", INSET, 100, SMALL)],
      bodyPage(["Body again.", "More body.", "Last body."], 130),
    );
    const joined = joinCrossPageParagraphs([first, second], BODY);
    expect(joined).toHaveLength(3);
    expect(joined[1]).toMatchObject({ pageFrom: 0, pageTo: 1 });
    expect(joined[1]?.lines).toHaveLength(2);
  });

  it("keeps a page head apart when its inset differs from the quote above", () => {
    const first = page(bodyPage(["One.", "Two.", "Three."]), [
      line("I have a clear idea of myself, in so far as", INSET, 160, SMALL),
    ]);
    const second = page(
      [line("A deeper inset line", INSET + 20, 100, SMALL)],
      bodyPage(["Body again.", "More body.", "Last body."], 130),
    );
    expect(joinCrossPageParagraphs([first, second], BODY)).toHaveLength(4);
  });

  it("keeps an indented body head apart after a one-line body-size foot", () => {
    // A first line of a paragraph at the page foot, body size: the next
    // page's indent is a new paragraph, not a quote's recuo.
    const first = page(bodyPage(["One.", "Two.", "Three."]), [
      line("A new paragraph begins and runs", INSET, 160),
    ]);
    const second = page(
      [line("Another paragraph", INSET, 100)],
      bodyPage(["Body again.", "More body.", "Last body."], 115),
    );
    expect(joinCrossPageParagraphs([first, second], BODY)).toHaveLength(4);
  });
});
