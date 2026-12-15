/**
 * Broken font mapping detection (E3-T05 — layer 7, "saída").
 *
 * A PDF whose font has no usable `ToUnicode` map (or a broken one) reaches the
 * reader as scrambled text: the glyph codes survive, the letters do not. Two
 * signatures are reliable enough to count on — the **replacement character**
 * U+FFFD the pdf.js writes when a glyph has no unicode, and **private use
 * area** code points (U+E000–U+F8FF and the supplementary planes
 * U+F0000–U+FFFFD / U+100000–U+10FFFD), which real pt/en books never use.
 *
 * The rule is conservative on purpose: a block counts as broken only with
 * **both** a floor of suspect characters (`BROKEN_FONT_MIN_SUSPECT_CHARS`, a
 * dingbat or two is not a broken book) **and** a share of the non-whitespace
 * characters (`BROKEN_FONT_MIN_SUSPECT_SHARE`). The block keeps its text —
 * nothing is silently dropped — but carries `flags: ["broken-font-mapping"]`,
 * the reduced `BROKEN_FONT_CONFIDENCE` and the document-level warning code of
 * the same name (same contract as `ocr-text-layer`, ADR-019).
 *
 * A second signature (ADR-084) catches a mapping that shifts glyphs onto
 * **ordinary letters** instead of leaving them unmapped: the Calibre-produced
 * `n1-pt-sofia` has an incomplete ToUnicode that turns the fi/fl ligatures
 * into "à" (0xE0 falls back to the default encoding), so the text reads
 * plausible but wrong and carries no U+FFFD nor private use character. What
 * betrays it is **"à" inside a word** (`\p{L}à\p{L}`) — Portuguese, English,
 * French and Spanish never write it (crase is a word of its own) — with a
 * floor of `BROKEN_FONT_MIN_INTERNAL_ACCENTS` occurrences per block and no
 * share gate (the "à" is rare inside a paragraph, so a share would never
 * fire; measured 0 false positives in 17 digital + 12 synthetic documents,
 * 44 blocks in the sofia). Both signatures feed `brokenFontText`, the one
 * predicate `buildBook` asks.
 *
 * Known limits: a mapping that shifts glyphs onto ordinary letters without
 * producing internal "à" (e.g. "fl"→"á", inseparable from the legitimate
 * Portuguese "á") stays undetected until another block of the document trips
 * the "à" rule; one or two stray private-use glyphs in an otherwise clean
 * paragraph are ignored by design (the floor plus the share are both
 * required); Catalan does write "à" inside words, so the second signature
 * would false-positive on a Catalan book (revisit with a language gate if
 * the corpus grows one).
 */

/** `U+FFFD REPLACEMENT CHARACTER` — no unicode for the glyph. */
export const REPLACEMENT_CHARACTER = 0xfffd;
/** Start of the BMP private use area (U+E000). */
export const PRIVATE_USE_START = 0xe000;
/** End of the BMP private use area (U+F8FF). */
export const PRIVATE_USE_END = 0xf8ff;
/** Start of supplementary private use area A (U+F0000, plane 15). */
export const PRIVATE_USE_PLANE_15_START = 0xf0000;
/** End of supplementary private use area A (U+FFFFD). */
export const PRIVATE_USE_PLANE_15_END = 0xffffd;
/** Start of supplementary private use area B (U+100000, plane 16). */
export const PRIVATE_USE_PLANE_16_START = 0x100000;
/** End of supplementary private use area B (U+10FFFD). */
export const PRIVATE_USE_PLANE_16_END = 0x10fffd;

/** Value written to `Block.flags` and to `Book.extraction.warnings`. */
export const BROKEN_FONT_MAPPING = "broken-font-mapping";
/** Confidence cap of a block whose text came out of a broken font mapping. */
export const BROKEN_FONT_CONFIDENCE = 0.3;
/** Suspect characters needed before a block can count as broken (floor). */
export const BROKEN_FONT_MIN_SUSPECT_CHARS = 3;
/** Share of non-whitespace characters that must be suspect to flag a block. */
export const BROKEN_FONT_MIN_SUSPECT_SHARE = 0.05;
/**
 * Internal "à" occurrences needed before a block counts as a common-letter
 * swap (ADR-084). Measured on the corpus: the sofia PDF has 44 blocks at ≥ 3,
 * the single typing slip "atràs" of the curinga dies at the floor, every
 * other digital and synthetic document has zero.
 */
export const BROKEN_FONT_MIN_INTERNAL_ACCENTS = 3;

