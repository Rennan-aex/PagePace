# STATE: app

- **Fase atual:** M1. A base Android foi integrada no PR #59.
- **Próxima tarefa (copiada em 2026-12-09):** M1-T04 · Extração por etapas e capítulos · `in_progress`.
  - **Requisitos:** A-021, A-031, A-045.
  - **Objetivo:** Gerar e reabrir o Book de um PDF com texto.
  - **Entradas / dependências:** M1-T03, S-A4; [TELAS-biblioteca.md](ux/TELAS-biblioteca.md) §§4–5. Aplicar [DESIGN.md](DESIGN.md).
  - **Passos sugeridos:** Ligar o extrator ao worker · encaminhar progresso e erros · salvar o Book e mostrar os capítulos.
  - **Aceite (verificável):** Um N1 com sumário apresenta a lista esperada após importar e reiniciar offline. Registrar ms/página e pico de memória.
  - **Fora de escopo:** OCR, rolagem do leitor e ajustes de heurística.
  - **Testes:** Teste com PDF público autorizado e comparação de capítulos. Medição no Redmi.
  - Plano: [M1-app-base.md](phases/M1-app-base.md).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **Correção M1-T01:** retirada a segunda tela de abertura no PR #59 (A-060). Atualização instalada no Redmi, abertura única confirmada a frio em modo avião e quatro temas conferidos novamente.
- **M1-T01 concluída:** APK de depuração instalado no Redmi. Abertura a frio em modo avião e quatro temas validados. Meia-noite preservada ao reabrir. `pnpm verify` e `pnpm eval --ci` verdes.
- **M0-ARQ:** PR #58 confirmado na main em `a29b6f6`.
- **M1-T02 concluída:** migração SQLite, cache privado do `Book` e publicação após escrita completa (A-061). Quatro testes passaram. No Redmi, o registro e o conteúdo sobreviveram à falha de atualização e ao encerramento do processo.
- **M1-T03 concluída:** M1-T02 integrada no PR #60 (`445c89f`). Seletor, Abrir com e Compartilhar gravam o PDF em `pdfs/<sha256>.pdf` (A-062). Cópias e registros conferidos no Redmi após apagar as origens e reabrir. Limpeza em testes Android e integração SQLite.
- **Próximo:** PR #61 integrado em `0ccfdf9`; `pnpm verify` inicial verde. M1-T04 iniciada: ligar worker à cópia privada, salvar no registro existente e conferir capítulos e métricas no Redmi.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Nenhuma ação pendente do PO.

## Log

- **2026-12-09 · M1-T03.** Três origens Android, cópia privada em blocos e registro após gravação.
  No Redmi, as cópias e registros sobreviveram ao reinício e à remoção das origens. Testes de falha e cancelamento passaram.
  Próxima tarefa M1-T04, extrair em etapas e listar capítulos.

- **2026-12-09 · M1-T02.** Registro SQLite e cache privado do livro implementados (A-061).
  Reabertura e falha de atualização validadas no Redmi. `pnpm verify` e `pnpm eval --ci` passaram.
  Próxima tarefa M1-T03, receber e guardar a cópia permanente do PDF.
