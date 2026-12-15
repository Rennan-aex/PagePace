# STATE: extrator

> Arquivo de passagem de bastão. **Leia primeiro, atualize em checkpoints.** Orçamento: ≤ 8 KB / ≤ 90 linhas (`pnpm check:docs`). Excedente vai para `docs/extractor/archive/`.

## Situação
- **Fase atual:** **REV (revisão do extrator)** — T00 a T12 done; SEG e E0–E10 fechadas.
- **Próxima tarefa:** **REV-T13** (fechamento). REV-T12 feita; rodada extra REV-X01 (depuração pedida pelo PO) feita.
- **Ação pendente do PO:** nenhuma.
- **Status:** **PUB-05 (triagem dos PRs do Dependabot) — CONCLUÍDA em 2026-11-13** (branch `chore/align-types-node-24`): dos 7 PRs abertos, #6 (biome/canvas/zod), #2 (upload-artifact 7.0.2), #4 (checkout 7.0.1) e #7 (TypeScript 7.0.2) mesclados; #13 fechado como superado pelo #6; #14 (vitest 4) e #8 (`@types/node` 26) fechados com `@dependabot ignore this major version`; `@types/node` alinhado a `^24` e regra de ignore de major no `dependabot.yml`; os 3 PRs de Actions que o Dependabot abriu depois (#17 cache/save, #18 setup-node, #19 pnpm/action-setup) também mesclados, com o `cache/restore` alinhado a v6 no #20; ADR-111/112; fila do Dependabot vazia e `main` verde. Antes: **PUB-04 (READMEs)**, **PUB-03 (PR #11)** e **PUB-02 (PR #9)**.
- **Última atualização:** 2026-12-15 (REV-X01, rodada extra de depuração).

## Tarefa atual
**REV-X01 — rodada extra de depuração** (branch `rev-x01-debug-round`): feita; PR aberto. Depois: REV-T13.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **REV-X01 (2026-12-15):** parágrafo novo no recuo aprendido da própria página depois de linha que fecha frase (`paragraphs.ts`, ADR-132): falas com travessão do Sofia pt saem separadas. ϐ/ϔ dentro de palavra latina viram "f" (`brokenfont.ts`, ADR-133). `pnpm eval --diff` sem mudança.
- App da mesma rodada: Ver original, linha da nota e aviso da leitura padrão (A-095 em `docs/app`). Achados sem conserto no BACKLOG (título do nome de arquivo, número de nota colado, `explain-page`).
- Esquema 1.5.0 na mesma rodada (`style: "none"`, nota só com a linha; ADR-134); tag `schema-v1.5.0` após o merge.
- **REV-T12 (2026-12-14):** testes de unidade de pdfjs, text-layer, memory, claims e explain; precedência em `src/blockkind.ts` (ADR-131).
- **Próximo passo:** REV-T13 (fechamento), branch `rev-t13-closing`.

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
- `pnpm eval`: 32 documentos (17 públicos + 15 privados); 17 com gabarito (13 sintéticos `syn-*` + 4 reais `hand-annotated`, REV-T01) + **4 documentos de frases** em `corpus/sentences/`.
- `text_cer` 0,0000 nos 13 · `para_boundary_f1` **1,0000 nos 13** · `reading_order` **1,0000 nos 13** (E6-T02 leu as colunas na ordem; era 0,1429) · `header_footer_f1` 1,0000 nos 13 · `hyphen_join_acc` 1,0000 nos 13 (ADR-047) · `style_f1` 1,0000 nos 13 (E4-T01/T05) · `heading_f1` **1,0000 nos 13** (reais REV-T09: Rebus 0,94 · Phobos 0,75 · SciELO 1 · 1) · `heading_level_acc` **1,0000 nos 13** (E6-T04 corrigiu o spec do sintético de colunas, ADR-070) · `footnote_link_acc` 1,0000 nos 13 (E5-T02/E5-T03, ADR-060/061) · `block_kind_f1` **1,0000 nos 13** (E6-T04: medida por banda; era 0,5556 em `syn-n2-en-columns`) · `confidence_calibration` **1,0000 nos 13** (E7-T01, ADR-071; sem bloco errado nos sintéticos) · `sentence_f1` **1,0000 nos 4** documentos anotados (SEG-T05, ADR-108; meta 0,97; 22/13 pt, 24/12 en).
- Reais (REV-T03/T04/T07/T08): `text_cer` Rebus 0,0291 · Phobos 0,0237 · SciELO en 0,1092 · SciELO pt 0,0916; `header_footer_f1` 0,8276 · 0,6667 · 0,8000 · 0,8000; `para_boundary_f1` 0,8664 · 0,1600 · 0,1250 · 0,2273 (régua sem espaços, ADR-126); `block_kind_f1` Rebus 0,8888; `dynamic_noise` 0 · 0,0833 · 0,0588 · 0,0714; `paratext_recall` 1 · 1 · 0,75 · 0,75 (REV-T05); `paratext_false_positive` 0. Sintéticos: as 3 novas = 1 / 0 / 0.
- Gate: `pnpm eval --ci` falha (exit 1) se piorar mais que 0,002 por documento; `--update-baseline` regrava; `--diff` compara.

