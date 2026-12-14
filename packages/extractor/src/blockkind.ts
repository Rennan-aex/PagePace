import type { Block } from "@pagepace/schema";

/**
 * Kind precedence of a text block (REV-T12).
 *
 * Every paragraph pass votes on its own (margin number, reference section,
 * foot/end note, heading, caption, list, quote); `buildBlockChunks` used to
 * settle the votes with a chained `if`. The chain lives here, in one place,
 * and reads as this table — the first row whose vote is `yes` wins:
 *
 * | # | Vote            | Kind          | Beats                           | Why (ADR / task)                               |
 * |---|-----------------|---------------|---------------------------------|------------------------------------------------|
 * | 0 | table, equation | (own blocks)  | everything below                | claimed before this table (E10-T02/T03, ADR-100) |
 * | 1 | margin number   | `margin_ref`  | everything below                | short isolated shape reads as a heading (E5-T07) |
 * | 2 | reference       | `reference`   | note, heading, caption, …       | the section title is the evidence (E5-T06)     |
 * | 3 | note            | `footnote`    | heading, caption, list, quote   | the size gates are complementary (E5-T01/T03)  |
 * | 4 | heading         | `heading`     | caption, list, quote            | a title is never a quote (E4-T02, E5-T04)      |
 * | 5 | caption         | `caption`     | list, quote                     | a caption may sit indented (E5-T05)            |
 * | 6 | marked list     | `list_item`   | quote                           | a bullet inside a quote is an item (E5-T05)    |
 * | 7 | quote           | quote's kind  | indent-only list                | an indent-only item never claims a quote's indent |
 * | 8 | indent-only list| `list_item`   | paragraph                       | E5-T05                                         |
 * | 9 | (none)          | `paragraph`   | —                               | default                                        |
 *
 * A losing vote is dropped, not only outranked: the resolution says which
 * votes survived, because the uncertainty flags travel with the surviving
 * vote alone (a quote that loses to a note carries no `uncertain-quote`).
 * Pure and deterministic; no flag is decided here.
 */

/** Raw votes of the paragraph passes for one paragraph. */
export interface KindVotes {
  /** `detectMarginRefs` claimed the paragraph (E5-T07). */
  marginRef: boolean;
  /** `detectReferences` read it as an entry of a reference section (E5-T06). */
  reference: boolean;
  /** `detectFootnotes` (foot of the page) or `detectEndnotes` (note section). */
  note: boolean;
  /** `detectHeadings` read it as a title. */
  heading: boolean;
  /** `detectCaptions` read it as a figure/table label (E5-T05). */
  caption: boolean;
  /** `detectLists` found a printed marker (bullet, number). */
  markedList: boolean;
  /** `detectLists` found an item by indentation alone. */
  indentList: boolean;
  /** `detectQuotes` voted yes (E5-T04). */
  quote: boolean;
  /** The quote's own kind, when it voted yes. */
  quoteKind?: "blockquote" | "epigraph" | undefined;
}

/** The kind that won and the votes that survived the precedence. */
export interface KindResolution {
  kind: Block["kind"];
  marginRef: boolean;
  reference: boolean;
  footnote: boolean;
  heading: boolean;
  caption: boolean;
  markedList: boolean;
  indentList: boolean;
  /** The quote vote survived (it may still carry no kind). */
  quote: boolean;
  /** The quote kind the block reads as, when the quote vote survived. */
  quoteKind: "blockquote" | "epigraph" | undefined;
}

/** Settles the votes of one paragraph by the table above. */
export function resolveBlockKind(votes: KindVotes): KindResolution {
  const marginRef = votes.marginRef;
  const reference = !marginRef && votes.reference;
  const footnote = !reference && !marginRef && votes.note;
  // Kept as the chain always had it: a reference does not drop the heading
  // vote, so a reference that is also a title keeps `level` and title runs
  // (kind stays `reference`). Reviewed in REV-T12; left for BACKLOG.
  const heading = !footnote && !marginRef && votes.heading;
  // Rows 5–8 only vote when no structural kind (rows 1–4) won.
  const open = !footnote && !heading && !reference && !marginRef;
  const quote = open && votes.quote;
  const quoteKind = quote ? votes.quoteKind : undefined;
  const caption = open && votes.caption;
  const markedList = open && votes.markedList;
  const indentList = open && !caption && !markedList && votes.indentList;
  const kind: Block["kind"] = marginRef
    ? "margin_ref"
    : reference
      ? "reference"
      : footnote
        ? "footnote"
        : heading
          ? "heading"
          : caption
            ? "caption"
            : markedList
              ? "list_item"
              : (quoteKind ?? (indentList ? "list_item" : "paragraph"));
  return {
    kind,
    marginRef,
    reference,
    footnote,
    heading,
    caption,
    markedList,
    indentList,
    quote,
    quoteKind,
  };
}
