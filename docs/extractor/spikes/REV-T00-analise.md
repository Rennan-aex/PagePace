# REV-T00 · Análise profunda do extrator (2026-12-13)

> Relatório da 1ª etapa da trilha REV (ADR-119). Nenhum código mudou. O plano que sai daqui está em `phases/REV-extractor-review.md`; o resumo da escolha, na ADR-120.
> Texto de livro com copyright não aparece aqui: os exemplos citados são de PDFs CC BY (Rebus, SciELO). Os livros privados são descritos sem citar o texto.

## 1. Como foi feito
- `pnpm verify`, `pnpm eval` e `pnpm bench` na `main` de 2026-12-13 (`ab4595f`): tudo verde.
- `pnpm pagepace extract` nos 17 PDFs digitais do corpus (4 públicos + 13 privados). Os 2 escaneados (`n5-*`) ficaram de fora: precisam de OCR, que é o M4.
- **Livros do PO no Redmi:** os 3 PDFs da biblioteca do app são, byte a byte, `n1-en-rebus-philosophy-mind` e os 2 artigos SciELO do corpus (mesmo sha-256). O banco do app mostra o que o PO já teve de fazer à mão: pulou as páginas 1–6 do Rebus e 1–2 de um artigo SciELO (créditos, sumário, licença) e fez 5 correções no Rebus (juntar um parágrafo partido, separar um parágrafo colado, trocar o tipo de um bloco). Nada foi fechado nem reinstalado no aparelho: só leitura das cópias.
- Um script descartável imitou o Dinâmico (`passages.ts`: tudo que não é nota, referência, legenda, figura, tabela, equação, código ou nota de margem é lido) e marcou cada bloco lido com suspeitas (paratexto, linha de sumário, número solto, começa em minúscula, termina sem pontuação, título longo).

## 2. Achado principal: as métricas não olham livros reais
O `pnpm eval` mede **12 documentos, todos sintéticos** (`syn-*`), e todos dão 1,0000. Os 17 PDFs reais aparecem como `no golden`. Ou seja: nenhuma métrica viu os erros abaixo, e a regra de ouro não protege os livros de verdade. **Primeiro passo da trilha: gabarito de páginas reais** (só PDFs CC BY no git).

## 3. Baseline atual
- `pnpm eval`: 12 sintéticos com 1,0000 em todas as métricas, exceto `style_f1` 0,9950 em `syn-n3-en-quotes`; `sentence_f1` 1,0000 nos 4 documentos de frases.
- `pnpm bench` (Node, 1 rodada, ms/página · pico MB): N1 livros 11–31 ms/pág · 467–604 MB; N2 artigos 163–340 ms/pág (poucas páginas, custo fixo) · 455–555 MB; N3 17–90 ms/pág · 458–547 MB; N4 24–90 ms/pág · 461–616 MB. Sintéticos ~250 ms/pág (custo fixo de ~0,5 s). N5 pulado (escaneado).

## 4. O que sai errado no Dinâmico (por ordem de impacto na leitura)
| # | Problema | Onde (exemplo) | Módulo |
|---|---|---|---|
| A | **Cabeçalho/rodapé e número de página lidos como texto.** O rodapé das páginas ímpares do Rebus ("PHILOSOPHY OF MIND 5") sobra em **29 páginas**; romanos do pré-texto ("PHILOSOPHY OF MIND VII"); fólio solto ("1", "2", "viii") em `n1-en-sofia` e `n3-en-filosofia` (122 blocos só de número); cabeçalho do livro em `n1-en-lostworld`. | Rebus, Sofia en, Lost World, filosofia en | `repeated.ts` |
| B | **Parágrafo partido na virada da página** — consequência de A: o rodapé que sobra fica entre as duas metades e a junção (`pagejoin.ts`) não acontece. No Rebus, 48 blocos começam em minúscula. | Rebus (p21→22 e dezenas) | `repeated.ts`, `pagejoin.ts` |
| C | **Paratexto no Dinâmico:** créditos e copyright, licença CC, ISBN, ficha catalográfica, sumário impresso (cada linha vira item de lista com o número da página), elogios de contracapa, "outros livros do autor". | Rebus p3–6, SciELO p1–2, `n4-pt` p4 (ficha e ISBN), Curinga/Sofia en p1–2 | nenhum (não existe) |
| D | **Listas:** (1) o travessão de diálogo vira item de lista — 588 itens em um romance em pt, com várias falas coladas num bloco; (2) a linha de continuação de um item com recuo pendente vira `blockquote`; (3) vários marcadores "•" colados num bloco. | Curinga pt; Rebus p7–8, p10–11 | `lists.ts`, `quotes.ts` |
| E | **Referências partidas por linha:** a 2ª linha de cada entrada (recuo pendente) vira `list_item` ou `paragraph` e é lida; só a 1ª fica `reference`. "FURTHER READING" não é reconhecido como seção de referências. | Rebus p27, p36, p43 | `references.ts` |
| F | **Títulos:** (1) título em várias linhas vira vários títulos; (2) em camada de OCR, corpo de texto vira título h6 (559 títulos e 228 "longos" no Lost World); (3) o mesmo tipo de seção ora é título, ora parágrafo ("INTRODUCTION" do cap. 4 do Rebus). | SciELO Livros p1–2, Lost World, Rebus p45 | `headings.ts`, `toc.ts` |
| G | **Fonte quebrada com troca de letra:** o aviso `broken-font-mapping` aparece, mas o texto segue errado ("fi"/"fl" saem como "à" em ~540 blocos de `n1-pt-sofia`). O leitor recebe palavras trocadas. | Sofia pt, `n4-pt` | `brokenfont.ts` (ADR-084) |
| H | **Quebras falsas no meio da página** em livro com camada de OCR (parágrafo que começa em minúscula sem virada de página); nº de página colado no fim do parágrafo ("… a 33"). | Curinga pt | `paragraphs.ts`, `repeated.ts` |
| I | **Citação longa partida** em parágrafo + epígrafe na virada de página; byline do autor do capítulo lida como parágrafo solto. | Rebus p25–26 | `quotes.ts`, `pagejoin.ts` |
| J | **Matemática e figuras:** linhas de equação e rótulos de eixo entram como texto ou `blockquote` (2.080 equações e 962 citações em `n4-pt`). Já registrado no BACKLOG (limites da E10). | astrofísica n2/n4 | `equations.ts`, `figures.ts`, `tables.ts` |
| K | Caracteres perdidos: "Über" sai com U+FFFD numa referência do Rebus. | Rebus p27 | `unicode.ts`/ingestão |

