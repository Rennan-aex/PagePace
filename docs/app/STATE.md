# STATE: app

- **Fase atual:** M0 concluído na branch da arquitetura, aguardando revisão e integração. M1–M6 planejadas. A implementação do leitor começa no M1.
- **Próxima tarefa (copiada em 2026-12-08):** M1-T01 · Casca Android e temas · `todo`.
  - **Requisitos:** A-023, A-030, A-034, A-047.
  - **Objetivo:** Instalar o app-base e abrir uma tela inicial.
  - **Entradas / dependências:** M0-ARQ, S-A1; [TELAS-notas-config.md](ux/TELAS-notas-config.md) §§5–6. Aplicar [DESIGN.md](DESIGN.md).
  - **Passos sugeridos:** Configurar workspace, Vite e Capacitor · ligar tokens e catálogo · gerar APK de depuração.
  - **Aceite (verificável):** APK instala no Redmi, abre em modo avião e alterna quatro temas. `pnpm verify` verde.
  - **Fora de escopo:** Banco e seleção de PDFs.
  - **Testes:** Validação dos tokens em `pnpm check:design` e instalação fria manual.
  - Plano: [M1-app-base.md](phases/M1-app-base.md).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M0-ARQ:** [arquitetura](ARCHITECTURE.md), A-057/A-058 e [planos M1–M6](ROADMAP.md) prontos. README da raiz atualizado. Próximo comando para acompanhar a revisão: `gh pr checks codex/m0-arq-app-architecture`.
- **M0-D3:** PR #57 integrado à main em `425eadc`. Cópia local do PDF (A-056). Perguntas 1, 2, 3, 11, 12 e 13 fechadas.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Revisão dos planos M1–M6 no pedido da M0-ARQ. A implementação fica para a próxima sessão.

## Log

- **2026-12-08 · M0-ARQ.** Arquitetura A-057/A-058, fases M1–M6 e README concluídos.
  Os planos incluem tarefas, seções de interface e critérios mensuráveis.
  Próxima tarefa M1-T01, depois da revisão e integração de M0-ARQ.

- **2026-12-08 · M0-D3.** PO escolheu guardar uma cópia local do PDF (1A).
  A-056 e o relatório registram espaço, riscos de acesso e tratamento de falhas. Pergunta 13 respondida.
  PR #57 integrado em `425eadc`. A etapa seguinte foi M0-ARQ.
