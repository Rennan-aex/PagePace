import { describe, expect, it } from "vitest";
import {
  blockKindF1,
  confidenceCalibration,
  footnoteLinkAcc,
  headingDetection,
  hyphenJoinAcc,
  MAX_CER_CELLS,
  normalizeText,
  PARA_BOUNDARY_WINDOW,
  paraBoundaryF1,
  readingOrder,
  sentenceF1,
  styleF1,
  textCer,
} from "./metrics";

describe("normalizeText", () => {
  it("collapses every whitespace run into one space and trims", () => {
    expect(normalizeText("  a \t b\r\n c  ")).toBe("a b c");
  });

  it("treats a non-breaking space as a space", () => {
    expect(normalizeText("a\u00a0b")).toBe("a b");
  });

  it("removes the invisible soft hyphen", () => {
    expect(normalizeText(`co${String.fromCharCode(0x00ad)}operate`)).toBe("cooperate");
  });

  it("applies Unicode NFC so composed and decomposed accents match", () => {
    expect(normalizeText("e\u0301")).toBe("\u00e9");
  });

  it("keeps case and punctuation (they are real content)", () => {
    expect(normalizeText("Hello, World.")).toBe("Hello, World.");
    expect(normalizeText("Hello")).not.toBe(normalizeText("hello"));
  });

  it("expands ligatures and folds quotes the same way the extractor does (E3-T01)", () => {
    expect(normalizeText(String.fromCharCode(0xfb00))).toBe("ff");
    expect(normalizeText(`${String.fromCharCode(0x201c)}hi${String.fromCharCode(0x201d)}`)).toBe(
      '"hi"',
    );
  });
});

