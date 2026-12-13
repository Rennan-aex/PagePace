# STATE: extrator

> Arquivo de passagem de bastão. **Leia primeiro, atualize em checkpoints.** Orçamento: ≤ 8 KB / ≤ 90 linhas (`pnpm check:docs`). Excedente vai para `docs/extractor/archive/`.

## Situação
- **Fase atual:** **SEG concluída (2026-11-12)** — T01–T05 done; E10/E9/E8/E7/E6/E5/E4/E3/E2/E1/E0 fechadas. Nenhuma tarefa aberta no extrator.
- **Próxima tarefa:** **REV-T01** (gabarito de páginas reais e métricas do Dinâmico), assim que o PO aprovar o plano da REV (pergunta 3 do OPEN-QUESTIONS, ADR-120).
- **Ação pendente do PO:** aprovar o plano da trilha REV (pergunta 3).
- **Status:** **PUB-05 (triagem dos PRs do Dependabot) — CONCLUÍDA em 2026-11-13** (branch `chore/align-types-node-24`): dos 7 PRs abertos, #6 (biome/canvas/zod), #2 (upload-artifact 7.0.2), #4 (checkout 7.0.1) e #7 (TypeScript 7.0.2) mesclados; #13 fechado como superado pelo #6; #14 (vitest 4) e #8 (`@types/node` 26) fechados com `@dependabot ignore this major version`; `@types/node` alinhado a `^24` e regra de ignore de major no `dependabot.yml`; os 3 PRs de Actions que o Dependabot abriu depois (#17 cache/save, #18 setup-node, #19 pnpm/action-setup) também mesclados, com o `cache/restore` alinhado a v6 no #20; ADR-111/112; fila do Dependabot vazia e `main` verde. Antes: **PUB-04 (READMEs)**, **PUB-03 (PR #11)** e **PUB-02 (PR #9)**.
- **Última atualização:** 2026-12-13 (REV-T00, análise e plano).

## Tarefa atual
**REV-T00 — análise e plano da trilha REV** (branch `rev-t00-extractor-analysis`): feita; espera a aprovação do PO. Relatório em `spikes/REV-T00-analise.md`, plano (REV-T01 a T13) em `phases/REV-extractor-review.md`, ADR-120 `provisional`.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **REV-T00 (2026-12-13):** nenhum código mudou. `pnpm verify`, `pnpm eval` e `pnpm bench` verdes; os 17 PDFs digitais do corpus extraídos e lidos como o Dinâmico lê. Os 3 livros do PO no Redmi são o Rebus e os 2 SciELO do corpus (mesmo sha-256).
- **Achado principal:** o `pnpm eval` só mede os 12 sintéticos; nenhum PDF real tem gabarito. Por isso a REV-T01 cria gabarito de páginas reais (só CC BY) antes de qualquer correção.
- **Maiores erros no Dinâmico:** rodapé de página ímpar e fólio sobram (29 páginas no Rebus) e impedem a junção entre páginas; paratexto (créditos, licença, sumário) é lido; travessão de diálogo vira lista; 2ª linha de referência é lida; fonte trocada no Sofia pt.
- **Próximo passo:** o PO responde a pergunta 3; então `ADR-120` vira `accepted` e começa a REV-T01 (branch `rev-t01-real-golden`).

## Bloqueios / ações do humano (PO) (só abertos; passo a passo na mensagem do report-to-po)
- Aprovar o plano da trilha REV e dizer o que mais sai do Dinâmico (pergunta 3 do OPEN-QUESTIONS).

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
- `pnpm eval`: 31 documentos (16 públicos + 15 privados); 12 com gabarito (sintéticos `syn-*`) + **4 documentos de frases** em `corpus/sentences/`.
- `text_cer` 0,0000 nos 12 · `para_boundary_f1` **1,0000 nos 12** · `reading_order` **1,0000 nos 12** (E6-T02 leu as colunas na ordem; era 0,1429) · `header_footer_f1` 1,0000 nos 12 · `hyphen_join_acc` 1,0000 nos 12 (ADR-047) · `style_f1` 1,0000 nos 12 (E4-T01/T05) · `heading_f1` **1,0000 nos 12** · `heading_level_acc` **1,0000 nos 12** (E6-T04 corrigiu o spec do sintético de colunas, ADR-070) · `footnote_link_acc` 1,0000 nos 12 (E5-T02/E5-T03, ADR-060/061) · `block_kind_f1` **1,0000 nos 12** (E6-T04: medida por banda; era 0,5556 em `syn-n2-en-columns`) · `confidence_calibration` **1,0000 nos 12** (E7-T01, ADR-071; sem bloco errado nos sintéticos) · `sentence_f1` **1,0000 nos 4** documentos anotados (SEG-T05, ADR-108; meta 0,97; 22/13 pt, 24/12 en).
- Gate: `pnpm eval --ci` falha (exit 1) se piorar mais que 0,002 por documento; `--update-baseline` regrava; `--diff` compara.

## Log de sessões (mais recente em cima; só as 2 últimas; anteriores: archive/)
- 2026-12-13 · **REV-T00 (análise e plano da trilha REV)** · nenhum código mudou; o eval só mede sintéticos; 17 PDFs reais lidos como o Dinâmico; achados A–K e 13 tarefas no arquivo da fase; ADR-120 provisional até o PO aprovar.
- 2026-11-30 · **Guarda de e-mail (ADR-114) — CONCLUÍDA (PR #24)** · os 2 commits do topo do `main` foram reescritos para tirar o `Co-authored-by` de uma conta de terceiros (force-push do PO com a ruleset `protect-main` religada; backup local `backup-before-lamziqi-rewrite`); a skill `start-session` agora confere o id do e-mail do git no início de toda sessão; gráfico de contribuidores em recálculo.
- Sessões anteriores: PUB-05 em `archive/STATE-log-2026-11-13-pub05.md`; PUB-04 em `archive/STATE-log-2026-11-13-pub04.md`; PUB-03 em `archive/STATE-log-2026-11-13-pub03.md`; PUB-02 em `archive/STATE-log-2026-11-13-pub02.md`; 2026-11-12 SEG-T05 (`archive/STATE-log-2026-11-12-segt05.md`), 2026-11-11 SEG-T04 (PR #110, ADR-107), `archive/STATE-log-2026-11-11-segt03.md`, `archive/STATE-log-2026-11-11-segt02.md`, `archive/STATE-log-2026-11-11-corpus-vendored.md`, `archive/STATE-log-2026-11-11-e10t04.md`, `archive/STATE-full-2026-10-10.md`, `archive/STATE-log-2026-10-12.md`, `archive/STATE-log-2026-10-14.md`, `archive/STATE-log-2026-10-17.md`, `archive/STATE-log-2026-10-19.md`, `archive/STATE-log-2026-10-20.md`, `archive/STATE-handoff-2026-10-22.md`, `archive/STATE-log-2026-10-27-e8t03.md`, `archive/STATE-log-2026-10-28-e8t02.md`, `archive/STATE-log-2026-10-28-e8t03-fatia3.md`, `archive/STATE-log-2026-11-02-e9t04.md`.

Histórico completo: docs/extractor/archive/
