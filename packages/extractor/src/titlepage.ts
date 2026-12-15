import type { RawPage, RawTextItem } from "@pagepace/schema";
import { sanitizePdfTitle, TITLE_MAX_CHARS } from "./metadata";

/**
 * Quick title and author for the import dialog (REV-X02): what the first pages of a book
 * say, read before the whole extraction. The PDF's own `Info.Title` wins when it is not
 * producer noise (a file name, "MergedFile", a URL); otherwise the title is the largest
 * text of the first pages, clearly above the body size. The author is a name-shaped line
 * on the title page, below the title in size; without one, `Info.Author` unless it is an
 * account name ("Administrator"). Pure and deterministic: same pages, same answer.
 *
 * Known limits: a journal that puts its own name in `Info.Title` keeps it; a cover with
 * the author larger than the title takes the title's line for the author's.
 */
export interface TitleGuess {
  title?: string;
  author?: string;
}

/** Pages read for the guess: cover, half title, title page and the back of it. */
export const TITLE_PAGES = 4;

/** A title line is at least this much larger than the body text. */
export const TITLE_SIZE_RATIO = 1.25;

/** Characters kept when a title spans several lines. */
export const TITLE_LINES_MAX_CHARS = 160;

const NOISY_TITLE =
  /(\.(pmd|indd|docx?|pdf|tex|qxd|p65|rtf|odt)\s*$)|^(microsoft (word|powerpoint)|untitled|sem t[ií]tulo|mergedfile|document\s*\d*$)/i;
const NOISY_AUTHOR =
  /^(administrator|administrador|admin|user|usu[aá]rio|owner|xp|unknown|author|autor)$/i;
const NOT_A_TITLE = /^(arxiv:|https?:|www\.)/i;
/** Lowercase words a name may hold: particles of pt and en names. */
const NAME_PARTICLES = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "e",
  "and",
  "van",
  "von",
  "der",
  "la",
  "le",
  "du",
  "y",
]);
const NAME_LEAD = /^(by|por|de)\s+/i;

interface Line {
  text: string;
  size: number;
  top: number;
  bottom: number;
}

function letters(text: string): number {
  return (text.match(/\p{L}/gu) ?? []).length;
}

/** Items of one page as lines: same size, overlapping vertically, left to right. */
function linesOf(page: RawPage): Line[] {
  const items = [...page.items]
    .filter((item) => item.text.trim() !== "")
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: (Line & { items: RawTextItem[] })[] = [];
  for (const item of items) {
    const line = lines.find(
      (candidate) =>
        Math.abs(candidate.size - item.fontSize) <= 0.5 &&
        Math.abs(candidate.top - item.y) <= item.fontSize * 0.4,
    );
    if (line) {
      line.items.push(item);
      line.bottom = Math.max(line.bottom, item.y + item.height);
    } else {
      lines.push({
        text: "",
        size: item.fontSize,
        top: item.y,
        bottom: item.y + item.height,
        items: [item],
      });
    }
  }
  return lines.map(({ items: parts, ...line }) => ({
    ...line,
    text: parts
      .sort((a, b) => a.x - b.x)
      .map((part) => part.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  }));
}

/** The most common font size of the pages, by characters (half-point steps). */
function bodySize(pages: readonly RawPage[]): number {
  const weights = new Map<number, number>();
  for (const page of pages) {
    for (const item of page.items) {
      const size = Math.round(item.fontSize * 2) / 2;
      weights.set(size, (weights.get(size) ?? 0) + item.text.trim().length);
    }
  }
  let best = 0;
  let weight = -1;
  for (const [size, count] of [...weights].sort((a, b) => a[0] - b[0])) {
    if (count > weight) {
      best = size;
      weight = count;
    }
  }
  return best;
}

function titleCase(text: string): string {
  if (text !== text.toUpperCase()) return text;
  return text
    .toLowerCase()
    .split(" ")
    .map((word) => (NAME_PARTICLES.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

/** A line that reads as one or more person names: capitalized words, no digits. */
export function looksLikeName(text: string): string | undefined {
  const name = text
    .replace(NAME_LEAD, "")
    .replace(/[,;]\s*$/, "")
    .trim();
  if (/[\d:@/()[\]"“”]/.test(name)) return undefined;
  const words = name.split(/\s+/).filter((word) => word !== "");
  if (words.length < 2 || words.length > 8) return undefined;
  const capitalized = words.filter((word) => /^\p{Lu}/u.test(word));
  const particles = words.filter((word) =>
    NAME_PARTICLES.has(word.toLowerCase().replace(/,$/, "")),
  );
  if (capitalized.length < 2 || capitalized.length + particles.length < words.length)
    return undefined;
  return titleCase(name);
}

/** The title and author the first pages give, if any (REV-X02). */
export function guessTitle(input: {
  title?: string;
  author?: string;
  fileName?: string;
  pages: readonly RawPage[];
}): TitleGuess {
  const pages = input.pages.slice(0, TITLE_PAGES);
  const body = bodySize(pages);
  let contentTitle: string | undefined;
  let titlePage: Line[] = [];
  let titleLines: Line[] = [];
  let largest = 0;
  for (const page of pages) {
    const lines = linesOf(page).filter(
      (line) =>
        letters(line.text) >= 3 &&
        !NOT_A_TITLE.test(line.text) &&
        line.size >= body * TITLE_SIZE_RATIO,
    );
    for (const line of lines) {
      // The first page with the largest size wins: a later chapter opening as large does not.
      if (line.size <= largest + 0.5) continue;
      largest = line.size;
      const all = linesOf(page);
      const start = all.indexOf(
        all.find((candidate) => candidate.top === line.top && candidate.size === line.size) ?? line,
      );
      const picked: Line[] = [];
      let length = 0;
      for (let index = Math.max(0, start); index < all.length; index++) {
        const next = all[index];
        if (!next || Math.abs(next.size - line.size) > 0.5) {
          if (picked.length) break;
          continue;
        }
        const previous = picked.at(-1);
        if (previous && next.top - previous.bottom > line.size * 1.8) break;
        if (length + next.text.length > TITLE_LINES_MAX_CHARS && picked.length) break;
        picked.push(next);
        length += next.text.length + 1;
      }
      titleLines = picked;
      titlePage = all;
      contentTitle = picked
        .map((part) => part.text)
        .join(" ")
        .replace(/\s*\*+$/, "")
        .trim();
    }
  }
  const info = sanitizePdfTitle(input.title, input.fileName);
  const title = info !== undefined && !NOISY_TITLE.test(info) ? info : contentTitle;

  let author: string | undefined;
  let authorSize = 0;
  // A title set in lines of different sizes ("THE / LOST / WORLD") is not an author.
  const titleWords = new Set((title ?? "").toLowerCase().split(/[\s:,.-]+/u));
  for (const line of titlePage) {
    if (titleLines.includes(line) || line.size < body * 0.95 || line.size <= authorSize) continue;
    const name = looksLikeName(line.text);
    if (name === undefined) continue;
    const words = name
      .toLowerCase()
      .split(/[\s,.-]+/u)
      .filter((word) => word !== "" && !NAME_PARTICLES.has(word));
    if (words.every((word) => titleWords.has(word))) continue;
    author = name;
    authorSize = line.size;
  }
  if (author === undefined) {
    const claimed = input.author?.replace(/\s+/g, " ").trim();
    if (claimed && !NOISY_AUTHOR.test(claimed) && letters(claimed) >= 3) author = claimed;
  }
  return {
    ...(title ? { title: title.slice(0, TITLE_MAX_CHARS) } : {}),
    ...(author ? { author } : {}),
  };
}
