# STATE: app

- **Fase atual:** M1. A base Android foi integrada no PR #59.
- **Tarefa atual (copiada em 2026-12-09):** M1-T03 · Receber e copiar PDFs · `in progress`.
  - **Requisitos:** A-052, A-056.
  - **Objetivo:** Copiar o PDF recebido para a pasta permanente.
  - **Entradas / dependências:** M1-T02, S-A8; [TELAS-biblioteca.md](ux/TELAS-biblioteca.md) §4. Aplicar [DESIGN.md](DESIGN.md).
  - **Passos sugeridos:** Receber seletor e intents · copiar por etapas e publicar ao concluir · tratar erros e cancelar.
  - **Aceite (verificável):** Seletor, Abrir com e Compartilhar produzem cópias válidas. Origem removida não impede reabertura. Falha e cancelamento limpam a cópia parcial.
  - **Fora de escopo:** Extrair conteúdo ou pedir acesso persistente à origem.
  - **Testes:** Integração com fontes e falhas simuladas. Repetir os três caminhos no Redmi.
  - Plano: [M1-app-base.md](phases/M1-app-base.md).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **Correção M1-T01:** retirada a segunda tela de abertura no PR #59 (A-060). Atualização instalada no Redmi, abertura única confirmada a frio em modo avião e quatro temas conferidos novamente.
- **M1-T01 concluída:** APK de depuração instalado no Redmi. Abertura a frio em modo avião e quatro temas validados. Meia-noite preservada ao reabrir. `pnpm verify` e `pnpm eval --ci` verdes.
- **M0-ARQ:** PR #58 confirmado na main em `a29b6f6`.
- **M1-T02 concluída:** migração SQLite, cache privado do `Book` e publicação após escrita completa (A-061). Quatro testes passaram. No Redmi, o registro e o conteúdo sobreviveram à falha de atualização e ao encerramento do processo.
- **M1-T03 em andamento:** M1-T02 integrada no PR #60 (`445c89f`). Seletor e comandos Android ligados à cópia em blocos e ao SQLite (A-062). APK compila, testes Android de limpeza passaram e `pnpm eval --ci` ficou verde. Próximo: validar as três entradas e a cópia privada no Redmi.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Nenhuma ação pendente do PO.

## Log

- **2026-12-09 · M1-T02.** Registro SQLite e cache privado do livro implementados (A-061).
  Reabertura e falha de atualização validadas no Redmi. `pnpm verify` e `pnpm eval --ci` passaram.
  Próxima tarefa M1-T03, receber e guardar a cópia permanente do PDF.

- **2026-12-08 · M1-T01.** Base em `apps/reader` com Vite, Capacitor, catálogo e tokens (A-059).
  Abertura do Android sem segunda tela (A-060), quatro temas e preferência persistida no Redmi, em modo avião.
  Verificação local e avaliação sem regressão. Próxima tarefa M1-T02.
