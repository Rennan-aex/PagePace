// Formats the values of the book Details dialog (frame 13).

export function languageName(locale: string, code: string | null | undefined) {
  if (!code) return null;
  try {
    const name = new Intl.DisplayNames(locale, { type: "language" }).of(code);
    return name ? name.charAt(0).toLocaleUpperCase(locale) + name.slice(1) : code;
  } catch {
    return code;
  }
}

// Frame 13 writes dates as "17 nov 2026": drop the "de" joiners and the abbreviation dot.
export function shortDate(locale: string, time: number) {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" })
    .formatToParts(time)
    .map(({ type, value }) => {
      if (type === "month") return value.replace(/\.$/, "");
      if (type === "literal" && /^\s*(de)?\s*$/.test(value)) return " ";
      return value;
    })
    .join("")
    .trim();
}

// Sizes below 0.1 MB still read as 0.1 MB, so a value never shows as zero.
export function megabytes(locale: string, bytes: number) {
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "megabyte",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Math.max(bytes / 1e6, 0.1));
}