O que está bom: ordem de leitura em colunas (Phobos, SciELO), notas de rodapé e ligação das chamadas, hifenização, acentos do LaTeX, idioma, tempo por página.

## 5. Inventário dos módulos (`packages/extractor/src`, 11.566 linhas)
Testes = casos de unidade no `*.test.ts` + testes de PDF em `test/`. Métrica = a do `pnpm eval` que cobre (todas só em sintéticos).
| Grupo | Arquivos | Testes | Métrica | ADRs |
|---|---|---|---|---|
| Ingestão | `ingest/pdfjs.ts` (672), `text-layer.ts`, `tag-hints.ts`, `non-text.ts`, `sha256.ts`, `memory.ts` | 0 de unidade em `pdfjs`, `text-layer`, `memory`; 18 + 9 em `test/` | — | 015, 018, 019, 025, 057, 086–090 |
| Linhas e espaços | `lines.ts`, `spaces.ts`, `accents.ts`, `unicode.ts` | 9 · 18 · 18+3 · 14 | `text_cer` | 040 |
| Parágrafos e páginas | `paragraphs.ts`, `pagejoin.ts`, `hyphen.ts`, `stats.ts` | 24 · 17 · 27 · 14 | `para_boundary_f1`, `hyphen_join_acc` | 041, 047, 052 |
| Limpeza | `repeated.ts`, `brokenfont.ts` | 23 · 23 | `header_footer_f1` | 079, 082–084 |
| Títulos, estilos, sumário | `headings.ts`, `fontstyle.ts`, `runs.ts`, `toc.ts`, `metadata.ts`, `greek.ts` | 31 · 10 · 22 · 18+3 · 24+3 · 15+2 | `heading_f1`, `heading_level_acc`, `style_f1` | 049, 055, 056, 058, 066 |
| Notas, citações, listas, referências | `footnotes.ts`, `notelinks.ts`, `endnotes.ts`, `quotes.ts`, `lists.ts`, `references.ts`, `marginrefs.ts`, `captions.ts` | 22 · 15 · 12 · 22 · 15 · 11 · 14 · 9 | `footnote_link_acc`, `block_kind_f1` | 060, 061, 065 |
| Colunas e ordem | `columns.ts`, `sidebars.ts` | 19+2 · 15+1 | `reading_order` | 070, 081 |
| Não textual | `figures.ts`, `tables.ts`, `equations.ts`, `claims.ts` | 11+5 · 10+3 · 16+2 · **0** | `block_kind_f1` | 100–102 |
| Confiança e overlay | `confidence.ts`, `bbox.ts`, `render.ts`, `explain.ts` | 10 · 10 · 10 · 0+5 | `confidence_calibration` | 042, 071–077 |
| Saída e desempenho | `book.ts` (1.023), `pipeline.ts`, `cache.ts`, `index.ts` | 37 · 6 · 5+3 · 1 | bench | 088 |
| OCR | `ingest/ocr*.ts` (4 arquivos) | 17 · 6 · 9 · 4+10 | — | 018, 093–098 |
Saúde do código: nenhum `Date.now`, aleatoriedade, API de Node ou TODO no núcleo; 121 limiares numéricos exportados. `book.ts` concentra a precedência entre tipos (nota > título > citação…) num único `if` encadeado.

## 6. Proposta de etapas (detalhe no arquivo da fase)
1. **Medir:** gabarito de páginas reais (Rebus + 2 SciELO, CC BY) e métricas de paratexto e de "ruído no Dinâmico".
2. **Contrato:** como um bloco diz "fora do Dinâmico" (esquema) e a correção do usuário que tira/devolve.
3. **Cabeçalhos, rodapés e fólios** (A, B, H) — o maior ganho de leitura.
4. **Créditos, copyright, ISBN, licença e ficha** (C).
5. **Sumário impresso, índice remissivo e listas de figuras** (C).
6. **App:** o Dinâmico pula o paratexto e "Corrigir texto" ganha "Tirar do Dinâmico" / "Ler no Dinâmico".
7. **Listas e diálogo** (D). 8. **Referências** (E). 9. **Títulos** (F). 10. **Fonte trocada** (G, spike antes). 11. **Citações e quebras** (I, H). 12. **Testes da ingestão e do `claims.ts`**. 13. **Fechamento** (baseline, ADR, checklist no Redmi).
Matemática e figuras (J) ficam no BACKLOG: atingem só os livros de física, e os limites já estão registrados.
