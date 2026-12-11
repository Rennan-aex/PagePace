# STATE: app

- **Fase atual:** M2. M2-T04 concluída na branch `m2-t04-prep-resume` (A-087); todas as tarefas do M2 prontas.
- **Próxima tarefa:** checklist manual do PO do M2 (`phases/M2-leitura-dinamica.md`, fim do arquivo); depois M3-T01 · Integrar o visualizador Kotlin.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M2-T04:** `reading/book-reading.ts` (ajustes, páginas puladas, retomada e progresso; 10 testes), coluna `reading` no SQLite (migração 4), "Como você quer ler?" (`preparation-view.ts`) e ajustes completos. Configurações ganha Velocidade padrão e Tamanho do trecho. No Redmi: 6 páginas puladas, retomada por trecho e por palavra após fechar o app, Gigante com letra de foco e "Fim do livro" com 100%.
- **M2-T03:** `reading/pause.ts` (vizinhas, página de contexto, centro e trilha; 11 testes). Engrenagem abre "Ajustes de leitura" com Pausa: Simples (padrão provisório, pergunta 20) ou Com contexto. No Redmi: tocar e arrastar a trilha, palavra no centro com diferença < 1 px, contexto some na leitura e volta ao pausar, endereço longo nas duas pausas. Sonda nova: `pagepaceDynamic.seekWord("texto")`.
- **M2-T02:** PR #84 integrado. `reading/rhythm.ts` (pesos provisórios), `playback.ts` (relógio e estados), `focus.ts`, `presence.ts` (barras e tela acesa) e `dynamic-view.ts` (tela). Entrada provisória: botão "Leitura dinâmica" na entrada expandida do livro. No Redmi: contagem 1.504 ms e retomada 498 ms; barras e tela acesa voltam ao pausar e ao sair; 1.600 palavras a 800 ppm com desvio 0,0006%, p95 14,2 ms e zero quadros > 50 ms. Sonda pelo DevTools: `pagepaceDynamic.reopen()` e `lastRun()`.
- **M2-T01:** PR #83 integrado (`ff40b73`). `apps/reader/src/reading/passages.ts` monta palavras, frases, parágrafos e páginas de 250 palavras a partir do `Book` (A-083). Oito testes. No Redmi, três livros deram o mesmo hash do PC, em ordem. Redmi limpo: só `com.pagepace.reader` instalado.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Conferir a M2-T04 no Redmi e o checklist manual do M2 (passo a passo na mensagem final da sessão).

## Log

- **2026-12-11 · M2-T04 Preparação e retomada.** "Como você quer ler?", ajustes por livro, páginas a pular, retomada por trecho ou palavra e 100% ao fim do livro (A-087).
  Conferido no Redmi com Rebus e Filosofia Unisinos. Próximo passo: checklist manual do M2 e M3-T01.

- **2026-12-11 · M2-T03 Pausa com contexto e trilha.** Duas pausas, trilha de tocar e arrastar e o diálogo de ajustes só com Pausa (A-085).
  Conferido no Redmi com palavra longa. Próximo passo: M2-T04.
