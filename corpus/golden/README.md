# corpus/golden/

Gabaritos (a verdade esperada) dos documentos públicos, no formato da skill
`write-golden-test` (formato **1.2.0**, ADR-121).

- `syn-*.golden.json`: os 13 sintéticos. Saem de `pnpm corpus:synthetic`;
  edite a especificação (`packages/eval/src/specs.ts`), nunca o JSON.
- Os 4 abaixo: **páginas reais anotadas à mão** (`source: "hand-annotated"`,
  REV-T01). Medem onde o extrator está nos livros de verdade; o portão do
  baseline (`pnpm eval --ci`) protege esses números, e os testes de meta fixa
  das fases E2–E7 não os olham (`isAcceptanceGolden`).

## Páginas reais (REV-T01)

| Gabarito | Páginas | Obra, autoria e licença |
|---|---|---|
| `n1-en-rebus-philosophy-mind` | 3–8, 10–12, 21–27, 53 | *Introduction to Philosophy: Philosophy of Mind*, Eran Asoulin et al., Heather Salazar (ed.), Rebus Community, 2019. CC BY 4.0 |
| `n3-pt-scielo-wittgenstein` | 1–3 | "Wittgenstein e o ceticismo", Daniel Temp, *Filosofia Unisinos* 27(1), 2026. CC BY 4.0 |
| `n3-en-scielo-climatejustice` | 1–3 | "Climate justice, land-use change emissions and global health", Milene Consenso Tonetto, *Filosofia Unisinos* 27(1), 2026. CC BY 4.0 |
| `n2-en-arxiv-phobos` | 1 | "Tidal disruptions of rubble piles: The case of Phobos", H. Agrusa e P. Michel, arXiv:2602.21912, 2026. CC BY 4.0 |

Links das obras e da licença: `corpus/manifest.yaml` (`page_url`,
`license_url`). **Alterações feitas:** só trechos de páginas escolhidas,
transcritos para o formato do gabarito; linhas de e-mail dos autores ficaram de
fora (regra 11 do `AGENTS.md`).

## Como foram anotadas
- Cada bloco tem o texto exato da página (aspas e ligaduras como o
  `normalizeText` compara), o tipo (`kind`), o nível do título e a página.
  Itálico e negrito vêm da página; nota de rodapé ligada por `noteRef` (o
  rótulo da nota).
- **`dynamic: false`** marca o paratexto que o Dinâmico não deve ler
  (ADR-119/120): créditos e folha de rosto, copyright e licença, sumário,
  expediente de revista (seção "Artigo", doi, afiliação, "Editores
  responsáveis", "Como citar", datas de recebimento, carimbo do arXiv,
  cabeçalho da revista). **Ficam no Dinâmico:** título, autor (byline),
  resumo, palavras-chave, apresentação do livro ("What is an open
  textbook?").
- Cabeçalho, rodapé e fólio repetidos **não entram** no gabarito: são o que o
  `header_footer_f1` e o `dynamic_noise` esperam que suma.
- Título em duas linhas ("CHAPTER 1." + nome) é **um** título. Nível 1 para
  o título do capítulo/artigo, 2 para as seções.
- Parágrafo que atravessa a página é **um** bloco, com `origin` nas duas
  páginas. Nota de rodapé vai no fim da sua página (depois do último bloco
  que começa nela).
- Hífen de fim de linha: a palavra como deve ser lida ("non-thinking",
  "high-pitched", "land-use", "impact-generated", "IDEFIX", "Martian").

## Bordas da cobertura (cuidado ao mexer na junção entre páginas)
Um bloco que continua numa página fora da cobertura só tem a parte coberta.
Se uma tarefa mudar a junção de páginas nessas bordas, o bloco muda de texto
e as métricas por bloco mudam junto: confira aqui antes de chamar de piora.
- Rebus: nenhuma (as quatro faixas começam e terminam com parágrafo inteiro;
  por isso a p53 entrou no lugar da p45 do plano, e a REV-T07 cobriu p10–12,
  a seção "Introduction to the Series" inteira, com a lista de 9 itens).
- `n3-pt-scielo-wittgenstein`: p3 → p4 (parágrafo "Essa pequena anedota…";
  hoje o extrator **não** junta).
- `n3-en-scielo-climatejustice`: p3 → p4 (parágrafo "This warning aligns…"
  continua com a citação "A.2…"; hoje **não** junta).
- `n2-en-arxiv-phobos`: p1 → p2 (parágrafo "Here, we provide two
  independent…"; hoje o extrator junta com o rodapé "Article number, page 1"
  no meio).
