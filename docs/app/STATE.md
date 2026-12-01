# STATE: app

- **Fase atual:** planejamento. Tarefa **M0-T00 — planejar o marco M0 (spikes e arquitetura do app)** concluída e mesclada na `main` pelo **PR #29** (squash `fdc24d1`, 2026-12-01).
- **Próximo passo:** **S-A1 (toolchain e casca)** seguindo `docs/app/phases/M0-spikes.md` e o método de `docs/app/spikes/PROTOCOLO.md` — depois que o PO conectar o Redmi e confirmar os critérios do S-A2.
- **Regra:** nenhuma IA deve implementar o app antes de o M0 estar planejado em fases e tarefas (`ROADMAP.md`) — planejamento **concluído** (PR #29).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M0-T00 (2026-12-01, PR #29 squash `fdc24d1`):** ADR **A-033** (linguagens do app) em `DECISIONS.md` + seção "Linguagens e fronteiras" em `ARCHITECTURE.md`; a lista de spikes do M0 naquele arquivo foi atualizada para a nova numeração (S-A1..S-A8 → M0-D1/D2/ARQ).
- `docs/app/spikes/PROTOCOLO.md`: método no Redmi (versão do WebView, `adb dumpsys meminfo`, 3 rodadas, mediana e p95, aparelho em repouso e carregando, números do PC não valem) + formato do relatório (≤ 120 linhas, sem tabelas largas) + regras de corpus/licença/`packages/`.
- `docs/app/phases/M0-spikes.md`: 11 tarefas atômicas (S-A1..S-A8, M0-D1, M0-D2, M0-ARQ), cada uma com dependência, quem faz, aceite e onde fica o código (`apps/spikes/s-aN-*/`).
- `docs/GUIA-DO-PO.md` ganhou **"Preparar o Android"**: conferido em 2026-12-01 — Java/SDK/adb/Node OK, **só falta o celular com depuração USB** (`adb devices` vazio); Android Studio é opcional.
- READMEs: frase do topo corrigida para A-017 (leitura padrão = PDF original; dinâmica = `Book`); links dos dois READMEs conferidos — todos existem.
- `OPEN-QUESTIONS.md`: itens 1 e 3 renumerados para M0-D1/M0-D2; novos 11 (critérios do S-A2, aguardam o PO) e 12 (biblioteca de UI por medição).
- `pnpm verify` verde (1406 testes) antes do PR. Nada criado em `apps/` nem `packages/`; `_import-ux/` não existe (ignorada).

## Bloqueios / ações do humano (PO)
- Conectar o Redmi com depuração USB **antes do S-A1** (passo a passo: `docs/GUIA-DO-PO.md` § Preparar o Android).
- Confirmar os critérios propostos do **S-A2** (`OPEN-QUESTIONS.md` item 11) e escolher o PDF privado de imagens (BACKLOG 2026-12-01).
