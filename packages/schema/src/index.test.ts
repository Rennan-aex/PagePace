import { describe, expect, it } from "vitest";
import {
  invalidFixtures,
  validAnchor,
  validAnnotation,
  validBook,
  validBookOcrTextLayer,
  validBookWithRole,
  validLineNote,
  validNote,
  validOverlay,
  validRawDocument,
  validRawDocumentOcrTextLayer,
} from "./fixtures";
import {
  BLOCK_ROLES,
  isOutOfDynamic,
  isReadableSchemaVersion,
  PACKAGE_NAME,
  parseAnchor,
  parseAnnotation,
  parseBook,
  parseOverlay,
  parseRawDocument,
  SCHEMA_VERSION,
  SchemaValidationError,
  safeParseAnchor,
  safeParseAnnotation,
  safeParseBook,
  safeParseOverlay,
  safeParseRawDocument,
} from "./index";

const safeParser = {
  RawDocument: safeParseRawDocument,
  Book: safeParseBook,
  Overlay: safeParseOverlay,
  Anchor: safeParseAnchor,
  Annotation: safeParseAnnotation,
} as const;

describe("@pagepace/schema", () => {
  it("exposes the package name", () => {
    expect(PACKAGE_NAME).toBe("@pagepace/schema");
  });

  it("publishes schema version 1.5.0", () => {
    expect(SCHEMA_VERSION).toBe("1.5.0");
  });

  it("still reads documents of earlier 1.x versions (ADR-117)", () => {
    for (const version of ["1.0.0", "1.1.0", "1.2.0", "1.3.0", "1.3.4", "1.4.0", "1.5.0"]) {
      expect(isReadableSchemaVersion(version)).toBe(true);
    }
    for (const version of ["0.1.0", "1.6.0", "2.0.0", "1.4", "1.4.0-draft", ""]) {
      expect(isReadableSchemaVersion(version)).toBe(false);
    }
    expect(parseBook({ ...validBook, schemaVersion: "1.2.0" }).schemaVersion).toBe("1.2.0");
  });
});

describe("valid fixtures round-trip", () => {
  it("parses the sample RawDocument", () => {
    expect(parseRawDocument(validRawDocument)).toEqual(validRawDocument);
  });

  it("parses the OCR-text-layer RawDocument (ADR-019 flag on `source`)", () => {
    const document = parseRawDocument(validRawDocumentOcrTextLayer);
    expect(document.source.ocrTextLayer).toBe(true);
    // Absent (not false) on a normal document: consumers test truthiness.
    expect(parseRawDocument(validRawDocument).source.ocrTextLayer).toBeUndefined();
  });

  it("keeps the PDF info strings on `source` (E4-T04)", () => {
    const document = parseRawDocument(validRawDocument);
    expect(document.source.title).toBe("Philosophy of Mind");
    expect(document.source.author).toBe("Smith; Doe");
    expect(document.source.lang).toBe("en-US");
  });

  it("parses the sample Book", () => {
    expect(parseBook(validBook)).toEqual(validBook);
  });

  it("parses the OCR-text-layer Book (ADR-019 warning contract)", () => {
    const book = parseBook(validBookOcrTextLayer);
    expect(book.extraction.warnings).toContain("ocr-text-layer");
  });

  it("parses the sample Overlay with every correction op", () => {
    const overlay = parseOverlay(validOverlay);
    expect(overlay.ops.map((op) => op.op)).toEqual([
      "merge_with_next",
      "split_at",
      "set_kind",
      "delete_block",
      "edit_text",
      "set_style",
      "set_role",
      "set_role",
    ]);
  });

  it("parses a 1.4.0 Book whose block carries a role, and reads it as out of the dynamic reader", () => {
    const book = parseBook(validBookWithRole);
    expect(book.blocks.map((block) => block.role)).toEqual(["credits", undefined]);
    expect(book.blocks.map(isOutOfDynamic)).toEqual([true, false]);
  });

  it("still reads a 1.3.0 Book with no role at all: every block is the book's text", () => {
    const book = parseBook({ ...validBook, schemaVersion: "1.3.0" });
    expect(book.blocks.every((block) => !isOutOfDynamic(block))).toBe(true);
  });

  it("lists every role once", () => {
    expect(new Set(BLOCK_ROLES).size).toBe(BLOCK_ROLES.length);
    expect(BLOCK_ROLES).toContain("credits");
  });

  it("parses the sample Anchor", () => {
    expect(parseAnchor(validAnchor)).toEqual(validAnchor);
  });

  it("parses a highlight and a note (A-019)", () => {
    expect(parseAnnotation(validAnnotation)).toEqual(validAnnotation);
    const note = parseAnnotation(validNote);
    expect(note.note).toBe("Come back to this after chapter 3.");
    expect(note.anchor).toEqual(validAnchor);
  });

  it("parses a note with no colour on the text (1.5.0)", () => {
    expect(parseAnnotation(validLineNote).style).toBe("none");
  });
});

describe("invalid fixtures are rejected", () => {
  for (const fixture of invalidFixtures) {
    it(`${fixture.target}: ${fixture.name} — ${fixture.reason}`, () => {
      const result = safeParser[fixture.target](fixture.data);
      expect(result.ok).toBe(false);
    });
  }
});

describe("the raw struct tree never leaks", () => {
  it("rejects a RawDocument carrying a raw structTree", () => {
    const result = safeParser.RawDocument({
      ...validRawDocument,
      structTree: { type: "Document", kids: [] },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((issue) => issue.path.includes("structTree"))).toBe(true);
    }
  });

  it("keeps only normalized boxes in tagHints", () => {
    const result = safeParser.RawDocument({
      ...validRawDocument,
      tagHints: { ...validRawDocument.tagHints, tree: { type: "P" } },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((issue) => issue.path.includes("tree"))).toBe(true);
    }
  });
});

describe("parse helpers", () => {
  it("throws SchemaValidationError listing every issue", () => {
    expect(() => parseBook({})).toThrow(SchemaValidationError);
    try {
      parseBook({});
      expect.unreachable("parseBook({}) should throw");
    } catch (error) {
      expect(error).toBeInstanceOf(SchemaValidationError);
      const issues = (error as SchemaValidationError).issues;
      expect(issues.length).toBeGreaterThan(1);
      expect(issues.every((issue) => issue.path.length > 0)).toBe(true);
    }
  });

  it("safeParseAnchor keeps the typed Anchor on success", () => {
    const result = safeParseAnchor(validAnchor);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.blockId).toBe(validAnchor.blockId);
    }
  });

  it("safeParseOverlay does not throw on garbage input", () => {
    const result = safeParseOverlay("not an overlay");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.length).toBeGreaterThan(0);
    }
  });
});
