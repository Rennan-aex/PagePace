import { describe, expect, it } from "vitest";
import { viewerOptions } from "./pdf-viewer-android";

describe("viewerOptions", () => {
  it("sends the private copy, the catalogue texts and the theme colours", () => {
    const options = viewerOptions(
      { pdfPath: "pdfs/abc.pdf" },
      (key) => `[${key}]`,
      (token) => `value of ${token}`,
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
      colors: { bg: "value of --bg", ink: "value of --ink", ink2: "value of --ink2" },
    });
  });
});
