import { z } from "zod";
import type { Anchor } from "./book";
import { anchorSchema } from "./book";
import { pageIndexSchema, sha256Schema } from "./common";

/**
 * The marking styles: the three of the highlight picker (TELAS-leitor-pdf §2) and, since
 * 1.5.0, `none` for a note shown only by its dotted line (no colour on the text).
 */
export const HIGHLIGHT_STYLES = ["underline", "half", "marker", "none"] as const;
/** The five `--hl-*` colours of tokens.css. */
export const HIGHLIGHT_COLORS = ["yellow", "orange", "green", "blue", "pink"] as const;

export type HighlightStyle = (typeof HIGHLIGHT_STYLES)[number];
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

/**
 * Rectangle as shares (0 to 1) of the page without rotation, origin at the top-left
 * corner (A-019). Independent of zoom and screen size.
 */
export interface PageShareRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * A highlight or a note on the original PDF (A-019, SCHEMA.md §5). A note is a highlight
 * with `note` text. The app stores annotations; the type lives here so the contract is one.
 */
export interface Annotation {
  id: string;
  bookId: string;
  /** 0-based page index. */
  page: number;
  /** One rectangle per selected line, in reading order. */
  rects: PageShareRect[];
  /** The selected text. */
  quote: string;
  style: HighlightStyle;
  color: HighlightColor;
  note?: string;
  /** Position in the extracted text, for the dynamic reader, when known. */
  anchor?: Anchor;
  /** ISO-8601 with timezone. */
  createdAt: string;
  /** ISO-8601 with timezone. */
  updatedAt: string;
}

const share = z.number().finite().min(0).max(1);

export const pageShareRectSchema: z.ZodType<PageShareRect> = z
  .strictObject({ left: share, top: share, right: share, bottom: share })
  .refine((rect) => rect.right > rect.left && rect.bottom > rect.top, {
    message: "right/bottom must be past left/top",
  });

export const annotationSchema: z.ZodType<Annotation> = z
  .strictObject({
    id: z.string().min(1),
    bookId: sha256Schema,
    page: pageIndexSchema,
    rects: z.array(pageShareRectSchema).min(1),
    quote: z.string().refine((text) => text.trim() !== "", "quote must not be blank"),
    style: z.enum(HIGHLIGHT_STYLES),
    color: z.enum(HIGHLIGHT_COLORS),
    note: z
      .string()
      .refine((text) => text.trim() !== "", "note must not be blank")
      .optional(),
    anchor: anchorSchema.optional(),
    createdAt: z.iso.datetime({ offset: true }),
    updatedAt: z.iso.datetime({ offset: true }),
  })
  .refine((annotation) => Date.parse(annotation.updatedAt) >= Date.parse(annotation.createdAt), {
    message: "updatedAt must not be before createdAt",
    path: ["updatedAt"],
  })
  .refine((annotation) => annotation.style !== "none" || annotation.note !== undefined, {
    message: "style none needs a note: without one nothing is drawn",
    path: ["style"],
  });
