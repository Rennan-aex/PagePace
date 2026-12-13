import { describe, expect, it } from "vitest";
import {
  CREDITS_EDGE_MAX_PAGES,
  type CreditsBlockLike,
  creditsBlocks,
  creditsMarkerCount,
  edgePages,
  isCreditsText,
} from "./credits";

const BODY =
  "The river ran slowly past the old mill, and the children watched the water turn the wheel " +
  "while the miller counted the sacks of grain one by one before the evening bell.";

function block(page: number, text: string, kind: CreditsBlockLike["kind"] = "paragraph") {
  return { kind, text, page };
}

describe("edgePages", () => {
  it("takes a tenth of the book at each edge, between 1 and the maximum", () => {
    expect(edgePages(1)).toBe(1);
    expect(edgePages(10)).toBe(1);
    expect(edgePages(20)).toBe(2);
    expect(edgePages(99)).toBe(CREDITS_EDGE_MAX_PAGES);
    expect(edgePages(400)).toBe(CREDITS_EDGE_MAX_PAGES);
  });
});

describe("isCreditsText", () => {
  it("marks a copyright paragraph with two markers at any length", () => {
    const text = `A Sample Book Copyright © 2020 by A. Author is licensed under a Creative Commons Attribution 4.0 International License. ${BODY} ${BODY}`;
    expect(creditsMarkerCount(text)).toBeGreaterThanOrEqual(2);
    expect(isCreditsText("paragraph", text)).toBe(true);
  });

  it("marks short lines that open with a marker", () => {
    for (const text of [
      "© Sample Press 2020",
      "ISBN 978-0-00-000000-0",
      "doi: 10.0000/sample.2020.1",
      "Received 1 May 2020 / Accepted 2 June 2020",
      "Recebido em 1 de maio de 2020; aceito em 2 de junho de 2020",
      "Como citar: Autor, A. 2020. Um artigo. Revista, 1(1):1-10.",
      "How to cite: Author, A. 2020. An article. Journal 1: 1-10.",
      "Editores responsáveis: Fulano de Tal",
      "E-mail: someone@example.org",
      "arXiv:2001.00001v1 [astro-ph.EP] 1 Jan 2020",
      "Todos os direitos reservados.",
      "Dados Internacionais de Catalogação na Publicação (CIP)",
      "Printed in Brazil",
    ]) {
      expect(isCreditsText("paragraph", text), text).toBe(true);
    }
  });

  it("marks an affiliation only on the front edge", () => {
    const line = "Universidade Federal de Exemplo, Cidade, Brasil.";
    expect(isCreditsText("paragraph", line, true)).toBe(true);
    expect(isCreditsText("paragraph", "University Press, 1998.", false)).toBe(false);
    expect(isCreditsText("paragraph", "The University of Sample, Department of Physics")).toBe(
      true,
    );
  });

  it("marks a very short block with one marker anywhere", () => {
    expect(isCreditsText("paragraph", "Sample Town, Brazil. E-mail: someone@example.org")).toBe(
      true,
    );
  });

  it("keeps body text that mentions a marker word", () => {
    const text = `${BODY} The author kept the copyright of the letters, as the court decided.`;
    expect(isCreditsText("paragraph", text)).toBe(false);
  });

  it("keeps an article title that carries its DOI and a stamp glued to the body", () => {
    expect(isCreditsText("heading", "Article A Study of Rivers doi: 10.0000/x.1")).toBe(false);
    expect(isCreditsText("heading", `arXiv:2001.00001v1 [astro-ph.CO] 1 Jan 2020 ${BODY}`)).toBe(
      false,
    );
  });

  it("keeps a reference line that opens with a DOI link", () => {
    expect(
      isCreditsText(
        "paragraph",
        "https://doi.org/10.0000/sample.1 Author, A. (2017). A study of rivers. Journal of Water, 3(2), 1-9.",
      ),
    ).toBe(false);
  });

  it("never marks kinds the dynamic reader already skips", () => {
    expect(isCreditsText("footnote", "© Sample Press 2020")).toBe(false);
    expect(isCreditsText("reference", "doi: 10.0000/sample.1")).toBe(false);
  });
});

describe("creditsBlocks", () => {
  it("marks the copyright page of a book and the title page in front of it", () => {
    const blocks = [
      block(0, "A SAMPLE BOOK", "heading"),
      block(2, "A SAMPLE BOOK", "heading"),
      block(2, "FIRST AUTHOR; SECOND AUTHOR (EDITOR)"),
      block(2, "Sample Press", "heading"),
      block(3, "A Sample Book Copyright © 2020 by First Author, licensed under CC BY 4.0."),
      block(6, "Chapter One", "heading"),
      block(6, BODY),
    ];
    expect([...creditsBlocks(blocks, 100)].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);
  });

  it("leaves a front page with prose before the copyright page", () => {
    const blocks = [
      block(1, "Foreword", "heading"),
      block(1, BODY),
      block(3, "© Sample Press 2020"),
      block(6, BODY),
    ];
    expect([...creditsBlocks(blocks, 100)]).toEqual([2]);
  });

  it("finds no title page in an article whose credits sit on the first page", () => {
    const blocks = [
      block(0, "A Study of Rivers", "heading"),
      block(0, "First Author"),
      block(0, "Universidade Federal de Exemplo, Cidade, Brasil."),
      block(0, BODY),
      block(0, "Como citar: Autor, A. 2020. A Study of Rivers. Revista, 1(1):1-10."),
    ];
    expect([...creditsBlocks(blocks, 10)].sort((a, b) => a - b)).toEqual([2, 4]);
  });

  it("marks a colophon on the last pages and nothing in the middle of the book", () => {
    const blocks = [
      block(50, "© Sample Press 2020"),
      block(50, BODY),
      block(99, "Impresso no Brasil em 2020."),
      block(99, "ISBN 978-0-00-000000-0"),
    ];
    expect([...creditsBlocks(blocks, 100)].sort((a, b) => a - b)).toEqual([2, 3]);
  });

  it("is deterministic", () => {
    const blocks = [block(0, "© Sample Press 2020"), block(0, BODY)];
    expect([...creditsBlocks(blocks, 10)]).toEqual([...creditsBlocks(blocks, 10)]);
  });
});
