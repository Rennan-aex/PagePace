# STATE: extrator

> Arquivo de passagem de bastão. **Leia primeiro, atualize em checkpoints.** Orçamento: ≤ 8 KB / ≤ 90 linhas (`pnpm check:docs`). Excedente vai para `docs/extractor/archive/`.

## Situação
- **Fase atual:** **REV (revisão do extrator)** — T00, T01 e T02 done; SEG e E0–E10 fechadas.
- **Próxima tarefa:** **REV-T03** (cabeçalhos, rodapés e fólios que sobram). REV-T02 feita (ADR-122, esquema 1.4.0).
- **Ação pendente do PO:** nenhuma.
- **Status:** **PUB-05 (triagem dos PRs do Dependabot) — CONCLUÍDA em 2026-11-13** (branch `chore/align-types-node-24`): dos 7 PRs abertos, #6 (biome/canvas/zod), #2 (upload-artifact 7.0.2), #4 (checkout 7.0.1) e #7 (TypeScript 7.0.2) mesclados; #13 fechado como superado pelo #6; #14 (vitest 4) e #8 (`@types/node` 26) fechados com `@dependabot ignore this major version`; `@types/node` alinhado a `^24` e regra de ignore de major no `dependabot.yml`; os 3 PRs de Actions que o Dependabot abriu depois (#17 cache/save, #18 setup-node, #19 pnpm/action-setup) também mesclados, com o `cache/restore` alinhado a v6 no #20; ADR-111/112; fila do Dependabot vazia e `main` verde. Antes: **PUB-04 (READMEs)**, **PUB-03 (PR #11)** e **PUB-02 (PR #9)**.
- **Última atualização:** 2026-12-13 (REV-T02, `Block.role` no esquema 1.4.0).

## Tarefa atual
**REV-T02 — contrato "fora do Dinâmico" no esquema** (branch `rev-t02-dynamic-role`): feita; PR aberto. ADR-122. Depois do merge: tag `schema-v1.4.0`.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **REV-T02 (2026-12-13):** esquema **1.4.0** (MINOR). Campo opcional `Block.role` (`BLOCK_ROLES`: `credits`, `toc`, `index`, `figure_list`, `promo`, `paratext`) e op `set_role` (`role` ou `null` para devolver ao Dinâmico).
- Todo `role` = fora do Dinâmico (`isOutOfDynamic`); o texto nunca some. `merge` fica com o `role` do 1º bloco; `split` copia nas duas metades.
- `isReadInDynamic` do eval já respeita o `role`; o app (`passages.ts`) só passa a pular na REV-T06; o extrator passa a marcar na T04/T05.
- 1.0–1.3 seguem válidos (ADR-117), sem migração. Baseline intacto (ninguém marca ainda).
- **Próximo passo:** REV-T03 (branch `rev-t03-running-heads`), skill `add-heuristic`. Antes: criar a tag `schema-v1.4.0` na `main` se ainda não existir.

## Bloqueios / ações do humano (PO) (só abertos; passo a passo na mensagem do report-to-po)
- Nenhum.

