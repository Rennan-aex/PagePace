import { registerPlugin } from "@capacitor/core";
import type { Text } from "../ui";
import type { BookRecord } from "./storage";

export interface PdfViewerOptions {
  path: string;
  dark: boolean;
  labels: { back: string; page: string; pageError: string; retry: string };
  colors: { bg: string; ink: string; ink2: string };
}

const viewer = registerPlugin<{ open(options: PdfViewerOptions): Promise<void> }>("PdfViewer");

/** Options for the Kotlin viewer: texts from TEXTOS.md and colours of the current theme. */
export function viewerOptions(
  record: Pick<BookRecord, "pdfPath">,
  text: Text,
  color: (token: string) => string,
  dark: boolean,
): PdfViewerOptions {
  return {
    path: record.pdfPath,
    dark,
    labels: {
      back: text("common.back"),
      page: text("pdf.currentPage"),
      pageError: text("pdf.pageError"),
      retry: text("common.retry"),
    },
    colors: { bg: color("--bg"), ink: color("--ink"), ink2: color("--ink2") },
  };
}

/** Opens the original PDF of a library book in the standard reading (M3-T01, A-088). */
export function openOriginal(record: Pick<BookRecord, "pdfPath">, text: Text) {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  return viewer.open(
    viewerOptions(
      record,
      text,
      (token) => style.getPropertyValue(token).trim(),
      root.style.colorScheme === "dark",
    ),
  );
}
