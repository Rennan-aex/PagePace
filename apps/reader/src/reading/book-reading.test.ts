import { describe, expect, it } from "vitest";
import {
  clampSpeed,
  DEFAULT_PASSAGE_KIND,
  DEFAULT_RESUME_AT,
  defaultSettings,
  MAX_SPEED_WPM,
  MIN_SPEED_WPM,
  pageSnippets,
  parseBookReading,
  readingProgress,
  resumeAtFrom,
  resumePosition,
  stepSpeed,
} from "./book-reading";
import { type Passage, type ReadingPlan, type ReadingWord, withoutPages } from "./passages";

/** Three sentences per page: page p has words 6p..6p+5, sentences of 3 words. */
function plan(pages: number): ReadingPlan {
  const words: ReadingWord[] = [];
  const sentences: Passage[] = [];
  const paragraphs: Passage[] = [];
  for (let page = 0; page < pages; page += 1) {
    const start = words.length;
    for (let wordIndex = 0; wordIndex < 6; wordIndex += 1) {
      words.push({
        id: `p${page}:${wordIndex}`,
        blockId: `p${page}`,
        wordIndex,
        text: `w${words.length}`,
        start: 0,
        end: 0,
        page,
        pageEstimated: false,
      });
    }
    sentences.push(
      { kind: "sentence", startWord: start, endWord: start + 3 },
      { kind: "sentence", startWord: start + 3, endWord: start + 6 },
    );
    paragraphs.push({ kind: "paragraph", startWord: start, endWord: start + 6 });
  }
  return { bookId: "book", lang: "pt", words, sentences, paragraphs, pages: [] };
}

const defaults = defaultSettings(null, null);

describe("speed", () => {
  it("clamps typed values and steps to the next multiple of 25", () => {
    expect(clampSpeed(5)).toBe(MIN_SPEED_WPM);
    expect(clampSpeed(5000)).toBe(MAX_SPEED_WPM);
    expect(clampSpeed(Number.NaN)).toBe(400);
    expect(stepSpeed(400, 1)).toBe(425);
    expect(stepSpeed(410, 1)).toBe(425);
    expect(stepSpeed(410, -1)).toBe(400);
    expect(stepSpeed(MIN_SPEED_WPM, -1)).toBe(MIN_SPEED_WPM);
    expect(stepSpeed(MAX_SPEED_WPM, 1)).toBe(MAX_SPEED_WPM);
  });
});

describe("stored reading", () => {
  it("uses the global defaults for new books", () => {
    expect(defaults).toEqual({
      speedWpm: 400,
      passageKind: DEFAULT_PASSAGE_KIND,
      letterSize: "medium",
      continueAtChunkEnd: false,
      chunkGapSeconds: 0,
    });
    expect(defaultSettings("350", "sentence").speedWpm).toBe(350);
    expect(defaultSettings("350", "sentence").passageKind).toBe("sentence");
    expect(defaultSettings("abc", "line").speedWpm).toBe(400);
    expect(resumeAtFrom(null)).toBe(DEFAULT_RESUME_AT);
    expect(resumeAtFrom("word")).toBe("word");
  });

  it("keeps the gap before the next passage between 0 and 60 seconds", () => {
    const read = (chunkGapSeconds: unknown) =>
      parseBookReading(JSON.stringify({ settings: { chunkGapSeconds } }), defaults)?.settings
        .chunkGapSeconds;
    expect(read(2.4)).toBe(2);
    expect(read(-5)).toBe(0);
    expect(read(500)).toBe(60);
    expect(read("x")).toBe(0);
    expect(parseBookReading("{}", defaults)?.settings.chunkGapSeconds).toBe(0);
  });

  it("round-trips and repairs invalid fields", () => {
    const stored = {
      mode: "dynamic",
      settings: {
        speedWpm: 300,
        passageKind: "page",
        letterSize: "huge",
        continueAtChunkEnd: true,
        chunkGapSeconds: 3,
      },
      skippedPages: [3, 1, 3, -1, 2.5, "x"],
      wordId: "p1:2",
    };
    expect(parseBookReading(JSON.stringify(stored), defaults)).toEqual({
      ...stored,
      skippedPages: [1, 3],
    });
    expect(parseBookReading(null, defaults)).toBeNull();
    expect(parseBookReading("{", defaults)).toBeNull();
    expect(
      parseBookReading(
        JSON.stringify({ settings: { speedWpm: 9000, letterSize: "xl" } }),
        defaults,
      ),
    ).toEqual({
      mode: "dynamic",
      settings: { ...defaults, speedWpm: MAX_SPEED_WPM },
      skippedPages: [],
      wordId: null,
    });
  });
});