## Progresso por marco
| Marco | Status |
|---|---|
| E0 | done (2026-10-05, PR #11) |
| E1 | done (2026-10-07, PR #22) |
| E2 | done (2026-10-08, PR #28; checklist manual concluído 2026-10-11) |
| E3 | done (2026-10-11, PRs #29–#34; checklist manual concluído 2026-10-11) |
| E4 | done (T01 PR #38, T02 PR #40, T03 PR #42, T04 PR #43, T05 PR #44) |
| E5 | done (T01 PR #45; T02 PR #46; T03 PR #48; T04 PR #50; T05 PR #51; T06 PR #52; T07 PR #53; T08 PR #54 — fase fechada 2026-10-18) |
| E6 | done (T01 PR #56, T02 PR #57, T03, T04 — fase fechada 2026-10-19, ADR-070) |
| E7 | done (T01–T05 done 2026-10-20/21, ADR-071/072/073/074/075/076/077 — fase fechada 2026-10-21) |
| E8 | **done** (T01–T04 — fase fechada 2026-10-29; ADR-088/089/090/091/092; medições Android 3/3) |
| E9 | **done** (T01–T04 done 2026-10-30/11-02, ADR-093–098 — fase fechada 2026-11-02; E9 = OCR da ADR-018) |
| E10 | **done** (T01a/T01b/T02/T03/T04 — fase fechada 2026-11-11; ADR-100/101/102; recorte = ADR-016 + ADR-075) |
| SEG | **done** (T01–T05 done 2026-11-11/12; ADR-104–109) |

## Métricas atuais (baseline: `packages/eval/baseline.json`, format v1, tolerance 0,002)
- `pnpm eval`: 31 documentos (16 públicos + 15 privados); 16 com gabarito (12 sintéticos `syn-*` + 4 reais `hand-annotated`, REV-T01) + **4 documentos de frases** em `corpus/sentences/`.
- `text_cer` 0,0000 nos 12 · `para_boundary_f1` **1,0000 nos 12** · `reading_order` **1,0000 nos 12** (E6-T02 leu as colunas na ordem; era 0,1429) · `header_footer_f1` 1,0000 nos 12 · `hyphen_join_acc` 1,0000 nos 12 (ADR-047) · `style_f1` 1,0000 nos 12 (E4-T01/T05) · `heading_f1` **1,0000 nos 12** · `heading_level_acc` **1,0000 nos 12** (E6-T04 corrigiu o spec do sintético de colunas, ADR-070) · `footnote_link_acc` 1,0000 nos 12 (E5-T02/E5-T03, ADR-060/061) · `block_kind_f1` **1,0000 nos 12** (E6-T04: medida por banda; era 0,5556 em `syn-n2-en-columns`) · `confidence_calibration` **1,0000 nos 12** (E7-T01, ADR-071; sem bloco errado nos sintéticos) · `sentence_f1` **1,0000 nos 4** documentos anotados (SEG-T05, ADR-108; meta 0,97; 22/13 pt, 24/12 en).
- Reais (REV-T01): `text_cer` Rebus 0,0416 · Phobos 0,0278 · SciELO en 0,1093 · SciELO pt 0,0916; `dynamic_noise` 0,2460 · 0,3125 · 0,2273 · 0,2500; `paratext_recall` 0 nos 4; `paratext_false_positive` 0. Sintéticos: as 3 novas = 1 / 0 / 0.
- Gate: `pnpm eval --ci` falha (exit 1) se piorar mais que 0,002 por documento; `--update-baseline` regrava; `--diff` compara.

## Log de sessões (mais recente em cima; só as 2 últimas; anteriores: archive/)
- 2026-12-13 · **REV-T02 (contrato "fora do Dinâmico")** · esquema 1.4.0 com `Block.role` e op `set_role`; eval lê o `role`; testes de leitura 1.0–1.3 e de `set_role` no `applyOverlay`; baseline sem mudança; ADR-122.
- 2026-12-13 · **REV-T01 (gabarito de páginas reais)** · 4 gabaritos à mão de PDFs CC BY (21 páginas); 3 métricas do Dinâmico; `text_cer` por faixa com distância em banda; baseline com 92 entradas novas e nenhuma mudada; ADR-121.
- Sessões anteriores: 2026-12-13 REV-T00 em `archive/STATE-log-2026-12-13-revt00.md`; 2026-11-30 guarda de e-mail em `archive/STATE-log-2026-11-30-email-guard.md`; PUB-05 em `archive/STATE-log-2026-11-13-pub05.md`; PUB-04 em `archive/STATE-log-2026-11-13-pub04.md`; PUB-03 em `archive/STATE-log-2026-11-13-pub03.md`; PUB-02 em `archive/STATE-log-2026-11-13-pub02.md`; 2026-11-12 SEG-T05 (`archive/STATE-log-2026-11-12-segt05.md`), 2026-11-11 SEG-T04 (PR #110, ADR-107), `archive/STATE-log-2026-11-11-segt03.md`, `archive/STATE-log-2026-11-11-segt02.md`, `archive/STATE-log-2026-11-11-corpus-vendored.md`, `archive/STATE-log-2026-11-11-e10t04.md`, `archive/STATE-full-2026-10-10.md`, `archive/STATE-log-2026-10-12.md`, `archive/STATE-log-2026-10-14.md`, `archive/STATE-log-2026-10-17.md`, `archive/STATE-log-2026-10-19.md`, `archive/STATE-log-2026-10-20.md`, `archive/STATE-handoff-2026-10-22.md`, `archive/STATE-log-2026-10-27-e8t03.md`, `archive/STATE-log-2026-10-28-e8t02.md`, `archive/STATE-log-2026-10-28-e8t03-fatia3.md`, `archive/STATE-log-2026-11-02-e9t04.md`.

Histórico completo: docs/extractor/archive/