describe("textCer", () => {
  it("is 0 for identical texts", () => {
    const result = textCer("the same text", "the same text");
    expect(result).toEqual({ cer: 0, edits: 0, refChars: 13, hypChars: 13 });
  });

  it("is 0 when only whitespace and Unicode form differ", () => {
    expect(textCer("one two\nthree", "one   two three").cer).toBe(0);
    expect(textCer("a\u00a0b", "a b").cer).toBe(0);
    expect(textCer("e\u0301lan", "\u00e9lan").cer).toBe(0);
  });

  it("counts one substitution in 100 characters as 0.01", () => {
    const golden = "a".repeat(100);
    const extracted = `${"a".repeat(50)}b${"a".repeat(49)}`;
    const result = textCer(golden, extracted);
    expect(result.edits).toBe(1);
    expect(result.cer).toBeCloseTo(0.01, 10);
  });

  it("counts deletions and insertions relative to the golden length", () => {
    expect(textCer("abcdef", "abdef")).toEqual({
      cer: 1 / 6,
      edits: 1,
      refChars: 6,
      hypChars: 5,
    });
    expect(textCer("abc", "abxc")).toEqual({
      cer: 1 / 3,
      edits: 1,
      refChars: 3,
      hypChars: 4,
    });
  });

  it("scores an empty golden as 0 for nothing and 1 for any content", () => {
    expect(textCer("", "")).toEqual({ cer: 0, edits: 0, refChars: 0, hypChars: 0 });
    expect(textCer("", "invented")).toEqual({
      cer: 1,
      edits: 8,
      refChars: 0,
      hypChars: 8,
    });
  });

  it("reports a wrong case as one character error", () => {
    expect(textCer("Hello", "hello").edits).toBe(1);
    expect(textCer("Hello", "hello").cer).toBeCloseTo(0.2, 10);
  });

  it("is deterministic: the same inputs always give the same number", () => {
    const golden = "the quick brown fox jumps over the lazy dog";
    const extracted = "the quik brown fox jumps over the lazy dogg";
    expect(textCer(golden, extracted).cer).toBe(textCer(golden, extracted).cer);
    expect(textCer(golden, extracted).edits).toBe(2);
  });

  it("gives the exact distance through the diagonal band on long texts (REV-T01)", () => {
    // Full-table Levenshtein, the reference the banded version must match.
    const naive = (a: string, b: string): number => {
      let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
      for (let i = 1; i <= a.length; i++) {
        const current = [i];
        for (let j = 1; j <= b.length; j++) {
          current[j] = Math.min(
            (previous[j] ?? 0) + 1,
            (current[j - 1] ?? 0) + 1,
            (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
          );
        }
        previous = current;
      }
      return previous[b.length] ?? 0;
    };
    let seed = 7;
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const letters = "abcdefgh ";
    for (const edits of [3, 90, 400]) {
      const golden = Array.from({ length: 1500 }, () => letters[Math.floor(random() * 9)]).join("");
      let extracted = golden;
      for (let k = 0; k < edits; k++) {
        const at = Math.floor(random() * extracted.length);
        const op = Math.floor(random() * 3);
        const letter = letters[Math.floor(random() * 8)] ?? "a";
        if (op === 0) extracted = extracted.slice(0, at) + extracted.slice(at + 1);
        else if (op === 1) extracted = extracted.slice(0, at) + letter + extracted.slice(at);
        else extracted = extracted.slice(0, at) + letter + extracted.slice(at + 1);
      }
      expect(textCer(golden, extracted).edits).toBe(
        naive(normalizeText(golden), normalizeText(extracted)),
      );
    }
  });

  it("refuses a comparison above the cell ceiling instead of hanging", () => {
    expect(() => textCer("a".repeat(10), "b".repeat(10), { maxCells: 10 })).toThrow(
      /coverage\.pages/,
    );
    expect(MAX_CER_CELLS).toBeGreaterThan(0);
  });
});

describe("paraBoundaryF1", () => {
  it("scores 1 when both sides split at the same places", () => {
    const result = paraBoundaryF1(
      ["first paragraph", "second one"],
      ["first paragraph", "second one"],
    );
    expect(result).toEqual({
      f1: 1,
      precision: 1,
      recall: 1,
      truePositives: 1,
      falseCuts: 0,
      falseMerges: 0,
    });
  });

  it("scores 1 when neither side splits", () => {
    expect(paraBoundaryF1(["one single block"], ["one single block"]).f1).toBe(1);
    expect(paraBoundaryF1(["one single block"], ["one single block"]).falseCuts).toBe(0);
  });

  it("counts a split the golden does not have as a false cut", () => {
    const result = paraBoundaryF1(["ab", "cd"], ["a", "b", "cd"]);
    expect(result.truePositives).toBe(1);
    expect(result.falseCuts).toBe(1);
    expect(result.falseMerges).toBe(0);
    expect(result.precision).toBeCloseTo(0.5, 10);
    expect(result.recall).toBe(1);
    expect(result.f1).toBeCloseTo(2 / 3, 10);
  });

  it("counts a golden boundary the extraction skipped as a false merge", () => {
    const result = paraBoundaryF1(["ab", "cd"], ["abcd"]);
    expect(result.truePositives).toBe(0);
    expect(result.falseCuts).toBe(0);
    expect(result.falseMerges).toBe(1);
    expect(result.f1).toBe(0);
  });

  it("places boundaries on normalized text, so spacing never moves them", () => {
    const result = paraBoundaryF1(
      ["line one\nline two", "second paragraph"],
      ["line  one   line two", "second\nparagraph"],
    );
    expect(result.f1).toBe(1);
  });

  it("does not shift later boundaries when an earlier block is merged (REV-T07)", () => {
    // The golden keeps six short entries apart; the extraction merges them
    // into one paragraph, whose inner spaces used to push every later
    // boundary one character per merge, out of the window.
    const entries = [
      "Entry one 1",
      "Entry two 2",
      "Entry three 3",
      "Entry four 4",
      "Entry five 5",
      "Entry six 6",
    ];
    const tail = ["Body paragraph one.", "Body paragraph two.", "Body paragraph three."];
    const result = paraBoundaryF1([...entries, ...tail], [entries.join(" "), ...tail]);
    expect(result.falseMerges).toBe(5);
    expect(result.truePositives).toBe(3);
    expect(result.falseCuts).toBe(0);
  });

  it("forgives a boundary shifted by up to PARA_BOUNDARY_WINDOW characters", () => {
    expect(paraBoundaryF1(["0123456789", "x"], ["0123456789!!", "x"]).f1).toBe(1);
    const far = paraBoundaryF1(["0123456789", "x"], ["0123456789abcdefghij", "x"]);
    expect(far.f1).toBe(0);
    expect(far.falseCuts).toBe(1);
    expect(far.falseMerges).toBe(1);
    expect(PARA_BOUNDARY_WINDOW).toBe(5);
  });

  it("leaves a page break out of the comparison on both sides", () => {
    // A golden block that runs over the page break has no boundary there,
    // while the extraction always has one between two pages: skipping only
    // the extraction side would turn it into a lost golden boundary.
    const oneSided = paraBoundaryF1(
      ["page one block", "page two block"],
      ["page one block", "page two block"],
      { hypothesisPageBreaks: [1] },
    );
    expect(oneSided.falseMerges).toBe(1);
    expect(oneSided.falseCuts).toBe(0);
    expect(oneSided.f1).toBe(0);

    const both = paraBoundaryF1(
      ["page one block", "page two block"],
      ["page one block", "page two block"],
      { referencePageBreaks: [1], hypothesisPageBreaks: [1] },
    );
    expect(both).toEqual({
      f1: 1,
      precision: 1,
      recall: 1,
      truePositives: 0,
      falseCuts: 0,
      falseMerges: 0,
    });
  });

  it("keeps counting the boundaries inside a page", () => {
    const result = paraBoundaryF1(["first", "second", "third"], ["first", "second", "third"], {
      referencePageBreaks: [2],
      hypothesisPageBreaks: [2],
    });
    expect(result.truePositives).toBe(1);
    expect(result.f1).toBe(1);
  });
});

describe("readingOrder", () => {
  const golden = ["first block", "second block", "third block"];

  it("scores 1 when the extraction delivers the same order", () => {
    const result = readingOrder(golden, golden);
    expect(result).toEqual({ score: 1, edits: 0, referenceBlocks: 3, hypothesisBlocks: 3 });
  });

  it("compares normalized text, so spacing and Unicode form never move a block", () => {
    expect(readingOrder(["line one\nline two"], ["  line   one  line two "]).score).toBe(1);
    expect(readingOrder(["e\u0301lan"], ["\u00e9lan"]).score).toBe(1);
  });

  it("loses one edit per block moved out of place", () => {
    const swapped = readingOrder(["A", "B"], ["B", "A"]);
    expect(swapped.edits).toBe(2);
    expect(swapped.score).toBe(0);

    const reversed = readingOrder(golden, ["third block", "first block", "second block"]);
    expect(reversed.edits).toBe(2);
    expect(reversed.score).toBeCloseTo(1 - 2 / 3, 10);
  });

  it("drops when the two columns interleave (the case E6 has to fix)", () => {
    const reference = ["L1", "L2", "L3", "R1", "R2", "R3"];
    const interleaved = ["L1", "R1", "L2", "R2", "L3", "R3"];
    const result = readingOrder(reference, interleaved);
    expect(result.score).toBeLessThan(0.5);
    expect(result.score).toBeGreaterThan(0);
  });

  it("costs an extra block one edit, normalized by the longer side", () => {
    const split = readingOrder(["ab", "cd"], ["a", "b", "cd"]);
    expect(split.edits).toBe(2);
    expect(split.referenceBlocks).toBe(2);
    expect(split.hypothesisBlocks).toBe(3);
    expect(split.score).toBeCloseTo(1 - 2 / 3, 10);

    expect(readingOrder(["a", "b"], ["c", "d", "e", "f"]).score).toBe(0);
  });

  it("scores 1 for two empty sequences and 0 when only one side has blocks", () => {
    expect(readingOrder([], [])).toEqual({
      score: 1,
      edits: 0,
      referenceBlocks: 0,
      hypothesisBlocks: 0,
    });
    expect(readingOrder([], ["invented"]).score).toBe(0);
    expect(readingOrder(["gone"], []).score).toBe(0);
  });

  it("is deterministic: the same sequences always give the same number", () => {
    expect(readingOrder(golden, ["first block", "third block", "second block"]).score).toBe(
      readingOrder(golden, ["first block", "third block", "second block"]).score,
    );
  });

  it("refuses a comparison above the cell ceiling instead of hanging", () => {
    expect(() => readingOrder(["a", "b"], ["c", "d"], { maxCells: 3 })).toThrow(/coverage\.pages/);
    expect(MAX_CER_CELLS).toBeGreaterThan(0);
  });
});

describe("hyphenJoinAcc", () => {
  const golden = "A palavra que a guarda-chuva levou de 1998-2004.";

  it("scores 1 when the extraction made no hyphen decision", () => {
    expect(hyphenJoinAcc(golden, [])).toEqual({ acc: 1, correct: 0, total: 0, uncertain: 0 });
  });

  it("scores 1 when every produced word is a word of the golden", () => {
    const result = hyphenJoinAcc(golden, [
      { word: "palavra" }, // join
      { word: "guarda-chuva" }, // keep
      { word: "1998-2004" }, // keep (digits)
    ]);
    expect(result).toEqual({ acc: 1, correct: 3, total: 3, uncertain: 0 });
  });

  it("counts a wrong join and a wrong keep as errors", () => {
    const wrongJoin = hyphenJoinAcc(golden, [{ word: "guardachuva" }]);
    expect(wrongJoin.acc).toBe(0);

    const wrongKeep = hyphenJoinAcc("A palavra voltou.", [{ word: "pala-vra" }]);
    expect(wrongKeep.acc).toBe(0);

    const mixed = hyphenJoinAcc(golden, [{ word: "palavra" }, { word: "pala-vra" }]);
    expect(mixed.acc).toBe(0.5);
    expect(mixed.correct).toBe(1);
    expect(mixed.total).toBe(2);
  });

  it("strips edge punctuation from the golden words (a comma never hides a join)", () => {
    expect(hyphenJoinAcc("A palavra, hoje.", [{ word: "palavra" }]).acc).toBe(1);
    expect(hyphenJoinAcc("(guarda-chuva)", [{ word: "guarda-chuva" }]).acc).toBe(1);
  });

  it("keeps case and the middle of a word (only the edges are punctuation)", () => {
    expect(hyphenJoinAcc("A Palavra", [{ word: "palavra" }]).acc).toBe(0);
    expect(hyphenJoinAcc("A bem-estar", [{ word: "bem-estar" }]).acc).toBe(1);
  });

  it("reports how many sites were flagged uncertain", () => {
    const result = hyphenJoinAcc(golden, [
      { word: "palavra" },
      { word: "guarda-chuva", uncertain: true },
    ]);
    expect(result.uncertain).toBe(1);
    expect(result.acc).toBe(1);
  });

  it("is deterministic: the same sites always give the same number", () => {
    const sites = [{ word: "palavra" }, { word: "guarda-chuva" }];
    expect(hyphenJoinAcc(golden, sites).acc).toBe(hyphenJoinAcc(golden, sites).acc);
  });
});

describe("styleF1", () => {
  it("scores 1 when the two sides flag the same characters", () => {
    const blocks = [
      [
        { text: "Um aviso " },
        { text: "importante", bold: true },
        { text: " e um termo " },
        { text: "latino", italic: true },
        { text: "." },
      ],
    ];
    const result = styleF1(blocks, blocks);
    expect(result.f1).toBe(1);
    expect(result.bold.f1).toBe(1);
    expect(result.italic.f1).toBe(1);
    expect(result.bold.truePositives).toBe(10);
    expect(result.italic.truePositives).toBe(6);
  });

  it("scores 1 when neither side flags anything", () => {
    const blocks = [[{ text: "Sem estilo nenhum." }]];
    const result = styleF1(blocks, blocks);
    expect(result.f1).toBe(1);
    expect(result.bold).toMatchObject({ truePositives: 0, falsePositives: 0, falseNegatives: 0 });
  });

  it("counts a missed bold as a false negative and drops the F1", () => {
    const golden = [[{ text: "aviso " }, { text: "urgente", bold: true }]];
    const plain = [[{ text: "aviso urgente" }]];
    const result = styleF1(golden, plain);
    expect(result.bold.falseNegatives).toBe(7);
    expect(result.bold.truePositives).toBe(0);
    expect(result.bold.f1).toBe(0);
    expect(result.f1).toBe(0.5); // italic had nothing on either side
  });

  it("counts an invented bold as a false positive", () => {
    const golden = [[{ text: "aviso urgente" }]];
    const bolded = [[{ text: "aviso " }, { text: "urgente", bold: true }]];
    const result = styleF1(golden, bolded);
    expect(result.bold.falsePositives).toBe(7);
    expect(result.bold.f1).toBe(0);
  });

  it("scores a style shifted to the wrong characters below 1", () => {
    const golden = [[{ text: "abc" }, { text: "def", bold: true }]];
    const shifted = [[{ text: "abcd", bold: true }, { text: "ef" }]];
    const result = styleF1(golden, shifted);
    expect(result.bold.truePositives).toBe(1); // position 3: both flag "d"
    expect(result.bold.falsePositives).toBe(3); // "abc" flagged only by the extraction
    expect(result.bold.falseNegatives).toBe(2); // "ef" flagged only by the golden
    expect(result.bold.f1).toBe(2 / 7); // 2·1 / (2·1 + 3 + 2)
  });

  it("collapses whitespace and trims block edges on both sides", () => {
    const golden = [[{ text: "aviso " }, { text: "urgente\n", bold: true }]];
    const extracted = [[{ text: "aviso " }, { text: "urgente", bold: true }]];
    expect(styleF1(golden, extracted).f1).toBe(1);
  });

  it("keeps the block boundary neutral (a gap is never styled)", () => {
    const golden = [[{ text: "linha ", bold: true }], [{ text: "da outra linha" }]];
    const extracted = [[{ text: "linha ", bold: true }], [{ text: "da outra linha" }]];
    expect(styleF1(golden, extracted).f1).toBe(1);
  });

  it("is deterministic: the same runs always give the same number", () => {
    const golden = [[{ text: "a" }, { text: "b", bold: true }]];
    const extracted = [[{ text: "ab" }]];
    expect(styleF1(golden, extracted).f1).toBe(styleF1(golden, extracted).f1);
  });
});

describe("headingDetection", () => {
  it("scores 1 when the two sides declare the same headings at the same levels", () => {
    const headings = [
      { text: "Chapter 1", level: 1 },
      { text: "The method", level: 2 },
    ];
    const result = headingDetection(headings, headings);
    expect(result).toMatchObject({ f1: 1, precision: 1, recall: 1, levelAcc: 1 });
    expect(result.truePositives).toBe(2);
    expect(result.falsePositives).toEqual([]);
    expect(result.falseNegatives).toEqual([]);
    expect(result.levelMismatches).toEqual([]);
  });

  it("scores 1 when neither side declares a heading", () => {
    expect(headingDetection([], [])).toMatchObject({ f1: 1, levelAcc: 1 });
  });

  it("matches on the normalized text, so spacing and Unicode form never move a heading", () => {
    expect(
      headingDetection([{ text: "  Capítulo  3 ", level: 1 }], [{ text: "Capítulo 3", level: 1 }])
        .f1,
    ).toBe(1);
  });

  it("counts a heading only the extraction emits as a false positive", () => {
    const result = headingDetection(
      [{ text: "Chapter 1", level: 1 }],
      [{ text: "A. note", level: 1 }],
    );
    expect(result.truePositives).toBe(0);
    expect(result.falsePositives).toEqual([{ text: "A. note", level: 1 }]);
    expect(result).toMatchObject({ precision: 0, recall: 0, f1: 0, levelAcc: 0 });
  });

  it("counts a golden heading the extraction missed as a false negative", () => {
    const result = headingDetection([{ text: "Chapter 1", level: 1 }], []);
    expect(result.falseNegatives).toEqual([{ text: "Chapter 1", level: 1 }]);
    expect(result).toMatchObject({ precision: 1, recall: 0, f1: 0 });
  });

  it("keeps levelAccuracy on the matched headings only and reports the mismatch", () => {
    const result = headingDetection(
      [
        { text: "Chapter 1", level: 1 },
        { text: "The method", level: 2 },
      ],
      [
        { text: "Chapter 1", level: 1 },
        { text: "The method", level: 3 },
      ],
    );
    expect(result.truePositives).toBe(2);
    expect(result.f1).toBe(1);
    expect(result.levelAcc).toBe(0.5);
    expect(result.levelMismatches).toEqual([{ text: "The method", expected: 2, actual: 3 }]);
  });

  it("matches a repeated heading as a multiset, not as a set", () => {
    const result = headingDetection(
      [
        { text: "Notes", level: 2 },
        { text: "Notes", level: 3 },
      ],
      [{ text: "Notes", level: 2 }],
    );
    expect(result.truePositives).toBe(1);
    expect(result.falseNegatives).toEqual([{ text: "Notes", level: 3 }]);
    expect(result.levelMismatches).toEqual([]);
  });

  it("treats a heading without a level as a level disagreement, never as a crash", () => {
    const result = headingDetection([{ text: "Notes" }], [{ text: "Notes", level: 2 }]);
    expect(result.levelAcc).toBe(0);
    expect(result.levelMismatches).toEqual([{ text: "Notes", expected: null, actual: 2 }]);
  });

  it("is deterministic: the same headings always give the same numbers", () => {
    const golden = [{ text: "Chapter 1", level: 1 }];
    const extracted = [{ text: "Chapter 1", level: 2 }];
    expect(headingDetection(golden, extracted)).toEqual(headingDetection(golden, extracted));
  });
});

describe("footnoteLinkAcc", () => {
  it("scores 1 when the two sides declare the same links on the same pages", () => {
    const links = [
      { page: 2, label: "1" },
      { page: 2, label: "*" },
    ];
    const result = footnoteLinkAcc(links, links);
    expect(result).toMatchObject({ acc: 1, precision: 1, recall: 1 });
    expect(result.truePositives).toBe(2);
    expect(result.falsePositives).toEqual([]);
    expect(result.falseNegatives).toEqual([]);
  });

  it("scores 1 when neither side has a link", () => {
    expect(footnoteLinkAcc([], [])).toMatchObject({ acc: 1, precision: 1, recall: 1 });
  });

  it("matches on (page, label), so a link on the wrong page is an error", () => {
    const result = footnoteLinkAcc([{ page: 2, label: "1" }], [{ page: 3, label: "1" }]);
    expect(result.truePositives).toBe(0);
    expect(result.falsePositives).toEqual([{ page: 3, label: "1" }]);
    expect(result.falseNegatives).toEqual([{ page: 2, label: "1" }]);
    expect(result).toMatchObject({ acc: 0 });
  });

  it("counts a link only the extraction emits as a false positive", () => {
    const result = footnoteLinkAcc([], [{ page: 2, label: "1" }]);
    expect(result).toMatchObject({ precision: 0, recall: 1, acc: 0 });
    expect(result.falsePositives).toEqual([{ page: 2, label: "1" }]);
  });

  it("counts a golden link the extraction missed as a false negative", () => {
    const result = footnoteLinkAcc([{ page: 2, label: "1" }], []);
    expect(result).toMatchObject({ precision: 1, recall: 0, acc: 0 });
    expect(result.falseNegatives).toEqual([{ page: 2, label: "1" }]);
  });

  it("matches a repeated label as a multiset, not as a set", () => {
    const result = footnoteLinkAcc(
      [
        { page: 2, label: "1" },
        { page: 2, label: "1" },
      ],
      [{ page: 2, label: "1" }],
    );
    expect(result.truePositives).toBe(1);
    expect(result.falseNegatives).toEqual([{ page: 2, label: "1" }]);
  });

  it("normalizes the label like the other metrics normalize text", () => {
    expect(footnoteLinkAcc([{ page: 2, label: " 1 " }], [{ page: 2, label: "1" }]).acc).toBe(1);
  });

  it("is deterministic: the same links always give the same numbers", () => {
    const golden = [{ page: 2, label: "1" }];
    const extracted = [{ page: 2, label: "2" }];
    expect(footnoteLinkAcc(golden, extracted)).toEqual(footnoteLinkAcc(golden, extracted));
  });
});

describe("blockKindF1", () => {
  it("scores 1 when both sides declare the same blocks under the same kinds", () => {
    const blocks = [
      { text: "Chapter 1", kind: "heading" },
      { text: "Body text.", kind: "paragraph" },
    ];
    const result = blockKindF1(blocks, blocks);
    expect(result.f1).toBe(1);
    expect(result.byKind.get("heading")).toMatchObject({ f1: 1, truePositives: 1 });
    expect(result.byKind.get("paragraph")).toMatchObject({ f1: 1, truePositives: 1 });
  });

  it("scores 1 when neither side has any block", () => {
    expect(blockKindF1([], [])).toMatchObject({ f1: 1 });
  });

  it("counts a block the extraction emitted under a kind the golden does not declare", () => {
    const golden = [{ text: "Body text.", kind: "paragraph" }];
    const extracted = [{ text: "Body text.", kind: "blockquote" }];
    const result = blockKindF1(golden, extracted);
    expect(result.f1).toBe(0);
    expect(result.byKind.get("blockquote")).toMatchObject({
      f1: 0,
      falsePositives: [{ text: "Body text.", kind: "blockquote" }],
    });
    expect(result.byKind.get("paragraph")).toMatchObject({
      f1: 0,
      falseNegatives: [{ text: "Body text.", kind: "paragraph" }],
    });
  });

  it("counts a golden block the extraction emitted under a different kind as both FP and FN", () => {
    const golden = [{ text: "  A quote.  ", kind: "blockquote" }];
    const extracted = [{ text: "A quote.", kind: "paragraph" }];
    const result = blockKindF1(golden, extracted);
    // Both sides normalize to the same text, but the kinds disagree: one
    // false positive for paragraph, one false negative for blockquote.
    expect(result.byKind.get("paragraph")?.falsePositives).toHaveLength(1);
    expect(result.byKind.get("blockquote")?.falseNegatives).toHaveLength(1);
  });

  it("macro-averages the per-kind F1s over the kinds present on either side", () => {
    // paragraph: 1/1 = 1. blockquote: 0/1 = 0. heading: 0/1 = 0.
    const golden = [
      { text: "Body.", kind: "paragraph" },
      { text: "Quote.", kind: "blockquote" },
    ];
    const extracted = [{ text: "Body.", kind: "paragraph" }];
    const result = blockKindF1(golden, extracted);
    // kinds present: paragraph (f1=1), blockquote (f1=0) -> mean 0.5
    expect(result.f1).toBeCloseTo(0.5, 10);
  });

  it("normalizes text before matching, like the other metrics", () => {
    const golden = [{ text: "  Hello   world  ", kind: "paragraph" }];
    const extracted = [{ text: "Hello world", kind: "paragraph" }];
    expect(blockKindF1(golden, extracted).f1).toBe(1);
  });

  it("matches a repeated text as a multiset, not as a set", () => {
    const golden = [
      { text: "Repeated.", kind: "paragraph" },
      { text: "Repeated.", kind: "paragraph" },
    ];
    const extracted = [{ text: "Repeated.", kind: "paragraph" }];
    const result = blockKindF1(golden, extracted);
    expect(result.byKind.get("paragraph")?.truePositives).toBe(1);
    expect(result.byKind.get("paragraph")?.falseNegatives).toHaveLength(1);
  });

  it("is deterministic: the same blocks always give the same numbers", () => {
    const golden = [
      { text: "A", kind: "paragraph" },
      { text: "B", kind: "blockquote" },
    ];
    const extracted = [{ text: "A", kind: "paragraph" }];
    expect(blockKindF1(golden, extracted)).toEqual(blockKindF1(golden, extracted));
  });
});

describe("confidenceCalibration (E7-T01)", () => {
  it("scores 1 when nothing is wrong: there is nothing to doubt", () => {
    const golden = [
      { text: "A.", kind: "paragraph" },
      { text: "B.", kind: "paragraph" },
    ];
    const extracted = [
      { text: "A.", kind: "paragraph", confidence: 0.9 },
      { text: "B.", kind: "paragraph", confidence: 0.9 },
    ];
    const result = confidenceCalibration(golden, extracted);
    expect(result.score).toBe(1);
    expect(result.wrong).toBe(0);
    expect(result.blocks).toBe(2);
    expect(result.meanRight).toBe(0.9);
    expect(result.meanWrong).toBeNull();
  });

  it("scores 1 on two empty sides (nothing to judge)", () => {
    expect(confidenceCalibration([], []).score).toBe(1);
  });

  it("scores 0 when every block is wrong (confidence separated nothing)", () => {
    const extracted = [
      { text: "X.", kind: "paragraph", confidence: 0.9 },
      { text: "Y.", kind: "paragraph", confidence: 0.2 },
    ];
    const result = confidenceCalibration([], extracted);
    expect(result.wrong).toBe(2);
    expect(result.score).toBe(0);
  });

  it("scores near 1 when every wrong block is less confident than every right one", () => {
    const golden = [
      { text: "A.", kind: "paragraph" },
      { text: "B.", kind: "paragraph" },
      { text: "C.", kind: "paragraph" },
      { text: "D.", kind: "paragraph" },
    ];
    const extracted = [
      { text: "A.", kind: "paragraph", confidence: 0.9 },
      { text: "B.", kind: "paragraph", confidence: 0.9 },
      { text: "C.", kind: "paragraph", confidence: 0.9 },
      { text: "invented", kind: "paragraph", confidence: 0.2 },
    ];
    const result = confidenceCalibration(golden, extracted);
    expect(result.wrong).toBe(1);
    expect(result.meanWrong).toBe(0.2);
    expect(result.meanRight).toBe(0.9);
    expect(result.score).toBeGreaterThan(0.8);
  });

  it("goes negative when the wrong blocks are the confident ones (anti-calibrated)", () => {
    const golden = [{ text: "A.", kind: "paragraph" }];
    const extracted = [
      { text: "A.", kind: "paragraph", confidence: 0.2 },
      { text: "invented", kind: "paragraph", confidence: 0.9 },
    ];
    const result = confidenceCalibration(golden, extracted);
    expect(result.wrong).toBe(1);
    expect(result.score).toBeLessThan(0);
  });

  it("scores 0 when the confidence is constant and blocks are wrong (no signal)", () => {
    const extracted = [
      { text: "A.", kind: "paragraph", confidence: 0.7 },
      { text: "invented", kind: "paragraph", confidence: 0.7 },
    ];
    expect(confidenceCalibration([], extracted).score).toBe(0);
  });

  it("counts a wrong kind as an error even when the text matches (same rule as blockKindF1)", () => {
    const golden = [{ text: "A.", kind: "paragraph" }];
    const extracted = [{ text: "A.", kind: "blockquote", confidence: 0.4 }];
    const result = confidenceCalibration(golden, extracted);
    expect(result.wrong).toBe(1);
    expect(result.meanWrong).toBe(0.4);
  });

  it("agrees with blockKindF1 on what an error is (false positives only)", () => {
    const golden = [
      { text: "A.", kind: "paragraph" },
      { text: "Quote.", kind: "blockquote" },
    ];
    const extracted = [
      { text: "A.", kind: "paragraph", confidence: 0.9 },
      { text: "Wrong quote.", kind: "blockquote", confidence: 0.5 },
      { text: "Invented.", kind: "paragraph", confidence: 0.6 },
    ];
    let falsePositives = 0;
    for (const score of blockKindF1(golden, extracted).byKind.values()) {
      falsePositives += score.falsePositives.length;
    }
    expect(confidenceCalibration(golden, extracted).wrong).toBe(falsePositives);
  });

  it("normalizes text before matching, like the other metrics", () => {
    const golden = [{ text: "  Hello   world  ", kind: "paragraph" }];
    const extracted = [{ text: "Hello world", kind: "paragraph", confidence: 0.9 }];
    expect(confidenceCalibration(golden, extracted).wrong).toBe(0);
  });

  it("is deterministic: the same blocks always give the same score", () => {
    const golden = [{ text: "A.", kind: "paragraph" }];
    const extracted = [
      { text: "A.", kind: "paragraph", confidence: 0.9 },
      { text: "invented", kind: "paragraph", confidence: 0.3 },
    ];
    expect(confidenceCalibration(golden, extracted)).toEqual(
      confidenceCalibration(golden, extracted),
    );
  });
});

describe("sentenceF1", () => {
  it("scores 1 when every break matches exactly", () => {
    const result = sentenceF1([10, 25, 40], [10, 25, 40]);
    expect(result).toEqual({
      f1: 1,
      precision: 1,
      recall: 1,
      truePositives: 3,
      falsePositives: 0,
      falseNegatives: 0,
      invented: [],
      missed: [],
    });
  });

  it("counts an invented break as a false positive", () => {
    const result = sentenceF1([10, 40], [10, 25, 40]);
    expect(result.truePositives).toBe(2);
    expect(result.falsePositives).toBe(1);
    expect(result.falseNegatives).toBe(0);
    expect(result.invented).toEqual([25]);
    expect(result.missed).toEqual([]);
    expect(result.precision).toBeCloseTo(2 / 3, 10);
    expect(result.recall).toBe(1);
    expect(result.f1).toBeCloseTo(0.8, 10);
  });

  it("counts a skipped break as a false negative", () => {
    const result = sentenceF1([10, 25, 40], [10, 40]);
    expect(result.truePositives).toBe(2);
    expect(result.falsePositives).toBe(0);
    expect(result.falseNegatives).toBe(1);
    expect(result.missed).toEqual([25]);
    expect(result.invented).toEqual([]);
    expect(result.precision).toBe(1);
    expect(result.recall).toBeCloseTo(2 / 3, 10);
    expect(result.f1).toBeCloseTo(0.8, 10);
  });

  it("scores 1 for two empty sides and 0 when only one side has breaks", () => {
    expect(sentenceF1([], [])).toMatchObject({ f1: 1, precision: 1, recall: 1 });
    expect(sentenceF1([], [5])).toMatchObject({
      f1: 0,
      precision: 0,
      recall: 1,
      invented: [5],
    });
    expect(sentenceF1([5], [])).toMatchObject({
      f1: 0,
      precision: 1,
      recall: 0,
      missed: [5],
    });
  });

  it("matches offsets exactly: one character of by one is an error", () => {
    const result = sentenceF1([10], [11]);
    expect(result.truePositives).toBe(0);
    expect(result.invented).toEqual([11]);
    expect(result.missed).toEqual([10]);
  });

  it("reports every invented and missed offset in ascending order", () => {
    const result = sentenceF1([10, 20, 30], [5, 20, 35]);
    expect(result.invented).toEqual([5, 35]);
    expect(result.missed).toEqual([10, 30]);
    expect(result.falsePositives).toBe(2);
    expect(result.falseNegatives).toBe(2);
    expect(result.f1).toBeCloseTo(1 / 3, 10);
  });

  it("is deterministic: the same offsets always give the same result", () => {
    expect(sentenceF1([10, 20], [10, 21])).toEqual(sentenceF1([10, 20], [10, 21]));
  });
});
