# STATE: app

- **Fase atual:** M1. A base Android foi integrada no PR #59.
- **Próxima tarefa (copiada em 2026-12-09):** M1-T05 · Primeiro uso e catálogo · `todo`.
  - **Requisitos:** A-021–A-025.
  - **Objetivo:** Organizar livros importados e achar um título na biblioteca.
  - **Entradas / dependências:** M1-T04; [TELAS-biblioteca.md](ux/TELAS-biblioteca.md) §§1–6; [TELAS-notas-config.md](ux/TELAS-notas-config.md) §§3–4. Aplicar [DESIGN.md](DESIGN.md).
  - **Passos sugeridos:** Ligar primeiro uso, vazio e lista · editar título, autor e tags · ligar busca, filtros, ordem e exclusão.
  - **Aceite (verificável):** Busca encontra título, autor e tag. Selecionar duas tags exige ambas. Remover um livro libera seus arquivos locais.
  - **Fora de escopo:** Modos de leitura e OCR.
  - **Testes:** Testes de busca, filtros e exclusão. Checklist de primeiro uso e renomear no celular.
  - Plano: [M1-app-base.md](phases/M1-app-base.md).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **Correção M1-T01:** retirada a segunda tela de abertura no PR #59 (A-060). Atualização instalada no Redmi, abertura única confirmada a frio em modo avião e quatro temas conferidos novamente.
- **M1-T01 concluída:** APK de depuração instalado no Redmi. Abertura a frio em modo avião e quatro temas validados. Meia-noite preservada ao reabrir. `pnpm verify` e `pnpm eval --ci` verdes.
- **M0-ARQ:** PR #58 confirmado na main em `a29b6f6`.
- **M1-T02 concluída:** migração SQLite, cache privado do `Book` e publicação após escrita completa (A-061). Quatro testes passaram. No Redmi, o registro e o conteúdo sobreviveram à falha de atualização e ao encerramento do processo.
- **M1-T03 concluída:** M1-T02 integrada no PR #60 (`445c89f`). Seletor, Abrir com e Compartilhar gravam o PDF em `pdfs/<sha256>.pdf` (A-062). Cópias e registros conferidos no Redmi após apagar as origens e reabrir. Limpeza em testes Android e integração SQLite.
- **M1-T04 concluída:** PR #61 integrado em `0ccfdf9`. O worker abre a cópia privada por URL e grava o Book no registro existente (A-063). No Redmi, Rebus (99 páginas) mostrou 23 entradas e reabriu offline sem extrair de novo. 36,0 ms/página e 319,4 MB de pico amostrado, acima de 300 MB (A-045).
- **M1-T04 integrada:** verificação obrigatória do PR #62 aprovada e integração em `3ab2710`.
- **M1-T05 iniciada:** `codex/m1-t05-library-catalog`. Próximo passo: persistir o catálogo e ligar primeiro uso, edição, busca, filtros e exclusão.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Nenhuma ação pendente do PO.

## Log

- **2026-12-09 · M1-T04.** Extração em etapas no Android, progresso e erros, sumário persistido no Book.
  Sete testes de armazenamento passaram, incluindo o N1. Redmi confirmou sumário offline. Verificação e avaliação do corpus verdes.
  Próxima tarefa M1-T05, organizar e encontrar livros na biblioteca.

- **2026-12-09 · M1-T03.** Três origens Android, cópia privada em blocos e registro após gravação.
  No Redmi, as cópias e registros sobreviveram ao reinício e à remoção das origens. Testes de falha e cancelamento passaram.
  Próxima tarefa M1-T04, extrair em etapas e listar capítulos.
