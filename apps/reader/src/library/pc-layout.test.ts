import { describe, expect, it } from "vitest";
import { infoPanelSide, pcBand, pcShortcut } from "./pc-layout";

describe("PC layout by width (TELAS-pc §1)", () => {
  it("picks the band from the window width", () => {
    expect(pcBand(640)).toBe("narrow");
    expect(pcBand(899)).toBe("narrow");
    expect(pcBand(900)).toBe("medium");
    expect(pcBand(1279)).toBe("medium");
    expect(pcBand(1280)).toBe("wide");
    expect(pcBand(1920)).toBe("wide");
  });

  it("maps the window shortcuts", () => {
    const key = (k: string, extra: Partial<KeyboardEvent> = {}) =>
      ({
        key: k,
        ctrlKey: true,
        altKey: false,
        metaKey: false,
        shiftKey: false,
        ...extra,
      }) as KeyboardEvent;
    expect(pcShortcut(key("1"))).toBe("home");
    expect(pcShortcut(key("2"))).toBe("notes");
    expect(pcShortcut(key("3"))).toBe("settings");
    expect(pcShortcut(key("O"))).toBe("add");
    expect(pcShortcut(key("f"))).toBe("search");
    expect(pcShortcut(key("f", { ctrlKey: false }))).toBeNull();
    expect(pcShortcut(key("f", { shiftKey: true }))).toBeNull();
  });

  it("opens the card panel where it fits, without moving the row", () => {
    expect(infoPanelSide(40, 240, 260, 1200)).toBe("right");
    expect(infoPanelSide(900, 1100, 260, 1200)).toBe("left");
    // A window so narrow that neither side fits: the right, over the neighbours.
    expect(infoPanelSide(100, 300, 260, 400)).toBe("right");
  });
});
