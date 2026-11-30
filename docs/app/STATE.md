# STATE: app

- **Fase atual:** planejamento. Tarefa **DOCS-UX-01 — pacote de UX** concluída e mesclada na `main` pelo **PR #22** (squash `2887f48`, 2026-11-30).
- **Próximo passo (tarefa seguinte do pacote):** ligar `scripts/check-design.mjs` (hoje em `_import-ux/`, fora do git) ao `pnpm verify` e ao `pnpm check:design`.
- **Regra:** nenhuma IA deve implementar o app antes de o M0 estar planejado em fases e tarefas (`ROADMAP.md`).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **DOCS-UX-01 feita (2026-11-30):** `docs/app/DESIGN.md` e `docs/app/ux/*` versionados; A-017 a A-032 anexadas em `DECISIONS.md` (A-003/A-012/A-007/A-016 marcadas como revogadas/atualizadas); `ux/ADRS-UX.md` virou só o ponteiro do anexo.
- ADR-113 no extrator: ADR-003 revogada em parte — leitura padrão = PDF; `Book` segue servindo dinâmico, Dinâmico por trecho e Notas.
- Docs de planejamento alinhados a A-017..A-032: `PROJECT.md`, `READING-MODES.md`, `ARCHITECTURE.md`, `ROADMAP.md` (M3 leitor PDF + seleção + anotações, M4 OCR, M5 PC, M6 voz e extras; M0 com spikes no Redmi), `VIEW-ORIGINAL.md`, `OPEN-QUESTIONS.md`.
- `pnpm verify` **verde** em 2026-11-30 (1406 testes, `check:docs` ok).
- **Cuidado local:** `_import-ux/` está no `.git/info/exclude`, mas o Biome ainda linta a pasta e reprova o `lint`. Para rodar `pnpm verify` com ela na raiz: mova `_import-ux` para fora do repositório, rode, e mova de volta.
- `docs/app/ux/tokens.css` passou pelo formatter do repo (biome): só caixa/indentação/aspas mudaram, nenhum valor de cor ou espaçamento.

## Bloqueios / ações do humano (PO)
- Nenhum desta tarefa.
