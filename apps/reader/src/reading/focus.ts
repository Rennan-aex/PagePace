// M2-T02: focus letter (TELAS-leitor-dinamico §4). The center letter of the
// word, ignoring punctuation; with an even count, the left one of the two.

export interface FocusParts {
  before: string;
  letter: string;
  after: string;
}

const LETTER = /[\p{L}\p{N}]/u;

/** Splits a word around its focus letter. A word with no letters has no focus. */
export function focusParts(word: string): FocusParts {
  const characters = Array.from(word);
  const letters: number[] = [];
  characters.forEach((character, index) => {
    if (LETTER.test(character)) letters.push(index);
  });
  if (letters.length === 0) return { before: word, letter: "", after: "" };
  const focus = letters[(letters.length - 1) >> 1] as number;
  return {
    before: characters.slice(0, focus).join(""),
    letter: characters[focus] as string,
    after: characters.slice(focus + 1).join(""),
  };
}
