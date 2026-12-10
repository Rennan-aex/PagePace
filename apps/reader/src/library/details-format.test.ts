import { describe, expect, it } from "vitest";
import { languageName, megabytes, shortDate } from "./details-format";

const added = Date.UTC(2026, 10, 17, 12);

describe("details format", () => {
  it("writes the added date like frame 13", () => {
    expect(shortDate("pt-BR", added)).toBe("17 nov 2026");
    expect(shortDate("en", added)).toBe("Nov 17, 2026");
  });

  it("names the language in the app language", () => {
    expect(languageName("pt-BR", "pt")).toBe("Português");
    expect(languageName("en", "pt")).toBe("Portuguese");
    expect(languageName("pt-BR", null)).toBeNull();
  });

  it("shows the size in megabytes with one decimal", () => {
    expect(megabytes("pt-BR", 600_000)).toBe("0,6 MB");
    expect(megabytes("en", 12_345_678)).toBe("12.3 MB");
    expect(megabytes("en", 2_000)).toBe("0.1 MB");
  });
});
