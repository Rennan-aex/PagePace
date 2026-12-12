import { describe, expect, it } from "vitest";
import { viewerOptions } from "./pdf-viewer-android";

describe("viewerOptions", () => {
  it("sends the private copy, the catalogue texts and the theme colours", () => {
    const colors: Record<string, string> = { "--bg": "#1e2023", "--ink": "#ece8d6", "--ink2": "#aba99c" };
    const options = viewerOptions(
      { pdfPath: "pdfs/abc.pdf" },
      (key) => `[${key}]`,
      (token) => colors[token] ?? "",
      true,
    );
    expect(options).toEqual({
      path: "pdfs/abc.pdf",
      dark: true,
      labels: {
        back: "[common.back]",
        page: "[pdf.currentPage]",
        pageError: "[pdf.pageError]",
        retry: "[common.retry]",
      },
      colors: { bg: "#1e2023", ink: "#ece8d6", ink2: "#aba99c" },
    });
  });
});
