# STATE: app

- **Fase atual:** M2. M2-T03 concluída na branch `m2-t03-context-pause-track` (A-085).
- **Próxima tarefa:** M2-T04 · Preparação e retomada (`phases/M2-leitura-dinamica.md`).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M2-T03:** `reading/pause.ts` (vizinhas, página de contexto, centro e trilha; 11 testes). Engrenagem abre "Ajustes de leitura" com Pausa: Simples (padrão provisório, pergunta 20) ou Com contexto. No Redmi: tocar e arrastar a trilha, palavra no centro com diferença < 1 px, contexto some na leitura e volta ao pausar, endereço longo nas duas pausas. Sonda nova: `pagepaceDynamic.seekWord("texto")`.
- **M2-T02:** PR #84 integrado. `reading/rhythm.ts` (pesos provisórios), `playback.ts` (relógio e estados), `focus.ts`, `presence.ts` (barras e tela acesa) e `dynamic-view.ts` (tela). Entrada provisória: botão "Leitura dinâmica" na entrada expandida do livro. No Redmi: contagem 1.504 ms e retomada 498 ms; barras e tela acesa voltam ao pausar e ao sair; 1.600 palavras a 800 ppm com desvio 0,0006%, p95 14,2 ms e zero quadros > 50 ms. Sonda pelo DevTools: `pagepaceDynamic.reopen()` e `lastRun()`.
- **M2-T01:** PR #83 integrado (`ff40b73`). `apps/reader/src/reading/passages.ts` monta palavras, frases, parágrafos e páginas de 250 palavras a partir do `Book` (A-083). Oito testes. No Redmi, três livros deram o mesmo hash do PC, em ordem. Redmi limpo: só `com.pagepace.reader` instalado.
- **Rodada visual · Abertura do sistema:** branch `claude/launch-screen-visual`. Quadro 83: ícone próprio da abertura, círculo inteiro no MIUI (A-082). Abertura a frio no Redmi: uma única abertura, fundo escuro por um instante (A-060) e a Biblioteca. Rodada completa (20 de 20).
- **Rodada visual · Gerenciar tags:** PR #81 integrado (`40cdb9e`). Quadro 92 conferido no Redmi (A-081).
- **Rodada visual · Reduzir efeitos:** PR #80 integrado (`a7f4689`). Quadro 12 conferido no Redmi sem mudança de código.
- **Rodada visual · Configurações:** PR #79 integrado (`463c460`). Quadros 10, 43, 49, 55 e 61 conferidos no Redmi (A-080).
- **Rodada visual · Excluir:** PR #78 integrado (`aa67c2e`). Quadro 11 conferido no Redmi (A-079).
- **Rodada visual · Tags do livro:** PR #77 integrado (`01eeb59`). Quadro 91 conferido no Redmi (A-078).
- **Rodada visual · Detalhes:** PR #76 integrado (`dd65276`). Quadro 13: linhas de 38 dp na ordem do quadro, valor à direita, Tamanho novo e marquee no valor longo (A-077). Conferido no Redmi em quatro temas, inglês e efeitos reduzidos; tocar numa tag filtra.
- **Rodada visual · Renomear:** PR #75 integrado (`b0afd58`). Quadro 73 conferido no Redmi (A-076).
- **Rodada visual · menu do livro:** PR #74 integrado (`9d79c92`). Quadro 7 conferido no Redmi (A-075).
- **Rodada visual · título ao importar:** PR #73 integrado (`b6fba88`). Quadro 80 conferido no Redmi (A-074).
- **Ajuste · busca da Biblioteca:** PR #72 integrado (`48ad3ad`). Gradiente do botão de busca e centro dos filtros (A-073).
- **Rodada visual · menu Ordenar:** PR #71 integrado. Quadro 90 conferido no Redmi nos quatro temas e recapturado após reinstalar o APK do commit. O visto acompanha a escolha, e as três ordens reorganizam a lista e fecham o menu (A-072). Faltam 10 de 20 itens.
- **Rodada visual · sem resultados:** PR #70 integrado (`b441151`). Quadro 89 verificado no Redmi em quatro temas e dois idiomas. Limpar filtros recupera a lista com o painel aberto ou fechado (A-071). Faltam 11 de 20 itens.
- **Rodada visual · filtros ativos:** PR #69 integrado (`3330c1f`). Quadros 87–88 comparados no Redmi. Contagem abaixo do título, Limpar e ponto da lupa validados. Texto, status e duas etiquetas conferidos em instalação de teste (A-070). Faltam 12 de 20 itens da rodada.
- **Rodada visual · busca aberta:** PR #68 integrado (`93c3a56`). Quadro 86 ajustado e conferido no Redmi nos quatro temas. Campo e ordenar compartilham o contorno. Painel e lista respeitam a opção de remover animações (A-069).
- **Rodada visual · biblioteca preenchida:** PR #67 integrado (`44eff22`). Cabeçalho e cartões do quadro 3 conferidos no Redmi, quatro temas e efeitos reduzidos. Capa provisória, tag e progresso documentados em A-068. Capturas locais em `.pagepace-cache/redmi/`.
- **Rodada visual · biblioteca vazia:** quadro 4 comparado em instalação isolada no Redmi. Conferidos quatro temas, efeitos reduzidos, dois idiomas, botão + e foco na linha dos diálogos. Ao trocar idioma, a tela reabre a conexão SQLite. Evidências em `.pagepace-cache/redmi/`.
- **Rodada visual · diálogos:** quadros 5, 6, 74 e 75 conferidos no Redmi com os quatro temas, dois idiomas e efeitos reduzidos. A-066 mantém Pronto. Evidências locais em `.pagepace-cache/redmi/`.
- **Correção M1-T01:** retirada a segunda tela de abertura no PR #59 (A-060). Atualização instalada no Redmi, abertura única confirmada a frio em modo avião e quatro temas conferidos novamente.
- **M1-T01 concluída:** APK de depuração instalado no Redmi. Abertura a frio em modo avião e quatro temas validados. Meia-noite preservada ao reabrir. `pnpm verify` e `pnpm eval --ci` verdes.
- **M0-ARQ:** PR #58 confirmado na main em `a29b6f6`.
- **M1-T02 concluída:** migração SQLite, cache privado do `Book` e publicação após escrita completa (A-061). Quatro testes passaram. No Redmi, o registro e o conteúdo sobreviveram à falha de atualização e ao encerramento do processo.
- **M1-T03 concluída:** M1-T02 integrada no PR #60 (`445c89f`). Seletor, Abrir com e Compartilhar gravam o PDF em `pdfs/<sha256>.pdf` (A-062). Cópias e registros conferidos no Redmi após apagar as origens e reabrir. Limpeza em testes Android e integração SQLite.
- **M1-T04 concluída:** PR #61 integrado em `0ccfdf9`. O worker abre a cópia privada por URL e grava o Book no registro existente (A-063). No Redmi, Rebus (99 páginas) mostrou 23 entradas e reabriu offline sem extrair de novo. 36,0 ms/página e 319,4 MB de pico amostrado, acima de 300 MB (A-045).
- **M1-T04 integrada:** verificação obrigatória do PR #62 aprovada e integração em `3ab2710`.
- **M1-T05 concluída:** `codex/m1-t05-library-catalog`, A-064. Primeiro uso, edição, filtros e exclusão conferidos no Redmi com PDFs sintéticos. PR #63 integrado em `2c6e2a6` após a verificação obrigatória.
- **Revisão M1-T05:** opção 1A confirmada. Manter as tags Livro e Artigo no Redmi.
- **M1-T06 concluída:** 92 quadros inventariados, 20 itens para a primeira rodada e quatro capturas conferidas. Próximo passo: comparar primeiro uso e Configurações no Redmi. O HTML e os prints são locais.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Nenhuma ação pendente. Pergunta 20 respondida (Simples) e trecho padrão de volta a Parágrafo em 2026-12-11 (A-086).

## Log

- **2026-12-11 · M2-T03 Pausa com contexto e trilha.** Duas pausas, trilha de tocar e arrastar e o diálogo de ajustes só com Pausa (A-085).
  Conferido no Redmi com palavra longa. Próximo passo: M2-T04.

- **2026-12-11 · M2-T02 Ritmo e reprodução.** Palavra a palavra com ritmo proporcional, contagem curta, tela cheia e tela acesa (A-084).
  Ensaio S-A7 a 800 ppm aprovado no Redmi. Próximo passo: M2-T03.