describe("skipped pages", () => {
  it("leaves the marked pages out of the session and rebuilds the passages", () => {
    const full = plan(4);
    const session = withoutPages(full, [0, 2], { pageWordBudget: 6 });
    expect(session.plan.words.map((word) => word.page)).toEqual([
      1, 1, 1, 1, 1, 1, 3, 3, 3, 3, 3, 3,
    ]);
    expect(session.origin).toEqual([6, 7, 8, 9, 10, 11, 18, 19, 20, 21, 22, 23]);
    expect(session.plan.paragraphs).toEqual([
      { kind: "paragraph", startWord: 0, endWord: 6 },
      { kind: "paragraph", startWord: 6, endWord: 12 },
    ]);
    expect(session.plan.sentences).toHaveLength(4);
    expect(session.plan.pages).toEqual([
      { kind: "page", startWord: 0, endWord: 6 },
      { kind: "page", startWord: 6, endWord: 12 },
    ]);
  });

  it("keeps the whole plan when nothing is skipped and empties it when everything is", () => {
    const full = plan(2);
    expect(withoutPages(full, []).plan.words).toHaveLength(12);
    expect(withoutPages(full, [0, 1]).plan.paragraphs).toEqual([]);
  });
});

describe("resume", () => {
  const full = plan(4);

  it("reopens at the exact word or at the start of its passage", () => {
    const session = withoutPages(full, []);
    const { sentences } = session.plan;
    expect(resumePosition(full, session, sentences, "p1:4", "word")).toBe(10);
    expect(resumePosition(full, session, sentences, "p1:4", "passage")).toBe(9);
    expect(resumePosition(full, session, session.plan.paragraphs, "p1:4", "passage")).toBe(6);
  });

  it("moves to the next kept word when the saved page is now skipped", () => {
    const session = withoutPages(full, [1]);
    expect(resumePosition(full, session, session.plan.sentences, "p1:4", "word")).toBe(6);
    expect(session.plan.words[6]?.id).toBe("p2:0");
    const tail = withoutPages(full, [3]);
    expect(resumePosition(full, tail, tail.plan.sentences, "p3:1", "word")).toBe(17);
  });

  it("starts from the first word without a saved or known position", () => {
    const session = withoutPages(full, []);
    expect(resumePosition(full, session, session.plan.sentences, null, "word")).toBe(0);
    expect(resumePosition(full, session, session.plan.sentences, "gone:1", "word")).toBe(0);
  });
});

describe("progress", () => {
  it("is the current PDF page over the page count and reaches 100 only at the end", () => {
    const full = plan(4);
    expect(readingProgress(full, 0, 4, false)).toBe(25);
    expect(readingProgress(full, 23, 4, false)).toBe(99);
    expect(readingProgress(full, 23, 4, true)).toBe(100);
    expect(readingProgress(full, 0, 0, false)).toBe(0);
  });

  it("names each page by its first words", () => {
    expect(pageSnippets(plan(2), 2)).toEqual(
      new Map([
        [0, "w0 w1"],
        [1, "w6 w7"],
      ]),
    );
  });
});