/** True for the replacement character and for the private use areas. */
export function isSuspectCodePoint(codePoint: number): boolean {
  if (codePoint === REPLACEMENT_CHARACTER) return true;
  return (
    (codePoint >= PRIVATE_USE_START && codePoint <= PRIVATE_USE_END) ||
    (codePoint >= PRIVATE_USE_PLANE_15_START && codePoint <= PRIVATE_USE_PLANE_15_END) ||
    (codePoint >= PRIVATE_USE_PLANE_16_START && codePoint <= PRIVATE_USE_PLANE_16_END)
  );
}

/** What `brokenFontSignal` measured on one block of text. */
export interface BrokenFontSignal {
  /** Characters with no unicode of their own (U+FFFD or private use). */
  suspectChars: number;
  /** Non-whitespace characters the share is measured against. */
  readableChars: number;
  /** `suspectChars / readableChars`, or 0 when there is nothing to measure. */
  share: number;
  /** True when both the floor and the share say the text is scrambled. */
  broken: boolean;
}

const WHITESPACE = /\s/u;
/** "à" (U+00E0) between two letters — never legitimate in pt/en/fr/es. */
const INTERNAL_ACCENT = /\p{L}à\p{L}/gu;

/** Counts the scrambled characters of `text` and says if the text is garbage. */
export function brokenFontSignal(text: string): BrokenFontSignal {
  let suspectChars = 0;
  let readableChars = 0;
  for (const character of text) {
    if (WHITESPACE.test(character)) continue;
    readableChars += 1;
    if (isSuspectCodePoint(character.codePointAt(0) ?? 0)) suspectChars += 1;
  }
  const share = readableChars === 0 ? 0 : suspectChars / readableChars;
  const broken =
    suspectChars >= BROKEN_FONT_MIN_SUSPECT_CHARS && share >= BROKEN_FONT_MIN_SUSPECT_SHARE;
  return { suspectChars, readableChars, share, broken };
}

/**
 * Counts the occurrences of "à" inside a word (`\p{L}à\p{L}`) in `text` —
 * the signature a Calibre-style ToUnicode swap leaves on common letters
 * (ADR-084). The crase of Portuguese ("à mesa") and a lone "à" never count.
 */
export function internalAccentSwaps(text: string): number {
  return text.match(INTERNAL_ACCENT)?.length ?? 0;
}

/** True when either signature of a broken font mapping is present in `text`. */
export function brokenFontText(text: string): boolean {
  return (
    brokenFontSignal(text).broken || internalAccentSwaps(text) >= BROKEN_FONT_MIN_INTERNAL_ACCENTS
  );
}

/**
 * Repair of the fi/fl ligature swap (REV-T10, ADR-129).
 *
 * The same Calibre map that ADR-084 detects is regular enough to undo: the
 * "fi" ligature always comes out as "à" and the "fl" ligature as "á". In a
 * document whose signature fired (`documentHasLigatureSwap`), every word
 * holding "à" reads it as "fi" unless the word is a Portuguese crase
 * (`à`, `às`, `àquele(s)`, `àquela(s)`, `àquilo`), and an "á" right before a
 * vowel reads as "fl" — Portuguese and English put "fl" before a vowel, and
 * the real "á" + vowel is limited to the "áud/áur/áus" family (áudio, áureo,
 * náusea, Cláudia, cáustico) and "náut" (náutico), which stay. Outside such
 * a document nothing changes: the gate is what keeps Italian ("università"),
 * Catalan or a typing slip ("atràs") untouched.
 *
 * Known limits: an "á" + vowel name outside that family (Spanish or Italian
 * names) would turn into "fl" inside a swapped document; "fl" before a
 * consonant does not exist in pt/en, so it is not looked for.
 */

/** Ligature each swapped letter stands for. */
export type Ligature = "fi" | "fl";

const CRASE_WORD = /^(?:às?|àquel[ae]s?|àquilo)$/u;
const WORD = /\p{L}+/gu;
const VOWEL_AFTER_FL = /[aeiouáéíóúâêôãõ]/u;
/** Real Portuguese "á" + vowel: áudio, áureo, náusea, Cláudia, cáustico. */
const REAL_ACUTE_VOWEL = /^u[dsr]/u;

/**
 * True when some page of `pageTexts` carries the ADR-084 signature (at least
 * `BROKEN_FONT_MIN_INTERNAL_ACCENTS` internal "à") — the gate of the repair.
 */
