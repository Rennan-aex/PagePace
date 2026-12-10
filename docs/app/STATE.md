# STATE: app

- **Fase atual:** M1 entregue na branch da tarefa M1-T05. Conferir o PR e a revisão no Redmi antes da fase M2.
- **Próxima tarefa (copiada em 2026-12-09):** M2-T01 · Divisão em trechos e paginação · `todo`.
  - **Requisitos:** A-012, A-015, A-029; pergunta 5.
  - **Objetivo:** Mapear o texto do Book aos três tipos de trecho e à página original.
  - **Entradas / dependências:** M1-T04, SEG; [TELAS-leitor-dinamico.md](ux/TELAS-leitor-dinamico.md) §§1, 3. Aplicar [DESIGN.md](DESIGN.md).
  - **Passos sugeridos:** Usar segmentador · montar paginação dinâmica · conferir o corte de frase com exemplos reais e registrar a decisão.
  - **Aceite (verificável):** O mesmo Book gera os mesmos trechos. Cada palavra navegável conserva identidade e referência à página original.
  - **Fora de escopo:** Render do PDF e motor de ritmo.
  - **Testes:** Teste com frase cruzando página, nota e bloco sem texto. Conferência de ordem no Redmi.
  - Plano: [M2-leitura-dinamica.md](phases/M2-leitura-dinamica.md).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **Correção M1-T01:** retirada a segunda tela de abertura no PR #59 (A-060). Atualização instalada no Redmi, abertura única confirmada a frio em modo avião e quatro temas conferidos novamente.
- **M1-T01 concluída:** APK de depuração instalado no Redmi. Abertura a frio em modo avião e quatro temas validados. Meia-noite preservada ao reabrir. `pnpm verify` e `pnpm eval --ci` verdes.
- **M0-ARQ:** PR #58 confirmado na main em `a29b6f6`.
- **M1-T02 concluída:** migração SQLite, cache privado do `Book` e publicação após escrita completa (A-061). Quatro testes passaram. No Redmi, o registro e o conteúdo sobreviveram à falha de atualização e ao encerramento do processo.
- **M1-T03 concluída:** M1-T02 integrada no PR #60 (`445c89f`). Seletor, Abrir com e Compartilhar gravam o PDF em `pdfs/<sha256>.pdf` (A-062). Cópias e registros conferidos no Redmi após apagar as origens e reabrir. Limpeza em testes Android e integração SQLite.
- **M1-T04 concluída:** PR #61 integrado em `0ccfdf9`. O worker abre a cópia privada por URL e grava o Book no registro existente (A-063). No Redmi, Rebus (99 páginas) mostrou 23 entradas e reabriu offline sem extrair de novo. 36,0 ms/página e 319,4 MB de pico amostrado, acima de 300 MB (A-045).
- **M1-T04 integrada:** verificação obrigatória do PR #62 aprovada e integração em `3ab2710`.
- **M1-T05 concluída:** `codex/m1-t05-library-catalog`, A-064. Primeiro uso, edição, filtros e exclusão conferidos no Redmi com PDFs sintéticos. Próximo comando: `gh pr checks --required` na branch.
- **Revisão M1-T05:** opção 1A confirmada. Manter as tags Livro e Artigo no Redmi.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Nenhuma ação pendente do PO.

## Log

- **2026-12-09 · M1-T05.** Catálogo, primeiro uso, busca e tags chegaram à biblioteca Android.
  Redmi confirmou a revisão do título após reabrir, a combinação de tags e a exclusão das cópias e dos caches.
  Próximo passo: revisar o PR da biblioteca antes de M2-T01.

- **2026-12-09 · M1-T04.** Extração em etapas no Android, progresso e erros, sumário persistido no Book.
  Sete testes de armazenamento passaram, incluindo o N1. Redmi confirmou sumário offline. Verificação e avaliação do corpus verdes.
  Próxima tarefa M1-T05, organizar e encontrar livros na biblioteca.
