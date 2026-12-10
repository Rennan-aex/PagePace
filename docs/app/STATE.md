# STATE: app

- **Fase atual:** M1. Biblioteca integrada no PR #63 (`2c6e2a6`). M1-T06 documentada em [RODADAS-VISUAIS.md](ux/RODADAS-VISUAIS.md).
- **Próxima tarefa:** primeira rodada visual da M1, antes de M2, conforme A-065.
  - **Objetivo:** alinhar as telas funcionais de primeiro uso, biblioteca e configurações às referências da M1.
  - **Entradas:** checklist em [RODADAS-VISUAIS.md](ux/RODADAS-VISUAIS.md), `DESIGN.md`, especificações por tela e capturas locais `.pagepace-cache/prints/`.
  - **Primeiro passo:** conferir idioma e paleta lado a lado no Redmi nos quatro temas e documentar diferenças por tela.
  - **Aceite:** completar o checklist pertinente com capturas de comparação e verificar temas, movimento e alvos de toque.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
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
- Nenhuma ação pendente do PO.

## Log

- **2026-12-09 · M1-T06.** Inventário, reaproveitamento dos elementos e primeira rodada por tela publicados na documentação.
  Conferidos no navegador, via capturas, os diálogos de idioma e paleta.
  Próximo passo: colocar o app e as referências lado a lado no Redmi, começando por esses diálogos.

- **2026-12-09 · Planejamento visual.** Opção A registrada na A-065. A etapa M1-T06 indica quando entra cada rodada.
  A biblioteca vem primeiro. O protótipo é a referência para telas desenhadas e pode fornecer ícones e o SVG topográfico.
  Próximo passo: conferir o protótipo no navegador e detalhar a primeira rodada na M1-T06.
