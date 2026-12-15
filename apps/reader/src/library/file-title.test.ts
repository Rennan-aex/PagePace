import { describe, expect, it } from "vitest";
import { fileTitle, isFileTitle } from "./file-title";

describe("fileTitle (REV-X02)", () => {
  it("turns separators into spaces and capitalizes the first letter", () => {
    expect(fileTitle("o-mundo_de-sofia.pdf")).toBe("O mundo de sofia");
    expect(fileTitle("Ensino_de_filosofia--3.Prova.PDF")).toBe("Ensino de filosofia 3 Prova");
    expect(fileTitle("Sophie's%20World.pdf")).toBe("Sophie's World");
    expect(fileTitle("ética.pdf")).toBe("Ética");
  });

  it("is empty without a name", () => {
    expect(fileTitle(undefined)).toBe("");
    expect(fileTitle("-_.pdf")).toBe("");
  });

  it("knows the import titles, old and new", () => {
    expect(isFileTitle("O mundo de sofia", "o-mundo_de-sofia.pdf")).toBe(true);
    expect(isFileTitle("o-mundo_de-sofia", "o-mundo_de-sofia.pdf")).toBe(true);
    expect(isFileTitle("O Mundo de Sofia", "o-mundo_de-sofia.pdf")).toBe(false);
  });
});
