# STATE: app

- **Fase atual:** M1. Biblioteca integrada no PR #63 (`2c6e2a6`). M1-T06 documentada em [RODADAS-VISUAIS.md](ux/RODADAS-VISUAIS.md).
- **Próxima tarefa:** continuar a primeira rodada visual da M1 pelos filtros da Biblioteca (quadros 87–88).
  - **Entradas:** [RODADAS-VISUAIS.md](ux/RODADAS-VISUAIS.md), `DESIGN.md`, Biblioteca §2 e capturas dos quadros 87–88.
  - **Primeiro passo:** pedir referências dos filtros ativos com painel aberto e fechado, depois capturar os estados atuais no Redmi.
  - **Aceite:** combinar texto, um status e duas etiquetas. Conferir marcação, ponto na lupa, contagem e Limpar ao fechar. Tocar de novo na etiqueta desmarca.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **Rodada visual · busca aberta:** PR #67 integrado (`44eff22`). Quadro 86 ajustado e conferido no Redmi nos quatro temas. Campo e ordenar compartilham o contorno. Painel e lista respeitam a opção de remover animações (A-069).
- **Rodada visual · biblioteca preenchida:** PR #66 integrado (`8e8e2ad`). Cabeçalho e cartões do quadro 3 conferidos no Redmi, quatro temas e efeitos reduzidos. Capa provisória, tag e progresso documentados em A-068. Capturas locais em `.pagepace-cache/redmi/`.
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
- Antes da próxima tela, enviar os prints da Biblioteca com filtro ativo e o painel aberto e fechado, de preferência em Tarde.

## Log

- **2026-12-10 · Busca aberta.** Campo e ordenação reunidos, etiquetas ajustadas e abertura comparada ao quadro 86 no Redmi.
  A configuração nativa de remover animações desativa o deslocamento. PR #67 integrado.
  Próximo passo: obter as referências dos filtros ativos antes de alterar esses estados.

- **2026-12-10 · Biblioteca preenchida.** Ajustados cabeçalho, cartões, trilha de progresso, etiquetas e navegação. PR #66 integrado.
  Comparação no Redmi com a coleção existente e uma cópia de teste para o processamento. Símbolo de capa e altura documentados em A-068.
  Próximo passo: solicitar referência da busca aberta e comparar o painel atual.
