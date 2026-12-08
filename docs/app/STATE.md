# STATE: app

- **Fase atual:** M0 concluído no PR #58. O PO aprovou o plano M1–M6 em 2026-12-08. A implementação do leitor começa no M1.
- **Tarefa atual (copiada em 2026-12-08):** M1-T01 · Casca Android e temas · `in progress`.
  - **Requisitos:** A-023, A-030, A-034, A-047.
  - **Objetivo:** Instalar o app-base e abrir uma tela inicial.
  - **Entradas / dependências:** M0-ARQ, S-A1; [TELAS-notas-config.md](ux/TELAS-notas-config.md) §§5–6. Aplicar [DESIGN.md](DESIGN.md).
  - **Passos sugeridos:** Configurar workspace, Vite e Capacitor · ligar tokens e catálogo · gerar APK de depuração.
  - **Aceite (verificável):** APK instala no Redmi, abre em modo avião e alterna quatro temas. `pnpm verify` verde.
  - **Fora de escopo:** Banco e seleção de PDFs.
  - **Testes:** Validação dos tokens em `pnpm check:design` e instalação fria manual.
  - Plano: [M1-app-base.md](phases/M1-app-base.md).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M1-T01:** PR #58 confirmado na main em `a29b6f6`. `pnpm verify` inicial verde com acesso ao servidor local dos testes. Redmi conectado.
- **M1-T01 em curso:** montar `apps/reader` com Vite, Capacitor, catálogo e tokens. Próximo: `pnpm install` e `pnpm --filter @pagepace/reader android:sync`.
- **M0-D3:** PR #57 integrado à main em `425eadc`. Cópia local do PDF (A-056). Perguntas 1, 2, 3, 11, 12 e 13 fechadas.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Nenhuma ação pendente do PO.

## Log

- **2026-12-08 · M0-ARQ.** Arquitetura A-057/A-058, fases M1–M6 e README concluídos.
  O PO aprovou os planos M1–M6 no PR #58.
  Próxima tarefa M1-T01, depois da integração de M0-ARQ.

- **2026-12-08 · M0-D3.** PO escolheu guardar uma cópia local do PDF (1A).
  A-056 e o relatório registram espaço, riscos de acesso e tratamento de falhas. Pergunta 13 respondida.
  PR #57 integrado em `425eadc`. A etapa seguinte foi M0-ARQ.
