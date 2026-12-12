// M3-T04: what the Notes tab and the Highlights screen show (TELAS-notas-config §§1-2).
// Pure: no DOM and no storage, so the lists are tested without a device.
import type { Annotation } from "@pagepace/schema";

export interface NoteBook {
  id: string;
  title: string;
}

export type NoteGroup = "today" | "thisWeek" | "older";
export const NOTE_GROUPS: readonly NoteGroup[] = ["today", "thisWeek", "older"];

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/**
 * "Hoje" is the local day of `now`; "Esta semana" the six days before it; anything earlier,
 * or a date that cannot be read, is "Mais antigas" (LACUNAS 2026-12-12).
 */
export function noteGroup(updatedAt: string, now: number): NoteGroup {
  const time = Date.parse(updatedAt);
  if (Number.isNaN(time)) return "older";
  const today = startOfDay(now);
  if (time >= today) return "today";
  if (time >= today - 6 * DAY_MS) return "thisWeek";
  return "older";
}

/** Lower case, without accents: "Meditações" and "meditacoes" match. */
export function searchable(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function terms(query: string): string[] {
  return searchable(query.trim()).split(/\s+/).filter(Boolean);
}

function matches(fields: readonly string[], words: readonly string[]): boolean {
  const values = fields.map(searchable);
  return words.every((word) => values.some((value) => value.includes(word)));
}

export interface NoteFilter {
  query: string;
  /** The book picked in the carousel, or null for "Todos". */
  bookId: string | null;
}

/**
 * The notes of the tab, last edited first: only annotations with a note, of books still in
 * the library, whose note text or book title holds every word of the query.
 */
export function selectNotes(
  annotations: readonly Annotation[],
  books: readonly NoteBook[],
  filter: NoteFilter,
): Annotation[] {
  const titles = new Map(books.map(({ id, title }) => [id, title]));
  const words = terms(filter.query);
  return annotations
    .filter((annotation) => annotation.note !== undefined && titles.has(annotation.bookId))
    .filter((annotation) => filter.bookId === null || annotation.bookId === filter.bookId)
    .filter((annotation) =>
      matches([annotation.note ?? "", titles.get(annotation.bookId) ?? ""], words),
    )
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/**
 * Books of the carousel, in library order: a book with notes stays when its title or one of
 * its notes matches the query (TELAS-notas-config §1).
 */
export function noteBooks(
  annotations: readonly Annotation[],
  books: readonly NoteBook[],
  query: string,
): NoteBook[] {
  const words = terms(query);
  return books.filter((book) => {
    const notes = annotations.filter((item) => item.bookId === book.id && item.note !== undefined);
    if (notes.length === 0) return false;
    if (matches([book.title], words)) return true;
    return notes.some((item) => matches([item.note ?? ""], words));
  });
}

/** Parts of `value` with each query word marked, for the yellow search marks. */
export function markedParts(value: string, query: string): { text: string; marked: boolean }[] {
  const words = terms(query);
  if (words.length === 0 || value === "") return [{ text: value, marked: false }];
  // Accents are dropped per character, so the folded text keeps the same offsets.
  const folded = value
    .split("")
    .map((unit) => searchable(unit).charAt(0) || unit)
    .join("");
  const marked = new Array<boolean>(value.length).fill(false);
  for (const word of words) {
    let from = folded.indexOf(word);
    while (from >= 0) {
      marked.fill(true, from, from + word.length);
      from = folded.indexOf(word, from + word.length);
    }
  }
  const parts: { text: string; marked: boolean }[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const last = parts.at(-1);
    if (last && last.marked === marked[index]) last.text += value[index];
    else parts.push({ text: value[index] as string, marked: marked[index] as boolean });
  }
  return parts;
}

/** Highlights of one book in reading order: page, then the top of the first line. */
export function byPosition(annotations: readonly Annotation[]): Annotation[] {
  const top = (annotation: Annotation) => Math.min(...annotation.rects.map((rect) => rect.top));
  return [...annotations].sort((a, b) => a.page - b.page || top(a) - top(b));
}

/** Highlights of the book whose quote or note holds every word of the query. */
export function selectHighlights(annotations: readonly Annotation[], query: string): Annotation[] {
  const words = terms(query);
  return byPosition(annotations).filter((item) => matches([item.quote, item.note ?? ""], words));
}
