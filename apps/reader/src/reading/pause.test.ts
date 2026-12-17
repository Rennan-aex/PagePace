import { describe, expect, it } from "vitest";
import type { Passage, ReadingPlan, ReadingWord } from "./passages";
import {
  centerShift,
  contextPage,
  contextParagraphs,
  contextTone,
  DEFAULT_PAUSE_MODE,
  dragPosition,
  isTap,
  neighborIndex,
  pauseModeFrom,
  trackFill,
  trackPosition,
  wordAtPoint,
} from "./pause";

const passage = (startWord: number, endWord: number): Passage => ({
  kind: "sentence",
  startWord,
  endWord,
});

function plan(blocks: number[], pages: Array<[number, number]>): ReadingPlan {
  const words: ReadingWord[] = [];
  blocks.forEach((size, block) => {
    for (let wordIndex = 0; wordIndex < size; wordIndex += 1) {
      words.push({
        id: `b${block}:${wordIndex}`,
        blockId: `b${block}`,
        wordIndex,
        text: `w${words.length}`,
        start: 0,
        end: 0,
        page: 0,
        pageEstimated: false,
      });
    }
  });
  return {
    bookId: "book",
    lang: "pt",
    words,
    sentences: [],
    paragraphs: [],
    pages: pages.map(([startWord, endWord]) => ({ kind: "page", startWord, endWord })),
  };
}

describe("pause mode", () => {
  it("keeps a stored choice and falls back to the default", () => {
    expect(pauseModeFrom("context")).toBe("context");
    expect(pauseModeFrom("simple")).toBe("simple");
    expect(pauseModeFrom(null)).toBe(DEFAULT_PAUSE_MODE);
    expect(pauseModeFrom("page")).toBe(DEFAULT_PAUSE_MODE);
  });
});

describe("simple pause", () => {
  it("leaves the places before the start and after the end of the passage empty", () => {
    const current = passage(10, 14);
    expect(neighborIndex(10, -1, current)).toBeNull();
    expect(neighborIndex(10, -2, current)).toBeNull();
    expect(neighborIndex(10, 1, current)).toBe(11);
    expect(neighborIndex(13, 1, current)).toBeNull();
    expect(neighborIndex(13, -2, current)).toBe(11);
  });

  it("shows no neighbour in a one word passage", () => {
    const single = passage(5, 6);
    expect([-2, -1, 1, 2].map((offset) => neighborIndex(5, offset, single))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});

describe("context pause", () => {
  it("uses the PagePace page around the word, whatever the passage kind", () => {
    const book = plan(
      [4, 6],
      [
        [0, 6],
        [6, 10],
      ],
    );
    expect(contextPage(book, 0)).toMatchObject({ startWord: 0, endWord: 6 });
    expect(contextPage(book, 5)).toMatchObject({ startWord: 0, endWord: 6 });
    expect(contextPage(book, 6)).toMatchObject({ startWord: 6, endWord: 10 });
  });

  it("breaks the page into the paragraphs of its blocks", () => {
    const book = plan([3, 2, 4], [[0, 9]]);
    expect(contextParagraphs(book, { kind: "page", startWord: 2, endWord: 7 })).toEqual([
      [2, 3],
      [3, 5],
      [5, 7],
    ]);
  });

  it("marks the current word, its passage and the rest", () => {
    const current = passage(3, 6);
    expect(contextTone(4, 4, current)).toBe("current");
    expect(contextTone(3, 4, current)).toBe("passage");
    expect(contextTone(5, 4, current)).toBe("passage");
    expect(contextTone(6, 4, current)).toBe("other");
    expect(contextTone(2, 4, current)).toBe("other");
  });

  it("moves the text so that the word's center lands on the screen's center", () => {
    const viewport = { width: 400, height: 800 };
    expect(centerShift({ x: 24, y: 30, width: 60, height: 32 }, viewport)).toEqual({
      x: 146,
      y: 354,
    });
    expect(centerShift({ x: 300, y: 1200, width: 80, height: 32 }, viewport)).toEqual({
      x: -140,
      y: -816,
    });
  });
});

describe("track", () => {
  const current = passage(20, 25);

  it("gives each word an equal slice of the track", () => {
    expect(trackPosition(current, 0)).toBe(20);
    expect(trackPosition(current, 0.19)).toBe(20);
    expect(trackPosition(current, 0.2)).toBe(21);
    expect(trackPosition(current, 0.5)).toBe(22);
    expect(trackPosition(current, 0.99)).toBe(24);
  });

  it("never leaves the passage, even past the ends", () => {
    expect(trackPosition(current, 1)).toBe(24);
    expect(trackPosition(current, 1.7)).toBe(24);
    expect(trackPosition(current, -0.4)).toBe(20);
    expect(trackPosition(current, Number.NaN)).toBe(20);
    expect(trackPosition(passage(7, 8), 0.8)).toBe(7);
  });

  it("fills the track up to the current word", () => {
    expect(trackFill(current, 20)).toBeCloseTo(0.2);
    expect(trackFill(current, 24)).toBe(1);
    expect(trackFill(passage(3, 3), 3)).toBe(0);
  });

  it("selects back the word whose fill it shows", () => {
    for (let position = 20; position < 25; position += 1) {
      const middle = trackFill(current, position) - 0.5 / 5;
      expect(trackPosition(current, middle)).toBe(position);
    }
  });
});

describe("drag on the paused screen (REV-X02)", () => {
  const current = passage(20, 25);

  it("moves like the track: a fifth of its width is one word of five", () => {
    expect(dragPosition(current, 22, 0, 300)).toBe(22);
    expect(dragPosition(current, 22, 60, 300)).toBe(23);
    expect(dragPosition(current, 22, -60, 300)).toBe(21);
    expect(dragPosition(current, 22, 29, 300)).toBe(22);
  });

  it("stops at the ends of the passage and ignores a track without width", () => {
    expect(dragPosition(current, 22, 900, 300)).toBe(24);
    expect(dragPosition(current, 22, -900, 300)).toBe(20);
    expect(dragPosition(current, 22, 60, 0)).toBe(22);
  });
});

describe("tap on a word (REV-X03)", () => {
  const boxes = [
    { index: 3, left: 0, top: 0, right: 40, bottom: 20 },
    { index: 4, left: 50, top: 0, right: 60, bottom: 20 },
    { index: 9, left: 0, top: 30, right: 40, bottom: 50 },
  ];

  it("finds the word under the point, with a little room around short words", () => {
    expect(wordAtPoint(boxes, 20, 10, 6)).toBe(3);
    expect(wordAtPoint(boxes, 64, 10, 6)).toBe(4);
    expect(wordAtPoint(boxes, 20, 40, 6)).toBe(9);
    expect(wordAtPoint(boxes, 200, 10, 6)).toBeNull();
  });

  it("takes the nearest edge when the grown boxes overlap", () => {
    expect(wordAtPoint(boxes, 44, 10, 6)).toBe(3);
    expect(wordAtPoint(boxes, 47, 10, 6)).toBe(4);
    expect(wordAtPoint(boxes, 20, 25, 6)).toBe(3);
  });

  it("ignores empty boxes", () => {
    expect(wordAtPoint([{ index: 1, left: 5, top: 5, right: 5, bottom: 5 }], 5, 5, 6)).toBeNull();
  });

  it("counts a tap only when it is quick and still", () => {
    expect(isTap(120, 3, 10, 400)).toBe(true);
    expect(isTap(450, 0, 10, 400)).toBe(false);
    expect(isTap(120, 14, 10, 400)).toBe(false);
  });
});
