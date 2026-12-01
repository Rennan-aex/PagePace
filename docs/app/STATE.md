# STATE: app

- **Fase atual:** planejamento. Tarefa **DOCS-UX-02 — portão de design e regras de interface** concluída e mesclada na `main` pelo **PR #26** (squash `72e281a`, 2026-12-01).
- **Próximo passo (tarefa seguinte do pacote):** nenhuma restante do pacote de UX; decidir com o PO o que vem agora (o `ROADMAP.md` pede o planejamento de M0).
- **Regra:** nenhuma IA deve implementar o app antes de o M0 estar planejado em fases e tarefas (`ROADMAP.md`).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **DOCS-UX-02 (2026-12-01, PR #26):** `scripts/check-design.mjs` ligado ao `verify` e ao CI como passo "Design gate"; `pnpm check:design` verde com **4 temas × 12 pares**.
- Correção aprovada pelo PO: o seletor do tema é normalizado antes de comparar — sem isso o tema "Tarde" escapava (o Biome parte `:root, .t-tarde` em 2 linhas) e o portão reprovaria o próprio `tokens.css`.
- O arquivo entrou formatado pelo Biome (só aspas/quebras de linha, lógica intacta) e a pasta `_import-ux/` foi apagada (aprovação do PO; o `lint` parava de reprovar por causa da cópia velha).
- `scripts/check-docs-budget.mjs`: limites novos `docs/app/DESIGN.md` 8 KB, cada `docs/app/ux/TELAS-*.md` 10 KB, `docs/app/ux/TEXTOS.md` 24 KB (provados reprovar e voltar a passar).
- `AGENTS.md` ganhou a seção **Interface** (9,9 KB de 10 KB) e a linha da skill `ui-task`; skill nova em `.opencode/skills/ui-task/SKILL.md` com o modelo do relatório final de UI.
- ADR-115 em `docs/extractor/DECISIONS.md`; `pnpm decisions:index` e `pnpm check:docs` ok.
- `pnpm verify` verde em 2026-12-01 (1406 testes). Ainda não existe `apps/reader/src`: a varredura de cor solta começa quando a pasta nascer.

## Bloqueios / ações do humano (PO)
- Nenhum desta tarefa.