export function documentHasLigatureSwap(pageTexts: Iterable<string>): boolean {
  for (const text of pageTexts) {
    if (internalAccentSwaps(text) >= BROKEN_FONT_MIN_INTERNAL_ACCENTS) return true;
  }
  return false;
}

/**
 * Indexes (UTF-16) of `text` whose letter is a swapped ligature, each with
 * the ligature it stands for. The caller decides whether the document is
 * swapped; this function only reads the word shapes.
 */
export function ligatureSwapPositions(text: string): Map<number, Ligature> {
  const positions = new Map<number, Ligature>();
  for (const match of text.matchAll(WORD)) {
    const word = match[0];
    const start = match.index ?? 0;
    const lower = word.toLowerCase();
    if (word.includes("à") && !CRASE_WORD.test(lower)) {
      for (let i = word.indexOf("à"); i >= 0; i = word.indexOf("à", i + 1)) {
        positions.set(start + i, "fi");
      }
    }
    for (let i = word.indexOf("á"); i >= 0; i = word.indexOf("á", i + 1)) {
      const rest = lower.slice(i + 1);
      if (!VOWEL_AFTER_FL.test(rest.charAt(0))) continue;
      if (REAL_ACUTE_VOWEL.test(rest)) continue;
      if (rest.startsWith("ut") && lower.charAt(i - 1) === "n") continue;
      positions.set(start + i, "fl");
    }
  }
  return positions;
}

/** `text` with every swapped ligature written back (see `ligatureSwapPositions`). */
export function repairLigatureSwaps(text: string): string {
  const positions = ligatureSwapPositions(text);
  if (positions.size === 0) return text;
  let repaired = "";
  for (let i = 0; i < text.length; i++) {
    repaired += positions.get(i) ?? text.charAt(i);
  }
  return repaired;
}

/**
 * `runs` with every swapped ligature written back, read over their joined
 * text so a word split by a style change ("re" italic + "áexo") still
 * repairs. Each run keeps its style; only its text grows.
 */
export function repairRunLigatureSwaps<T extends { text: string }>(runs: readonly T[]): T[] {
  const positions = ligatureSwapPositions(runs.map((run) => run.text).join(""));
  if (positions.size === 0) return [...runs];
  let offset = 0;
  return runs.map((run) => {
    let text = "";
    for (let i = 0; i < run.text.length; i++) {
      text += positions.get(offset + i) ?? run.text.charAt(i);
    }
    offset += run.text.length;
    return text === run.text ? run : { ...run, text };
  });
}

/**
 * Greek look-alikes inside Latin words (REV-X01).
 *
 * The same Calibre-produced `n1-pt-sofia` maps the "f" of its Cambria
 * chapters onto Greek symbol letters — "ϐ" (U+03D0) and, more rarely, "ϔ"
 * (U+03D4) — so 1,474 words of the book read "Soϐia", "ϐilosoϐia". No pt/en
 * word mixes Latin letters with these two symbols, so inside a word that
 * holds a Latin letter they read "f"; a word without Latin letters (Greek
 * text, a formula symbol) stays as written. No document gate is needed: the
 * shape itself is the signature.
 */
const GREEK_F_LOOKALIKE = /[\u03d0\u03d4]/u;
const LATIN_LETTER = /\p{Script=Latin}/u;

/** Indexes (UTF-16) of `text` whose letter is a Greek look-alike of "f". */
export function greekLookalikePositions(text: string): Set<number> {
  const positions = new Set<number>();
  for (const match of text.matchAll(WORD)) {
    const word = match[0];
    if (!GREEK_F_LOOKALIKE.test(word) || !LATIN_LETTER.test(word)) continue;
    const start = match.index ?? 0;
    for (let i = 0; i < word.length; i++) {
      if (GREEK_F_LOOKALIKE.test(word.charAt(i))) positions.add(start + i);
    }
  }
  return positions;
}

/** `runs` with every Greek look-alike of "f" written back, read over their joined text. */
export function repairRunGreekLookalikes<T extends { text: string }>(runs: readonly T[]): T[] {
  const positions = greekLookalikePositions(runs.map((run) => run.text).join(""));
  if (positions.size === 0) return [...runs];
  let offset = 0;
  return runs.map((run) => {
    let text = "";
    for (let i = 0; i < run.text.length; i++) {
      text += positions.has(offset + i) ? "f" : run.text.charAt(i);
    }
    offset += run.text.length;
    return text === run.text ? run : { ...run, text };
  });
}
