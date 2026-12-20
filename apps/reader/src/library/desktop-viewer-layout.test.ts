import { describe, expect, it } from "vitest";
import {
  currentOutlineRow,
  floatOver,
  outlineRows,
  panelWidth,
  readingOrder,
  spreadStart,
  spreads,
  stepPage,
  viewerKey,
} from "./desktop-viewer-geometry";

describe("desktop PDF viewer layout (M5D-T06)", () => {
  it("keeps the cover alone and pairs the next pages", () => {
    expect(spreads(5, false)).toEqual([[0], [1], [2], [3], [4]]);
    expect(spreads(5, true)).toEqual([[0], [1, 2], [3, 4]]);
    expect(spreads(4, true)).toEqual([[0], [1, 2], [3]]);
    expect(spreads(1, true)).toEqual([[0]]);
    expect(spreads(0, true)).toEqual([]);
    expect([0, 1, 2, 3, 4].map((page) => spreadStart(page, true))).toEqual([0, 1, 1, 3, 3]);
    expect(spreadStart(4, false)).toBe(4);
  });

  it("steps by page or by row of two pages", () => {
    expect(stepPage(3, 1, false, 10)).toBe(4);
    expect(stepPage(0, 1, true, 10)).toBe(1);
    expect(stepPage(2, 1, true, 10)).toBe(3);
    expect(stepPage(4, -1, true, 10)).toBe(1);
    expect(stepPage(1, -1, true, 10)).toBe(0);
    expect(stepPage(9, 1, true, 10)).toBe(9);
    expect(stepPage(0, -1, false, 10)).toBe(0);
  });

  it("keeps the panel between 280 and 480 px", () => {
    expect(panelWidth(100)).toBe(280);
    expect(panelWidth(355.4)).toBe(355);
    expect(panelWidth(900)).toBe(480);
    expect(panelWidth(Number.NaN)).toBe(340);
  });

  it("flattens the outline and finds the current row", () => {
    const rows = outlineRows([
      {
        title: " 1. Ler  com calma ",
        page: 11,
        items: [
          { title: "Pausas", page: 13, items: [] },
          { title: "Sem destino", page: null, items: [{ title: "Fundo", page: 15, items: [] }] },
        ],
      },
      { title: "2. O que fica", page: 26, items: [] },
    ]);
    expect(rows).toEqual([
      { title: "1. Ler com calma", page: 11, level: 0 },
      { title: "Pausas", page: 13, level: 1 },
      { title: "Fundo", page: 15, level: 2 },
      { title: "2. O que fica", page: 26, level: 0 },
    ]);
    expect(currentOutlineRow(rows, 5)).toBe(-1);
    expect(currentOutlineRow(rows, 14)).toBe(1);
    expect(currentOutlineRow(rows, 40)).toBe(3);
  });

  it("orders marks as they are read", () => {
    const mark = (id: string, page: number, top: number, left = 0.1) => ({
      id,
      page,
      rects: [{ left, top, right: left + 0.2, bottom: top + 0.02 }],
    });
    const ordered = readingOrder([mark("c", 2, 0.1), mark("b", 1, 0.5), mark("a", 1, 0.2)]);
    expect(ordered.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });

  it("floats the selection bar above the passage, or below when there is no room", () => {
    const area = { left: 0, top: 48, right: 1000, bottom: 800 };
    expect(
      floatOver({ left: 200, top: 300, bottom: 320 }, { width: 300, height: 40 }, area),
    ).toEqual({ left: 200, top: 252, above: true });
    expect(floatOver({ left: 900, top: 60, bottom: 80 }, { width: 300, height: 40 }, area)).toEqual(
      { left: 692, top: 88, above: false },
    );
  });

  it("reads F11 and the keys of the right-click menu", () => {
    expect(viewerKey({ key: "F11" })).toEqual({ kind: "fullscreen" });
    expect(viewerKey({ key: "ContextMenu" })).toEqual({ kind: "menu" });
    expect(viewerKey({ key: "F10", shiftKey: true })).toEqual({ kind: "menu" });
    expect(viewerKey({ key: "F10" })).toBeUndefined();
  });
});
