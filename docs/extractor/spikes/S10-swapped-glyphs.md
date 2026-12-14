# S10 · Fonte com letra trocada: dá para consertar? (REV-T10, achado G)

**Data:** 2026-12-14 · **Status:** concluído · **Script:** `packages/extractor/spikes/s10-swapped-glyphs-probe.ts` (só contagens; `SHOW=<id>` lista palavras localmente, nunca copiar texto de livro aqui) · **Decisão:** ADR-129.

## Pergunta
O `n1-pt-sofia` (Calibre) troca "fi" por "à" e "fl" por "á" (ADR-084). Dá para desfazer pelo formato da palavra sem estragar "à"/"á" verdadeiros?

## Medição (pipeline `buildBook`, palavras por formato)
| documento | "à" fora da crase | "á" antes de vogal | assinatura ADR-084 |
|---|---:|---:|---|
| n1-pt-sofia | 1.302 | 112 (1 real: "náusea") | sim |
| n1-pt-curinga | 3 ("atràs", digitação) | 4 | não |
| n3-pt-filosofia2 | 12 (italiano: "università") | 1 ("Cláudia") | não |
| n3-pt-filosofia | 0 | 1 | não |
| outros 13 | 0 | 0 | não (n4-pt avisa pela outra assinatura, FFFD/PUA) |

- No Sofia, todo "à" fora de `à/às/àquele(s)/àquela(s)/àquilo` é "fi" ("àquei" = "fiquei", "àquem" = "fiquem"); o "à" sozinho (437) é crase de verdade.
- Todo "á" antes de vogal é "fl" (floresta, reflexão, influência, conflito, flagrar, fluir), menos "náusea". "fl" antes de consoante não existe em pt/en.
- Os "à"/"á" fora do Sofia são italiano, nome próprio ou digitação: só a trava por documento os protege.

## Resposta
Sim, com trava: consertar só no livro em que alguma página tem 3+ "à" interno. Exceções do "á": `áud/áur/áus` (áudio, áureo, náusea, Cláudia, cáustico) e `náut`.

## Resultado depois da heurística
Sofia pt: 0 "à" fora da crase e 1 "á" antes de vogal ("náusea", correto). Os outros 16 PDFs dão as mesmas contagens de antes (nenhuma palavra mudou). `pnpm eval --ci` exit 0.
