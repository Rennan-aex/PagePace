/**
 * The title a new book starts with (REV-X02): its file name without the extension, with
 * hyphens, underscores, dots and plus signs turned into spaces and the first letter in
 * capitals ("o-mundo_de-sofia.pdf" → "O mundo de sofia"). Empty when nothing is left.
 */
export function fileTitle(fileName: string | undefined): string {
  const base = (fileName ?? "")
    .replace(/\.pdf$/i, "")
    .replace(/(%20|[-_.+])+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return base.charAt(0).toLocaleUpperCase() + base.slice(1);
}

/** Whether [title] is still what the import gave the book, not a title the user chose. */
export function isFileTitle(title: string, fileName: string | undefined): boolean {
  const raw = (fileName ?? "").replace(/\.pdf$/i, "").trim();
  return title === fileTitle(fileName) || (raw !== "" && title === raw);
}