## Log de sessões (mais recente em cima; só as 2 últimas; anteriores: archive/)
- 2026-12-15 · **REV-X01 (rodada extra do PO)** · falas com travessão separadas pelo recuo da página (ADR-132); "f" grego consertado no Sofia pt (ADR-133); Ver original, linha da nota e aviso da leitura padrão no app (A-095); eval igual.
- 2026-12-14 · **REV-T12 (testes do que não tem teste)** · teste de unidade para pdfjs, text-layer, memory, claims e explain; precedência entre tipos numa tabela (`resolveBlockKind`); saída igual; ADR-131.
- Sessões anteriores: 2026-12-14 REV-T11 em `archive/STATE-log-2026-12-14-revt11.md`; 2026-12-14 REV-T10 em `archive/STATE-log-2026-12-14-revt10.md`; 2026-12-14 REV-T09 em `archive/STATE-log-2026-12-14-revt09.md`; 2026-12-14 REV-T08 em `archive/STATE-log-2026-12-14-revt08.md`; 2026-12-13 REV-T07 em `archive/STATE-log-2026-12-13-revt07.md`; 2026-12-13 REV-T06 em `archive/STATE-log-2026-12-13-revt06.md`; 2026-12-13 REV-T05 em `archive/STATE-log-2026-12-13-revt05.md`; 2026-12-13 REV-T04 em `archive/STATE-log-2026-12-13-revt04.md`; 2026-12-13 REV-T03 em `archive/STATE-log-2026-12-13-revt03.md`; 2026-12-13 REV-T02 em `archive/STATE-log-2026-12-13-revt02.md`; 2026-12-13 REV-T01 em `archive/STATE-log-2026-12-13-revt01.md`; 2026-12-13 REV-T00 em `archive/STATE-log-2026-12-13-revt00.md`; 2026-11-30 guarda de e-mail em `archive/STATE-log-2026-11-30-email-guard.md`; PUB-05 em `archive/STATE-log-2026-11-13-pub05.md`; PUB-04 em `archive/STATE-log-2026-11-13-pub04.md`; PUB-03 em `archive/STATE-log-2026-11-13-pub03.md`; PUB-02 em `archive/STATE-log-2026-11-13-pub02.md`; 2026-11-12 SEG-T05 (`archive/STATE-log-2026-11-12-segt05.md`), 2026-11-11 SEG-T04 (PR #110, ADR-107), `archive/STATE-log-2026-11-11-segt03.md`, `archive/STATE-log-2026-11-11-segt02.md`, `archive/STATE-log-2026-11-11-corpus-vendored.md`, `archive/STATE-log-2026-11-11-e10t04.md`, `archive/STATE-full-2026-10-10.md`, `archive/STATE-log-2026-10-12.md`, `archive/STATE-log-2026-10-14.md`, `archive/STATE-log-2026-10-17.md`, `archive/STATE-log-2026-10-19.md`, `archive/STATE-log-2026-10-20.md`, `archive/STATE-handoff-2026-10-22.md`, `archive/STATE-log-2026-10-27-e8t03.md`, `archive/STATE-log-2026-10-28-e8t02.md`, `archive/STATE-log-2026-10-28-e8t03-fatia3.md`, `archive/STATE-log-2026-11-02-e9t04.md`.

Histórico completo: docs/extractor/archive/
